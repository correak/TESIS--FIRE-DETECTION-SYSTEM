from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.auth.routes import router as auth_router
from app.monitoreo.routes import router as monitoreo_router
from app.sensor.sensor_routes import router as sensor_router
from app.device_iot.device_iot_routes import router as device_iot_routes
from app.soporte.soporte_routes import router as soporte_router
from app.alert.routes import router as alertas_router

app = FastAPI()

# configuracion de CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "https://tesis-fire-detection-system-ashen.vercel.app",
        "https://firesy-detection-system.vercel.app",
    ],
    allow_origin_regex=r"https://(tesis-fire-detection-system|firesy-detection-system).*\.vercel\.app",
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
