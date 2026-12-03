import fs from 'node:fs';
import path from 'node:path';

// Local development convenience: load .env before db.mjs reads DATABASE_URL.
// Existing process.env values always win, so Render/Turso env vars are untouched.
const envFile = path.resolve(process.cwd(), '.env');
if (fs.existsSync(envFile) && typeof process.loadEnvFile === 'function') {
  try {
    process.loadEnvFile(envFile);
  } catch (error) {
    console.warn('[modstack] could not read .env:', error.message);
  }
}
