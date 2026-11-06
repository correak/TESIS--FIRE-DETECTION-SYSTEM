from app.monitoreo.helper import con_proxy, url_frame_interna
import requests
from typing import Optional
from pydantic import BaseModel
from concurrent.futures import ThreadPoolExecutor
import asyncio
from fastapi.responses import Response
from app.monitoreo.video_recorder import recorder
from bson import ObjectId
import random
import base64
import cv2
import numpy as np
from datetime import datetime, timezone, timedelta
from app.database.mongo import db
from app.auth.schemas import Sensores
from app.alert.alerts_service import disparar_alerta_hibrida
from app.monitoreo.fusion import wbf_fusion
from app.monitoreo.risk import calcular_risk_score
from app.auth.dependencies import get_current_user, get_current_user_query
from app.auth.schemas import CameraCreate, CameraUpdate
from fastapi import APIRouter, UploadFile, File, WebSocket, WebSocketDisconnect, Query, HTTPException, Depends, Request
from app.monitoreo.helper import con_proxy, url_frame_interna, referencia_conexion, esta_online
from app.monitoreo.camera_service import create_camera, get_cameras_by_location, update_camera, delete_camera, get_cameras_by_user, get_historial
from app.monitoreo.inference import rgb_detector, thermal_detector
import os
import re

# IMPORTANTE: esto debe ir ANTES de importar cv2 (directa o indirectamente).
# Hace que ffmpeg respete un timeout de 3 s desde la apertura del stream
# (por defecto espera 30 s y deja hilos bloqueados cuando una cámara se cae).
os.environ["OPENCV_FFMPEG_CAPTURE_OPTIONS"] = "rtsp_transport;tcp|timeout;3000000|stimeout;3000000"


TZ_LIMA = timezone(timedelta(hours=-5))

router = APIRouter(prefix="/monitoreo", tags=["MonitoreoAI"])
_silencio_contador: dict = {}

# Pool propio para leer streams de cámaras: si una cámara se cae, solo bloquea
# hilos de este pool y no el resto del sistema (inferencia, otros endpoints).
_pool_camaras = ThreadPoolExecutor(max_workers=8)
# Cámaras con una lectura en curso: evita acumular hilos por la misma cámara caída.
_camaras_ocupadas: set = set()

# Valores por defecto del modelo físico cuando no hay lectura reciente
MODELO_FISICO_VACIO = {
    "Q_kW": 0, "H_llama_m": 0, "delta_T_C": 0,
    "pct_flashover": 0, "t_flashover_min": 0, "Q_flashover_kW": 0,
}


def _hora_lima(ts) -> str:
    """Convierte un timestamp de Mongo (UTC) a hora de Lima, formato HH:MM:SS."""
    if not ts:
        return "—"
    if ts.tzinfo is None:
        ts = ts.replace(tzinfo=timezone.utc)
    return ts.astimezone(TZ_LIMA).strftime("%H:%M:%S")

def _ref(c, ts):
    """Cámara IP: manda el ping del servidor (camera_watcher). Cámara local: la última detección."""
    if c.get("url_stream"):
        ping = c.get("ultimo_ping")
        if ping and ping.tzinfo is None:
            ping = ping.replace(tzinfo=timezone.utc)
        return ping
    return ts

def _contar_clase(dets, clase: int) -> int:
    """Cuenta detecciones de una clase (0 = fuego, 1 = humo) si vienen como lista de dicts."""
    if not isinstance(dets, list):
        return 0
    return sum(1 for x in dets if isinstance(x, dict) and x.get("class_id") == clase)


@router.post("/cameras")
async def registrar_camara(data: CameraCreate, current_user: dict = Depends(get_current_user)):
    if current_user["role"] != "user":
        raise HTTPException(
            status_code=403, detail="Solo los usuarios residentes pueden registrar cámaras")
    camera = await create_camera(data, current_user["_id"])
    return {"msg": "Cámara registrada", "camera": camera}


@router.get("/cameras/user/me")
async def listar_camaras_usuario(request: Request, current_user: dict = Depends(get_current_user)):
    cameras = await get_cameras_by_user(current_user["_id"])
    return [con_proxy(c, request) for c in cameras]


@router.get("/cameras/{location_id}")
async def listar_camaras(location_id: str):
    cameras = await get_cameras_by_location(location_id)
    return cameras


@router.put("/cameras/{camera_id}")
async def actualizar_camara(
    camera_id: str,
    data: CameraUpdate,
    current_user: dict = Depends(get_current_user),
):
    if current_user["role"] != "user":
        raise HTTPException(
            status_code=403, detail="Sin permiso para editar cámaras")

    # solo los campos que el front realmente envió
    cambios = data.model_dump(exclude_unset=True)
    if not cambios:
        raise HTTPException(status_code=400, detail="Sin cambios que guardar")

    camera = await update_camera(camera_id, cambios, user_id=str(current_user["_id"]))
    if not camera:
        raise HTTPException(
            status_code=404, detail="Cámara no encontrada o no te pertenece")
    return {"msg": "Cámara actualizada", "camera": camera}


@router.delete("/cameras/{camera_id}")
async def eliminar_camara(
    camera_id: str,
    current_user: dict = Depends(get_current_user),
):
    if current_user["role"] != "user":
        raise HTTPException(status_code=403, detail="Sin permiso para eliminar cámaras")

    # Guardar nombre y ubicación en el historial antes de borrar
    try:
        cam = await db.cameras.find_one(
            {"_id": ObjectId(camera_id), "user_id": str(current_user["_id"])}
        )
    except Exception:
        cam = None
    if cam:
        await db.detecciones_camara.update_many(
            {"camera_id": camera_id},
            {"$set": {
                "nombre_camara": cam.get("nombre"),
                "ubicacion_camara": cam.get("ubicacion"),
            }},
        )

    ok = await delete_camera(camera_id, user_id=str(current_user["_id"]))
    if not ok:
        raise HTTPException(status_code=404, detail="Cámara no encontrada o no te pertenece")
    return {"msg": "Cámara eliminada"}

