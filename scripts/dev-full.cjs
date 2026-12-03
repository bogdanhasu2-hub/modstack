const { spawn } = require("node:child_process");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const children = [];
let stopping = false;

function start(label, args) {
  const child = spawn(process.execPath, args, { cwd: root, stdio: "inherit", env: process.env });
  child.on("exit", (code) => {
    if (!stopping) {
      console.log(`[${label}] exited with ${code}`);
      stop(code || 0);
    }
  });
  children.push(child);
  return child;
}

function stop(code) {
  if (stopping) return;
  stopping = true;
  for (const child of children) {
    if (!child.killed) child.kill();
  }
  setTimeout(() => process.exit(code), 300);
}

start("api", [path.join(root, "server", "index.mjs")]);
setTimeout(() => start("vite", [path.join(root, "node_modules", "vite", "bin", "vite.js"), "--host", "0.0.0.0"]), 700);

process.on("SIGINT", () => stop(0));
process.on("SIGTERM", () => stop(0));
