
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


async def sync_to_atlas(collection_name, document):
    """Sincroniza un documento individual con la base configurada."""
    document = document.copy()
    document.pop("frame_b64", None)

    try:
        await db[collection_name].replace_one(
            {"_id": document["_id"]},
            document,
            upsert=True
        )
    except (PyMongoError, KeyError) as exc:
        print(f"Error al sincronizar {collection_name}: {exc}")
        raise
