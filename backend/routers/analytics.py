"""Analytics router — /api/analytics/*"""

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from backend.database import get_session
from backend.services.analytics import get_analytics, get_analytics_history

router = APIRouter(prefix="/api/analytics", tags=["analytics"])


@router.get("")
async def analytics(session: AsyncSession = Depends(get_session)):
    return await get_analytics(session)


@router.get("/history")
async def analytics_history(session: AsyncSession = Depends(get_session)):
    history = await get_analytics_history(session)
    return {"history": history}
