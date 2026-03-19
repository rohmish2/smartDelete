"""Concrete photo processor implementation."""

import os
from datetime import datetime
from pathlib import Path

import imagehash
from PIL import Image

try:
    from pillow_heif import register_heif_opener
    register_heif_opener()
except ImportError:
    pass

from backend.processors.base import FileProcessor
from backend.services.embedder import get_image_embedding
from backend.services.classifier import classify_image


class PhotoProcessor(FileProcessor):
    SUPPORTED_EXTENSIONS = [".jpg", ".jpeg", ".png", ".heic", ".webp"]

    async def scan(self, path: Path) -> dict:
        stat = path.stat()
        return {
            "path": str(path),
            "filename": path.name,
            "extension": path.suffix.lower(),
            "size_bytes": stat.st_size,
            "created_at": datetime.fromtimestamp(stat.st_birthtime if hasattr(stat, "st_birthtime") else stat.st_ctime),
        }

    async def embed(self, path: Path) -> list[float]:
        return await get_image_embedding(path)

    async def classify(self, path: Path) -> str:
        return await classify_image(path)

    async def deduplicate_hash(self, path: Path) -> str:
        img = Image.open(path)
        return str(imagehash.phash(img))
