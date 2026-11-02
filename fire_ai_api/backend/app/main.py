import os
import asyncio
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.auth.routes import router as auth_router
from app.monitoreo.routes import router as monitoreo_router
from app.monitoreo.camera_watcher import vigilar_camaras
from app.sensor.sensor_routes import router as sensor_router
from app.device_iot.device_iot_routes import router as device_iot_routes
from app.soporte.soporte_routes import router as soporte_router
from app.alert.routes import router as alertas_router
from app.camara_proxy import router as camara_proxy_router
from app.sensor.simulador import router as simulador_router
from app.database.mongo import db, MONGO_URI

@asynccontextmanager
async def lifespan(app: FastAPI):
    try:
        print("cameras:", await db.cameras.count_documents({}),
              "| users:", await db.users.count_documents({}))
    except Exception as e:
        print("No se pudo consultar Mongo:", e)
    tarea = asyncio.create_task(vigilar_camaras())
    yield
    tarea.cancel()

app = FastAPI(lifespan=lifespan)


app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "https://firesy-detection-system.vercel.app",
        "http://localhost:5173",
    ],
    allow_origin_regex=r"https://firesy-detection-system(?:-[a-z0-9-]+)?\.vercel\.app",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


app.include_router(auth_router, prefix="/auth")
app.include_router(monitoreo_router)
app.include_router(sensor_router)
app.include_router(device_iot_routes)
app.include_router(soporte_router)
app.include_router(alertas_router)
app.include_router(camara_proxy_router)
app.include_router(simulador_router)