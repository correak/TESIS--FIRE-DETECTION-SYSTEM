import os
from dotenv import load_dotenv
from pymongo import MongoClient

load_dotenv()

uri = os.getenv("MONGO_URI")

if not uri:
    raise SystemExit("No se encontró MONGO_URI en .env")

try:
    with MongoClient(uri, serverSelectionTimeoutMS=10000) as client:
        client.admin.command("ping")
        print("¡Conexión con MongoDB Atlas exitosa!")

except Exception as e:
    print(f"Falló la conexión: {type(e).__name__}")
    print(e)