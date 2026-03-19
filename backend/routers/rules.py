"""Rules router — /api/rules/*"""

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from backend.database import get_session
from backend.models.rule import AutoDeleteRule

router = APIRouter(prefix="/api/rules", tags=["rules"])


class CreateRuleRequest(BaseModel):
    category: str
    delay_days: int


class UpdateRuleRequest(BaseModel):
    delay_days: int | None = None
    is_active: bool | None = None


@router.get("")
async def get_rules(session: AsyncSession = Depends(get_session)):
    result = await session.execute(select(AutoDeleteRule))
    rules = result.scalars().all()
    return {
        "rules": [
            {
                "id": r.id,
                "category": r.category,
                "delay_days": r.delay_days,
                "is_active": r.is_active,
                "created_at": r.created_at.isoformat(),
            }
            for r in rules
        ]
    }


@router.post("")
async def create_rule(req: CreateRuleRequest, session: AsyncSession = Depends(get_session)):
    rule = AutoDeleteRule(category=req.category, delay_days=req.delay_days)
    session.add(rule)
    await session.commit()
    await session.refresh(rule)
    return {
        "id": rule.id,
        "category": rule.category,
        "delay_days": rule.delay_days,
        "is_active": rule.is_active,
        "created_at": rule.created_at.isoformat(),
    }


@router.put("/{rule_id}")
async def update_rule(rule_id: str, req: UpdateRuleRequest, session: AsyncSession = Depends(get_session)):
    rule = await session.get(AutoDeleteRule, rule_id)
    if not rule:
        raise HTTPException(status_code=404, detail="Rule not found")

    if req.delay_days is not None:
        rule.delay_days = req.delay_days
    if req.is_active is not None:
        rule.is_active = req.is_active

    await session.commit()
    await session.refresh(rule)
    return {
        "id": rule.id,
        "category": rule.category,
        "delay_days": rule.delay_days,
        "is_active": rule.is_active,
        "created_at": rule.created_at.isoformat(),
    }


@router.delete("/{rule_id}")
async def delete_rule(rule_id: str, session: AsyncSession = Depends(get_session)):
    rule = await session.get(AutoDeleteRule, rule_id)
    if not rule:
        raise HTTPException(status_code=404, detail="Rule not found")
    await session.delete(rule)
    await session.commit()
    return {"deleted": True}
