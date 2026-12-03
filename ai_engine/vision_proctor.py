"""
Real-Time Computer Vision Proctoring Engine
Combines YOLOv8 (ultralytics) for anti-cheating object detection (mobile phones,
multiple persons, books/laptops) with OpenCV + MediaPipe FaceMesh for eye contact
and head-pose estimation.
"""

import base64
from typing import Any, Dict, List

import numpy as np

try:
    import cv2
except ImportError:
    cv2 = None

try:
    import mediapipe as mp
except ImportError:
    mp = None

try:
    from ultralytics import YOLO
except ImportError:
    YOLO = None


PROCTOR_TARGET_CLASSES = {"person", "cell phone", "book", "laptop"}


class YOLOProctorEngine:
    def __init__(self, model_weights: str = "yolov8n.pt"):
        self.model_weights = model_weights
        self._yolo = None
        self._face_mesh = None
        self._hog = None

    @property
    def yolo(self):
        if self._yolo is None and YOLO is not None:
            self._yolo = YOLO(self.model_weights)
        return self._yolo

    @property
    def face_mesh(self):
        if self._face_mesh is None and mp is not None and hasattr(mp, "solutions"):
            self._face_mesh = mp.solutions.face_mesh.FaceMesh(
                static_image_mode=True,
                max_num_faces=2,
                refine_landmarks=True,
                min_detection_confidence=0.5
            )
        return self._face_mesh

    @property
    def hog(self):
        if self._hog is None and cv2 is not None:
            hog = cv2.HOGDescriptor()
            hog.setSVMDetector(cv2.HOGDescriptor_getDefaultPeopleDetector())
            self._hog = hog
        return self._hog

    def decode_base64_frame(self, image_b64: str):
        if cv2 is None or not image_b64:
            return None
        payload = image_b64.split(",", 1)[1] if "," in image_b64 else image_b64
        raw = base64.b64decode(payload)
        arr = np.frombuffer(raw, dtype=np.uint8)
        return cv2.imdecode(arr, cv2.IMREAD_COLOR)

    def analyze_frame(self, image_b64: str) -> Dict[str, Any]:
        if cv2 is None:
            return {
                "available": False,
                "engine": "unavailable",
                "reason": "opencv-python is not installed"
            }

        frame = self.decode_base64_frame(image_b64)
        if frame is None:
            return {
                "available": False,
                "engine": "invalid-frame",
                "reason": "Could not decode image frame"
            }

        detected_objects: List[Dict[str, Any]] = []
        persons_count = 0
        phone_detected = False
        engine_used = "opencv-hog"

        # 1. Object Detection via YOLOv8 (preferred) or OpenCV HOG fallback
        if self.yolo is not None:
            engine_used = "yolov8"
            results = self.yolo.predict(frame, verbose=False, conf=0.38)
            for res in results:
                names = res.names or {}
                for box in res.boxes:
                    cls_id = int(box.cls[0])
                    label = str(names.get(cls_id, cls_id)).lower()
                    conf = float(box.conf[0])
                    if label in PROCTOR_TARGET_CLASSES:
                        detected_objects.append({"label": label, "confidence": round(conf, 3)})
                    if label == "person":
                        persons_count += 1
                    elif label == "cell phone":
                        phone_detected = True
        elif self.hog is not None:
            rects, _ = self.hog.detectMultiScale(frame, winStride=(8, 8), padding=(16, 16), scale=1.05)
            persons_count = int(len(rects))
            if persons_count > 0:
                detected_objects.append({"label": "person", "confidence": 0.7})

        # 2. Eye-Contact & Head-Pose Check via MediaPipe FaceMesh
        eye_contact_score = 85.0
        face_detected = persons_count > 0
        looking_away = False

        if self.face_mesh is not None:
            rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
            mesh_res = self.face_mesh.process(rgb)
            if mesh_res.multi_face_landmarks:
                face_detected = True
                persons_count = max(persons_count, len(mesh_res.multi_face_landmarks))
                lm = mesh_res.multi_face_landmarks[0].landmark
                # Nose tip (1) vs left/right cheek edges (234, 454) for horizontal yaw
                nose_x = lm[1].x
                left_x = lm[234].x
                right_x = lm[454].x
                span = max(0.001, abs(right_x - left_x))
                center_ratio = (nose_x - min(left_x, right_x)) / span
                yaw_deviation = abs(center_ratio - 0.5) * 2.0  # 0 = centered, 1 = turned away
                eye_contact_score = round(max(15.0, min(100.0, 100.0 - yaw_deviation * 75.0)), 1)
                looking_away = eye_contact_score < 55.0
            else:
                face_detected = False
                eye_contact_score = 0.0

        return {
            "available": True,
            "engine": f"{engine_used}+mediapipe" if self.face_mesh is not None else engine_used,
            "personsCount": persons_count,
            "multiPersonDetected": persons_count > 1,
            "phoneDetected": phone_detected,
            "faceDetected": face_detected,
            "lookingAway": looking_away,
            "eyeContactScore": eye_contact_score,
            "detectedObjects": detected_objects
        }
