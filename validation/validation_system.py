"""
Script de Validación — Detección de Fuego/Humo con OpenCV + API
==================================================================
Corre los 20 escenarios de validación en modo BATCH (sin ventanas
de video, rápido), guarda los resultados en CSV y calcula métricas
de precisión (matriz de confusión, precision, recall, F1 por clase).

Incluye también un modo VISUAL opcional (--visual) para revisar
un video puntual con las cajas dibujadas, por si más adelante
reinstalas opencv-python con soporte de GUI.

CÓMO USAR:
    python validation_system.py                  → modo batch (recomendado)
    python validation_system.py --visual          → modo visual (todos los videos)
    python validation_system.py --visual --solo incendio_01  → visual, solo 1 video

REQUISITOS:
    pip install opencv-python requests

NOTA SOBRE EL ERROR "cv2.error ... highgui ... not implemented":
    Significa que tu instalación de opencv-python no tiene soporte de
    GUI (puede que tengas opencv-python-headless instalado en su lugar,
    o ambos mezclados). Para arreglarlo si quieres usar --visual:

        pip uninstall opencv-python opencv-python-headless -y
        pip install opencv-python

    El modo batch (por defecto) NO necesita GUI, así que funciona
    sin importar este problema.
"""

import cv2
import requests
import time
import json
import random
import os
import csv
import argparse
from datetime import datetime
from collections import defaultdict

# ============================================================
# CONFIGURACIÓN
# ============================================================

API_BASE_URL      = "http://127.0.0.1:8000"
ENDPOINT_DETECTAR = f"{API_BASE_URL}/monitoreo/detect/stream"
ENDPOINT_SENSORES = f"{API_BASE_URL}/sensores/datos"
LOCATION_ID       = "TORRES-LIMA-01-402"
TOKEN             = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ2ZWNpbm8uNDAyQGdtYWlsLmNvbSIsInJvbGUiOiJ1c2VyIiwiZXhwIjoxNzgzNDM5NTgyfQ.nsN-OboPEFJDnE2iC1s-o8wpKrDyqZci2Y0Ho0-C_tM"
HEADERS           = {"Authorization": f"Bearer {TOKEN}"}
VIDEOS_DIR        = r"D:\000 Backup Disco D\Documentos\TESIS\Proyecto-tesis-program\videos_validacion"

RESULTS_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "resultados_validacion")
CLASES      = ["LOW", "MEDIUM", "HIGH", "CRITICAL"]

COLORES_NIVEL = {
    "LOW":      (0, 200, 0),
    "MEDIUM":   (0, 165, 255),
    "HIGH":     (0, 0, 255),
    "CRITICAL": (0, 0, 180),
    "ERROR":    (128, 128, 128),
}

