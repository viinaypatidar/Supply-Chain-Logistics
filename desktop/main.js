const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');
const net = require('net');
const { spawn } = require('child_process');

let mainWindow = null;
let mongodProc = null;
let httpServer = null;

function getResourcesPaths() {
  if (app.isPackaged) {
    return {
      backendDir: path.join(process.resourcesPath, 'backend'),
      frontendDist: path.join(process.resourcesPath, 'frontend', 'dist')
    };
  }
  return {
    backendDir: path.resolve(__dirname, '../backend'),
    frontendDist: path.resolve(__dirname, '../frontend/dist')
  };
}

function getConfigPath() {
  return path.join(app.getPath('userData'), 'config.json');
}

function readConfig() {
  try {
    return JSON.parse(fs.readFileSync(getConfigPath(), 'utf8'));
  } catch {
    return {};
  }
}

function writeConfig(data) {
  fs.mkdirSync(app.getPath('userData'), { recursive: true });
  fs.writeFileSync(getConfigPath(), JSON.stringify(data, null, 2));
}

function isPortOpen(host, port) {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    socket.setTimeout(1000);
    socket.once('connect', () => {
      socket.destroy();
      resolve(true);
    });
    socket.once('error', () => resolve(false));
    socket.once('timeout', () => {
      socket.destroy();
      resolve(false);
    });
    socket.connect(port, host);
  });
}

async function ensureLocalMongoIfNeeded(mongoUri) {
  if (!mongoUri.includes('127.0.0.1:27017') && !mongoUri.includes('localhost:27017')) {
    return;
  }
  const alreadyUp = await isPortOpen('127.0.0.1', 27017);
  if (alreadyUp) return;

  const dbPath = path.join(app.getPath('userData'), 'mongo-data');
  fs.mkdirSync(dbPath, { recursive: true });

  const candidates = [
    'mongod',
    'C:\\Program Files\\MongoDB\\Server\\9.0\\bin\\mongod.exe',
    'C:\\Program Files\\MongoDB\\Server\\8.0\\bin\\mongod.exe',
    'C:\\Program Files\\MongoDB\\Server\\7.0\\bin\\mongod.exe'
  ];

  for (const bin of candidates) {
    try {
      const proc = spawn(bin, ['--dbpath', dbPath, '--port', '27017', '--bind_ip', '127.0.0.1'], {
        stdio: 'ignore',
        windowsHide: true
      });
      await new Promise((r) => setTimeout(r, 2500));
      if (await isPortOpen('127.0.0.1', 27017)) {
        mongodProc = proc;
        return;
      }
      proc.kill();
    } catch {
      // Try next candidate
    }
  }
}

async function bootApp(customUri) {
  const { backendDir, frontendDist } = getResourcesPaths();
  const cfg = readConfig();
  const mongoUri =
    customUri ||
    cfg.mongoUri ||
    process.env.MONGO_URI ||
    'mongodb://127.0.0.1:27017/supplychain_analytics';

  try {
    await ensureLocalMongoIfNeeded(mongoUri);
    const { startServer } = require(path.join(backendDir, 'src', 'server.js'));
    const { server, port } = await startServer({
      port: 0,
      mongoUri,
      frontendDistPath: frontendDist
    });
    httpServer = server;
    await mainWindow.loadURL(`http://127.0.0.1:${port}`);
  } catch (err) {
    const encoded = encodeURIComponent(err.message || 'Could not connect to MongoDB');
    await mainWindow.loadFile(path.join(__dirname, 'setup.html'), {
      search: `error=${encoded}`
    });
  }
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1380,
    height: 880,
    minWidth: 1024,
    minHeight: 680,
    title: 'LogiPulse BI — Supply Chain & Logistics Analytics',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });
  mainWindow.setMenuBarVisibility(false);
}

ipcMain.handle('save-mongo-uri', async (_event, uri) => {
  const cfg = readConfig();
  cfg.mongoUri = uri;
  writeConfig(cfg);
  await bootApp(uri);
});

app.whenReady().then(async () => {
  createWindow();
  await bootApp();
});

app.on('window-all-closed', () => {
  if (httpServer) httpServer.close();
  if (mongodProc) mongodProc.kill();
  if (process.platform !== 'darwin') app.quit();
});
