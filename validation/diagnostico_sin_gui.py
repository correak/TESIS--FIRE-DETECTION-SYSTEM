"""
Script de Diagnóstico REALISTA — Detección de Fuego/Humo
==========================================================
Simula un stream en vivo: extrae N frames distribuidos a lo
largo de cada video y hace una llamada al endpoint por cada
frame, en orden temporal, con su propio location_id por video
(historial limpio, sin mezclar entre videos).

Esto resuelve dos problemas del primer diagnóstico:
  1. El endpoint solo leía el frame 0 del archivo (cv2.VideoCapture
     + cap.read() + cap.release() siempre da el primer frame).
  2. El experto Temporal necesita >=5 puntos de historial para
     aportar señal; con 1 sola llamada por video nunca se llenaba.

Archivos generados:
  - frames/                       PNG con overlay de cada frame procesado
  - diagnostico_realista.json     resultado detallado (todas las llamadas)
  - diagnostico_realista_resumen.csv  1 fila por video (resultado final = último frame)
"""

import cv2
import requests
import time
import json
import csv
import random
import os
import tempfile
from datetime import datetime

# ============================================================
# CONFIGURACIÓN
# ============================================================

API_BASE_URL      = "http://127.0.0.1:8000"
ENDPOINT_DETECTAR = f"{API_BASE_URL}/monitoreo/detect/stream"
ENDPOINT_SENSORES = f"{API_BASE_URL}/sensores/datos"
TOKEN             = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ2ZWNpbm8uNDAyQGdtYWlsLmNvbSIsInJvbGUiOiJ1c2VyIiwiZXhwIjoxNzgzNDM5NTgyfQ.nsN-OboPEFJDnE2iC1s-o8wpKrDyqZci2Y0Ho0-C_tM"
HEADERS           = {"Authorization": f"Bearer {TOKEN}"}
VIDEOS_DIR        = r"D:\000 Backup Disco D\Documentos\TESIS\Proyecto-tesis-program\videos_validacion"
FRAMES_DIR        = "frames"

FRAMES_POR_VIDEO  = 18          # cuántos "snapshots" simulamos por video
ESPERA_ENTRE_FRAMES_S = 0.4     # pausa entre cada llamada (simula intervalo real de cámara)
ESPERA_SENSOR_S   = 1.0
PAUSA_ENTRE_VIDEOS_S = 1.5

COLORES = {
    "LOW":      (0, 200, 0),
    "MEDIUM":   (0, 165, 255),
    "HIGH":     (0, 0, 255),
    "CRITICAL": (50, 0, 200),
    "ERROR":    (128, 128, 128),
}

# ============================================================
# 20 ESCENARIOS
# ============================================================

