import './env.mjs';
import express from 'express';
import compression from 'compression';
import multer from 'multer';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { migrate, all, one, execute } from './db.mjs';
import { seed } from './seed.mjs';
import { hashPassword, verifyPassword, newToken, hashToken, newId, slugify, publicUser, usernameKey } from './security.mjs';

const __dirname = globalThis.__MODSTACK_WORKER__ ? '' : path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = Number(process.env.PORT || 8787);
const isProduction = process.env.NODE_ENV === 'production';
const SESSION_TTL = 30 * 24 * 60 * 60 * 1000;
const COOKIE = 'modstack_session';
const KNOWN_GAMES = ['GTA V', 'Roblox', 'Standoff 2', 'Minecraft', 'CS2', 'Dota 2', 'Rust'];
const trustProxySetting = process.env.TRUST_PROXY ?? (isProduction ? '1' : '0');
app.set('trust proxy', /^\d+$/.test(trustProxySetting) ? Number(trustProxySetting) : trustProxySetting === 'true' ? true : trustProxySetting === 'false' ? false : trustProxySetting);
app.disable('x-powered-by');

const allowedOrigins = new Set(
  (process.env.APP_ORIGIN || 'http://localhost:5173,http://127.0.0.1:5173,http://localhost:8787,http://127.0.0.1:8787,http://localhost:4173,http://127.0.0.1:4173')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean),
);
allowedOrigins.add('null');
if (process.env.PUBLIC_ORIGIN) allowedOrigins.add(process.env.PUBLIC_ORIGIN);
// Render provides the canonical service URL even before PUBLIC_ORIGIN is set.
if (process.env.RENDER_EXTERNAL_URL) allowedOrigins.add(process.env.RENDER_EXTERNAL_URL);

app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (origin && allowedOrigins.has(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
    res.setHeader('Vary', 'Origin');
  }
  if (req.method === 'OPTIONS') return res.status(204).end();
  next();
});
app.use((req, res, next) => {
 const origin = req.headers.origin;
 if (!origin) return next();
 const hasBearer = String(req.headers.authorization || '').startsWith('Bearer ');
 const authOpen = ['/api/auth/login', '/api/auth/register', '/api/auth/logout'].includes(req.path);
 const originBlocked = !allowedOrigins.has(origin);
 const ambientCookies = Boolean(req.headers.cookie) && !hasBearer;
 if (origin === 'null') {
 if (ambientCookies && req.path.startsWith('/api/') && !authOpen) return fail(res, 403, 'Кросс-доменный запрос отклонён');
 return next();
 }
 if (originBlocked) {
 if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return fail(res, 403, 'Источник запроса не разрешён');
 return next();
 }
 next();
});
app.use(compression({ threshold: 1024 }));
app.use(express.json({ limit: '1mb' }));
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('Content-Security-Policy', "default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none'; img-src 'self' data: blob: https:; font-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self' https:; form-action 'self'; worker-src 'self' blob:");
  if (isProduction) res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  next();
});

function parseCookies(header) {
  const result = {};
  String(header || '').split(';').forEach((part) => {
    const index = part.indexOf('=');
    if (index < 0) return;
    const key = part.slice(0, index).trim();
    const value = part.slice(index + 1).trim();
    if (key) { try { result[key] = decodeURIComponent(value); } catch { result[key] = value; } }
  });
  return result;
}

function cookieOptions() {
  return { httpOnly: true, sameSite: 'lax', secure: isProduction, maxAge: SESSION_TTL, path: '/' };
}

function readToken(req) {
  const header = String(req.headers.authorization || '');
  if (header.startsWith('Bearer ')) return header.slice(7).trim();
  const cookies = parseCookies(req.headers.cookie);
  return cookies[COOKIE] || '';
}

async function currentUser(req) {
  const token = readToken(req);
  if (!token) return null;
  const row = await one(
    'SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > ? LIMIT 1',
    [hashToken(token), Date.now()],
  );
  if (!row || Number(row.banned) === 1) return null;
  return row;
}

async function requireUser(req, res, next) {
  try {
    const user = await currentUser(req);
    if (!user) return res.status(401).json({ error: 'Нужно войти в аккаунт' });
    req.user = user;
    next();
  } catch (error) {
    next(error);
  }
}

async function requireAdmin(req, res, next) {
  try {
    const user = await currentUser(req);
    if (!user) return res.status(401).json({ error: 'Нужно войти в аккаунт' });
    if (user.role !== 'admin') return res.status(403).json({ error: 'Недостаточно прав' });
    req.user = user;
    next();
  } catch (error) {
    next(error);
  }
}

async function createSession(userId, req) {
  const token = newToken();
  const now = Date.now();
  await execute(
    'INSERT INTO sessions (token_hash, user_id, created_at, expires_at, user_agent) VALUES (?, ?, ?, ?, ?)',
    [hashToken(token), userId, now, now + SESSION_TTL, String(req.headers['user-agent'] || '').slice(0, 300)],
  );
  await execute('DELETE FROM sessions WHERE expires_at <= ?', [now]);
  return token;
}

function startSession(res, token) {
  res.cookie(COOKIE, token, cookieOptions());
}

function clearSession(res) {
  res.clearCookie(COOKIE, { ...cookieOptions(), maxAge: undefined });
}

const buckets = new Map();
function rateLimit(key, max, windowMs) {
  const now = Date.now();
  if (buckets.size > 20000) {
 for (const [oldKey, oldEntry] of buckets) if (oldEntry.resetAt <= Date.now()) buckets.delete(oldKey);
 if (buckets.size > 20000) buckets.clear();
 }
 const entry = buckets.get(key);
  if (!entry || entry.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  entry.count += 1;
  if (entry.count > max) return false;
  return true;
}
if (!globalThis.__MODSTACK_WORKER__) setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of buckets) if (entry.resetAt <= now) buckets.delete(key);
}, 10 * 60 * 1000).unref();

function clean(value, max = 300) {
  return String(value ?? '').trim().slice(0, max);
}
function validColor(value) {
  const text = String(value || '');
  return text.length === 7 && text.startsWith('#') && Array.from(text.slice(1)).every((char) => '0123456789abcdefABCDEF'.includes(char));
}
function validEmail(value) {
  const text = String(value || '');
  const parts = text.split('@');
  return text.length <= 160 && parts.length === 2 && parts[0].length > 0 && parts[1].includes('.') && !text.includes(' ');
}
function validUsername(value) {
  const text = String(value || '');
  return text.length >= 3 && text.length <= 20 && Array.from(text).every((char) => /[a-zA-Zа-яА-Я0-9_]/.test(char));
}
function validPassword(value) {
  const text = String(value || '');
  return text.length >= 8 && text.length <= 72 && /[A-Za-zА-Яа-я]/.test(text) && /[0-9]/.test(text);
}

const BETA_STATUSES = new Set(['new', 'review', 'invited', 'declined']);
const BETA_PLATFORMS = ['Windows 10', 'Windows 11', 'Windows 10/11', 'Другая ОС'];
const BETA_GAMES = new Set(KNOWN_GAMES);

const MARKET_STATUSES = new Set(['pending', 'approved', 'rejected', 'hidden']);
const MARKET_EXTENSIONS = new Set(['.cfg', '.ini', '.toml', '.json', '.txt']);
const MARKET_MAX_FILE = 2 * 1024 * 1024;
const CLOUD_MAX_FILE = Math.min(25 * 1024 * 1024, Math.max(1024 * 1024, Number(process.env.CLOUD_MAX_FILE_BYTES || 20 * 1024 * 1024)));
const CLOUD_QUOTA_BYTES = Number(process.env.CLOUD_QUOTA_BYTES || 250 * 1024 * 1024);
const CLOUD_EXTENSIONS = new Set(['.cfg', '.ini', '.toml', '.json', '.txt', '.yaml', '.yml', '.zip', '.rar', '.7z', '.pak', '.rpf', '.oiv', '.xml', '.lua']);
const CLOUD_ARCHIVE_EXTENSIONS = new Set(['.zip', '.rar', '.7z']);
const CLOUD_BLOCKED_EXTENSIONS = new Set(['.exe', '.dll', '.msi', '.bat', '.cmd', '.ps1', '.vbs', '.scr', '.sys', '.drv', '.asi', '.com', '.jar', '.lnk']);
const MARKET_BLOCKED = /(?<![\p{L}\p{N}_])(?:чит(?:ы|ер(?:а|у|ом|е|ы|ов|ам|ами|ах|ский|ского|ская|ское|ские|ских)?|ит(?:ь)?|ов|ами)?|cheat(?:s|er|ers|ing)?|aimbot(?:s)?|wallhack(?:s)?|triggerbot(?:s)?|античит(?:ы|а|ов|ами)?|anti-?cheat(?:s)?|inject(?:or|ors|ion|ions)?|инжект(?:ор|ора|оры|оров)?|bypass(?:es|ed|ing)?|обход\s+защит(?:ы)?|dll|executor(?:s)?|exploit(?:s)?)(?![\p{L}\p{N}_])/iu;

function hasMarketPolicyViolation(text) {
  return MARKET_BLOCKED.test(String(text || ''));
}

function kvBinding() {
return globalThis.__MODSTACK_KV__ || null;
}

function randomKey(prefix) {
return prefix + '/' + newId('obj');
}

async function putBlob(key, buffer, mime) {
const store = kvBinding();
if (!store) return false;
await store.put(key, buffer, { metadata: { mime: mime || 'application/octet-stream' } });
return true;
}

async function getBlob(key) {
const store = kvBinding();
if (!store || !key) return null;
const value = await store.get(key, 'arrayBuffer');
return value ? Buffer.from(new Uint8Array(value)) : null;
}

async function deleteBlob(key) {
const store = kvBinding();
if (store && key) await store.delete(key);
}

