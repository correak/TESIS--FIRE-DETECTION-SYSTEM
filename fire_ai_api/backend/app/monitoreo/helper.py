import os
from urllib.parse import urlparse
from datetime import datetime, timezone
from dotenv import load_dotenv
from fastapi import Request

load_dotenv()

UMBRAL_ONLINE_SEG = 30

def _host_port(url_stream: str | None):
    u = (url_stream or "").strip()
    if not u:
        return None, None
    if not u.lower().startswith(("http://", "https://")):
        u = f"http://{u}"
    p = urlparse(u)
    return p.hostname, p.port or 8080

def _base_publica(request: Request | None) -> str:
    env = os.getenv("PUBLIC_BASE_URL", "").rstrip("/")
    if env:
        return env
    if request is not None:
        proto = request.headers.get("x-forwarded-proto", request.url.scheme)
        host = request.headers.get("x-forwarded-host") or request.headers.get("host")
        if host:
            return f"{proto.split(',')[0].strip()}://{host.split(',')[0].strip()}"
    return ""

def con_proxy(cam: dict, request: Request | None = None) -> dict:
    host, port = _host_port(cam.get("url_stream"))
    base_publica = _base_publica(request)
    if host and base_publica:
        base = f"{base_publica}/cam/{host}"
        cam["video_url"] = f"{base}/video?port={port}"
        cam["snapshot_url"] = f"{base}/shot.jpg?port={port}"
    return cam

def url_frame_interna(cam: dict) -> str | None:
    host, port = _host_port(cam.get("url_stream"))
    base = os.getenv("PUBLIC_BASE_URL", "").rstrip("/") or "http://127.0.0.1:8000"
    return f"{base}/cam/{host}/shot.jpg?port={port}" if host else None

def _aware(ts):
    if ts and ts.tzinfo is None:
        return ts.replace(tzinfo=timezone.utc)
    return ts

def referencia_conexion(c: dict, ultima_deteccion):
    if c.get("url_stream"):
        return _aware(c.get("ultimo_ping"))
    return _aware(ultima_deteccion)

def esta_online(ref, ahora=None) -> bool:
    ahora = ahora or datetime.now(timezone.utc)
    return ref is not None and (ahora - ref).total_seconds() < UMBRAL_ONLINE_SEG