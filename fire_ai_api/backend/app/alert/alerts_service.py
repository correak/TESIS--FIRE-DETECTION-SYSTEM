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


async def hay_internet() -> bool:
    """Verifica si la Raspberry Pi tiene conexión a internet real,
    no solo a la red local. Usa un timeout corto para no bloquear
    el flujo de la alerta."""
    try:
        async with httpx.AsyncClient(timeout=3.0) as client:
            res = await client.get("https://www.google.com")
            return res.status_code == 200
    except Exception:
        return False


async def disparar_alerta_hibrida(phone: str, sensor: str, valor: float,
                                  user_id: str = "", location_id: str = "", nivel: str = "",
                                  score: float = 0, sensores: dict = {},
                                  fuego: int = 0, humo: int = 0, residente: str = "",
                                  frame_b64: str = None):

    # Control de silencio — no enviar más de una vez cada 5 minutos
    from datetime import datetime as dt
    ahora = dt.now()
    ultima = _ultimo_telegram.get(location_id)
    if ultima and (ahora - ultima).total_seconds() < SILENCIO_TELEGRAM_SEGUNDOS:
        print(f"[ALERTA] Silencio activo para {location_id} — omitiendo")
        return True
    _ultimo_telegram[location_id] = ahora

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
        "canal":       [],
        "telefono":    phone,
        "enviado":     False,
        "frame_b64":   frame_b64,   # ← NUEVO: evidencia visual para el detalle de la alerta
        "timestamp": datetime.now(),
    })
    alerta_id = str(result.inserted_id)

    canales_exitosos = []
    telefono_normalizado = f"51{phone}" if not phone.startswith("51") else phone

    conectado = await hay_internet()

    if conectado:
        # Nivel 1 — WhatsApp
        ok_whatsapp = False
        try:
            ok_whatsapp = await enviar_whatsapp(telefono_normalizado, nivel, location_id, residente, score, sensores)
            if ok_whatsapp:
                canales_exitosos.append("WhatsApp")
                print(f"[WHATSAPP] ✅ Mensaje enviado exitosamente")
        except Exception as e:
            print(f"[WHATSAPP] ❌ Error: {e}")
            import traceback
            traceback.print_exc()

        # Nivel 2 — Telegram (solo si WhatsApp falló)
        if not ok_whatsapp:
            try:
                await enviar_telegram(nivel, location_id, residente, score, sensores, frame_b64, alerta_id=alerta_id)
                canales_exitosos.append("Telegram")
                print(f"[TELEGRAM] ✅ Mensaje enviado exitosamente (fallback nivel 2)")
            except Exception as e:
                print(f"[TELEGRAM] ❌ Error: {e}")
                import traceback
                traceback.print_exc()
        else:
            print("[TELEGRAM] Omitido — WhatsApp ya tuvo éxito")
    else:
        print("[ALERTA] Sin conexión a internet detectada — se omiten WhatsApp y Telegram, se usa SMS directamente")

    # Nivel 3 — SMS: sin internet, o si con internet ambos canales fallaron igual
    if not canales_exitosos:
        try:
            ok_sms = await enviar_sms(telefono_normalizado, nivel, location_id, residente, sensores)
            if ok_sms:
                canales_exitosos.append("SMS")
                print(f"[SMS] ✅ Mensaje enviado exitosamente (fallback nivel 3)")
        except Exception as e:
            print(f"[SMS] ❌ Error: {e}")
    else:
        print("[SMS] Omitido — un canal anterior ya tuvo éxito")

    enviado = len(canales_exitosos) > 0

    # Actualizar estado enviado y canales reales usados
    await db.alerts_send.update_one(
        {"_id": result.inserted_id},
        {"$set": {"enviado": enviado, "canal": canales_exitosos or ["Ninguno"]}}
    )

    print(f"[ALERTA] Guardada en MongoDB — {location_id} — Canales: {canales_exitosos}")
    return True


