const { ipcMain } = require("electron");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

function registerTestIpc() {
  ipcMain.handle("system:storage", async (_event, target) => {
    const root = target && path.parse(target).root ? path.parse(target).root : (process.env.SystemDrive || "C:\\");
    const stat = fs.statfsSync(root);
    const total = stat.blocks * stat.bsize;
    const free = stat.bavail * stat.bsize;
    const used = total - free;
    return { ok: true, path: root, label: root.replace(/\\$/, ""), total, free, used, percent: Math.round((used / total) * 100) };
  });
  ipcMain.handle("system:info", () => ({
    platform: process.platform,
    release: os.release(),
    arch: process.arch,
    cpuModel: os.cpus()[0]?.model?.trim() || "CPU",
    cores: os.cpus().length,
    memory: os.totalmem(),
    hostname: os.hostname(),
  }));
  const appData = process.env.APPDATA || path.join(os.homedir(), "AppData", "Roaming");
  const localAppData = process.env.LOCALAPPDATA || path.join(os.homedir(), "AppData", "Local");
  const userData = path.join(appData, "MODSTACK Launcher");
  ipcMain.handle("app:paths", () => ({
    userData,
    mods: path.join(userData, "mods"),
    cache: path.join(localAppData, "MODSTACK Launcher", "Cache"),
  }));
  ipcMain.handle("app:open-data", async () => ({ ok: true }));
  ipcMain.handle("games:detect", () => ({
    detected: {
      Minecraft: path.join(appData, ".minecraft"),
      "GTA V": "C:\\Program Files\\Rockstar Games\\Grand Theft Auto V",
      CS2: "D:\\SteamLibrary\\steamapps\\common\\Counter-Strike Global Offensive",
    },
    scannedAt: new Date().toISOString(),
  }));
  ipcMain.handle("games:pick-folder", async () => "C:\\Games\\MODSTACK Test");
  ipcMain.handle("games:open-folder", async () => ({ ok: true }));
  ipcMain.handle("mods:pick-folder", async () => path.join(userData, "mods"));
  ipcMain.handle("mods:open-folder", async () => ({ ok: true }));
ipcMain.handle("market:save-file", async (_event, payload) => ({ ok: true, path: path.join(os.homedir(), "Downloads", String(payload?.name || "config.cfg")) }));
 let testSessionToken = null;
 ipcMain.handle("session:get", () => testSessionToken);
 ipcMain.handle("session:set", (_event, token) => {
 testSessionToken = typeof token === "string" && token ? token : null;
 return { ok: true };
 });
}

module.exports = { registerTestIpc };