VIDEOS_DIAGNOSTICO = [
    {"nombre": "sin_fuego_01", "archivo": "sin_fuego_01.mp4", "perfil": "normal",   "esperado": "LOW"},
    {"nombre": "sin_fuego_02", "archivo": "sin_fuego_02.mp4", "perfil": "normal",   "esperado": "LOW"},
    {"nombre": "sin_fuego_03", "archivo": "sin_fuego_03.mp4", "perfil": "normal",   "esperado": "LOW"},
    {"nombre": "sin_fuego_04", "archivo": "sin_fuego_04.mp4", "perfil": "normal",   "esperado": "LOW"},
    {"nombre": "sin_fuego_05", "archivo": "sin_fuego_05.mp4", "perfil": "normal",   "esperado": "LOW"},
    {"nombre": "vela_01",      "archivo": "vela_01.mp4",      "perfil": "vela",     "esperado": "MEDIUM"},
    {"nombre": "vela_02",      "archivo": "vela_02.mp4",      "perfil": "vela",     "esperado": "MEDIUM"},
    {"nombre": "vela_03",      "archivo": "vela_03.mp4",      "perfil": "vela",     "esperado": "MEDIUM"},
    {"nombre": "vela_04",      "archivo": "vela_04.mp4",      "perfil": "vela",     "esperado": "MEDIUM"},
    {"nombre": "vela_05",      "archivo": "vela_05.mp4",      "perfil": "vela",     "esperado": "MEDIUM"},
    {"nombre": "incendio_01",  "archivo": "incendio_01.mp4",  "perfil": "incendio", "esperado": "CRITICAL"},
    {"nombre": "incendio_02",  "archivo": "incendio_02.mp4",  "perfil": "incendio", "esperado": "CRITICAL"},
    {"nombre": "incendio_03",  "archivo": "incendio_03.mp4",  "perfil": "incendio", "esperado": "CRITICAL"},
    {"nombre": "incendio_04",  "archivo": "incendio_04.mp4",  "perfil": "humo",     "esperado": "HIGH"},
    {"nombre": "incendio_05",  "archivo": "incendio_05.mp4",  "perfil": "humo",     "esperado": "HIGH"},
    {"nombre": "incendio_06",  "archivo": "incendio_06.mp4",  "perfil": "incendio", "esperado": "CRITICAL"},
    {"nombre": "incendio_07",  "archivo": "incendio_07.mp4",  "perfil": "incendio", "esperado": "CRITICAL"},
    {"nombre": "incendio_08",  "archivo": "incendio_08.mp4",  "perfil": "humo",     "esperado": "HIGH"},
    {"nombre": "incendio_09",  "archivo": "incendio_09.mp4",  "perfil": "incendio", "esperado": "CRITICAL"},
    {"nombre": "incendio_10",  "archivo": "incendio_10.mp4",  "perfil": "incendio", "esperado": "CRITICAL"},
]


# ============================================================
# GENERACIÓN DE SENSORES
# ============================================================

def generar_datos_sensor(perfil: str) -> dict:
    if perfil == "normal":
        return {
            "location_id": LOCATION_ID,
            "humo": round(random.uniform(0, 5), 1),
            "gas": round(random.uniform(0, 10), 1),
            "temperatura": round(random.uniform(20, 25), 1),
            "aire": round(random.uniform(300, 400), 1),
            "humedad": round(random.uniform(40, 60), 1),
            "co": round(random.uniform(0, 5), 1),
            "nivel_esp32": "NORMAL",
        }
    elif perfil == "vela":
        return {
            "location_id": LOCATION_ID,
            "humo": round(50 + random.uniform(-5, 5), 1),
            "gas": round(80 + random.uniform(-5, 5), 1),
            "temperatura": round(25 + random.uniform(-1, 1), 1),
            "aire": round(500 + random.uniform(-10, 10), 1),
            "humedad": round(55 + random.uniform(-2, 2), 1),
            "co": round(10 + random.uniform(-2, 2), 1),
            "nivel_esp32": "ALERTA",
        }
    elif perfil == "humo":
        return {
            "location_id": LOCATION_ID,
            "humo": round(300 + random.uniform(-30, 30), 1),
            "gas": round(50 + random.uniform(-10, 10), 1),
            "temperatura": round(24 + random.uniform(-1, 1), 1),
            "aire": round(800 + random.uniform(-50, 50), 1),
            "humedad": round(70 + random.uniform(-5, 5), 1),
            "co": round(30 + random.uniform(-5, 5), 1),
            "nivel_esp32": "ALERTA",
        }
    elif perfil == "incendio":
        return {
            "location_id": LOCATION_ID,
            "humo": round(620 + random.uniform(-20, 20), 1),
            "gas": round(508 + random.uniform(-20, 20), 1),
            "temperatura": round(62 + random.uniform(-2, 2), 1),
            "aire": round(1520 + random.uniform(-50, 50), 1),
            "humedad": round(80.5 + random.uniform(-3, 3), 1),
            "co": round(105 + random.uniform(-10, 10), 1),
            "nivel_esp32": "PELIGRO",
        }
    return {}


def enviar_sensor_y_mostrar(perfil: str, location_id: str) -> dict:
    datos = generar_datos_sensor(perfil)
    datos["location_id"] = location_id
    print(f"\n  [SENSOR] Enviando datos ({perfil}) → location_id={location_id}:")
    for k, v in datos.items():
        if k != "location_id":
            print(f"           {k:12s} = {v}")
    try:
        res = requests.post(ENDPOINT_SENSORES, json=datos, headers=HEADERS, timeout=10)
        status = "OK" if res.status_code == 200 else f"ERROR {res.status_code}"
        print(f"           → POST /sensores/datos : {status}")
    except Exception as e:
        print(f"           → Error: {e}")
    return datos


