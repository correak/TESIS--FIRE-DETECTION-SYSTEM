import os
from dotenv import load_dotenv
from pymongo import MongoClient, ReplaceOne

load_dotenv()

LOCAL = os.getenv("MONGO_LOCAL", "mongodb://localhost:27017/")
ATLAS = os.getenv("MONGO_URI")

if not ATLAS:
    raise SystemExit("ERROR: No se encontró MONGO_URI en el archivo .env")

DB_NAME = "fire_ai_database"

# Solo estas colecciones se sincronizan.
# Agrega "locations" si también necesitas copiar la ubicación.
INCLUIR = ["users"]

# Filtro por colección: solo se copian los documentos que coincidan.
# Si una colección no está aquí, se copia completa.
FILTROS = {
    "users": {"email": "vecino.402@gmail.com"},
    "locations": {"location_id": "TORRES-LIMA-01"},
}

# Omitir frames grandes codificados en base64.
OMITIR_FRAMES = True

local_client = MongoClient(LOCAL, serverSelectionTimeoutMS=5000)
atlas_client = MongoClient(ATLAS, serverSelectionTimeoutMS=10000)

try:
    # Comprobar las conexiones.
    local_client.admin.command("ping")
    atlas_client.admin.command("ping")

    local = local_client[DB_NAME]
    atlas = atlas_client[DB_NAME]

    existentes = local.list_collection_names()
    print("\nColecciones en la base local:")
    for nombre in existentes:
        print(f" - {nombre}")

    colecciones = [n for n in existentes if n in INCLUIR]

    if not colecciones:
        raise SystemExit(
            f"\nNinguna de {INCLUIR} existe en la base local. "
            "Revisa el nombre de la colección en la lista de arriba."
        )

    print("\nSe sincronizarán:")
    for nombre in colecciones:
        print(f" - {nombre}  (filtro: {FILTROS.get(nombre, 'ninguno')})")

    confirmar = input("\nEscribe SI para copiar los datos a Atlas: ")

    if confirmar != "SI":
        raise SystemExit("Operación cancelada.")

    for nombre in colecciones:
        operaciones = []
        total = 0

        for doc in local[nombre].find(FILTROS.get(nombre, {})):
            if OMITIR_FRAMES:
                doc.pop("frame_b64", None)

            operaciones.append(
                ReplaceOne({"_id": doc["_id"]}, doc, upsert=True)
            )

            if len(operaciones) == 500:
                atlas[nombre].bulk_write(operaciones, ordered=False)
                total += len(operaciones)
                operaciones = []

        if operaciones:
            atlas[nombre].bulk_write(operaciones, ordered=False)
            total += len(operaciones)

        print(f"{nombre}: {total} documentos procesados")

    print("\nProceso finalizado.")

finally:
    local_client.close()
    atlas_client.close()