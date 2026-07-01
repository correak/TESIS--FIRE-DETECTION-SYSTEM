from fastapi import APIRouter, HTTPException, Depends
from app.auth.schemas import UserRegister, UserLogin, UserUpdate, DashboardStats
from app.auth.dependencies import get_current_user
from app.database.mongo import users_collection
from app.auth.service import login_user, create_user, update_user_profile
from app.sensor.sensor_service import get_dashboard_summary  # Importante para el Dash
from app.alert.alerts_service import disparar_alerta_hibrida
from app.database.mongo import db
from datetime import datetime, timezone, timedelta
import httpx
import jwt as pyjwt


router = APIRouter()

# login normal
@router.post("/login")
async def login(data: UserLogin):
    try:
        result = await login_user(data)
        return {"msg": "¡Bienvenida!", **result}
    except ValueError as e:
        raise HTTPException(status_code=401, detail=str(e))

# login con correo google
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
                "perfil_completo": False
            }
            result = await users_collection.insert_one(new_user)
            user = await users_collection.find_one({"_id": result.inserted_id})
        else:
            if user.get("role") in ["superadmin", "adminlocal"]:
                raise HTTPException(
                    status_code=403, detail="Los administradores no pueden ingresar con Google")

        from app.auth.service import create_access_token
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
            "perfil_completo": user.get("perfil_completo", False)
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

        async with httpx.AsyncClient() as client:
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
                "perfil_completo": False
            }
            result = await users_collection.insert_one(new_user)
            user = await users_collection.find_one({"_id": result.inserted_id})
        else:
            if user.get("role") in ["superadmin", "adminlocal"]:
                raise HTTPException(
                    status_code=403, detail="Los administradores no pueden ingresar con Facebook")

        from app.auth.service import create_access_token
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
            "perfil_completo": user.get("perfil_completo", False)
        }

    except HTTPException:
        raise
    except Exception as e:
        print(f" ERROR FACEBOOK LOGIN: {e}")
        raise HTTPException(
            status_code=400, detail=f"Error con Facebook: {str(e)}")


@router.post("/apple")
async def apple_login(data: dict):
    try:
        id_token = data.get("id_token")

        # claves publicas 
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
        nombre_completo = f"{nombre.get('firstName', '')} {nombre.get('lastName', '')}".strip(
        ) or email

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
                "perfil_completo": False
            }
            result = await users_collection.insert_one(new_user)
            user = await users_collection.find_one({"_id": result.inserted_id})
        else:
            if user.get("role") in ["superadmin", "adminlocal"]:
                raise HTTPException(
                    status_code=403, detail="Los administradores no pueden ingresar con Apple")

        from app.auth.service import create_access_token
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
            "perfil_completo": user.get("perfil_completo", False)
        }

    except HTTPException:
        raise
    except Exception as e:
        print(f" ERROR APPLE LOGIN: {e}")
        raise HTTPException(
            status_code=400, detail=f"Error con Apple: {str(e)}")


# registro
@router.post("/register")
async def register(data: UserRegister):
    try:
        user = await create_user(data)
        from app.auth.service import create_access_token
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
        }
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))
# reporte usuarios (solo para SuperAdmin y AdminLocal)


@router.get("/users/reportes")
async def get_users_report(current_user: dict = Depends(get_current_user)):
    if current_user["role"] not in ["superadmin", "adminlocal"]:
        raise HTTPException(status_code=403, detail="Acceso denegado")

    query = {}
    if current_user["role"] == "adminlocal":
        # el AdminLocal solo ve a los usuarios de su edificio
        vivienda_admin = current_user.get("vivienda", {})
        loc_id = vivienda_admin.get("location_id")
        if not loc_id:
            return []
        query = {"vivienda.location_id": loc_id, "role": "user"}

    # buscamos en MongoDB
    cursor = users_collection.find(query, {"password": 0})
    users = await cursor.to_list(length=100)

    # limpiamos los ObjectId para que el Front pueda manejarlo mejor, y también el location_id si existe
    for u in users:
        u["_id"] = str(u["_id"])
        if u.get("vivienda") and u["vivienda"].get("location_id"):
            u["vivienda"]["location_id"] = str(u["vivienda"]["location_id"])

    return users

# dashboard stats (para el panel principal del usuario)


@router.get("/dashboard/stats", response_model=DashboardStats)
async def get_dashboard_stats(current_user: dict = Depends(get_current_user)):
    stats = await get_dashboard_summary(current_user)

    if "error" in stats:
        raise HTTPException(status_code=400, detail=stats["error"])

    # agregamos el teléfono del usuario a las stats para que el Front pueda usarlo en caso de alertas
    stats["telefono_notificacion"] = current_user.get("telefono")

    return stats

# -actualizar perfil
@router.put("/profile/update/{user_id}")
async def update_profile(user_id: str, data: UserUpdate):
    try:
        update_dict = data.model_dump(exclude_none=True)
        await update_user_profile(user_id, update_dict)
        return {"msg": "Perfil actualizado", "id": user_id}
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.put("/profile/update/{user_id}")
async def update_profile(user_id: str, data: UserUpdate):
    try:
        update_dict = data.model_dump(exclude_none=True)
        await update_user_profile(user_id, update_dict)
        return {"msg": "Perfil actualizado", "id": user_id}
    except Exception as e:
        print(f" ERROR UPDATE PROFILE: {e}") 
        raise HTTPException(status_code=400, detail=str(e))

@router.get("/dashboard/graficas")
async def get_graficas(current_user: dict = Depends(get_current_user)):
    if current_user["role"] not in ("superadmin", "adminlocal"):
        raise HTTPException(status_code=403, detail="Sin acceso")

    role = current_user["role"]
    match = {}
    if role == "adminlocal":
        loc_id = current_user.get("vivienda", {}).get("location_id")
        match = {"location_id": loc_id}

    ahora = datetime.now(timezone.utc)

    # ── Alertas por día (últimos 7 días) ─────────────────────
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

    # ── Incendios vs falsos positivos (últimos 6 meses) ──────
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