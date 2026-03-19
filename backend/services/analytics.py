"""Space and carbon calculation helpers."""

from datetime import date

from sqlalchemy import func, select, cast, Date
from sqlalchemy.ext.asyncio import AsyncSession

from backend.config import CARBON_GRAMS_PER_MB
from backend.models.deletion_log import DeletionLog


def calculate_carbon_saved(space_saved_bytes: int) -> float:
    mb = space_saved_bytes / (1024 * 1024)
    return round(mb * CARBON_GRAMS_PER_MB, 2)


async def get_analytics(session: AsyncSession) -> dict:
    """Return aggregate analytics."""
    total_space = await session.execute(
        select(func.coalesce(func.sum(DeletionLog.size_bytes), 0))
    )
    space_saved = total_space.scalar()

    total_deleted = await session.execute(
        select(func.count(DeletionLog.id))
    )
    photos_deleted = total_deleted.scalar()

    dup_count = await session.execute(
        select(func.count(DeletionLog.id)).where(DeletionLog.reason == "duplicate")
    )
    duplicates_removed = dup_count.scalar()

    return {
        "space_saved_bytes": space_saved,
        "photos_deleted": photos_deleted,
        "duplicates_removed": duplicates_removed,
        "carbon_saved_grams": calculate_carbon_saved(space_saved),
    }


async def get_analytics_history(session: AsyncSession) -> list[dict]:
    """Return cumulative daily space freed."""
    rows = await session.execute(
        select(
            cast(DeletionLog.deleted_at, Date).label("date"),
            func.sum(DeletionLog.size_bytes).label("space_freed_bytes"),
        )
        .group_by(cast(DeletionLog.deleted_at, Date))
        .order_by(cast(DeletionLog.deleted_at, Date))
    )

    history = []
    cumulative = 0
    for row in rows:
        cumulative += row.space_freed_bytes
        history.append({
            "date": str(row.date),
            "space_freed_bytes": cumulative,
        })

    return history