VIDEOS = [
    {"id":  1, "nombre": "sin_fuego_01", "archivo": "sin_fuego_01.mp4", "perfil": "normal",   "esperado": "LOW"},
    {"id":  2, "nombre": "sin_fuego_02", "archivo": "sin_fuego_02.mp4", "perfil": "normal",   "esperado": "LOW"},
    {"id":  3, "nombre": "sin_fuego_03", "archivo": "sin_fuego_03.mp4", "perfil": "normal",   "esperado": "LOW"},
    {"id":  4, "nombre": "sin_fuego_04", "archivo": "sin_fuego_04.mp4", "perfil": "normal",   "esperado": "LOW"},
    {"id":  5, "nombre": "sin_fuego_05", "archivo": "sin_fuego_05.mp4", "perfil": "normal",   "esperado": "LOW"},
    {"id":  6, "nombre": "vela_01",      "archivo": "vela_01.mp4",      "perfil": "vela",     "esperado": "MEDIUM"},
    {"id":  7, "nombre": "vela_02",      "archivo": "vela_02.mp4",      "perfil": "vela",     "esperado": "MEDIUM"},
    {"id":  8, "nombre": "vela_03",      "archivo": "vela_03.mp4",      "perfil": "vela",     "esperado": "MEDIUM"},
    {"id":  9, "nombre": "vela_04",      "archivo": "vela_04.mp4",      "perfil": "vela",     "esperado": "MEDIUM"},
    {"id": 10, "nombre": "vela_05",      "archivo": "vela_05.mp4",      "perfil": "vela",     "esperado": "MEDIUM"},
    {"id": 11, "nombre": "incendio_01",  "archivo": "incendio_01.mp4",  "perfil": "incendio", "esperado": "CRITICAL"},
    {"id": 12, "nombre": "incendio_02",  "archivo": "incendio_02.mp4",  "perfil": "incendio", "esperado": "CRITICAL"},
    {"id": 13, "nombre": "incendio_03",  "archivo": "incendio_03.mp4",  "perfil": "incendio", "esperado": "CRITICAL"},
    {"id": 14, "nombre": "incendio_04",  "archivo": "incendio_04.mp4",  "perfil": "humo",     "esperado": "HIGH"},
    {"id": 15, "nombre": "incendio_05",  "archivo": "incendio_05.mp4",  "perfil": "humo",     "esperado": "HIGH"},
    {"id": 16, "nombre": "incendio_06",  "archivo": "incendio_06.mp4",  "perfil": "incendio", "esperado": "CRITICAL"},
    {"id": 17, "nombre": "incendio_07",  "archivo": "incendio_07.mp4",  "perfil": "incendio", "esperado": "CRITICAL"},
    {"id": 18, "nombre": "incendio_08",  "archivo": "incendio_08.mp4",  "perfil": "humo",     "esperado": "HIGH"},
    {"id": 19, "nombre": "incendio_09",  "archivo": "incendio_09.mp4",  "perfil": "incendio", "esperado": "CRITICAL"},
    {"id": 20, "nombre": "incendio_10",  "archivo": "incendio_10.mp4",  "perfil": "incendio", "esperado": "CRITICAL"},
]

# ============================================================
# SENSORES
# ============================================================

def generar_sensor(perfil: str, location_id: str) -> dict:
    base = {"location_id": location_id}
    if perfil == "normal":
        base.update(humo=round(random.uniform(0,5),1), gas=round(random.uniform(0,10),1),
                    temperatura=round(random.uniform(20,25),1), aire=round(random.uniform(300,400),1),
                    humedad=round(random.uniform(40,60),1), co=round(random.uniform(0,5),1),
                    nivel_esp32="NORMAL")
    elif perfil == "vela":
        base.update(humo=round(50+random.uniform(-5,5),1), gas=round(80+random.uniform(-5,5),1),
                    temperatura=round(25+random.uniform(-1,1),1), aire=round(500+random.uniform(-10,10),1),
                    humedad=round(55+random.uniform(-2,2),1), co=round(10+random.uniform(-2,2),1),
                    nivel_esp32="ALERTA")
    elif perfil == "humo":
        base.update(humo=round(300+random.uniform(-30,30),1), gas=round(50+random.uniform(-10,10),1),
                    temperatura=round(24+random.uniform(-1,1),1), aire=round(800+random.uniform(-50,50),1),
                    humedad=round(70+random.uniform(-5,5),1), co=round(30+random.uniform(-5,5),1),
                    nivel_esp32="ALERTA")
    elif perfil == "incendio":
        base.update(humo=round(620+random.uniform(-20,20),1), gas=round(508+random.uniform(-20,20),1),
                    temperatura=round(62+random.uniform(-2,2),1), aire=round(1520+random.uniform(-50,50),1),
                    humedad=round(80.5+random.uniform(-3,3),1), co=round(105+random.uniform(-10,10),1),
                    nivel_esp32="PELIGRO")
    return base


def enviar_sensor(perfil: str, location_id: str) -> dict:
    datos = generar_sensor(perfil, location_id)
    try:
        r = requests.post(ENDPOINT_SENSORES, json=datos, headers=HEADERS, timeout=10)
        ok = r.status_code == 200
        print(f"      [SENSOR] {perfil} -> humo={datos['humo']} temp={datos['temperatura']} "
              f"co={datos['co']} | POST {'OK' if ok else 'ERROR '+str(r.status_code)}")
    except Exception as e:
        print(f"      [SENSOR] Error: {e}")
    return datos

# ============================================================
# DETECCIÓN
# ============================================================