async function sha256Hex(buffer) {
const digest = await globalThis.crypto.subtle.digest('SHA-256', buffer);
return Array.from(new Uint8Array(digest)).map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

function cloudFileName(value) {
return path.basename(decodeUploadName(value)).replace(/[\\/:*?"<>|]+/g, '_').slice(0, 140) || 'file.bin';
}

function inspectCloudFile(file, kind) {
if (!file || !file.buffer?.length) return { error: 'Выберите файл' };
const name = cloudFileName(file.originalname);
const extension = path.extname(name).toLowerCase();
if (CLOUD_BLOCKED_EXTENSIONS.has(extension)) return { error: 'EXE, DLL, инжекторы и скрипты запуска запрещены' };
if (!CLOUD_EXTENSIONS.has(extension)) return { error: 'Формат не поддерживается. Разрешены конфиги и архивы модов' };
if (file.size > CLOUD_MAX_FILE) return { error: 'Файл больше 20 МБ' };
if (file.size < 4) return { error: 'Файл пустой или слишком короткий' };
const buffer = Buffer.from(file.buffer);
const isArchive = CLOUD_ARCHIVE_EXTENSIONS.has(extension);
const zip = buffer.length >= 4 && buffer[0] === 0x50 && buffer[1] === 0x4b;
const rar = buffer.subarray(0, 7).equals(Buffer.from([0x52, 0x61, 0x72, 0x21, 0x1a, 0x07]));
const seven = buffer.subarray(0, 6).equals(Buffer.from([0x37, 0x7a, 0xbc, 0xaf, 0x27, 0x1c]));
if (buffer.length >= 2 && buffer[0] === 0x4d && buffer[1] === 0x5a) return { error: 'Исполняемые файлы запрещены' };
if (buffer.length >= 4 && buffer[0] === 0x7f && buffer[1] === 0x45 && buffer[2] === 0x4c && buffer[3] === 0x46) return { error: 'Исполняемые файлы запрещены' };
if (!isArchive && (zip || rar || seven)) return { error: 'Архив нужно загрузить с расширением .zip, .rar или .7z' };
if (isArchive && !(zip || rar || seven)) return { error: 'Файл не похож на архив мода' };
if (!isArchive) {
if (buffer.includes(0)) return { error: 'Бинарные файлы запрещены. Для модов используйте архив' };
const text = buffer.toString('utf8');
if (!text.trim()) return { error: 'Файл пустой' };
if (hasMarketPolicyViolation(text + '\n' + name)) return { error: 'Читы, DLL-инжекторы и обход античитов запрещены' };
}
if (hasMarketPolicyViolation(name)) return { error: 'Название файла нарушает правила: читы и инжекторы запрещены' };
if (kind === 'config' && isArchive) return { error: 'В конфиги можно загрузить только текстовый файл' };
return { name, buffer, size: buffer.length, mime: isArchive ? 'application/octet-stream' : 'text/plain; charset=utf-8', extension, kind: isArchive ? 'mod' : (kind === 'mod' ? 'mod' : 'config') };
}

function publicCloudFile(row) {
if (!row) return null;
return {
id: row.id,
name: row.name,
game: row.game,
kind: row.kind,
mime: row.mime,
size: Number(row.size || 0),
sha256: row.sha256 || '',
note: row.note || '',
sourcePath: row.source_path || '',
createdAt: row.created_at,
updatedAt: row.updated_at,
};
}

function publicMarketListing(row, viewer = null, adminView = false) {
  if (!row) return null;
  const isOwner = Boolean(viewer && viewer.id === row.seller_id);
  const orderStatus = row.viewer_order_status || null;
  const canDownload = row.status === 'approved'
    && (Number(row.price_rub) === 0 || isOwner || adminView || orderStatus === 'paid');
  return {
    id: row.id,
    title: row.title,
    summary: row.summary,
    description: row.description,
    game: row.game,
    priceRub: Number(row.price_rub || 0),
    contact: row.contact,
    version: row.version,
    fileName: row.file_name,
    fileSize: Number(row.file_size || 0),
    downloads: Number(row.downloads || 0),
    status: row.status,
    seller: {
      id: row.seller_id,
      username: row.seller_username || 'автор',
      avatarColor: row.seller_color || '#c9ff45',
    },
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    isOwner,
    canDownload,
    viewerOrderStatus: orderStatus,
    ...(adminView || isOwner ? { moderatorNote: row.moderator_note || '' } : {}),
  };
}

function publicMarketOrder(row) {
  return {
    id: row.id,
    status: row.status,
    message: row.message,
    priceRub: Number(row.price_rub || 0),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    listing: {
      id: row.listing_id,
      title: row.listing_title,
      game: row.listing_game,
      status: row.listing_status,
      fileName: row.file_name,
      fileSize: Number(row.file_size || 0),
      seller: row.seller_username ? { username: row.seller_username } : undefined,
    },
    buyer: row.buyer_username ? { username: row.buyer_username, email: row.buyer_email } : undefined,
  };
}

function isPlaceholderDonation(address) {
 const text = String(address || '').trim();
 if (!text) return true;
 return /demo|заглушк|example|placeholder|xxx|modstack-(usdt|ton|btc|eth)/i.test(text);
}

function publicBetaApplication(row, includeNote = false) {
 if (!row) return null;
 return {
 id: row.id,
 email: row.email,
 contact: row.contact,
 platform: row.platform,
 games: parseJson(row.games, []),
 specs: row.specs,
 message: row.message,
 status: row.status,
 createdAt: row.created_at,
 updatedAt: row.updated_at,
 ...(includeNote ? { adminNote: row.admin_note, consentedAt: row.consent_at || '' } : {}),
 };
}

async function audit(user, action, entity, entityId, details) {
  try {
    await execute(
      'INSERT INTO audit (id, user_id, actor, action, entity, entity_id, details, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [newId('log'), user ? user.id : null, user ? user.username : 'system', action, entity, entityId || null, details || null, new Date().toISOString()],
    );
  } catch (error) {
    console.error('audit failed', error);
  }
}

function fail(res, status, error, fields) {
  return res.status(status).json({ error, fields: fields || undefined });
}

const STATUS_OPTIONS = [
  { value: 'active', label: 'Опубликовано' },
  { value: 'draft', label: 'Черновик' },
];
const GAME_OPTIONS = KNOWN_GAMES.map((game) => ({ value: game, label: game }));
const LOADER_OPTIONS = [
  'Fabric Loader', 'Forge', 'NeoForge', 'Quilt', 'Vanilla',
  'ASI Loader', 'FiveM', 'Launch options', 'Source 2', 'Официальный загрузчик',
].map((loader) => ({ value: loader, label: loader }));

const ENTITIES = {
  packs: {
    table: 'packs', label: 'Сборки', singular: 'сборку', idPrefix: 'pack', slugKey: 'title',
    fields: [
      { key: 'title', label: 'Название', type: 'text', required: true, max: 60, placeholder: 'NEO CITY' },
      { key: 'subtitle', label: 'Подзаголовок', type: 'text', max: 120, placeholder: 'Графика и трафик для GTA V' },
      { key: 'game', label: 'Игра', type: 'select', options: GAME_OPTIONS, default: 'GTA V' },
      { key: 'description', label: 'Описание', type: 'textarea', rows: 4, max: 900 },
      { key: 'version', label: 'Версия', type: 'text', max: 30, default: '1.0' },
      { key: 'loader', label: 'Загрузчик', type: 'text', max: 80, placeholder: 'FiveM / Story' },
      { key: 'size', label: 'Размер', type: 'text', max: 30, default: '0 MB' },
      { key: 'mods', label: 'Модов внутри', type: 'number', min: 0, max: 999, default: 0 },
      { key: 'rating', label: 'Рейтинг', type: 'number', min: 0, max: 5, step: 0.1, default: 5 },
      { key: 'downloads', label: 'Скачиваний (текст)', type: 'text', max: 30, default: '0' },
      { key: 'tags', label: 'Теги', type: 'list', help: 'Через запятую: Графика, Трафик' },
      { key: 'art', label: 'Арт', type: 'select', options: [{ value: 'void', label: 'Void' }, { value: 'north', label: 'North' }, { value: 'pvp', label: 'PvP' }, { value: 'grove', label: 'Grove' }], default: 'void' },
      { key: 'accent', label: 'Акцент', type: 'color', default: '#c9ff45' },
      { key: 'updated', label: 'Обновлено', type: 'text', max: 40, default: 'сегодня' },
      { key: 'status', label: 'Статус', type: 'select', options: STATUS_OPTIONS, default: 'active' },
      { key: 'sortOrder', column: 'sort_order', label: 'Порядок', type: 'number', min: 0, max: 9999, default: 0 },
      { key: 'sourceUrl', column: 'source_url', label: 'Источник GitHub', type: 'url', max: 220, placeholder: 'https://github.com/...' },
{ key: 'licenseNote', column: 'license_note', label: 'Лицензионная заметка', type: 'text', max: 220 },
{ key: 'manifest', label: 'Состав (ID модов)', type: 'list', help: 'ID модов через запятую; на сайте показывается состав сборки' },
{ key: 'fileId', column: 'file_id', label: 'Файл сборки', type: 'file' },
    ],
  },
  mods: {
    table: 'mods', label: 'Моды', singular: 'мод', idPrefix: 'mod', slugKey: 'name',
    fields: [
      { key: 'name', label: 'Название', type: 'text', required: true, max: 60 },
      { key: 'summary', label: 'Короткое описание', type: 'text', max: 160 },
      { key: 'category', label: 'Игра', type: 'select', options: GAME_OPTIONS, default: 'GTA V' },
      { key: 'version', label: 'Версия', type: 'text', max: 30, default: '1.0' },
      { key: 'downloads', label: 'Скачиваний (текст)', type: 'text', max: 30, default: '0' },
      { key: 'icon', label: 'Иконка', type: 'select', options: ['Cog', 'Sun', 'Compass', 'Zap', 'Sparkles', 'Hammer'].map((value) => ({ value, label: value })), default: 'Cog' },
      { key: 'tone', label: 'Цвет', type: 'color', default: '#c9ff45' },
      { key: 'updated', label: 'Обновлено', type: 'text', max: 40, default: 'сегодня' },
      { key: 'status', label: 'Статус', type: 'select', options: STATUS_OPTIONS, default: 'active' },
      { key: 'sortOrder', column: 'sort_order', label: 'Порядок', type: 'number', min: 0, max: 9999, default: 0 },
      { key: 'repo', label: 'GitHub-репозиторий', type: 'text', max: 100, placeholder: 'FabricMC/fabric-api' },
{ key: 'sourceUrl', column: 'source_url', label: 'Ссылка на источник', type: 'url', max: 220 },
{ key: 'license', label: 'Лицензия', type: 'text', max: 80, placeholder: 'MIT' },
{ key: 'licenseUrl', column: 'license_url', label: 'Ссылка на лицензию', type: 'url', max: 220 },
{ key: 'author', label: 'Автор', type: 'text', max: 80 },
{ key: 'releaseTag', column: 'release_tag', label: 'Тег релиза', type: 'text', max: 80 },
{ key: 'releaseUrl', column: 'release_url', label: 'Ссылка на релиз', type: 'url', max: 220 },
{ key: 'kind', label: 'Тип', type: 'select', options: ['mod', 'library', 'loader', 'tool', 'platform', 'api'].map((value) => ({ value, label: value })), default: 'mod' },
{ key: 'note', label: 'Примечание', type: 'text', max: 220 },
{ key: 'fileId', column: 'file_id', label: 'Файл мода', type: 'file' },
    ],
  },
  configs: {
    table: 'configs', label: 'Конфиги', singular: 'конфиг', idPrefix: 'cfg', slugKey: 'name',
    fields: [
      { key: 'name', label: 'Название', type: 'text', required: true, max: 60 },
      { key: 'tagline', label: 'Подзаголовок', type: 'text', max: 160 },
      { key: 'category', label: 'Игра', type: 'select', options: GAME_OPTIONS, default: 'GTA V' },
      { key: 'tag', label: 'Метка', type: 'text', max: 24, default: 'FREE' },
      { key: 'description', label: 'Описание', type: 'textarea', rows: 5, max: 1200 },
      { key: 'version', label: 'Версия', type: 'text', max: 30, default: 'v1.0' },
      { key: 'compatibility', label: 'Совместимость', type: 'text', max: 160 },
      { key: 'downloads', label: 'Скачиваний (текст)', type: 'text', max: 30, default: '0' },
      { key: 'features', label: 'Возможности', type: 'list', help: 'Каждый пункт с новой строки или через запятую' },
      { key: 'stats', label: 'Статистика', type: 'json', help: 'JSON-массив: [{"label":"FPS","value":"+42%"}]' },
      { key: 'code', label: 'Строки конфига', type: 'list', help: 'По одной строке — так удобнее' },
      { key: 'accent', label: 'Акцент', type: 'color', default: '#c9ff45' },
      { key: 'status', label: 'Статус', type: 'select', options: STATUS_OPTIONS, default: 'active' },
      { key: 'sortOrder', column: 'sort_order', label: 'Порядок', type: 'number', min: 0, max: 9999, default: 0 },
      { key: 'fileId', column: 'file_id', label: 'Файл конфига', type: 'file' },
    ],
  },
  injectors: {
    table: 'injectors', label: 'Инжекторы', singular: 'профиль', idPrefix: 'inj', slugKey: 'name',
    fields: [
      { key: 'name', label: 'Название', type: 'text', required: true, max: 60 },
      { key: 'game', label: 'Игра', type: 'select', options: GAME_OPTIONS, default: 'GTA V' },
      { key: 'loader', label: 'Принцип загрузки', type: 'select', options: LOADER_OPTIONS, default: 'Официальный загрузчик', help: 'Minecraft: Fabric, Forge, NeoForge или Quilt. Только официальные загрузчики, без DLL-инъекций.' },
      { key: 'version', label: 'Версия', type: 'text', max: 30, default: '1.0' },
      { key: 'description', label: 'Описание', type: 'textarea', rows: 4, max: 900 },
      { key: 'processName', column: 'process_name', label: 'Имя процесса', type: 'text', max: 80, placeholder: 'GTA5.exe', help: 'Справочно. MODSTACK не выполняет инъекции в процесс.' },
      { key: 'accent', label: 'Акцент', type: 'color', default: '#c9ff45' },
      { key: 'status', label: 'Статус', type: 'select', options: STATUS_OPTIONS, default: 'active' },
      { key: 'sortOrder', column: 'sort_order', label: 'Порядок', type: 'number', min: 0, max: 9999, default: 0 },
      { key: 'fileId', column: 'file_id', label: 'Файл профиля', type: 'file' },
    ],
  },
  donations: {
    table: 'donations', label: 'Донат', singular: 'способ', idPrefix: 'don', slugKey: 'name',
    fields: [
      { key: 'name', label: 'Название', type: 'text', required: true, max: 40 },
      { key: 'network', label: 'Сеть', type: 'text', max: 40, placeholder: 'TRC-20' },
      { key: 'address', label: 'Адрес', type: 'text', max: 180, placeholder: 'Демо-адрес' },
      { key: 'accent', label: 'Акцент', type: 'color', default: '#c9ff45' },
      { key: 'note', label: 'Заметка', type: 'text', max: 120 },
      { key: 'status', label: 'Статус', type: 'select', options: STATUS_OPTIONS, default: 'active' },
      { key: 'sortOrder', column: 'sort_order', label: 'Порядок', type: 'number', min: 0, max: 9999, default: 0 },
    ],
  },
};

const JSON_FIELDS = { packs: ['tags', 'manifest'], configs: ['features', 'stats', 'code'] };

function camelCase(value) {
  return String(value).replace(/_([a-z])/g, (_, letter) => letter.toUpperCase());
}

function parseJson(value, fallback) {
  try {
    const parsed = JSON.parse(value);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

function serialize(type, row) {
  if (!row) return null;
  const output = {};
  for (const [key, value] of Object.entries(row)) {
    const camel = camelCase(key);
    output[camel] = (JSON_FIELDS[type] || []).includes(key) ? parseJson(value, []) : value;
  }
  output.hasFile = Boolean(row.file_id);
  if (type === 'configs') {
    output.price = 0;
    output.sales = row.downloads || '0';
  }
  if (type === 'injectors') output.safeMode = true;
  return output;
}

function defaultFields(entity) {
  const output = {};
  for (const field of entity.fields) {
    if (field.type === 'file') output[field.key] = null;
    else if (field.type === 'list' || field.type === 'json') output[field.key] = [];
    else if (field.type === 'number') output[field.key] = field.default ?? 0;
    else output[field.key] = field.default ?? '';
  }
  return output;
}

async function publicCatalog() {
  const [packRows, modRows, configRows, injectorRows, donationRows, userCount] = await Promise.all([
    all('SELECT * FROM packs WHERE status = ? ORDER BY sort_order ASC, created_at ASC', ['active']),
    all('SELECT * FROM mods WHERE status = ? ORDER BY sort_order ASC, created_at ASC', ['active']),
    all('SELECT * FROM configs WHERE status = ? ORDER BY sort_order ASC, created_at ASC', ['active']),
    all('SELECT * FROM injectors WHERE status = ? ORDER BY sort_order ASC, created_at ASC', ['active']),
    all('SELECT * FROM donations WHERE status = ? ORDER BY sort_order ASC, created_at ASC', ['active']),
    one('SELECT COUNT(*) AS count FROM users WHERE banned = 0'),
  ]);
  const packs = packRows.map((row) => serialize('packs', row));
  const mods = modRows.map((row) => serialize('mods', row));
  const configs = configRows.map((row) => serialize('configs', row));
  const injectors = injectorRows.map((row) => serialize('injectors', row));
  const donationMethods = donationRows.map((row) => {
 const method = serialize('donations', row);
 method.demo = isPlaceholderDonation(row.address);
 return method;
 });
 const configuredDonations = donationMethods.filter((method) => !method.demo).length;
  const games = Array.from(new Set([
    ...KNOWN_GAMES,
    ...packs.map((item) => item.game),
    ...mods.map((item) => item.category),
    ...configs.map((item) => item.category),
  ]));
  return {
    packs, mods, configs, injectors, donationMethods,
 donationStatus: { configured: configuredDonations, total: donationMethods.length },
    games,
    modCategories: ['Все', ...games],
    stats: {
      packs: packs.length,
      mods: mods.length,
      configs: configs.length,
      injectors: injectors.length,
      users: Number(userCount?.count || 0),
    },
    generatedAt: new Date().toISOString(),
  };
}

app.get('/api/download/launcher', (req, res) => {
  const external = String(process.env.LAUNCHER_URL || 'https://github.com/bogdanhasu2-hub/modstack/releases/download/v3.1.0/MODSTACK-Portable-3.1.0.exe').trim();
  if (/^https?:\/\//i.test(external)) return res.redirect(302, external);
  const candidates = [
    path.join(__dirname, '..', 'dist', 'downloads', 'MODSTACK-Portable-3.1.0.exe'),
    path.join(__dirname, '..', 'public', 'downloads', 'MODSTACK-Portable-3.1.0.exe'),
  ];
  const local = candidates.find((file) => fs.existsSync(file));
  if (!local) return fail(res, 404, 'Сборка лаунчера ещё не опубликована');
  res.download(local, 'MODSTACK-Portable-3.1.0.exe');
});

app.get('/api/health', async (req, res, next) => {
  try {
    const row = await one('SELECT 1 AS ok');
    res.json({ ok: Boolean(row?.ok), time: new Date().toISOString() });
  } catch (error) { next(error); }
});

app.get('/api/catalog', async (req, res, next) => {
  try {
    res.setHeader('Cache-Control', 'no-store');
    res.json(await publicCatalog());
  } catch (error) { next(error); }
});

app.post('/api/auth/register', async (req, res, next) => {
  try {
    if (!rateLimit('register:' + req.ip, 20, 60 * 60 * 1000)) return fail(res, 429, 'Слишком много попыток. Попробуйте позже.');
    const email = clean(req.body?.email, 160).toLowerCase();
    const username = clean(req.body?.username, 20);
    const usernameLc = usernameKey(username);
    const password = String(req.body?.password || '');
    const fields = {};
    if (!validEmail(email)) fields.email = 'Введите корректный email';
    if (!validUsername(username)) fields.username = '3–20 символов: буквы, цифры, _';
    if (!validPassword(password)) fields.password = 'Минимум 8 символов, буква и цифра';
    if (Object.keys(fields).length) return fail(res, 422, 'Проверьте поля формы', fields);
    const existing = await one('SELECT email, username FROM users WHERE email = ? OR username_lc = ? LIMIT 1', [email, usernameLc]);
    if (existing) {
      const field = existing.email === email ? 'email' : 'username';
      const message = field === 'email' ? 'Этот email уже занят' : 'Этот ник уже занят';
      return fail(res, 409, message, { [field]: message });
    }
    const stamp = new Date().toISOString();
    const id = newId('usr');
    const palette = ['#c9ff45', '#ff7a45', '#6fd8ff', '#b99aff', '#ffd166', '#9fe8b5'];
    const avatar = palette[username.length % palette.length];
    await execute(
      'INSERT INTO users (id, email, username, username_lc, password_hash, role, display_name, avatar_color, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [id, email, username, usernameLc, await hashPassword(password), 'user', username, avatar, stamp, stamp],
    );
    const row = await one('SELECT * FROM users WHERE id = ?', [id]);
    const token = await createSession(id, req);
    startSession(res, token);
    await audit(row, 'register', 'user', id, null);
    res.status(201).json({ user: publicUser(row), token });
  } catch (error) { next(error); }
});

app.post('/api/auth/login', async (req, res, next) => {
  try {
    if (!rateLimit('login:' + req.ip, 40, 15 * 60 * 1000)) return fail(res, 429, 'Слишком много попыток. Попробуйте через 15 минут.');
    const login = clean(req.body?.login, 160);
    const password = String(req.body?.password || '');
    if (!login || !password) return fail(res, 422, 'Введите email и пароль');
    const row = await one('SELECT * FROM users WHERE email = ? OR username_lc = ? ORDER BY (username = ?) DESC LIMIT 1', [login.toLowerCase(), usernameKey(login), login]);
    if (!row || !(await verifyPassword(password, row.password_hash))) return fail(res, 401, 'Неверный email или пароль');
    if (Number(row.banned) === 1) return fail(res, 403, 'Аккаунт заблокирован. Напишите в поддержку.');
    const token = await createSession(row.id, req);
    startSession(res, token);
    await audit(row, 'login', 'user', row.id, null);
    res.json({ user: publicUser(row), token });
  } catch (error) { next(error); }
});

app.get('/api/auth/me', async (req, res, next) => {
  try {
    const row = await currentUser(req);
    res.json({ user: publicUser(row) });
  } catch (error) { next(error); }
});

app.post('/api/auth/logout', async (req, res, next) => {
  try {
    const token = readToken(req);
    if (token) await execute('DELETE FROM sessions WHERE token_hash = ?', [hashToken(token)]);
    clearSession(res);
    res.status(204).end();
  } catch (error) { next(error); }
});

app.patch('/api/me', requireUser, async (req, res, next) => {
  try {
    const user = req.user;
    const patch = {};
    if (req.body?.displayName !== undefined) {
      const displayName = clean(req.body.displayName, 32);
      if (displayName.length < 2) return fail(res, 422, 'Имя слишком короткое', { displayName: 'Минимум 2 символа' });
      patch.display_name = displayName;
    }
    if (req.body?.avatarColor !== undefined) {
      if (!validColor(req.body.avatarColor)) return fail(res, 422, 'Некорректный цвет');
      patch.avatar_color = req.body.avatarColor;
    }
    if (req.body?.newPassword) {
      if (!(await verifyPassword(String(req.body.currentPassword || ''), user.password_hash))) return fail(res, 422, 'Текущий пароль неверен', { currentPassword: 'Проверьте пароль' });
      if (!validPassword(req.body.newPassword)) return fail(res, 422, 'Новый пароль слишком простой', { newPassword: 'Минимум 8 символов, буква и цифра' });
      patch.password_hash = await hashPassword(String(req.body.newPassword));
    }
    if (!Object.keys(patch).length) return fail(res, 422, 'Нет изменений');
    if (patch.password_hash) {
      // A password change must not leave old sessions alive on other devices.
      const currentToken = readToken(req);
      await execute('DELETE FROM sessions WHERE user_id = ? AND token_hash <> ?', [user.id, currentToken ? hashToken(currentToken) : '']);
    }
    patch.updated_at = new Date().toISOString();
    const columns = Object.keys(patch).map((key) => key + ' = ?').join(', ');
    await execute('UPDATE users SET ' + columns + ' WHERE id = ?', [...Object.values(patch), user.id]);
    const row = await one('SELECT * FROM users WHERE id = ?', [user.id]);
    res.json({ user: publicUser(row) });
  } catch (error) { next(error); }
});

app.get('/api/me/state', requireUser, async (req, res, next) => {
  try {
    const row = await one('SELECT data, updated_at FROM user_state WHERE user_id = ?', [req.user.id]);
    res.json({ state: row ? parseJson(row.data, null) : null, updatedAt: row?.updated_at || null });
  } catch (error) { next(error); }
});

app.put('/api/me/state', requireUser, async (req, res, next) => {
  try {
    const state = req.body?.state;
    if (!state || typeof state !== 'object' || Array.isArray(state)) return fail(res, 422, 'Некорректное состояние');
    const serialized = JSON.stringify(state);
    if (serialized.length > 64 * 1024) return fail(res, 413, 'Слишком большой профиль');
    const stamp = new Date().toISOString();
    await execute(
      'INSERT INTO user_state (user_id, data, updated_at) VALUES (?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at',
      [req.user.id, serialized, stamp],
    );
    res.json({ ok: true, updatedAt: stamp });
  } catch (error) { next(error); }
});

app.get('/api/beta/me', requireUser, async (req, res, next) => {
 try {
 const row = await one('SELECT * FROM beta_applications WHERE user_id = ? ORDER BY created_at DESC LIMIT 1', [req.user.id]);
 res.json({ application: publicBetaApplication(row) });
 } catch (error) { next(error); }
});

app.post('/api/beta/apply', async (req, res, next) => {
 try {
 if (req.body?.website) return res.status(201).json({ ok: true, application: null });
 if (!rateLimit('beta:' + req.ip, 5, 60 * 60 * 1000)) return fail(res, 429, 'Слишком много заявок. Попробуйте позже.');
 const email = clean(req.body?.email, 160).toLowerCase();
 if (!validEmail(email)) return fail(res, 422, 'Укажите корректный email', { email: 'Проверьте адрес' });
 if (req.body?.consent !== true) return fail(res, 422, 'Нужно согласие на обработку email', { consent: 'Подтвердите согласие' });
 const platform = clean(req.body?.platform, 40);
 if (!BETA_PLATFORMS.includes(platform)) return fail(res, 422, 'Выберите платформу', { platform: 'Выберите платформу' });
 const games = Array.from(new Set((Array.isArray(req.body?.games) ? req.body.games : []).map((game) => clean(game, 40)).filter((game) => BETA_GAMES.has(game)))).slice(0, 7);
 if (!games.length) return fail(res, 422, 'Выберите хотя бы одну игру', { games: 'Выберите игру' });
 const contact = clean(req.body?.contact, 120);
 const specs = clean(req.body?.specs, 300);
 const message = clean(req.body?.message, 1000);
 const user = await currentUser(req);
 const existing = await one(
 "SELECT * FROM beta_applications WHERE lower(email) = lower(?) AND status IN ('new', 'review', 'invited') ORDER BY created_at DESC LIMIT 1",
 [email],
 );
 if (existing) return res.status(409).json({ error: 'Заявка с этим email уже в очереди', code: 'duplicate' });
 const now = new Date().toISOString();
 const id = newId('beta');
 await execute(
 'INSERT INTO beta_applications (id, user_id, email, contact, platform, games, specs, message, status, admin_note, consent_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
 [id, user?.id || null, email, contact, platform, JSON.stringify(games), specs, message, 'new', '', now, now, now],
 );
 await audit(user, 'beta.apply', 'beta', id, email);
 const row = await one('SELECT * FROM beta_applications WHERE id = ?', [id]);
 res.status(201).json({ ok: true, application: publicBetaApplication(row) });
 } catch (error) { next(error); }
});

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 12 * 1024 * 1024, files: 1 },
});

const marketUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MARKET_MAX_FILE, files: 1 },
});

