from fastapi import APIRouter, Depends, HTTPException
from app.soporte.soporte_service import crear_ticket, get_tickets, actualizar_estado
from app.auth.dependencies import get_current_user

router = APIRouter(prefix="/soporte", tags=["Soporte"])

@router.post("/ticket")
async def nuevo_ticket(data: dict, current_user: dict = Depends(get_current_user)):
    if current_user["role"] not in ("user", "adminlocal", "analista"):
        raise HTTPException(status_code=403, detail="Sin acceso")
    return await crear_ticket(data, current_user)

@router.get("/tickets")
async def listar_tickets(current_user: dict = Depends(get_current_user)):
    if current_user["role"] != "superadmin":
        raise HTTPException(status_code=403, detail="Sin acceso")
    return await get_tickets()

@router.patch("/tickets/{ticket_id}")
async def cambiar_estado(ticket_id: str, data: dict, current_user: dict = Depends(get_current_user)):
    if current_user["role"] != "superadmin":
        raise HTTPException(status_code=403, detail="Sin acceso")
    return await actualizar_estado(ticket_id, data.get("estado", "resuelto"))

@router.get("/tickets")
async def listar_tickets(current_user: dict = Depends(get_current_user)):
    if current_user["role"] not in ("superadmin", "adminlocal"):
        raise HTTPException(status_code=403, detail="Sin acceso")

    filtro = {}
    if current_user["role"] == "adminlocal":
        loc_id = current_user.get("vivienda", {}).get("location_id")
        if not loc_id:
            return []
        filtro = {"location_id": {"$regex": f"^{loc_id}"}}

    return await get_tickets(filtro)