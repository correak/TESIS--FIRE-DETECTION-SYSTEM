"""
Sube a Atlas SOLO lo que es nuevo (colecciones o documentos que no existen
alla, comparando por _id). No modifica ni borra nada de lo que ya hay en Atlas.

.env necesita:
    MONGO_URI=<URI de Atlas>          (el mismo que usa tu backend)
    LOCAL_URI=mongodb://localhost:27017   (base de origen)

Uso:
    pip install pymongo python-dotenv
    python sync_to_atlas.py --dry-run    # solo muestra que subiria
    python sync_to_atlas.py              # sube lo nuevo
"""
import argparse
import os

from dotenv import load_dotenv
from pymongo import MongoClient
from pymongo.errors import BulkWriteError

load_dotenv()

ATLAS_URI = os.getenv("MONGO_URI")
LOCAL_URI = os.getenv("LOCAL_URI", "mongodb://localhost:27017")
DB_NAME = "fire_ai_database"
BATCH = 1000

# Colecciones que NO quieres subir (ej. temporales o muy pesadas)
EXCLUIR = set()


def main(dry_run: bool):
    if not ATLAS_URI:
        raise RuntimeError("Falta MONGO_URI en el archivo .env")
    if ATLAS_URI.strip() == LOCAL_URI.strip():
        raise RuntimeError("LOCAL_URI y MONGO_URI son iguales: no hay nada que sincronizar")

    origen = MongoClient(LOCAL_URI, serverSelectionTimeoutMS=10000)[DB_NAME]
    destino = MongoClient(ATLAS_URI, serverSelectionTimeoutMS=10000)[DB_NAME]

    colecciones_destino = set(destino.list_collection_names())
    total_nuevos = 0

    for nombre in sorted(origen.list_collection_names()):
        if nombre.startswith("system.") or nombre in EXCLUIR:
            continue

        es_nueva = nombre not in colecciones_destino
        src, dst = origen[nombre], destino[nombre]
        nuevos = 0
        lote = []

        def volcar(lote):
            """Inserta del lote solo los _id que no estan en Atlas."""
            ids = [d["_id"] for d in lote]
            existentes = {d["_id"] for d in dst.find({"_id": {"$in": ids}}, {"_id": 1})}
            faltan = [d for d in lote if d["_id"] not in existentes]
            if faltan and not dry_run:
                try:
                    dst.insert_many(faltan, ordered=False)
                except BulkWriteError:
                    pass  # duplicados por carrera: se ignoran
            return len(faltan)

        for doc in src.find():
            lote.append(doc)
            if len(lote) >= BATCH:
                nuevos += volcar(lote)
                lote = []
        if lote:
            nuevos += volcar(lote)

        total_nuevos += nuevos
        etiqueta = "COLECCION NUEVA" if es_nueva else "existente"
        if nuevos or es_nueva:
            print(f"{nombre:<28} {etiqueta:<16} +{nuevos} documentos")
        else:
            print(f"{nombre:<28} {etiqueta:<16} sin cambios")

    modo = "(simulacion, no se escribio nada)" if dry_run else "subidos"
    print(f"\nTotal de documentos nuevos {modo}: {total_nuevos}")


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--dry-run", action="store_true")
    main(ap.parse_args().dry_run)