def _frames_muestra(ruta: str, n: int = 5) -> list:
    """Devuelve n índices de frame distribuidos a lo largo del video
    (evita depender de un solo frame que puede no mostrar fuego)."""
    cap = cv2.VideoCapture(ruta)
    total = int(cap.get(cv2.CAP_PROP_FRAME_COUNT)) or 1
    cap.release()
    if total <= n:
        return list(range(total))
    # Distribuidos entre 15% y 85% del video (evita el arranque/cierre del clip)
    inicio, fin = int(total * 0.15), int(total * 0.85)
    paso = max((fin - inicio) // (n - 1), 1)
    return [inicio + paso * i for i in range(n)]


def llamar_deteccion(stream_url: str, location_id: str, tipo_camara: str = "rgb", frame_number: int = None) -> dict:
    params = {
        "stream_url": stream_url,
        "location_id": location_id,
        "tipo_camara": tipo_camara,
        "camera_id": "",
    }
    if frame_number is not None:
        params["frame_number"] = frame_number
    t0 = time.time()
    try:
        res = requests.post(ENDPOINT_DETECTAR, params=params, headers=HEADERS, timeout=30)
        elapsed = round(time.time() - t0, 2)
        if res.status_code == 200:
            data = res.json()
            data["_tiempo_s"] = elapsed
            return data
        else:
            return {"error": f"HTTP {res.status_code}", "body": res.text[:400], "_tiempo_s": elapsed}
    except Exception as e:
        return {"error": str(e), "_tiempo_s": round(time.time() - t0, 2)}


# ============================================================
# OVERLAY VISUAL (solo se usa en modo --visual)
# ============================================================

def dibujar_overlay(frame, respuesta_api, sensores, nombre_video, esperado):
    h, w = frame.shape[:2]
    risk = respuesta_api.get("risk", {}) if "error" not in respuesta_api else {}
    nivel = risk.get("nivel", "ERROR")
    score = risk.get("score", "N/A")
    tiempo = respuesta_api.get("_tiempo_s", "?")
    vision = respuesta_api.get("vision", {})
    detects = vision.get("detections", [])
    color = COLORES_NIVEL.get(nivel, (128, 128, 128))

    overlay = frame.copy()
    cv2.rectangle(overlay, (0, 0), (w, 130), (0, 0, 0), -1)
    cv2.addWeighted(overlay, 0.55, frame, 0.45, 0, frame)

    cv2.putText(frame, f"NIVEL: {nivel}", (10, 35), cv2.FONT_HERSHEY_SIMPLEX, 1.1, color, 3)
    cv2.putText(frame, f"Score: {score}  |  Tiempo: {tiempo}s", (10, 65), cv2.FONT_HERSHEY_SIMPLEX, 0.6, (220, 220, 220), 1)
    match_color = (0, 220, 0) if nivel == esperado else (0, 60, 255)
    cv2.putText(frame, f"{nombre_video}  |  Esperado: {esperado}", (10, 90), cv2.FONT_HERSHEY_SIMPLEX, 0.55, match_color, 1)

    s_txt = (f"T={sensores.get('temperatura','?')}°C  Humo={sensores.get('humo','?')}  "
             f"Gas={sensores.get('gas','?')}  CO={sensores.get('co','?')}  ESP32={sensores.get('nivel_esp32','?')}")
    cv2.putText(frame, s_txt, (10, 115), cv2.FONT_HERSHEY_SIMPLEX, 0.45, (180, 255, 180), 1)

    for det in detects:
        bbox = det.get("bbox") or det.get("box")
        label = det.get("label") or det.get("class") or "detect"
        conf = det.get("confidence") or det.get("score") or 0
        if bbox:
            if isinstance(bbox, (list, tuple)) and len(bbox) == 4:
                x1, y1, x2, y2 = [int(v) for v in bbox]
            elif isinstance(bbox, dict):
                x1 = int(bbox.get("x", 0))
                y1 = int(bbox.get("y", 0))
                x2 = x1 + int(bbox.get("w", 0))
                y2 = y1 + int(bbox.get("h", 0))
            else:
                continue
            cv2.rectangle(frame, (x1, y1), (x2, y2), color, 2)
            etiqueta = f"{label} {conf:.2f}" if isinstance(conf, float) else f"{label}"
            cv2.putText(frame, etiqueta, (x1, max(y1 - 8, 0)), cv2.FONT_HERSHEY_SIMPLEX, 0.55, color, 2)

    if not detects:
        cv2.putText(frame, "Sin detecciones de vision", (10, h - 15), cv2.FONT_HERSHEY_SIMPLEX, 0.55, (0, 100, 255), 1)
    return frame


# ============================================================
# EJECUCIÓN DE UN ESCENARIO (usada por ambos modos)
# ============================================================

NIVEL_ORDEN = {"LOW": 0, "MEDIUM": 1, "HIGH": 2, "CRITICAL": 3, "ERROR": -1}


def ejecutar_escenario(info: dict, n_frames: int = 5):
    """Envía sensores + prueba varios frames del video, y se queda con el
    de MAYOR nivel de riesgo detectado (simula que en un stream real el
    sistema eventualmente capturaría el momento con fuego visible).

    Usa un location_id único por escenario (evita contaminar el historial
    temporal entre videos distintos)."""
    ruta = os.path.join(VIDEOS_DIR, info["archivo"])
    if not os.path.isfile(ruta):
        print(f"  [ERROR] Archivo no encontrado: {ruta}")
        return None, None, ruta

    location_id_test = f"{LOCATION_ID}-{info['nombre']}"
    sensores = enviar_sensor_y_mostrar(info["perfil"], location_id_test)
    time.sleep(1.5)

    frames = _frames_muestra(ruta, n_frames)
    mejor_respuesta = None
    mejor_nivel = -1

    for fn in frames:
        print(f"\n  [API] Probando frame #{fn} ...")
        resp = llamar_deteccion(ruta, location_id=location_id_test, frame_number=fn)
        nivel = resp.get("risk", {}).get("nivel", "ERROR") if "error" not in resp else "ERROR"
        orden = NIVEL_ORDEN.get(nivel, -1)
        n_det = resp.get("risk", {}).get("detecciones", 0)
        print(f"           → nivel={nivel}  detecciones={n_det}")
        if orden > mejor_nivel:
            mejor_nivel = orden
            mejor_respuesta = resp

    return mejor_respuesta, sensores, ruta


# ============================================================
# MODO BATCH (recomendado, sin GUI)
# ============================================================

def correr_modo_batch(escenarios, debug=False):
    os.makedirs(RESULTS_DIR, exist_ok=True)
    resultados = []

    for info in escenarios:
        nombre, perfil, esperado = info["nombre"], info["perfil"], info["esperado"]
        print(f"\n{'='*60}\n  ESCENARIO: {nombre}  (perfil={perfil}, esperado={esperado})\n{'='*60}")

        respuesta, sensores, ruta = ejecutar_escenario(info)
        if debug and respuesta is not None:
            print("\n  [DEBUG] Respuesta completa de la API:")
            print(json.dumps(respuesta, indent=4, ensure_ascii=False, default=str))
        if respuesta is None:
            resultados.append({
                "nombre": nombre, "perfil": perfil, "esperado": esperado,
                "detectado": "ARCHIVO_NO_ENCONTRADO", "score": "", "tiempo_s": "", "match": False,
            })
            continue

        nivel_detectado = respuesta.get("risk", {}).get("nivel", "ERROR")
        score = respuesta.get("risk", {}).get("score", "")
        tiempo = respuesta.get("_tiempo_s", "")
        match = nivel_detectado == esperado

        print(f"  → Detectado: {nivel_detectado}  |  Esperado: {esperado}  |  {'✓ CORRECTO' if match else '✗ INCORRECTO'}")

        resultados.append({
            "nombre": nombre, "perfil": perfil, "esperado": esperado,
            "detectado": nivel_detectado, "score": score, "tiempo_s": tiempo, "match": match,
        })

    return resultados


# ============================================================
# MODO VISUAL (requiere opencv-python con soporte GUI)
# ============================================================

def correr_modo_visual(escenarios):
    resultados = []
    for info in escenarios:
        nombre, perfil, esperado = info["nombre"], info["perfil"], info["esperado"]
        print(f"\n{'='*60}\n  DIAGNÓSTICO VISUAL: {nombre}\n{'='*60}")

        respuesta, sensores, ruta = ejecutar_escenario(info)
        if respuesta is None:
            continue

        nivel_detectado = respuesta.get("risk", {}).get("nivel", "ERROR")
        match = nivel_detectado == esperado
        resultados.append({
            "nombre": nombre, "perfil": perfil, "esperado": esperado,
            "detectado": nivel_detectado, "score": respuesta.get("risk", {}).get("score", ""),
            "tiempo_s": respuesta.get("_tiempo_s", ""), "match": match,
        })

        cap = cv2.VideoCapture(ruta)
        if not cap.isOpened():
            print(f"  [ERROR] OpenCV no pudo abrir: {ruta}")
            continue

        fps = cap.get(cv2.CAP_PROP_FPS) or 25
        total_fr = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
        pausa = False
        frame_n = 0
        win_title = f"DIAGNÓSTICO: {nombre}  [ESPACIO=pausa  N=siguiente  Q=salir  S=screenshot]"

        try:
            while True:
                if not pausa:
                    ret, frame = cap.read()
                    if not ret:
                        cap.set(cv2.CAP_PROP_POS_FRAMES, 0)
                        frame_n = 0
                        continue
                    frame_n += 1

                h_f, w_f = frame.shape[:2]
                cv2.putText(frame, f"Frame {frame_n}/{total_fr}", (w_f - 180, h_f - 10),
                            cv2.FONT_HERSHEY_SIMPLEX, 0.5, (180, 180, 180), 1)
                frame_disp = dibujar_overlay(frame.copy(), respuesta, sensores, nombre, esperado)
                cv2.imshow(win_title, frame_disp)

                delay = max(1, int(1000 / fps))
                key = cv2.waitKey(delay if not pausa else 0) & 0xFF

                if key == ord('q'):
                    cap.release()
                    cv2.destroyAllWindows()
                    return resultados
                elif key == ord('n'):
                    break
                elif key == ord(' '):
                    pausa = not pausa
                elif key == ord('s'):
                    ts = datetime.now().strftime("%H%M%S")
                    fname = f"screenshot_{nombre}_{ts}.png"
                    cv2.imwrite(fname, frame_disp)
                    print(f"  → Screenshot guardado: {fname}")
        except cv2.error as e:
            print(f"\n  [ERROR OpenCV GUI] Tu instalación de opencv-python no soporta ventanas.")
            print(f"  Detalle: {e}")
            print(f"  → Solución: pip uninstall opencv-python opencv-python-headless -y && pip install opencv-python")
            print(f"  → Cambiando automáticamente el resto de escenarios a modo batch...\n")
            cap.release()
            resto = escenarios[escenarios.index(info) + 1:]
            resultados.extend(correr_modo_batch(resto))
            break

        cap.release()
        cv2.destroyAllWindows()

    return resultados


# ============================================================
# MÉTRICAS: matriz de confusión, precision, recall, F1
# ============================================================

def calcular_metricas(resultados):
    validos = [r for r in resultados if r["detectado"] in CLASES and r["esperado"] in CLASES]
    ignorados = len(resultados) - len(validos)

    matriz = defaultdict(lambda: defaultdict(int))  # matriz[esperado][detectado]
    for r in validos:
        matriz[r["esperado"]][r["detectado"]] += 1

    print(f"\n{'='*70}")
    print("  MATRIZ DE CONFUSIÓN  (filas = esperado, columnas = detectado)")
    print(f"{'='*70}")
    header = "REAL \\ PRED".ljust(14) + "".join(c.ljust(11) for c in CLASES)
    print(header)
    for real in CLASES:
        fila = real.ljust(14) + "".join(str(matriz[real][pred]).ljust(11) for pred in CLASES)
        print(fila)

    print(f"\n{'='*70}")
    print("  MÉTRICAS POR CLASE")
    print(f"{'='*70}")
    print(f"{'Clase':<12}{'Precision':<12}{'Recall':<12}{'F1-score':<12}{'Soporte':<10}")

    aciertos_totales = 0
    for clase in CLASES:
        tp = matriz[clase][clase]
        fp = sum(matriz[otro][clase] for otro in CLASES if otro != clase)
        fn = sum(matriz[clase][otro] for otro in CLASES if otro != clase)
        soporte = sum(matriz[clase][otro] for otro in CLASES)
        aciertos_totales += tp

        precision = tp / (tp + fp) if (tp + fp) > 0 else 0.0
        recall = tp / (tp + fn) if (tp + fn) > 0 else 0.0
        f1 = 2 * precision * recall / (precision + recall) if (precision + recall) > 0 else 0.0

        print(f"{clase:<12}{precision:<12.2f}{recall:<12.2f}{f1:<12.2f}{soporte:<10}")

    accuracy = aciertos_totales / len(validos) if validos else 0.0
    print(f"\n  Accuracy global: {accuracy:.2%}  ({aciertos_totales}/{len(validos)} correctos)")
    if ignorados:
        print(f"  ⚠ {ignorados} escenario(s) ignorados en las métricas (archivo no encontrado o nivel ERROR).")
    print(f"{'='*70}\n")

    return matriz, accuracy


# ============================================================
# EXPORTAR A CSV
# ============================================================

def exportar_csv(resultados, matriz):
    os.makedirs(RESULTS_DIR, exist_ok=True)
    ts = datetime.now().strftime("%Y%m%d_%H%M%S")

    ruta_detalle = os.path.join(RESULTS_DIR, f"resultados_detalle_{ts}.csv")
    with open(ruta_detalle, "w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=["nombre", "perfil", "esperado", "detectado", "score", "tiempo_s", "match"])
        writer.writeheader()
        writer.writerows(resultados)

    ruta_matriz = os.path.join(RESULTS_DIR, f"matriz_confusion_{ts}.csv")
    with open(ruta_matriz, "w", newline="", encoding="utf-8") as f:
        writer = csv.writer(f)
        writer.writerow(["REAL \\ PRED"] + CLASES)
        for real in CLASES:
            writer.writerow([real] + [matriz[real][pred] for pred in CLASES])

    print(f"  📄 Resultados detallados guardados en: {ruta_detalle}")
    print(f"  📄 Matriz de confusión guardada en:    {ruta_matriz}")


# ============================================================
# MAIN
# ============================================================

def main():
    parser = argparse.ArgumentParser(description="Validación de detección de fuego/humo")
    parser.add_argument("--visual", action="store_true", help="Muestra los videos con overlay (requiere opencv-python con GUI)")
    parser.add_argument("--solo", type=str, default=None, help="Nombre de un solo escenario a correr (ej: incendio_01)")
    parser.add_argument("--debug", action="store_true", help="Imprime la respuesta JSON completa de la API por cada escenario")
    args = parser.parse_args()

    escenarios = VIDEOS_DIAGNOSTICO
    if args.solo:
        escenarios = [e for e in VIDEOS_DIAGNOSTICO if e["nombre"] == args.solo]
        if not escenarios:
            print(f"  [ERROR] No existe un escenario llamado '{args.solo}'")
            return

    print("\n" + "=" * 60)
    print(f"  VALIDACIÓN — modo {'VISUAL' if args.visual else 'BATCH'}")
    print("=" * 60)
    print(f"  Videos dir : {VIDEOS_DIR}")
    print(f"  Escenarios : {len(escenarios)}")

    if args.visual:
        resultados = correr_modo_visual(escenarios)
    else:
        resultados = correr_modo_batch(escenarios, debug=args.debug)

    if not resultados:
        print("\n  No se obtuvieron resultados.")
        return

    matriz, accuracy = calcular_metricas(resultados)
    exportar_csv(resultados, matriz)

    print("Validación completada.")


if __name__ == "__main__":
    main()