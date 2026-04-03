from app.database.mongo import db
from datetime import datetime, timedelta
from app.alert.alerts_service import disparar_alerta_hibrida 
ultimas_notificaciones = {}

async def get_dashboard_summary(current_user: dict):
    try:
        vivienda = current_user.get("vivienda", {})
        loc_id = vivienda.get("location_id")
        user_phone = current_user.get("telefono")

        if not loc_id:
            return {
                "sensores": {"humo": 0, "gas": 0, "temperatura": 0},
                "historial": [],
                "probabilidad_ia": 0,
                "estado_sistema": "Sin Ubicación"
            }

        data_sensores = {}
        for tipo in ["humo", "gas", "temperatura"]:
            lectura = await db.sensores.find_one(
                {"location_id": loc_id, "sensor_type": tipo},
                sort=[("fecha", -1)]
            )
            data_sensores[tipo] = lectura.get("valor", 0) if lectura else 0

        if data_sensores["humo"] > 60:
            ahora = datetime.now()
            ultima = ultimas_notificaciones.get(loc_id)
            
            if not ultima or (ahora - ultima) > timedelta(minutes=5):
                # enviamos la alerta de forma asíncrona para no bloquear la respuesta del dashboard
                import asyncio
                asyncio.create_task(disparar_alerta_hibrida(user_phone, "HUMO", data_sensores["humo"]))
                ultimas_notificaciones[loc_id] = ahora
                print(f"Alerta enviada al usuario {user_phone}")

        cursor = db.sensores.find({"location_id": loc_id}).sort("fecha", -1).limit(60)
        raw_data = await cursor.to_list(length=60)

        historial_dict = {}
        for d in raw_data:
            fecha = d["fecha"].strftime("%H:%M:%S")
            tipo = d.get("sensor_type")
            valor = d.get("valor", 0)

            if fecha not in historial_dict:
                historial_dict[fecha] = {"fecha": fecha, "humo": 0, "gas": 0, "temperatura": 0}
            
            if tipo in historial_dict[fecha]:
                historial_dict[fecha][tipo] = valor

        historial = sorted(list(historial_dict.values()), key=lambda x: x["fecha"])

        return {
            "sensores": data_sensores,
            "historial": historial,
            "probabilidad_ia": 12.4, 
            "estado_sistema": "Peligro" if data_sensores["humo"] > 60 else "Seguro"
        }

    except Exception as e:
        print(f"Error: {e}")
        return {
            "sensores": {"humo": 0, "gas": 0, "temperatura": 0},
            "historial": [],
            "probabilidad_ia": 0,
            "estado_sistema": "Error"
        }

