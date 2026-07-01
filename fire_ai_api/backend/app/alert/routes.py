from fastapi import APIRouter, Depends, HTTPException
from app.auth.dependencies import get_current_user
from app.database.mongo import db
from bson import ObjectId
from datetime import datetime
import os
import httpx

router = APIRouter(prefix="/alertas", tags=["Alertas"])


@router.get("/historial")
async def obtener_historial_alertas(
    current_user: dict = Depends(get_current_user),
    page: int = 1,
    limit: int = 50
):
    try:
        role = current_user["role"]

        if role == "superadmin":
            match = {}
        elif role == "adminlocal":
            loc_id = current_user.get("vivienda", {}).get("location_id", "")
            match = {"location_id": {"$regex": f"^{loc_id}"}}
        elif role == "user":
            loc_id = current_user.get("vivienda", {}).get("location_id", "")
            match = {"location_id": loc_id}
        else:
            raise HTTPException(status_code=403, detail="Sin acceso")

        total = await db.alerts_send.count_documents(match)

        cursor = db.alerts_send.find(match)\
            .sort("timestamp", -1)\
            .skip((page - 1) * limit)\
            .limit(limit)
        alertas = await cursor.to_list(length=limit)

        resultado = []
        for a in alertas:
            user = None
            if a.get("user_id"):
                try:
                    user = await db.users.find_one({"_id": ObjectId(a["user_id"])})
                except Exception:
                    pass

            ts = a.get("timestamp")
            if isinstance(ts, str):
                timestamp_str = ts
            elif ts:
                timestamp_str = ts.strftime("%d/%m/%Y %H:%M:%S")
            else:
                timestamp_str = "—"

            resultado.append({
                "_id":         str(a["_id"]),
                "location_id": a.get("location_id", "—"),
                "residente":   a.get("residente") or (f"{user.get('nombre', '')} {user.get('apellido', '')}".strip() if user else "—"),
                "nivel":       a.get("nivel", "—"),
                "score":       round(a.get("score", 0), 1),
                "fuego":       a.get("fuego", len([d for d in a.get("detecciones", []) if d.get("class_id") == 0])),
                "humo":        a.get("humo",  len([d for d in a.get("detecciones", []) if d.get("class_id") == 1])),
                "sensores":    a.get("sensores", {}),
                "canal":       a.get("canal", ["Simulado"]),
                "telefono":    a.get("telefono", "—"),
                "enviado":     a.get("enviado", False),
                "timestamp":   (
                    a["timestamp"].strftime("%d/%m/%Y %H:%M:%S")
                    if hasattr(a.get("timestamp"), "strftime")
                    else str(a.get("timestamp", "—"))
                ),
                "respuesta_residente": a.get("respuesta_residente", None),
                "timestamp_respuesta": a.get("timestamp_respuesta", None),
            })

        return {"data": resultado, "total": total, "pages": -(-total // limit)}

    except Exception as e:
        import traceback
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/respuesta/{alerta_id}")
async def registrar_respuesta(
    alerta_id: str,
    data: dict,
    current_user: dict = Depends(get_current_user)
):
    respuesta = data.get("respuesta")  # "salvo", "ayuda", "bomberos"
    await db.alerts_send.update_one(
        {"_id": ObjectId(alerta_id)},
        {"$set": {
            "respuesta_residente": respuesta,
            "timestamp_respuesta": datetime.now().strftime("%d/%m/%Y %H:%M:%S")
        }}
    )
    return {"msg": "Respuesta registrada"}


@router.post("/telegram/webhook")
async def telegram_webhook(data: dict):
    callback = data.get("callback_query")
    if not callback:
        return {"ok": True}

    callback_data = callback.get("data", "")
    if ":" not in callback_data:
        return {"ok": True}

    accion, location_id = callback_data.split(":", 1)

    # Buscar la alerta más reciente de esa residencia
    alerta = await db.alerts_send.find_one(
        {"location_id": location_id},
        sort=[("timestamp", -1)]
    )

    if alerta:
        if alerta.get("respuesta_residente"):
            return {"ok": True}
        await db.alerts_send.update_one(
            {"_id": alerta["_id"]},
            {"$set": {
                "respuesta_residente": accion,
                "timestamp_respuesta": datetime.now().strftime("%d/%m/%Y %H:%M:%S")
            }}
        )

    # Responder al residente en Telegram
    token = os.getenv("TELEGRAM_BOT_TOKEN")
    chat_id = callback["message"]["chat"]["id"]
    message_id = callback["message"]["message_id"]

    mensajes = {
        "salvo": "✅ Confirmado — estás a salvo. Permanece en un lugar seguro.",
        "ayuda": "🔴 Ayuda en camino — hemos alertado a los servicios de emergencia.",
        "bomberos": "🚒 Gracias por notificarnos — los bomberos han sido contactados."
    }

    async with httpx.AsyncClient() as client:
        # Confirmar callback a Telegram primero (evita reenvíos)
        await client.post(
            f"https://api.telegram.org/bot{token}/answerCallbackQuery",
            json={"callback_query_id": callback["id"]}
        )
        # Quitar botones
        await client.post(
            f"https://api.telegram.org/bot{token}/editMessageReplyMarkup",
            json={"chat_id": chat_id, "message_id": message_id,
                  "reply_markup": {"inline_keyboard": []}}
        )
        # Enviar confirmación
        await client.post(
            f"https://api.telegram.org/bot{token}/sendMessage",
            json={"chat_id": chat_id, "text": mensajes.get(
                accion, "Respuesta registrada.")}
        )

    return {"ok": True}
