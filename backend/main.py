"""FastAPI app entry point."""

from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from PIL import Image

import anthropic

from backend.config import THUMBNAIL_CACHE_PATH, get_api_key, set_api_key
from backend.database import get_session, init_db
from backend.models.photo import Photo
from backend.routers import scan, duplicates, clusters, search, photos, rules, pending, analytics
from backend.services.scheduler import start_scheduler, stop_scheduler


@asynccontextmanager
async def lifespan(app: FastAPI):
    await init_db()
    start_scheduler()
    yield
    stop_scheduler()


app = FastAPI(title="SmartDelete", version="1.0.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register routers
app.include_router(scan.router)
app.include_router(duplicates.router)
app.include_router(clusters.router)
app.include_router(search.router)
app.include_router(photos.router)
app.include_router(rules.router)
app.include_router(pending.router)
app.include_router(analytics.router)


@app.get("/thumbnails/{photo_id}")
async def get_thumbnail(photo_id: str):
    """Return a JPEG thumbnail (max 256x256). Generated on first request, cached."""
    cache_path = Path(THUMBNAIL_CACHE_PATH) / f"{photo_id}.jpg"

    if cache_path.exists():
        return FileResponse(cache_path, media_type="image/jpeg")

    # Look up photo path
    async for session in get_session():
        photo = await session.get(Photo, photo_id)
        if not photo:
            return JSONResponse(status_code=404, content={"error": {"code": "not_found", "message": "Photo not found"}})

        source = Path(photo.path)
        if not source.exists():
            return JSONResponse(status_code=404, content={"error": {"code": "file_missing", "message": "Source file not found"}})

        img = Image.open(source)
        img.thumbnail((256, 256))
        img = img.convert("RGB")
        img.save(cache_path, "JPEG", quality=85)

        return FileResponse(cache_path, media_type="image/jpeg")


@app.get("/health")
async def health():
    return {"status": "ok"}


@app.get("/api/key/status")
async def key_status():
    """Check if the Anthropic API key is set and valid."""
    key = get_api_key()
    if not key:
        return {"configured": False, "valid": False, "message": "No API key configured."}
    try:
        client = anthropic.Anthropic(api_key=key)
        client.messages.create(
            model="claude-sonnet-4-6",
            max_tokens=10,
            messages=[{"role": "user", "content": "hi"}],
        )
        return {"configured": True, "valid": True, "message": "API key is valid."}
    except anthropic.AuthenticationError:
        return {"configured": True, "valid": False, "message": "API key is invalid."}
    except Exception as e:
        return {"configured": True, "valid": False, "message": f"Error validating key: {str(e)}"}


@app.post("/api/key/set")
async def set_key(body: dict):
    """Save the Anthropic API key."""
    key = body.get("key", "").strip()
    if not key:
        return JSONResponse(status_code=400, content={"error": {"code": "missing_key", "message": "Key is required."}})
    # Validate before saving
    try:
        client = anthropic.Anthropic(api_key=key)
        client.messages.create(
            model="claude-sonnet-4-6",
            max_tokens=10,
            messages=[{"role": "user", "content": "hi"}],
        )
    except anthropic.AuthenticationError:
        return JSONResponse(status_code=400, content={"error": {"code": "invalid_key", "message": "Invalid API key."}})
    except Exception as e:
        return JSONResponse(status_code=400, content={"error": {"code": "error", "message": str(e)}})

    set_api_key(key)
    return {"configured": True, "valid": True, "message": "API key saved successfully."}
