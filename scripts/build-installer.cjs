const { existsSync, readdirSync, readFileSync, statSync } = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const root = path.resolve(__dirname, "..");
const pkg = JSON.parse(readFileSync(path.join(root, "package.json"), "utf8"));
const version = String(pkg.version || "").split(".").slice(0, 3).join(".");
if (!/^\d+\.\d+\.\d+$/.test(version)) {
  console.error("Некорректная версия в package.json: " + pkg.version);
  process.exit(1);
}

function findMakensis(dir) {
  if (!existsSync(dir)) return [];
  const found = [];
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    let stat;
    try { stat = statSync(full); } catch { continue; }
    if (stat.isDirectory()) {
      found.push(...findMakensis(full));
    } else if (entry.toLowerCase() === "makensis.exe") {
      found.push(full);
    }
  }
  return found;
}

const candidates = [
  ...findMakensis(path.join(process.env.LOCALAPPDATA || "", "electron-builder", "Cache")),
  path.join(process.env.ProgramFiles || "C:\\Program Files", "NSIS", "makensis.exe"),
  path.join(process.env["ProgramFiles(x86)"] || "C:\\Program Files (x86)", "NSIS", "makensis.exe"),
].filter((candidate) => existsSync(candidate));
if (!candidates.length) {
  console.error("makensis.exe не найден. Соберите portable через electron-builder или установите NSIS 3.");
  process.exit(1);
}

const makensis = candidates[0];
console.log("[modstack] makensis: " + makensis);
const result = spawnSync(makensis, ["/V2", "/INPUTCHARSET", "UTF8", "/DAPP_VERSION=" + version, "installer.nsi"], {
  cwd: root,
  stdio: "inherit",
});
if (result.error) {
  console.error(result.error);
  process.exit(1);
}
if (result.status !== 0) {
  console.error("Сборка установщика завершилась с кодом " + result.status);
  process.exit(result.status || 1);
}
const artifact = path.join(root, "release", "MODSTACK-Setup-" + version + ".exe");
if (!existsSync(artifact)) {
  console.error("Установщик не найден: " + artifact);
  process.exit(1);
}
console.log("[modstack] installer: " + artifact + " (" + (statSync(artifact).size / 1024 / 1024).toFixed(1) + " MB)");