@router.post("/detect/stream")
async def detect_stream(
    stream_url:   str = Query(default=""),   # ya no se usa para leer; el front puede seguir mandándolo
    location_id:  str = Query(default="test"),
    tipo_camara:  str = Query(default="rgb"),
    camera_id:    str = Query(default=""),
    frame_number: int | None = Query(default=None),
    current_user: dict = Depends(get_current_user)
):
    loop = asyncio.get_event_loop()

    # La cámara se busca por id y debe pertenecer al usuario
    cam_doc = None
    if camera_id:
        try:
            cam_doc = await db.cameras.find_one(
                {"_id": ObjectId(camera_id), "user_id": str(current_user["_id"])}
            )
        except Exception:
            pass
    if not cam_doc:
        raise HTTPException(status_code=404, detail="Cámara no encontrada")

    url_frame = url_frame_interna(cam_doc)
    if not url_frame:
        raise HTTPException(status_code=400, detail="La cámara no tiene IP")

    clave = camera_id
    if clave in _camaras_ocupadas:
        raise HTTPException(status_code=429, detail="La cámara aún responde la petición anterior")
    _camaras_ocupadas.add(clave)

    def leer_frame():
        try:
            r = requests.get(url_frame, timeout=4,
                             headers={"ngrok-skip-browser-warning": "true"})
            r.raise_for_status()
            frame = cv2.imdecode(np.frombuffer(r.content, np.uint8), cv2.IMREAD_COLOR)
            return frame is not None, frame
        except requests.RequestException:
            return False, None
        finally:
            _camaras_ocupadas.discard(clave)

    try:
        ret, frame = await asyncio.wait_for(
            loop.run_in_executor(_pool_camaras, leer_frame),
            timeout=5.0
        )
    except asyncio.TimeoutError:
        raise HTTPException(status_code=504, detail="Cámara no responde (timeout)")

    if not ret:
        raise HTTPException(status_code=400, detail="No se pudo leer el stream")

    _, buffer = cv2.imencode(".jpg", frame)
    frame_b64 = base64.b64encode(buffer).decode("utf-8")

    if tipo_camara == "thermal":
        det_rgb = []
        gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
        thermal_frame = cv2.applyColorMap(gray, cv2.COLORMAP_INFERNO)
        det_thermal = await loop.run_in_executor(None, thermal_detector.predict, thermal_frame)
    else:
        det_rgb = await loop.run_in_executor(None, rgb_detector.predict, frame)
        det_thermal = []

    fused = wbf_fusion(
        [d["box"] for d in det_rgb],     [d["confidence"] for d in det_rgb],
        [d["box"] for d in det_thermal], [d["confidence"] for d in det_thermal],
        classes_rgb=[d["class_id"] for d in det_rgb],
        classes_thermal=[d["class_id"] for d in det_thermal],
    )

    doc = await db.sensores.find_one({"location_id": location_id}, sort=[("timestamp", -1)])
    sensores_test = Sensores(
        humo=doc.get("humo", 0) if doc else 0,
        gas=doc.get("gas", 0) if doc else 0,
        temperatura=doc.get("temperatura", 25) if doc else 25,
    )

    risk = calcular_risk_score(
        fused,
        sensores_test,
        location_id=location_id,
        frame_w=frame.shape[1],
        frame_h=frame.shape[0],
        tipo_camara=tipo_camara,
    )
    nivel = risk["nivel"]
    now = datetime.now(timezone.utc)

    # grabación desde stream ip
    hay_alerta = nivel in ("HIGH", "CRITICAL")

    if hay_alerta:
        _silencio_contador[location_id] = 0
        if not recorder.is_recording(location_id):
            # stream_url ya no es confiable (puede venir vacío o ser una IP privada):
            # se pasa la URL interna del proxy. Ver nota sobre video_recorder.py abajo.
            recorder.start(location_id, frame.shape, stream_url=url_frame)

        recorder.write(location_id, frame, fused)
        print(f"[RECORDER] Escribiendo frame: {location_id}")
    elif recorder.is_recording(location_id):
        _silencio_contador[location_id] = _silencio_contador.get(location_id, 0) + 1
        print(f"[RECORDER] Silencio {_silencio_contador[location_id]}/10")
        recorder.write(location_id, frame, [])

    metricas_rgb = {
        "total_detecciones": len(det_rgb),
        "confianza_max":     round(max((d["confidence"] for d in det_rgb), default=0), 3),
        "confianza_prom":    round(sum(d["confidence"] for d in det_rgb) / len(det_rgb), 3) if det_rgb else 0,
        "boxes":             [d["box"] for d in det_rgb],
        "fuego":             len([d for d in det_rgb if d["class_id"] == 0]),
        "humo":              len([d for d in det_rgb if d["class_id"] == 1]),
    }

    metricas_thermal = {
        "total_detecciones": len(det_thermal),
        "confianza_max":     round(max((d["confidence"] for d in det_thermal), default=0), 3),
        "confianza_prom":    round(sum(d["confidence"] for d in det_thermal) / len(det_thermal), 3) if det_thermal else 0,
        "boxes":             [d["box"] for d in det_thermal],
        "fuego":             len([d for d in det_thermal if d["class_id"] == 0]),
        "humo":              len([d for d in det_thermal if d["class_id"] == 1]),
    }

    metricas_fusion = {
        "total_detecciones": len(fused),
        "confianza_max":     round(max((d["confidence"] for d in fused), default=0), 3),
        "confianza_prom":    round(sum(d["confidence"] for d in fused) / len(fused), 3) if fused else 0,
    }

    conf_max = metricas_rgb["confianza_max"] if tipo_camara == "rgb" else metricas_thermal["confianza_max"]

    frame_para_guardar = frame_b64 if conf_max >= 0.4 else (
        frame_b64 if random.random() < 0.1 else None)

    # Ya tenemos la cámara de arriba: se reutiliza en vez de consultarla otra vez
    cam_info = cam_doc

    await db.detecciones_camara.insert_one({
        "user_id":           current_user["_id"],
        "location_id":       location_id,
        "camera_id":         camera_id,
        "nombre_camara":     cam_info.get("nombre"),
        "ubicacion_camara":  cam_info.get("ubicacion"),
        "tipo_camara":       tipo_camara,
        "total_detecciones": metricas_rgb["total_detecciones"] if tipo_camara == "rgb" else metricas_thermal["total_detecciones"],
        "confianza_max":     metricas_rgb["confianza_max"] if tipo_camara == "rgb" else metricas_thermal["confianza_max"],
        "confianza_prom":    metricas_rgb["confianza_prom"] if tipo_camara == "rgb" else metricas_thermal["confianza_prom"],
        "boxes":             metricas_rgb["boxes"] if tipo_camara == "rgb" else metricas_thermal["boxes"],
        "fuego":             metricas_rgb["fuego"] if tipo_camara == "rgb" else metricas_thermal["fuego"],
        "humo":              metricas_rgb["humo"] if tipo_camara == "rgb" else metricas_thermal["humo"],
        "raw_detections":    risk.get("raw_detections", fused),
        "timestamp":         now,
        "frame_b64":         frame_para_guardar,
    })

    await db.detecciones_fusion.insert_one({
        "user_id":            current_user["_id"],
        "location_id":        location_id,
        "score":              risk["score"],
        "score_base":         risk.get("score_base", 0),
        "nivel":              risk["nivel"],
        "fase":               risk.get("fase", "INDETERMINADO"),
        "area_relativa":      risk.get("modelo_fisico", {}).get("area_relativa", 0),
        "evacuacion":         risk.get("evacuacion", {}),
        "modelo_fisico":      risk.get("modelo_fisico", {}),
        "factor_fisico":      risk.get("factores", {}).get("fisico", 1.0),
        "factor_tendencia":   risk.get("factores", {}).get("tendencia", 1.0),
        "factor_area":        risk.get("factores", {}).get("area", 1.0),
        "factor_velocidad":   risk.get("factores", {}).get("velocidad", 1.0),
        "factor_correlacion": risk.get("factores", {}).get("correlacion", 0.5),
        "detecciones":        risk["detecciones"],
        "sensores":           sensores_test.model_dump(),
        "timestamp":          now,
    })

    await db.detecciones_riesgo.insert_one({
        "user_id":     current_user["_id"],
        "location_id": location_id,
        "score":       risk["score"],
        "nivel":       risk["nivel"],
        "detecciones": risk["detecciones"],
        "sensores":    sensores_test.model_dump(),
        "timestamp":   now,
    })

    # guardar video cuando termina el silencio
    if not hay_alerta and _silencio_contador.get(location_id, 0) >= 10 and recorder.is_recording(location_id):
        _silencio_contador[location_id] = 0
        print(f"[RECORDER] Guardando video: {location_id}")
        await recorder.stop_and_save(
            location_id,
            user_id=current_user["_id"],
            nivel=nivel,
            score=risk["score"],
            camera_id=camera_id,
        )

    # notificación al residente
    if nivel in ("MEDIUM", "HIGH", "CRITICAL"):
        user_doc = await db.users.find_one({"_id": current_user["_id"]})
        telefono = user_doc.get("telefono", "") if user_doc else ""
        residente = user_doc.get("nombre", "") if user_doc else ""

        fuego_count = metricas_rgb["fuego"] if tipo_camara == "rgb" else metricas_thermal["fuego"]
        humo_count = metricas_rgb["humo"] if tipo_camara == "rgb" else metricas_thermal["humo"]
        sensor_principal = "fuego" if fuego_count > 0 else "humo"
        valor_principal = round(risk["score"], 1)

        print(f"[ALERTA] nivel={nivel}, score={risk['score']}, residente={residente}, location={location_id}")

        await disparar_alerta_hibrida(
            phone=telefono,
            sensor=sensor_principal,
            valor=valor_principal,
            user_id=str(current_user["_id"]),
            location_id=location_id,
            nivel=nivel,
            score=risk["score"],
            sensores=sensores_test.model_dump(),
            fuego=fuego_count,
            humo=humo_count,
            residente=residente,
            frame_b64=frame_b64,
        )

    return {
        "detecciones":  fused,
        "risk":         risk,
        "frame_width":  frame.shape[1],
        "frame_height": frame.shape[0],
    }

