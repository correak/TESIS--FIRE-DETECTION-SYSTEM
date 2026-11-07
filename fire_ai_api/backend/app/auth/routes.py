import os
import re
from datetime import datetime, timezone, timedelta
from bson import ObjectId
from bson.errors import InvalidId
from dotenv import load_dotenv
from fastapi import APIRouter, HTTPException, Depends
import httpx
import jwt as pyjwt
from app.auth.schemas import UserRegister, UserLogin, UserUpdate, DashboardStats
from app.auth.dependencies import get_current_user
from app.auth.service import login_user, create_user, update_user_profile, create_access_token
from app.database.mongo import users_collection, db
from app.sensor.sensor_service import get_dashboard_summary  
from app.alert.alerts_service import disparar_alerta_hibrida
from app.monitoreo.helper import referencia_conexion, esta_online

load_dotenv()

FB_APP_ID = os.getenv("FB_APP_ID")
FB_APP_SECRET = os.getenv("FB_APP_SECRET")

router = APIRouter()

COLECCIONES_POR_LOCATION = [
    "cameras",
    "dispositivos_iot",
    "sensores_registrados",
    "detecciones_riesgo",
]
VENTANA_SENSOR_SEG = 45 

def build_location_query(loc_id: str, extra: dict | None = None) -> dict:
    query = {
        "$or": [
            {"location_id": loc_id},
            {"location_id": {"$regex": f"^{re.escape(loc_id)}-"}},
        ]
    }
    if extra:
        query.update(extra)
    return query

def build_vivienda_location_query(loc_id: str, extra: dict | None = None) -> dict:
    query = {
        "$or": [
            {"vivienda.location_id": loc_id},
            {"vivienda.location_id": {"$regex": f"^{re.escape(loc_id)}-"}},
        ]
    }
    if extra:
        query.update(extra)
    return query

async def estado_dispositivos(user: dict) -> dict:
    ahora = datetime.now(timezone.utc)
    loc_id = (user.get("vivienda") or {}).get("location_id")

    esp32_activo, segundos = False, None
    if loc_id:
        doc = await db.sensores.find_one(
            {"location_id": loc_id}, sort=[("timestamp", -1)],
            projection={"timestamp": 1},
        )
        ts = doc.get("timestamp") if doc else None
        if ts:
            if ts.tzinfo is None:
                ts = ts.replace(tzinfo=timezone.utc)
            segundos = (ahora - ts).total_seconds()
            esp32_activo = segundos < VENTANA_SENSOR_SEG

    camaras = await db.cameras.find({"user_id": str(user["_id"])}).to_list(20)
    activas = 0
    for c in camaras:
        ult = None
        if not c.get("url_stream"):
            d = await db.detecciones_camara.find_one(
                {"camera_id": str(c["_id"])}, sort=[("timestamp", -1)],
                projection={"timestamp": 1},
            )
            ult = d.get("timestamp") if d else None
        if esta_online(referencia_conexion(c, ult), ahora):
            activas += 1

    return {
        "esp32_activo": esp32_activo,
        "camaras_activas": activas,
        "segundos_desde_ultimo_envio": segundos,
    }

@router.post("/login")
async def login(data: UserLogin):
    try:
        result = await login_user(data)
        return {"msg": "¡Bienvenida!", **result}
    except ValueError as e:
        raise HTTPException(status_code=401, detail=str(e))

@router.post("/google")
async def google_login(data: dict):
    try:
        token = data.get("token")

        async with httpx.AsyncClient() as client:
            response = await client.get(
                "https://www.googleapis.com/oauth2/v2/userinfo",
                headers={"Authorization": f"Bearer {token}"}
            )

        if response.status_code != 200:
            raise HTTPException(
                status_code=401, detail="Token de Google inválido")

        google_user = response.json()
        email = google_user.get("email")
        nombre = google_user.get("name")

        user = await users_collection.find_one({"email": email})

        if not user:
            new_user = {
                "email": email,
                "nombre": nombre,
                "password": None,
                "role": "user",
                "auth_provider": "google",
                "perfil_completo": False,
                "fecha_registro": datetime.now(timezone.utc),
            }
            result = await users_collection.insert_one(new_user)
            user = await users_collection.find_one({"_id": result.inserted_id})
        else:
            if user.get("role") in ["superadmin", "adminlocal"]:
                raise HTTPException(
                    status_code=403, detail="Los administradores no pueden ingresar con Google")

        access_token = create_access_token(
            {"sub": str(user["_id"]), "role": user["role"]})

        return {
            "access_token": access_token,
            "role": user["role"],
            "nombre": user.get("nombre"),
            "apellido": user.get("apellido", ""),
            "email": user.get("email"),
            "dni": user.get("dni"),
            "telefono": user.get("telefono"),
            "vivienda": user.get("vivienda"),
            "_id": str(user["_id"]),
            "perfil_completo": user.get("perfil_completo", False),
            "fecha_registro": user.get("fecha_registro"),
        }

    except HTTPException:
        raise
    except Exception as e:
        print(f"ERROR GOOGLE LOGIN: {e}")
        raise HTTPException(
            status_code=400, detail=f"Error con Google: {str(e)}")

