import os
from datetime import datetime
from dotenv import load_dotenv
from twilio.rest import Client
from app.database.mongo import db
import httpx
import asyncio

load_dotenv()

_ultimo_telegram: dict = {}  # location_id -> datetime
SILENCIO_TELEGRAM_SEGUNDOS = 100  # 5 minutos 300

# client = Client(os.getenv("TWILIO_ACCOUNT_SID"), os.getenv("TWILIO_AUTH_TOKEN"))
"""
async def disparar_alerta_hibrida(phone: str, sensor: str, valor: float,
    user_id: str = "", location_id: str = "", nivel: str = "",
    score: float = 0, sensores: dict = {}, 
    fuego: int = 0, humo: int = 0, residente: str = ""):  # ← agrega estos

    canales_usados = ["Simulado"]

    # ── WhatsApp (comentado hasta activar Twilio)
    # try:
    #     client.messages.create(
    #         from_=os.getenv("TWILIO_WHATSAPP_NUMBER"),
    #         body=f"ALERTA CRITICA: {sensor.upper()} en {valor}%.",
    #         to=f"whatsapp:+51{phone}"
    #     )
    #     canales_usados = ["WhatsApp"]
    # except Exception as e:
    #     print(f"WhatsApp falló: {e}")

    # ── SMS respaldo (comentado hasta activar Twilio)
    # try:
    #     client.messages.create(
    #         from_=os.getenv("TWILIO_SMS_NUMBER"),
    #         body=f"ALERTA FIRE-AI: {sensor.upper()} critico en {valor}%.",
    #         to=f"+51{phone}"
    #     )
    #     canales_usados.append("SMS")
    # except Exception as e:
    #     print(f"SMS falló: {e}")

    await db.alerts_send.insert_one({
        "user_id":     user_id,
        "location_id": location_id,
        "nivel":       nivel or ("CRITICAL" if valor > 60 else "MEDIUM"),
        "score":       score,
        "fuego":       fuego,        # ← detecciones de fuego por cámara
        "humo":        humo,         # ← detecciones de humo por cámara
        "residente":   residente,    # ← nombre del residente
        "sensores":    sensores,
        "canal":       canales_usados,
        "telefono":    phone,
        "enviado":     True,
        "timestamp":   datetime.now().strftime("%d/%m/%Y %H:%M:%S"),  # ← formato legible
    })

    print(f"[ALERTA] Guardada en MongoDB — {location_id}")
    return True 
    
"""


async def disparar_alerta_hibrida(phone: str, sensor: str, valor: float,
                                  user_id: str = "", location_id: str = "", nivel: str = "",
                                  score: float = 0, sensores: dict = {},
                                  fuego: int = 0, humo: int = 0, residente: str = "",
                                  frame_b64: str = None):

    # Control de silencio — no enviar Telegram más de una vez cada 5 minutos
    from datetime import datetime as dt
    ahora = dt.now()
    ultima = _ultimo_telegram.get(location_id)
    if ultima and (ahora - ultima).total_seconds() < SILENCIO_TELEGRAM_SEGUNDOS:
        print(f"[TELEGRAM] Silencio activo para {location_id} — omitiendo")
        return True
    _ultimo_telegram[location_id] = ahora

    enviado = False

    # Guardar en MongoDB primero para obtener el alerta_id
    result = await db.alerts_send.insert_one({
        "user_id":     user_id,
        "location_id": location_id,
        "nivel":       nivel or ("CRITICAL" if valor > 60 else "MEDIUM"),
        "score":       score,
        "fuego":       fuego,
        "humo":        humo,
        "residente":   residente,
        "sensores":    sensores,
        "canal":       ["Telegram"],
        "telefono":    phone,
        "enviado":     False,
        "timestamp": datetime.now(),
    })
    alerta_id = str(result.inserted_id)

    # Telegram
    try:
        await enviar_telegram(nivel, location_id, residente, score, sensores, frame_b64, alerta_id=alerta_id)
        enviado = True
        print(f"[TELEGRAM] ✅ Mensaje enviado exitosamente")
    except Exception as e:
        print(f"[TELEGRAM] ❌ Error: {e}")
        import traceback
        traceback.print_exc()

    # Actualizar estado enviado
    await db.alerts_send.update_one(
        {"_id": result.inserted_id},
        {"$set": {"enviado": enviado}}
    )

    print(f"[ALERTA] Guardada en MongoDB — {location_id}")
    return True