@router.get("/deteccion/ultima/{location_id}")
async def ultima_deteccion(location_id: str):
    doc = await db.detecciones.find_one(
        {"location_id": location_id}, sort=[("timestamp", -1)]
    )
    if not doc:
        return {"msg": "Sin detecciones aún"}
    doc["_id"] = str(doc["_id"])
    return doc


@router.get("/evidencia/video/stream/by-id/{video_id}")
async def stream_video_by_id(
    video_id: str,
    current_user: dict = Depends(get_current_user_query)
):
    if current_user["role"] not in ("superadmin", "adminlocal"):
        raise HTTPException(status_code=403, detail="Sin acceso")
    try:
        doc = await db.evidencias_video.find_one({"_id": ObjectId(video_id)})
    except Exception:
        raise HTTPException(status_code=400, detail="ID inválido")
    if not doc or not doc.get("video_b64"):
        raise HTTPException(status_code=404, detail="Sin video")

    video_bytes = base64.b64decode(doc["video_b64"])
    return Response(
        content=video_bytes,
        media_type="video/mp4",
        headers={"Content-Disposition": "inline",
                 "Content-Length": str(len(video_bytes))},
    )


@router.get("/evidencia/video/stream/{location_id}")
async def stream_video_evidencia(
    location_id: str,
    current_user: dict = Depends(get_current_user_query)
):
    if current_user["role"] not in ("superadmin", "adminlocal"):
        raise HTTPException(status_code=403, detail="Sin acceso")

    doc = await db.evidencias_video.find_one(
        {"location_id": location_id}, sort=[("ended_at", -1)]
    )
    if not doc or not doc.get("video_b64"):
        raise HTTPException(status_code=404, detail="Sin video")

    video_bytes = base64.b64decode(doc["video_b64"])
    return Response(
        content=video_bytes,
        media_type="video/mp4",
        headers={"Content-Disposition": "inline",
                 "Content-Length": str(len(video_bytes))},
    )


@router.get("/evidencia/video/{location_id}")
async def descargar_video_evidencia(
    location_id: str,
    current_user: dict = Depends(get_current_user)
):
    if current_user["role"] not in ("superadmin", "adminlocal"):
        raise HTTPException(status_code=403, detail="Sin acceso")

    doc = await db.evidencias_video.find_one(
        {"location_id": location_id}, sort=[("ended_at", -1)]
    )
    if not doc or not doc.get("video_b64"):
        raise HTTPException(status_code=404, detail="Sin evidencia de video")

    video_bytes = base64.b64decode(doc["video_b64"])
    filename = f"evidencia_{location_id}_{doc['started_at'].strftime('%Y%m%d_%H%M%S') if doc.get('started_at') else 'video'}.mp4"
    return Response(
        content=video_bytes,
        media_type="video/mp4",
        headers={"Content-Disposition": f"attachment; filename={filename}"},
    )


