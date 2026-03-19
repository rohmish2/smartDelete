"""Directory scanning, file discovery, and processing pipeline."""

import asyncio
import uuid
from datetime import datetime
from pathlib import Path

import chromadb
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from backend.config import CHROMA_PATH, PROCESSOR_REGISTRY
from backend.database import async_session
from backend.models.photo import Photo
from backend.processors.photo_processor import PhotoProcessor
from backend.services.deduplicator import compute_quality_score
from backend.services.face_clusterer import detect_face_encodings

# Scan state (module-level singleton)
_scan_state = {
    "status": "idle",
    "photos_found": 0,
    "scan_id": None,
}

_photo_processor = PhotoProcessor()


def get_scan_status() -> dict:
    return dict(_scan_state)


async def start_scan(directories: list[str]) -> str:
    """Start scanning directories in background. Returns scan_id."""
    scan_id = str(uuid.uuid4())
    _scan_state["status"] = "scanning"
    _scan_state["photos_found"] = 0
    _scan_state["scan_id"] = scan_id

    asyncio.create_task(_run_scan(directories, scan_id))
    return scan_id


async def _run_scan(directories: list[str], scan_id: str) -> None:
    """Scan all directories and process discovered photos."""
    chroma_client = chromadb.PersistentClient(path=CHROMA_PATH)
    collection = chroma_client.get_or_create_collection(
        name="photo_embeddings",
        metadata={"hnsw:space": "cosine"},
    )

    try:
        for directory in directories:
            dir_path = Path(directory).expanduser()
            if not dir_path.is_dir():
                continue

            for file_path in dir_path.rglob("*"):
                if _scan_state["scan_id"] != scan_id:
                    return  # Scan was superseded

                ext = file_path.suffix.lower()
                if ext not in PROCESSOR_REGISTRY:
                    continue

                # Check if already scanned
                async with async_session() as session:
                    existing = await session.execute(
                        select(Photo).where(Photo.path == str(file_path))
                    )
                    if existing.scalar_one_or_none() is not None:
                        _scan_state["photos_found"] += 1
                        continue

                try:
                    # Process photo
                    metadata = await _photo_processor.scan(file_path)
                    phash = await _photo_processor.deduplicate_hash(file_path)
                    embedding = await _photo_processor.embed(file_path)
                    category = await _photo_processor.classify(file_path)
                    quality = await compute_quality_score(str(file_path))

                    # Detect faces
                    face_encs = await detect_face_encodings(str(file_path))

                    photo_id = str(uuid.uuid4())
                    embedding_id = photo_id

                    # Store embedding in ChromaDB
                    collection.add(
                        ids=[embedding_id],
                        embeddings=[embedding],
                        metadatas=[{"photo_id": photo_id, "path": str(file_path)}],
                    )

                    # Store in DB
                    photo = Photo(
                        id=photo_id,
                        path=metadata["path"],
                        filename=metadata["filename"],
                        extension=metadata["extension"],
                        size_bytes=metadata["size_bytes"],
                        created_at=metadata["created_at"],
                        scanned_at=datetime.utcnow(),
                        phash=phash,
                        embedding_id=embedding_id,
                        category=category,
                        quality_score=quality if face_encs else None,
                    )

                    async with async_session() as session:
                        session.add(photo)
                        await session.commit()

                    _scan_state["photos_found"] += 1

                except Exception as e:
                    # Log and continue scanning
                    print(f"Error processing {file_path}: {e}")
                    continue

        _scan_state["status"] = "complete"

    except Exception as e:
        print(f"Scan error: {e}")
        _scan_state["status"] = "complete"
