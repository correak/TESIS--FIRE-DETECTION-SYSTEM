import ipaddress
import httpx
from fastapi import APIRouter, HTTPException, Query, Request
from fastapi.responses import Response, StreamingResponse

router = APIRouter(prefix="/cam", tags=["proxy-camaras"])

def check(ip: str, port: int):
    try:
        if not ipaddress.ip_address(ip).is_private:
            raise HTTPException(status_code=403, detail="IP no permitida")
    except ValueError:
        raise HTTPException(status_code=400, detail="IP inválida")
    if not (1 <= port <= 65535):
        raise HTTPException(status_code=400, detail="Puerto inválido")


@router.get("/{ip}/shot.jpg")
async def shot(ip: str, port: int = Query(8080)):
    check(ip, port)
    try:
        async with httpx.AsyncClient(timeout=5) as client:
            r = await client.get(f"http://{ip}:{port}/shot.jpg")
    except httpx.HTTPError:
        raise HTTPException(status_code=502, detail="Cámara no responde")
    return Response(r.content, media_type="image/jpeg",
                    headers={"Cache-Control": "no-store"})


@router.get("/{ip}/video")
async def video(ip: str, request: Request, port: int = Query(8080)):
    check(ip, port)
    client = httpx.AsyncClient(timeout=httpx.Timeout(10, read=None))
    try:
        req = client.build_request("GET", f"http://{ip}:{port}/video")
        r = await client.send(req, stream=True)
    except httpx.HTTPError:
        await client.aclose()
        raise HTTPException(status_code=502, detail="Cámara no responde")

    async def gen():
        try:
            async for chunk in r.aiter_raw(4096):
                if await request.is_disconnected():
                    break
                yield chunk
        finally:
            await r.aclose()
            await client.aclose()

    return StreamingResponse(
        gen(),
        media_type=r.headers.get("content-type", "multipart/x-mixed-replace"),
        headers={"Cache-Control": "no-store"},
    )