from app.database.mongo import db
from datetime import datetime, timezone
from bson import ObjectId
from bson.errors import InvalidId


async def registrar_dispositivo(data: dict, user_id: str):
    doc = {
        "nombre":           data.get("nombre"),
        # normalizado
        "tipo":             (data.get("tipo") or "esp32").lower(),
        "location_id":      data.get("location_id"),
        "ubicacion_fisica": data.get("ubicacion_fisica"),
        "lat":              data.get("lat"),
        "lng":              data.get("lng"),
        "mac_address":      data.get("mac_address"),
        "sensores":         list(dict.fromkeys(
            s.strip().upper() for s in (data.get("sensores") or []) if s and s.strip()
        )),
        "activo":           True,
        "user_id":          user_id,
        "fecha_registro":   datetime.now(timezone.utc),
    }
    result = await db.dispositivos_iot.insert_one(doc)
    doc["_id"] = str(result.inserted_id)
    return doc


async def get_dispositivos_por_location(location_id: str | None):
    if not location_id:
        return []
    docs = await db.dispositivos_iot.find({"location_id": location_id}).to_list(50)
    for d in docs:
        d["_id"] = str(d["_id"])
    return docs


async def get_todos_dispositivos():
    docs = await db.dispositivos_iot.find().to_list(200)
    for d in docs:
        d["_id"] = str(d["_id"])
    return docs


async def get_dispositivo(dispositivo_id: str):
    try:
        oid = ObjectId(dispositivo_id)
    except (InvalidId, TypeError):
        return None
    return await db.dispositivos_iot.find_one({"_id": oid})


async def toggle_activo(dispositivo_id: str, activo: bool):
    try:
        oid = ObjectId(dispositivo_id)
    except (InvalidId, TypeError):
        return {"msg": "ID inválido", "ok": False}
    res = await db.dispositivos_iot.update_one({"_id": oid}, {"$set": {"activo": activo}})
    return {"msg": "Actualizado" if res.matched_count else "No encontrado", "ok": bool(res.matched_count)}
