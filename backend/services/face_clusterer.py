"""Face detection + DBSCAN clustering."""

import asyncio
import uuid
from pathlib import Path

import numpy as np
from sklearn.cluster import DBSCAN

try:
    import face_recognition
    HAS_FACE_RECOGNITION = True
except ImportError:
    HAS_FACE_RECOGNITION = False

from backend.config import DBSCAN_EPS, DBSCAN_MIN_SAMPLES


def _detect_face_encodings_sync(path: str) -> list[np.ndarray]:
    """Return list of 128-d face encodings found in image."""
    if not HAS_FACE_RECOGNITION:
        return []
    image = face_recognition.load_image_file(path)
    return face_recognition.face_encodings(image)


async def detect_face_encodings(path: str) -> list[np.ndarray]:
    return await asyncio.to_thread(_detect_face_encodings_sync, path)


def cluster_faces(
    photo_encodings: list[tuple[str, np.ndarray]],
) -> dict[str, str]:
    """
    Given a list of (photo_id, face_encoding) tuples,
    return a mapping of photo_id -> cluster_id.

    Noise points (label -1) are excluded.
    """
    if len(photo_encodings) < DBSCAN_MIN_SAMPLES:
        return {}

    ids = [pe[0] for pe in photo_encodings]
    encodings = np.array([pe[1] for pe in photo_encodings])

    clustering = DBSCAN(eps=DBSCAN_EPS, min_samples=DBSCAN_MIN_SAMPLES, metric="euclidean")
    labels = clustering.fit_predict(encodings)

    # Map numeric labels to stable UUIDs
    label_to_cluster: dict[int, str] = {}
    result: dict[str, str] = {}

    for photo_id, label in zip(ids, labels):
        if label == -1:
            continue
        if label not in label_to_cluster:
            label_to_cluster[label] = str(uuid.uuid4())
        result[photo_id] = label_to_cluster[label]

    return result
