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