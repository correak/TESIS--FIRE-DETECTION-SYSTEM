from app.database.mongo import db
from datetime import datetime, timezone, timedelta, date
from app.monitoreo.calibracion import get_umbrales_adaptivos, tiene_deteccion_camara_reciente
from app.alert.alerts_service import disparar_alerta_hibrida

ultimas_notificaciones = {}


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

        ahora = datetime.now()
        ultima = ultimas_notificaciones.get(location_id)
        if not ultima or (ahora - ultima) > timedelta(minutes=5):
            user = await db.users.find_one({"vivienda.location_id": location_id})
            if user and user.get("telefono"):
                import asyncio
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
                        residente=f"{user.get('nombre', '')} {user.get('apellido', '')}".strip(
                        ),
                    )
                )
            ultimas_notificaciones[location_id] = ahora

    return nivel


def calcular_nivel(doc: dict, umbrales: dict) -> str:
    humo = doc.get("humo", 0)
    gas = doc.get("gas", 0)
    temp = doc.get("temperatura", 0)

    if (humo >= umbrales["humo"]["critical"] or
        gas >= umbrales["gas"]["critical"] or
            temp >= umbrales["temperatura"]["critical"]):
        return "CRITICAL"

    if (humo >= umbrales["humo"]["high"] or
        gas >= umbrales["gas"]["high"] or
            temp >= umbrales["temperatura"]["high"]):
        return "HIGH"

    if (humo >= umbrales["humo"]["medium"] or
        gas >= umbrales["gas"]["medium"] or
            temp >= umbrales["temperatura"]["medium"]):
        return "MEDIUM"

    if (humo >= umbrales["humo"]["alerta"] or
        gas >= umbrales["gas"]["alerta"] or
            temp >= umbrales["temperatura"]["alerta"]):
        return "LOW"

    return "LOW"


async def _get_sensores_agregados(match: dict) -> dict:
    """
    Toma la ÚLTIMA lectura de CADA location_id que matchea el filtro, y
    promedia esas lecturas entre todas las ubicaciones. Reemplaza el
    "último sensor global/de la zona" que mostraba el valor de UN
    departamento al azar como si fuera representativo de todo el edificio
    o distrito.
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
        "humo":                    round(r.get("humo_prom", 0), 1),
        "gas":                     round(r.get("gas_prom", 0), 1),
        "temperatura":             round(r.get("temp_prom", 0), 1),
        "temperatura_max":         round(r.get("temp_max", 0), 1),
        "co":                      round(r.get("co_prom", 0), 1),
        "humedad":                 round(r.get("humedad_prom", 0), 1),
        "n_ubicaciones_reportando": r.get("n_ubicaciones", 0),
    }


async def _get_historial_agregado(match: dict, limit_puntos: int = 60) -> list:
    """
    Serie de tiempo con el PROMEDIO por minuto entre todas las ubicaciones
    que matchean el filtro. Antes se mostraban lecturas crudas de distintos
    departamentos intercaladas en la misma línea, lo cual no representa
    nada real a nivel edificio/distrito.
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
        {"$sort": {"timestamp": 1}},
        {"$limit": limit_puntos},
    ]
    docs = await db.sensores.aggregate(pipeline).to_list(limit_puntos)
    return [{
        "fecha":       d["timestamp"].strftime("%H:%M:%S"),
        "humo":        round(d.get("humo", 0), 1),
        "gas":         round(d.get("gas", 0), 1),
        "temperatura": round(d.get("temperatura", 0), 1),
    } for d in docs]


async def _get_estado_agregado(match: dict) -> dict:
    """
    Nivel/score reales del edificio o distrito: el nivel más grave visto
    recientemente (no un doc suelto) y el score promedio de los últimos
    30 minutos (no el 0 hardcodeado que había antes).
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
    return {
        "estado_sistema":  peor["nivel"] if peor else "NORMAL",
        "probabilidad_ia": round(score_res[0]["score_prom"], 1) if score_res and score_res[0].get("score_prom") is not None else 0,
    }


# ── ÚNICA definición de get_dashboard_summary ──
async def get_dashboard_summary(current_user: dict):
    try:
        role = current_user.get("role")

        # ── SUPERADMIN ──
        if role == "superadmin":
            match = {}
            total_users = await db.users.count_documents({"role": "user"})
            total_camaras = await db.cameras.count_documents({})
            alertas_activas = await db.detecciones_riesgo.count_documents(
                {"nivel": {"$in": ["HIGH", "CRITICAL"]}}
            )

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
            loc_id = current_user.get("vivienda", {}).get("location_id")
            match = {"location_id": {"$regex": f"^{loc_id}"}} if loc_id else {"location_id": "__nunca__"}

            total_users = await db.users.count_documents(
                {"vivienda.location_id": {"$regex": f"^{loc_id}"}, "role": "user"}
            ) if loc_id else 0
            total_camaras = await db.cameras.count_documents(match) if loc_id else 0
            alertas_activas = await db.detecciones_riesgo.count_documents(
                {**match, "nivel": {"$in": ["HIGH", "CRITICAL"]}}
            ) if loc_id else 0

            sensores_agg = await _get_sensores_agregados(match) if loc_id else {"humo": 0, "gas": 0, "temperatura": 0, "n_ubicaciones_reportando": 0}
            historial = await _get_historial_agregado(match) if loc_id else []
            estado = await _get_estado_agregado(match) if loc_id else {"estado_sistema": "Sin Ubicación", "probabilidad_ia": 0}

            return {
                "sensores":          sensores_agg,
                "historial":         historial,
                "probabilidad_ia":   estado["probabilidad_ia"],
                "estado_sistema":    estado["estado_sistema"],
                "total_residencias": total_users,
                "total_camaras":     total_camaras,
                "alertas_activas":   alertas_activas,
            }

        # ── USER (residente) — SIN CAMBIOS, ya usaba su propio location_id ──
        else:
            vivienda = current_user.get("vivienda", {})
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

            racha = 0
            mejor_racha = 0
            check = date.today()
            for _ in range(365):
                inicio = datetime(check.year, check.month, check.day, tzinfo=timezone.utc)
                fin = inicio + timedelta(days=1)
                tiene_alerta = await db.detecciones_riesgo.find_one({
                    "location_id": loc_id,
                    "nivel":       {"$in": ["HIGH", "CRITICAL"]},
                    "timestamp":   {"$gte": inicio, "$lt": fin},
                })
                if tiene_alerta:
                    break
                racha += 1
                mejor_racha = max(mejor_racha, racha)
                check -= timedelta(days=1)

            return {
                "sensores": {
                    "humo":        ultima.get("humo", 0) if ultima else 0,
                    "gas":         ultima.get("gas", 0) if ultima else 0,
                    "temperatura": ultima.get("temperatura", 0) if ultima else 0,
                    "co":          ultima.get("co", 0) if ultima else 0,
                    "humedad":     ultima.get("humedad", 0) if ultima else 0,
                },
                "historial": [{
                    "fecha":       d["timestamp"].strftime("%H:%M:%S"),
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