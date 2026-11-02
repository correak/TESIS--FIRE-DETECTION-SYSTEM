import hmac
import os
import re
from datetime import datetime, timezone

from bson import ObjectId
from bson.errors import InvalidId
from fastapi import APIRouter, Depends, Header, HTTPException
from pydantic import BaseModel, ConfigDict, Field
from pymongo.errors import DuplicateKeyError

from app.database.mongo import db
from app.sensor.sensor_service import guardar_datos_sensor
from app.monitoreo.calibracion import calcular_baseline
from app.auth.dependencies import get_current_user
from app.auth.schemas import SensorRegistro, SensorActualizar
from app.utils.location import puede_ver_location

router = APIRouter(prefix="/sensores", tags=["Sensores"])

DEVICE_API_KEY = os.getenv("DEVICE_API_KEY")  # si está definida, el ESP32 debe enviarla en X-API-Key


# ═════════════ Modelos ═════════════

class LecturaSensor(BaseModel):
    # extra="allow": conserva campos como residencia_id, user_id, nivel_esp32
    model_config = ConfigDict(extra="allow")

    location_id: str = Field(min_length=1)
    humo: float = 0
    gas: float = 0
    temperatura: float = 0
    aire: float = 0
    humedad: float = 0
    co: float = 0


# ═════════════ Ingesta (ESP32) ═════════════

@router.post("/datos")
async def recibir_datos(lectura: LecturaSensor, x_api_key: str | None = Header(default=None)):
    if DEVICE_API_KEY and not hmac.compare_digest(x_api_key or "", DEVICE_API_KEY):
        raise HTTPException(status_code=401, detail="API key inválida")
    nivel = await guardar_datos_sensor(lectura.model_dump())
    return {"msg": "Datos guardados", "nivel": nivel}


# ═════════════ Baseline ═════════════

@router.get("/baseline/{location_id}")
async def recalcular_baseline(location_id: str, current_user: dict = Depends(get_current_user)):
    if current_user.get("role") not in ("superadmin", "adminlocal"):
        raise HTTPException(status_code=403, detail="Sin acceso")
    if not puede_ver_location(current_user, location_id):
        raise HTTPException(status_code=403, detail="Sin acceso")
    baseline = await calcular_baseline(location_id)
    return baseline or {"msg": "Sin suficientes datos aún"}


# ═════════════ Sensores registrados ═════════════

def _oid(sensor_id: str) -> ObjectId:
    try:
        return ObjectId(sensor_id)
    except (InvalidId, TypeError):
        raise HTTPException(status_code=400, detail="ID de sensor inválido")


async def _get_sensor_autorizado(sensor_id: str, current_user: dict) -> dict:
    sensor = await db.sensores_registrados.find_one({"_id": _oid(sensor_id)})
    if not sensor:
        raise HTTPException(status_code=404, detail="Sensor no encontrado")
    if not puede_ver_location(current_user, sensor["location_id"]):
        raise HTTPException(status_code=403, detail="Sin acceso")
    return sensor


@router.post("/registrar")
async def registrar_sensor(data: SensorRegistro, current_user: dict = Depends(get_current_user)):
    location_id = (current_user.get("vivienda") or {}).get("location_id")
    if not location_id:
        raise HTTPException(status_code=400, detail="El usuario no tiene vivienda asignada")

    tipo = data.tipo.strip().upper()   # "mq-2" -> "MQ-2" (el frontend busca en mayúsculas)
    if not tipo:
        raise HTTPException(status_code=400, detail="El tipo de sensor es obligatorio")

    # Case-insensitive para detectar también registros antiguos en minúsculas
    existe = await db.sensores_registrados.find_one({
        "location_id": location_id,
        "tipo": {"$regex": f"^{re.escape(tipo)}$", "$options": "i"},
    })
    if existe:
        raise HTTPException(status_code=409, detail="Ese sensor ya está registrado")

    doc = {
        "nombre":         data.nombre,
        "tipo":           tipo,
        "parametro":      data.parametro,
        "location_id":    location_id,
        "user_id":        str(current_user["_id"]),
        "activo":         True,
        "fecha_registro": datetime.now(timezone.utc),
    }
    try:
        result = await db.sensores_registrados.insert_one(doc)
    except DuplicateKeyError:   # carrera: dos clics seguidos (requiere el índice único)
        raise HTTPException(status_code=409, detail="Ese sensor ya está registrado")
    doc["_id"] = str(result.inserted_id)

    # Asocia el tipo al ESP32 de esa vivienda (esp32 / ESP32)
    res = await db.dispositivos_iot.update_one(
        {"location_id": location_id, "tipo": {"$regex": "^esp32$", "$options": "i"}},
        {"$addToSet": {"sensores": tipo}},
    )
    doc["dispositivo_asociado"] = res.matched_count > 0
    return doc


