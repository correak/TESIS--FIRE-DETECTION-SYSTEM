from motor.motor_asyncio import AsyncIOMotorClient
from datetime import datetime

MONGO_URL = "mongodb://localhost:27017/"

client = AsyncIOMotorClient(MONGO_URL)
db = client["fire_ai_database"]

users_collection = db["users"]
sensors_collection = db["sensores"]

async def registrar_lectura(sensor_id, valor, usuario_id):
    lectura = {
        "sensor_id": sensor_id,
        "valor": valor,
        "usuario_id": usuario_id,
        "fecha": datetime.now()
    }
    result = await sensors_collection.insert_one(lectura)
    return result.inserted_id