import asyncio
from datetime import datetime, timezone, timedelta
from zoneinfo import ZoneInfo

from app.database.mongo import db
from app.monitoreo.calibracion import get_umbrales_adaptivos, tiene_deteccion_camara_reciente
from app.alert.alerts_service import disparar_alerta_hibrida
from app.utils.location import regex_complejo

LIMA = ZoneInfo("America/Lima")
VENTANA_ALERTAS_ACTIVAS = timedelta(hours=24)
COOLDOWN_NOTIFICACION = timedelta(minutes=5)

ultimas_notificaciones: dict = {}


# ═════════════ Helpers ═════════════

def _a_lima(ts: datetime) -> datetime:
    """Convierte un timestamp (UTC, naive o aware) a hora de Lima."""
    if ts.tzinfo is None:
        ts = ts.replace(tzinfo=timezone.utc)
    return ts.astimezone(LIMA)


def _supera(valor, umbrales: dict, clave: str, nivel: str) -> bool:
    """True si `valor` alcanza el umbral `nivel` de `clave`. Si no hay umbral, False."""
    u = umbrales.get(clave) or {}
    return nivel in u and valor >= u[nivel]


def calcular_nivel(doc: dict, umbrales: dict) -> str:
    lecturas = {
        "humo":        doc.get("humo", 0),
        "gas":         doc.get("gas", 0),
        "temperatura": doc.get("temperatura", 0),
        "co":          doc.get("co", 0),     # antes se ignoraba
        "aire":        doc.get("aire", 0),   # antes se ignoraba
    }
    for clave_umbral, etiqueta in (("critical", "CRITICAL"), ("high", "HIGH"), ("medium", "MEDIUM")):
        if any(_supera(v, umbrales, k, clave_umbral) for k, v in lecturas.items()):
            return etiqueta
    return "LOW"


# ═════════════ Ingesta de datos ═════════════

async def guardar_datos_sensor(data: dict):
    location_id = data.get("location_id")

    doc = {
        "location_id":     location_id,
        "residencia_id":   data.get("residencia_id"),
        "user_id":         data.get("user_id"),
        "humo":            data.get("humo", 0),
        "gas":             data.get("gas", 0),
        "temperatura":     data.get("temperatura", 0),
        "aire":            data.get("aire", 0),
        "humedad":         data.get("humedad", 0),
        "co":              data.get("co", 0),
        "nivel_esp32_raw": data.get("nivel_esp32", "NORMAL"),
        "timestamp":       datetime.now(timezone.utc),
    }

    umbrales = await get_umbrales_adaptivos(location_id)
    nivel = calcular_nivel(doc, umbrales)
    doc["nivel"] = nivel
    # trazabilidad: de dónde vino este nivel
    doc["fuente_nivel"] = "sensor_adaptativo"

    await db.sensores.insert_one(doc)

    if nivel in ("HIGH", "CRITICAL"):
        camara_activa = await tiene_deteccion_camara_reciente(location_id)

        if camara_activa:
            # El motor de fusión (risk.py) ya está evaluando esta ubicación
            # con cámara + sensores. Evitamos disparar una alerta duplicada;
            # la decisión oficial la toma el consenso de 7 expertos.
            print(f"[SENSOR] Nivel {nivel} detectado, pero cámara activa en {location_id} "
                  f"— se omite alerta redundante (la generará el motor de fusión).")
            return nivel

        # Modo de respaldo: no hay análisis de cámara reciente (posible
        # desconexión, poca luz, o cámara no disponible). El módulo de
        # sensores asume el rol de alerta primaria.
        print(f"[SENSOR-FALLBACK] Sin detección de cámara reciente en {location_id}. "
              f"Disparando alerta desde módulo de sensores (modo respaldo).")

        ahora = datetime.now(timezone.utc)
        ultima = ultimas_notificaciones.get(location_id)
        if not ultima or (ahora - ultima) > COOLDOWN_NOTIFICACION:
            user = await db.users.find_one({"vivienda.location_id": location_id})
            if user and user.get("telefono"):
                asyncio.create_task(
                    disparar_alerta_hibrida(
                        phone=user["telefono"],
                        sensor="humo",
                        valor=doc["humo"],
                        user_id=str(user["_id"]),
                        location_id=location_id,
                        nivel=nivel,
                        score=0,
                        sensores={
                            "humo":        doc.get("humo", 0),
                            "gas":         doc.get("gas", 0),
                            "temperatura": doc.get("temperatura", 0),
                            "co":          doc.get("co", 0),
                            "humedad":     doc.get("humedad", 0),
                        },
                        fuego=0,
                        humo=doc.get("humo", 0),
                        residente=f"{user.get('nombre', '')} {user.get('apellido', '')}".strip(),
                    )
                )
            ultimas_notificaciones[location_id] = ahora

    return nivel