@router.get("/monitor/live")
async def monitor_live(request: Request, current_user: dict = Depends(get_current_user)):
    if current_user["role"] not in ("superadmin", "adminlocal"):
        raise HTTPException(status_code=403, detail="Sin acceso")
    try:
        role = current_user["role"]
        prefijo = None
        if role == "adminlocal":
            vivienda_admin = current_user.get("vivienda") or {}
            prefijo = vivienda_admin.get("location_id")
            if not prefijo:
                return []

        # Sin tope de 200: to_list(None) trae todos los residentes
        users = await db.users.find({"role": "user"}).to_list(None)

        ahora = datetime.now(timezone.utc)
        hace_30s = ahora - timedelta(seconds=30)
        VENTANA_SENSOR_SEGUNDOS = 45

        async def procesar_usuario(user):
            # `vivienda` puede venir ausente o como None → siempre un dict
            vivienda = user.get("vivienda") or {}
            loc_id = vivienda.get("location_id")

            if not loc_id:
                return None  # se cuenta y se loguea más abajo
            if prefijo and not loc_id.startswith(prefijo):
                return None

            riesgo, ultima_det, camaras_docs, ev, fusion, sensores_doc = await asyncio.gather(
                db.detecciones_riesgo.find_one(
                    {"location_id": loc_id, "timestamp": {"$gte": hace_30s}}, sort=[("timestamp", -1)]),
                db.detecciones_camara.find_one(
                    {"location_id": loc_id, "timestamp": {"$gte": hace_30s}}, sort=[("timestamp", -1)]),
                db.cameras.find({"user_id": str(user["_id"])}).to_list(20),
                db.evidencias_video.find_one(
                    {"location_id": loc_id}, sort=[("ended_at", -1)]),
                db.detecciones_fusion.find_one(
                    {"location_id": loc_id, "timestamp": {"$gte": hace_30s}}, sort=[("timestamp", -1)]),
                db.sensores.find_one(
                    {"location_id": loc_id}, sort=[("timestamp", -1)]),
            )

            # Última detección de CADA cámara, sin límite de tiempo
            async def ultima_ts_camara(c):
                d = await db.detecciones_camara.find_one(
                    {"camera_id": str(c["_id"])},
                    sort=[("timestamp", -1)],
                    projection={"timestamp": 1},
                )
                ts = d.get("timestamp") if d else None
                if ts and ts.tzinfo is None:
                    ts = ts.replace(tzinfo=timezone.utc)
                return ts

            ultimas = await asyncio.gather(*[ultima_ts_camara(c) for c in camaras_docs])

            # Referencia de conexión por cámara: ping del servidor (IP) o última detección (local)
            refs = [_ref(c, ts) for c, ts in zip(camaras_docs, ultimas)]

            nivel = riesgo.get("nivel", "LOW") if riesgo else "LOW"
            score = riesgo.get("score", 0) if riesgo else 0

            frame_b64 = None
            ultimo_video = None
            if nivel in ("HIGH", "CRITICAL"):
                if ev:
                    ultimo_video = str(ev["_id"])
                if ultima_det:
                    frame_b64 = ultima_det.get("frame_b64")

            # Última conexión de la vivienda = la más reciente entre sus cámaras
            validas = [t for t in refs if t]
            ultima_conexion_camara = (
                max(validas).astimezone(TZ_LIMA).strftime("%d/%m/%Y %H:%M:%S")
                if validas else None
            )

            esp32_activo = False
            ultima_conexion_esp32 = None
            segundos_desde_ultimo_envio = None
            if sensores_doc and sensores_doc.get("timestamp"):
                ts_sensor = sensores_doc["timestamp"]
                if ts_sensor.tzinfo is None:
                    ts_sensor = ts_sensor.replace(tzinfo=timezone.utc)
                segundos_desde_ultimo_envio = (
                    ahora - ts_sensor).total_seconds()
                esp32_activo = segundos_desde_ultimo_envio < VENTANA_SENSOR_SEGUNDOS
                ultima_conexion_esp32 = ts_sensor.astimezone(
                    TZ_LIMA).strftime("%d/%m/%Y %H:%M:%S")

            return {
                "user_id":         str(user["_id"]),
                "residente":       f"{user.get('nombre', '')} {user.get('apellido', '')}".strip(),
                "location_id":     loc_id,
                "tipo":            vivienda.get("tipo", "casa"),
                "nombre_lugar":    vivienda.get("nombre_lugar", loc_id),
                "nivel":           nivel,
                "score":           score,
                "frame_b64":       frame_b64,
                "ultimo_video_id": ultimo_video,
                "boxes":           ultima_det.get("boxes", []) if ultima_det else [],
                "raw_detections":  ultima_det.get("raw_detections", []) if ultima_det else [],
                "fuego":           ultima_det.get("fuego", 0) if ultima_det else 0,
                "humo":            ultima_det.get("humo", 0) if ultima_det else 0,
                "confianza":       round((ultima_det.get("confianza_max", 0) or 0) * 100) if ultima_det else 0,
                "ultima_conexion": ultima_conexion_camara,
                "esp32_activo":                esp32_activo,
                "ultima_conexion_esp32":       ultima_conexion_esp32,
                "segundos_desde_ultimo_envio": segundos_desde_ultimo_envio,
                    
                "camaras": [con_proxy({
                    "id":              str(c["_id"]),
                    "nombre":          c.get("nombre", "—"),
                    "tipo":            c.get("tipo", "rgb").upper(),
                    "ubicacion":       c.get("ubicacion", "—"),
                    "activa":          ref is not None and (ahora - ref).total_seconds() < 30,
                    "ultima_conexion": ref.astimezone(TZ_LIMA).strftime("%d/%m/%Y %H:%M:%S") if ref else None,
                    "url_stream":      c.get("url_stream"),
                }, request) for c, ref in zip(camaras_docs, refs)],

                "lat":       vivienda.get("lat"),
                "lng":       vivienda.get("lng"),
                "direccion": vivienda.get("direccion"),
                "referencia":   vivienda.get("referencia"),
                "departamento": vivienda.get("departamento"),
                "fase":      fusion.get("fase", "SIN_FUEGO") if fusion else "SIN_FUEGO",
                "evacuacion": fusion.get("evacuacion", {}) if fusion else {},
                "factores": {
                    "tendencia":   fusion.get("factor_tendencia", 1.0) if fusion else 1.0,
                    "area":        fusion.get("factor_area", 1.0) if fusion else 1.0,
                    "velocidad":   fusion.get("factor_velocidad", 1.0) if fusion else 1.0,
                    "fisico":      fusion.get("factor_fisico", 1.0) if fusion else 1.0,
                    "correlacion": fusion.get("factor_correlacion", 0.5) if fusion else 0.5,
                },
                "sensores": {
                    "humo":        sensores_doc.get("humo", 0) if sensores_doc else 0,
                    "gas":         sensores_doc.get("gas", 0) if sensores_doc else 0,
                    "temperatura": sensores_doc.get("temperatura", 0) if sensores_doc else 0,
                    "co":          sensores_doc.get("co", 0) if sensores_doc else 0,
                    "humedad":     sensores_doc.get("humedad", 0) if sensores_doc else 0,
                },
                # Siempre un dict completo, así el frontend nunca recibe {} sin Q_kW / H_llama_m
                "modelo_fisico": (fusion.get("modelo_fisico") if fusion else None) or MODELO_FISICO_VACIO,
            }

        resultados = await asyncio.gather(*[procesar_usuario(u) for u in users])
        resultado = [r for r in resultados if r is not None]

        sin_ubicacion = [
            str(u["_id"]) for u in users
            if not (u.get("vivienda") or {}).get("location_id")
        ]
        print(
            f"[LIVE] residentes={len(users)} | devueltos={len(resultado)} | "
            f"sin location_id={len(sin_ubicacion)} {sin_ubicacion[:10]}"
        )

        resultado.sort(
            key=lambda x: {"CRITICAL": 4, "HIGH": 3,
                           "MEDIUM": 2, "LOW": 1}.get(x["nivel"], 0),
            reverse=True,
        )
        return resultado

    except Exception as e:
        import traceback
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/historial")
async def obtener_historial(current_user: dict = Depends(get_current_user)):
    role = current_user["role"]
    location_id = current_user.get("vivienda", {}).get("location_id")
    resultado = await get_historial(role=role, location_id=location_id)
    return {"data": resultado}


