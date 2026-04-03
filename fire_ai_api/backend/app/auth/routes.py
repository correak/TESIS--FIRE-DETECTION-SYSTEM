from fastapi import APIRouter, HTTPException, Depends
from app.auth.schemas import UserRegister, UserLogin, UserUpdate, DashboardStats
from app.auth.dependencies import get_current_user
from app.database.mongo import users_collection
from app.auth.service import login_user, create_user, update_user_profile
from app.sensor.sensor_service import get_dashboard_summary # Importante para el Dash
from app.alert.alerts_service import disparar_alerta_hibrida 
from app.database.mongo import db

router = APIRouter()

# login
@router.post("/login")
async def login(data: UserLogin):
    try:
        result = await login_user(data)
        return {"msg": "¡Bienvenida!", **result}
    except ValueError as e:
        raise HTTPException(status_code=401, detail=str(e))

# registro
@router.post("/register")
async def register(data: UserRegister):
    try:
        user = await create_user(data)
        return {"msg": "Registro exitoso", "user": user}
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
        if not loc_id: return []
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

# -actualizar
@router.put("/profile/update/{user_id}")
async def update_profile(user_id: str, data: UserUpdate):
    try:
        update_dict = data.model_dump(exclude_none=True)
        await update_user_profile(user_id, update_dict)
        return {"msg": "Perfil actualizado", "id": user_id}
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))
    

#alertas enviadas
@router.get("/alertas/historial") 
async def obtener_historial_alertas():
    try:
        cursor = db.alerts_send.find().sort("_id", -1).limit(10)
        alertas = await cursor.to_list(length=10)
        
        for a in alertas:
            a["_id"] = str(a["_id"])
            
        return alertas
    except Exception as e:
        print(f"Error al obtener historial: {e}")
        return []