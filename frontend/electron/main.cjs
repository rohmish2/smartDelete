const { app, BrowserWindow } = require('electron');
const { spawn, execSync } = require('child_process');
const path = require('path');
const http = require('http');

let mainWindow;
let backendProcess;

const BACKEND_PORT = 8765;
const PROJECT_ROOT = path.join(__dirname, '..', '..');

function getUvicornPath() {
  const fs = require('fs');
  // Check venv (macOS/Linux)
  const venvUvicorn = path.join(PROJECT_ROOT, '.venv', 'bin', 'uvicorn');
  try {
    fs.accessSync(venvUvicorn);
    return venvUvicorn;
  } catch {
    // ignore
  }
  // Check venv (Windows-style, just in case)
  const venvUvicornWin = path.join(PROJECT_ROOT, '.venv', 'Scripts', 'uvicorn.exe');
  try {
    fs.accessSync(venvUvicornWin);
    return venvUvicornWin;
  } catch {
    // ignore
  }
  // Fallback to system uvicorn
  return 'uvicorn';
}

function startBackend() {
  const uvicorn = getUvicornPath();

  backendProcess = spawn(uvicorn, ['backend.main:app', '--port', String(BACKEND_PORT)], {
    cwd: PROJECT_ROOT,
    stdio: 'pipe',
    env: { ...process.env },
  });

  backendProcess.stdout.on('data', (data) => {
    console.log(`[backend] ${data}`);
  });

  backendProcess.stderr.on('data', (data) => {
    console.error(`[backend] ${data}`);
  });

  backendProcess.on('close', (code) => {
    console.log(`Backend process exited with code ${code}`);
  });
}

function waitForBackend(retries = 30) {
  return new Promise((resolve) => {
    const check = (remaining) => {
      if (remaining <= 0) {
        console.log('Backend did not start in time, opening anyway...');
        resolve();
        return;
      }
      http.get(`http://localhost:${BACKEND_PORT}/health`, (res) => {
        if (res.statusCode === 200) {
          resolve();
        } else {
          setTimeout(() => check(remaining - 1), 1000);
        }
      }).on('error', () => {
        setTimeout(() => check(remaining - 1), 1000);
      });
    };
    check(retries);
  });
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
    },
    titleBarStyle: 'hiddenInset',
  });

  const isDev = process.env.NODE_ENV === 'development' || !app.isPackaged;
  if (isDev) {
    mainWindow.loadURL('http://localhost:5173');
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(async () => {
  startBackend();
  await waitForBackend();
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (backendProcess) {
    backendProcess.kill();
  }
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('before-quit', () => {
  if (backendProcess) {
    backendProcess.kill();
  }
});
