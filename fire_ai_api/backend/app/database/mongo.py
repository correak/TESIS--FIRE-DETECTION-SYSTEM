import os
from motor.motor_asyncio import AsyncIOMotorClient
from dotenv import load_dotenv
from bson import ObjectId
import asyncio

load_dotenv()

LOCAL_URI = os.getenv("MONGO_LOCAL", "mongodb://localhost:27017/")
local_client = AsyncIOMotorClient(LOCAL_URI)
local_db = local_client["fire_ai_database"]

ATLAS_URI = os.getenv("MONGO_URI", "")
atlas_client = AsyncIOMotorClient(ATLAS_URI) if ATLAS_URI else None
atlas_db = atlas_client["fire_ai_database"] if atlas_client else None

# Interruptor para activar/desactivar la sincronización con Atlas.
# Por defecto está DESACTIVADA. Para reactivarla, agrega en tu .env:
#   SYNC_ATLAS_ACTIVO=true
SYNC_ATLAS_ACTIVO = os.getenv("SYNC_ATLAS_ACTIVO", "false").lower() == "true"


def _clean(document: dict) -> dict:
    clean = {}
    for k, v in document.items():
        clean[k] = str(v) if isinstance(v, ObjectId) else v
    return clean


async def sync_to_atlas(collection_name: str, document: dict):
    if not SYNC_ATLAS_ACTIVO:
        return
    if atlas_db is None:
        print(" Atlas no configurado")
        return
    try:
        doc = _clean(document)
        doc_id = doc.get("_id")
        await atlas_db[collection_name].update_one(
            {"_id": doc_id}, {"$set": doc}, upsert=True
        )
        print(f" Sincronizado a Atlas: {collection_name}")
    except Exception as e:
        print(f" Error sincronizando a Atlas: {e}")


class SyncedCollection:
    def __init__(self, name, local_collection):
        self._name = name
        self._local = local_collection

    def __getattr__(self, attr):
        return getattr(self._local, attr)

    async def insert_one(self, document, *args, **kwargs):
        result = await self._local.insert_one(document, *args, **kwargs)
        if SYNC_ATLAS_ACTIVO:
            doc_copy = dict(document)
            doc_copy["_id"] = result.inserted_id
            asyncio.create_task(sync_to_atlas(self._name, doc_copy))
        return result

    async def insert_many(self, documents, *args, **kwargs):
        result = await self._local.insert_many(documents, *args, **kwargs)
        if SYNC_ATLAS_ACTIVO:
            for doc, _id in zip(documents, result.inserted_ids):
                doc_copy = dict(doc)
                doc_copy["_id"] = _id
                asyncio.create_task(sync_to_atlas(self._name, doc_copy))
        return result

    async def update_one(self, query, update, *args, **kwargs):
        result = await self._local.update_one(query, update, *args, **kwargs)
        if SYNC_ATLAS_ACTIVO:
            updated = await self._local.find_one(query)
            if updated:
                asyncio.create_task(sync_to_atlas(self._name, updated))
        return result


class SyncedDatabase:
    def __getattr__(self, name):
        return SyncedCollection(name, local_db[name])

    def __getitem__(self, name):
        return SyncedCollection(name, local_db[name])


db = SyncedDatabase()
users_collection = db["users"]
sensors_collection = db["sensores"]