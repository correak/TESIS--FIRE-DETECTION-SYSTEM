import onnxruntime as ort
import numpy as np
import cv2
from pathlib import Path

BASE = Path(__file__).parent

class YOLOOnnxDetector:
    def __init__(self, model_path: str, conf_threshold: float = 0.4):
        self.session = ort.InferenceSession(
            str(model_path), providers=["CPUExecutionProvider"])
        self.input_name = self.session.get_inputs()[0].name
        self.conf_threshold = conf_threshold

 # preprocesamiento de imagen para adaptarla al formato de entrada del modelo
    def preprocess(self, frame: np.ndarray) -> np.ndarray:
        img = cv2.resize(frame, (640, 640))
        img = cv2.cvtColor(img, cv2.COLOR_BGR2RGB).astype(np.float32) / 255.0
        img = np.transpose(img, (2, 0, 1))
        return np.expand_dims(img, axis=0)

# postprocesamiento de las salidas del modelo para obtener cajas, puntuaciones y clases detectadas
    def predict(self, frame: np.ndarray) -> list[dict]:
        h, w = frame.shape[:2]
        outputs = self.session.run(
            None, {self.input_name: self.preprocess(frame)})
        preds = outputs[0][0].T
        results = []

        for pred in preds:
            x, y, bw, bh = pred[:4]
            class_scores = pred[4:]
            class_id = int(np.argmax(class_scores))
            confidence = float(class_scores[class_id])

            umbral = 0.4 if class_id == 1 else 0.6  # humo más sensible
            if confidence < umbral:
                continue

            x1 = int((x - bw / 2) * w / 640)
            y1 = int((y - bh / 2) * h / 640)
            x2 = int((x + bw / 2) * w / 640)
            y2 = int((y + bh / 2) * h / 640)

            results.append({
                "box":        [x1, y1, x2, y2],
                "confidence": round(confidence, 3),
                "class_id":   class_id
            })

        # eliminar cajas duplicadas
        if not results:
            return []

        boxes = [[d["box"][0], d["box"][1], d["box"][2]-d["box"]
                  [0], d["box"][3]-d["box"][1]] for d in results]
        scores = [d["confidence"] for d in results]
        indices = cv2.dnn.NMSBoxes(
            boxes, scores, self.conf_threshold, nms_threshold=0.4)

        if len(indices) == 0:
            return []

        return [results[i] for i in indices.flatten()]


# el umbral esta en 0.6 para reducir falsos positivos en este caso 
rgb_detector = YOLOOnnxDetector(
    BASE / "models" / "rgb_best.onnx", conf_threshold=0.6)

thermal_detector = YOLOOnnxDetector(
    BASE / "models" / "thermal_best.onnx", conf_threshold=0.6)