@router.post("/facebook")
async def facebook_login(data: dict):
    try:
        token = data.get("token")
        if not token:
            raise HTTPException(
                status_code=400, detail="Falta el token de Facebook")

        if not FB_APP_ID or not FB_APP_SECRET:
            print("ERROR FACEBOOK LOGIN: faltan FB_APP_ID / FB_APP_SECRET en el entorno")
            raise HTTPException(
                status_code=500, detail="Facebook no está configurado en el servidor")

        async with httpx.AsyncClient() as client:
            debug = await client.get(
                "https://graph.facebook.com/debug_token",
                params={
                    "input_token": token,
                    "access_token": f"{FB_APP_ID}|{FB_APP_SECRET}",
                },
            )
            info = debug.json().get("data", {})
            
            if not info.get("is_valid") or str(info.get("app_id")) != str(FB_APP_ID):
                raise HTTPException(
                    status_code=401, detail="Token de Facebook inválido")

            response = await client.get(
                "https://graph.facebook.com/me",
                params={
                    "fields": "id,name,email",
                    "access_token": token
                }
            )

        if response.status_code != 200:
            raise HTTPException(
                status_code=401, detail="Token de Facebook inválido")

        fb_user = response.json()
        email = fb_user.get("email")
        nombre = fb_user.get("name")

        if not email:
            raise HTTPException(
                status_code=400, detail="Facebook no devolvió el email, verifica los permisos de tu app")

        user = await users_collection.find_one({"email": email})

        if not user:
            new_user = {
                "email": email,
                "nombre": nombre,
                "password": None,
                "role": "user",
                "auth_provider": "facebook",
                "perfil_completo": False,
                "fecha_registro": datetime.now(timezone.utc),
            }
            result = await users_collection.insert_one(new_user)
            user = await users_collection.find_one({"_id": result.inserted_id})
        else:
            if user.get("role") in ["superadmin", "adminlocal"]:
                raise HTTPException(
                    status_code=403, detail="Los administradores no pueden ingresar con Facebook")

        access_token = create_access_token(
            {"sub": str(user["_id"]), "role": user["role"]})

        return {
            "access_token": access_token,
            "role": user["role"],
            "nombre": user.get("nombre"),
            "apellido": user.get("apellido", ""),
            "email": user.get("email"),
            "dni": user.get("dni"),
            "telefono": user.get("telefono"),
            "vivienda": user.get("vivienda"),
            "_id": str(user["_id"]),
            "perfil_completo": user.get("perfil_completo", False),
            "fecha_registro": user.get("fecha_registro"),
        }

    except HTTPException:
        raise
    except Exception as e:
        print(f"ERROR FACEBOOK LOGIN: {e}")
        raise HTTPException(
            status_code=400, detail=f"Error con Facebook: {str(e)}")

