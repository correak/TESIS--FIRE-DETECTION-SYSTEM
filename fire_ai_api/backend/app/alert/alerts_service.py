import os
from datetime import datetime
from dotenv import load_dotenv
from twilio.rest import Client
from app.database.mongo import db 

load_dotenv()

client = Client(os.getenv("TWILIO_ACCOUNT_SID"), os.getenv("TWILIO_AUTH_TOKEN"))

async def disparar_alerta_hibrida(phone: str, sensor: str, valor: float):
    whatsapp_exitoso = True 
    canales_usados = ["WhatsApp (Simulado)"]

    print(f"MODO PRUEBA: No se envió mensaje real a {phone} para ahorrar créditos.")

    # --- BLOQUE DE TWILIO ---
    """
    try:
        client.messages.create(
            from_=os.getenv("TWILIO_WHATSAPP_NUMBER"),
            body=f"ALERTA CRITICA: {sensor.upper()} en {valor}%.",
            to=f"whatsapp:+51{phone}"
        )
        whatsapp_exitoso = True
        canales_usados = ["WhatsApp"]
    except Exception as e:
        print(f"Error simulado: {e}")
    """

    # GUARDAR EN MONGODB 
    nueva_notificacion = {
        "tipo": sensor.capitalize(),
        "valor": f"{valor}%",
        "fecha": datetime.now().strftime("%d/%m/%Y %I:%M %p"),
        "nivel": "critico" if valor > 60 else "advertencia",
        "canales": canales_usados, 
        "telefono": phone
    }
    
    await db.alertas_enviadas.insert_one(nueva_notificacion)
    print("Registro guardado en BD. Revisa tu AlertaPanel en React.")

    return True
    whatsapp_exitoso = False
    canales_usados = []

    try:
        client.messages.create(
            from_=os.getenv("TWILIO_WHATSAPP_NUMBER"),
            body=f"ALERTA CRITICA: {sensor.upper()} en {valor}%. Verifique de inmediato.",
            to=f"whatsapp:+51{phone}"
        )
        print(f"✅ WhatsApp enviado con éxito a {phone}")
        whatsapp_exitoso = True
        canales_usados.append("WhatsApp")
    except Exception as e:
        print(f" WhatsApp falló: {e}")

    # 2. RESPALDO POR SMS 
    if not whatsapp_exitoso:
        try:
            print("📡 Iniciando protocolo de respaldo: Enviando SMS...")
            client.messages.create(
                from_=os.getenv("TWILIO_SMS_NUMBER"),
                body=f"ALERTA FIRE-AI: {sensor.upper()} critico en {valor}%. Verifique su hogar de inmediato.",
                to=f"+51{phone}"
            )
            print(f"SMS de respaldo enviado con éxito a {phone}")
            canales_usados.append("SMS")
        except Exception as e_sms:
            print(f"Error: Ambos canales fallaron. {e_sms}")

    # PASO FINAL: GUARDAR EN MONGODB
    if canales_usados:
        nueva_notificacion = {
            "tipo": sensor.capitalize(),
            "valor": f"{valor}%",
            "fecha": datetime.now().strftime("%d/%m/%Y %I:%M %p"),
            "nivel": "critico" if valor > 60 else "advertencia",
            "canales": canales_usados,
            "telefono": phone
        }
        # "alertas_enviadas" 
        await db.alertas_enviadas.insert_one(nueva_notificacion)
        print("Notificación guardada en MongoDB para el Panel.")

    return True