const cloudUpload = multer({
storage: multer.memoryStorage(),
limits: { fileSize: CLOUD_MAX_FILE, files: 1 },
});

function inspectMarketFile(file) {
  if (!file || !file.buffer?.length) return { error: 'Выберите файл конфига' };
  const name = path.basename(decodeUploadName(file.originalname)).slice(0, 120);
  const extension = path.extname(name).toLowerCase();
  if (!MARKET_EXTENSIONS.has(extension)) {
    return { error: 'Можно загрузить только текстовый конфиг: .cfg, .ini, .toml, .json или .txt' };
  }
  if (file.size < 8) return { error: 'Файл конфига пустой или слишком короткий' };
  const buffer = Buffer.from(file.buffer);
  if (buffer.includes(0)) return { error: 'Файл похож на бинарный. Принимаются только текстовые конфиги' };
  if (buffer.length >= 2 && buffer[0] === 0x4d && buffer[1] === 0x5a) {
    return { error: 'Исполняемые файлы запрещены. Принимаются только текстовые конфиги' };
  }
  const text = buffer.toString('utf8');
  if (!text.trim()) return { error: 'Файл конфига пустой' };
  if (/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/.test(text)) {
    return { error: 'В файле найдены управляющие символы. Загрузите обычный текстовый конфиг' };
  }
  if (hasMarketPolicyViolation(text)) {
    return { error: 'Маркет принимает только игровые конфиги. Читы, инжекторы и обход античитов запрещены' };
  }
  return { name, buffer, size: buffer.length, mime: 'text/plain; charset=utf-8' };
}

