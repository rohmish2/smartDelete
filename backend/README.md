# SmartDelete — Backend

Python FastAPI backend for intelligent photo management. Handles scanning, ML-based classification, deduplication, clustering, semantic search, auto-delete rules, and analytics.

## Tech Stack

| Layer | Technology |
|-------|-----------|
| API Server | FastAPI (Python 3.10+) |
| Database | SQLite via SQLAlchemy (async) |
| Vector Store | ChromaDB (local, persistent) |
| ML — Embeddings | open-clip-torch (ViT-B/32) |
| ML — Face Detection | face_recognition (dlib) — optional |
| ML — Clustering | scikit-learn (DBSCAN + KMeans) |
| ML — Image Hashing | imagehash (pHash) |
| Scheduling | APScheduler (AsyncIOScheduler) |
| Agent / LLM | Anthropic Claude API (claude-sonnet-4-6) |

## Project Structure

```
backend/
├── main.py                   # FastAPI app entry point
├── config.py                 # All constants and env config
├── database.py               # SQLAlchemy setup, session factory
├── models/
│   ├── photo.py              # Photo ORM model
│   ├── rule.py               # AutoDeleteRule ORM model
│   ├── deletion_log.py       # DeletionLog ORM model
│   └── watched_directory.py  # WatchedDirectory ORM model
├── routers/
│   ├── scan.py               # /api/scan/*
│   ├── duplicates.py         # /api/duplicates/*
│   ├── clusters.py           # /api/clusters/*
│   ├── search.py             # /api/search
│   ├── photos.py             # /api/photos (delete)
│   ├── rules.py              # /api/rules/*
│   ├── pending.py            # /api/pending-deletions/*
│   └── analytics.py          # /api/analytics/*
├── services/
│   ├── scanner.py            # Directory scanning, file discovery
│   ├── embedder.py           # CLIP embedding generation
│   ├── deduplicator.py       # Perceptual hash + quality scoring
│   ├── classifier.py         # Zero-shot photo type classification
│   ├── face_clusterer.py     # Face detection + DBSCAN clustering
│   ├── semantic_clusterer.py # CLIP-based semantic clustering
│   ├── search_agent.py       # Claude-powered semantic search
│   ├── scheduler.py          # APScheduler setup and job definitions
│   └── analytics.py          # Space/carbon calculation helpers
├── processors/
│   ├── base.py               # Abstract FileProcessor base class
│   └── photo_processor.py    # Concrete photo implementation
└── tests/
```

## Setup

### Prerequisites

- Python 3.10+
- CMake (`brew install cmake` on macOS) — only needed if installing `face_recognition`
- An Anthropic API key (for semantic search feature)

### Installation

```bash
cd smartDelete

# Create virtual environment
python3 -m venv .venv
source .venv/bin/activate

# Install all dependencies
pip install -r requirements.txt
```

If `dlib`/`face_recognition` fails to build (common on macOS ARM), install everything else — face clustering will be disabled but all other features work:

```bash
pip install fastapi "uvicorn[standard]" sqlalchemy aiosqlite greenlet \
  chromadb open-clip-torch imagehash scikit-learn apscheduler watchdog \
  anthropic send2trash Pillow opencv-python pydantic pillow-heif
```

### Environment Variables

```bash
export ANTHROPIC_API_KEY=sk-ant-...   # Required for semantic search
```

### Running

```bash
# From the project root (smartDelete/), not from backend/
.venv/bin/uvicorn backend.main:app --port 8765 --reload
```

The server starts at `http://localhost:8765`. Verify with:

```bash
curl http://localhost:8765/health
# {"status":"ok"}
```

**Important:** Always run uvicorn via `.venv/bin/uvicorn` to avoid conda/system Python conflicts.

### First Run

