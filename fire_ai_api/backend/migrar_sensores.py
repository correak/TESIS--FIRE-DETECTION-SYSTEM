"""
Migración de una sola vez.

Qué hace:
 1. sensores_registrados: pasa `tipo` a MAYÚSCULAS y borra duplicados
    (misma location_id + mismo tipo), conservando el más antiguo.
 2. dispositivos_iot: normaliza `tipo` a minúsculas y `sensores` a
    MAYÚSCULAS sin repetidos.
 3. Asocia al ESP32 de cada location_id los sensores que estaban
    registrados pero quedaron fuera del dispositivo.
 4. Crea el índice único (location_id, tipo) en sensores_registrados.

Uso (desde la raíz del proyecto, donde está la carpeta `app`):
    python -m scripts.migrar_sensores      # si lo guardas en scripts/
    # o simplemente:  python migrar_sensores.py

Haz un respaldo de la base de datos ANTES de ejecutarlo.
"""
import asyncio

from app.database.mongo import db


async def main():
    # ── 1. sensores_registrados ──
    docs = await db.sensores_registrados.find({}).sort("fecha_registro", 1).to_list(None)
    vistos: dict = {}
    borrar = []
    actualizados = 0

    for d in docs:
        tipo = (d.get("tipo") or "").strip().upper()
        if not tipo:
            continue
        clave = (d.get("location_id"), tipo)
        if clave in vistos:
            borrar.append(d["_id"])          # duplicado: se elimina
            continue
        vistos[clave] = d["_id"]
        if d.get("tipo") != tipo:
            await db.sensores_registrados.update_one(
                {"_id": d["_id"]}, {"$set": {"tipo": tipo}}
            )
            actualizados += 1

    if borrar:
        await db.sensores_registrados.delete_many({"_id": {"$in": borrar}})
    print(f"[1] sensores_registrados: {actualizados} normalizados, {len(borrar)} duplicados eliminados")

    # ── 2. dispositivos_iot ──
    n_disp = 0
    async for d in db.dispositivos_iot.find({}):
        sensores = list(dict.fromkeys(
            s.strip().upper() for s in (d.get("sensores") or []) if s and s.strip()
        ))
        tipo = (d.get("tipo") or "esp32").lower()
        await db.dispositivos_iot.update_one(
            {"_id": d["_id"]}, {"$set": {"sensores": sensores, "tipo": tipo}}
        )
        n_disp += 1
    print(f"[2] dispositivos_iot: {n_disp} normalizados")

    # ── 3. Asociar sensores registrados al ESP32 de su ubicación ──
    asociados = 0
    for (location_id, tipo) in vistos:
        res = await db.dispositivos_iot.update_one(
            {"location_id": location_id, "tipo": "esp32"},
            {"$addToSet": {"sensores": tipo}},
        )
        if res.modified_count:
            asociados += 1
    print(f"[3] {asociados} sensores añadidos a su dispositivo")

    # ── 4. Índice único ──
    await db.sensores_registrados.create_index(
        [("location_id", 1), ("tipo", 1)], unique=True
    )
    print("[4] Índice único (location_id, tipo) creado")


if __name__ == "__main__":
    asyncio.run(main())