const MARKET_LIST_SELECT = `SELECT l.*, u.username AS seller_username, u.avatar_color AS seller_color,
  (SELECT o.status FROM market_orders o WHERE o.listing_id = l.id AND o.buyer_id = ? ORDER BY o.created_at DESC LIMIT 1) AS viewer_order_status
  FROM market_listings l JOIN users u ON u.id = l.seller_id`;

app.get('/api/market', async (req, res, next) => {
  try {
    const viewer = await currentUser(req).catch(() => null);
    const game = clean(req.query.game, 40);
    const query = clean(req.query.q, 80);
    const clauses = ["l.status = 'approved'"];
    const values = [];
    if (KNOWN_GAMES.includes(game)) { clauses.push('l.game = ?'); values.push(game); }
    if (query) {
      clauses.push('(l.title LIKE ? OR l.summary LIKE ? OR u.username LIKE ?)');
      values.push('%' + query + '%', '%' + query + '%', '%' + query + '%');
    }
    const rows = await all(
      MARKET_LIST_SELECT + ' WHERE ' + clauses.join(' AND ') + ' ORDER BY l.created_at DESC LIMIT 100',
      [viewer?.id || '', ...values],
    );
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      listings: rows.map((row) => publicMarketListing(row, viewer)),
      moderation: 'manual',
      payments: 'direct',
      policy: 'Только игровые конфиги. Читы, DLL, инжекторы и обход античитов запрещены.',
    });
  } catch (error) { next(error); }
});

app.get('/api/market/mine', requireUser, async (req, res, next) => {
  try {
    const rows = await all(
      `SELECT l.*, u.username AS seller_username, u.avatar_color AS seller_color,
        (SELECT COUNT(*) FROM market_orders o WHERE o.listing_id = l.id) AS order_count,
        (SELECT COUNT(*) FROM market_orders o WHERE o.listing_id = l.id AND o.status = 'requested') AS requested_count,
        (SELECT COUNT(*) FROM market_orders o WHERE o.listing_id = l.id AND o.status = 'paid') AS paid_count
       FROM market_listings l JOIN users u ON u.id = l.seller_id
       WHERE l.seller_id = ? ORDER BY l.created_at DESC LIMIT 100`,
      [req.user.id],
    );
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      listings: rows.map((row) => ({
        ...publicMarketListing(row, req.user),
        orders: Number(row.order_count || 0),
        requested: Number(row.requested_count || 0),
        paid: Number(row.paid_count || 0),
      })),
    });
  } catch (error) { next(error); }
});

app.get('/api/market/orders/me', requireUser, async (req, res, next) => {
  try {
    const purchases = await all(
      `SELECT o.*, l.title AS listing_title, l.game AS listing_game, l.status AS listing_status,
        l.file_name, l.file_size, l.price_rub, u.username AS seller_username
       FROM market_orders o
       JOIN market_listings l ON l.id = o.listing_id
       JOIN users u ON u.id = l.seller_id
       WHERE o.buyer_id = ? ORDER BY o.updated_at DESC LIMIT 200`,
      [req.user.id],
    );
    const sales = await all(
      `SELECT o.*, l.title AS listing_title, l.game AS listing_game, l.status AS listing_status,
        l.file_name, l.file_size, l.price_rub, u.username AS buyer_username, u.email AS buyer_email
       FROM market_orders o
       JOIN market_listings l ON l.id = o.listing_id
       JOIN users u ON u.id = o.buyer_id
       WHERE l.seller_id = ? ORDER BY o.updated_at DESC LIMIT 200`,
      [req.user.id],
    );
    res.setHeader('Cache-Control', 'no-store');
    res.json({ purchases: purchases.map(publicMarketOrder), sales: sales.map(publicMarketOrder) });
  } catch (error) { next(error); }
});

