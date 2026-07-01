import os
from motor.motor_asyncio import AsyncIOMotorClient
from dotenv import load_dotenv
from bson import ObjectId

load_dotenv()

## base de datos no relacional local

LOCAL_URI = os.getenv("MONGO_LOCAL", "mongodb://localhost:27017/")
local_client = AsyncIOMotorClient(LOCAL_URI)
local_db = local_client["fire_ai_database"]

#sincronización con Atlas (nube)
ATLAS_URI = os.getenv("MONGO_URI", "")
atlas_client = AsyncIOMotorClient(ATLAS_URI) if ATLAS_URI else None
atlas_db = atlas_client["fire_ai_database"] if atlas_client else None

##por evaluar
db = local_db
users_collection = local_db["users"]
sensors_collection = local_db["sensores"]

# función para sincronizar datos a Atlas

async def sync_to_atlas(collection_name: str, document: dict):
    if atlas_db is None:
        print(" Atlas no configurado")
        return
    try:
        doc_id = document.get("_id")
        doc = {}
        for k, v in document.items():
            if k == "_id":
                continue
            elif isinstance(v, ObjectId):
                doc[k] = str(v)
            else:
                doc[k] = v
        await atlas_db[collection_name].update_one(
            {"_id": doc_id},
            {"$set": doc},
            upsert=True
        )
        print(f" Sincronizado a Atlas: {collection_name}")
    except Exception as e:
        print(f" Error sincronizando a Atlas: {e}")