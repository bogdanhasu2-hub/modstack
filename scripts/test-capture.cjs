const { app, BrowserWindow } = require("electron");
const path = require("node:path");
const fs = require("node:fs");
const logFile = path.join(__dirname, "../artifacts/capture-debug.log");
fs.mkdirSync(path.dirname(logFile), { recursive: true });
const log = (message) => fs.appendFileSync(logFile, new Date().toISOString() + " " + message + "\n");
log("start");
process.on("uncaughtException", (error) => { log("uncaught " + error.stack); app.exit(3); });
setTimeout(() => { log("hard timeout"); app.exit(2); }, 20000);
app.whenReady().then(async () => {
  log("ready");
  const win = new BrowserWindow({
    width: 1396,
    height: 888,
    show: false,
    frame: false,
    webPreferences: {
      preload: path.join(__dirname, "../electron/preload.cjs"),
      contextIsolation: true,
      sandbox: true,
      backgroundThrottling: false,
    },
  });
  log("window");
  win.webContents.on("console-message", (_event, level, message) => log("renderer " + level + " " + message));
  win.webContents.on("did-fail-load", (_event, code, description) => log("fail " + code + " " + description));
  win.webContents.on("render-process-gone", (_event, details) => log("gone " + JSON.stringify(details)));
  await win.loadFile(path.join(__dirname, "../dist/index.html"), { hash: "/launcher" });
  log("loaded");
  await win.webContents.executeJavaScript("window.localStorage.clear()");
  log("cleared");
  await win.reload();
  log("reloaded");
  await new Promise((resolve) => setTimeout(resolve, 2000));
  log("waited");
  const image = await win.webContents.capturePage();
  fs.writeFileSync(path.join(__dirname, "../artifacts/test-capture.png"), image.toPNG());
  log("captured " + image.getSize().width + "x" + image.getSize().height);
  app.quit();
}).catch((error) => { log("promise " + error.stack); app.exit(4); });
