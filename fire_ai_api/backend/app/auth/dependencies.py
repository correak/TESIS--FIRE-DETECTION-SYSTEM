from fastapi import HTTPException, Depends, status, Query as FastAPIQuery
from fastapi.security import OAuth2PasswordBearer
from app.auth.security import decode_access_token
from app.database.mongo import users_collection
from bson import ObjectId

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="auth/login")

async def get_current_user(token: str = Depends(oauth2_scheme)): 
    payload = decode_access_token(token)
    if not payload:
        raise HTTPException(status_code=401, detail="Sesión inválida")
    
    sub = payload.get("sub")
    user = None
    try:
        user = await users_collection.find_one({"_id": ObjectId(sub)})
    except:
        pass

    if not user:
        user = await users_collection.find_one({"email": sub})
    
    if not user:
        print("AUTH 404 -> sub del token:", sub)
        raise HTTPException(status_code=404, detail="Usuario no encontrado")

    user["_id"] = str(user["_id"])
    return user

async def get_current_user_query(token: str = FastAPIQuery(...)):
    payload = decode_access_token(token)
    if not payload:
        raise HTTPException(status_code=401, detail="Sesión inválida")
    
    sub = payload.get("sub")
    user = None
    try:
        user = await users_collection.find_one({"_id": ObjectId(sub)})
    except:
        pass

    if not user:
        user = await users_collection.find_one({"email": sub})
    
    if not user:
        raise HTTPException(status_code=404, detail="Usuario no encontrado")

    user["_id"] = str(user["_id"])
    return user

def require_role(allowed_roles: list):
    def checker(current_user: dict = Depends(get_current_user)):
        if current_user["role"] not in allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN, 
                detail="No tienes permisos suficientes para esta acción"
            )
        return current_user
    return checker