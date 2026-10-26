"""
Extractor de frames — diagnóstico visual SIN necesitar GUI de OpenCV
======================================================================
Guarda como imágenes JPG varios frames de cada video, para que puedas
abrirlos con el visor de fotos normal de Windows y confirmar a simple
vista si el fuego/humo es visible o no.

No usa cv2.imshow, así que funciona aunque tu instalación de
opencv-python no tenga soporte de GUI.

USO:
    python extraer_frames.py                      → extrae de los videos problemáticos
    python extraer_frames.py --todos              → extrae de los 20 videos
    python extraer_frames.py --solo incendio_06    → extrae de un solo video
"""

import cv2
import os
import argparse

VIDEOS_DIR = r"D:\000 Backup Disco D\Documentos\TESIS\Proyecto-tesis-program\videos_validacion"
OUTPUT_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "frames_extraidos")

# Los videos que dieron 0 detecciones en TODOS los frames probados
VIDEOS_PROBLEMATICOS = [
    "incendio_04.mp4", "incendio_05.mp4", "incendio_06.mp4",
    "incendio_07.mp4", "incendio_08.mp4", "incendio_10.mp4",
]

TODOS_LOS_VIDEOS = [
    "sin_fuego_01.mp4", "sin_fuego_02.mp4", "sin_fuego_03.mp4", "sin_fuego_04.mp4", "sin_fuego_05.mp4",
    "vela_01.mp4", "vela_02.mp4", "vela_03.mp4", "vela_04.mp4", "vela_05.mp4",
    "incendio_01.mp4", "incendio_02.mp4", "incendio_03.mp4", "incendio_04.mp4", "incendio_05.mp4",
    "incendio_06.mp4", "incendio_07.mp4", "incendio_08.mp4", "incendio_09.mp4", "incendio_10.mp4",
]


def extraer_frames(archivo: str, n: int = 6):
    ruta = os.path.join(VIDEOS_DIR, archivo)
    if not os.path.isfile(ruta):
        print(f"  [ERROR] No encontrado: {ruta}")
        return

    cap = cv2.VideoCapture(ruta)
    if not cap.isOpened():
        print(f"  [ERROR] No se pudo abrir: {ruta}")
        return

    total = int(cap.get(cv2.CAP_PROP_FRAME_COUNT)) or 1
    w = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
    h = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
    print(f"\n  {archivo}  →  {total} frames, {w}x{h}")

    nombre_base = os.path.splitext(archivo)[0]
    carpeta_video = os.path.join(OUTPUT_DIR, nombre_base)
    os.makedirs(carpeta_video, exist_ok=True)

    # n frames distribuidos en todo el video (incluyendo extremos esta vez,
    # para ver también el inicio/final por si el fuego aparece ahí)
    indices = [int(total * i / (n - 1)) for i in range(n)]
    indices = [min(i, total - 1) for i in indices]

    for idx in indices:
        cap.set(cv2.CAP_PROP_POS_FRAMES, idx)
        ret, frame = cap.read()
        if not ret:
            print(f"    [WARN] No se pudo leer frame #{idx}")
            continue
        pct = round(idx / total * 100)
        nombre_archivo = f"frame_{idx:05d}_({pct}pct).jpg"
        ruta_salida = os.path.join(carpeta_video, nombre_archivo)
        cv2.imwrite(ruta_salida, frame)
        print(f"    ✓ Guardado: {ruta_salida}")

    cap.release()


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--todos", action="store_true", help="Extrae de los 20 videos en vez de solo los problemáticos")
    parser.add_argument("--solo", type=str, default=None, help="Nombre de un solo escenario (ej: incendio_06)")
    parser.add_argument("--n", type=int, default=6, help="Cantidad de frames a extraer por video")
    args = parser.parse_args()

    if args.solo:
        videos = [f"{args.solo}.mp4"]
    elif args.todos:
        videos = TODOS_LOS_VIDEOS
    else:
        videos = VIDEOS_PROBLEMATICOS

    print(f"\nExtrayendo frames de {len(videos)} video(s) a:\n  {OUTPUT_DIR}\n")
    os.makedirs(OUTPUT_DIR, exist_ok=True)

    for v in videos:
        extraer_frames(v, args.n)

    print(f"\nListo. Abre la carpeta '{OUTPUT_DIR}' con el explorador de Windows")
    print("y revisa las imágenes de cada video para confirmar si el fuego/humo es visible.")


if __name__ == "__main__":
    main()