# ═════════════ Agregados (superadmin / adminlocal) ═════════════

async def _get_sensores_agregados(match: dict) -> dict:
    """
    Toma la ÚLTIMA lectura de CADA location_id que matchea el filtro, y
    promedia esas lecturas entre todas las ubicaciones.
    """
    pipeline = [
        {"$match": match},
        {"$sort": {"timestamp": -1}},
        {"$group": {
            "_id": "$location_id",
            "humo":        {"$first": "$humo"},
            "gas":         {"$first": "$gas"},
            "temperatura": {"$first": "$temperatura"},
            "co":          {"$first": "$co"},
            "humedad":     {"$first": "$humedad"},
        }},
        {"$group": {
            "_id": None,
            "humo_prom":     {"$avg": "$humo"},
            "gas_prom":      {"$avg": "$gas"},
            "temp_prom":     {"$avg": "$temperatura"},
            "temp_max":      {"$max": "$temperatura"},
            "co_prom":       {"$avg": "$co"},
            "humedad_prom":  {"$avg": "$humedad"},
            "n_ubicaciones": {"$sum": 1},
        }},
    ]
    res = await db.sensores.aggregate(pipeline).to_list(1)
    if not res:
        return {"humo": 0, "gas": 0, "temperatura": 0, "temperatura_max": 0,
                "co": 0, "humedad": 0, "n_ubicaciones_reportando": 0}
    r = res[0]
    return {
        "humo":                     round(r.get("humo_prom") or 0, 1),
        "gas":                      round(r.get("gas_prom") or 0, 1),
        "temperatura":              round(r.get("temp_prom") or 0, 1),
        "temperatura_max":          round(r.get("temp_max") or 0, 1),
        "co":                       round(r.get("co_prom") or 0, 1),
        "humedad":                  round(r.get("humedad_prom") or 0, 1),
        "n_ubicaciones_reportando": r.get("n_ubicaciones", 0),
    }


async def _get_historial_agregado(match: dict, limit_puntos: int = 60) -> list:
    """
    Serie de tiempo con el PROMEDIO por minuto entre todas las ubicaciones
    que matchean el filtro. La hora sale ya en horario de Lima.
    """
    pipeline = [
        {"$match": match},
        {"$sort": {"timestamp": -1}},
        {"$limit": limit_puntos * 20},
        {"$group": {
            "_id": {"$dateToString": {"format": "%Y-%m-%dT%H:%M", "date": "$timestamp"}},
            "humo":        {"$avg": "$humo"},
            "gas":         {"$avg": "$gas"},
            "temperatura": {"$avg": "$temperatura"},
            "timestamp":   {"$first": "$timestamp"},
        }},
        {"$sort": {"timestamp": -1}},
        {"$limit": limit_puntos},
        {"$sort": {"timestamp": 1}},
    ]
    docs = await db.sensores.aggregate(pipeline).to_list(limit_puntos)
    return [{
        "fecha":       _a_lima(d["timestamp"]).strftime("%H:%M:%S"),
        "humo":        round(d.get("humo") or 0, 1),
        "gas":         round(d.get("gas") or 0, 1),
        "temperatura": round(d.get("temperatura") or 0, 1),
    } for d in docs]


