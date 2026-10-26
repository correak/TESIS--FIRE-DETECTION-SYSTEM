from bson import ObjectId
from app.database.mongo import db
from app.auth.schemas import CameraCreate
from fastapi import APIRouter, UploadFile, File, WebSocket, WebSocketDisconnect, Query

cameras_collection = db.cameras

# funicon para agregar camaras
async def create_camera(data: CameraCreate, user_id: str): 
    camera_dict = data.model_dump()  # ← ubicacion ya viene aquí automáticamente
    camera_dict["user_id"] = user_id
    result = await cameras_collection.insert_one(camera_dict)
    camera_dict["id"] = str(result.inserted_id)
    del camera_dict["_id"]
    return camera_dict

async def get_cameras_by_location(location_id: str):
    cursor = cameras_collection.find({"location_id": location_id}, {"password": 0})
    cameras = await cursor.to_list(length=50)
    for c in cameras:
        c["id"] = str(c["_id"])
        del c["_id"]
    return cameras

async def update_camera(camera_id: str, update_data: dict, user_id: str | None = None):
    try:
        oid = ObjectId(camera_id)
    except Exception:
        return None

    filtro = {"_id": oid}
    if user_id:
        filtro["user_id"] = user_id          

    result = await cameras_collection.update_one(filtro, {"$set": update_data})
    if result.matched_count == 0:
        return None

    doc = await cameras_collection.find_one({"_id": oid})
    doc["id"] = str(doc["_id"])
    del doc["_id"]
    doc.pop("password", None)                
    return doc

async def delete_camera(camera_id: str, user_id: str | None = None):
    try:
        oid = ObjectId(camera_id)
    except Exception:
        return False

    filtro = {"_id": oid}
    if user_id:
        filtro["user_id"] = user_id

    result = await cameras_collection.delete_one(filtro)
    return result.deleted_count > 0

async def get_cameras_by_user(user_id: str):
    cursor = cameras_collection.find({"user_id": user_id}, {"password": 0})
    cameras = await cursor.to_list(length=50)
    for c in cameras:
        c["id"] = str(c["_id"])
        del c["_id"]
    return cameras

async def get_historial_by_location(location_id: str):
    cursor = db.detecciones.find({"location_id": location_id})
    historial = await cursor.to_list(length=200)
    for h in historial:
        h["id"] = str(h["_id"])
        del h["_id"]
    return historial

async def get_historial(role: str, location_id: str = None):
    if role == "superadmin":
        cursor = db.detecciones_camara.find()
    elif role == "adminlocal":
        cursor = db.detecciones_camara.find({"location_id": location_id})
    else:
        return []
    
    historial = await cursor.sort("timestamp", -1).to_list(length=200)
    for h in historial:
        h["id"] = str(h["_id"])
        del h["_id"]
    return historial