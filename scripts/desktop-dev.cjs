const { spawn } = require('node:child_process');
const http = require('node:http');
const path = require('node:path');

const root = path.join(__dirname, '..');
const port = 5173;
const url = `http://127.0.0.1:${port}`;

function waitForServer(attempt = 0) {
  return new Promise((resolve, reject) => {
    const request = http.get(url, (response) => {
      response.resume();
      resolve();
    });
    request.on('error', () => {
      if (attempt > 100) {
        reject(new Error('Vite did not start in time.'));
        return;
      }
      setTimeout(() => waitForServer(attempt + 1).then(resolve, reject), 200);
    });
    request.setTimeout(1000, () => request.destroy());
  });
}

const vite = spawn(process.execPath, [path.join(root, 'node_modules', 'vite', 'bin', 'vite.js'), '--port', String(port), '--strictPort'], {
  cwd: root,
  stdio: 'inherit',
});

let electron = null;
let stopping = false;

function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  if (electron && !electron.killed) electron.kill();
  vite.kill();
  process.exit(code);
}

vite.on('exit', (code) => {
  if (!stopping && code && code !== 0) stop(code);
});

waitForServer()
  .then(() => {
    const electronPath = require('electron');
    const electronEnv = { ...process.env, VITE_DEV_SERVER_URL: url };
    delete electronEnv.ELECTRON_RUN_AS_NODE;
    electron = spawn(electronPath, ['.'], {
      cwd: root,
      stdio: 'inherit',
      env: electronEnv,
    });
    electron.on('exit', (code) => stop(code || 0));
  })
  .catch((error) => {
    console.error(error.message);
    stop(1);
  });

process.on('SIGINT', () => stop(0));
process.on('SIGTERM', () => stop(0));
