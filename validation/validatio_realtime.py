"""
Validación en Tiempo Real — Detección de Fuego/Humo (cámara IP Webcam)
========================================================================
En vez de usar videos pregrabados, este script te guía escenario por
escenario para que recrees la situación en vivo frente a tu cámara
(app IP Webcam), y va registrando automáticamente todas las lecturas
que el sistema hace durante cada ventana de tiempo.

Al final calcula la matriz de confusión, precision/recall/F1 y
exporta todo a CSV — igual que el script de validación con videos.

CÓMO USAR:
    1. Abre la app IP Webcam en tu celular y anota la IP que te muestra
       (ej. 192.168.1.36:8080). Actualiza IP_WEBCAM_URL abajo.
    2. Corre:  python validation_realtime.py
    3. El script te va a pedir que prepares cada escenario (ej. "enciende
       una vela", "prende un papel", "deja la habitación normal") y
       presiones ENTER cuando esté listo.
    4. Durante los siguientes N segundos, el script consulta la API
       varias veces y registra cada lectura.
    5. Al terminar los 20 escenarios, te muestra las métricas finales.

CONTROLES:
    ENTER          → confirma que el escenario está listo, empieza a medir
    Ctrl+C         → aborta el escenario actual y pasa al siguiente
"""

import requests
import time
import json
import random
import os
import csv
import argparse
from datetime import datetime
from collections import defaultdict, Counter

# ============================================================
# CONFIGURACIÓN
# ============================================================

API_BASE_URL      = "http://127.0.0.1:8000"
ENDPOINT_DETECTAR = f"{API_BASE_URL}/monitoreo/detect/stream"
ENDPOINT_SENSORES = f"{API_BASE_URL}/sensores/datos"
LOCATION_ID       = "TORRES-LIMA-01-402"
TOKEN             = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ2ZWNpbm8uNDAyQGdtYWlsLmNvbSIsInJvbGUiOiJ1c2VyIiwiZXhwIjoxNzgzNDM5NTgyfQ.nsN-OboPEFJDnE2iC1s-o8wpKrDyqZci2Y0Ho0-C_tM"
HEADERS           = {"Authorization": f"Bearer {TOKEN}"}

# ⚠️ ACTUALIZA esto con la IP que te muestra la app IP Webcam en tu celular
# Usa la URL del STREAM de video (no la de shot.jpg), típicamente termina en /video
IP_WEBCAM_URL     = "http://192.168.1.36:8080/video"

RESULTS_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "resultados_validacion_realtime")
CLASES      = ["LOW", "MEDIUM", "HIGH", "CRITICAL"]
NIVEL_ORDEN = {"LOW": 0, "MEDIUM": 1, "HIGH": 2, "CRITICAL": 3, "ERROR": -1}

