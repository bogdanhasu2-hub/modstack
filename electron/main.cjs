const { app, BrowserWindow, ipcMain, shell, dialog, Menu, safeStorage, session } = require('electron');
const path = require('node:path');
const os = require('node:os');
const fs = require('node:fs/promises');
const fsSync = require('node:fs');
const { pathToFileURL, fileURLToPath } = require('node:url');

const isDev = Boolean(process.env.VITE_DEV_SERVER_URL);
let mainWindow = null;

const devServerUrl = String(process.env.VITE_DEV_SERVER_URL || '').replace(/\/$/, '');
const productionPath = path.join(__dirname, '..', 'dist', 'index.html');
const productionFile = pathToFileURL(productionPath).toString();
const rawHandle = ipcMain.handle.bind(ipcMain);
const rawOn = ipcMain.on.bind(ipcMain);

function isAllowedPageUrl(value) {
 try {
 const parsed = new URL(String(value || ''));
 if (isDev) return Boolean(devServerUrl) && parsed.origin === new URL(devServerUrl).origin;
 if (parsed.protocol !== 'file:') return false;
 const target = path.resolve(fileURLToPath(parsed)).toLowerCase();
 const expected = path.resolve(productionPath).toLowerCase();
 return target === expected;
 } catch {
 return false;
 }
}

function isTrustedIpc(event) {
 if (!mainWindow || mainWindow.isDestroyed() || event.sender !== mainWindow.webContents) return false;
 return isAllowedPageUrl(event.senderFrame?.url || event.sender.getURL());
}

function secureHandle(channel, listener) {
 rawHandle(channel, (event, ...args) => {
 if (!isTrustedIpc(event)) throw new Error('IPC: недоверенный отправитель');
 return listener(event, ...args);
 });
}

function secureOn(channel, listener) {
 rawOn(channel, (event, ...args) => {
 if (!isTrustedIpc(event)) return;
 listener(event, ...args);
 });
}

function openExternalSafe(url) {
 try {
 const parsed = new URL(String(url || ''));
 if (!['https:', 'http:'].includes(parsed.protocol)) return;
 if (parsed.username || parsed.password) return;
 void shell.openExternal(parsed.toString());
 } catch {
 // Ignore malformed and non-web URLs.
 }
}

async function sessionFile() {
 return path.join(app.getPath('userData'), 'session.bin');
}

async function readSessionToken() {
 if (!safeStorage.isEncryptionAvailable()) return null;
 const file = await sessionFile();
 try {
 const encrypted = await fs.readFile(file);
 const token = safeStorage.decryptString(encrypted).trim();
 return token.length > 0 && token.length <= 300 ? token : null;
 } catch {
 return null;
 }
}

async function writeSessionToken(token) {
 const file = await sessionFile();
 if (!token) {
 await fs.rm(file, { force: true });
 return { ok: true };
 }
 if (typeof token !== 'string' || !/^[A-Za-z0-9_-]{20,300}$/.test(token)) throw new Error('Некорректная сессия');
 if (!safeStorage.isEncryptionAvailable()) throw new Error('Хранилище Windows недоступно');
 await fs.mkdir(path.dirname(file), { recursive: true });
 const temp = file + '.tmp';
 await fs.writeFile(temp, safeStorage.encryptString(token), { mode: 0o600 });
 await fs.rename(temp, file);
 return { ok: true };
}

