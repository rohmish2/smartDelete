"""Duplicates router — /api/duplicates/*"""

import uuid
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from send2trash import send2trash
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from backend.database import get_session
from backend.models.deletion_log import DeletionLog
from backend.models.photo import Photo
from backend.services.deduplicator import find_duplicate_groups

router = APIRouter(prefix="/api/duplicates", tags=["duplicates"])


class ResolveRequest(BaseModel):
    keep_id: str
    delete_ids: list[str]


@router.get("")
async def get_duplicates(session: AsyncSession = Depends(get_session)):
    result = await session.execute(
        select(Photo).where(Photo.is_deleted == False)
    )
    photos = result.scalars().all()

    photo_dicts = [{"id": p.id, "phash": p.phash, "path": p.path, "filename": p.filename,
                    "size_bytes": p.size_bytes, "quality_score": p.quality_score or 0.0}
                   for p in photos]

    groups = find_duplicate_groups(photo_dicts)

    response_groups = []
    for i, group in enumerate(groups):
        # Determine best: highest quality_score, fallback to largest file
        best = max(group, key=lambda p: (p["quality_score"], p["size_bytes"]))

        response_groups.append({
            "group_id": str(uuid.uuid4()),
            "photos": [
                {
                    "id": p["id"],
                    "path": p["path"],
                    "filename": p["filename"],
                    "size_bytes": p["size_bytes"],
                    "thumbnail_url": f"/thumbnails/{p['id']}",
                    "quality_score": p["quality_score"],
                    "is_best": p["id"] == best["id"],
                }
                for p in group
            ],
        })

    return {"groups": response_groups}


@router.post("/{group_id}/resolve")
async def resolve_group(group_id: str, req: ResolveRequest, session: AsyncSession = Depends(get_session)):
    space_freed = 0

    for photo_id in req.delete_ids:
        photo = await session.get(Photo, photo_id)
        if not photo or photo.is_deleted:
            continue

        try:
            send2trash(photo.path)
        except Exception:
            pass  # File may already be missing

        photo.is_deleted = True
        photo.deleted_at = datetime.utcnow()
        space_freed += photo.size_bytes

        log = DeletionLog(
            photo_id=photo.id,
            path=photo.path,
            size_bytes=photo.size_bytes,
            reason="duplicate",
        )
        session.add(log)

    await session.commit()
    return {"deleted": len(req.delete_ids), "space_freed_bytes": space_freed}
