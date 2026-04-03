import re
from bson import ObjectId
from app.database.mongo import users_collection
from app.auth.security import verify_password, create_access_token, hash_password
from app.auth.schemas import RoleEnum, LocationTypeEnum, UserRegister

# validaciones de la vivienda según tipo de rol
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
    token_data = {"sub": user["email"], "role": user["role"]}
    jwt_token = create_access_token(data=token_data)

    return {
        "access_token": jwt_token,
        "token_type": "bearer",
        "_id": str(user["_id"]),
        "role": user["role"],
        "nombre": user["nombre"],
        "apellido": user["apellido"],
        "email": user["email"],
        "telefono": user.get("telefono"),
        "dni": user.get("dni"),
        "vivienda": user.get("vivienda")
    }

# registro
async def create_user(data: UserRegister):
    user_dict = data.model_dump()
    user_dict["password"] = hash_password(data.password)
    user_dict["role"] = data.role.value

    if user_dict.get("vivienda") and data.vivienda.tipo:
        user_dict["vivienda"]["tipo"] = data.vivienda.tipo.value

    result = await users_collection.insert_one(user_dict)
    user_dict["_id"] = str(result.inserted_id)
    return user_dict

# actualización
async def update_user_profile(user_id, update_data):
    if "_id" in update_data: del update_data["_id"]
    
    if "vivienda" in update_data and update_data["vivienda"]:
        vivienda_data = update_data.pop("vivienda")
        for k, v in vivienda_data.items():
            if v is not None:
                update_data[f"vivienda.{k}"] = v

    await users_collection.update_one(
        {"_id": ObjectId(user_id)}, 
        {"$set": update_data}
    )
    return True