const GAME_SPECS = [
  {
    game: 'GTA V',
    steam: ['Grand Theft Auto V', 'GTAV'],
    direct: [
      '%ProgramFiles%\\Rockstar Games\\Grand Theft Auto V',
      '%ProgramFiles(x86)%\\Rockstar Games\\Grand Theft Auto V',
      '%ProgramFiles%\\Epic Games\\GTAV',
      '%USERPROFILE%\\Games\\Grand Theft Auto V',
    ],
  },
  {
    game: 'Roblox',
    steam: [],
    direct: [
      '%LOCALAPPDATA%\\Roblox\\Versions',
      '%ProgramFiles(x86)%\\Roblox',
      '%ProgramFiles%\\Roblox',
    ],
  },
  {
    game: 'Standoff 2',
    steam: ['Standoff 2', 'Standoff2'],
    direct: [
      '%ProgramFiles%\\Standoff 2',
      '%ProgramFiles(x86)%\\Standoff 2',
      '%LOCALAPPDATA%\\Standoff 2',
      '%USERPROFILE%\\Games\\Standoff 2',
    ],
  },
  {
    game: 'Minecraft',
    steam: [],
    direct: [
      '%APPDATA%\\.minecraft',
      '%LOCALAPPDATA%\\Packages\\Microsoft.MinecraftUWP_8wekyb3d8bbwe\\LocalState\\games\\com.mojang',
      '%USERPROFILE%\\curseforge\\minecraft\\Instances',
    ],
  },
  {
    game: 'CS2',
    steam: ['Counter-Strike Global Offensive'],
    direct: [
      '%ProgramFiles(x86)%\\Steam\\steamapps\\common\\Counter-Strike Global Offensive',
    ],
  },
  {
    game: 'Dota 2',
    steam: ['dota 2 beta'],
    direct: [
      '%ProgramFiles(x86)%\\Steam\\steamapps\\common\\dota 2 beta',
    ],
  },
  {
    game: 'Rust',
    steam: ['Rust'],
    direct: [
      '%ProgramFiles(x86)%\\Steam\\steamapps\\common\\Rust',
    ],
  },
];

function expandPath(input) {
  return input.replace(/%([^%]+)%/g, (_match, name) => process.env[name] || '');
}

function isDirectory(target) {
  try {
    return fsSync.statSync(target).isDirectory();
  } catch {
    return false;
  }
}

function collectSteamCommonRoots() {
  const roots = new Set();
  const addRoot = (root) => {
    if (!root) return;
    const common = path.join(root, 'steamapps', 'common');
    if (isDirectory(common)) roots.add(common);
    const manifest = path.join(root, 'steamapps', 'libraryfolders.vdf');
    try {
      const text = fsSync.readFileSync(manifest, 'utf8');
      for (const match of text.matchAll(/"path"\s+"([^"]+)"/g)) {
        const libraryRoot = match[1].replace(/\\\\/g, '\\');
        const libraryCommon = path.join(libraryRoot, 'steamapps', 'common');
        if (isDirectory(libraryCommon)) roots.add(libraryCommon);
      }
    } catch {
      // Steam may not be installed in this location.
    }
  };

  addRoot(process.env['ProgramFiles(x86)'] ? path.join(process.env['ProgramFiles(x86)'], 'Steam') : '');
  addRoot(process.env.ProgramFiles ? path.join(process.env.ProgramFiles, 'Steam') : '');
  addRoot(process.env.LOCALAPPDATA ? path.join(process.env.LOCALAPPDATA, 'Steam') : '');
  for (let code = 67; code <= 90; code += 1) {
    const drive = String.fromCharCode(code) + ':\\';
    addRoot(path.join(drive, 'SteamLibrary'));
    addRoot(path.join(drive, 'Games', 'SteamLibrary'));
  }
  return [...roots];
}

function detectGames() {
  const steamRoots = collectSteamCommonRoots();
  const detected = {};
  for (const spec of GAME_SPECS) {
    const candidates = [];
    for (const direct of spec.direct) {
      const expanded = expandPath(direct);
      if (expanded) candidates.push(expanded);
    }
    for (const root of steamRoots) {
      for (const folder of spec.steam) candidates.push(path.join(root, folder));
    }
    const found = candidates.find(isDirectory);
    if (found) detected[spec.game] = found;
  }
  return { detected, scannedAt: new Date().toISOString() };
}

async function resolveProbe(target) {
  const fallback = app.getPath('userData');
  if (!target || typeof target !== 'string') {
    return path.parse(fallback).root;
  }
  const resolved = path.resolve(target.trim());
  const root = path.parse(resolved).root;
  return root || path.parse(fallback).root;
}

