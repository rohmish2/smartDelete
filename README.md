# SmartDelete

A macOS desktop tool for intelligent photo management. Scan local directories, detect duplicates, cluster by faces and semantics, set auto-delete rules, and track storage savings — all powered by ML and running entirely on your machine.

## Features

- **Smart Scanning** — Recursively scan directories for photos (JPG, PNG, HEIC, WebP)
- **Duplicate Detection** — Perceptual hash comparison finds near-duplicate photos and picks the best quality version
- **Face Clustering** — Automatically groups photos by person using face detection + DBSCAN
- **Semantic Clustering** — Groups photos by visual similarity using CLIP embeddings + KMeans
- **Natural Language Search** — Search your photos with plain English ("beach photos with kids smiling") powered by Claude
- **Auto-Delete Rules** — Set rules like "delete screenshots after 30 days" with manual confirmation
- **Analytics Dashboard** — Track space saved, photos deleted, and estimated carbon footprint reduction
- **Safe Deletions** — All deletions go to OS trash, never hard-deleted. Every action requires explicit user confirmation.

## Architecture

```
┌─────────────────────────────────┐
│     Electron Desktop Shell      │
│  ┌───────────────────────────┐  │
│  │  React + TypeScript (UI)  │  │
│  │  Vite · Zustand · Recharts│  │
│  └──────────┬────────────────┘  │
│             │ HTTP (port 8765)   │
│  ┌──────────▼────────────────┐  │
│  │   FastAPI Python Backend  │  │
│  │  SQLite · ChromaDB · CLIP │  │
│  └───────────────────────────┘  │
└─────────────────────────────────┘
```

The Electron shell spawns the Python backend on launch and kills it on quit. Frontend and backend communicate over `http://localhost:8765`.

## Quick Start

### 1. Clone and install backend

```bash
cd smartDelete

# Create Python virtual environment
python3 -m venv .venv
source .venv/bin/activate

# Install dependencies
pip install -r requirements.txt

# If dlib/face_recognition fails (common on macOS ARM), use:
pip install fastapi "uvicorn[standard]" sqlalchemy aiosqlite greenlet \
  chromadb open-clip-torch imagehash scikit-learn apscheduler watchdog \
  anthropic send2trash Pillow opencv-python pydantic pillow-heif
```

### 2. Install frontend

```bash
cd frontend
npm install
cd ..
```

### 3. Set environment variables

```bash
export ANTHROPIC_API_KEY=sk-ant-...   # Required for semantic search
```

### 4. Run

**Option A — Two terminals (recommended for development):**

Terminal 1 (backend):
```bash
.venv/bin/uvicorn backend.main:app --port 8765 --reload
```

Terminal 2 (frontend):
```bash
cd frontend
npm run dev
```

Open `http://localhost:5173` in your browser.

**Option B — Electron desktop app:**

Terminal 1 (backend):
```bash
.venv/bin/uvicorn backend.main:app --port 8765 --reload
```

Terminal 2 (Electron):
```bash
cd frontend
npm run electron:dev
```

### 5. First use

1. Go to the **Scanner** page
2. Paste a folder path (e.g. `~/Photos`) and click **Add Folder**
3. Click **Start Scan** — the first scan downloads the CLIP model (~400MB)
4. Once complete, explore **Duplicates**, **Clusters**, and **Analytics**

## Project Structure

```
smartDelete/
├── backend/               # Python FastAPI backend
│   ├── main.py            # App entry point
│   ├── config.py          # Configuration constants
│   ├── database.py        # SQLAlchemy async setup
│   ├── models/            # ORM models (Photo, Rule, DeletionLog)
│   ├── routers/           # API endpoints (8 routers)
│   ├── services/          # ML pipeline + business logic
│   └── processors/        # Extensible file processor pattern
├── frontend/              # Electron + React + TypeScript
│   ├── electron/          # Electron main process
│   ├── src/
│   │   ├── components/    # 10 reusable UI components
│   │   ├── pages/         # 5 page components
│   │   ├── api/           # API client + base URL
│   │   └── styles/        # Color system + global CSS
│   └── package.json
├── requirements.txt       # Python dependencies
└── README.md
```

See [backend/README.md](backend/README.md) and [frontend/README.md](frontend/README.md) for detailed documentation.

## Troubleshooting

| Problem | Solution |
|---------|----------|
| `ModuleNotFoundError: aiosqlite` | Run `.venv/bin/pip install aiosqlite greenlet` |
| `ModuleNotFoundError: face_recognition` | Optional — app works without it (face clustering disabled) |
| HuggingFace 401 / expired token | Run `.venv/bin/huggingface-cli logout` |
| HEIC files not recognized | Run `.venv/bin/pip install pillow-heif` |
| uvicorn uses wrong Python | Always use `.venv/bin/uvicorn`, not bare `uvicorn` |
| Backend port conflict | Change `API_BASE_PORT` in `backend/config.py` and `API_BASE` in `frontend/src/api/client.ts` |

## Contributing

1. Fork the repo and create a feature branch
2. Follow the existing code patterns (colors from constants, ConfirmModal for deletions, etc.)
3. Backend changes: add new routers in `routers/`, services in `services/`
4. Frontend changes: add components in `components/`, pages in `pages/`
5. Test both backend (`curl` the API) and frontend (visual check) before submitting a PR

## License

MIT