async def enviar_telegram(nivel: str, location_id: str, residente: str,
                          score: float, sensores: dict, frame_b64: str = None, alerta_id: str = None):
    token = os.getenv("TELEGRAM_BOT_TOKEN")
    chat_id = os.getenv("TELEGRAM_CHAT_ID")

    print(f"[TELEGRAM] token={token[:10]}... chat_id={chat_id}")

    emoji = "🔴" if nivel == "CRITICAL" else "🟠" if nivel == "HIGH" else "🟡"
    nivel_texto = "CRÍTICO" if nivel == "CRITICAL" else "ALTO" if nivel == "HIGH" else "MEDIO"

    lecturas = ""
    if sensores.get("temperatura", 0) > 0:
        lecturas += f"  • Temperatura: {sensores['temperatura']}°C\n"
    if sensores.get("humo", 0) > 0:
        lecturas += f"  • Humo: {sensores['humo']} ppm\n"
    if sensores.get("gas", 0) > 0:
        lecturas += f"  • Gas: {sensores['gas']} ppm\n"
    if sensores.get("co", 0) > 0:
        lecturas += f"  • CO: {sensores['co']} ppm\n"
    if sensores.get("humedad", 0) > 0:
        lecturas += f"  • Humedad: {sensores['humedad']}%\n"
    if not lecturas:
        lecturas = "  • Sin lecturas disponibles\n"

    caption = (
        f"{emoji} *¡Alerta de seguridad en tu vivienda!*\n\n"
        f"Hemos detectado una situación de riesgo *{nivel_texto}* "
        f"en la residencia de *{residente}*.\n\n"
        f"📍 *Ubicación:* {location_id}\n"
        f"🕐 *Hora:* {datetime.now().strftime('%d/%m/%Y %H:%M:%S')}\n\n"
        f"📋 *Lecturas del momento:*\n"
        f"{lecturas}\n"
        f"⚠️ *Por favor verifica la situación de inmediato.*"
    )

    # Botones inline para respuesta del residente
    reply_markup = {
        "inline_keyboard": [
            [
                {"text": "✅ Estoy a salvo", "callback_data": f"salvo:{location_id}"},
                {"text": "🔴 Necesito ayuda", "callback_data": f"ayuda:{location_id}"},
            ],
            [
                {"text": "🚒 Llamar a Bomberos (116)",
                 "url": "https://t.me/share/url?url=tel%3A%2B51926358624"},
            ],
            [
                {"text": "🚑 Llamar a SAMU (117)",
                 "url": "https://t.me/share/url?url=tel%3A%2B51926358624"},
            ],
            [
                {"text": "👮 Llamar a Policía (105)",
                 "url": "https://t.me/share/url?url=tel%3A%2B51926358624"},
            ]
        ]
    }

    async with httpx.AsyncClient() as client:
        if frame_b64:
            import base64
            image_bytes = base64.b64decode(frame_b64)
            res = await client.post(
                f"https://api.telegram.org/bot{token}/sendPhoto",
                data={"chat_id": chat_id, "caption": caption, "parse_mode": "Markdown",
                      "reply_markup": str(reply_markup).replace("'", '"')},
                files={"photo": ("frame.jpg", image_bytes, "image/jpeg")}
            )
        else:
            res = await client.post(
                f"https://api.telegram.org/bot{token}/sendMessage",
                json={"chat_id": chat_id, "text": caption, "parse_mode": "Markdown",
                      "reply_markup": reply_markup}
            )
        print(f"[TELEGRAM] Respuesta: {res.status_code} {res.text}")

        # Lanzar verificación en background si hay alerta_id
    if alerta_id:
        asyncio.create_task(
            verificar_respuesta_residente(
                alerta_id=alerta_id,
                chat_id=chat_id,
                token=token,
                location_id=location_id,
                residente=residente
            )
        )


async def verificar_respuesta_residente(alerta_id: str, chat_id: str, token: str, location_id: str, residente: str):
    # Esperar 5 minutos
    await asyncio.sleep(300)

    # Verificar si respondió
    from bson import ObjectId
    alerta = await db.alerts_send.find_one({"_id": ObjectId(alerta_id)})

    if alerta and not alerta.get("respuesta_residente"):
        # Marcar como sin respuesta
        await db.alerts_send.update_one(
            {"_id": ObjectId(alerta_id)},
            {"$set": {
                "respuesta_residente": "sin_respuesta",
                "timestamp_respuesta": datetime.now().strftime("%d/%m/%Y %H:%M:%S")
            }}
        )

        async with httpx.AsyncClient() as client:
            # Avisar al residente
            await client.post(
                f"https://api.telegram.org/bot{token}/sendMessage",
                json={
                    "chat_id": chat_id,
                    "text": (
                        "⚠️ *No recibimos tu respuesta.*\n\n"
                        "Hemos asumido que puedes estar en peligro.\n"
                        "Los servicios de emergencia han sido notificados.\n\n"
                        "🚒 Llama al *116* si necesitas ayuda inmediata."
                    ),
                    "parse_mode": "Markdown"
                }
            )

            # Avisar al superadmin
            superadmin_chat_id = os.getenv("TELEGRAM_SUPERADMIN_CHAT_ID")
            if superadmin_chat_id:
                await client.post(
                    f"https://api.telegram.org/bot{token}/sendMessage",
                    json={
                        "chat_id": superadmin_chat_id,
                        "text": (
                            f"🔴 *SIN RESPUESTA — POSIBLE EMERGENCIA*\n\n"
                            f"El residente *{residente}* no respondió la alerta en 5 minutos.\n"
                            f"📍 Ubicación: {location_id}\n\n"
                            f"⚠️ Se recomienda verificar inmediatamente."
                        ),
                        "parse_mode": "Markdown"
                    }
                )
