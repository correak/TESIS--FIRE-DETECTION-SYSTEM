from app.database.mongo import db
from datetime import datetime, timezone, timedelta, date
from app.monitoreo.calibracion import get_umbrales_adaptivos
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

    await db.sensores.insert_one(doc)

    if nivel in ("HIGH", "CRITICAL"):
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
                        residente=f"{user.get('nombre', '')} {user.get('apellido', '')}".strip(),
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


# ── ÚNICA definición de get_dashboard_summary ──
async def get_dashboard_summary(current_user: dict):
    try:
        role = current_user.get("role")

        # ── SUPERADMIN ──
        if role == "superadmin":
            total_users   = await db.users.count_documents({"role": "user"})
            total_camaras = await db.cameras.count_documents({})
            alertas_activas = await db.detecciones_riesgo.count_documents(
                {"nivel": {"$in": ["HIGH", "CRITICAL"]}}
            )
            ultima = await db.sensores.find_one({}, sort=[("timestamp", -1)])
            raw = await db.sensores.find().sort("timestamp", -1).limit(60).to_list(60)

            return {
                "sensores": {
                    "humo":        ultima.get("humo", 0) if ultima else 0,
                    "gas":         ultima.get("gas", 0) if ultima else 0,
                    "temperatura": ultima.get("temperatura", 0) if ultima else 0,
                },
                "historial": [{
                    "fecha":       d["timestamp"].strftime("%H:%M:%S"),
                    "humo":        d.get("humo", 0),
                    "gas":         d.get("gas", 0),
                    "temperatura": d.get("temperatura", 0),
                } for d in reversed(raw)],
                "probabilidad_ia":   0,
                "estado_sistema":    ultima.get("nivel", "Sin datos") if ultima else "Sin datos",
                "total_residencias": total_users,
                "total_camaras":     total_camaras,
                "alertas_activas":   alertas_activas,
            }

        # ── ADMINLOCAL ──
        elif role == "adminlocal":
            loc_id = current_user.get("vivienda", {}).get("location_id")
            total_users = await db.users.count_documents(
                {"vivienda.location_id": {"$regex": f"^{loc_id}"}, "role": "user"}
            ) if loc_id else 0
            total_camaras = await db.cameras.count_documents(
                {"location_id": {"$regex": f"^{loc_id}"}}
            ) if loc_id else 0
            alertas_activas = await db.detecciones_riesgo.count_documents(
                {"location_id": {"$regex": f"^{loc_id}"}, "nivel": {"$in": ["HIGH", "CRITICAL"]}}
            ) if loc_id else 0
            ultima = await db.sensores.find_one(
                {"location_id": {"$regex": f"^{loc_id}"}}, sort=[("timestamp", -1)]
            ) if loc_id else None
            raw = await db.sensores.find(
                {"location_id": {"$regex": f"^{loc_id}"}}
            ).sort("timestamp", -1).limit(60).to_list(60) if loc_id else []

            return {
                "sensores": {
                    "humo":        ultima.get("humo", 0) if ultima else 0,
                    "gas":         ultima.get("gas", 0) if ultima else 0,
                    "temperatura": ultima.get("temperatura", 0) if ultima else 0,
                },
                "historial": [{
                    "fecha":       d["timestamp"].strftime("%H:%M:%S"),
                    "humo":        d.get("humo", 0),
                    "gas":         d.get("gas", 0),
                    "temperatura": d.get("temperatura", 0),
                } for d in reversed(raw)],
                "probabilidad_ia":   0,
                "estado_sistema":    ultima.get("nivel", "Sin datos") if ultima else "Sin datos",
                "total_residencias": total_users,
                "total_camaras":     total_camaras,
                "alertas_activas":   alertas_activas,
            }

        # ── USER (residente) ──
        else:
            vivienda = current_user.get("vivienda", {})
            loc_id   = vivienda.get("location_id")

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

            ultima  = await db.sensores.find_one(
                {"location_id": loc_id}, sort=[("timestamp", -1)]
            )
            raw = await db.sensores.find(
                {"location_id": loc_id}
            ).sort("timestamp", -1).limit(60).to_list(60)

            riesgo  = await db.detecciones_riesgo.find_one(
                {"location_id": loc_id}, sort=[("timestamp", -1)]
            )

            # cámaras del usuario
            camaras = await db.cameras.count_documents(
                {"user_id": str(current_user["_id"])}
            )

            # sensores registrados
            sensores_count = await db.sensores_registrados.count_documents(
                {"location_id": loc_id}
            )

            # racha de días consecutivos SIN alertas HIGH/CRITICAL
            racha        = 0
            mejor_racha  = 0
            check        = date.today()
            for _ in range(365):
                inicio = datetime(check.year, check.month, check.day, tzinfo=timezone.utc)
                fin    = inicio + timedelta(days=1)
                tiene_alerta = await db.detecciones_riesgo.find_one({
                    "location_id": loc_id,
                    "nivel":       {"$in": ["HIGH", "CRITICAL"]},
                    "timestamp":   {"$gte": inicio, "$lt": fin},
                })
                if tiene_alerta:
                    break
                racha      += 1
                mejor_racha = max(mejor_racha, racha)
                check      -= timedelta(days=1)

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