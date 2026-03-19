"""Search router — /api/search"""

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from backend.database import get_session
from backend.models.photo import Photo
from backend.services.search_agent import semantic_search

router = APIRouter(prefix="/api/search", tags=["search"])


class SearchRequest(BaseModel):
    query: str


@router.post("")
async def search(req: SearchRequest, session: AsyncSession = Depends(get_session)):
    # Gather cluster info for the agent
    photos = await session.execute(
        select(Photo).where(Photo.is_deleted == False)
    )
    all_photos = photos.scalars().all()

    # Build cluster summary
    cluster_map: dict[str, dict] = {}
    for p in all_photos:
        for cid, ctype in [(p.face_cluster_id, "face"), (p.semantic_cluster_id, "semantic")]:
            if cid and cid not in cluster_map:
                cluster_map[cid] = {"cluster_id": cid, "type": ctype, "label": ""}

    clusters = list(cluster_map.values())

    results, reasoning = await semantic_search(req.query, clusters)

    # Enrich results with photo info
    enriched = []
    for r in results:
        photo = await session.get(Photo, r["id"])
        if photo and not photo.is_deleted:
            enriched.append({
                "id": photo.id,
                "path": photo.path,
                "thumbnail_url": f"/thumbnails/{photo.id}",
                "score": r["score"],
            })

    return {"results": enriched, "reasoning": reasoning}
