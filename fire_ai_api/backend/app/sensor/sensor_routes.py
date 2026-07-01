from fastapi import APIRouter
from app.sensor.sensor_service import guardar_datos_sensor
from app.monitoreo.calibracion import calcular_baseline
from app.auth.dependencies import get_current_user
from fastapi import Depends

router = APIRouter(prefix="/sensores", tags=["Sensores"])

@router.post("/datos")
async def recibir_datos(data: dict):
    nivel = await guardar_datos_sensor(data)
    return {"msg": "Datos guardados", "nivel": nivel}

@router.get("/baseline/{location_id}")
async def recalcular_baseline(location_id: str):
    baseline = await calcular_baseline(location_id)
    if not baseline:
        return {"msg": "Sin suficientes datos aún"}
    return baseline

@router.post("/registrar")
async def registrar_sensor(data: dict, current_user: dict = Depends(get_current_user)):
    from app.database.mongo import db
    from datetime import datetime, timezone
    location_id = current_user.get("vivienda", {}).get("location_id")
    
    # guarda el sensor en sensores_registrados
    doc = {
        "nombre":         data.get("nombre"),
        "tipo":           data.get("tipo"),
        "parametro":      data.get("parametro"),
        "location_id":    location_id,
        "user_id":        str(current_user["_id"]),
        "activo":         True,
        "fecha_registro": datetime.now(timezone.utc),
    }
    result = await db.sensores_registrados.insert_one(doc)
    doc["_id"] = str(result.inserted_id)

    #  agrega el tipo al arreglo sensores del ESP32
    await db.dispositivos_iot.update_one(
        {"location_id": location_id, "tipo": "esp32"},
        {"$addToSet": {"sensores": data.get("tipo")}} 
    )

    return doc

@router.get("/registrados")
async def listar_sensores_registrados(current_user: dict = Depends(get_current_user)):
    from app.database.mongo import db
    location_id = current_user.get("vivienda", {}).get("location_id")
    cursor = db.sensores_registrados.find({"location_id": location_id})
    docs = await cursor.to_list(length=50)
    for d in docs:
        d["_id"] = str(d["_id"])
    return docs

@router.get("/ultimos/{location_id}")
async def ultimos_datos(location_id: str):
    from app.database.mongo import db
    doc = await db.sensores.find_one(
        {"location_id": location_id},
        sort=[("timestamp", -1)]
    )
    if not doc:
        return {"msg": "Sin datos"}
    doc["_id"] = str(doc["_id"])
    return doc

@router.get("/historial/{location_id}")
async def historial_sensores(location_id: str, limite: int = 60):
    from app.database.mongo import db
    cursor = db.sensores.find(
        {"location_id": location_id}
    ).sort("timestamp", -1).limit(limite)
    docs = await cursor.to_list(length=limite)
    for d in docs:
        d["_id"] = str(d["_id"])
    return list(reversed(docs))