import cv2
import base64
import os
import subprocess
import tempfile
import asyncio
from datetime import datetime, timezone
from app.database.mongo import db
import threading

COLORS = {0: (0, 0, 220), 1: (180, 180, 180)}


class VideoRecorder:
    def __init__(self):
        self._sessions: dict[str, dict] = {}

    def _draw_boxes(self, frame, detecciones):
        for d in detecciones:
            x1, y1, x2, y2 = [int(v) for v in d["box"]]
            cls   = d.get("class_id", 0)
            conf  = d.get("confidence", 0)
            color = COLORS.get(cls, (255, 255, 255))
            label = f"{'FIRE' if cls == 0 else 'SMOKE'} {conf*100:.0f}%"
            cv2.rectangle(frame, (x1, y1), (x2, y2), color, 2)
            (tw, th), _ = cv2.getTextSize(label, cv2.FONT_HERSHEY_SIMPLEX, 0.55, 1)
            cv2.rectangle(frame, (x1, y1 - th - 6), (x1 + tw + 4, y1), color, -1)
            cv2.putText(frame, label, (x1 + 2, y1 - 4),
                        cv2.FONT_HERSHEY_SIMPLEX, 0.55, (255, 255, 255), 1, cv2.LINE_AA)
        return frame

    def _grabar_stream(self, location_id: str, stream_url: str):
        cap = cv2.VideoCapture(stream_url)
        print(f"[RECORDER THREAD] Iniciando captura directa: {stream_url}")
        while location_id in self._sessions and self._sessions[location_id].get("active", True):
            ret, frame = cap.read()
            if ret:
                detecciones = self._sessions[location_id].get("last_detecciones", [])
                annotated = self._draw_boxes(frame.copy(), detecciones)
                self._sessions[location_id]["writer"].write(annotated)
                self._sessions[location_id]["frames"] += 1
        cap.release()
        print(f"[RECORDER THREAD] Captura terminada: {location_id}")

    def start(self, location_id: str, frame_shape: tuple, stream_url: str = None):
        if location_id in self._sessions:
            return

        h, w   = frame_shape[:2]
        fourcc = cv2.VideoWriter_fourcc(*"XVID")
        path   = os.path.join(
            tempfile.gettempdir(),
            f"evidencia_{location_id}_{datetime.now(timezone.utc).strftime('%H%M%S')}.avi"
        )
        writer = cv2.VideoWriter(path, fourcc, 10.0, (w, h))

        self._sessions[location_id] = {
            "writer":           writer,
            "path":             path,
            "frames":           0,
            "started_at":       datetime.now(timezone.utc),
            "active":           True,
            "stream_url":       stream_url,
            "last_detecciones": [],
        }

        if stream_url:
            thread = threading.Thread(
                target=self._grabar_stream,
                args=(location_id, stream_url),
                daemon=True
            )
            thread.start()
            print(f"[RECORDER] Thread iniciado para: {location_id}")

    def write(self, location_id: str, frame, detecciones: list):
        if location_id not in self._sessions:
            return
        if detecciones:
            self._sessions[location_id]["last_detecciones"] = detecciones
        if self._sessions[location_id].get("stream_url"):
            return  
        annotated = self._draw_boxes(frame.copy(), detecciones)
        self._sessions[location_id]["writer"].write(annotated)
        self._sessions[location_id]["frames"] += 1

    async def stop_and_save(self, location_id: str, user_id, nivel: str, score: float, camera_id: str = ""):
        if location_id not in self._sessions:
            print(f"[RECORDER] No hay sesión para {location_id}")
            return

        self._sessions[location_id]["active"] = False
        await asyncio.sleep(0.5)  # espera que el thread termine sin bloquear el event loop

        session = self._sessions.pop(location_id)
        session["writer"].release()

        avi_path = session["path"]
        mp4_path = avi_path.replace(".avi", ".mp4")

        print(f"[RECORDER] AVI: {avi_path}")
        print(f"[RECORDER] AVI existe: {os.path.exists(avi_path)}")
        print(f"[RECORDER] Frames grabados: {session['frames']}")

        if session["frames"] == 0:
            print(f"[RECORDER] Sin frames, cancelando guardado")
            if os.path.exists(avi_path):
                os.remove(avi_path)
            return

        result = subprocess.run([
            "ffmpeg", "-i", avi_path,
            "-c:v", "libx264",
            "-preset", "ultrafast",
            "-crf", "28",
            "-vf", "scale=640:-2",
            "-r", "10",
            "-movflags", "+faststart",
            "-y", mp4_path
        ], capture_output=True)

        print(f"[FFMPEG] returncode: {result.returncode}")
        if result.returncode != 0:
            print(f"[FFMPEG] error: {result.stderr.decode()}")
            if os.path.exists(avi_path):
                os.remove(avi_path)
            return

        if not os.path.exists(mp4_path):
            print(f"[RECORDER] MP4 no se generó")
            return

        if os.path.exists(avi_path):
            os.remove(avi_path)

        with open(mp4_path, "rb") as f:
            video_b64 = base64.b64encode(f.read()).decode()

        os.remove(mp4_path)

        await db.evidencias_video.insert_one({
            "user_id":         user_id,
            "location_id":     location_id,
            "camera_id":       camera_id,
            "nivel":           nivel,
            "score":           score,
            "duracion_frames": session["frames"],
            "started_at":      session["started_at"],
            "ended_at":        datetime.now(timezone.utc),
            "video_b64":       video_b64,
        })
        print(f"[RECORDER] Video guardado en MongoDB: {location_id}")

    def is_recording(self, location_id: str) -> bool:
        return location_id in self._sessions


recorder = VideoRecorder()