async def _get_estado_agregado(match: dict) -> dict:
    """
    Nivel/score reales del edificio o distrito: el nivel más grave visto
    recientemente y el score promedio de los últimos 30 minutos.
    """
    peor = await db.detecciones_riesgo.find_one(
        {**match, "nivel": {"$in": ["CRITICAL", "HIGH", "MEDIUM"]}},
        sort=[("timestamp", -1)]
    )
    hace_30min = datetime.now(timezone.utc) - timedelta(minutes=30)
    pipeline_score = [
        {"$match": {**match, "timestamp": {"$gte": hace_30min}}},
        {"$group": {"_id": None, "score_prom": {"$avg": "$score"}}},
    ]
    score_res = await db.detecciones_riesgo.aggregate(pipeline_score).to_list(1)
    score = score_res[0].get("score_prom") if score_res else None
    return {
        "estado_sistema":  peor["nivel"] if peor else "NORMAL",
        "probabilidad_ia": round(score, 1) if score is not None else 0,
    }


# ═════════════ Rachas (residente) ═════════════

async def _calcular_rachas(loc_id: str) -> tuple[int, int]:
    """
    Una sola consulta (antes hasta 365).
    Devuelve (racha_actual_en_días, mejor_racha_en_días) de días sin alertas HIGH/CRITICAL.
    """
    hoy = datetime.now(LIMA).date()
    desde = datetime.now(timezone.utc) - timedelta(days=365)

    res = await db.detecciones_riesgo.aggregate([
        {"$match": {
            "location_id": loc_id,
            "nivel":       {"$in": ["HIGH", "CRITICAL"]},
            "timestamp":   {"$gte": desde},
        }},
        {"$group": {"_id": {"$dateToString": {
            "format": "%Y-%m-%d", "date": "$timestamp", "timezone": "America/Lima",
        }}}},
    ]).to_list(400)
    dias_con_alerta = {r["_id"] for r in res}

    # Racha actual: días consecutivos sin alerta hasta hoy
    racha = 0
    for i in range(365):
        if (hoy - timedelta(days=i)).isoformat() in dias_con_alerta:
            break
        racha += 1

    # Mejor racha en el último año
    mejor = actual = 0
    for i in range(365):
        if (hoy - timedelta(days=i)).isoformat() in dias_con_alerta:
            actual = 0
        else:
            actual += 1
            mejor = max(mejor, actual)

    return racha, mejor


# ═════════════ Dashboard ═════════════

