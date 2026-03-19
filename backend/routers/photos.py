"""Photos router — /api/photos (bulk delete)"""

from datetime import datetime

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from send2trash import send2trash
from sqlalchemy.ext.asyncio import AsyncSession

from backend.database import get_session
from backend.models.deletion_log import DeletionLog
from backend.models.photo import Photo

router = APIRouter(prefix="/api/photos", tags=["photos"])


class DeleteRequest(BaseModel):
    ids: list[str]
    reason: str = "manual"


@router.delete("")
async def delete_photos(req: DeleteRequest, session: AsyncSession = Depends(get_session)):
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
            reason=req.reason,
        )
        session.add(log)

    await session.commit()
    return {"deleted": deleted, "space_freed_bytes": space_freed}
