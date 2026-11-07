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
import re

router = APIRouter(prefix="/alertas", tags=["Alertas"])

FRAME_KEYS = ["frame_b64", "frame", "imagen_b64", "imagen", "image", "snapshot", "foto", "evidencia"]
TZ_LIMA = timezone(timedelta(hours=-5))
TIEMPO_ESPERA_SEG = 90  # 1.5 min
FMT_TS = "%d/%m/%Y %H:%M:%S"
FILTRO_ACTIVAS = {"$or": [
    {"estado": {"$exists": False}},
    {"estado": {"$in": ["pendiente", "vencida"]}},
]}

def extraer_frame(a: dict):

    for k in FRAME_KEYS:
        v = a.get(k)
        if not v:
            continue
        if isinstance(v, (bytes, bytearray)):
            return base64.b64encode(v).decode()
        if isinstance(v, str) and v.strip():
            return v
    return None

def _parse_ts(v):
    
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

    print(f"[AUTO] Alerta {alerta['_id']} vencida tras {TIEMPO_ESPERA_SEG}s — avisar a administración")

async def expirar_alertas_sin_respuesta():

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

            fin = inicio + timedelta(seconds=TIEMPO_ESPERA_SEG)
            res = await db.alerts_send.update_one(
                {"_id": a["_id"], "$and": condiciones},  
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

def _filtro_activas():
    return {"$and": [
        {"enviado": True},
        {"$or": [
            {"estado": "vencida"},
            {"$and": [
                {"$or": [{"estado": {"$exists": False}}, {"estado": "pendiente"}]},
                {"$or": [{"respuesta_residente": None}, {"respuesta_residente": ""}]},
            ]},
        ]},
    ]}

def _filtro_estado_despacho(e: str):
    if e == "resuelto":
        return {"estado": "resuelto"}
    if e == "vencida":
        return {"estado": "vencida"}
    if e == "salvo":
        return {"estado": {"$nin": ["resuelto", "vencida"]}, "respuesta_residente": "salvo"}
    if e == "ayuda":
        return {"estado": {"$nin": ["resuelto", "vencida"]}, "respuesta_residente": {"$in": ["ayuda", "bomberos"]}}
    if e == "esperando":
        return {"estado": {"$nin": ["resuelto", "vencida"]},
                "respuesta_residente": {"$nin": ["salvo", "ayuda", "bomberos"]}}
    return None

#routes
@router.get("/historial")
async def obtener_historial_alertas(
    current_user: dict = Depends(get_current_user),
    page: int = 1,
    limit: int = 50,
    estado: Optional[str] = None,
    nivel: Optional[str] = None,
    canal: Optional[str] = None,
    fecha: Optional[str] = None,
    lugar: Optional[str] = None,
    depto: Optional[str] = None,
    texto: Optional[str] = None,
    estado_despacho: Optional[str] = None,
):
    await expirar_alertas_sin_respuesta()
    try:
        role = current_user["role"]

        if role == "superadmin":
            base = {}
        elif role == "adminlocal":
            loc_id = current_user.get("vivienda", {}).get("location_id", "")
            base = {"location_id": {"$regex": f"^{re.escape(loc_id)}"}}
        elif role == "user":
            loc_id = current_user.get("vivienda", {}).get("location_id", "")
            base = {"location_id": loc_id}
        else:
            raise HTTPException(status_code=403, detail="Sin acceso")

        cond = [base] if base else []

        if estado == "pendiente":
            cond.append(_filtro_activas())
        elif estado == "resuelto":
            cond.append({"estado": "resuelto"})

        if nivel:
            cond.append({"nivel": nivel})
        if canal:
            cond.append({"canal": canal})
        if fecha:
            try:
                d = datetime.strptime(fecha, "%Y-%m-%d")
                cond.append({"timestamp": {"$gte": d, "$lt": d + timedelta(days=1)}})
            except ValueError:
                pass
        if lugar:
            ids = await db.users.distinct(
                "vivienda.location_id",
                {"role": "user", "vivienda.nombre_lugar": lugar},
            )
            cond.append({"location_id": {"$in": ids}})
        if depto:
            cond.append({"location_id": {"$regex": f"DPTO[-_]?{re.escape(depto)}$", "$options": "i"}})
        if texto:
            rx = {"$regex": re.escape(texto), "$options": "i"}
            ids = await db.users.distinct(
                "vivienda.location_id",
                {"role": "user", "$or": [{"nombre": rx}, {"apellido": rx}]},
            )
            cond.append({"$or": [{"residente": rx}, {"location_id": rx}, {"location_id": {"$in": ids}}]})
        if estado_despacho:
            f = _filtro_estado_despacho(estado_despacho)
            if f:
                cond.append(f)

        match = {"$and": cond} if cond else {}

        total = await db.alerts_send.count_documents(match)
        projection = {k: 0 for k in FRAME_KEYS}
        cursor = db.alerts_send.find(match, projection)\
            .sort("timestamp", -1)\
            .skip((page - 1) * limit)\
            .limit(limit)
        alertas = await cursor.to_list(length=limit)

        uids = set()
        locs = set()
        for a in alertas:
            uid = a.get("user_id")
            if uid:
                uid = str(uid)
                uids.add(uid)
                if ObjectId.is_valid(uid):
                    uids.add(ObjectId(uid))
            if a.get("location_id"):
                locs.add(a["location_id"])

        or_conds = []
        if uids:
            or_conds.append({"_id": {"$in": list(uids)}})
        if locs:
            or_conds.append({"role": "user", "vivienda.location_id": {"$in": list(locs)}})

        users = await db.users.find({"$or": or_conds}).to_list(None) if or_conds else []

        por_id = {str(u["_id"]): u for u in users}
        por_loc = {}
        for u in users:
            if u.get("role") != "user":
                continue
            lid = (u.get("vivienda") or {}).get("location_id")
            if lid:
                por_loc.setdefault(lid, u)

        resultado = []
        for a in alertas:
            uid = a.get("user_id")
            user = por_id.get(str(uid)) if uid else None
            if not user:
                user = por_loc.get(a.get("location_id"))

            vivienda = (user.get("vivienda") or {}) if user else {}

            resultado.append({
                "_id":         str(a["_id"]),
                "location_id": a.get("location_id", "—"),
                "residente":   a.get("residente") or (f"{user.get('nombre', '')} {user.get('apellido', '')}".strip() if user else "—"),
                "nombre_lugar": vivienda.get("nombre_lugar"),
                "departamento": vivienda.get("departamento"),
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
                "tipo":              vivienda.get("tipo"),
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
    
@router.get("/opciones/filtros")
async def opciones_filtros(current_user: dict = Depends(get_current_user)):
    role = current_user["role"]
    filtro = {"role": "user", "vivienda.location_id": {"$exists": True}}
    if role == "adminlocal":
        loc_id = current_user.get("vivienda", {}).get("location_id", "")
        filtro["vivienda.location_id"] = {"$regex": f"^{re.escape(loc_id)}"}
    elif role != "superadmin":
        raise HTTPException(status_code=403, detail="Sin acceso")

    users = await db.users.find(filtro, {"vivienda": 1}).to_list(None)
    lugares: dict = {}
    for u in users:
        v = u.get("vivienda") or {}
        loc = v.get("location_id")
        if not loc:
            continue
        nombre = v.get("nombre_lugar") or loc
        dep = v.get("departamento")
        if dep in (None, ""):
            m = re.search(r"DPTO[-_]?(\w+)$", loc, re.I)
            dep = m.group(1) if m else None
        lugares.setdefault(nombre, set())
        if dep:
            lugares[nombre].add(str(dep))
    return [{"lugar": l, "departamentos": sorted(d)} for l, d in sorted(lugares.items())]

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

    await expirar_alertas_sin_respuesta()

    alerta = await db.alerts_send.find_one(
        {"location_id": location_id},
        sort=[("timestamp", -1)]
    )

    tardia = False
    if alerta:
        if alerta.get("respuesta_residente"):
            return {"ok": True}
        if alerta.get("estado") in ("vencida", "resuelto"):
            tardia = True  
        else:
            await db.alerts_send.update_one(
                {"_id": alerta["_id"]},
                {"$set": {
                    "respuesta_residente": accion,
                    "timestamp_respuesta": datetime.now().strftime("%d/%m/%Y %H:%M:%S")
                }}
            )

    # responde a Telegram para quitar los botones y enviar un mensaje de confirmación
    token = os.getenv("TELEGRAM_BOT_TOKEN")
    chat_id = callback["message"]["chat"]["id"]
    message_id = callback["message"]["message_id"]

    mensajes = {
        "salvo": "✅ Confirmado — estás a salvo. Permanece en un lugar seguro.",
        "ayuda": "🔴 Ayuda en camino — hemos alertado a los servicios de emergencia.",
        "bomberos": "🚒 Gracias por notificarnos — los bomberos han sido contactados."
    }

    async with httpx.AsyncClient() as client:

        await client.post(
            f"https://api.telegram.org/bot{token}/answerCallbackQuery",
            json={"callback_query_id": callback["id"]}
        )

        await client.post(
            f"https://api.telegram.org/bot{token}/editMessageReplyMarkup",
            json={"chat_id": chat_id, "message_id": message_id,
                  "reply_markup": {"inline_keyboard": []}}
        )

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

@router.get("/activas/count")
async def contar_alertas_activas(current_user: dict = Depends(get_current_user)):
    role = current_user["role"]
    if role == "superadmin":
        base = {}
    elif role == "adminlocal":
        loc_id = current_user.get("vivienda", {}).get("location_id", "")
        if not loc_id:
            return {"total": 0, "criticas": 0}
        base = {"location_id": {"$regex": f"^{re.escape(loc_id)}"}}
    elif role == "user":
        loc_id = current_user.get("vivienda", {}).get("location_id", "")
        base = {"location_id": loc_id}
    else:
        raise HTTPException(status_code=403, detail="Sin acceso")

    await expirar_alertas_sin_respuesta()

    filtro = {"$and": [base, _filtro_activas()]} if base else _filtro_activas()
    total = await db.alerts_send.count_documents(filtro)
    criticas = await db.alerts_send.count_documents(
        {"$and": [filtro, {"nivel": "CRITICAL"}]}
    )
    return {"total": total, "criticas": criticas}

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