async def get_dashboard_summary(current_user: dict):
    try:
        role = current_user.get("role")
        desde_activas = datetime.now(timezone.utc) - VENTANA_ALERTAS_ACTIVAS

        # ── SUPERADMIN ──
        if role == "superadmin":
            match: dict = {}
            total_users = await db.users.count_documents({"role": "user"})
            total_camaras = await db.cameras.count_documents({})
            alertas_activas = await db.detecciones_riesgo.count_documents({
                "nivel":     {"$in": ["HIGH", "CRITICAL"]},
                "timestamp": {"$gte": desde_activas},
            })

            sensores_agg = await _get_sensores_agregados(match)
            historial = await _get_historial_agregado(match)
            estado = await _get_estado_agregado(match)

            return {
                "sensores":          sensores_agg,
                "historial":         historial,
                "probabilidad_ia":   estado["probabilidad_ia"],
                "estado_sistema":    estado["estado_sistema"],
                "total_residencias": total_users,
                "total_camaras":     total_camaras,
                "alertas_activas":   alertas_activas,
            }

        # ── ADMINLOCAL ──
        elif role == "adminlocal":
            loc_id = (current_user.get("vivienda") or {}).get("location_id")

            if not loc_id:
                return {
                    "sensores":          {"humo": 0, "gas": 0, "temperatura": 0, "n_ubicaciones_reportando": 0},
                    "historial":         [],
                    "probabilidad_ia":   0,
                    "estado_sistema":    "Sin Ubicación",
                    "total_residencias": 0,
                    "total_camaras":     0,
                    "alertas_activas":   0,
                }

            rx = regex_complejo(loc_id)
            match = {"location_id": rx}

            total_users = await db.users.count_documents(
                {"vivienda.location_id": rx, "role": "user"}
            )
            total_camaras = await db.cameras.count_documents(match)
            alertas_activas = await db.detecciones_riesgo.count_documents({
                **match,
                "nivel":     {"$in": ["HIGH", "CRITICAL"]},
                "timestamp": {"$gte": desde_activas},
            })

            sensores_agg = await _get_sensores_agregados(match)
            historial = await _get_historial_agregado(match)
            estado = await _get_estado_agregado(match)

            return {
                "sensores":          sensores_agg,
                "historial":         historial,
                "probabilidad_ia":   estado["probabilidad_ia"],
                "estado_sistema":    estado["estado_sistema"],
                "total_residencias": total_users,
                "total_camaras":     total_camaras,
                "alertas_activas":   alertas_activas,
            }

        # ── USER (residente) ──
        else:
            vivienda = current_user.get("vivienda") or {}
            loc_id = vivienda.get("location_id")

            if not loc_id:
                return {
                    "sensores":        {"humo": 0, "gas": 0, "temperatura": 0},
                    "historial":       [],
                    "probabilidad_ia": 0,
                    "estado_sistema":  "Sin Ubicación",
                    "total_camaras":   0,
                    "total_sensores":  0,
                    "racha_semanas":   0,
                    "mejor_racha":     0,
                }

            ultima = await db.sensores.find_one(
                {"location_id": loc_id}, sort=[("timestamp", -1)]
            )
            raw = await db.sensores.find(
                {"location_id": loc_id}
            ).sort("timestamp", -1).limit(60).to_list(60)

            riesgo = await db.detecciones_riesgo.find_one(
                {"location_id": loc_id}, sort=[("timestamp", -1)]
            )

            camaras = await db.cameras.count_documents(
                {"user_id": str(current_user["_id"])}
            )
            sensores_count = await db.sensores_registrados.count_documents(
                {"location_id": loc_id}
            )

            racha, mejor_racha = await _calcular_rachas(loc_id)

            return {
                "sensores": {
                    "humo":        ultima.get("humo", 0) if ultima else 0,
                    "gas":         ultima.get("gas", 0) if ultima else 0,
                    "temperatura": ultima.get("temperatura", 0) if ultima else 0,
                    "co":          ultima.get("co", 0) if ultima else 0,
                    "humedad":     ultima.get("humedad", 0) if ultima else 0,
                },
                "historial": [{
                    "fecha":       _a_lima(d["timestamp"]).strftime("%H:%M:%S"),
                    "humo":        d.get("humo", 0),
                    "gas":         d.get("gas", 0),
                    "temperatura": d.get("temperatura", 0),
                } for d in reversed(raw)],
                "probabilidad_ia": riesgo.get("score", 0) if riesgo else 0,
                "estado_sistema":  riesgo.get("nivel", "Sin datos") if riesgo else "Sin datos",
                "total_camaras":   camaras,
                "total_sensores":  sensores_count,
                "racha_semanas":   racha // 7,
                "mejor_racha":     mejor_racha // 7,
            }

    except Exception as e:
        print(f"Error dashboard: {e}")
        return {
            "sensores":        {"humo": 0, "gas": 0, "temperatura": 0},
            "historial":       [],
            "probabilidad_ia": 0,
            "estado_sistema":  "Error",
        }