@router.get("/historial/resumen")
async def historial_resumen(current_user: dict = Depends(get_current_user)):
    role = current_user["role"]
    match = {}
    if role == "adminlocal":
        loc_id = current_user.get("vivienda", {}).get("location_id")
        match = {"location_id": {"$regex": f"^{loc_id}"}}
    elif role != "superadmin":
        raise HTTPException(status_code=403, detail="Sin acceso")

    pipeline = [
        {"$match": match},
        {"$group": {
            "_id": {"location_id": "$location_id", "user_id": "$user_id"},
            "total_detecciones": {"$sum": 1},
            "nivel_max":         {"$max": "$nivel"},
            "ultima_deteccion":  {"$max": "$timestamp"},
        }},
        {"$sort": {"ultima_deteccion": -1}}
    ]
    docs = await db.detecciones.aggregate(pipeline).to_list(length=100)
    for d in docs:
        d["location_id"] = d["_id"].get("location_id", "—")
        d["user_id"] = d["_id"].get("user_id", "—")
        del d["_id"]
    return docs


@router.get("/historial/completo")
async def historial_completo(current_user: dict = Depends(get_current_user)):
    role = current_user["role"]
    # FIX #4: antes, la rama "superadmin" usaba `loc_id` sin haberlo definido nunca en ese
    # camino (solo se definía en la rama "adminlocal", más abajo), lo que provocaba
    # NameError: name 'loc_id' is not defined en cuanto un superadmin llamaba este endpoint.
    # Se corrige dejando el match vacío (sin filtro) para superadmin, igual que en el resto
    # de endpoints de este archivo (p.ej. /historial/analisis).
    if role == "superadmin":
        match = {}
    elif role == "adminlocal":
        loc_id = current_user.get("vivienda", {}).get("location_id")
        if not loc_id:
            return []
        match = {"location_id": {"$regex": f"^{re.escape(loc_id)}"}}
    else:
        raise HTTPException(status_code=403, detail="Sin acceso")

    pipeline_riesgo = [
        {"$match": match},
        {"$group": {
            "_id":          "$location_id",
            "user_id":      {"$last": "$user_id"},
            "score_prom":   {"$avg": "$score"},
            "nivel_max":    {"$max": "$nivel"},
            "ultima_vez":   {"$max": "$timestamp"},
            "total_frames": {"$sum": 1},
        }},
        {"$sort": {"ultima_vez": -1}}
    ]

    residencias = await db.detecciones_riesgo.aggregate(pipeline_riesgo).to_list(100)
    resultado = []
    for r in residencias:
        loc_id = r["_id"]
        camaras = await db.detecciones_camara.aggregate([
            {"$match": {**match, "location_id": loc_id}},
            {"$group": {
                "_id":           "$camera_id",
                "tipo_camara":   {"$last": "$tipo_camara"},
                "conf_max_prom": {"$avg": "$confianza_max"},
                "conf_prom":     {"$avg": "$confianza_prom"},
                "total_frames":  {"$sum": 1},
                "total_objetos": {"$sum": "$total_detecciones"},
            }}
        ]).to_list(20)

        fusion = await db.detecciones_fusion.find_one(
            {**match, "location_id": loc_id}, sort=[("timestamp", -1)]
        )

        resultado.append({
            "location_id":  loc_id,
            "user_id":      r.get("user_id", "—"),
            "nivel_max":    r.get("nivel_max", "LOW"),
            "score_prom":   round(r.get("score_prom", 0), 2),
            "total_frames": r.get("total_frames", 0),
            "ultima_vez":   r.get("ultima_vez"),
            "camaras": [{
                "camera_id":     str(c["_id"]),
                "tipo":          c.get("tipo_camara", "rgb"),
                "conf_max_prom": round(c.get("conf_max_prom", 0), 3),
                "conf_prom":     round(c.get("conf_prom", 0), 3),
                "total_frames":  c.get("total_frames", 0),
                "total_objetos": c.get("total_objetos", 0),
            } for c in camaras],
            "fusion": {
                "conf_max":  fusion.get("confianza_max", 0) if fusion else 0,
                "conf_prom": fusion.get("confianza_prom", 0) if fusion else 0,
                "total":     fusion.get("total_detecciones", 0) if fusion else 0,
            } if fusion else None,
        })

    return resultado