async def enviar_whatsapp(telefono_destino: str, nivel: str, location_id: str,
                          residente: str, score: float, sensores: dict):
    """
    Envía la alerta por WhatsApp usando la Cloud API de Meta.

    IMPORTANTE — ventana de 24 horas:
    Meta solo permite mensajes de texto libre si el destinatario le escribió
    al número de WhatsApp en las últimas 24 horas. Si esa ventana se cerró,
    este envío falla y hay que usar un "message template" pre-aprobado por
    Meta en su lugar.
    """
    token = os.getenv("WHATSAPP_TOKEN")
    phone_number_id = os.getenv("WHATSAPP_PHONE_NUMBER_ID")

    if not token or not phone_number_id:
        print("[WHATSAPP] Faltan WHATSAPP_TOKEN o WHATSAPP_PHONE_NUMBER_ID en el .env — se omite envío")
        return False

    emoji = "🔴" if nivel == "CRITICAL" else "🟠" if nivel == "HIGH" else "🟡"
    nivel_texto = "CRÍTICO" if nivel == "CRITICAL" else "ALTO" if nivel == "HIGH" else "MEDIO"

    lecturas = ""
    if sensores.get("temperatura", 0) > 0:
        lecturas += f"- Temperatura: {sensores['temperatura']}°C\n"
    if sensores.get("humo", 0) > 0:
        lecturas += f"- Humo: {sensores['humo']} ppm\n"
    if sensores.get("gas", 0) > 0:
        lecturas += f"- Gas: {sensores['gas']} ppm\n"
    if sensores.get("co", 0) > 0:
        lecturas += f"- CO: {sensores['co']} ppm\n"
    if not lecturas:
        lecturas = "- Sin lecturas disponibles\n"

    mensaje = (
        f"{emoji} ¡Alerta de seguridad en tu vivienda!\n\n"
        f"Hemos detectado una situación de riesgo {nivel_texto} "
        f"en la residencia de {residente}.\n\n"
        f"📍 Ubicación: {location_id}\n"
        f"🕐 Hora: {datetime.now().strftime('%d/%m/%Y %H:%M:%S')}\n\n"
        f"📋 Lecturas del momento:\n{lecturas}\n"
        f"⚠️ Por favor verifica la situación de inmediato."
    )

    url = f"https://graph.facebook.com/v21.0/{phone_number_id}/messages"
    headers = {
        "Authorization": f"Bearer {token}",
        "Content-Type": "application/json",
    }
    payload = {
        "messaging_product": "whatsapp",
        "to": telefono_destino,  # formato: código país + número, sin '+' ni espacios. Ej: "51926358624"
        "type": "text",
        "text": {"body": mensaje},
    }

    async with httpx.AsyncClient() as client:
        res = await client.post(url, headers=headers, json=payload)
        print(f"[WHATSAPP] Respuesta: {res.status_code} {res.text}")
        return res.status_code == 200


async def enviar_sms(telefono_destino: str, nivel: str, location_id: str,
                     residente: str, sensores: dict):
    """
    Envía la alerta por SMS usando Twilio — último nivel de fallback,
    ya que SMS llega incluso sin conexión a internet/datos.
    """
    sid = os.getenv("TWILIO_ACCOUNT_SID")
    auth_token = os.getenv("TWILIO_AUTH_TOKEN")
    numero_origen = os.getenv("TWILIO_SMS_NUMBER")

    if not sid or not auth_token or not numero_origen:
        print("[SMS] Faltan credenciales de Twilio en el .env — se omite envío")
        return False

    nivel_texto = "CRÍTICO" if nivel == "CRITICAL" else "ALTO" if nivel == "HIGH" else "MEDIO"

    mensaje = (
        f"ALERTA {nivel_texto}: Se detectó riesgo en la vivienda de {residente} "
        f"({location_id}). Verifica de inmediato. "
        f"Temp: {sensores.get('temperatura', 0)}°C, Humo: {sensores.get('humo', 0)}ppm."
    )

    try:
        client = Client(sid, auth_token)
        loop = asyncio.get_event_loop()
        msg = await loop.run_in_executor(
            None,
            lambda: client.messages.create(
                from_=numero_origen,
                body=mensaje,
                to=f"+{telefono_destino}"
            )
        )
        print(f"[SMS] Enviado, SID: {msg.sid}")
        return True
    except Exception as e:
        print(f"[SMS] ❌ Error: {e}")
        return False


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
    await asyncio.sleep(300)

    from bson import ObjectId
    alerta = await db.alerts_send.find_one({"_id": ObjectId(alerta_id)})

    if alerta and not alerta.get("respuesta_residente"):
        await db.alerts_send.update_one(
            {"_id": ObjectId(alerta_id)},
            {"$set": {
                "respuesta_residente": "sin_respuesta",
                "timestamp_respuesta": datetime.now().strftime("%d/%m/%Y %H:%M:%S")
            }}
        )

        async with httpx.AsyncClient() as client:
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