from fastapi import APIRouter, Depends, HTTPException
from app.database.mongo import db 
from app.device_iot.device_iot_service import (
    registrar_dispositivo, get_dispositivos_por_location,
    get_todos_dispositivos, toggle_activo
)
from app.auth.dependencies import get_current_user
from app.auth.schemas import DispositivoIoT

router = APIRouter(prefix="/device_iot", tags=["Dispositivos IoT"])

@router.post("/")
async def crear(data: DispositivoIoT, current_user: dict = Depends(get_current_user)):
    if current_user["role"] not in ("superadmin", "adminlocal"):
        raise HTTPException(status_code=403, detail="Sin acceso")
    return await registrar_dispositivo(data.model_dump(), str(current_user["_id"]))

@router.get("/location/{location_id}")
async def por_location(location_id: str, current_user: dict = Depends(get_current_user)):
    return await get_dispositivos_por_location(location_id)
    

@router.get("/")
async def todos(current_user: dict = Depends(get_current_user)):
    if current_user["role"] != "superadmin":
        raise HTTPException(status_code=403, detail="Sin acceso")
    return await get_todos_dispositivos()

@router.patch("/{dispositivo_id}/toggle")
async def toggle(dispositivo_id: str, activo: bool, current_user: dict = Depends(get_current_user)):
    if current_user["role"] not in ("superadmin", "adminlocal"):
        raise HTTPException(status_code=403, detail="Sin acceso")
    return await toggle_activo(dispositivo_id, activo)

@router.get("/mi-dispositivo")
async def get_mi_dispositivo(current_user: dict = Depends(get_current_user)):
    location_id = current_user.get("vivienda", {}).get("location_id")
    return await get_dispositivos_por_location(location_id)

@router.get("/complejo")
async def get_dispositivos_complejo(current_user: dict = Depends(get_current_user)):
    if current_user["role"] != "adminlocal":
        raise HTTPException(status_code=403, detail="Sin acceso")
    
    prefijo = current_user.get("vivienda", {}).get("location_id", "")
    
    cursor = db.dispositivos_iot.find({
        "location_id": {"$regex": f"^{prefijo}"}
    })
    docs = await cursor.to_list(length=100)
    for d in docs:
        d["_id"] = str(d["_id"])
    return docs

@router.get("/dispositivos/stats")
async def dispositivos_stats(current_user: dict = Depends(get_current_user)):
    if current_user["role"] not in ("superadmin", "adminlocal"):
        raise HTTPException(status_code=403, detail="Sin acceso")

    role = current_user["role"]
    match = {}
    if role == "adminlocal":
        loc_id = current_user.get("vivienda", {}).get("location_id")
        match = {"location_id": {"$regex": f"^{loc_id}"}}

    pipeline_camaras = [{"$match": match}, {"$group": {"_id": "$tipo", "count": {"$sum": 1}}}]
    pipeline_sensores = [{"$match": match}, {"$group": {"_id": "$tipo", "count": {"$sum": 1}}}]

    camaras = await db.cameras.aggregate(pipeline_camaras).to_list(10)
    sensores = await db.sensores_registrados.aggregate(pipeline_sensores).to_list(10)

    # ── cobertura online (nuevo) ──
    hace_30s = datetime.now(timezone.utc) - timedelta(seconds=30)
    hace_45s = datetime.now(timezone.utc) - timedelta(seconds=45)

    camaras_docs = await db.cameras.find(match).to_list(500)
    camaras_online = 0
    for c in camaras_docs:
        reciente = await db.detecciones_camara.find_one(
            {"camera_id": str(c["_id"]), "timestamp": {"$gte": hace_30s}}
        )
        if reciente:
            camaras_online += 1

    location_ids = await db.sensores_registrados.distinct("location_id", match)
    sensores_online = 0
    for loc in location_ids:
        reciente = await db.sensores.find_one(
            {"location_id": loc, "timestamp": {"$gte": hace_45s}}
        )
        if reciente:
            sensores_online += 1

    return {
        "camaras":  [{"tipo": c["_id"].upper(), "count": c["count"]} for c in camaras],
        "sensores": [{"tipo": s["_id"].upper(), "count": s["count"]} for s in sensores],
        "cobertura": {
            "camaras_total":   len(camaras_docs),
            "camaras_online":  camaras_online,
            "sensores_total":  len(location_ids),
            "sensores_online": sensores_online,
        },
    }