@router.post("/apple")
async def apple_login(data: dict):
    try:
        id_token = data.get("id_token")

        async with httpx.AsyncClient() as client:
            response = await client.get("https://appleid.apple.com/auth/keys")

        apple_keys = response.json().get("keys", [])

        header = pyjwt.get_unverified_header(id_token)
        kid = header.get("kid")

        apple_key = next((k for k in apple_keys if k["kid"] == kid), None)
        if not apple_key:
            raise HTTPException(
                status_code=401, detail="Clave de Apple no encontrada")

        from jwt.algorithms import RSAAlgorithm
        public_key = RSAAlgorithm.from_jwk(apple_key)

        payload = pyjwt.decode(
            id_token,
            public_key,
            algorithms=["RS256"],
            audience="TU_APPLE_SERVICE_ID"  
        )

        email = payload.get("email")
        nombre = data.get("user", {}).get("name", {})
        nombre_completo = f"{nombre.get('firstName', '')} {nombre.get('lastName', '')}".strip() or email

        if not email:
            raise HTTPException(
                status_code=400, detail="Apple no devolvió el email")

        user = await users_collection.find_one({"email": email})

        if not user:
            new_user = {
                "email": email,
                "nombre": nombre_completo,
                "password": None,
                "role": "user",
                "auth_provider": "apple",
                "perfil_completo": False,
                "fecha_registro": datetime.now(timezone.utc),
            }
            result = await users_collection.insert_one(new_user)
            user = await users_collection.find_one({"_id": result.inserted_id})
        else:
            if user.get("role") in ["superadmin", "adminlocal"]:
                raise HTTPException(
                    status_code=403, detail="Los administradores no pueden ingresar con Apple")

        access_token = create_access_token(
            {"sub": str(user["_id"]), "role": user["role"]})

        return {
            "access_token": access_token,
            "role": user["role"],
            "nombre": user.get("nombre"),
            "apellido": user.get("apellido", ""),
            "email": user.get("email"),
            "dni": user.get("dni"),
            "telefono": user.get("telefono"),
            "vivienda": user.get("vivienda"),
            "_id": str(user["_id"]),
            "perfil_completo": user.get("perfil_completo", False),
            "fecha_registro": user.get("fecha_registro")
        }

    except HTTPException:
        raise
    except Exception as e:
        print(f"ERROR APPLE LOGIN: {e}")
        raise HTTPException(
            status_code=400, detail=f"Error con Apple: {str(e)}")

@router.post("/register")
async def register(data: UserRegister):
    try:
        user = await create_user(data)
        access_token = create_access_token(
            {"sub": str(user["_id"]), "role": user["role"]}
        )
        return {
            "msg": "Registro exitoso",
            "access_token": access_token,
            "role": user["role"],
            "nombre": user.get("nombre"),
            "apellido": user.get("apellido", ""),
            "email": user.get("email"),
            "dni": user.get("dni"),
            "telefono": user.get("telefono"),
            "vivienda": user.get("vivienda"),
            "_id": str(user["_id"]),
            "perfil_completo": user.get("perfil_completo", True),
            "fecha_registro": user.get("fecha_registro"), 
        }
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@router.put("/profile/update/{user_id}")
async def update_profile(
    user_id: str,
    data: UserUpdate,
    current_user: dict = Depends(get_current_user),
):
    es_superadmin = current_user["role"] == "superadmin"
    es_propio = str(current_user.get("_id")) == user_id

    if not (es_superadmin or es_propio):
        raise HTTPException(status_code=403, detail="No tienes permiso para editar este usuario")

    ids = [user_id]
    try:
        ids.append(ObjectId(user_id))
    except (InvalidId, TypeError):
        pass

    try:
        update_dict = data.model_dump(exclude_none=True)

        if "role" in update_dict and not es_superadmin:
            raise HTTPException(status_code=403, detail="Solo el superadmin puede cambiar roles")

        usuario_objetivo = await users_collection.find_one({"_id": {"$in": ids}})
        if not usuario_objetivo:
            raise HTTPException(status_code=404, detail="Usuario no encontrado")

        real_id = usuario_objetivo["_id"]

        ya_tiene_ubicacion = bool(
            (usuario_objetivo.get("vivienda") or {}).get("location_id")
        )

        if not es_superadmin and update_dict.get("vivienda") and ya_tiene_ubicacion:
            update_dict["vivienda"].pop("location_id", None)
            update_dict["vivienda"].pop("tipo", None)

        vivienda_final = update_dict.get("vivienda") or {}
        loc_final = vivienda_final.get("location_id") or (usuario_objetivo.get("vivienda") or {}).get("location_id")
        dni_final = update_dict.get("dni") or usuario_objetivo.get("dni")
        tel_final = update_dict.get("telefono") or usuario_objetivo.get("telefono")
        if loc_final and dni_final and tel_final:
            update_dict["perfil_completo"] = True

        if "vivienda" in update_dict:
            vivienda_nueva = update_dict.pop("vivienda")
            for campo, valor in vivienda_nueva.items():
                update_dict[f"vivienda.{campo}"] = valor

        if "email" in update_dict:
            repetido = await users_collection.find_one({
                "email": update_dict["email"],
                "_id": {"$ne": real_id},
            })
            if repetido:
                raise HTTPException(status_code=400, detail="Ese email ya está en uso")

        await update_user_profile(real_id, update_dict)

        actualizado = await users_collection.find_one({"_id": real_id}, {"password": 0})
        actualizado["_id"] = str(actualizado["_id"])

        return {"msg": "Perfil actualizado", "id": user_id, "user": actualizado}
    except HTTPException:
        raise
    except Exception as e:
        print(f"ERROR UPDATE PROFILE: {e}")
        raise HTTPException(status_code=400, detail=str(e))

