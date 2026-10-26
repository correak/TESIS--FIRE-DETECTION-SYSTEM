from app.database.mongo import db
from datetime import datetime, timezone, timedelta

# valores promedio de sensores en condiciones normales para cada vivienda
async def calcular_baseline(location_id: str) -> dict:
    hace_24h = datetime.now(timezone.utc) - timedelta(hours=24)

    muestras = await db.sensores.find({
        "location_id": location_id,
        "nivel":       "NORMAL",
        "timestamp":   {"$gte": hace_24h}
    }).to_list(500)

    if len(muestras) < 10:
        return None
# si hay suficientes muestras, calculamos el baseline como el promedio de cada sensor en las condiciones normales de las ultims 24 horas

    baseline = {
        "humo":        sum(m.get("humo", 0)        for m in muestras) / len(muestras),
        "gas":         sum(m.get("gas", 0)         for m in muestras) / len(muestras),
        "temperatura": sum(m.get("temperatura", 0) for m in muestras) / len(muestras),
        "aire":        sum(m.get("aire", 0)        for m in muestras) / len(muestras),
        "muestras":    len(muestras),
        "timestamp":   datetime.now(timezone.utc),
    }

    await db.sensor_baseline.update_one(
        {"location_id": location_id},
        {"$set": {**baseline, "location_id": location_id}},
        upsert=True
    )

    return baseline


async def get_umbrales_adaptivos(location_id: str) -> dict:
    baseline = await db.sensor_baseline.find_one(
        {"location_id": location_id}
    )

    if not baseline:
        return {
            "humo":        {"alerta": 150, "medium": 300, "high": 600,  "critical": 900},
            "gas":         {"alerta": 100, "medium": 200, "high": 500,  "critical": 800},
            "temperatura": {"alerta": 35,  "medium": 45,  "high": 65,   "critical": 85},
            "aire":        {"alerta": 100, "medium": 300, "high": 600,  "critical": 900},
        }

    return {
        "humo": {
            "alerta":   baseline["humo"] * 1.3,
            "medium":   baseline["humo"] * 1.8,
            "high":     baseline["humo"] * 2.5,
            "critical": baseline["humo"] * 3.5,
        },
        "gas": {
            "alerta":   baseline["gas"] * 1.3,
            "medium":   baseline["gas"] * 1.8,
            "high":     baseline["gas"] * 2.5,
            "critical": baseline["gas"] * 3.5,
        },
        "temperatura": {
            "alerta":   baseline["temperatura"] + 10,
            "medium":   baseline["temperatura"] + 20,
            "high":     baseline["temperatura"] + 35,
            "critical": baseline["temperatura"] + 50,
        },
        "aire": {
            "alerta":   baseline["aire"] * 1.3,
            "medium":   baseline["aire"] * 1.8,
            "high":     baseline["aire"] * 2.5,
            "critical": baseline["aire"] * 3.5,
        },
    }


async def tiene_deteccion_camara_reciente(location_id: str, minutos: int = 2) -> bool:
    """
    Verifica si el motor de fusión (cámara + sensores) analizó
    esta ubicación en los últimos `minutos`. Si es así, significa
    que el sistema de cámara está activo y debe ser la fuente
    oficial de alertas — el módulo de sensores no debe duplicar.
    """
    limite = datetime.now(timezone.utc) - timedelta(minutes=minutos)
    doc = await db.detecciones_fusion.find_one({
        "location_id": location_id,
        "timestamp": {"$gte": limite}
    })
    return doc is not None