@router.get("/historial/tabla")
async def historial_tabla(
    current_user: dict = Depends(get_current_user),
    page:  int = 1,
    limit: int = 50
):
    role = current_user["role"]
    if role == "superadmin":
        match_base = {}
    elif role == "adminlocal":
        loc_id = current_user.get("vivienda", {}).get("location_id")
        if not loc_id:
            return {"data": [], "total": 0, "pages": 1, "total_fuego": 0, "total_humo": 0}
        match_base = {"location_id": {"$regex": f"^{re.escape(loc_id)}"}}
    else:
        raise HTTPException(status_code=403, detail="Sin acceso")

    pipeline_agrupado = [
        {"$match": {**match_base, "nivel": {"$in": ["HIGH", "CRITICAL"]}}},
        {"$sort": {"timestamp": -1}},
        {"$group": {
            "_id": {
                "location_id": "$location_id",
                "ventana": {
                    "$subtract": [
                        {"$toLong": "$timestamp"},
                        {"$mod": [{"$toLong": "$timestamp"}, 30000]}
                    ]
                }
            },
            "timestamp":   {"$first": "$timestamp"},
            "nivel":       {"$first": "$nivel"},
            "score":       {"$max":   "$score"},
            "user_id":     {"$first": "$user_id"},
            "location_id": {"$first": "$location_id"},
        }},
        {"$sort": {"timestamp": -1}},
        {"$limit": 50},
    ]

    riesgos = await db.detecciones_riesgo.aggregate(pipeline_agrupado).to_list(50)

    usuarios = await db.users.find(
        {"role": "user"},
        {"nombre": 1, "apellido": 1, "vivienda.location_id": 1},
    ).to_list(None)

    nombre_por_id, nombre_por_loc = {}, {}
    for u in usuarios:
        nombre = f"{u.get('nombre', '')} {u.get('apellido', '')}".strip()
        if not nombre:
            continue
        nombre_por_id[str(u["_id"])] = nombre
        loc = (u.get("vivienda") or {}).get("location_id")
        if loc:
            nombre_por_loc[loc] = nombre

    locs = list({r.get("location_id") for r in riesgos if r.get("location_id")})
    camaras_loc = await db.cameras.find({"location_id": {"$in": locs}}).to_list(None) if locs else []
    camaras_por_loc: dict = {}
    for c in camaras_loc:
        camaras_por_loc.setdefault(c.get("location_id"), []).append(c)

    async def enriquecer(r):
        ts = r.get("timestamp")
        loc = r.get("location_id")

        cam_doc = None
        if ts:
            cam_doc = await db.detecciones_camara.find_one(
                {
                    "location_id": loc,
                    "timestamp": {
                        "$gte": ts - timedelta(seconds=5),
                        "$lte": ts + timedelta(seconds=5),
                    }
                },
                sort=[("timestamp", -1)]
            )

        cam = None
        camera_id_doc = cam_doc.get("camera_id") if cam_doc else None
        if camera_id_doc:
            try:
                cam = await db.cameras.find_one({"_id": ObjectId(camera_id_doc)})
            except Exception:
                cam = None
        elif camaras_por_loc.get(loc):
            cam = camaras_por_loc[loc][0]

        video_id = None
        tiene_video = False

        fuego_count = cam_doc.get("fuego", 0) if cam_doc else 0
        humo_count = cam_doc.get("humo", 0) if cam_doc else 0

        if ts and (fuego_count > 0 or humo_count > 0):
            ev = await db.evidencias_video.find_one({
                "location_id": loc,
                "started_at":  {"$lte": ts + timedelta(seconds=30)},
                "ended_at":    {"$gte": ts - timedelta(seconds=30)},
            })
            if not ev:
                ev = await db.evidencias_video.find_one(
                    {
                        "location_id": loc,
                        "started_at":  {"$lte": ts + timedelta(seconds=60)},
                    },
                    sort=[("started_at", -1)]
                )
            if ev:
                video_id = str(ev["_id"])
                tiene_video = True

        nombre_usuario = (
            nombre_por_id.get(str(r.get("user_id") or ""))
            or (nombre_por_id.get(str(cam_doc.get("user_id") or "")) if cam_doc else None)
            or nombre_por_loc.get(loc)
            or "—"
        )

        nombre_camara = (
            (cam.get("nombre") if cam else None)
            or (cam_doc.get("nombre_camara") if cam_doc else None)
            or "Cámara eliminada"
        )
        ubicacion_camara = (
            (cam.get("ubicacion") if cam else None)
            or (cam_doc.get("ubicacion_camara") if cam_doc else None)
            or "—"
        )

        if camera_id_doc:
            camera_id_final = str(camera_id_doc)
        elif cam:
            camera_id_final = str(cam["_id"])
        else:
            camera_id_final = "—"

        return {
            "id":               str(r["_id"]),
            "location_id":      loc or "—",
            "camera_id":        camera_id_final,
            "nombre_camara":    nombre_camara,
            "ubicacion_camara": ubicacion_camara,
            "residente":        nombre_usuario,
            "tipo_camara":      (cam_doc.get("tipo_camara") or (cam.get("tipo") if cam else None) or "rgb").upper() if (cam_doc or cam) else "RGB",
            "activa":           cam.get("activa", True) if cam else True,
            "fuego":            cam_doc.get("fuego", 0) if cam_doc else 0,
            "humo":             cam_doc.get("humo", 0) if cam_doc else 0,
            "confianza":        round((cam_doc.get("confianza_max", 0) or 0) * 100) if cam_doc else 0,
            "nivel":            r.get("nivel", "LOW"),
            "score":            r.get("score", 0),
            "tiene_evidencia":  cam_doc.get("frame_b64") is not None if cam_doc else False,
            "tiene_video":      tiene_video,
            "video_id":         video_id,
            "fecha": ts.astimezone(TZ_LIMA).strftime("%d/%m/%Y") if ts else "—",
            "hora":             _hora_lima(r.get("timestamp")),
            "timestamp":        str(r.get("timestamp", "")),
            "url_stream":       cam.get("url_stream", None) if cam else None,
            "frame_b64":        cam_doc.get("frame_b64", None) if cam_doc else None,
            "eliminada": cam is None,
        }

    resultado = list(await asyncio.gather(*[enriquecer(r) for r in riesgos]))

    total_fuego = sum(1 for d in resultado if d["fuego"] > 0)
    total_humo = sum(1 for d in resultado if d["humo"] > 0)

    return {
        "data":        resultado,
        "total":       len(resultado),
        "pages":       1,
        "total_fuego": total_fuego,
        "total_humo":  total_humo,
    }

@router.get("/alertas/recientes")
async def alertas_recientes(current_user: dict = Depends(get_current_user)):
    location_id = current_user.get("vivienda", {}).get("location_id")
    if not location_id:
        return []

    # Límite de tiempo: últimas 24 horas
    hace_24h = datetime.now(timezone.utc) - timedelta(hours=24)

    docs = await db.detecciones_riesgo.find(
        {
            "location_id": location_id,
            "nivel": {"$in": ["HIGH", "CRITICAL"]},
            # filtro de tiempo para evitar datos antiguos
            "timestamp": {"$gte": hace_24h}
        },
        sort=[("timestamp", -1)],
        limit=40
    ).to_list(40)

    resultado = []
    for d in docs:
        cam_doc = await db.detecciones_camara.find_one(
            {"location_id": location_id,
             "timestamp": {"$gte": d["timestamp"] - timedelta(seconds=5),
                           "$lte": d["timestamp"] + timedelta(seconds=5)}}
        )
        cam = None
        if cam_doc and cam_doc.get("camera_id"):
            try:
                cam = await db.cameras.find_one({"_id": ObjectId(cam_doc["camera_id"])})
            except Exception:
                pass

        conf = round((cam_doc.get("confianza_max", 0) or 0)
                     * 100) if cam_doc else 0
        fuego = cam_doc.get("fuego", 0) if cam_doc else 0
        humo = cam_doc.get("humo", 0) if cam_doc else 0

        if conf == 0 and fuego == 0 and humo == 0:
            continue

        resultado.append({
            "hora":   _hora_lima(d.get("timestamp")),
            "camara": (cam.get("nombre") if cam else None)
            or (cam_doc.get("nombre_camara") if cam_doc else None)
            or "Cámara eliminada",
            "tipo":   "FIRE" if fuego > 0 else "SMOKE",
            "conf":   conf,
            "nivel":  d.get("nivel", "—"),
            "score":  d.get("score", 0),
        })

        if len(resultado) >= 20:
            break

    return resultado


@router.post("/recorder/stop/{location_id}")
async def forzar_stop(location_id: str, current_user: dict = Depends(get_current_user)):
    if recorder.is_recording(location_id):
        await recorder.stop_and_save(
            location_id,
            user_id=current_user["_id"],
            nivel="HIGH",
            score=80,
            camera_id="",
        )
        return {"msg": "Video guardado"}
    return {"msg": "No había grabación activa"}


