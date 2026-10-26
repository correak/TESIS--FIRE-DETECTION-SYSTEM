import asyncio
import httpx
from datetime import datetime, timezone
from app.database.mongo import db

INTERVALO_SEG = 5


def _base_url(url: str) -> str:
    u = url.strip()
    if not u.lower().startswith(("http://", "https://")):
        u = f"http://{u}"
    u = u.rstrip("/")
    if u.endswith("/video"):
        u = u[: -len("/video")]
    return u


async def _probar(client: httpx.AsyncClient, cam: dict) -> bool:
    try:
        r = await client.get(f"{_base_url(cam['url_stream'])}/shot.jpg", timeout=4)
        return r.status_code == 200
    except Exception:
        return False


async def vigilar_camaras():
    async with httpx.AsyncClient() as client:
        while True:
            try:
                cams = await db.cameras.find(
                    {"url_stream": {"$nin": [None, ""]}}
                ).to_list(None)

                resultados = await asyncio.gather(*[_probar(client, c) for c in cams])
                ahora = datetime.now(timezone.utc)

                for cam, ok in zip(cams, resultados):
                    if ok:
                        await db.cameras.update_one(
                            {"_id": cam["_id"]}, {"$set": {"ultimo_ping": ahora}}
                        )
            except Exception as e:
                print(f"[WATCHER] error: {e}")
            await asyncio.sleep(INTERVALO_SEG)