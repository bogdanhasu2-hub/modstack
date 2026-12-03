const { app, BrowserWindow } = require("electron");
const path = require("node:path");
const { registerTestIpc } = require("./test-ipc.cjs");
registerTestIpc();
app.whenReady().then(async () => {
  const win = new BrowserWindow({ width: 1396, height: 888, show: false, frame: false, webPreferences: { preload: path.join(__dirname, "../electron/preload.cjs"), contextIsolation: true, sandbox: true } });
  win.webContents.on("console-message", (_event, level, message) => console.log("RENDERER", level, message));
  await win.loadFile(path.join(__dirname, "../dist/index.html"), { hash: "/launcher" });
  await new Promise((r) => setTimeout(r, 2500));
  const after = await win.webContents.executeJavaScript(`(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    document.querySelector(".l2-sidebar-links button")?.click();
    await wait(2200);
    const tabs = [...document.querySelectorAll(".l2-settings-nav button")];
    const folderTab = tabs.find((el) => el.textContent.includes("Папки игр"));
    folderTab?.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, button: 0 }));
    await wait(900);
    return {
      tabs: tabs.map((el) => ({ text: el.textContent.trim(), state: el.dataset.state, selected: el.getAttribute("aria-selected") })),
      active: document.querySelector(".l2-settings-nav button[data-state=active]")?.textContent,
      panel: document.querySelector(".l2-settings-panel .l2-panel-head h2")?.textContent,
      panels: [...document.querySelectorAll(".l2-settings-panel")].map((el) => ({ hidden: el.hidden, state: el.dataset.state, head: el.querySelector("h2")?.textContent })),
      folders: document.querySelectorAll(".l2-game-path-row").length
    };
  })()`);
  console.log("AFTER", JSON.stringify(after, null, 2));
  app.quit();
});
