"""Scan router — /api/scan/*"""

from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from backend.database import get_session
from backend.models.watched_directory import WatchedDirectory
from backend.services.scanner import get_scan_status, start_scan

router = APIRouter(prefix="/api/scan", tags=["scan"])


class AddDirectoryRequest(BaseModel):
    path: str


class AddDirectoryResponse(BaseModel):
    path: str
    added: bool


class StartScanResponse(BaseModel):
    scan_id: str
    status: str


@router.post("/add-directory", response_model=AddDirectoryResponse)
async def add_directory(req: AddDirectoryRequest, session: AsyncSession = Depends(get_session)):
    dir_path = Path(req.path).expanduser()
    if not dir_path.is_dir():
        raise HTTPException(status_code=400, detail=f"Path is not a valid directory: {req.path}")

    # Check if already added
    existing = await session.execute(
        select(WatchedDirectory).where(WatchedDirectory.path == str(dir_path))
    )
    if existing.scalar_one_or_none():
        return AddDirectoryResponse(path=str(dir_path), added=False)

    wd = WatchedDirectory(path=str(dir_path))
    session.add(wd)
    await session.commit()
    return AddDirectoryResponse(path=str(dir_path), added=True)


@router.post("/start", response_model=StartScanResponse)
async def start(session: AsyncSession = Depends(get_session)):
    dirs = await session.execute(select(WatchedDirectory))
    directories = [wd.path for wd in dirs.scalars().all()]

    if not directories:
        raise HTTPException(status_code=400, detail="No directories added to scan")

    scan_id = await start_scan(directories)
    return StartScanResponse(scan_id=scan_id, status="started")


@router.get("/status")
async def status():
    return get_scan_status()


@router.get("/directories")
async def list_directories(session: AsyncSession = Depends(get_session)):
    dirs = await session.execute(select(WatchedDirectory))
    return {"directories": [{"id": wd.id, "path": wd.path} for wd in dirs.scalars().all()]}


@router.delete("/directories/{dir_id}")
async def remove_directory(dir_id: str, session: AsyncSession = Depends(get_session)):
    wd = await session.get(WatchedDirectory, dir_id)
    if not wd:
        raise HTTPException(status_code=404, detail="Directory not found")
    await session.delete(wd)
    await session.commit()
    return {"deleted": True}
