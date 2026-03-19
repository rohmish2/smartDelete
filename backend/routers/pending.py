"""Pending deletions router — /api/pending-deletions/*"""

from datetime import datetime

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from send2trash import send2trash
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from backend.database import get_session
from backend.models.deletion_log import DeletionLog
from backend.models.photo import Photo

router = APIRouter(prefix="/api/pending-deletions", tags=["pending"])


class ConfirmRequest(BaseModel):
    ids: list[str]


@router.get("")
async def get_pending(session: AsyncSession = Depends(get_session)):
    result = await session.execute(
        select(Photo).where(
            Photo.deletion_scheduled_at != None,
            Photo.is_deleted == False,
        )
    )
    photos = result.scalars().all()
    return {
        "count": len(photos),
        "photos": [
            {
                "id": p.id,
                "path": p.path,
                "filename": p.filename,
                "size_bytes": p.size_bytes,
                "thumbnail_url": f"/thumbnails/{p.id}",
                "rule_category": p.category,
            }
            for p in photos
        ],
    }


@router.post("/confirm")
async def confirm_deletions(req: ConfirmRequest, session: AsyncSession = Depends(get_session)):
    space_freed = 0
    deleted = 0

    for photo_id in req.ids:
        photo = await session.get(Photo, photo_id)
        if not photo or photo.is_deleted:
            continue

        try:
            send2trash(photo.path)
        except Exception:
            pass

        photo.is_deleted = True
        photo.deleted_at = datetime.utcnow()
        space_freed += photo.size_bytes
        deleted += 1

        log = DeletionLog(
            photo_id=photo.id,
            path=photo.path,
            size_bytes=photo.size_bytes,
            reason=f"rule:{photo.category}",
        )
        session.add(log)

    await session.commit()
    return {"deleted": deleted, "space_freed_bytes": space_freed}
