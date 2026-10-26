"""
Descarga detecciones_camera, detecciones_fusion y detecciones_riesgo
desde MongoDB hacia un único archivo Excel (una hoja por colección).

INSTALAR DEPENDENCIAS (una sola vez):
    pip install pymongo pandas openpyxl

USO:
    python descargar_mongo.py

Ajusta MONGO_URI y DB_NAME abajo antes de correrlo.
"""

import pandas as pd
from pymongo import MongoClient
from datetime import datetime

# ============================================================
# CONFIGURACIÓN — AJUSTA ESTO
# ============================================================
MONGO_URI = "mongodb://localhost:27017"  
DB_NAME = "fire_ai_database"

COLECCIONES = ["detecciones_camara", "detecciones_fusion", "detecciones_riesgo", "evidencias_video", "sensores", "alerts_send"]

# Si quieres EXCLUIR las alertas de prueba (las que tienen sufijo -incendio_XX,
# -vela_XX, -sin_fuego_XX en location_id), deja esto en True.
EXCLUIR_PRUEBAS = True
CAMPO_LOCATION_ID = "location_id"  # ajusta si el campo se llama distinto

# Límite opcional de documentos por colección (None = todos)
LIMITE = None


def limpiar_para_excel(df: pd.DataFrame) -> pd.DataFrame:
    """Convierte campos no serializables (ObjectId, binarios, dicts anidados) a texto."""
    for col in df.columns:
        df[col] = df[col].apply(
            lambda x: str(x) if not isinstance(x, (int, float, str, bool, type(None))) else x
        )
    return df


def main():
    client = MongoClient(MONGO_URI)
    db = client[DB_NAME]

    ts = datetime.now().strftime("%Y%m%d_%H%M%S")
    out_path = f"mongo_export_{ts}.xlsx"

    with pd.ExcelWriter(out_path, engine="openpyxl") as writer:
        for nombre_coleccion in COLECCIONES:
            print(f"Descargando {nombre_coleccion} ...")
            col = db[nombre_coleccion]

            query = {}
            if EXCLUIR_PRUEBAS:
                query[CAMPO_LOCATION_ID] = {
                    "$not": {"$regex": r"-(incendio|vela|sin_fuego)_\d+$"}
                }

            cursor = col.find(query)
            if LIMITE:
                cursor = cursor.limit(LIMITE)

            docs = list(cursor)
            print(f"  → {len(docs)} documentos encontrados")

            if not docs:
                pd.DataFrame(
                    [{"info": "Sin documentos (revisa nombre de colección o filtro)"}]
                ).to_excel(writer, sheet_name=nombre_coleccion[:31], index=False)
                continue

            df = pd.json_normalize(docs)
            if "_id" in df.columns:
                df["_id"] = df["_id"].astype(str)
            df = limpiar_para_excel(df)

            # Excel limita nombres de hoja a 31 caracteres
            df.to_excel(writer, sheet_name=nombre_coleccion[:31], index=False)

    client.close()
    print(f"\nListo → {out_path}")


if __name__ == "__main__":
    main()