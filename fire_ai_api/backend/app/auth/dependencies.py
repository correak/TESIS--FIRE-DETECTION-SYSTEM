from fastapi import HTTPException, Depends, status
from fastapi.security import OAuth2PasswordBearer
from app.auth.security import decode_access_token
from app.database.mongo import users_collection
from bson import ObjectId

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="auth/login")

async def get_current_user(token: str = Depends(oauth2_scheme)): 
    payload = decode_access_token(token)
    if not payload:
        raise HTTPException(status_code=401, detail="Sesión inválida")
    
    email = payload.get("sub")
    
    # BUSCAMOS CON AWAIT
    user = await users_collection.find_one({"email": email}) 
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