"""
simulador.py — SOLO PARA TESTING
Simulador de sensores controlable desde el frontend.

Uso en main.py:
    import os
    if os.getenv("ENABLE_SIMULATOR") == "1":
        from app.sensor.simulador import router as simulador_router
        app.include_router(simulador_router)

Endpoints (todos requieren el JWT normal de la sesión):
    GET  /simulador/escenarios
    GET  /simulador/estado?location_id=...
    POST /simulador/iniciar   {"location_id": null, "escenario": "vela", "intervalo": 5}
    POST /simulador/detener?location_id=...

Si location_id no se envía, se usa la vivienda del usuario logueado.
Las lecturas se guardan llamando directo a guardar_datos_sensor
(el mismo servicio que usa POST /sensores/datos), sin pasar por HTTP ni API key.
"""
import asyncio
import random
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from app.auth.dependencies import get_current_user
from app.sensor.sensor_service import guardar_datos_sensor
from app.utils.location import puede_ver_location

router = APIRouter(prefix="/simulador", tags=["Simulador (solo testing)"])

ESCENARIOS = ["normal", "vela", "humo", "incendio", "ciclo"]

# Un simulador independiente por location_id
sims: dict[str, dict] = {}
tasks: dict[str, asyncio.Task] = {}


class IniciarReq(BaseModel):
    location_id: str | None = None   # vacío = vivienda del usuario
    escenario: str = "normal"
    intervalo: float = 5.0


def _resolver_location(user: dict, location_id: str | None) -> str:
    loc = location_id or (user.get("vivienda") or {}).get("location_id")
    if not loc:
        raise HTTPException(400, "Indica un location_id o asigna una vivienda al usuario")
    if not puede_ver_location(user, loc):
        raise HTTPException(403, "Sin acceso")
    return loc


def _r(x, d=1):
    return round(x, d)


def generar_lectura(escenario: str, it: int) -> dict:
    u = random.uniform

    if escenario == "vela":
        d = dict(
            humo=50 + it * 3 + u(-5, 5),
            gas=80 + it * 2 + u(-5, 5),
            temperatura=25 + it * 0.3 + u(-1, 1),
            aire=500 + it * 5 + u(-10, 10),
            humedad=55 - it * 0.5 + u(-2, 2),
            co=10 + it + u(-2, 2),
            nivel_esp32="ALERTA",
        )
    elif escenario == "humo":
        d = dict(
            humo=300 + u(-30, 30),
            gas=50 + u(-10, 10),
            temperatura=24 + u(-1, 1),
            aire=800 + u(-50, 50),
            humedad=70 + u(-5, 5),
            co=30 + u(-5, 5),
            nivel_esp32="ALERTA",
        )
    elif escenario == "incendio":
        d = dict(
            humo=600 + it * 10 + u(-20, 20),
            gas=500 + it * 8 + u(-20, 20),
            temperatura=60 + it * 2 + u(-2, 2),
            aire=1500 + it * 20 + u(-50, 50),
            humedad=80 + it * 0.5 + u(-3, 3),
            co=100 + it * 5 + u(-10, 10),
            nivel_esp32="PELIGRO",
        )
    elif escenario == "ciclo":
        if (it // 10) % 2 == 0:
            d = dict(
                humo=600 + u(-20, 20),
                gas=500 + u(-20, 20),
                temperatura=80 + u(-2, 2),
                aire=1500 + u(-50, 50),
                humedad=80 + u(-3, 3),
                co=100 + u(-10, 10),
                nivel_esp32="PELIGRO",
            )
        else:
            return generar_lectura("normal", it)
    else:  # normal
        d = dict(
            humo=u(0, 5),
            gas=u(0, 10),
            temperatura=u(20, 25),
            aire=u(300, 400),
            humedad=u(40, 60),
            co=u(0, 5),
            nivel_esp32="NORMAL",
        )

    # Limpieza de valores: sin negativos y humedad máx. 100
    for k, v in d.items():
        if isinstance(v, float):
            d[k] = _r(max(v, 0.0))
    d["humedad"] = min(d["humedad"], 100.0)
    return d


async def _loop(loc: str):
    st = sims[loc]
    while st["corriendo"]:
        st["iteracion"] += 1
        lectura = generar_lectura(st["escenario"], st["iteracion"])
        payload = {"location_id": loc, **lectura}
        try:
            st["ultimo_nivel"] = await guardar_datos_sensor(payload)
            st["ultimo_error"] = None
        except Exception as e:
            st["ultimo_error"] = str(e)
        st["ultima_lectura"] = payload
        st["ultimo_envio"] = datetime.now().isoformat(timespec="seconds")
        await asyncio.sleep(st["intervalo"])
    st["corriendo"] = False


@router.get("/escenarios")
async def listar_escenarios(current_user: dict = Depends(get_current_user)):
    return {"escenarios": ESCENARIOS}


@router.get("/estado")
async def obtener_estado(location_id: str | None = None,
                         current_user: dict = Depends(get_current_user)):
    loc = _resolver_location(current_user, location_id)
    return sims.get(loc) or {
        "corriendo": False, "escenario": None, "location_id": loc, "iteracion": 0,
        "ultima_lectura": None, "ultimo_nivel": None, "ultimo_error": None,
    }


@router.post("/iniciar")
async def iniciar(req: IniciarReq, current_user: dict = Depends(get_current_user)):
    if req.escenario not in ESCENARIOS:
        raise HTTPException(400, f"Escenario inválido. Usa: {ESCENARIOS}")
    loc = _resolver_location(current_user, req.location_id)

    st = sims.setdefault(loc, {
        "corriendo": False, "escenario": None, "location_id": loc, "intervalo": 5.0,
        "iteracion": 0, "ultima_lectura": None, "ultimo_nivel": None,
        "ultimo_error": None, "ultimo_envio": None,
    })
    # Cambiar de escenario "en caliente" reinicia la progresión
    st.update(escenario=req.escenario, intervalo=max(1.0, req.intervalo),
              iteracion=0, ultimo_error=None)

    t = tasks.get(loc)
    if st["corriendo"] and t and not t.done():
        return {"ok": True, "mensaje": f"Escenario cambiado a {req.escenario}", **st}

    st["corriendo"] = True
    tasks[loc] = asyncio.create_task(_loop(loc))
    return {"ok": True, "mensaje": f"Simulador iniciado ({req.escenario})", **st}


@router.post("/detener")
async def detener(location_id: str | None = None,
                  current_user: dict = Depends(get_current_user)):
    loc = _resolver_location(current_user, location_id)
    if loc in sims:
        sims[loc]["corriendo"] = False
    t = tasks.pop(loc, None)
    if t and not t.done():
        t.cancel()
    return {"ok": True, "mensaje": "Simulador detenido"}