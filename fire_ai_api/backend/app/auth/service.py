import re
from bson import ObjectId
from app.database.mongo import users_collection, sync_to_atlas
from app.auth.security import verify_password, create_access_token, hash_password
from app.auth.schemas import RoleEnum, LocationTypeEnum, UserRegister
from datetime import datetime, timezone

def validar_vivienda(role, vivienda):
    if role in [RoleEnum.USER, RoleEnum.ADMINLOCAL]:
        if not vivienda or not vivienda.location_id:
            raise ValueError(f"El rol '{role.value}' requiere un ID de ubicación")
    return True

# login
async def login_user(data):
    user = await users_collection.find_one({"email": data.email})
    
    if not user or not verify_password(data.password, user["password"]):
        raise ValueError("Credenciales incorrectas")
    
    role = user.get("role", "user")
    
    # solo "user" necesita completar datos
    if role == "user":
        perfil_completo = bool(
            user.get("dni") and 
            user.get("telefono") and 
            user.get("vivienda", {}).get("location_id")
        )
    else:
        perfil_completo = True  # superadmin, adminlocal, analista siempre completos

    token_data = {"sub": user["email"], "role": role}
    jwt_token = create_access_token(data=token_data)
    return {
        "access_token": jwt_token,
        "token_type": "bearer",
        "_id": str(user["_id"]),
        "role": role,
        "nombre": user["nombre"],
        "apellido": user["apellido"],
        "email": user["email"],
        "telefono": user.get("telefono"),
        "dni": user.get("dni"),
        "vivienda": user.get("vivienda"),
        "perfil_completo": perfil_completo,
        "fecha_registro": user.get("fecha_registro"),
    }

# registro
async def create_user(data: UserRegister):
    user_dict = data.model_dump()
    user_dict["password"] = hash_password(data.password)
    user_dict["role"] = data.role.value
    user_dict["perfil_completo"] = True
    user_dict["fecha_registro"] = datetime.now(timezone.utc)  

    if user_dict.get("vivienda") and data.vivienda.tipo:
        user_dict["vivienda"]["tipo"] = data.vivienda.tipo.value

    if data.role == RoleEnum.USER and data.vivienda:
        base_location = data.vivienda.location_id or ""
        numero = data.vivienda.numero_residencia or ""
        
        if data.vivienda.tipo == LocationTypeEnum.COMPLEJO and base_location and numero:
            numero_limpio = re.sub(r"[^a-zA-Z0-9]", "", numero).upper()
            user_dict["vivienda"]["location_id"] = f"{base_location}-{numero_limpio}"

    result = await users_collection.insert_one(user_dict)
    user_dict["_id"] = result.inserted_id
    await sync_to_atlas("users", user_dict)
    user_dict["_id"] = str(result.inserted_id)
    return user_dict

# actualización

async def update_user_profile(user_id, update_data):
    # user_id llega tal como está guardado en Mongo (ObjectId o str); no se convierte
    if "_id" in update_data:
        del update_data["_id"]

    if update_data.get("password"):
        update_data["password"] = hash_password(update_data["password"])
    else:
        update_data.pop("password", None)

    if "vivienda" in update_data and update_data["vivienda"]:
        vivienda_data = update_data.pop("vivienda")
        for k, v in vivienda_data.items():
            if v is not None:
                update_data[f"vivienda.{k}"] = v

    await users_collection.update_one({"_id": user_id}, {"$set": update_data})

    updated_user = await users_collection.find_one({"_id": user_id})
    if updated_user:
        await sync_to_atlas("users", updated_user)
    return True