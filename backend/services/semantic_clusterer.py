"""CLIP-based semantic clustering using KMeans."""

import math
import uuid

import numpy as np
from sklearn.cluster import KMeans


def compute_k(n_photos: int) -> int:
    """Compute number of clusters: sqrt(n/10), clamped to [5, 50]."""
    if n_photos < 5:
        return max(1, n_photos)
    k = int(math.sqrt(n_photos / 10))
    return max(5, min(50, k))


def cluster_embeddings(
    photo_ids: list[str],
    embeddings: np.ndarray,
) -> dict[str, str]:
    """
    Given photo IDs and their CLIP embeddings,
    return a mapping of photo_id -> semantic_cluster_id.
    """
    n = len(photo_ids)
    if n < 2:
        cluster_id = str(uuid.uuid4())
        return {pid: cluster_id for pid in photo_ids}

    k = compute_k(n)
    k = min(k, n)

    kmeans = KMeans(n_clusters=k, random_state=42, n_init="auto")
    labels = kmeans.fit_predict(embeddings)

    label_to_cluster: dict[int, str] = {}
    result: dict[str, str] = {}

    for photo_id, label in zip(photo_ids, labels):
        if label not in label_to_cluster:
            label_to_cluster[label] = str(uuid.uuid4())
        result[photo_id] = label_to_cluster[label]

    return result