async function storageInfo(target) {
  try {
    const probe = await resolveProbe(target);
    const stats = await fs.statfs(probe);
    const blockSize = Number(stats.bsize);
    const total = Number(stats.blocks) * blockSize;
    const free = Number(stats.bavail) * blockSize;
    const used = Math.max(0, total - free);
    return {
      ok: true,
      path: probe,
      label: probe.replace(/[\\/]+$/, ''),
      total,
      free,
      used,
      percent: total > 0 ? Math.round((used / total) * 100) : 0,
    };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : 'Не удалось получить данные диска' };
  }
}

function systemInfo() {
  const cpus = os.cpus();
  return {
    platform: process.platform,
    release: typeof process.getSystemVersion === 'function' ? process.getSystemVersion() : os.release(),
    arch: process.arch,
    cpuModel: cpus[0]?.model?.trim() || 'Неизвестный процессор',
    cores: cpus.length,
    memory: os.totalmem(),
    hostname: os.hostname(),
  };
}

function createWindow() {
  const window = new BrowserWindow({
    width: 1380,
    height: 880,
    minWidth: 960,
    minHeight: 640,
    show: false,
    frame: false,
    backgroundColor: '#080907',
    title: 'MODSTACK Launcher',
    icon: path.join(__dirname, '..', 'build', 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      devTools: isDev,
      backgroundThrottling: false,
    },
  });

  mainWindow = window;
  Menu.setApplicationMenu(null);

  const target = isDev
    ? `${process.env.VITE_DEV_SERVER_URL}/#/launcher`
    : `${productionFile}#/launcher`;

  window.loadURL(target);
  window.once('ready-to-show', () => window.show());

  const notifyMaximized = () => {
    if (!window.isDestroyed()) window.webContents.send('window:maximized', window.isMaximized());
  };

  window.on('maximize', notifyMaximized);
  window.on('unmaximize', notifyMaximized);
  window.on('closed', () => {
    if (mainWindow === window) mainWindow = null;
  });

  window.webContents.setWindowOpenHandler(({ url }) => {
    openExternalSafe(url);
    return { action: 'deny' };
});

window.webContents.on('will-navigate', (event, url) => {
    if (isAllowedPageUrl(url)) return;
    event.preventDefault();
    openExternalSafe(url);
});

if (!isDev) {
    window.webContents.on('before-input-event', (event, input) => {
        if (input.type !== 'keyDown') return;
        const key = String(input.key || '').toLowerCase();
        const devtoolsCombo = input.control && input.shift && (key === 'i' || key === 'j');
        if (key === 'f12' || devtoolsCombo) event.preventDefault();
    });
}

return window;
}

function windowFromEvent(event) {
  return BrowserWindow.fromWebContents(event.sender);
}

secureHandle('mods:pick-folder', async () => {
  const owner = mainWindow ?? BrowserWindow.getFocusedWindow();
  const options = {
    title: 'Куда складывать моды и конфиги',
    defaultPath: path.join(app.getPath('userData'), 'mods'),
    properties: ['openDirectory', 'createDirectory'],
  };
  const result = owner ? await dialog.showOpenDialog(owner, options) : await dialog.showOpenDialog(options);
  return result.canceled ? null : result.filePaths[0] || null;
});

secureHandle('mods:open-folder', async (_event, target) => {
  const fallback = path.join(app.getPath('userData'), 'mods');
  const folder = typeof target === 'string' && target.trim() ? target.trim() : fallback;
  if (!path.isAbsolute(folder)) return { ok: false, error: 'Нужен абсолютный путь к папке' };
  try {
    await fs.mkdir(folder, { recursive: true });
    const error = await shell.openPath(folder);
    return error ? { ok: false, error } : { ok: true };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : 'Не удалось открыть папку' };
  }
});

secureHandle('games:detect', () => detectGames());

secureHandle('games:pick-folder', async (_event, game, current) => {
  const owner = mainWindow ?? BrowserWindow.getFocusedWindow();
  const safeGame = typeof game === 'string' && game.trim() ? game.trim() : 'Игра';
  const fallback = typeof current === 'string' && isDirectory(current) ? current : app.getPath('home');
  const options = {
    title: 'Папка игры ' + safeGame,
    defaultPath: fallback,
    buttonLabel: 'Выбрать папку',
    properties: ['openDirectory'],
  };
  const result = owner ? await dialog.showOpenDialog(owner, options) : await dialog.showOpenDialog(options);
  return result.canceled ? null : result.filePaths[0] || null;
});

