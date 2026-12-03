const { app, BrowserWindow } = require("electron");
const path = require("node:path");
const fs = require("node:fs");

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

app.whenReady().then(async () => {
  const win = new BrowserWindow({
    width: 1440,
    height: 1100,
    show: false,
    frame: false,
    backgroundColor: "#f1eee3",
    webPreferences: { contextIsolation: true, sandbox: true, backgroundThrottling: false },
  });

  await win.loadFile(path.join(__dirname, "../dist/index.html"), { hash: "/" });
  await wait(1600);

  const shots = [
    { name: "site-top", selectors: null, offset: 0 },
    { name: "site-packs", selectors: ".packs-section", offset: 22 },
    { name: "site-control", selectors: ".control-section", offset: 26 },
    { name: "site-mods", selectors: ".mods-section", offset: 26 },
    { name: "site-configs", selectors: ".config-shop", offset: 0 },
    { name: "site-cta", selectors: ".final-cta", offset: 42 },
  ];

  for (const shot of shots) {
    if (shot.selectors) {
      await win.webContents.executeJavaScript(`
        (() => {
          const el = document.querySelector(${JSON.stringify(shot.selectors)});
          if (!el) return null;
          window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - ${shot.offset});
          return Math.round(window.scrollY);
        })()
      `);
    } else {
      await win.webContents.executeJavaScript("window.scrollTo(0, 0)");
    }
    await wait(700);
    win.webContents.invalidate();
    await wait(350);
    const image = await win.webContents.capturePage();
    const output = path.join(__dirname, "../artifacts", `${shot.name}.png`);
    fs.mkdirSync(path.dirname(output), { recursive: true });
    fs.writeFileSync(output, image.toPNG());
    console.log(output + "|" + image.getSize().width + "x" + image.getSize().height);
  }

  win.setContentSize(390, 844);
  await wait(500);
  await win.webContents.executeJavaScript("document.querySelector('.menu-toggle')?.click()");
  await wait(600);
  win.webContents.invalidate();
  await wait(300);
  let menuImage = await win.webContents.capturePage();
  let menuOutput = path.join(__dirname, "../artifacts", "site-mobile-menu.png");
  fs.writeFileSync(menuOutput, menuImage.toPNG());
  console.log(menuOutput + "|" + menuImage.getSize().width + "x" + menuImage.getSize().height);
  await win.webContents.executeJavaScript("document.querySelector('.menu-toggle')?.click()");
  await wait(500);
  const mobileShots = [
    { name: "site-mobile-top", selector: null, offset: 0 },
    { name: "site-mobile-packs", selector: ".packs-section", offset: 20 },
    { name: "site-mobile-configs", selector: ".config-shop", offset: 0 },
  ];
  for (const shot of mobileShots) {
    if (shot.selector) {
      await win.webContents.executeJavaScript(`
        (() => {
          const el = document.querySelector(${JSON.stringify(shot.selector)});
          if (!el) return null;
          window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - ${shot.offset});
          return Math.round(window.scrollY);
        })()
      `);
    } else {
      await win.webContents.executeJavaScript("window.scrollTo(0, 0)");
    }
    await wait(650);
    win.webContents.invalidate();
    await wait(300);
    const image = await win.webContents.capturePage();
    const output = path.join(__dirname, "../artifacts", `${shot.name}.png`);
    fs.writeFileSync(output, image.toPNG());
    console.log(output + "|" + image.getSize().width + "x" + image.getSize().height);
  }

  app.quit();
});
