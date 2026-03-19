#!/bin/bash
# SmartDelete — Single-command launcher (Electron desktop app)
# Usage: ./start.sh

set -e

DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$DIR"

# Colors for output
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

echo -e "${GREEN}SmartDelete${NC} — Starting up..."

# Check Python venv
if [ ! -d ".venv" ]; then
    echo -e "${YELLOW}Creating Python virtual environment...${NC}"
    python3 -m venv .venv
    echo -e "${YELLOW}Installing Python dependencies...${NC}"
    .venv/bin/pip install -q fastapi "uvicorn[standard]" sqlalchemy aiosqlite greenlet \
        chromadb open-clip-torch imagehash scikit-learn apscheduler watchdog \
        anthropic send2trash Pillow opencv-python pydantic pillow-heif huggingface_hub
fi

# Check node_modules
if [ ! -d "frontend/node_modules" ]; then
    echo -e "${YELLOW}Installing frontend dependencies...${NC}"
    cd frontend && npm install --silent && cd ..
fi

# Kill any existing processes on our ports
lsof -ti:8765 2>/dev/null | xargs kill -9 2>/dev/null || true
lsof -ti:5173 2>/dev/null | xargs kill -9 2>/dev/null || true

# Start backend
echo -e "${GREEN}Starting backend on port 8765...${NC}"
.venv/bin/uvicorn backend.main:app --port 8765 &
BACKEND_PID=$!

# Wait for backend to be ready
echo -n "Waiting for backend"
for i in $(seq 1 30); do
    if curl -s http://localhost:8765/health > /dev/null 2>&1; then
        echo -e " ${GREEN}ready${NC}"
        break
    fi
    echo -n "."
    sleep 1
done

# Start frontend dev server
echo -e "${GREEN}Starting frontend...${NC}"
cd frontend && npx vite --host > /dev/null 2>&1 &
FRONTEND_PID=$!
cd "$DIR"

# Wait for vite to be ready
echo -n "Waiting for frontend"
for i in $(seq 1 15); do
    if curl -s http://localhost:5173 > /dev/null 2>&1; then
        echo -e " ${GREEN}ready${NC}"
        break
    fi
    echo -n "."
    sleep 1
done

# Launch Electron app
echo -e "${GREEN}Launching SmartDelete app...${NC}"
cd frontend && npx electron . &
ELECTRON_PID=$!
cd "$DIR"

echo ""
echo -e "${GREEN}SmartDelete is running!${NC}"
echo ""
echo "Press Ctrl+C to stop."

# Handle shutdown
cleanup() {
    echo ""
    echo -e "${YELLOW}Shutting down...${NC}"
    kill $ELECTRON_PID 2>/dev/null || true
    kill $FRONTEND_PID 2>/dev/null || true
    kill $BACKEND_PID 2>/dev/null || true
    wait 2>/dev/null
    echo -e "${GREEN}Stopped.${NC}"
    exit 0
}

trap cleanup SIGINT SIGTERM

# Wait for Electron to close, then clean up
wait $ELECTRON_PID 2>/dev/null
cleanup