secureHandle('games:open-folder', async (_event, target) => {
  if (typeof target !== 'string' || !path.isAbsolute(target.trim())) {
    return { ok: false, error: 'Сначала выберите папку игры' };
  }
  const folder = target.trim();
  if (!isDirectory(folder)) return { ok: false, error: 'Папка не найдена. Проверьте путь.' };
  const error = await shell.openPath(folder);
  return error ? { ok: false, error } : { ok: true };
});

secureHandle('system:storage', (_event, target) => storageInfo(target));
secureHandle('system:info', () => systemInfo());

secureHandle('app:paths', () => ({
  userData: app.getPath('userData'),
  mods: path.join(app.getPath('userData'), 'mods'),
  cache: app.getPath('cache'),
}));

secureHandle('app:open-data', async () => {
  const error = await shell.openPath(app.getPath('userData'));
  return error ? { ok: false, error } : { ok: true };
});

secureOn('window:minimize', (event) => windowFromEvent(event)?.minimize());
secureOn('window:toggle-maximize', (event) => {
  const window = windowFromEvent(event);
  if (!window) return;
  if (window.isMaximized()) window.unmaximize();
  else window.maximize();
});
secureOn('window:close', (event) => windowFromEvent(event)?.close());
secureHandle('app:security', () => ({
  packaged: app.isPackaged,
  tokenVault: safeStorage.isEncryptionAvailable(),
  devTools: isDev,
}));

secureHandle('market:save-file', async (event, payload) => {
  const rawName = path.basename(String(payload?.name || 'config.cfg')).replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120);
  if (!/\.(cfg|ini|toml|json|txt)$/i.test(rawName)) throw new Error('Недопустимое расширение конфига');
  const base64 = String(payload?.data || '');
  if (!base64 || base64.length > 3 * 1024 * 1024) throw new Error('Файл конфига пустой или больше 2 МБ');
  const buffer = Buffer.from(base64, 'base64');
  if (!buffer.length || buffer.length > 2 * 1024 * 1024) throw new Error('Файл конфига пустой или больше 2 МБ');
  if (buffer.includes(0)) throw new Error('Файл похож на бинарный');
  const owner = windowFromEvent(event) || mainWindow;
  const options = {
    title: 'Сохранить конфиг',
    defaultPath: path.join(app.getPath('documents'), rawName),
    filters: [{ name: 'Конфиг', extensions: ['cfg', 'ini', 'toml', 'json', 'txt'] }],
  };
  const result = owner ? await dialog.showSaveDialog(owner, options) : await dialog.showSaveDialog(options);
  if (result.canceled || !result.filePath) return { ok: false, canceled: true };
  await fs.writeFile(result.filePath, buffer);
  return { ok: true, path: result.filePath };
});

secureHandle('session:get', () => readSessionToken());
secureHandle('session:set', async (_event, token) => writeSessionToken(token === null ? null : String(token)));
secureHandle('window:is-maximized', (event) => Boolean(windowFromEvent(event)?.isMaximized()));

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (!mainWindow) return;
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  });

  app.on('web-contents-created', (_event, contents) => {
  contents.on('will-attach-webview', (event) => event.preventDefault());
});

app.whenReady().then(() => {
  app.setAppUserModelId('ru.modstack.launcher');
  const allowedPermissions = new Set(['clipboard-sanitized-write']);
  session.defaultSession.setPermissionRequestHandler((webContents, permission, callback) => {
    callback(Boolean(mainWindow && webContents === mainWindow.webContents && allowedPermissions.has(permission)));
  });
  session.defaultSession.setPermissionCheckHandler((_webContents, permission) => Boolean(mainWindow && _webContents === mainWindow.webContents && allowedPermissions.has(permission)));
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });
}
