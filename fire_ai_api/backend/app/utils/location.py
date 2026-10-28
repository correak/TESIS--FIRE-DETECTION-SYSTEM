import re

def regex_complejo(prefijo: str) -> dict:
    """Coincide con 'prefijo' exacto o 'prefijo-lo-que-sea', sin confundir A-1 con A-10."""
    return {"$regex": f"^{re.escape(prefijo)}(-|$)"}

def puede_ver_location(user: dict, location_id: str) -> bool:
    role = user.get("role")
    if role == "superadmin":
        return True
    mi_loc = (user.get("vivienda") or {}).get("location_id")
    if not mi_loc:
        return False
    if role == "adminlocal":
        return location_id == mi_loc or location_id.startswith(mi_loc + "-")
    return location_id == mi_loc