# Los 20 escenarios — ahora con instrucciones para recrearlos en vivo
ESCENARIOS = [
    {"nombre": "sin_fuego_01", "perfil": "normal",   "esperado": "LOW",      "instruccion": "Deja la habitación en condiciones normales, sin fuego ni humo."},
    {"nombre": "sin_fuego_02", "perfil": "normal",   "esperado": "LOW",      "instruccion": "Repite: habitación normal, sin fuego ni humo (toma 2)."},
    {"nombre": "sin_fuego_03", "perfil": "normal",   "esperado": "LOW",      "instruccion": "Repite: habitación normal, sin fuego ni humo (toma 3)."},
    {"nombre": "sin_fuego_04", "perfil": "normal",   "esperado": "LOW",      "instruccion": "Repite: habitación normal, sin fuego ni humo (toma 4)."},
    {"nombre": "sin_fuego_05", "perfil": "normal",   "esperado": "LOW",      "instruccion": "Repite: habitación normal, sin fuego ni humo (toma 5)."},
    {"nombre": "vela_01",      "perfil": "vela",     "esperado": "MEDIUM",   "instruccion": "Enciende UNA vela frente a la cámara (toma 1)."},
    {"nombre": "vela_02",      "perfil": "vela",     "esperado": "MEDIUM",   "instruccion": "Enciende UNA vela frente a la cámara (toma 2)."},
    {"nombre": "vela_03",      "perfil": "vela",     "esperado": "MEDIUM",   "instruccion": "Enciende UNA vela frente a la cámara (toma 3)."},
    {"nombre": "vela_04",      "perfil": "vela",     "esperado": "MEDIUM",   "instruccion": "Enciende UNA vela frente a la cámara (toma 4)."},
    {"nombre": "vela_05",      "perfil": "vela",     "esperado": "MEDIUM",   "instruccion": "Enciende UNA vela frente a la cámara (toma 5)."},
    {"nombre": "incendio_01",  "perfil": "incendio", "esperado": "CRITICAL", "instruccion": "Enciende papel/cartón de forma controlada y segura (toma 1)."},
    {"nombre": "incendio_02",  "perfil": "incendio", "esperado": "CRITICAL", "instruccion": "Enciende papel/cartón de forma controlada y segura (toma 2)."},
    {"nombre": "incendio_03",  "perfil": "incendio", "esperado": "CRITICAL", "instruccion": "Enciende papel/cartón de forma controlada y segura (toma 3)."},
    {"nombre": "incendio_04",  "perfil": "humo",     "esperado": "HIGH",     "instruccion": "Genera humo controlado (ej. apaga el papel, deja humear) (toma 1)."},
    {"nombre": "incendio_05",  "perfil": "humo",     "esperado": "HIGH",     "instruccion": "Genera humo controlado (toma 2)."},
    {"nombre": "incendio_06",  "perfil": "incendio", "esperado": "CRITICAL", "instruccion": "Enciende papel/cartón de forma controlada y segura (toma 4)."},
    {"nombre": "incendio_07",  "perfil": "incendio", "esperado": "CRITICAL", "instruccion": "Enciende papel/cartón de forma controlada y segura (toma 5)."},
    {"nombre": "incendio_08",  "perfil": "humo",     "esperado": "HIGH",     "instruccion": "Genera humo controlado (toma 3)."},
    {"nombre": "incendio_09",  "perfil": "incendio", "esperado": "CRITICAL", "instruccion": "Enciende papel/cartón de forma controlada y segura (toma 6)."},
    {"nombre": "incendio_10",  "perfil": "incendio", "esperado": "CRITICAL", "instruccion": "Enciende papel/cartón de forma controlada y segura (toma 7)."},
]

# ⚠️ SEGURIDAD: haz las pruebas de "incendio" en un lugar seguro
# (piso no inflamable, extintor a mano, ventilación, bajo supervisión).


# ============================================================
# GENERACIÓN DE SENSORES (mismo perfil que la validación con videos)
# ============================================================

def generar_datos_sensor(perfil: str) -> dict:
    if perfil == "normal":
        return {"humo": round(random.uniform(0, 5), 1), "gas": round(random.uniform(0, 10), 1),
                "temperatura": round(random.uniform(20, 25), 1), "aire": round(random.uniform(300, 400), 1),
                "humedad": round(random.uniform(40, 60), 1), "co": round(random.uniform(0, 5), 1),
                "nivel_esp32": "NORMAL"}
    elif perfil == "vela":
        return {"humo": round(50 + random.uniform(-5, 5), 1), "gas": round(80 + random.uniform(-5, 5), 1),
                "temperatura": round(25 + random.uniform(-1, 1), 1), "aire": round(500 + random.uniform(-10, 10), 1),
                "humedad": round(55 + random.uniform(-2, 2), 1), "co": round(10 + random.uniform(-2, 2), 1),
                "nivel_esp32": "ALERTA"}
    elif perfil == "humo":
        return {"humo": round(300 + random.uniform(-30, 30), 1), "gas": round(50 + random.uniform(-10, 10), 1),
                "temperatura": round(24 + random.uniform(-1, 1), 1), "aire": round(800 + random.uniform(-50, 50), 1),
                "humedad": round(70 + random.uniform(-5, 5), 1), "co": round(30 + random.uniform(-5, 5), 1),
                "nivel_esp32": "ALERTA"}
    elif perfil == "incendio":
        return {"humo": round(620 + random.uniform(-20, 20), 1), "gas": round(508 + random.uniform(-20, 20), 1),
                "temperatura": round(62 + random.uniform(-2, 2), 1), "aire": round(1520 + random.uniform(-50, 50), 1),
                "humedad": round(80.5 + random.uniform(-3, 3), 1), "co": round(105 + random.uniform(-10, 10), 1),
                "nivel_esp32": "PELIGRO"}
    return {}


def enviar_sensor(perfil: str, location_id: str) -> dict:
    datos = generar_datos_sensor(perfil)
    datos["location_id"] = location_id
    try:
        res = requests.post(ENDPOINT_SENSORES, json=datos, headers=HEADERS, timeout=10)
        status = "OK" if res.status_code == 200 else f"ERROR {res.status_code}"
    except Exception as e:
        status = f"EXCEPCION: {e}"
    print(f"  [SENSOR] humo={datos['humo']} gas={datos['gas']} temp={datos['temperatura']}°C → {status}")
    return datos


