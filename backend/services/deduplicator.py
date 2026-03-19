"""Perceptual hash deduplication + face quality scoring."""

import asyncio
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

from backend.config import PHASH_DISTANCE_THRESHOLD


def hamming_distance(hash1: str, hash2: str) -> int:
    """Compute Hamming distance between two hex hash strings."""
    h1 = int(hash1, 16)
    h2 = int(hash2, 16)
    return bin(h1 ^ h2).count("1")


def find_duplicate_groups(photos: list[dict]) -> list[list[dict]]:
    """Group photos by pHash similarity. Each photo dict must have 'id' and 'phash'."""
    n = len(photos)
    visited = set()
    groups = []

    for i in range(n):
        if photos[i]["id"] in visited:
            continue
        group = [photos[i]]
        visited.add(photos[i]["id"])
        for j in range(i + 1, n):
            if photos[j]["id"] in visited:
                continue
            if hamming_distance(photos[i]["phash"], photos[j]["phash"]) <= PHASH_DISTANCE_THRESHOLD:
                group.append(photos[j])
                visited.add(photos[j]["id"])
        if len(group) > 1:
            groups.append(group)

    return groups


def _compute_quality_score_sync(path: str) -> float:
    """Compute face sharpness quality score (Laplacian variance), normalized 0–1."""
    try:
        img = cv2.imread(path)
        if img is None:
            return 0.0
        gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
        laplacian_var = cv2.Laplacian(gray, cv2.CV_64F).var()
        # Normalize: typical values range 0–1000, cap at 1000
        return min(laplacian_var / 1000.0, 1.0)
    except Exception:
        return 0.0


async def compute_quality_score(path: str) -> float:
    return await asyncio.to_thread(_compute_quality_score_sync, path)