@router.websocket("/ws/{location_id}")
async def monitoreo_ws(websocket: WebSocket, location_id: str):
    await websocket.accept()
    frames_sin_deteccion = 0
    MAX_SILENCIO = 15

    try:
        while True:
            rgb_bytes = await websocket.receive_bytes()
            thermal_bytes = await websocket.receive_bytes()

            frame_rgb = cv2.imdecode(np.frombuffer(
                rgb_bytes,     np.uint8), cv2.IMREAD_COLOR)
            frame_thermal = cv2.imdecode(np.frombuffer(
                thermal_bytes, np.uint8), cv2.IMREAD_COLOR)

            loop = asyncio.get_event_loop()
            det_rgb = await loop.run_in_executor(None, rgb_detector.predict, frame_rgb)
            # FIX CRÍTICO: la variable se asignaba como "ddet_thermal" (typo) pero se
            # usaba "det_thermal" más abajo en wbf_fusion(). Esto provocaba un
            # NameError en cada mensaje recibido por este websocket, tumbando la
            # conexión en el primer frame de cada sesión (a diferencia de
            # /detect/stream, que sí estaba bien escrito).
            det_thermal = await loop.run_in_executor(None, thermal_detector.predict, frame_thermal)

            fused = wbf_fusion(
                [d["box"] for d in det_rgb],     [d["confidence"]
                                                  for d in det_rgb],
                [d["box"] for d in det_thermal], [d["confidence"]
                                                  for d in det_thermal],
                classes_rgb=[d["class_id"] for d in det_rgb],
                classes_thermal=[d["class_id"] for d in det_thermal],
            )

            doc = await db.sensores.find_one({"location_id": location_id}, sort=[("_id", -1)])
            sensores = Sensores(
                humo=doc.get("humo", 0) if doc else 0,
                gas=doc.get("gas", 0) if doc else 0,
                temperatura=doc.get("temperatura", 25) if doc else 25,
            )

            # FIX: este flujo siempre fusiona RGB + térmico, así que se pasa
            # tipo_camara="thermal" para que calcular_risk_score() aplique el mismo
            # bono de confianza (+0.10) que ya recibe la cámara térmica en
            # /detect/stream. Antes se quedaba silenciosamente en el default "rgb".
            risk = calcular_risk_score(
                fused,
                sensores,
                location_id=location_id,
                frame_w=frame_rgb.shape[1],
                frame_h=frame_rgb.shape[0],
                tipo_camara="thermal",
            )

            nivel = risk["nivel"]

            hay_deteccion = nivel in ("HIGH", "CRITICAL")

            if hay_deteccion:
                frames_sin_deteccion = 0
                if not recorder.is_recording(location_id):
                    recorder.start(location_id, frame_rgb.shape)
                recorder.write(location_id, frame_rgb, fused)
            elif recorder.is_recording(location_id):
                frames_sin_deteccion += 1
                recorder.write(location_id, frame_rgb, [])
                if frames_sin_deteccion >= MAX_SILENCIO:
                    await recorder.stop_and_save(
                        location_id, user_id="ws_user",
                        nivel=nivel, score=risk["score"]
                    )
                    frames_sin_deteccion = 0

            if nivel in ("HIGH", "CRITICAL"):
                await db.alerts_send.insert_one({
                    "location_id": location_id,
                    "nivel":       nivel,
                    "score":       risk["score"],
                    "detecciones": fused,
                    "sensores":    sensores.model_dump(),
                    "timestamp":   datetime.now(timezone.utc),
                })

            await websocket.send_json({"risk": risk, "detecciones": fused})

    except WebSocketDisconnect:
        if recorder.is_recording(location_id):
            await recorder.stop_and_save(
                location_id, user_id="ws_user",
                nivel="HIGH", score=0
            )
        print(f"[WS] Desconectado: {location_id}")


@router.get("/historial/analisis")
async def historial_analisis(
    current_user: dict = Depends(get_current_user),
    page: int = 1,
    limit: int = 50
):
    role = current_user["role"]
    if role == "superadmin":
        match = {}
    elif role == "adminlocal":
        loc_id = current_user.get("vivienda", {}).get("location_id")
        if not loc_id:
            return {"data": [], "total": 0}
        match = {"location_id": {"$regex": f"^{re.escape(loc_id)}"}}
    else:
        raise HTTPException(status_code=403, detail="Sin acceso")

    docs = await db.detecciones_fusion.find(match)\
        .sort("timestamp", -1)\
        .skip((page - 1) * limit)\
        .limit(limit)\
        .to_list(limit)

    # Una sola consulta de usuarios (antes era una por registro) y dos índices:
    # por _id y por location_id, para cuando el registro no trae user_id.
    usuarios = await db.users.find(
        {"role": "user"},
        {"nombre": 1, "apellido": 1, "vivienda.location_id": 1},
    ).to_list(None)

    nombre_por_id, nombre_por_loc = {}, {}
    for u in usuarios:
        nombre = f"{u.get('nombre', '')} {u.get('apellido', '')}".strip()
        if not nombre:
            continue
        nombre_por_id[str(u["_id"])] = nombre
        loc = (u.get("vivienda") or {}).get("location_id")
        if loc:
            nombre_por_loc[loc] = nombre

    resultado = []
    for d in docs:
        ts = d.get("timestamp")
        dets = d.get("detecciones")
        residente = (
            nombre_por_id.get(str(d.get("user_id") or ""))
            or nombre_por_loc.get(d.get("location_id"))
            or "—"
        )
        resultado.append({
            "timestamp":    ts.isoformat() if ts else None,
            "location_id":  d.get("location_id", "—"),
            "residente":    residente,
            "score":        round(d.get("score", 0), 1),
            "score_base":   round(d.get("score_base", 0), 1),
            "nivel":        d.get("nivel", "LOW"),
            "fase":         d.get("fase", "SIN_FUEGO"),
            "fuego":        _contar_clase(dets, 0),
            "humo":         _contar_clase(dets, 1),
            "pct_flashover": d.get("modelo_fisico", {}).get("pct_flashover", 0),
            "t_flashover_min": d.get("modelo_fisico", {}).get("t_flashover_min", 0),
            "Q_kW":         d.get("modelo_fisico", {}).get("Q_kW", 0),
            "urgencia":     d.get("evacuacion", {}).get("urgencia", "—"),
            "ASET_min":     d.get("evacuacion", {}).get("ASET_min", 0),
            "evacuacion_segura": d.get("evacuacion", {}).get("evacuacion_segura", True),
            "factor_tendencia": d.get("factor_tendencia", 1.0),
            "factor_fisico":    d.get("factor_fisico", 1.0),
        })

    total = await db.detecciones_fusion.count_documents(match)
    return {"data": resultado, "total": total}

