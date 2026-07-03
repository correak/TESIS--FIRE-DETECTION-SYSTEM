import asyncio
from app.database.mongo import users_collection, sync_to_atlas

emails_a_sincronizar = [
    "admin.torres@fire.com",
    "vecino.402@gmail.com",
]


async def sincronizar():
    for email in emails_a_sincronizar:
        user = await users_collection.find_one({"email": email})
        if not user:
            print(f"No encontrado en local: {email}")
            continue
        await sync_to_atlas("users", user)
        print(f"Sincronizado a Atlas: {email}")

asyncio.run(sincronizar())