def llamar_deteccion(frame_path: str, location_id: str) -> dict:
    params = {"stream_url": frame_path, "location_id": location_id,
              "tipo_camara": "rgb", "camera_id": ""}
    t0 = time.time()
    try:
        r = requests.post(ENDPOINT_DETECTAR, params=params, headers=HEADERS, timeout=30)
        elapsed = round(time.time() - t0, 2)
        if r.status_code == 200:
            d = r.json()
            d["_tiempo_s"] = elapsed
            return d
        return {"error": f"HTTP {r.status_code}", "body": r.text[:300], "_tiempo_s": elapsed}
    except Exception as e:
        return {"error": str(e), "_tiempo_s": round(time.time()-t0, 2)}

# ============================================================
# OVERLAY Y GUARDADO
# ============================================================

def overlay_frame(frame, resp: dict, sensores: dict, nombre: str, esperado: str, paso: int, total_pasos: int):
    h, w = frame.shape[:2]
    risk    = resp.get("risk", {}) if "error" not in resp else {}
    nivel   = risk.get("nivel", "ERROR")
    score   = risk.get("score", "N/A")
    color   = COLORES.get(nivel, (128,128,128))
    detects = resp.get("detecciones", [])

    ov = frame.copy()
    cv2.rectangle(ov, (0,0), (w, 145), (0,0,0), -1)
    cv2.addWeighted(ov, 0.6, frame, 0.4, 0, frame)

    match_ok = nivel == esperado
    cv2.putText(frame, f"NIVEL: {nivel}", (10, 38), cv2.FONT_HERSHEY_SIMPLEX, 1.1, color, 3)

    etiq = "CORRECTO" if match_ok else "INCORRECTO"
    etiq_color = (0,220,0) if match_ok else (0,50,255)
    cv2.putText(frame, etiq, (w-190, 38), cv2.FONT_HERSHEY_SIMPLEX, 0.85, etiq_color, 2)

    cv2.putText(frame, f"Score={score}  Paso {paso}/{total_pasos}", (10, 68),
                cv2.FONT_HERSHEY_SIMPLEX, 0.55, (210,210,210), 1)
    cv2.putText(frame, f"Video: {nombre}  |  Esperado: {esperado}", (10, 92),
                cv2.FONT_HERSHEY_SIMPLEX, 0.5, (180,180,255), 1)

    s = (f"T={sensores.get('temperatura')}C  Humo={sensores.get('humo')}  "
         f"Gas={sensores.get('gas')}  CO={sensores.get('co')}")
    cv2.putText(frame, s, (10, 116), cv2.FONT_HERSHEY_SIMPLEX, 0.42, (140,255,140), 1)

    votes = risk.get("bayesian", {}).get("votes", {})
    if votes:
        v_txt = "  ".join(f"{k}:{v}" for k,v in votes.items())
        cv2.rectangle(frame, (0, h-28), (w, h), (0,0,0), -1)
        cv2.putText(frame, v_txt, (6, h-10), cv2.FONT_HERSHEY_SIMPLEX, 0.36, (200,200,200), 1)

    for det in detects:
        bbox  = det.get("bbox") or det.get("box")
        label = det.get("label") or det.get("class") or "det"
        conf  = det.get("confidence") or det.get("score") or 0
        if bbox:
            if isinstance(bbox, (list,tuple)) and len(bbox)==4:
                x1,y1,x2,y2 = [int(v) for v in bbox]
            elif isinstance(bbox, dict):
                x1=int(bbox.get("x",0)); y1=int(bbox.get("y",0))
                x2=x1+int(bbox.get("w",0)); y2=y1+int(bbox.get("h",0))
            else:
                continue
            cv2.rectangle(frame,(x1,y1),(x2,y2),color,2)
            cv2.putText(frame,label,(x1,max(y1-8,0)),cv2.FONT_HERSHEY_SIMPLEX,0.5,color,2)

    if not detects:
        cv2.putText(frame, "[ Sin detecciones visuales ]", (10, h-35),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.5, (0,100,255), 1)
    return frame


def extraer_posiciones_frame(ruta_video: str, n: int):
    """Devuelve n posiciones de frame distribuidas uniformemente (5%..95% de duración)."""
    cap = cv2.VideoCapture(ruta_video)
    if not cap.isOpened():
        return [], 0, 0
    total = int(cap.get(cv2.CAP_PROP_FRAME_COUNT)) or 1
    cap.release()
    inicio, fin = 0.05, 0.95
    posiciones = [int(total * (inicio + (fin-inicio) * i / (n-1))) for i in range(n)]
    return posiciones, total, total


