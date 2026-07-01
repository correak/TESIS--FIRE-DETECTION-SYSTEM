from app.database.mongo import db
from datetime import datetime, timezone

async def crear_ticket(data: dict, user: dict):
    doc = {
        "nombre":      data.get("nombre"),
        "email":       user.get("email"),
        "descripcion": data.get("descripcion"),
        "user_id":     str(user["_id"]),
        "role":        user.get("role"),
        "estado":      "pendiente",
        "timestamp":   datetime.now(timezone.utc),
    }
    result = await db.tickets_soporte.insert_one(doc)
    doc["_id"] = str(result.inserted_id)
    return doc

async def get_tickets():
    cursor = db.tickets_soporte.find().sort("timestamp", -1).limit(100)
    docs = await cursor.to_list(length=100)
    for d in docs:
        d["_id"] = str(d["_id"])
        if d.get("timestamp"):
            d["timestamp"] = d["timestamp"].strftime("%d/%m/%Y %H:%M:%S")
    return docs

async def actualizar_estado(ticket_id: str, estado: str):
    from bson import ObjectId
    await db.tickets_soporte.update_one(
        {"_id": ObjectId(ticket_id)},
        {"$set": {"estado": estado}}
    )
    return {"msg": "Actualizado"}