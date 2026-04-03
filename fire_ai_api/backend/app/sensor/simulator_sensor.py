import asyncio
import random
from datetime import datetime
from app.database.mongo import db 
from app.alert.alerts_service import disparar_alerta_hibrida

async def simulate_sensor_data():
    print("Simulador de Sensores iniciado...")
    
    TELEFONO_DESTINO = "926358624" 
    location_ids = ["TORRES-LIMA-01"] 
    
    while True:
        for loc_id in location_ids:
            for tipo in ["humo", "gas", "temperatura"]:
                # generamos valores casi realistas para cada tipo de sensor
                if tipo == "temperatura":
                    # rango 20-30°C, rango de alerta: > 50°C
                    valor = round(random.uniform(22.0, 65.0), 2)
                else:
                    valor = round(random.uniform(10.0, 85.0), 2)

                lectura = {
                    "location_id": loc_id,
                    "sensor_type": tipo,
                    "valor": valor,
                    "fecha": datetime.now()
                }
                
                try:
                    # guardando la lectura en MongoDB
                    await db.sensores.insert_one(lectura)
                    print(f"#[{tipo.upper()}] enviado: {valor}")

                    # definimos umbrales críticos para cada sensor
                    es_critico = False
                    
                    if tipo == "humo" and valor > 60:
                        es_critico = True
                    elif tipo == "gas" and valor > 60:
                        es_critico = True
                    elif tipo == "temperatura" and valor > 50: # umbral de calor extremo
                        es_critico = True

                    if es_critico:
                        print(f"¡¡¡¡¡¡ALERTA! {tipo.upper()} crítico ({valor}). Registrando...")
                        # Eguardamos el dato en la colleccion 'alertas_enviadas' para que aparezca en tu React
                        await disparar_alerta_hibrida(TELEFONO_DESTINO, tipo, valor)

                except Exception as e:
                    print(f"Error: {e}")
        
        print("--- Esperando 5 segundos para la siguiente ronda ---")
        await asyncio.sleep(5)