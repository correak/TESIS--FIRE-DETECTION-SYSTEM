"""
excel_logger.py
Consulta el historial del backend FastAPI (GET /sensores/historial/{location_id})
y va guardando los datos nuevos en un Excel, hasta que se presione Ctrl+C.

Requisitos:
    pip install httpx openpyxl
"""

import sys
import time
from datetime import datetime

import httpx
from openpyxl import Workbook
from openpyxl.utils import get_column_letter

BACKEND_URL_TEMPLATE = "http://127.0.0.1:8000/sensores/historial/{location_id}"
POLL_INTERVAL_DEFAULT = 5  # segundos entre consultas
LIMITE_HISTORIAL = 60      # cuántos registros trae cada consulta

COLUMNAS = [
    "timestamp", "location_id", "humo", "gas", "temperatura",
    "aire", "humedad", "co", "nivel_esp32", "nivel",
]


def pedir_datos_iniciales():
    nombre = input("Nombre del archivo Excel (sin .xlsx) [datos_sensores]: ").strip()
    if not nombre:
        nombre = "datos_sensores"
    if not nombre.lower().endswith(".xlsx"):
        nombre += ".xlsx"

    location_id = input("Location ID a monitorear [TORRES-LIMA-01-402]: ").strip()
    if not location_id:
        location_id = "TORRES-LIMA-01-402"

    intervalo_str = input(f"Intervalo de consulta en segundos [{POLL_INTERVAL_DEFAULT}]: ").strip()
    intervalo = int(intervalo_str) if intervalo_str else POLL_INTERVAL_DEFAULT

    return nombre, location_id, intervalo


def crear_libro():
    wb = Workbook()
    ws = wb.active
    ws.title = "Sensores"
    ws.append(COLUMNAS)
    for i, _ in enumerate(COLUMNAS, start=1):
        ws.column_dimensions[get_column_letter(i)].width = 18
    return wb, ws


def guardar_libro(wb, nombre_archivo):
    try:
        wb.save(nombre_archivo)
    except PermissionError:
        print(f"⚠ No se pudo guardar '{nombre_archivo}' "
              f"(¿está abierto en Excel? ciérralo e intento de nuevo en el próximo ciclo).")


def main():
    nombre_archivo, location_id, intervalo = pedir_datos_iniciales()
    url = BACKEND_URL_TEMPLATE.format(location_id=location_id)

    wb, ws = crear_libro()
    vistos = set()
    total_guardados = 0

    print(f"\nEscuchando datos de '{location_id}' cada {intervalo}s...")
    print(f"Guardando en: {nombre_archivo}")
    print("Presiona Ctrl+C para detener y guardar.\n")

    try:
        with httpx.Client(timeout=10.0) as client:
            while True:
                try:
                    res = client.get(url, params={"limite": LIMITE_HISTORIAL})
                    res.raise_for_status()
                    docs = res.json()

                    if isinstance(docs, dict):
                        # backend devolvió algo como {"msg": "Sin datos"}
                        docs = []

                    nuevos = 0
                    for doc in docs:
                        clave = doc.get("_id") or doc.get("timestamp")
                        if clave is None or clave in vistos:
                            continue
                        vistos.add(clave)

                        fila = [doc.get(col, "") for col in COLUMNAS]
                        ws.append(fila)
                        nuevos += 1
                        total_guardados += 1

                    if nuevos:
                        guardar_libro(wb, nombre_archivo)
                        hora = datetime.now().strftime("%H:%M:%S")
                        print(f"[{hora}] +{nuevos} fila(s) nuevas · total={total_guardados}")

                except httpx.HTTPError as e:
                    print(f"[ERROR] No se pudo consultar el backend: {e}")

                time.sleep(intervalo)

    except KeyboardInterrupt:
        print("\n\nCtrl+C detectado. Guardando y cerrando...")
        guardar_libro(wb, nombre_archivo)
        print(f"✓ Listo. {total_guardados} filas guardadas en '{nombre_archivo}'.")
        sys.exit(0)


if __name__ == "__main__":
    main()