@router.get("/historial/analisis/stats")
async def analisis_stats(current_user: dict = Depends(get_current_user)):
    role = current_user["role"]
    if role == "superadmin":
        match = {}
    else:
        loc_id = current_user.get("vivienda", {}).get("location_id") or ""
        match = {"location_id": {"$regex": f"^{re.escape(loc_id)}"}}

    docs = await db.detecciones_fusion.find(match).sort("timestamp", -1).limit(200).to_list(200)

    niveles = {"CRITICAL": 0, "HIGH": 0, "MEDIUM": 0, "LOW": 0}
    fases = {"SIN_FUEGO": 0, "IGNICION": 0,
             "CRECIMIENTO": 0, "FLASHOVER": 0, "DECAY": 0}
    scores = []
    hrr_serie = []

    for d in docs[:50]:
        niveles[d.get("nivel", "LOW")] = niveles.get(
            d.get("nivel", "LOW"), 0) + 1
        fases[d.get("fase", "SIN_FUEGO")] = fases.get(
            d.get("fase", "SIN_FUEGO"), 0) + 1
        scores.append(d.get("score", 0))

    for d in reversed(docs[:20]):
        hrr_serie.append(d.get("modelo_fisico", {}).get("Q_kW", 0))

    return {
        "total_eventos":     len(docs),
        "score_promedio":    round(sum(scores)/len(scores), 1) if scores else 0,
        "hrr_max":           max((d.get("modelo_fisico", {}).get("Q_kW", 0) for d in docs), default=0),
        "niveles":           niveles,
        "fases":             fases,
        "hrr_serie":         hrr_serie,
    }


@router.get("/alertas/por-hora")
async def alertas_por_hora(current_user: dict = Depends(get_current_user)):
    if current_user["role"] not in ("superadmin", "adminlocal"):
        raise HTTPException(status_code=403, detail="Sin acceso")

    role = current_user["role"]
    match = {}
    if role == "adminlocal":
        loc_id = current_user.get("vivienda", {}).get("location_id")
        match = {"location_id": {"$regex": f"^{re.escape(loc_id)}"}}

    ahora = datetime.now(timezone.utc)
    inicio_dia = ahora.replace(hour=0, minute=0, second=0, microsecond=0)

    pipeline = [
        {"$match": {
            **match,
            "nivel": {"$in": ["HIGH", "CRITICAL"]},
            "timestamp": {"$gte": inicio_dia}
        }},
        {"$group": {
            "_id": {"$hour": "$timestamp"},
            "total": {"$sum": 1}
        }},
        {"$sort": {"_id": 1}}
    ]

    docs = await db.detecciones_riesgo.aggregate(pipeline).to_list(24)
    horas = {d["_id"]: d["total"] for d in docs}
    return [{"hora": f"{h:02d}h", "alertas": horas.get(h, 0)} for h in range(0, 24, 2)]


@router.get("/dispositivos/stats")
async def dispositivos_stats(current_user: dict = Depends(get_current_user)):
    if current_user["role"] not in ("superadmin", "adminlocal"):
        raise HTTPException(status_code=403, detail="Sin acceso")

    role = current_user["role"]
    match = {}
    if role == "adminlocal":
        loc_id = current_user.get("vivienda", {}).get("location_id")
        match = {"location_id": {"$regex": f"^{loc_id}"}}

    pipeline_camaras = [
        {"$match": match},
        {"$group": {"_id": "$tipo", "count": {"$sum": 1}}}
    ]
    pipeline_sensores = [
        {"$match": match},
        {"$group": {"_id": "$tipo", "count": {"$sum": 1}}}
    ]

    camaras = await db.cameras.aggregate(pipeline_camaras).to_list(10)
    sensores = await db.sensores_registrados.aggregate(pipeline_sensores).to_list(10)

    return {
        "camaras": [{"tipo": c["_id"].upper(), "count": c["count"]} for c in camaras],
        "sensores": [{"tipo": s["_id"].upper(), "count": s["count"]} for s in sensores],
    }


@router.get("/actividad/heatmap")
async def actividad_heatmap(current_user: dict = Depends(get_current_user)):
    role = current_user["role"]
    match = {}
    if role == "adminlocal":
        loc_id = current_user.get("vivienda", {}).get("location_id")
        match = {"location_id": {"$regex": f"^{re.escape(loc_id)}"}}
    elif role == "user":
        loc_id = current_user.get("vivienda", {}).get("location_id")
        match = {"location_id": loc_id}

    ahora = datetime.now(timezone.utc)
    semanas = 12 if role in ("superadmin", "adminlocal") else 8
    inicio = ahora - timedelta(weeks=semanas)

    pipeline = [
        {"$match": {
            **match,
            "nivel": {"$in": ["HIGH", "CRITICAL"]},
            "timestamp": {"$gte": inicio}
        }},
        {"$group": {
            "_id": {"$dateToString": {"format": "%Y-%m-%d", "date": "$timestamp"}},
            "total": {"$sum": 1},
            "max_nivel": {"$max": "$nivel"}
        }},
        {"$sort": {"_id": 1}}
    ]

    docs = await db.detecciones_riesgo.aggregate(pipeline).to_list(semanas * 7)
    return [{"fecha": d["_id"], "total": d["total"], "nivel": d["max_nivel"]} for d in docs]


@router.get("/edificios/ranking")
async def ranking_edificios(current_user: dict = Depends(get_current_user)):
    if current_user["role"] != "superadmin":
        raise HTTPException(status_code=403, detail="Sin acceso")

    hace_5min = datetime.now(timezone.utc) - timedelta(minutes=5)

    pipeline = [
        {"$match": {"timestamp": {"$gte": hace_5min}}},
        {"$sort": {"timestamp": -1}},
        {"$group": {
            "_id":   "$location_id",
            "nivel": {"$first": "$nivel"},
            "score": {"$first": "$score"},
        }},
    ]
    docs = await db.detecciones_riesgo.aggregate(pipeline).to_list(500)

    peso_nivel = {"CRITICAL": 4, "HIGH": 3, "MEDIUM": 2, "LOW": 1, "NORMAL": 0}
    grupos: dict[str, list] = {}
    for d in docs:
        loc_id = d["_id"] or "SIN-EDIFICIO"
        edificio = loc_id.split("-")[0]
        grupos.setdefault(edificio, []).append(d)

    resultado = []
    for edificio, items in grupos.items():
        peor = max(items, key=lambda d: peso_nivel.get(
            d.get("nivel", "LOW"), 0))
        resultado.append({
            "edificio":                edificio,
            "nivel":                   peor.get("nivel", "LOW"),
            "score":                   round(peor.get("score", 0), 1),
            "departamentos_reportando": len(items),
        })

    resultado.sort(key=lambda e: peso_nivel.get(e["nivel"], 0), reverse=True)
    return resultado
