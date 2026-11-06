from fastapi import APIRouter, Depends, HTTPException
from app.auth.dependencies import get_current_user
from app.database.mongo import db
from bson import ObjectId
import os
import httpx
import base64
from fastapi import Request
from datetime import datetime, timedelta, timezone
from typing import Optional

router = APIRouter(prefix="/alertas", tags=["Alertas"])

# Posibles nombres del campo donde se guarda la imagen de la alerta
FRAME_KEYS = ["frame_b64", "frame", "imagen_b64", "imagen", "image", "snapshot", "foto", "evidencia"]

TZ_LIMA = timezone(timedelta(hours=-5))

def extraer_frame(a: dict):
    """Devuelve el frame en base64 (string) sin importar cómo se guardó."""
    for k in FRAME_KEYS:
        v = a.get(k)
        if not v:
            continue
        if isinstance(v, (bytes, bytearray)):
            return base64.b64encode(v).decode()
        if isinstance(v, str) and v.strip():
            return v
    return None


# ─────────────────────────────────────────────────────────────
# VENCIMIENTO AUTOMÁTICO: el residente tiene como máximo 1.5 min para responder.
# Si no responde, la alerta pasa a "vencida" (el residente ya no puede responder)
# pero NO se cierra: sigue activa hasta que el admin / admin local la resuelva.
# ─────────────────────────────────────────────────────────────

TIEMPO_ESPERA_SEG = 90  # 1.5 min
FMT_TS = "%d/%m/%Y %H:%M:%S"

# Una alerta sigue "activa" mientras nadie de administración la haya resuelto
# (incluye las vencidas: el residente ya no puede responder, pero el admin sí debe actuar)
FILTRO_ACTIVAS = {"$or": [
    {"estado": {"$exists": False}},
    {"estado": {"$in": ["pendiente", "vencida"]}},
]}


def _parse_ts(v):
    """Convierte un timestamp (datetime o 'dd/mm/YYYY HH:MM:SS' / ISO) en datetime naive."""
    if isinstance(v, datetime):
        return v.astimezone().replace(tzinfo=None) if v.tzinfo else v
    if isinstance(v, str) and v.strip():
        try:
            return datetime.strptime(v.strip(), FMT_TS)
        except ValueError:
            pass
        try:
            d = datetime.fromisoformat(v.strip())
            return d.astimezone().replace(tzinfo=None) if d.tzinfo else d
        except ValueError:
            return None
    return None


def _ts_notificacion(a: dict):
    return _parse_ts(a.get("timestamp_notificacion") or a.get("timestamp_enviado") or a.get("timestamp"))


async def accion_automatica(alerta: dict):
    """
    GANCHO: se ejecuta una sola vez cuando vence la espera del residente.
    Aquí va el aviso al admin local / superadmin (Telegram, SMS, etc.).
    La alerta NO se cierra: queda "vencida" hasta que un admin la resuelva.
    """
    print(f"[AUTO] Alerta {alerta['_id']} vencida tras {TIEMPO_ESPERA_SEG}s — avisar a administración")


async def expirar_alertas_sin_respuesta():
    """
    Marca como "vencida" toda alerta enviada que lleve >= 1.5 min sin respuesta.
    Se llama al inicio de los endpoints que se consultan seguido; nunca lanza error.
    """
    try:
        ahora = datetime.now()
        condiciones = [
            {"$or": [{"estado": {"$exists": False}}, {"estado": "pendiente"}]},
            {"$or": [{"respuesta_residente": None}, {"respuesta_residente": ""}]},
        ]
        candidatas = await db.alerts_send.find(
            {"$and": condiciones, "enviado": True}
        ).sort("timestamp", -1).to_list(length=200)

        for a in candidatas:
            inicio = _ts_notificacion(a)
            if not inicio or (ahora - inicio).total_seconds() < TIEMPO_ESPERA_SEG:
                continue

            # El vencimiento se fija en inicio + 1.5 min, así el cronómetro queda congelado en 01:30
            fin = inicio + timedelta(seconds=TIEMPO_ESPERA_SEG)
            res = await db.alerts_send.update_one(
                {"_id": a["_id"], "$and": condiciones},  # evita pisar una respuesta que llegó justo ahora
                {"$set": {
                    "estado": "vencida",
                    "timestamp_vencimiento": fin.strftime(FMT_TS),
                }},
            )
            if res.modified_count:
                await accion_automatica(a)
    except Exception:
        import traceback
        traceback.print_exc()


# ─────────────────────────────────────────────────────────────
# RUTAS FIJAS PRIMERO (/historial, /activas/count, /respuesta/..., etc.)
# La ruta con parámetro GET /{alerta_id} va SIEMPRE al final del archivo.
# ─────────────────────────────────────────────────────────────