@router.get("/registrados")
async def listar_sensores_registrados(current_user: dict = Depends(get_current_user)):
    location_id = (current_user.get("vivienda") or {}).get("location_id")
    if not location_id:
        return []
    docs = await db.sensores_registrados.find({"location_id": location_id}).to_list(50)
    for d in docs:
        d["_id"] = str(d["_id"])
    return docs


@router.put("/registrados/{sensor_id}")
async def editar_sensor(sensor_id: str, data: SensorActualizar,
                        current_user: dict = Depends(get_current_user)):
    sensor = await _get_sensor_autorizado(sensor_id, current_user)

    cambios = data.model_dump(exclude_unset=True)
    if not cambios:
        raise HTTPException(status_code=400, detail="No hay cambios para aplicar")

    tipo_anterior = sensor["tipo"]
    if "tipo" in cambios:
        nuevo_tipo = (cambios["tipo"] or "").strip().upper()
        if not nuevo_tipo:
            raise HTTPException(status_code=400, detail="El tipo de sensor es obligatorio")
        cambios["tipo"] = nuevo_tipo

        # Evitar duplicados (excluyendo este mismo sensor)
        duplicado = await db.sensores_registrados.find_one({
            "_id": {"$ne": sensor["_id"]},
            "location_id": sensor["location_id"],
            "tipo": {"$regex": f"^{re.escape(nuevo_tipo)}$", "$options": "i"},
        })
        if duplicado:
            raise HTTPException(status_code=409, detail="Ese sensor ya está registrado")

    cambios["fecha_actualizacion"] = datetime.now(timezone.utc)

    try:
        await db.sensores_registrados.update_one({"_id": sensor["_id"]}, {"$set": cambios})
    except DuplicateKeyError:
        raise HTTPException(status_code=409, detail="Ese sensor ya está registrado")

    # Si cambió el tipo, actualizar la lista del ESP32 (dos operaciones: Mongo
    # no permite $pull y $addToSet sobre el mismo campo en un solo update)
    if cambios.get("tipo") and cambios["tipo"] != tipo_anterior:
        filtro = {"location_id": sensor["location_id"],
                  "tipo": {"$regex": "^esp32$", "$options": "i"}}
        await db.dispositivos_iot.update_one(filtro, {"$pull": {"sensores": tipo_anterior}})
        await db.dispositivos_iot.update_one(filtro, {"$addToSet": {"sensores": cambios["tipo"]}})

    actualizado = await db.sensores_registrados.find_one({"_id": sensor["_id"]})
    actualizado["_id"] = str(actualizado["_id"])
    return actualizado


@router.delete("/registrados/{sensor_id}")
async def eliminar_sensor(sensor_id: str, current_user: dict = Depends(get_current_user)):
    sensor = await _get_sensor_autorizado(sensor_id, current_user)

    await db.sensores_registrados.delete_one({"_id": sensor["_id"]})
    await db.dispositivos_iot.update_one(
        {"location_id": sensor["location_id"],
         "tipo": {"$regex": "^esp32$", "$options": "i"}},
        {"$pull": {"sensores": sensor["tipo"]}},
    )
    return {"msg": "Sensor eliminado", "id": sensor_id}


# ═════════════ Lecturas ═════════════

@router.get("/ultimos/{location_id}")
async def ultimos_datos(location_id: str, current_user: dict = Depends(get_current_user)):
    if not puede_ver_location(current_user, location_id):
        raise HTTPException(status_code=403, detail="Sin acceso")
    doc = await db.sensores.find_one({"location_id": location_id}, sort=[("timestamp", -1)])
    if not doc:
        return {"msg": "Sin datos"}
    doc["_id"] = str(doc["_id"])
    return doc


@router.get("/historial/{location_id}")
async def historial_sensores(location_id: str, limite: int = 60,
                             current_user: dict = Depends(get_current_user)):
    if not puede_ver_location(current_user, location_id):
        raise HTTPException(status_code=403, detail="Sin acceso")
    limite = max(1, min(limite, 500))
    docs = await db.sensores.find({"location_id": location_id}) \
        .sort("timestamp", -1).limit(limite).to_list(limite)
    for d in docs:
        d["_id"] = str(d["_id"])
    return list(reversed(docs))