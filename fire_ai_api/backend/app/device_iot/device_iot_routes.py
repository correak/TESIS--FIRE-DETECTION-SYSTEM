from datetime import datetime, timezone, timedelta
from fastapi import APIRouter, Depends, HTTPException
from app.database.mongo import db
from app.device_iot.device_iot_service import (
    registrar_dispositivo, get_dispositivos_por_location,
    get_todos_dispositivos, toggle_activo, get_dispositivo,
)
from app.auth.dependencies import get_current_user
from app.auth.schemas import DispositivoIoT
from app.utils.location import regex_complejo, puede_ver_location

router = APIRouter(prefix="/device_iot", tags=["Dispositivos IoT"])


@router.post("/")
async def crear(data: DispositivoIoT, current_user: dict = Depends(get_current_user)):
    if current_user["role"] not in ("superadmin", "adminlocal"):
        raise HTTPException(status_code=403, detail="Sin acceso")
    if current_user["role"] == "adminlocal" and not puede_ver_location(current_user, data.location_id):
        raise HTTPException(status_code=403, detail="Ubicación fuera de tu complejo")
    return await registrar_dispositivo(data.model_dump(), str(current_user["_id"]))


@router.get("/")
async def todos(current_user: dict = Depends(get_current_user)):
    if current_user["role"] != "superadmin":
        raise HTTPException(status_code=403, detail="Sin acceso")
    return await get_todos_dispositivos()


# ── Rutas fijas ANTES de las rutas con parámetros ──
@router.get("/mi-dispositivo")
async def get_mi_dispositivo(current_user: dict = Depends(get_current_user)):
    location_id = (current_user.get("vivienda") or {}).get("location_id")
    return await get_dispositivos_por_location(location_id)


@router.get("/complejo")
async def get_dispositivos_complejo(current_user: dict = Depends(get_current_user)):
    if current_user["role"] != "adminlocal":
        raise HTTPException(status_code=403, detail="Sin acceso")
    prefijo = (current_user.get("vivienda") or {}).get("location_id")
    if not prefijo:
        return []
    docs = await db.dispositivos_iot.find({"location_id": regex_complejo(prefijo)}).to_list(200)
    for d in docs:
        d["_id"] = str(d["_id"])
    return docs


@router.get("/dispositivos/stats")
async def dispositivos_stats(current_user: dict = Depends(get_current_user)):
    role = current_user["role"]
    if role not in ("superadmin", "adminlocal"):
        raise HTTPException(status_code=403, detail="Sin acceso")

    match = {}
    if role == "adminlocal":
        loc_id = (current_user.get("vivienda") or {}).get("location_id")
        if not loc_id:
            return {"camaras": [], "sensores": [],
                    "cobertura": {"camaras_total": 0, "camaras_online": 0,
                                  "sensores_total": 0, "sensores_online": 0}}
        match = {"location_id": regex_complejo(loc_id)}

    agrupar = [{"$match": match}, {"$group": {"_id": "$tipo", "count": {"$sum": 1}}}]
    camaras = await db.cameras.aggregate(agrupar).to_list(20)
    sensores = await db.sensores_registrados.aggregate(agrupar).to_list(20)

    ahora = datetime.now(timezone.utc)
    hace_30s = ahora - timedelta(seconds=30)
    hace_45s = ahora - timedelta(seconds=45)

    # Una sola consulta por colección (antes: una por cámara / por ubicación)
    camaras_docs = await db.cameras.find(match).to_list(500)
    cams_online_ids = set(await db.detecciones_camara.distinct(
        "camera_id", {"timestamp": {"$gte": hace_30s}}))
    camaras_online = sum(1 for c in camaras_docs if str(c["_id"]) in cams_online_ids)

    location_ids = await db.sensores_registrados.distinct("location_id", match)
    locs_online = set(await db.sensores.distinct(
        "location_id", {**match, "timestamp": {"$gte": hace_45s}}))
    sensores_online = sum(1 for l in location_ids if l in locs_online)

    return {
        "camaras":  [{"tipo": (c["_id"] or "SIN TIPO").upper(), "count": c["count"]} for c in camaras],
        "sensores": [{"tipo": (s["_id"] or "SIN TIPO").upper(), "count": s["count"]} for s in sensores],
        "cobertura": {
            "camaras_total":   len(camaras_docs),
            "camaras_online":  camaras_online,
            "sensores_total":  len(location_ids),
            "sensores_online": sensores_online,
        },
    }


@router.get("/location/{location_id}")
async def por_location(location_id: str, current_user: dict = Depends(get_current_user)):
    if not puede_ver_location(current_user, location_id):
        raise HTTPException(status_code=403, detail="Sin acceso")
    return await get_dispositivos_por_location(location_id)


@router.patch("/{dispositivo_id}/toggle")
async def toggle(dispositivo_id: str, activo: bool, current_user: dict = Depends(get_current_user)):
    if current_user["role"] not in ("superadmin", "adminlocal"):
        raise HTTPException(status_code=403, detail="Sin acceso")
    disp = await get_dispositivo(dispositivo_id)
    if not disp:
        raise HTTPException(status_code=404, detail="Dispositivo no encontrado")
    if not puede_ver_location(current_user, disp.get("location_id") or ""):
        raise HTTPException(status_code=403, detail="Sin acceso a este dispositivo")
    return await toggle_activo(dispositivo_id, activo)