app.post('/api/market/listings', requireUser, marketUpload.single('file'), async (req, res, next) => {
  try {
    if (!rateLimit('market:submit:' + req.user.id, 6, 60 * 60 * 1000)) {
      return fail(res, 429, 'Слишком много заявок. Попробуйте позже.');
    }
    const title = clean(req.body?.title, 80);
    const summary = clean(req.body?.summary, 200);
    const description = clean(req.body?.description, 2600);
    const game = clean(req.body?.game, 40);
    const contact = clean(req.body?.contact, 120);
    const version = clean(req.body?.version, 20) || '1.0';
    const price = Number(req.body?.priceRub ?? 0);
    const fields = {};
    if (title.length < 4) fields.title = 'Название: от 4 символов';
    if (summary.length < 12) fields.summary = 'Короткое описание: от 12 символов';
    if (description.length < 30) fields.description = 'Подробное описание: от 30 символов';
    if (!KNOWN_GAMES.includes(game)) fields.game = 'Выберите игру из списка';
    if (contact.length < 3) fields.contact = 'Укажите Telegram, Discord или email для связи';
    if (!Number.isInteger(price) || price < 0 || price > 50000) fields.priceRub = 'Цена: от 0 до 50 000 ₽';
    const inspected = inspectMarketFile(req.file);
    if (inspected.error) fields.file = inspected.error;
    if (hasMarketPolicyViolation([title, summary, description, contact].join('\n'))) {
      return fail(res, 422, 'Читы, DLL, инжекторы и обход античитов запрещены. Маркет только для игровых конфигов.');
    }
    if (Object.keys(fields).length) return fail(res, 422, 'Проверьте поля заявки', fields);
    const pending = await one("SELECT COUNT(*) AS count FROM market_listings WHERE seller_id = ? AND status = 'pending'", [req.user.id]);
    if (Number(pending?.count || 0) >= 3) return fail(res, 429, 'У вас уже 3 конфига на проверке. Дождитесь решения модератора.');
    const total = await one('SELECT COUNT(*) AS count FROM market_listings WHERE seller_id = ?', [req.user.id]);
    if (Number(total?.count || 0) >= 30) return fail(res, 422, 'Достигнут лимит публикаций: 30.');
    const now = new Date().toISOString();
    const id = newId('mkt');
    const objectKey = randomKey('market/' + id);
    const stored = await putBlob(objectKey, inspected.buffer, inspected.mime);
    await execute(
      `INSERT INTO market_listings
       (id, seller_id, game, title, summary, description, price_rub, contact, version,
        file_name, file_mime, file_size, file_data, data_key, status, moderator_note, downloads, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', '', 0, ?, ?)`,
      [id, req.user.id, game, title, summary, description, price, contact, version,
        inspected.name, inspected.mime, inspected.size, stored ? new Uint8Array(0) : new Uint8Array(inspected.buffer), stored ? objectKey : '', now, now],
    );
    await audit(req.user, 'market.submit', 'market_listing', id, JSON.stringify({ title, game, price, file: inspected.name }));
    const row = await one(
      MARKET_LIST_SELECT + ' WHERE l.id = ?',
      [req.user.id, id],
    );
    res.status(201).json({ listing: publicMarketListing(row, req.user) });
  } catch (error) { next(error); }
});

app.post('/api/market/:id/orders', requireUser, async (req, res, next) => {
  try {
    if (!rateLimit('market:order:' + req.user.id, 15, 60 * 60 * 1000)) {
      return fail(res, 429, 'Слишком много запросов. Попробуйте позже.');
    }
    const listing = await one('SELECT * FROM market_listings WHERE id = ?', [req.params.id]);
    if (!listing || listing.status !== 'approved') return fail(res, 404, 'Конфиг не найден или скрыт');
    if (listing.seller_id === req.user.id) return fail(res, 422, 'Нельзя купить собственный конфиг');
    if (Number(listing.price_rub) === 0) return fail(res, 422, 'Этот конфиг бесплатный — скачайте его без заказа');
    const message = clean(req.body?.message, 400);
    const now = new Date().toISOString();
    const existing = await one('SELECT * FROM market_orders WHERE listing_id = ? AND buyer_id = ?', [listing.id, req.user.id]);
    if (existing?.status === 'requested') return fail(res, 409, 'Запрос уже отправлен продавцу');
    if (existing?.status === 'paid') return fail(res, 409, 'Покупка уже подтверждена');
    let orderId;
    if (existing) {
      await execute('UPDATE market_orders SET status = ?, message = ?, updated_at = ? WHERE id = ?', ['requested', message, now, existing.id]);
      orderId = existing.id;
    } else {
      orderId = newId('ord');
      await execute(
        'INSERT INTO market_orders (id, listing_id, buyer_id, status, message, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [orderId, listing.id, req.user.id, 'requested', message, now, now],
      );
    }
    await audit(req.user, 'market.order', 'market_listing', listing.id, JSON.stringify({ orderId, price: listing.price_rub }));
    const row = await one(
      `SELECT o.*, l.title AS listing_title, l.game AS listing_game, l.status AS listing_status,
        l.file_name, l.file_size, l.price_rub, u.username AS seller_username
       FROM market_orders o JOIN market_listings l ON l.id = o.listing_id JOIN users u ON u.id = l.seller_id
       WHERE o.id = ?`,
      [orderId],
    );
    res.status(201).json({ order: publicMarketOrder(row) });
  } catch (error) { next(error); }
});

app.patch('/api/market/orders/:id', requireUser, async (req, res, next) => {
  try {
    const order = await one(
      `SELECT o.*, l.seller_id, l.title AS listing_title, l.game AS listing_game, l.status AS listing_status,
        l.file_name, l.file_size, l.price_rub, u.username AS buyer_username, u.email AS buyer_email
       FROM market_orders o JOIN market_listings l ON l.id = o.listing_id JOIN users u ON u.id = o.buyer_id
       WHERE o.id = ?`,
      [req.params.id],
    );
    if (!order) return fail(res, 404, 'Заказ не найден');
    const isSeller = order.seller_id === req.user.id;
    const isBuyer = order.buyer_id === req.user.id;
    if (!isSeller && !isBuyer) return fail(res, 403, 'Нет доступа к заказу');
    const status = clean(req.body?.status, 20);
    if (!['paid', 'cancelled'].includes(status)) return fail(res, 422, 'Некорректный статус заказа');
    if (isBuyer && !isSeller && status !== 'cancelled') return fail(res, 403, 'Подтвердить оплату может только продавец');
    if (isBuyer && !isSeller && order.status !== 'requested') return fail(res, 422, 'Заказ уже обработан');
    const now = new Date().toISOString();
    await execute('UPDATE market_orders SET status = ?, updated_at = ? WHERE id = ?', [status, now, order.id]);
    await audit(req.user, 'market.order.' + status, 'market_order', order.id, JSON.stringify({ listing: order.listing_id }));
    const updated = await one(
      `SELECT o.*, l.title AS listing_title, l.game AS listing_game, l.status AS listing_status,
        l.file_name, l.file_size, l.price_rub, u.username AS buyer_username, u.email AS buyer_email
       FROM market_orders o JOIN market_listings l ON l.id = o.listing_id JOIN users u ON u.id = o.buyer_id
       WHERE o.id = ?`,
      [order.id],
    );
    res.json({ order: publicMarketOrder(updated) });
  } catch (error) { next(error); }
});

app.delete('/api/market/mine/:id', requireUser, async (req, res, next) => {
  try {
    const listing = await one('SELECT * FROM market_listings WHERE id = ? AND seller_id = ?', [req.params.id, req.user.id]);
    if (!listing) return fail(res, 404, 'Публикация не найдена');
    if (!['pending', 'rejected'].includes(listing.status)) {
      return fail(res, 422, 'Одобренную публикацию нельзя удалить самостоятельно. Напишите администратору.');
    }
    await execute('DELETE FROM market_orders WHERE listing_id = ?', [listing.id]);
    await execute('DELETE FROM market_listings WHERE id = ? AND seller_id = ?', [listing.id, req.user.id]);
    await audit(req.user, 'market.withdraw', 'market_listing', listing.id, listing.title);
    res.status(204).end();
  } catch (error) { next(error); }
});

app.get('/api/market/:id/download', async (req, res, next) => {
  try {
    const viewer = await currentUser(req).catch(() => null);
    const row = await one('SELECT * FROM market_listings WHERE id = ?', [req.params.id]);
    if (!row || row.status !== 'approved') return fail(res, 404, 'Конфиг не найден или скрыт');
    const isSeller = Boolean(viewer && viewer.id === row.seller_id);
    let paid = false;
    if (!isSeller && viewer) {
      const order = await one(
        "SELECT id FROM market_orders WHERE listing_id = ? AND buyer_id = ? AND status = 'paid' LIMIT 1",
        [row.id, viewer.id],
      );
      paid = Boolean(order);
    }
    if (Number(row.price_rub) > 0 && !isSeller && !paid) {
      return fail(res, 403, 'Сначала оформите заказ, затем продавец подтвердит оплату');
    }
    const name = String(row.file_name || 'config.cfg').replace(/[^a-zA-Z0-9._-]/g, '_') || 'config.cfg';
    const body = (await getBlob(row.data_key)) || fileBuffer(row.file_data);
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Content-Length', String(body.length));
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Disposition', 'attachment; filename="' + name + '"');
    res.setHeader('Cache-Control', 'private, no-store');
    await execute('UPDATE market_listings SET downloads = downloads + 1 WHERE id = ?', [row.id]);
    res.send(body);
  } catch (error) { next(error); }
});

app.get('/api/cloud', requireUser, async (req, res, next) => {
try {
const rows = await all('SELECT * FROM cloud_files WHERE user_id = ? ORDER BY created_at DESC LIMIT 500', [req.user.id]);
const usage = await one('SELECT COALESCE(SUM(size), 0) AS used, COUNT(*) AS count FROM cloud_files WHERE user_id = ?', [req.user.id]);
res.setHeader('Cache-Control', 'no-store');
res.json({
files: rows.map(publicCloudFile),
quota: {
used: Number(usage?.used || 0),
limit: CLOUD_QUOTA_BYTES,
files: Number(usage?.count || 0),
maxFile: CLOUD_MAX_FILE,
},
});
} catch (error) { next(error); }
});

app.post('/api/cloud/check', requireUser, async (req, res, next) => {
try {
const input = Array.isArray(req.body?.hashes) ? req.body.hashes : [];
const hashes = Array.from(new Set(input.map((value) => clean(value, 64).toLowerCase()).filter((value) => /^[a-f0-9]{64}$/.test(value)))).slice(0, 100);
if (!hashes.length) return res.json({ existing: [] });
const places = hashes.map(() => '?').join(', ');
const rows = await all('SELECT sha256 FROM cloud_files WHERE user_id = ? AND sha256 IN (' + places + ')', [req.user.id, ...hashes]);
res.setHeader('Cache-Control', 'no-store');
res.json({ existing: rows.map((row) => row.sha256) });
} catch (error) { next(error); }
});

app.post('/api/cloud', requireUser, cloudUpload.single('file'), async (req, res, next) => {
try {
if (!rateLimit('cloud:upload:' + req.user.id, 120, 60 * 60 * 1000)) {
return fail(res, 429, 'Слишком много загрузок. Подождите немного.');
}
const game = clean(req.body?.game, 40) || 'GTA V';
if (!KNOWN_GAMES.includes(game)) return fail(res, 422, 'Выберите игру из списка', { game: 'Выберите игру' });
const kind = clean(req.body?.kind, 12) === 'mod' ? 'mod' : 'config';
const note = clean(req.body?.note, 500);
const sourcePath = clean(req.body?.sourcePath, 300).replace(/\\/g, '/');
const inspected = inspectCloudFile(req.file, kind);
if (inspected.error) return fail(res, 422, inspected.error, { file: inspected.error });
if (hasMarketPolicyViolation(note + '\n' + sourcePath + '\n' + inspected.name)) {
return fail(res, 422, 'Читы, DLL-инжекторы и обход античитов запрещены');
}
const usage = await one('SELECT COALESCE(SUM(size), 0) AS used FROM cloud_files WHERE user_id = ?', [req.user.id]);
const used = Number(usage?.used || 0);
if (used + inspected.size > CLOUD_QUOTA_BYTES) {
return fail(res, 413, 'Закончилось место в облаке. Удалите старые файлы.');
}
const sha256 = await sha256Hex(inspected.buffer);
const duplicate = await one('SELECT * FROM cloud_files WHERE user_id = ? AND sha256 = ? LIMIT 1', [req.user.id, sha256]);
if (duplicate) return res.json({ file: publicCloudFile(duplicate), duplicate: true });
const id = newId('cloud');
const key = randomKey('cloud/' + req.user.id);
const stored = await putBlob(key, inspected.buffer, inspected.mime);
const now = new Date().toISOString();
await execute(
'INSERT INTO cloud_files (id, user_id, name, game, kind, mime, size, sha256, kv_key, data, note, source_path, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
[id, req.user.id, inspected.name, game, inspected.kind, inspected.mime, inspected.size, sha256, stored ? key : '', stored ? null : inspected.buffer, note, sourcePath, now, now],
);
await audit(req.user, 'cloud.upload', 'cloud_file', id, inspected.name + ' · ' + inspected.size + ' B');
const row = await one('SELECT * FROM cloud_files WHERE id = ?', [id]);
res.status(201).json({ file: publicCloudFile(row) });
} catch (error) { next(error); }
});

