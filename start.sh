#!/bin/bash
# SmartDelete — Single-command launcher (Electron desktop app)
# Works on any Mac with Python 3.10+ and Node.js 18+ installed.
# Usage: ./start.sh

set -e

DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$DIR"

# Colors for output
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m'

echo -e "${GREEN}SmartDelete${NC} — Starting up..."
echo ""

# ─── Prerequisite checks ───────────────────────────────────────────────

# Check Python 3
if ! command -v python3 &> /dev/null; then
    echo -e "${RED}Error:${NC} python3 is not installed."
    echo "  Install via Homebrew:  brew install python@3.10"
    echo "  Or download from:     https://www.python.org/downloads/"
    exit 1
fi

# Check Python version >= 3.10
PY_VERSION=$(python3 -c 'import sys; print(f"{sys.version_info.minor}")')
PY_MAJOR=$(python3 -c 'import sys; print(sys.version_info.major)')
if [ "$PY_MAJOR" -lt 3 ] || [ "$PY_VERSION" -lt 10 ]; then
    echo -e "${RED}Error:${NC} Python 3.10+ is required (found $(python3 --version))."
    echo "  Install via Homebrew:  brew install python@3.10"
    exit 1
fi
echo -e "  ✓ Python $(python3 --version 2>&1 | awk '{print $2}')"

# Check Node.js
if ! command -v node &> /dev/null; then
    echo -e "${RED}Error:${NC} Node.js is not installed."
    echo "  Install via Homebrew:  brew install node"
    echo "  Or download from:     https://nodejs.org/"
    exit 1
fi
echo -e "  ✓ Node.js $(node --version)"

# Check npm
if ! command -v npm &> /dev/null; then
    echo -e "${RED}Error:${NC} npm is not installed."
    echo "  It should come with Node.js. Try reinstalling Node."
    exit 1
fi
echo -e "  ✓ npm $(npm --version)"

echo ""

# ─── Python virtual environment ────────────────────────────────────────

if [ ! -d ".venv" ]; then
    echo -e "${YELLOW}Creating Python virtual environment...${NC}"
    python3 -m venv .venv
fi

# Always ensure deps are installed (handles first run + updates)
if [ ! -f ".venv/.deps_installed" ]; then
    echo -e "${YELLOW}Installing Python dependencies (this may take a few minutes on first run)...${NC}"
    .venv/bin/pip install --upgrade pip -q
    .venv/bin/pip install -r requirements.txt -q
    touch .venv/.deps_installed
    echo -e "  ${GREEN}✓ Python dependencies installed${NC}"
else
    echo -e "  ✓ Python dependencies already installed"
fi

# ─── Node dependencies ─────────────────────────────────────────────────

if [ ! -d "frontend/node_modules" ]; then
    echo -e "${YELLOW}Installing frontend dependencies...${NC}"
    cd frontend && npm install --silent && cd "$DIR"
    echo -e "  ${GREEN}✓ Frontend dependencies installed${NC}"
else
    echo -e "  ✓ Frontend dependencies already installed"
fi

echo ""

# ─── Kill any existing processes on our ports ───────────────────────────

lsof -ti:8765 2>/dev/null | xargs kill -9 2>/dev/null || true
lsof -ti:5173 2>/dev/null | xargs kill -9 2>/dev/null || true

# ─── Start backend ─────────────────────────────────────────────────────

echo -e "${GREEN}Starting backend on port 8765...${NC}"
.venv/bin/uvicorn backend.main:app --port 8765 &
BACKEND_PID=$!

# Wait for backend to be ready
echo -n "  Waiting for backend"
BACKEND_READY=false
for i in $(seq 1 30); do
    if curl -s http://localhost:8765/health > /dev/null 2>&1; then
        echo -e " ${GREEN}ready ✓${NC}"
        BACKEND_READY=true
        break
    fi
    echo -n "."
    sleep 1
done

if [ "$BACKEND_READY" = false ]; then
    echo -e " ${RED}timeout${NC}"
    echo -e "${RED}Backend failed to start. Check logs above for errors.${NC}"
    kill $BACKEND_PID 2>/dev/null || true
    exit 1
fi

# ─── Start frontend dev server ─────────────────────────────────────────

echo -e "${GREEN}Starting frontend...${NC}"
cd frontend && npx vite --host > /dev/null 2>&1 &
FRONTEND_PID=$!
cd "$DIR"

# Wait for vite to be ready
echo -n "  Waiting for frontend"
for i in $(seq 1 15); do
    if curl -s http://localhost:5173 > /dev/null 2>&1; then
        echo -e " ${GREEN}ready ✓${NC}"
        break
    fi
    echo -n "."
    sleep 1
done

# ─── Launch Electron app ───────────────────────────────────────────────

echo ""
echo -e "${GREEN}Launching SmartDelete app...${NC}"
cd frontend && npx electron . &
ELECTRON_PID=$!
cd "$DIR"

echo ""
echo -e "  ${GREEN}╔════════════════════════════════════╗${NC}"
echo -e "  ${GREEN}║   SmartDelete is running!          ║${NC}"
echo -e "  ${GREEN}║   Press Ctrl+C to stop.            ║${NC}"
echo -e "  ${GREEN}╚════════════════════════════════════╝${NC}"
echo ""

# ─── Handle shutdown ────────────────────────────────────────────────────

cleanup() {
    echo ""
    echo -e "${YELLOW}Shutting down...${NC}"
    kill $ELECTRON_PID 2>/dev/null || true
    kill $FRONTEND_PID 2>/dev/null || true
    kill $BACKEND_PID 2>/dev/null || true
    # Kill any remaining processes on our ports
    lsof -ti:8765 2>/dev/null | xargs kill -9 2>/dev/null || true
    lsof -ti:5173 2>/dev/null | xargs kill -9 2>/dev/null || true
    wait 2>/dev/null
    echo -e "${GREEN}Stopped.${NC}"
    exit 0
}

trap cleanup SIGINT SIGTERM

# Wait for Electron to close, then clean up
wait $ELECTRON_PID 2>/dev/null
cleanup
