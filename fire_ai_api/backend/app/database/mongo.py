import os
from dotenv import load_dotenv
from motor.motor_asyncio import AsyncIOMotorClient
from pymongo.errors import PyMongoError

load_dotenv()

MONGO_URI = os.getenv("MONGO_URI")
if not MONGO_URI:
    raise RuntimeError("Falta MONGO_URI en el archivo .env")

DB_NAME = "fire_ai_database"

client = AsyncIOMotorClient(
    MONGO_URI,
    serverSelectionTimeoutMS=10000
)

db = client[DB_NAME]
users_collection = db["users"]


def _limpiar(document):
    doc = document.copy()
    doc.pop("frame_b64", None)
    return doc


async def sync_to_atlas(collection_name, document):

    document = _limpiar(document)
    try:
        await db[collection_name].replace_one(
            {"_id": document["_id"]},
            document,
            upsert=True
        )
    except (PyMongoError, KeyError) as exc:
        print(f"Error al sincronizar {collection_name}: {exc}")
        raise


async def save_history(collection_name, document):

    document = _limpiar(document)
    try:
        result = await db[collection_name].insert_one(document)
        return result.inserted_id
    except PyMongoError as exc:
        print(f"Error al guardar historial en {collection_name}: {exc}")
        raise


async def ensure_indexes():

    try:
        await db["risk_history"].create_index(
            [("location_id", 1), ("timestamp", -1)]
        )
    except PyMongoError as exc:
        print(f"Error al crear índices: {exc}")