app.get('/api/cloud/:id/download', requireUser, async (req, res, next) => {
try {
const row = await one('SELECT * FROM cloud_files WHERE id = ?', [req.params.id]);
if (!row) return fail(res, 404, 'Файл не найден');
if (row.user_id !== req.user.id && req.user.role !== 'admin') return fail(res, 403, 'Нет доступа к файлу');
const body = (await getBlob(row.kv_key)) || fileBuffer(row.data);
if (!body.length) return fail(res, 404, 'Данные файла потеряны');
const name = cloudFileName(row.name);
res.setHeader('Content-Type', row.mime || 'application/octet-stream');
res.setHeader('Content-Length', String(body.length));
res.setHeader('X-Content-Type-Options', 'nosniff');
res.setHeader('Content-Disposition', 'attachment; filename="' + name.replace(/[^a-zA-Z0-9._-]/g, '_') + '"; filename*=UTF-8\'\'' + encodeURIComponent(name));
res.setHeader('Cache-Control', 'private, no-store');
res.send(body);
} catch (error) { next(error); }
});

app.delete('/api/cloud/:id', requireUser, async (req, res, next) => {
try {
const row = await one('SELECT * FROM cloud_files WHERE id = ?', [req.params.id]);
if (!row) return fail(res, 404, 'Файл не найден');
if (row.user_id !== req.user.id && req.user.role !== 'admin') return fail(res, 403, 'Нет доступа к файлу');
await deleteBlob(row.kv_key);
await execute('DELETE FROM cloud_files WHERE id = ?', [row.id]);
await audit(req.user, 'cloud.delete', 'cloud_file', row.id, row.name);
res.status(204).end();
} catch (error) { next(error); }
});

app.post('/api/cloud/:id/publish', requireUser, async (req, res, next) => {
try {
if (!rateLimit('cloud:publish:' + req.user.id, 20, 60 * 60 * 1000)) return fail(res, 429, 'Слишком много публикаций. Попробуйте позже.');
const row = await one('SELECT * FROM cloud_files WHERE id = ? AND user_id = ?', [req.params.id, req.user.id]);
if (!row) return fail(res, 404, 'Файл не найден');
if (row.kind !== 'config') return fail(res, 422, 'В маркет можно отправить только текстовый конфиг');
const body = (await getBlob(row.kv_key)) || fileBuffer(row.data);
if (!body.length) return fail(res, 404, 'Данные файла потеряны');
if (body.length > MARKET_MAX_FILE) return fail(res, 422, 'Конфиг больше 2 МБ');
const text = body.toString('utf8');
if (!text.trim() || hasMarketPolicyViolation(text + '\n' + row.name)) {
return fail(res, 422, 'Конфиг не прошёл проверку правил маркета');
}
const existing = await one("SELECT id FROM market_listings WHERE seller_id = ? AND data_key = ? AND status IN ('pending', 'approved', 'hidden') LIMIT 1", [req.user.id, row.kv_key || row.id]);
if (existing) return fail(res, 409, 'Этот конфиг уже отправлен в маркет');
const title = clean(path.basename(row.name, path.extname(row.name)).replace(/[_-]+/g, ' '), 60) || 'Конфиг из облака';
const note = clean(req.body?.note, 800) || clean(row.note, 800);
const summaryNote = clean(note, 200);
 const summary = summaryNote.length >= 12 ? summaryNote : ('Конфиг для ' + row.game + ' из папки лаунчера');
const description = clean(req.body?.description, 2600) || (note.length >= 30 ? note : ('Конфиг «' + title + '» для ' + row.game + '. Загружен из папки лаунчера MODSTACK. Проверьте совместимость с вашей версией игры.'));
const fields = {};
if (title.length < 4) fields.title = 'Название: от 4 символов';
if (summary.length < 12) fields.summary = 'Короткое описание: от 12 символов';
if (description.length < 30) fields.description = 'Подробное описание: от 30 символов';
if (Object.keys(fields).length) return fail(res, 422, 'Проверьте поля публикации', fields);
const id = newId('mkt');
const now = new Date().toISOString();
await execute(
'INSERT INTO market_listings (id, seller_id, game, title, summary, description, price_rub, contact, version, file_name, file_mime, file_size, file_data, data_key, status, moderator_note, downloads, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?, ?, \'pending\', \'\', 0, ?, ?)',
[id, req.user.id, row.game, title, summary, description, req.user.email, '1.0', row.name, 'text/plain; charset=utf-8', body.length, Buffer.alloc(0), row.kv_key || '', now, now],
);
await audit(req.user, 'cloud.publish', 'market_listing', id, title);
const listing = await one('SELECT l.*, u.username AS seller_username, u.avatar_color AS seller_color FROM market_listings l JOIN users u ON u.id = l.seller_id WHERE l.id = ?', [id]);
res.status(201).json({ listing: publicMarketListing(listing, req.user) });
} catch (error) { next(error); }
});

app.get('/api/admin/market', requireAdmin, async (req, res, next) => {
  try {
    const status = clean(req.query.status, 20);
    const query = clean(req.query.q, 80);
    const clauses = [];
    const values = [];
    if (MARKET_STATUSES.has(status)) { clauses.push('l.status = ?'); values.push(status); }
    if (query) {
      clauses.push('(l.title LIKE ? OR l.summary LIKE ? OR u.username LIKE ? OR u.email LIKE ?)');
      values.push('%' + query + '%', '%' + query + '%', '%' + query + '%', '%' + query + '%');
    }
    const where = clauses.length ? ' WHERE ' + clauses.join(' AND ') : '';
    const rows = await all(
      `SELECT l.*, u.username AS seller_username, u.email AS seller_email, u.avatar_color AS seller_color,
        (SELECT COUNT(*) FROM market_orders o WHERE o.listing_id = l.id) AS order_count,
        (SELECT COUNT(*) FROM market_orders o WHERE o.listing_id = l.id AND o.status = 'paid') AS paid_count
       FROM market_listings l JOIN users u ON u.id = l.seller_id` + where + ' ORDER BY l.created_at DESC LIMIT 200',
      values,
    );
    const summary = await all('SELECT status, COUNT(*) AS count FROM market_listings GROUP BY status');
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      listings: rows.map((row) => ({
        ...publicMarketListing(row, req.user, true),
        sellerEmail: row.seller_email,
        orders: Number(row.order_count || 0),
        paid: Number(row.paid_count || 0),
      })),
      summary: Object.fromEntries(summary.map((row) => [row.status, Number(row.count)])),
    });
  } catch (error) { next(error); }
});

app.get('/api/admin/market/:id/file', requireAdmin, async (req, res, next) => {
  try {
    const row = await one('SELECT * FROM market_listings WHERE id = ?', [req.params.id]);
    if (!row) return fail(res, 404, 'Публикация не найдена');
    const name = String(row.file_name || 'config.cfg').replace(/[^a-zA-Z0-9._-]/g, '_') || 'config.cfg';
    const body = (await getBlob(row.data_key)) || fileBuffer(row.file_data);
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Content-Length', String(body.length));
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Disposition', 'attachment; filename="' + name + '"');
    res.setHeader('Cache-Control', 'private, no-store');
    res.send(body);
  } catch (error) { next(error); }
});

app.patch('/api/admin/market/:id', requireAdmin, async (req, res, next) => {
  try {
    const row = await one('SELECT * FROM market_listings WHERE id = ?', [req.params.id]);
    if (!row) return fail(res, 404, 'Публикация не найдена');
    const status = clean(req.body?.status, 20);
    if (!MARKET_STATUSES.has(status)) return fail(res, 422, 'Некорректный статус');
    const note = clean(req.body?.moderatorNote, 800);
    if (['rejected', 'hidden'].includes(status) && !note) {
      return fail(res, 422, 'Укажите причину отклонения или скрытия — её увидит автор');
    }
    const now = new Date().toISOString();
    await execute(
      'UPDATE market_listings SET status = ?, moderator_note = ?, moderated_by = ?, moderated_at = ?, updated_at = ? WHERE id = ?',
      [status, note, req.user.id, now, now, row.id],
    );
    await audit(req.user, 'market.moderate.' + status, 'market_listing', row.id, note);
    const updated = await one(
      MARKET_LIST_SELECT + ' WHERE l.id = ?',
      ['', row.id],
    );
    res.json({ listing: publicMarketListing(updated, req.user, true) });
  } catch (error) { next(error); }
});

app.delete('/api/admin/market/:id', requireAdmin, async (req, res, next) => {
  try {
    const row = await one('SELECT * FROM market_listings WHERE id = ?', [req.params.id]);
    if (!row) return fail(res, 404, 'Публикация не найдена');
    await execute('DELETE FROM market_orders WHERE listing_id = ?', [row.id]);
    await execute('DELETE FROM market_listings WHERE id = ?', [row.id]);
    await audit(req.user, 'market.delete', 'market_listing', row.id, row.title);
    res.status(204).end();
  } catch (error) { next(error); }
});