def llamar_deteccion(location_id: str) -> dict:
    params = {
        "stream_url": IP_WEBCAM_URL,
        "location_id": location_id,
        "tipo_camara": "rgb",
        "camera_id": "",
    }
    t0 = time.time()
    try:
        res = requests.post(ENDPOINT_DETECTAR, params=params, headers=HEADERS, timeout=15)
        elapsed = round(time.time() - t0, 2)
        if res.status_code == 200:
            data = res.json()
            data["_tiempo_s"] = elapsed
            return data
        else:
            return {"error": f"HTTP {res.status_code}", "body": res.text[:300], "_tiempo_s": elapsed}
    except Exception as e:
        return {"error": str(e), "_tiempo_s": round(time.time() - t0, 2)}


# ============================================================
# EJECUCIÓN DE UN ESCENARIO EN VIVO
# ============================================================

def correr_escenario_realtime(info: dict, duracion: int, intervalo: float, todas_lecturas: list):
    nombre, perfil, esperado = info["nombre"], info["perfil"], info["esperado"]
    location_id_test = f"{LOCATION_ID}-{nombre}"

    print(f"\n{'='*70}\n  ESCENARIO: {nombre}  (esperado: {esperado})\n{'='*70}")
    print(f"  📋 {info['instruccion']}")
    try:
        input(f"  Presiona ENTER cuando el escenario esté listo frente a la cámara...")
    except KeyboardInterrupt:
        print("\n  [ABORTADO por el usuario]")
        return None

    lecturas = []
    inicio = time.time()
    n_poll = 0

    print(f"  ⏱  Midiendo durante {duracion}s (cada {intervalo}s)...")
    try:
        while time.time() - inicio < duracion:
            n_poll += 1
            enviar_sensor(perfil, location_id_test)
            resp = llamar_deteccion(location_id_test)

            nivel = resp.get("risk", {}).get("nivel", "ERROR") if "error" not in resp else "ERROR"
            score = resp.get("risk", {}).get("score", "") if "error" not in resp else ""
            n_det = resp.get("risk", {}).get("detecciones", "") if "error" not in resp else ""

            t_transcurrido = round(time.time() - inicio, 1)
            print(f"    [{t_transcurrido:>5.1f}s] poll #{n_poll}: nivel={nivel:<9} score={score}  detecciones={n_det}")

            lectura = {
                "nombre": nombre, "perfil": perfil, "esperado": esperado,
                "poll": n_poll, "t_transcurrido_s": t_transcurrido,
                "nivel": nivel, "score": score, "detecciones": n_det,
            }
            lecturas.append(lectura)
            todas_lecturas.append(lectura)

            time.sleep(intervalo)
    except KeyboardInterrupt:
        print("\n  [Escenario interrumpido, usando lecturas obtenidas hasta ahora]")

    if not lecturas:
        print("  [ERROR] No se obtuvo ninguna lectura para este escenario.")
        return None

    return lecturas


def agregar_resultado(lecturas: list, metodo: str) -> str:
    """Combina las lecturas de un escenario en un único nivel final."""
    niveles = [l["nivel"] for l in lecturas if l["nivel"] in CLASES]
    if not niveles:
        return "ERROR"

    if metodo == "max":
        return max(niveles, key=lambda n: NIVEL_ORDEN[n])
    elif metodo == "mayoria":
        return Counter(niveles).most_common(1)[0][0]
    elif metodo == "ultimo":
        return niveles[-1]
    return "ERROR"


# ============================================================
# MÉTRICAS Y EXPORTACIÓN (igual que en validation_system.py)
# ============================================================

def calcular_metricas(resultados):
    validos = [r for r in resultados if r["detectado"] in CLASES and r["esperado"] in CLASES]
    ignorados = len(resultados) - len(validos)

    matriz = defaultdict(lambda: defaultdict(int))
    for r in validos:
        matriz[r["esperado"]][r["detectado"]] += 1

    print(f"\n{'='*70}\n  MATRIZ DE CONFUSIÓN  (filas = esperado, columnas = detectado)\n{'='*70}")
    header = "REAL \\ PRED".ljust(14) + "".join(c.ljust(11) for c in CLASES)
    print(header)
    for real in CLASES:
        fila = real.ljust(14) + "".join(str(matriz[real][pred]).ljust(11) for pred in CLASES)
        print(fila)

    print(f"\n{'='*70}\n  MÉTRICAS POR CLASE\n{'='*70}")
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
        print(f"  ⚠ {ignorados} escenario(s) ignorados en las métricas.")
    print(f"{'='*70}\n")
    return matriz, accuracy