@router.delete("/profile/delete/{user_id}")
async def delete_user(user_id: str, current_user: dict = Depends(get_current_user)):
    es_superadmin = current_user["role"] == "superadmin"
    es_propio = str(current_user.get("_id")) == user_id

    if not (es_superadmin or es_propio):
        raise HTTPException(status_code=403, detail="Sin permiso para eliminar este usuario")

    if es_superadmin and es_propio:
        raise HTTPException(status_code=400, detail="No puedes eliminar tu propia cuenta")

    ids = [user_id]
    try:
        ids.append(ObjectId(user_id))
    except (InvalidId, TypeError):
        pass

    user = await users_collection.find_one({"_id": {"$in": ids}})
    if not user:
        raise HTTPException(status_code=404, detail="Usuario no encontrado")

    real_id = user["_id"]
    rol = user.get("role")
    eliminados = {}

    if rol in ("user", "adminlocal"):
        loc_raw = (user.get("vivienda") or {}).get("location_id")
        if loc_raw:
            valores = list({loc_raw, str(loc_raw)})

            comparte = await users_collection.count_documents({
                "_id": {"$ne": real_id},
                "vivienda.location_id": {"$in": valores},
            })

            if comparte == 0:
                for nombre in COLECCIONES_POR_LOCATION:
                    res = await db[nombre].delete_many({"location_id": {"$in": valores}})
                    eliminados[nombre] = res.deleted_count

    await users_collection.delete_one({"_id": real_id})

    return {"msg": "Usuario eliminado", "id": user_id, "rol": rol, "eliminados": eliminados}

@router.get("/users/reportes")
async def get_users_report(current_user: dict = Depends(get_current_user)):
    if current_user["role"] not in ["superadmin", "adminlocal"]:
        raise HTTPException(status_code=403, detail="Acceso denegado")

    query = {}
    if current_user["role"] == "adminlocal":
        vivienda_admin = current_user.get("vivienda", {})
        loc_id = vivienda_admin.get("location_id")
        if not loc_id:
            return []
        query = build_vivienda_location_query(loc_id, {"role": "user"})

    cursor = users_collection.find(query, {"password": 0})
    users = await cursor.to_list(length=100)

    for u in users:
        u["_id"] = str(u["_id"])
        if u.get("vivienda") and u["vivienda"].get("location_id"):
            u["vivienda"]["location_id"] = str(u["vivienda"]["location_id"])

    return users

@router.get("/users/por-id/{user_id}")
async def get_user_por_id(user_id: str, current_user: dict = Depends(get_current_user)):
    if current_user["role"] not in ["superadmin", "adminlocal"]:
        raise HTTPException(status_code=403, detail="Acceso denegado")

    ids = [user_id]
    try:
        ids.append(ObjectId(user_id))
    except (InvalidId, TypeError):
        pass

    user = await users_collection.find_one({"_id": {"$in": ids}}, {"password": 0})
    if not user:
        raise HTTPException(status_code=404, detail="Usuario no encontrado")

    if current_user["role"] == "adminlocal":
        loc_admin = (current_user.get("vivienda") or {}).get("location_id")
        loc_user = (user.get("vivienda") or {}).get("location_id") or ""
        if not loc_admin or not (loc_user == loc_admin or loc_user.startswith(f"{loc_admin}-")):
            raise HTTPException(status_code=403, detail="Fuera de tu complejo")

    user["_id"] = str(user["_id"])
    return user

@router.get("/camaras/reportes")
async def get_camaras_report(current_user: dict = Depends(get_current_user)):
    if current_user["role"] not in ["superadmin", "adminlocal"]:
        raise HTTPException(status_code=403, detail="Acceso denegado")

    query = {}
    if current_user["role"] == "adminlocal":
        loc_id = current_user.get("vivienda", {}).get("location_id")
        if not loc_id:
            return []
        query = build_location_query(loc_id)

    cursor = db.cameras.find(query)  
    camaras = await cursor.to_list(length=500)
    ids = [str(c["_id"]) for c in camaras]
    ult = await db.detecciones_camara.aggregate([
        {"$match": {"camera_id": {"$in": ids}}},
        {"$group": {"_id": "$camera_id", "ts": {"$max": "$timestamp"}}},
    ]).to_list(None)
    ultimas = {u["_id"]: u["ts"] for u in ult}

    ahora = datetime.now(timezone.utc)
    for c in camaras:
        cid = str(c["_id"])
        c["_id"] = cid
        ref = referencia_conexion(c, ultimas.get(cid))
        c["online"] = esta_online(ref, ahora)
        c["ultima_conexion"] = ref.isoformat() if ref else None
        c.pop("ultimo_ping", None)  

    return camaras

