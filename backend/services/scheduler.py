"""APScheduler setup — marks photos for pending deletion based on rules."""

from datetime import datetime, timedelta

from apscheduler.schedulers.asyncio import AsyncIOScheduler
from sqlalchemy import select, and_

from backend.database import async_session
from backend.models.photo import Photo
from backend.models.rule import AutoDeleteRule

scheduler = AsyncIOScheduler()


async def apply_auto_delete_rules() -> None:
    """
    For each active rule, find matching photos older than delay_days
    and set deletion_scheduled_at. Does NOT delete anything.
    """
    async with async_session() as session:
        rules = await session.execute(
            select(AutoDeleteRule).where(AutoDeleteRule.is_active == True)
        )
        active_rules = rules.scalars().all()

        for rule in active_rules:
            cutoff = datetime.utcnow() - timedelta(days=rule.delay_days)
            photos = await session.execute(
                select(Photo).where(
                    and_(
                        Photo.category == rule.category,
                        Photo.scanned_at < cutoff,
                        Photo.is_deleted == False,
                        Photo.deletion_scheduled_at == None,
                    )
                )
            )
            for photo in photos.scalars().all():
                photo.deletion_scheduled_at = datetime.utcnow()

            await session.commit()


def start_scheduler() -> None:
    """Start the hourly auto-delete rule checker."""
    scheduler.add_job(apply_auto_delete_rules, "interval", hours=1, id="auto_delete_check")
    scheduler.start()


def stop_scheduler() -> None:
    if scheduler.running:
        scheduler.shutdown(wait=False)