function coerceField(field, value) {
  if (field.type === 'file') {
    if (value === null || value === undefined || value === '') return { value: null };
    const fileId = clean(value, 80);
    if (!fileId.startsWith('file_')) return { error: 'Некорректный файл' };
    return { value: fileId };
  }
  if (field.type === 'number') {
    const number = Number(value);
    if (!Number.isFinite(number)) return { error: 'Введите число' };
    if (field.min !== undefined && number < field.min) return { error: 'Минимум ' + field.min };
    if (field.max !== undefined && number > field.max) return { error: 'Максимум ' + field.max };
    return { value: number };
  }
  if (field.type === 'select') {
    const text = clean(value, 80);
    const allowed = (field.options || []).map((option) => option.value);
    if (allowed.length && !allowed.includes(text)) return { error: 'Недопустимое значение' };
    return { value: text };
  }
  if (field.type === 'url') {
 const text = clean(value, field.max || 300);
 if (!text) return { value: '' };
 try {
 const url = new URL(text);
 if (!/^https?:$/.test(url.protocol)) return { error: 'Ссылка должна начинаться с http:// или https://' };
 return { value: url.toString() };
 } catch {
 return { error: 'Некорректная ссылка' };
 }
 }
 if (field.type === 'color') {
    if (!validColor(value)) return { error: 'Цвет в формате #c9ff45' };
    return { value: String(value).toLowerCase() };
  }
  if (field.type === 'list') {
    let items = [];
    if (Array.isArray(value)) items = value;
    else if (typeof value === 'string') items = value.split('\n').flatMap((line) => line.split(','));
    const cleanItems = items.map((item) => clean(item, 180)).filter(Boolean).slice(0, 40);
    return { value: cleanItems };
  }
  if (field.type === 'json') {
    if (Array.isArray(value)) return { value };
    if (typeof value === 'string') {
      try {
        const parsed = JSON.parse(value);
        if (!Array.isArray(parsed)) return { error: 'Ожидается JSON-массив' };
        return { value: parsed };
      } catch {
        return { error: 'Некорректный JSON' };
      }
    }
    return { error: 'Ожидается JSON-массив' };
  }
  const text = clean(value, field.max || 2000);
  return { value: text };
}

async function normalizeEntity(entity, body, partial) {
  const output = {};
  const fields = {};
  for (const field of entity.fields) {
    if (partial && !(field.key in body)) continue;
    const value = field.key in body ? body[field.key] : (field.type === 'list' || field.type === 'json' ? [] : field.default);
    const result = coerceField(field, value);
    if (result.error) {
      fields[field.key] = result.error;
      continue;
    }
    if (field.required && (result.value === '' || result.value === null || result.value === undefined)) {
      fields[field.key] = 'Поле обязательно';
      continue;
    }
    if (field.key === 'fileId' && result.value) {
      const file = await one('SELECT id FROM files WHERE id = ?', [result.value]);
      if (!file) fields[field.key] = 'Файл не найден';
    }
    output[field.key] = result.value;
  }
  return { output, fields };
}

function entityColumns(entity, output) {
  const columns = [];
  const values = [];
  for (const field of entity.fields) {
    if (!(field.key in output)) continue;
    columns.push(field.column || field.key);
    const value = output[field.key];
    values.push(field.type === 'list' || field.type === 'json' ? JSON.stringify(value) : value);
  }
  return { columns, values };
}

async function uniqueId(entity, source) {
  const base = slugify(source, entity.idPrefix);
  let candidate = base;
  let counter = 2;
  while (await one('SELECT id FROM ' + entity.table + ' WHERE id = ?', [candidate])) {
    candidate = base + '-' + counter;
    counter += 1;
  }
  return candidate;
}

async function adminStats() {
  const [packs, mods, configs, injectors, donations, beta, betaPending, market, marketPending, users, admins, files, storage, latestUsers, latestLogs] = await Promise.all([
    one('SELECT COUNT(*) AS count FROM packs'),
    one('SELECT COUNT(*) AS count FROM mods'),
    one('SELECT COUNT(*) AS count FROM configs'),
    one('SELECT COUNT(*) AS count FROM injectors'),
    one('SELECT COUNT(*) AS count FROM donations'),
 one('SELECT COUNT(*) AS count FROM beta_applications'),
 one("SELECT COUNT(*) AS count FROM beta_applications WHERE status IN ('new', 'review')"),
    one('SELECT COUNT(*) AS count FROM market_listings'),
    one("SELECT COUNT(*) AS count FROM market_listings WHERE status = 'pending'"),
    one('SELECT COUNT(*) AS count FROM users'),
    one('SELECT COUNT(*) AS count FROM users WHERE role = ?', ['admin']),
    one('SELECT COUNT(*) AS count FROM files'),
    one('SELECT COALESCE(SUM(size), 0) AS bytes FROM files'),
    all('SELECT id, email, username, role, avatar_color, created_at FROM users ORDER BY created_at DESC LIMIT 5'),
    all('SELECT actor, action, entity, entity_id, created_at FROM audit ORDER BY created_at DESC LIMIT 8'),
  ]);
  const userRows = await all('SELECT created_at FROM users');
  const days = [];
  const now = new Date();
  for (let offset = 6; offset >= 0; offset -= 1) {
    const date = new Date(now.getTime() - offset * 86400000);
    const key = date.toISOString().slice(0, 10);
    days.push({ date: key, count: userRows.filter((row) => String(row.created_at).slice(0, 10) === key).length });
  }
  return {
    counts: {
      packs: Number(packs?.count || 0), mods: Number(mods?.count || 0), configs: Number(configs?.count || 0),
      injectors: Number(injectors?.count || 0), donations: Number(donations?.count || 0),
 beta: Number(beta?.count || 0), betaPending: Number(betaPending?.count || 0),
      market: Number(market?.count || 0), marketPending: Number(marketPending?.count || 0),
      users: Number(users?.count || 0), admins: Number(admins?.count || 0), files: Number(files?.count || 0),
    },
    storageBytes: Number(storage?.bytes || 0),
    registrations: days,
    latestUsers: latestUsers.map((row) => ({ id: row.id, email: row.email, username: row.username, role: row.role, avatarColor: row.avatar_color, createdAt: row.created_at })),
    latestLogs,
  };
}

app.get('/api/admin/schema', requireAdmin, (req, res) => {
  res.json({
    entities: Object.entries(ENTITIES).map(([key, entity]) => ({
      key, label: entity.label, singular: entity.singular, idPrefix: entity.idPrefix, fields: entity.fields,
    })),
  });
});

app.get('/api/admin/stats', requireAdmin, async (req, res, next) => {
  try { res.json(await adminStats()); } catch (error) { next(error); }
});

app.get('/api/admin/beta', requireAdmin, async (req, res, next) => {
 try {
 const status = clean(req.query.status, 20);
 const query = clean(req.query.q, 80);
 const clauses = [];
 const values = [];
 if (BETA_STATUSES.has(status)) { clauses.push('status = ?'); values.push(status); }
 if (query) { clauses.push('(email LIKE ? OR contact LIKE ? OR specs LIKE ?)'); values.push('%' + query + '%', '%' + query + '%', '%' + query + '%'); }
 const where = clauses.length ? ' WHERE ' + clauses.join(' AND ') : '';
 const rows = await all('SELECT * FROM beta_applications' + where + ' ORDER BY created_at DESC LIMIT 200', values);
 const summary = await all('SELECT status, COUNT(*) AS count FROM beta_applications GROUP BY status');
 res.json({
 applications: rows.map((row) => publicBetaApplication(row, true)),
 summary: Object.fromEntries(summary.map((row) => [row.status, Number(row.count)])),
 });
 } catch (error) { next(error); }
});

app.patch('/api/admin/beta/:id', requireAdmin, async (req, res, next) => {
 try {
 const row = await one('SELECT * FROM beta_applications WHERE id = ?', [req.params.id]);
 if (!row) return fail(res, 404, 'Заявка не найдена');
 const patch = {};
 if (req.body?.status !== undefined) {
 if (!BETA_STATUSES.has(req.body.status)) return fail(res, 422, 'Некорректный статус');
 patch.status = req.body.status;
 }
 if (req.body?.adminNote !== undefined) patch.admin_note = clean(req.body.adminNote, 600);
 if (!Object.keys(patch).length) return fail(res, 422, 'Нет изменений');
 patch.updated_at = new Date().toISOString();
 const columns = Object.keys(patch).map((key) => key + ' = ?').join(', ');
 await execute('UPDATE beta_applications SET ' + columns + ' WHERE id = ?', [...Object.values(patch), row.id]);
 await audit(req.user, 'beta.update', 'beta', row.id, Object.keys(patch).join(', '));
 const updated = await one('SELECT * FROM beta_applications WHERE id = ?', [row.id]);
 res.json({ application: publicBetaApplication(updated, true) });
 } catch (error) { next(error); }
});

app.delete('/api/admin/beta/:id', requireAdmin, async (req, res, next) => {
 try {
 const row = await one('SELECT * FROM beta_applications WHERE id = ?', [req.params.id]);
 if (!row) return fail(res, 404, 'Заявка не найдена');
 await execute('DELETE FROM beta_applications WHERE id = ?', [row.id]);
 await audit(req.user, 'beta.delete', 'beta', row.id, row.email);
 res.status(204).end();
 } catch (error) { next(error); }
});

app.get('/api/admin/audit', requireAdmin, async (req, res, next) => {
  try {
    const rows = await all('SELECT * FROM audit ORDER BY created_at DESC LIMIT 120');
    res.json({ entries: rows });
  } catch (error) { next(error); }
});

app.get('/api/admin/users', requireAdmin, async (req, res, next) => {
  try {
    const query = clean(req.query.q, 80);
    const rows = query
      ? await all('SELECT * FROM users WHERE email LIKE ? OR username LIKE ? ORDER BY created_at DESC LIMIT 100', ['%' + query + '%', '%' + query + '%'])
      : await all('SELECT * FROM users ORDER BY created_at DESC LIMIT 100');
    res.json({ users: rows.map((row) => ({ ...publicUser(row), banned: Number(row.banned) === 1, updatedAt: row.updated_at })) });
  } catch (error) { next(error); }
});

app.patch('/api/admin/users/:id', requireAdmin, async (req, res, next) => {
  try {
    const target = await one('SELECT * FROM users WHERE id = ?', [req.params.id]);
    if (!target) return fail(res, 404, 'Пользователь не найден');
    const patch = {};
    if (req.body?.role !== undefined) {
      if (!['user', 'admin'].includes(req.body.role)) return fail(res, 422, 'Некорректная роль');
      if (target.id === req.user.id && req.body.role !== 'admin') return fail(res, 422, 'Нельзя снять роль с себя');
      if (target.role === 'admin' && req.body.role !== 'admin') {
        const admins = await one('SELECT COUNT(*) AS count FROM users WHERE role = ?', ['admin']);
        if (Number(admins.count) <= 1) return fail(res, 422, 'Должен остаться хотя бы один админ');
      }
      patch.role = req.body.role;
    }
    if (req.body?.banned !== undefined) {
      if (target.id === req.user.id && req.body.banned) return fail(res, 422, 'Нельзя заблокировать себя');
      patch.banned = req.body.banned ? 1 : 0;
    }
    if (req.body?.supporter !== undefined) patch.supporter = req.body.supporter ? 1 : 0;
    if (!Object.keys(patch).length) return fail(res, 422, 'Нет изменений');
    patch.updated_at = new Date().toISOString();
    await execute('UPDATE users SET ' + Object.keys(patch).map((key) => key + ' = ?').join(', ') + ' WHERE id = ?', [...Object.values(patch), target.id]);
    if (patch.banned === 1) await execute('DELETE FROM sessions WHERE user_id = ?', [target.id]);
    await audit(req.user, 'update', 'user', target.id, JSON.stringify({ role: patch.role, banned: patch.banned, supporter: patch.supporter }));
    const row = await one('SELECT * FROM users WHERE id = ?', [target.id]);
    res.json({ user: { ...publicUser(row), banned: Number(row.banned) === 1 } });
  } catch (error) { next(error); }
});