@router.get("/historial")
async def obtener_historial_alertas(
    current_user: dict = Depends(get_current_user),
    page: int = 1,
    limit: int = 50,
    estado: Optional[str] = None  # "pendiente" (activas) | "resuelto" | None (todas)
):
    await expirar_alertas_sin_respuesta()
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

        # Filtro opcional por estado.
        # "pendiente" = activas: incluye las vencidas (siguen abiertas hasta que
        # administración las resuelva) y las viejas sin el campo "estado".
        if estado == "pendiente":
            match["$and"] = [FILTRO_ACTIVAS]
        elif estado == "resuelto":
            match["estado"] = "resuelto"

        total = await db.alerts_send.count_documents(match)

        # El frame (base64) se excluye del listado para que la tabla sea liviana;
        # se pide aparte con GET /alertas/{id} al abrir el detalle.
        projection = {k: 0 for k in FRAME_KEYS}

        cursor = db.alerts_send.find(match, projection)\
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

            # Datos de vivienda desde el perfil del usuario
            vivienda = (user.get("vivienda") or {}) if user else {}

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
                "estado":          a.get("estado", "pendiente"),
                "atendido_por":    a.get("atendido_por", None),
                "nota_cierre":     a.get("nota_cierre", None),
                "timestamp_cierre": a.get("timestamp_cierre", None),
                "timestamp_vencimiento": a.get("timestamp_vencimiento", None),

                # Datos de la vivienda para la columna "Vivienda"
                "tipo":              vivienda.get("tipo"),               # "casa" | "complejo"
                "direccion":         vivienda.get("direccion") or vivienda.get("nombre_lugar"),
                "numero_residencia": vivienda.get("numero_residencia"),
                "referencia":        vivienda.get("referencia"),
            })

        return {"data": resultado, "total": total, "pages": -(-total // limit)}

    except HTTPException:
        raise
    except Exception as e:
        import traceback
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/activas/count")
async def contar_alertas_activas(current_user: dict = Depends(get_current_user)):
    """
    Endpoint liviano pensado para pollear seguido (cada 5s) sin
    traer el detalle completo de cada alerta. Ideal para el badge del
    tab "Activas" y para disparar un refetch del listado solo cuando
    el conteo cambia. Cuenta pendientes y vencidas (no resueltas).
    """
    await expirar_alertas_sin_respuesta()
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

        match["$and"] = [FILTRO_ACTIVAS]

        total = await db.alerts_send.count_documents(match)
        criticas = await db.alerts_send.count_documents({**match, "nivel": "CRITICAL"})

        return {"total": total, "criticas": criticas}

    except HTTPException:
        raise
    except Exception as e:
        import traceback
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/respuesta/{alerta_id}")
async def registrar_respuesta(alerta_id: str, data: dict, current_user: dict = Depends(get_current_user)):
    try:
        oid = ObjectId(alerta_id)
    except Exception:
        raise HTTPException(status_code=400, detail="ID inválido")

    await expirar_alertas_sin_respuesta()

    alerta = await db.alerts_send.find_one({"_id": oid})
    if not alerta:
        raise HTTPException(status_code=404, detail="Alerta no encontrada")

    if alerta.get("estado") in ("vencida", "resuelto"):
        raise HTTPException(
            status_code=409,
            detail="El tiempo de respuesta terminó o la alerta ya fue cerrada")

    role = current_user["role"]
    if role == "user":
        loc_propia = current_user.get("vivienda", {}).get("location_id")
        if alerta.get("location_id") != loc_propia:
            raise HTTPException(
                status_code=403, detail="Sin acceso a esta alerta")
    elif role == "adminlocal":
        loc_id = current_user.get("vivienda", {}).get("location_id")
        if not loc_id or not (alerta.get("location_id") or "").startswith(loc_id):
            raise HTTPException(
                status_code=403, detail="Sin acceso a esta alerta")
    # superadmin pasa sin restricción

    respuesta = data.get("respuesta")
    await db.alerts_send.update_one(
        {"_id": oid},
        {"$set": {
            "respuesta_residente": respuesta,
            "timestamp_respuesta": datetime.now(timezone.utc).strftime("%d/%m/%Y %H:%M:%S")
        }}
    )
    return {"msg": "Respuesta registrada"}


@router.post("/telegram/webhook")
async def telegram_webhook(request: Request, data: dict):
    secret_esperado = os.getenv("TELEGRAM_WEBHOOK_SECRET")
    secret_recibido = request.headers.get("X-Telegram-Bot-Api-Secret-Token")
    if secret_esperado and secret_recibido != secret_esperado:
        raise HTTPException(status_code=403, detail="Origen no verificado")

    callback = data.get("callback_query")
    if not callback:
        return {"ok": True}

    callback_data = callback.get("data", "")
    if ":" not in callback_data:
        return {"ok": True}

    accion, location_id = callback_data.split(":", 1)

    # Primero vencer las alertas que ya pasaron 1.5 min, para no aceptar respuestas tardías
    await expirar_alertas_sin_respuesta()

    # Buscar la alerta más reciente de esa residencia
    alerta = await db.alerts_send.find_one(
        {"location_id": location_id},
        sort=[("timestamp", -1)]
    )

    tardia = False
    if alerta:
        if alerta.get("respuesta_residente"):
            return {"ok": True}
        if alerta.get("estado") in ("vencida", "resuelto"):
            tardia = True  # el tiempo se agotó: no se registra la respuesta
        else:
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
        texto = (
            "⏱ El tiempo de respuesta (1.5 min) terminó. La administración ya fue notificada y atenderá la alerta."
            if tardia else mensajes.get(accion, "Respuesta registrada.")
        )
        await client.post(
            f"https://api.telegram.org/bot{token}/sendMessage",
            json={"chat_id": chat_id, "text": texto}
        )

    return {"ok": True}


@router.post("/resolver/{alerta_id}")
async def resolver_alerta(alerta_id: str, data: dict, current_user: dict = Depends(get_current_user)):
    try:
        oid = ObjectId(alerta_id)
    except Exception:
        raise HTTPException(status_code=400, detail="ID inválido")

    alerta = await db.alerts_send.find_one({"_id": oid})
    if not alerta:
        raise HTTPException(status_code=404, detail="Alerta no encontrada")

    if alerta.get("estado") == "resuelto":
        raise HTTPException(status_code=409, detail="La alerta ya fue resuelta")

    role = current_user["role"]
    if role not in ["superadmin", "adminlocal"]:
        raise HTTPException(
            status_code=403, detail="No tienes permisos para resolver alertas")

    # Si es admin local, validar que la alerta pertenezca a su edificio/vivienda
    if role == "adminlocal":
        loc_id = current_user.get("vivienda", {}).get("location_id")
        if not loc_id or not (alerta.get("location_id") or "").startswith(loc_id):
            raise HTTPException(
                status_code=403, detail="Sin acceso a esta alerta")

    nota_cierre = data.get("nota", "Atendido por administración")

    await db.alerts_send.update_one(
        {"_id": oid},
        {"$set": {
            "estado": "resuelto",
            "atendido_por": {
                "user_id": str(current_user.get("_id", "")),
                "nombre": f"{current_user.get('nombre', '')} {current_user.get('apellido', '')}".strip(),
                "rol": role
            },
            "nota_cierre": nota_cierre,
            "timestamp_cierre": datetime.now().strftime("%d/%m/%Y %H:%M:%S")
        }}
    )
    return {"msg": "Alerta marcada como resuelta exitosamente"}

@router.get("/{alerta_id}")
async def obtener_alerta(alerta_id: str, current_user: dict = Depends(get_current_user)):
    try:
        oid = ObjectId(alerta_id)
    except Exception:
        raise HTTPException(status_code=400, detail="ID inválido")

    alerta = await db.alerts_send.find_one({"_id": oid})
    if not alerta:
        raise HTTPException(status_code=404, detail="Alerta no encontrada")

    role = current_user["role"]
    loc_id = current_user.get("vivienda", {}).get("location_id", "")
    if role == "user":
        if alerta.get("location_id") != loc_id:
            raise HTTPException(status_code=403, detail="Sin acceso a esta alerta")
    elif role == "adminlocal":
        if not loc_id or not (alerta.get("location_id") or "").startswith(loc_id):
            raise HTTPException(status_code=403, detail="Sin acceso a esta alerta")
    elif role != "superadmin":
        raise HTTPException(status_code=403, detail="Sin acceso")

    return {"_id": str(alerta["_id"]), "frame_b64": extraer_frame(alerta)}

@router.get("/por-hora/hoy")
async def alertas_enviadas_por_hora(current_user: dict = Depends(get_current_user)):
    role = current_user["role"]
    if role == "superadmin":
        match = {}
    elif role == "adminlocal":
        loc_id = current_user.get("vivienda", {}).get("location_id", "")
        if not loc_id:
            return [{"hora": f"{h:02d}h", "alertas": 0} for h in range(24)]
        match = {"location_id": {"$regex": f"^{loc_id}"}}
    else:
        raise HTTPException(status_code=403, detail="Sin acceso")

    # Inicio del día en Lima, convertido a UTC (así se guarda en Mongo)
    ahora_lima = datetime.now(TZ_LIMA)
    inicio_utc = ahora_lima.replace(hour=0, minute=0, second=0, microsecond=0).astimezone(timezone.utc)

    pipeline = [
        {"$match": {**match, "enviado": True, "timestamp": {"$gte": inicio_utc}}},
        {"$group": {
            "_id": {"$hour": {"date": "$timestamp", "timezone": "America/Lima"}},
            "total": {"$sum": 1},
        }},
    ]
    docs = await db.alerts_send.aggregate(pipeline).to_list(24)
    por_hora = {d["_id"]: d["total"] for d in docs}
    return [{"hora": f"{h:02d}h", "alertas": por_hora.get(h, 0)} for h in range(24)]