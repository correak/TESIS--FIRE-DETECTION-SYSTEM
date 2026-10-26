import ipaddress
import requests
from fastapi import APIRouter, HTTPException
from fastapi.responses import Response, StreamingResponse

router = APIRouter(prefix="/cam", tags=["proxy-camaras"])


def check(ip: str):
    try:
        if not ipaddress.ip_address(ip).is_private:
            raise HTTPException(status_code=403, detail="IP no permitida")
    except ValueError:
        raise HTTPException(status_code=400, detail="IP inválida")


@router.get("/{ip}/shot.jpg")
def shot(ip: str):
    check(ip)
    try:
        r = requests.get(f"http://{ip}:8080/shot.jpg", timeout=5)
    except requests.RequestException:
        raise HTTPException(status_code=502, detail="Cámara no responde")
    return Response(r.content, media_type="image/jpeg",
                    headers={"Cache-Control": "no-store"})


@router.get("/{ip}/video")
def video(ip: str):
    check(ip)
    try:
        r = requests.get(f"http://{ip}:8080/video", stream=True, timeout=10)
    except requests.RequestException:
        raise HTTPException(status_code=502, detail="Cámara no responde")
    return StreamingResponse(
        r.iter_content(4096),
        media_type=r.headers.get("Content-Type", "multipart/x-mixed-replace"),
    )