# ============================================================
# MAIN
# ============================================================

def main():
    os.makedirs(FRAMES_DIR, exist_ok=True)
    resultados_resumen = []   # 1 fila por video (resultado del ÚLTIMO frame)
    resultados_detalle = []   # todas las llamadas, todos los frames

    print(f"\n{'='*70}")
    print(f"  DIAGNÓSTICO REALISTA — {len(VIDEOS)} videos x {FRAMES_POR_VIDEO} frames")
    print(f"  Simula stream en vivo: historial temporal independiente por video")
    print(f"{'='*70}\n")

    for v in VIDEOS:
        ruta = os.path.join(VIDEOS_DIR, v["archivo"])
        location_id = f"TEST-{v['nombre']}"   # historial limpio por video
        print(f"\n  [{v['id']:02d}/20] {v['nombre']}  (perfil={v['perfil']}  esperado={v['esperado']})")
        print(f"      location_id temporal: {location_id}")

        if not os.path.isfile(ruta):
            print(f"      [ERROR] Archivo no encontrado: {ruta}")
            resultados_resumen.append({**v, "nivel_final": "FILE_NOT_FOUND",
                                        "correcto": False, "detecciones_total": 0,
                                        "votos_HIGH_o_CRITICAL_en_algun_frame": False,
                                        "error": "archivo no existe"})
            continue

        cap = cv2.VideoCapture(ruta)
        if not cap.isOpened():
            print(f"      [ERROR] No se pudo abrir con OpenCV: {ruta}")
            resultados_resumen.append({**v, "nivel_final": "OPEN_ERROR",
                                        "correcto": False, "detecciones_total": 0,
                                        "votos_HIGH_o_CRITICAL_en_algun_frame": False,
                                        "error": "no se pudo abrir"})
            continue

        total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT)) or 1
        inicio, fin = 0.05, 0.95
        posiciones = [int(total_frames * (inicio + (fin-inicio) * i / (FRAMES_POR_VIDEO-1)))
                      for i in range(FRAMES_POR_VIDEO)]

        ultima_resp = None
        ultimos_sensores = None
        any_high_or_critical = False
        detecciones_total = 0
        png_guardados = 0

        for paso, pos in enumerate(posiciones, start=1):
            cap.set(cv2.CAP_PROP_POS_FRAMES, pos)
            ret, frame = cap.read()
            if not ret:
                continue

            # 1) sensor (mismo perfil durante todo el video, como en la realidad)
            sensores = enviar_sensor(v["perfil"], location_id)
            time.sleep(ESPERA_SENSOR_S)

            # 2) guardar frame como jpg temporal y llamar al endpoint con esa ruta
            with tempfile.NamedTemporaryFile(suffix=".jpg", delete=False) as tmp:
                tmp_path = tmp.name
            cv2.imwrite(tmp_path, frame)

            resp = llamar_deteccion(tmp_path, location_id)

            try:
                os.remove(tmp_path)
            except OSError:
                pass

            if "error" in resp:
                print(f"      [paso {paso:02d}/{FRAMES_POR_VIDEO}] API ERROR: {resp['error']}")
                nivel_paso = "ERROR"
                votos = {}
            else:
                risk = resp.get("risk", {})
                nivel_paso = risk.get("nivel", "LOW")
                votos = risk.get("bayesian", {}).get("votes", {})
                p_fire = risk.get("bayesian", {}).get("p_fire", 0)
                n_det = len(resp.get("detecciones", []))
                detecciones_total += n_det
                if nivel_paso in ("HIGH", "CRITICAL"):
                    any_high_or_critical = True
                print(f"      [paso {paso:02d}/{FRAMES_POR_VIDEO}] nivel={nivel_paso}  "
                      f"p_fire={p_fire:.3f}  dets={n_det}  t={resp.get('_tiempo_s')}s")

            # overlay + guardar PNG solo de algunos pasos clave (1, mitad, final) para no saturar disco
            if paso in (1, FRAMES_POR_VIDEO // 2, FRAMES_POR_VIDEO):
                frame_out = overlay_frame(frame.copy(), resp, sensores, v["nombre"], v["esperado"], paso, FRAMES_POR_VIDEO)
                fname = os.path.join(FRAMES_DIR, f"{v['nombre']}_paso{paso:02d}.png")
                cv2.imwrite(fname, frame_out)
                png_guardados += 1

            resultados_detalle.append({
                "video": v["nombre"], "paso": paso, "frame_pos": pos,
                "nivel": nivel_paso, "votos": votos,
                "tiempo_s": resp.get("_tiempo_s"), "error": resp.get("error", "")
            })

            ultima_resp = resp
            ultimos_sensores = sensores
            time.sleep(ESPERA_ENTRE_FRAMES_S)

        cap.release()

        # resultado final del video = nivel del ÚLTIMO frame (como vería el sistema en vivo al final del clip)
        if ultima_resp and "error" not in ultima_resp:
            nivel_final = ultima_resp.get("risk", {}).get("nivel", "LOW")
            correcto = nivel_final == v["esperado"]
        else:
            nivel_final = "ERROR"
            correcto = False

        simbolo = "OK" if correcto else "X"
        print(f"      -> RESULTADO FINAL: {nivel_final} (esperado {v['esperado']}) {simbolo}  "
              f"| algún frame llegó a HIGH/CRITICAL: {any_high_or_critical}  "
              f"| PNGs guardados: {png_guardados}")

        resultados_resumen.append({
            "id": v["id"], "nombre": v["nombre"], "perfil": v["perfil"],
            "esperado": v["esperado"], "nivel_final": nivel_final,
            "correcto": correcto,
            "detecciones_total": detecciones_total,
            "votos_HIGH_o_CRITICAL_en_algun_frame": any_high_or_critical,
            "error": "" if ultima_resp and "error" not in ultima_resp else (ultima_resp.get("error","") if ultima_resp else "sin respuesta"),
        })

        time.sleep(PAUSA_ENTRE_VIDEOS_S)

    # ── Resumen final ──────────────────────────────────────────
    total = len(resultados_resumen)
    correctos = sum(1 for r in resultados_resumen if r["correcto"])
    print(f"\n{'='*70}")
    print(f"  RESUMEN FINAL (resultado = último frame de cada video, simulando stream)")
    print(f"{'='*70}")
    print(f"  Correctos: {correctos}/{total} ({100*correctos/total:.1f}%)\n")
    print(f"  {'ID':>3}  {'Nombre':<15}  {'Esperado':<9}  {'Final':<9}  {'OK':>3}  {'AlgúnHIGH/CRIT':>15}  {'Dets':>5}")
    print(f"  {'-'*75}")
    for r in resultados_resumen:
        ok = "OK" if r["correcto"] else "X"
        print(f"  {r['id']:>3}  {r['nombre']:<15}  {r['esperado']:<9}  {r['nivel_final']:<9}  {ok:>3}  "
              f"{str(r['votos_HIGH_o_CRITICAL_en_algun_frame']):>15}  {r['detecciones_total']:>5}")

    with open("diagnostico_realista.json", "w", encoding="utf-8") as f:
        json.dump({"fecha": datetime.now().strftime("%d/%m/%Y %H:%M:%S"),
                   "frames_por_video": FRAMES_POR_VIDEO,
                   "resumen": resultados_resumen,
                   "detalle": resultados_detalle}, f, indent=2, ensure_ascii=False)

    with open("diagnostico_realista_resumen.csv", "w", newline="", encoding="utf-8") as f:
        campos = ["id","nombre","perfil","esperado","nivel_final","correcto",
                  "detecciones_total","votos_HIGH_o_CRITICAL_en_algun_frame","error"]
        w = csv.DictWriter(f, fieldnames=campos)
        w.writeheader()
        w.writerows(resultados_resumen)

    print(f"\n  Archivos generados:")
    print(f"    diagnostico_realista.json          (detalle de los {FRAMES_POR_VIDEO} pasos x 20 videos)")
    print(f"    diagnostico_realista_resumen.csv   (1 fila por video)")
    print(f"    {FRAMES_DIR}/  (PNGs de pasos clave: inicio, mitad, final)\n")


if __name__ == "__main__":
    main()