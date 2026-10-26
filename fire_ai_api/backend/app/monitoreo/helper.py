# app/helper.py
import os
from urllib.parse import urlparse

from dotenv import load_dotenv

load_dotenv()


def _host(url_stream: str | None) -> str | None:
    u = (url_stream or "").strip()
    if not u:
        return None
    if not u.lower().startswith(("http://", "https://")):
        u = f"http://{u}"
    return urlparse(u).hostname


def con_proxy(cam: dict) -> dict:
    # Se lee en cada llamada, así toma el valor actual del .env
    base_publica = os.getenv("PUBLIC_BASE_URL", "").rstrip("/")
    host = _host(cam.get("url_stream"))
    if host and base_publica:
        base = f"{base_publica}/cam/{host}"
        cam["video_url"] = f"{base}/video"
        cam["snapshot_url"] = f"{base}/shot.jpg"
    return cam