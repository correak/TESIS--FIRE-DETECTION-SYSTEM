# sync_admin.py
import asyncio
from app.database.mongo import users_collection, sync_to_atlas

async def sincronizar():
    user = await users_collection.find_one({"email": "admin.global@fire.com"})
    if not user:
        print("No se encontró el usuario en local")
        return
    await sync_to_atlas("users", user)
    print("Sincronizado a Atlas")

asyncio.run(sincronizar())