On first launch, the backend automatically:
1. Creates `~/.smartdelete/` directory
2. Initializes the SQLite database at `~/.smartdelete/smartdelete.db`
3. Creates ChromaDB storage at `~/.smartdelete/chroma/`
4. Creates thumbnail cache at `~/.smartdelete/thumbnails/`
5. Starts the hourly auto-delete rule scheduler

### CLIP Model Download

The first scan triggers a one-time download of the CLIP model (~400MB) from HuggingFace. If you hit auth errors:

```bash
# Clear any expired tokens
.venv/bin/pip install huggingface_hub
.venv/bin/huggingface-cli logout
```

## API Reference

All responses are JSON. Base URL: `http://localhost:8765`

### Scan

| Method | Path | Description |
|--------|------|-------------|
| `POST` | `/api/scan/add-directory` | Add a directory to scan. Body: `{ "path": "/..." }` |
| `POST` | `/api/scan/start` | Start background scan of all added directories |
| `GET` | `/api/scan/status` | Get scan status (`idle`, `scanning`, `complete`) |
| `GET` | `/api/scan/directories` | List all watched directories |
| `DELETE` | `/api/scan/directories/{id}` | Remove a watched directory |

### Duplicates

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/api/duplicates` | Get all duplicate groups (pHash distance ≤ 10) |
| `POST` | `/api/duplicates/{group_id}/resolve` | Keep one photo, trash others. Body: `{ "keep_id": "...", "delete_ids": [...] }` |

### Clusters

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/api/clusters` | Get all face + semantic clusters |
| `GET` | `/api/clusters/{cluster_id}` | Get all photos in a cluster |

### Search

| Method | Path | Description |
|--------|------|-------------|
| `POST` | `/api/search` | Claude-powered semantic search. Body: `{ "query": "beach photos" }` |

### Photos

| Method | Path | Description |
|--------|------|-------------|
| `DELETE` | `/api/photos` | Bulk delete (to trash). Body: `{ "ids": [...], "reason": "manual" }` |
| `GET` | `/thumbnails/{photo_id}` | Get 256×256 JPEG thumbnail |

### Rules

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/api/rules` | List all auto-delete rules |
| `POST` | `/api/rules` | Create rule. Body: `{ "category": "screenshot", "delay_days": 30 }` |
| `PUT` | `/api/rules/{rule_id}` | Update rule (partial). Body: `{ "delay_days": 14 }` |
| `DELETE` | `/api/rules/{rule_id}` | Delete a rule |

### Pending Deletions

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/api/pending-deletions` | List photos queued by auto-delete rules |
| `POST` | `/api/pending-deletions/confirm` | Confirm deletion. Body: `{ "ids": [...] }` |

### Analytics

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/api/analytics` | Aggregate stats (space saved, photos deleted, carbon) |
| `GET` | `/api/analytics/history` | Cumulative daily space freed |

## Safety Rules

- **No hard deletes.** All file deletions use `send2trash` (OS trash).
- **No auto-deletion.** The scheduler only marks `deletion_scheduled_at`. Actual deletion requires explicit user confirmation via API.
- **No silent actions.** All destructive endpoints require an explicit ID list in the request body.
- **Extensible.** New file types (video, documents) can be added by subclassing `FileProcessor` in `processors/` and registering extensions in `config.py`.

## Configuration

All config lives in `config.py`:

| Variable | Default | Description |
|----------|---------|-------------|
| `API_BASE_PORT` | `8765` | Server port |
| `DB_PATH` | `~/.smartdelete/smartdelete.db` | SQLite database path |
| `CHROMA_PATH` | `~/.smartdelete/chroma` | ChromaDB storage path |
| `PHASH_DISTANCE_THRESHOLD` | `10` | Max Hamming distance for duplicates |
| `CLIP_MODEL` | `ViT-B-32` | CLIP model variant |
| `DBSCAN_EPS` | `0.5` | Face clustering epsilon |
| `CARBON_GRAMS_PER_MB` | `0.007` | CO₂ calculation factor |
