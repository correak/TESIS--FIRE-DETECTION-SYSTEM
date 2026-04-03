from ultralytics import YOLO

##carga el modelo base YOLOv8n
model = YOLO("yolov8n.pt")

model.train(
    data="../data.yaml",  # ruta
    epochs=50,
    imgsz=640,
    batch=16,
    name="fire_detection"
)