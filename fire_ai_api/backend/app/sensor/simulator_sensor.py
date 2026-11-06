##simulador .py ejecutar en terminal

import asyncio
import random
import httpx
import sys

sys.stdout.reconfigure(encoding='utf-8')
TOKEN = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ2ZWNpbm8uNDAyQGdtYWlsLmNvbSIsInJvbGUiOiJ1c2VyIiwiZXhwIjoxNzgzNDM5NTgyfQ.nsN-OboPEFJDnE2iC1s-o8wpKrDyqZci2Y0Ho0-C_tM"

async def simulate_sensor_data():
    print("Simulador de Sensores iniciado...")

    url = "http://127.0.0.1:8000/sensores/datos"
    location_ids = ["TORRES-LIMA-01-402"]
    escenario = "incendio" 

    iteracion = 0
    while True:
        iteracion += 1
        for loc_id in location_ids:

            if escenario == "normal":
                humo      = round(random.uniform(0, 5), 1)
                gas       = round(random.uniform(0, 10), 1)
                temp      = round(random.uniform(20, 25), 1)
                aire      = round(random.uniform(300, 400), 1)
                humedad   = round(random.uniform(40, 60), 1)
                co        = round(random.uniform(0, 5), 1)
                nivel_esp = "NORMAL"

            elif escenario == "vela":
                humo      = round(50  + iteracion * 3   + random.uniform(-5, 5), 1)
                gas       = round(80  + iteracion * 2   + random.uniform(-5, 5), 1)
                temp      = round(25  + iteracion * 0.3 + random.uniform(-1, 1), 1)
                aire      = round(500 + iteracion * 5   + random.uniform(-10, 10), 1)
                humedad   = round(55  - iteracion * 0.5 + random.uniform(-2, 2), 1)
                co        = round(10  + iteracion       + random.uniform(-2, 2), 1)
                nivel_esp = "ALERTA"

            elif escenario == "humo":
                humo      = round(300 + random.uniform(-30, 30), 1)
                gas       = round(50  + random.uniform(-10, 10), 1)
                temp      = round(24  + random.uniform(-1, 1), 1)
                aire      = round(800 + random.uniform(-50, 50), 1)
                humedad   = round(70  + random.uniform(-5, 5), 1)
                co        = round(30  + random.uniform(-5, 5), 1)
                nivel_esp = "ALERTA"

            elif escenario == "incendio":
                humo      = round(600 + iteracion * 10 + random.uniform(-20, 20), 1)
                gas       = round(500 + iteracion * 8  + random.uniform(-20, 20), 1)
                temp      = round(60  + iteracion * 2  + random.uniform(-2, 2), 1)
                aire      = round(1500 + iteracion * 20 + random.uniform(-50, 50), 1)
                humedad   = round(80  + iteracion * 0.5 + random.uniform(-3, 3), 1)
                co        = round(100 + iteracion * 5  + random.uniform(-10, 10), 1)
                nivel_esp = "PELIGRO"

            elif escenario == "ciclo":
                if (iteracion // 10) % 2 == 0:
                    humo      = round(600 + random.uniform(-20, 20), 1)
                    gas       = round(500 + random.uniform(-20, 20), 1)
                    temp      = round(80  + random.uniform(-2, 2), 1)
                    aire      = round(1500 + random.uniform(-50, 50), 1)
                    humedad   = round(80  + random.uniform(-3, 3), 1)
                    co        = round(100 + random.uniform(-10, 10), 1)
                    nivel_esp = "PELIGRO"
                else:
                    humo      = round(random.uniform(0, 5), 1)
                    gas       = round(random.uniform(0, 10), 1)
                    temp      = round(random.uniform(20, 25), 1)
                    aire      = round(random.uniform(300, 400), 1)
                    humedad   = round(random.uniform(40, 60), 1)
                    co        = round(random.uniform(0, 5), 1)
                    nivel_esp = "NORMAL"

            else:
                humo      = 0.0
                gas       = 0.0
                temp      = 20.0
                aire      = 300.0
                humedad   = 50.0
                co        = 0.0
                nivel_esp = "NORMAL"

            data = {
                "location_id": loc_id,
                "humo":        humo,
                "gas":         gas,
                "temperatura": temp,
                "aire":        aire,
                "humedad":     humedad,
                "co":          co,
                "nivel_esp32": nivel_esp,
            }

            try:
                async with httpx.AsyncClient(timeout=30.0) as client:
                    res = await client.post(
                        url,
                        json=data,
                        headers={"Authorization": f"Bearer {TOKEN}"}
                    )
                    nivel = res.json().get("nivel", "?")
                    fase = " INCENDIO" if nivel_esp == "PELIGRO" else " NORMAL"
                    print(f"[{escenario.upper()}] {fase} · humo={humo} gas={gas} temp={temp}°C co={co} → {nivel}")
            except httpx.ReadTimeout:
                print(f"[TIMEOUT] Backend tardó más de 30s — continuando...")
            except Exception as e:
                print(f"Error: {e}")
                import traceback
                traceback.print_exc()

        print(f"--- iteración {iteracion} · esperando 2s ---")
        await asyncio.sleep(15)

if __name__ == "__main__":
    asyncio.run(simulate_sensor_data())