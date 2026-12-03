const { app, BrowserWindow } = require("electron");
const fs = require("node:fs");
const path = require("node:path");
const { registerTestIpc } = require("./test-ipc.cjs");

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

registerTestIpc();

app.whenReady().then(async () => {
  try {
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
    await win.loadFile(path.join(__dirname, "../dist/index.html"), { hash: "/launcher" });
    await wait(1400);
    await win.webContents.executeJavaScript("window.localStorage.clear()");
    await win.reload();
    await wait(2500);

    const result = await win.webContents.executeJavaScript(`
      (async () => {
        const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
        const text = (selector) => document.querySelector(selector)?.textContent?.trim() || "";
        const clickText = (selector, needle) => {
          const node = [...document.querySelectorAll(selector)].find((el) => el.textContent.includes(needle));
          node?.click();
          return Boolean(node);
        };
        const pressRadix = (selector, needle) => {
          const node = [...document.querySelectorAll(selector)].find((el) => el.textContent.includes(needle));
          node?.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, button: 0 }));
          return Boolean(node);
        };
        const setInput = (input, value) => {
          if (!input) return false;
          const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
          setter.call(input, value);
          input.dispatchEvent(new Event("input", { bubbles: true }));
          return true;
        };
        const report = {};

        report.homeCards = document.querySelectorAll(".l2-game-card").length;
        report.games = [...document.querySelectorAll(".l2-game-cover-copy h2")].map((el) => el.textContent.trim());
        report.hasRust = report.games.some((game) => game.toLowerCase().includes("rust"));
        report.packsRemoved = ![...document.querySelectorAll(".l2-nav-item")].some((el) => el.textContent.includes("Сборки"));
        report.noPackCards = document.querySelectorAll(".discover-pack-card, .library-pack-card").length === 0;
        report.noFakeStorage = !document.body.innerText.includes("18.4 / 64");
        report.storageLabel = text(".l2-storage-head strong");
        report.storageFree = text(".l2-storage-meta span");
        report.detectApi = Boolean(window.modstack?.detectGames && window.modstack?.pickGameFolder && window.modstack?.getStorageInfo && window.modstack?.getSystemInfo && window.modstack?.saveConfigFile);

        document.querySelector(".l2-game-card .l2-folder-line")?.click();
        await wait(550);
        report.folderDialog = Boolean(document.querySelector(".l2-dialog"));
        report.folderDialogTitle = text(".l2-dialog h2");
        const dialogInput = document.querySelector(".l2-dialog input");
        report.folderInput = setInput(dialogInput, "C:/Games/GTA V");
        await wait(200);
        document.querySelector(".l2-dialog-actions .l2-btn-primary")?.click();
        await wait(900);
        report.folderSaved = document.querySelector(".l2-game-card .l2-folder-line span")?.textContent.includes("GTA V") || false;
        report.folderDialogClosed = !document.querySelector(".l2-dialog");

        clickText(".l2-page-actions button", "Найти игры");
        await wait(1100);
        report.detectedReadyCards = document.querySelectorAll(".l2-game-state.is-ready").length;

        document.querySelector(".l2-donate-btn")?.click();
        await wait(900);
        const donate = document.querySelector(".donate-modal");
        report.donateModal = Boolean(donate);
        report.donateMethods = donate?.querySelectorAll(".donate-method").length;
        report.donateFreeCopy = donate?.innerText.includes("Моды и кфг каталога бесплатны") || false;
        report.donateDemoNote = donate?.innerText.includes("Демо-режим") || false;
        report.donateShare = Boolean(donate?.querySelector(".donate-share"));
        report.noPrices = !/[₽$€]/.test(document.body.innerText);
        donate?.querySelector(".modal-close")?.click();
 await wait(500);

 clickText(".l2-nav-item", "Поддержать");
 await wait(900);
 document.querySelector(".donate-beta-panel button")?.click();
 await wait(1000);
 const beta = document.querySelector(".beta-modal");
 report.betaModal = Boolean(beta);
 report.betaConsent = Boolean(beta?.querySelector(".beta-consent input"));
 report.betaHonest = beta?.innerText.includes("Автоматических писем и гарантированного доступа нет") || false;
 report.betaGames = beta?.querySelectorAll(".beta-game").length || 0;
 beta?.querySelector(".modal-close")?.click();
 await wait(500);
        await wait(500);

        clickText(".l2-nav-item", "Моды");
        await wait(900);
        report.modsTab = Boolean(document.querySelector(".launcher-tab-content"));

        clickText(".l2-nav-item", "Конфиги");
        await wait(900);
        report.configCards = document.querySelectorAll(".owned-config, .recommend-config").length;
        report.configFree = document.body.innerText.includes("FREE") && !/[₽$€]/.test(document.body.innerText);

        clickText(".l2-nav-item", "Загрузчики");
        await wait(900);
        report.injectorsTab = document.body.innerText.includes("Только официальные загрузчики");
        report.noDllInjection = document.body.innerText.includes("NO DLL") && document.body.innerText.toLowerCase().includes("dll-инъекций");
        report.injectorCards = document.querySelectorAll(".injector-card").length;

clickText(".l2-nav-item", "Маркет кфг");
await wait(1200);
report.marketTab = Boolean(document.querySelector(".market-shell"));
report.marketTabs = document.querySelectorAll(".market-tabs button").length;
report.marketSafety = document.querySelector(".market-shell")?.innerText.includes("Читы, DLL") || false;
report.marketNoAimbot = !document.body.innerText.toLowerCase().includes("aimbot");
clickText(".market-tabs button", "Продать кфг");
await wait(400);
report.marketForm = Boolean(document.querySelector(".market-form")) && Boolean(document.querySelector('.market-drop input[type="file"]'));
report.marketFileTypes = document.querySelector('.market-drop input[type="file"]')?.accept || "";

        document.querySelector(".l2-sidebar-links button")?.click();
        await wait(2300);
        report.settingsTabs = document.querySelectorAll(".l2-settings-nav button").length;
        pressRadix(".l2-settings-nav button", "Папки игр");
        await wait(900);
        report.gamePathRows = document.querySelectorAll(".l2-game-path-row").length;
        report.configuredPath = document.body.innerText.includes("C:/Games/GTA V");
        report.detectedRows = document.querySelectorAll(".l2-path-state.is-ready").length;

        pressRadix(".l2-settings-nav button", "Внешний вид");
        await wait(700);
        const swatches = [...document.querySelectorAll(".l2-accent")];
        report.accentSwatches = swatches.length;
        swatches.find((el) => el.textContent.includes("Фиалка"))?.click();
        await wait(300);
        report.accentApplied = document.documentElement.dataset.launcherAccent === "violet";
        clickText(".l2-segmented button", "Компактно");
        await wait(300);
        report.densityApplied = document.documentElement.dataset.launcherDensity === "compact";
        const motionRow = [...document.querySelectorAll(".l2-setting-row")].find((el) => el.textContent.includes("Меньше анимаций"));
        motionRow?.querySelector(".l2-switch")?.click();
        await wait(300);
        report.motionApplied = document.documentElement.dataset.launcherMotion === "off";
        swatches.find((el) => el.textContent.includes("Лайм"))?.click();
        clickText(".l2-segmented button", "Свободно");
        motionRow?.querySelector(".l2-switch")?.click();
        await wait(300);

        pressRadix(".l2-settings-nav button", "Система");
        await wait(1000);
        report.systemCores = text(".l2-system-card:nth-child(1) small");
        report.systemMemory = text(".l2-system-card:nth-child(2) strong");
        report.storageFactCount = document.querySelectorAll(".l2-storage-facts div").length;
        report.storageValues = [...document.querySelectorAll(".l2-storage-facts strong")].map((el) => el.textContent.trim());
        report.storageReal = report.storageValues.length === 3 && report.storageValues.every((value) => value && value !== "—");
        report.settingsNoFakeRam = !document.body.innerText.includes("8 ядер / 16 потоков");
 report.securityCard = document.body.innerText.includes("Защита лаунчера");
 report.securityFuses = document.body.innerText.includes("ASAR-контроль целостности");
 report.securityDpapi = document.body.innerText.includes("DPAPI");

        clickText(".l2-nav-item", "Игры");
 await wait(1000);
        await wait(700);
        const gameSearch = document.querySelector(".l2-inline-search input");
        setInput(gameSearch, "Minecraft");
 await wait(800);
        await wait(700);
        report.searchGameCards = document.querySelectorAll(".l2-game-card").length;
 report.searchCardText = document.querySelector(".l2-game-card")?.innerText.slice(0, 80) || "";
 report.searchMinecraftText = report.searchCardText.includes("Minecraft");
 report.searchInput = Boolean(gameSearch);
 report.searchFiltersGames = report.searchGameCards === 1 && report.searchMinecraftText;
        report.noPacksAfterSearch = !document.body.innerText.includes("Сборки");
        return report;
      })()
    `);

    fs.mkdirSync(path.join(__dirname, "../release"), { recursive: true });
    fs.writeFileSync(path.join(__dirname, "../release/smoke-report.json"), JSON.stringify(result, null, 2));
    console.log(JSON.stringify(result));
    app.quit();
  } catch (error) {
    console.error("SMOKE FAILED", error);
    fs.mkdirSync(path.join(__dirname, "../release"), { recursive: true });
    fs.writeFileSync(path.join(__dirname, "../release/smoke-error.txt"), String(error && error.stack || error));
    app.exit(1);
  }
});
