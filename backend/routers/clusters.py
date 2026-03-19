"""Clusters router — /api/clusters/*"""

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession

from backend.database import get_session
from backend.models.photo import Photo

router = APIRouter(prefix="/api/clusters", tags=["clusters"])


@router.get("")
async def get_clusters(session: AsyncSession = Depends(get_session)):
    # Get face clusters
    face_clusters = await session.execute(
        select(
            Photo.face_cluster_id,
            func.count(Photo.id).label("count"),
        )
        .where(Photo.face_cluster_id != None, Photo.is_deleted == False)
        .group_by(Photo.face_cluster_id)
    )

    # Get semantic clusters
    semantic_clusters = await session.execute(
        select(
            Photo.semantic_cluster_id,
            func.count(Photo.id).label("count"),
        )
        .where(Photo.semantic_cluster_id != None, Photo.is_deleted == False)
        .group_by(Photo.semantic_cluster_id)
    )

    clusters = []

    for row in face_clusters:
        cluster_id = row[0]
        count = row[1]
        # Get up to 4 thumbnail IDs
        thumbs = await session.execute(
            select(Photo.id)
            .where(Photo.face_cluster_id == cluster_id, Photo.is_deleted == False)
            .limit(4)
        )
        thumbnail_ids = [t[0] for t in thumbs]
        clusters.append({
            "cluster_id": cluster_id,
            "type": "face",
            "label": f"Person",
            "photo_count": count,
            "thumbnail_ids": thumbnail_ids,
        })

    for row in semantic_clusters:
        cluster_id = row[0]
        count = row[1]
        thumbs = await session.execute(
            select(Photo.id)
            .where(Photo.semantic_cluster_id == cluster_id, Photo.is_deleted == False)
            .limit(4)
        )
        thumbnail_ids = [t[0] for t in thumbs]
        clusters.append({
            "cluster_id": cluster_id,
            "type": "semantic",
            "label": "Photo group",
            "photo_count": count,
            "thumbnail_ids": thumbnail_ids,
        })

    return {"clusters": clusters}


@router.get("/{cluster_id}")
async def get_cluster_detail(cluster_id: str, session: AsyncSession = Depends(get_session)):
    # Try face cluster first, then semantic
    photos = await session.execute(
        select(Photo).where(
            ((Photo.face_cluster_id == cluster_id) | (Photo.semantic_cluster_id == cluster_id)),
            Photo.is_deleted == False,
        )
    )
    photo_list = photos.scalars().all()

    if not photo_list:
        raise HTTPException(status_code=404, detail="Cluster not found")

    cluster_type = "face" if photo_list[0].face_cluster_id == cluster_id else "semantic"

    return {
        "cluster_id": cluster_id,
        "label": "Person" if cluster_type == "face" else "Photo group",
        "type": cluster_type,
        "photos": [
            {"id": p.id, "path": p.path, "thumbnail_url": f"/thumbnails/{p.id}"}
            for p in photo_list
        ],
    }