app.post('/api/admin/users/:id/reset-password', requireAdmin, async (req, res, next) => {
  try {
    const target = await one('SELECT * FROM users WHERE id = ?', [req.params.id]);
    if (!target) return fail(res, 404, 'Пользователь не найден');
    const password = 'MS-' + newToken().slice(0, 10);
    await execute('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?', [await hashPassword(password), new Date().toISOString(), target.id]);
    await execute('DELETE FROM sessions WHERE user_id = ?', [target.id]);
    await audit(req.user, 'reset-password', 'user', target.id, null);
    res.json({ password });
  } catch (error) { next(error); }
});

app.get('/api/admin/files', requireAdmin, async (req, res, next) => {
  try {
    const rows = await all('SELECT id, name, mime, size, uploaded_by, created_at FROM files ORDER BY created_at DESC LIMIT 200');
    res.json({ files: rows.map((row) => ({ ...row, url: '/api/files/' + row.id })) });
  } catch (error) { next(error); }
});

function decodeUploadName(value) {
  const raw = String(value || 'file');
  try {
    const decoded = Buffer.from(raw, 'latin1').toString('utf8');
    return decoded.includes('\uFFFD') ? raw : decoded;
  } catch {
    return raw;
  }
}

app.post('/api/admin/files', requireAdmin, upload.single('file'), async (req, res, next) => {
  try {
    if (!req.file) return fail(res, 422, 'Выберите файл');
    const id = newId('file');
    const name = path.basename(decodeUploadName(req.file.originalname)).slice(0, 180);
    const mime = clean(req.file.mimetype, 120) || 'application/octet-stream';
    const objectKey = randomKey('file/' + id);
    const stored = await putBlob(objectKey, Buffer.from(req.file.buffer), mime);
    await execute(
      'INSERT INTO files (id, name, mime, size, data, kv_key, uploaded_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [id, name, mime, req.file.size, stored ? new Uint8Array(0) : new Uint8Array(req.file.buffer), stored ? objectKey : '', req.user.id, new Date().toISOString()],
    );
    await audit(req.user, 'upload', 'file', id, JSON.stringify({ name, size: req.file.size }));
    res.status(201).json({ file: { id, name, mime, size: req.file.size, url: '/api/files/' + id } });
  } catch (error) { next(error); }
});

app.patch('/api/admin/files/:id', requireAdmin, async (req, res, next) => {
  try {
    const file = await one('SELECT id, name, kv_key FROM files WHERE id = ?', [req.params.id]);
    if (!file) return fail(res, 404, 'Файл не найден');
    const name = clean(req.body?.name, 180);
    if (!name) return fail(res, 422, 'Укажите название файла');
    if (/[\\/\u0000-\u001F]/.test(name)) return fail(res, 422, 'Название содержит недопустимые символы');
    await execute('UPDATE files SET name = ? WHERE id = ?', [name, file.id]);
    await audit(req.user, 'update', 'file', file.id, JSON.stringify({ from: file.name, to: name }));
    const updated = await one('SELECT id, name, mime, size, uploaded_by, created_at FROM files WHERE id = ?', [file.id]);
    res.json({ file: { ...updated, url: '/api/files/' + updated.id } });
  } catch (error) { next(error); }
});

app.delete('/api/admin/files/:id', requireAdmin, async (req, res, next) => {
  try {
    const file = await one('SELECT id, name, kv_key FROM files WHERE id = ?', [req.params.id]);
    if (!file) return fail(res, 404, 'Файл не найден');
    for (const table of ['packs', 'mods', 'configs', 'injectors']) {
      await execute('UPDATE ' + table + ' SET file_id = NULL WHERE file_id = ?', [file.id]);
    }
    await deleteBlob(file.kv_key);
    await execute('DELETE FROM files WHERE id = ?', [file.id]);
    await audit(req.user, 'delete', 'file', file.id, JSON.stringify({ name: file.name }));
    res.status(204).end();
  } catch (error) { next(error); }
});

app.get('/api/admin/:type', requireAdmin, async (req, res, next) => {
  try {
    const entity = ENTITIES[req.params.type];
    if (!entity) return fail(res, 404, 'Неизвестный раздел');
    const rows = await all('SELECT * FROM ' + entity.table + ' ORDER BY sort_order ASC, created_at DESC');
    res.json({ items: rows.map((row) => serialize(req.params.type, row)) });
  } catch (error) { next(error); }
});

app.post('/api/admin/:type', requireAdmin, async (req, res, next) => {
  try {
    const entity = ENTITIES[req.params.type];
    if (!entity) return fail(res, 404, 'Неизвестный раздел');
    const body = { ...defaultFields(entity), ...(req.body || {}) };
    const { output, fields } = await normalizeEntity(entity, body, false);
    if (Object.keys(fields).length) return fail(res, 422, 'Проверьте поля', fields);
    const id = await uniqueId(entity, body[entity.slugKey]);
    const stamp = new Date().toISOString();
    const { columns, values } = entityColumns(entity, output);
    await execute(
      'INSERT INTO ' + entity.table + ' (' + ['id', ...columns, 'created_at', 'updated_at'].join(', ') + ') VALUES (' + ['?', ...columns.map(() => '?'), '?', '?'].join(', ') + ')',
      [id, ...values, stamp, stamp],
    );
    await audit(req.user, 'create', req.params.type, id, JSON.stringify({ name: body[entity.slugKey] }));
    const row = await one('SELECT * FROM ' + entity.table + ' WHERE id = ?', [id]);
    res.status(201).json({ item: serialize(req.params.type, row) });
  } catch (error) { next(error); }
});

app.put('/api/admin/:type/:id', requireAdmin, async (req, res, next) => {
  try {
    const entity = ENTITIES[req.params.type];
    if (!entity) return fail(res, 404, 'Неизвестный раздел');
    const existing = await one('SELECT * FROM ' + entity.table + ' WHERE id = ?', [req.params.id]);
    if (!existing) return fail(res, 404, 'Запись не найдена');
    const { output, fields } = await normalizeEntity(entity, req.body || {}, true);
    if (Object.keys(fields).length) return fail(res, 422, 'Проверьте поля', fields);
    if (!Object.keys(output).length) return fail(res, 422, 'Нет изменений');
    const { columns, values } = entityColumns(entity, output);
    await execute(
      'UPDATE ' + entity.table + ' SET ' + columns.map((column) => column + ' = ?').join(', ') + ', updated_at = ? WHERE id = ?',
      [...values, new Date().toISOString(), req.params.id],
    );
    await audit(req.user, 'update', req.params.type, req.params.id, JSON.stringify({ fields: columns }));
    const row = await one('SELECT * FROM ' + entity.table + ' WHERE id = ?', [req.params.id]);
    res.json({ item: serialize(req.params.type, row) });
  } catch (error) { next(error); }
});

app.delete('/api/admin/:type/:id', requireAdmin, async (req, res, next) => {
  try {
    const entity = ENTITIES[req.params.type];
    if (!entity) return fail(res, 404, 'Неизвестный раздел');
    const existing = await one('SELECT * FROM ' + entity.table + ' WHERE id = ?', [req.params.id]);
    if (!existing) return fail(res, 404, 'Запись не найдена');
    await execute('DELETE FROM ' + entity.table + ' WHERE id = ?', [req.params.id]);
    await audit(req.user, 'delete', req.params.type, req.params.id, JSON.stringify({ name: existing.title || existing.name }));
    res.status(204).end();
  } catch (error) { next(error); }
});

const INLINE_IMAGE_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/avif']);

function fileBuffer(value) {
  if (!value) return Buffer.alloc(0);
  if (Buffer.isBuffer(value)) return value;
  if (value instanceof ArrayBuffer) return Buffer.from(new Uint8Array(value));
  return Buffer.from(value);
}

app.get('/api/files/:id', async (req, res, next) => {
  try {
    const row = await one('SELECT * FROM files WHERE id = ?', [req.params.id]);
    if (!row) return fail(res, 404, 'Файл не найден');
    const body = (await getBlob(row.kv_key)) || fileBuffer(row.data);
    const mime = /^[a-z0-9.+-]+\/[a-z0-9.+-]+$/i.test(String(row.mime || '')) ? String(row.mime).toLowerCase() : 'application/octet-stream';
    const inline = req.query.inline === '1' && INLINE_IMAGE_TYPES.has(mime);
    const asciiName = String(row.name || 'file').replace(/[^a-zA-Z0-9._-]/g, '_');
    res.setHeader('Content-Type', inline ? mime : (mime || 'application/octet-stream'));
    res.setHeader('Content-Length', String(body.length));
    res.setHeader('Content-Disposition', (inline ? 'inline' : 'attachment') + '; filename="' + asciiName + '"; filename*=UTF-8\'\'' + encodeURIComponent(row.name));
    res.setHeader('Cache-Control', inline ? 'public, max-age=3600' : 'private, no-store');
    res.send(body);
  } catch (error) { next(error); }
});

const distDir = path.resolve(__dirname, '..', 'dist');
const indexFile = path.join(distDir, 'index.html');
if (!globalThis.__MODSTACK_WORKER__ && fs.existsSync(indexFile)) {
  app.use('/assets', express.static(path.join(distDir, 'assets'), { index: false, maxAge: '1y', immutable: true }));
  app.use(express.static(distDir, { index: false, maxAge: isProduction ? '1h' : 0 }));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/')) return next();
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(indexFile);
  });
}

app.use('/api', (req, res) => res.status(404).json({ error: 'API-маршрут не найден' }));

app.use((error, req, res, next) => {
  console.error(error);
  if (res.headersSent) return next(error);
  if (error && error.code === 'LIMIT_FILE_SIZE') {
const marketRequest = String(req.path || '').startsWith('/api/market');
return res.status(413).json({ error: marketRequest ? 'Файл кфг больше 2 МБ' : 'Файл больше 12 МБ' });
}
  if (error && error.type === 'entity.parse.failed') return res.status(400).json({ error: 'Некорректный JSON в запросе' });
  if (error && error.type === 'entity.too.large') return res.status(413).json({ error: 'Запрос слишком большой' });
  if (error && String(error.message || '').includes('UNIQUE')) return res.status(409).json({ error: 'Такая запись уже существует' });
  res.status(500).json({ error: isProduction ? 'Внутренняя ошибка сервера' : String(error?.message || error) });
});

export async function initModstack() {
  await migrate();
  const seeded = await seed();
  if (seeded.created) {
    console.log('[modstack] admin created: ' + seeded.email);
    if (seeded.usingDefaultPassword) {
      console.log('[modstack] default admin password: ModstackAdmin!2026');
      console.log('[modstack] set ADMIN_EMAIL and ADMIN_PASSWORD before production deploy');
    }
  }
  if (seeded.promoted) console.log('[modstack] existing account promoted to admin: ' + seeded.email);
  return seeded;
}

export { app };

async function start() {
 await initModstack();
 const server = app.listen(PORT, '0.0.0.0', () => {
    console.log('[modstack] server: http://localhost:' + PORT);
    console.log('[modstack] database: ' + (/^(libsql|https?):\/\//i.test(process.env.DATABASE_URL || '') ? 'remote libSQL' : 'local SQLite'));
  });
  const shutdown = () => {
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 4000).unref();
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

if (!globalThis.__MODSTACK_WORKER__) start().catch((error) => {
  console.error('MODSTACK failed to start', error);
  process.exit(1);
});