def exportar_csv(resultados, matriz, todas_lecturas):
    os.makedirs(RESULTS_DIR, exist_ok=True)
    ts = datetime.now().strftime("%Y%m%d_%H%M%S")

    ruta_resumen = os.path.join(RESULTS_DIR, f"resumen_{ts}.csv")
    with open(ruta_resumen, "w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=["nombre", "perfil", "esperado", "detectado", "match"])
        writer.writeheader()
        writer.writerows(resultados)

    ruta_lecturas = os.path.join(RESULTS_DIR, f"lecturas_detalladas_{ts}.csv")
    with open(ruta_lecturas, "w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=["nombre", "perfil", "esperado", "poll", "t_transcurrido_s", "nivel", "score", "detecciones"])
        writer.writeheader()
        writer.writerows(todas_lecturas)

    ruta_matriz = os.path.join(RESULTS_DIR, f"matriz_confusion_{ts}.csv")
    with open(ruta_matriz, "w", newline="", encoding="utf-8") as f:
        writer = csv.writer(f)
        writer.writerow(["REAL \\ PRED"] + CLASES)
        for real in CLASES:
            writer.writerow([real] + [matriz[real][pred] for pred in CLASES])

    print(f"  📄 Resumen por escenario:     {ruta_resumen}")
    print(f"  📄 Todas las lecturas (raw):  {ruta_lecturas}")
    print(f"  📄 Matriz de confusión:       {ruta_matriz}")


# ============================================================
# MAIN
# ============================================================

def main():
    parser = argparse.ArgumentParser(description="Validación en tiempo real con cámara IP Webcam")
    parser.add_argument("--duracion", type=int, default=50, help="Segundos a medir por escenario (default 20)")
    parser.add_argument("--intervalo", type=float, default=2.0, help="Segundos entre cada consulta a la API (default 2)")
    parser.add_argument("--agregacion", choices=["max", "mayoria", "ultimo"], default="max",
                         help="Cómo combinar las lecturas de un escenario en un solo nivel (default: max)")
    parser.add_argument("--solo", type=str, default=None, help="Nombre de un solo escenario a correr")
    args = parser.parse_args()

    escenarios = ESCENARIOS
    if args.solo:
        escenarios = [e for e in ESCENARIOS if e["nombre"] == args.solo]
        if not escenarios:
            print(f"  [ERROR] No existe un escenario llamado '{args.solo}'")
            return

    print("\n" + "=" * 70)
    print("  VALIDACIÓN EN TIEMPO REAL — Cámara IP Webcam")
    print("=" * 70)
    print(f"  Stream URL   : {IP_WEBCAM_URL}")
    print(f"  Escenarios   : {len(escenarios)}")
    print(f"  Duración c/u : {args.duracion}s  (cada {args.intervalo}s)")
    print(f"  Agregación   : {args.agregacion}")
    print("\n  ⚠️  Recuerda: haz las pruebas de fuego real en un lugar seguro,")
    print("      con extintor a mano y bajo supervisión.\n")

    resultados = []
    todas_lecturas = []

    for info in escenarios:
        lecturas = correr_escenario_realtime(info, args.duracion, args.intervalo, todas_lecturas)
        if lecturas is None:
            resultados.append({
                "nombre": info["nombre"], "perfil": info["perfil"], "esperado": info["esperado"],
                "detectado": "SIN_LECTURAS", "match": False,
            })
            continue

        nivel_final = agregar_resultado(lecturas, args.agregacion)
        match = nivel_final == info["esperado"]
        print(f"\n  → Nivel final ({args.agregacion}): {nivel_final}  |  Esperado: {info['esperado']}  |  {'✓ CORRECTO' if match else '✗ INCORRECTO'}")

        resultados.append({
            "nombre": info["nombre"], "perfil": info["perfil"], "esperado": info["esperado"],
            "detectado": nivel_final, "match": match,
        })

    if not resultados:
        print("\n  No se obtuvieron resultados.")
        return

    matriz, accuracy = calcular_metricas(resultados)
    exportar_csv(resultados, matriz, todas_lecturas)
    print("Validación en tiempo real completada.")


if __name__ == "__main__":
    main()