@router.get("/dispositivos/reportes")
async def get_dispositivos_report(current_user: dict = Depends(get_current_user)):
    if current_user["role"] not in ["superadmin", "adminlocal"]:
        raise HTTPException(status_code=403, detail="Acceso denegado")

    query = {}
    if current_user["role"] == "adminlocal":
        loc_id = current_user.get("vivienda", {}).get("location_id")
        if not loc_id:
            return []
        query = build_location_query(loc_id)

    cursor = db.dispositivos_iot.find(query)
    dispositivos = await cursor.to_list(length=500)

    locs = list({d.get("location_id") for d in dispositivos if d.get("location_id")})
    ult = await db.sensores.aggregate([
        {"$match": {"location_id": {"$in": locs}}},
        {"$group": {"_id": "$location_id", "ts": {"$max": "$timestamp"}}},
    ]).to_list(None)
    ultimas = {u["_id"]: u["ts"] for u in ult}

    ahora = datetime.now(timezone.utc)
    for d in dispositivos:
        d["_id"] = str(d["_id"])
        ts = ultimas.get(d.get("location_id"))
        if ts and ts.tzinfo is None:
            ts = ts.replace(tzinfo=timezone.utc)
        d["online"] = bool(ts) and (ahora - ts).total_seconds() < VENTANA_SENSOR_SEG
        d["ultima_conexion"] = ts.isoformat() if ts else None

    return dispositivos


@router.get("/dashboard/stats", response_model=DashboardStats)
async def get_dashboard_stats(current_user: dict = Depends(get_current_user)):
    stats = await get_dashboard_summary(current_user)

    if "error" in stats:
        raise HTTPException(status_code=400, detail=stats["error"])

    stats["telefono_notificacion"] = current_user.get("telefono")

    if current_user["role"] == "user":
        stats.update(await estado_dispositivos(current_user))

    return stats

@router.get("/dashboard/graficas")
async def get_graficas(current_user: dict = Depends(get_current_user)):
    if current_user["role"] not in ("superadmin", "adminlocal"):
        raise HTTPException(status_code=403, detail="Sin acceso")

    role = current_user["role"]
    match = {}
    if role == "adminlocal":
        loc_id = current_user.get("vivienda", {}).get("location_id")
        if not loc_id:
            return {"alertas_semanales": [], "incendios_vs_falsos": []}
        match = build_location_query(loc_id)

    ahora = datetime.now(timezone.utc)

    pipeline_semanal = [
        {"$match": {
            **match,
            "nivel": {"$in": ["HIGH", "CRITICAL"]},
            "timestamp": {"$gte": ahora - timedelta(days=7)}
        }},
        {"$group": {
            "_id": {"$dateToString": {"format": "%Y-%m-%d", "date": "$timestamp"}},
            "total": {"$sum": 1}
        }},
        {"$sort": {"_id": 1}}
    ]

    pipeline_mensual = [
        {"$match": {
            **match,
            "timestamp": {"$gte": ahora - timedelta(days=180)}
        }},
        {"$group": {
            "_id": {"$dateToString": {"format": "%Y-%m", "date": "$timestamp"}},
            "incendios": {"$sum": {"$cond": [
                {"$in": ["$nivel", ["HIGH", "CRITICAL"]]}, 1, 0
            ]}},
            "falsos_positivos": {"$sum": {"$cond": [
                {"$eq": ["$nivel", "LOW"]}, 1, 0
            ]}},
        }},
        {"$sort": {"_id": 1}}
    ]

    semanal  = await db.detecciones_riesgo.aggregate(pipeline_semanal).to_list(7)
    mensual  = await db.detecciones_riesgo.aggregate(pipeline_mensual).to_list(6)

    return {
        "alertas_semanales": [
            {"dia": d["_id"], "total": d["total"]} for d in semanal
        ],
        "incendios_vs_falsos": [
            {
                "mes":              m["_id"],
                "incendios":        m.get("incendios", 0),
                "falsos_positivos": m.get("falsos_positivos", 0),
            } for m in mensual
        ],
    }