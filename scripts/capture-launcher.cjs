const { app, BrowserWindow } = require("electron");
const path = require("node:path");
const fs = require("node:fs");
const { registerTestIpc } = require("./test-ipc.cjs");

const mode = process.argv[2] || "home";
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const logFile = path.join(__dirname, "../artifacts/capture-debug.log");
const log = (message) => fs.appendFileSync(logFile, new Date().toISOString() + " " + message + "\n");

registerTestIpc();

app.whenReady().then(async () => {
  try {
    log("ready " + mode);
    const win = new BrowserWindow({
      width: 1396,
      height: 888,
      show: false,
      frame: false,
      backgroundColor: "#080907",
      webPreferences: {
        preload: path.join(__dirname, "../electron/preload.cjs"),
        contextIsolation: true,
        sandbox: true,
        backgroundThrottling: false,
      },
    });
    await win.loadFile(path.join(__dirname, "../dist/index.html"), { hash: "/launcher" });
    await wait(1200);
    await win.webContents.executeJavaScript("window.localStorage.clear()");
    await win.reload();
    await wait(1600);
    log("loaded");

    const clickNav = async (label) => {
      await win.webContents.executeJavaScript(`
        (() => {
          const button = [...document.querySelectorAll(".l2-nav-item")].find((el) => el.textContent.includes(${JSON.stringify(label)}));
          button?.click();
          return Boolean(button);
        })()
      `);
      await wait(700);
    };

    const clickSettings = async (label) => {
      await win.webContents.executeJavaScript(`document.querySelector(".l2-sidebar-links button")?.click()`);
      await wait(2200);
      await win.webContents.executeJavaScript(`
        (() => {
          const button = [...document.querySelectorAll(".l2-settings-nav button")].find((el) => el.textContent.includes(${JSON.stringify(label)}));
          button?.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, button: 0 }));
          return Boolean(button);
        })()
      `);
      await wait(1000);
    };

    if (["mods", "configs", "store", "injectors", "settings"].includes(mode)) {
      const labels = { mods: "Моды", configs: "Конфиги", store: "Поддержать", injectors: "Загрузчики", settings: "Настройки" };
      await clickNav(labels[mode]);
    }

    if (mode === "settings-game") await clickSettings("Игровой профиль");
    if (mode === "settings-folders") await clickSettings("Папки игр");
    if (mode === "settings-appearance") await clickSettings("Внешний вид");
    if (mode === "settings-system") await clickSettings("Система");

    if (mode === "folder-dialog") {
      await win.webContents.executeJavaScript(`(() => { document.querySelector(".l2-game-card .l2-folder-line")?.click(); return true; })()`);
      await wait(1000);
    }

    if (mode === "donate") {
      await win.webContents.executeJavaScript(`(() => { document.querySelector(".l2-donate-btn")?.click(); return true; })()`);
      await wait(1100);
    }

    const state = await win.webContents.executeJavaScript(`({
      settings: Boolean(document.querySelector(".l2-settings-layout")),
      dialog: Boolean(document.querySelector(".l2-dialog")),
      donate: Boolean(document.querySelector(".donate-modal")),
      title: document.querySelector(".l2-page-head h1, .l2-settings-head h1")?.textContent || "",
    })`);
    log("state " + JSON.stringify(state));

    await win.webContents.executeJavaScript("document.querySelector(\".l2-scroll\")?.scrollTo(0, 0)");
    win.showInactive();
    win.webContents.invalidate();
    await wait(650);
    log("capturing");
    const image = await win.webContents.capturePage();
    const output = path.join(__dirname, "../artifacts", `launcher-${mode}.png`);
    fs.mkdirSync(path.dirname(output), { recursive: true });
    fs.writeFileSync(output, image.toPNG());
    log("captured " + output);
    app.quit();
  } catch (error) {
    log("error " + error.stack);
    app.exit(4);
  }
});
