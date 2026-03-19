"""All constants and env config for SmartDelete backend."""

import os
from pathlib import Path

API_BASE_PORT = 8765

_base = Path("~/.smartdelete").expanduser()

DB_PATH = str(_base / "smartdelete.db")
CHROMA_PATH = str(_base / "chroma")
THUMBNAIL_CACHE_PATH = str(_base / "thumbnails")

ANTHROPIC_API_KEY = os.environ.get("ANTHROPIC_API_KEY", "")
_KEY_FILE = _base / "api_key"


def get_api_key() -> str:
    """Return the Anthropic API key from env, file, or empty string."""
    key = os.environ.get("ANTHROPIC_API_KEY", "")
    if key:
        return key
    if _KEY_FILE.exists():
        return _KEY_FILE.read_text().strip()
    return ""


def set_api_key(key: str) -> None:
    """Persist the API key to disk."""
    _KEY_FILE.write_text(key)
    global ANTHROPIC_API_KEY
    ANTHROPIC_API_KEY = key
CLAUDE_MODEL = "claude-sonnet-4-6"

PHASH_DISTANCE_THRESHOLD = 10

CLIP_MODEL = "ViT-B-32"
CLIP_PRETRAINED = "openai"

DBSCAN_EPS = 0.5
DBSCAN_MIN_SAMPLES = 2

CARBON_GRAMS_PER_MB = 0.007

PROCESSOR_REGISTRY: dict[str, str] = {
    ".jpg": "photo",
    ".jpeg": "photo",
    ".png": "photo",
    ".heic": "photo",
    ".webp": "photo",
    # future: ".mp4": "video", ".pdf": "document"
}

# Ensure directories exist on import
for p in (_base, Path(THUMBNAIL_CACHE_PATH)):
    p.mkdir(parents=True, exist_ok=True)
