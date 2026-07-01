from app.database.mongo import db
from datetime import datetime, timezone

async def registrar_dispositivo(data: dict, user_id: str):
    doc = {
        "nombre":           data.get("nombre"),
        "tipo":             data.get("tipo"),
        "location_id":      data.get("location_id"),
        "ubicacion_fisica": data.get("ubicacion_fisica"),
        "lat":              data.get("lat"),
        "lng":              data.get("lng"),
        "mac_address":      data.get("mac_address"),
        "sensores":         data.get("sensores", []),
        "activo":           True,
        "user_id":          user_id,
        "fecha_registro":   datetime.now(timezone.utc),
    }
    result = await db.dispositivos_iot.insert_one(doc)
    doc["_id"] = str(result.inserted_id)
    return doc

async def get_dispositivos_por_location(location_id: str):
    cursor = db.dispositivos_iot.find({"location_id": location_id})
    docs = await cursor.to_list(length=50)
    for d in docs:
        d["_id"] = str(d["_id"])
    return docs

async def get_todos_dispositivos():
    cursor = db.dispositivos_iot.find()
    docs = await cursor.to_list(length=200)
    for d in docs:
        d["_id"] = str(d["_id"])
    return docs

async def toggle_activo(dispositivo_id: str, activo: bool):
    from bson import ObjectId
    await db.dispositivos_iot.update_one(
        {"_id": ObjectId(dispositivo_id)},
        {"$set": {"activo": activo}}
    )
    return {"msg": "Actualizado"}