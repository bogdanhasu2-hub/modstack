import { usernameKey } from "./security.mjs";

// Cloudflare Workers set this binding before importing the Express app.
// Local Node keeps using @libsql/client with a file-backed SQLite database.
const d1 = globalThis.__MODSTACK_D1__ || null;
const isWorker = Boolean(d1);

let localDbPromise = null;

async function localDb() {
 if (!localDbPromise) {
  localDbPromise = (async () => {
   const fs = (await import("node:fs")).default;
   const path = (await import("node:path")).default;
   const { createClient } = await import("@libsql/client");
   const rawUrl = process.env.DATABASE_URL || "file:server/data/modstack.db";
   const url = rawUrl.startsWith("file:") ? "file:" + path.resolve(rawUrl.slice(5)) : rawUrl;
   if (url.startsWith("file:")) fs.mkdirSync(path.dirname(url.slice(5)), { recursive: true });
   return createClient({ url, authToken: process.env.DATABASE_AUTH_TOKEN || undefined });
  })();
 }
 return localDbPromise;
}

function normalizeResult(result) {
  if (!result) return { rows: [], rowsAffected: 0, lastInsertRowid: null };
  return {
    rows: Array.isArray(result.results) ? result.results : Array.isArray(result.rows) ? result.rows : [],
    rowsAffected: Number(result.meta?.changes ?? result.rowsAffected ?? 0),
    lastInsertRowid: result.meta?.last_row_id ?? result.lastInsertRowid ?? null,
  };
}

export async function execute(sql, args = []) {
  if (d1) {
    const statement = d1.prepare(String(sql)).bind(...args);
    if (/^\s*(SELECT|PRAGMA|WITH|EXPLAIN)\b/i.test(String(sql))) {
      return normalizeResult(await statement.all());
    }
    return normalizeResult(await statement.run());
  }
  const db = await localDb();
 const result = await db.execute({ sql: String(sql), args });
  return normalizeResult(result);
}

export async function all(sql, args = []) {
  return (await execute(sql, args)).rows;
}

export async function one(sql, args = []) {
  const rows = await all(sql, args);
  return rows[0] || null;
}

export async function batch(statements) {
  if (!statements.length) return [];
  if (d1) {
    const prepared = statements.map((item) => {
      const statement = typeof item === "string" ? { sql: item, args: [] } : item;
      return d1.prepare(String(statement.sql)).bind(...(statement.args || []));
    });
    return d1.batch(prepared);
  }
  const db = await localDb();
 return db.batch(statements, "write");
}

export const schema = [
"CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL)",
"CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, email TEXT NOT NULL COLLATE NOCASE UNIQUE, username TEXT NOT NULL, username_lc TEXT, password_hash TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'user', display_name TEXT, avatar_color TEXT NOT NULL DEFAULT '#c9ff45', banned INTEGER NOT NULL DEFAULT 0, supporter INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL, updated_at TEXT NOT NULL)",
"CREATE TABLE IF NOT EXISTS sessions (token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL, created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL, user_agent TEXT)",
"CREATE TABLE IF NOT EXISTS user_state (user_id TEXT PRIMARY KEY, data TEXT NOT NULL, updated_at TEXT NOT NULL)",
"CREATE TABLE IF NOT EXISTS packs (id TEXT PRIMARY KEY, title TEXT NOT NULL, subtitle TEXT NOT NULL DEFAULT '', description TEXT NOT NULL DEFAULT '', game TEXT NOT NULL DEFAULT 'GTA V', mods INTEGER NOT NULL DEFAULT 0, version TEXT NOT NULL DEFAULT '1.0', loader TEXT NOT NULL DEFAULT '', size TEXT NOT NULL DEFAULT '0 MB', rating REAL NOT NULL DEFAULT 0, downloads TEXT NOT NULL DEFAULT '0', tags TEXT NOT NULL DEFAULT '[]', art TEXT NOT NULL DEFAULT 'void', accent TEXT NOT NULL DEFAULT '#c9ff45', updated TEXT NOT NULL DEFAULT 'сегодня', status TEXT NOT NULL DEFAULT 'active', sort_order INTEGER NOT NULL DEFAULT 0, source_url TEXT NOT NULL DEFAULT '', license_note TEXT NOT NULL DEFAULT '', manifest TEXT NOT NULL DEFAULT '[]', file_id TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL)",
"CREATE TABLE IF NOT EXISTS mods (id TEXT PRIMARY KEY, name TEXT NOT NULL, summary TEXT NOT NULL DEFAULT '', category TEXT NOT NULL DEFAULT 'GTA V', version TEXT NOT NULL DEFAULT '1.0', downloads TEXT NOT NULL DEFAULT '0', icon TEXT NOT NULL DEFAULT 'Cog', tone TEXT NOT NULL DEFAULT '#c9ff45', updated TEXT NOT NULL DEFAULT 'сегодня', status TEXT NOT NULL DEFAULT 'active', sort_order INTEGER NOT NULL DEFAULT 0, repo TEXT NOT NULL DEFAULT '', source_url TEXT NOT NULL DEFAULT '', license TEXT NOT NULL DEFAULT '', license_url TEXT NOT NULL DEFAULT '', author TEXT NOT NULL DEFAULT '', release_tag TEXT NOT NULL DEFAULT '', release_url TEXT NOT NULL DEFAULT '', kind TEXT NOT NULL DEFAULT '', note TEXT NOT NULL DEFAULT '', file_id TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL)",
"CREATE TABLE IF NOT EXISTS configs (id TEXT PRIMARY KEY, name TEXT NOT NULL, tagline TEXT NOT NULL DEFAULT '', tag TEXT NOT NULL DEFAULT 'FREE', category TEXT NOT NULL DEFAULT 'GTA V', accent TEXT NOT NULL DEFAULT '#c9ff45', description TEXT NOT NULL DEFAULT '', features TEXT NOT NULL DEFAULT '[]', stats TEXT NOT NULL DEFAULT '[]', compatibility TEXT NOT NULL DEFAULT '', downloads TEXT NOT NULL DEFAULT '0', version TEXT NOT NULL DEFAULT 'v1.0', code TEXT NOT NULL DEFAULT '[]', status TEXT NOT NULL DEFAULT 'active', sort_order INTEGER NOT NULL DEFAULT 0, file_id TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL)",
"CREATE TABLE IF NOT EXISTS injectors (id TEXT PRIMARY KEY, name TEXT NOT NULL, game TEXT NOT NULL DEFAULT 'GTA V', loader TEXT NOT NULL DEFAULT '', version TEXT NOT NULL DEFAULT '1.0', description TEXT NOT NULL DEFAULT '', process_name TEXT NOT NULL DEFAULT '', accent TEXT NOT NULL DEFAULT '#c9ff45', status TEXT NOT NULL DEFAULT 'active', sort_order INTEGER NOT NULL DEFAULT 0, file_id TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL)",
"CREATE TABLE IF NOT EXISTS donations (id TEXT PRIMARY KEY, name TEXT NOT NULL, network TEXT NOT NULL DEFAULT '', address TEXT NOT NULL DEFAULT '', accent TEXT NOT NULL DEFAULT '#c9ff45', note TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'active', sort_order INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL, updated_at TEXT NOT NULL)",
"CREATE TABLE IF NOT EXISTS files (id TEXT PRIMARY KEY, name TEXT NOT NULL, mime TEXT NOT NULL DEFAULT 'application/octet-stream', size INTEGER NOT NULL DEFAULT 0, data BLOB, kv_key TEXT NOT NULL DEFAULT '', uploaded_by TEXT, created_at TEXT NOT NULL)",
"CREATE TABLE IF NOT EXISTS audit (id TEXT PRIMARY KEY, user_id TEXT, actor TEXT, action TEXT NOT NULL, entity TEXT NOT NULL, entity_id TEXT, details TEXT, created_at TEXT NOT NULL)",
"CREATE TABLE IF NOT EXISTS beta_applications (id TEXT PRIMARY KEY, user_id TEXT, email TEXT NOT NULL, contact TEXT NOT NULL DEFAULT '', platform TEXT NOT NULL DEFAULT '', games TEXT NOT NULL DEFAULT '[]', specs TEXT NOT NULL DEFAULT '', message TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'new', admin_note TEXT NOT NULL DEFAULT '', consent_at TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL, updated_at TEXT NOT NULL)",
"CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id)",
"CREATE INDEX IF NOT EXISTS idx_sessions_expiry ON sessions(expires_at)",
"CREATE INDEX IF NOT EXISTS idx_packs_status ON packs(status)",
"CREATE INDEX IF NOT EXISTS idx_mods_status ON mods(status)",
"CREATE INDEX IF NOT EXISTS idx_configs_status ON configs(status)",
"CREATE INDEX IF NOT EXISTS idx_audit_created ON audit(created_at)",
"CREATE INDEX IF NOT EXISTS idx_beta_status ON beta_applications(status)",
"CREATE INDEX IF NOT EXISTS idx_beta_email ON beta_applications(email)",
"CREATE TABLE IF NOT EXISTS market_listings (id TEXT PRIMARY KEY, seller_id TEXT NOT NULL, game TEXT NOT NULL DEFAULT 'GTA V', title TEXT NOT NULL, summary TEXT NOT NULL DEFAULT '', description TEXT NOT NULL DEFAULT '', price_rub INTEGER NOT NULL DEFAULT 0, contact TEXT NOT NULL DEFAULT '', version TEXT NOT NULL DEFAULT '1.0', file_name TEXT NOT NULL, file_mime TEXT NOT NULL DEFAULT 'text/plain', file_size INTEGER NOT NULL DEFAULT 0, file_data BLOB NOT NULL, data_key TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'pending', moderator_note TEXT NOT NULL DEFAULT '', moderated_by TEXT, moderated_at TEXT, downloads INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL, updated_at TEXT NOT NULL)",
"CREATE TABLE IF NOT EXISTS market_orders (id TEXT PRIMARY KEY, listing_id TEXT NOT NULL, buyer_id TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'requested', message TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL, updated_at TEXT NOT NULL, UNIQUE(listing_id, buyer_id))",
"CREATE INDEX IF NOT EXISTS idx_market_status ON market_listings(status)",
"CREATE INDEX IF NOT EXISTS idx_market_seller ON market_listings(seller_id)",
"CREATE INDEX IF NOT EXISTS idx_market_orders_listing ON market_orders(listing_id)",
"CREATE INDEX IF NOT EXISTS idx_market_orders_buyer ON market_orders(buyer_id)",
"CREATE TABLE IF NOT EXISTS cloud_files (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, name TEXT NOT NULL, game TEXT NOT NULL DEFAULT 'GTA V', kind TEXT NOT NULL DEFAULT 'config', mime TEXT NOT NULL DEFAULT 'application/octet-stream', size INTEGER NOT NULL DEFAULT 0, sha256 TEXT NOT NULL, kv_key TEXT NOT NULL DEFAULT '', data BLOB, note TEXT NOT NULL DEFAULT '', source_path TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL, updated_at TEXT NOT NULL)",
"CREATE INDEX IF NOT EXISTS idx_cloud_user ON cloud_files(user_id)",
"CREATE INDEX IF NOT EXISTS idx_cloud_hash ON cloud_files(user_id, sha256)",
];

export async function migrate() {
  for (const statement of schema) {
    try {
      await execute(statement);
    } catch (error) {
      const message = String(error?.message || error);
      if (!/duplicate column|already exists/i.test(message)) throw error;
    }
  }
  for (const column of [
    "ALTER TABLE users ADD COLUMN username_lc TEXT",
    "ALTER TABLE users ADD COLUMN banned INTEGER NOT NULL DEFAULT 0",
    "ALTER TABLE users ADD COLUMN supporter INTEGER NOT NULL DEFAULT 0",
    "ALTER TABLE beta_applications ADD COLUMN consent_at TEXT NOT NULL DEFAULT ''",
    "ALTER TABLE packs ADD COLUMN source_url TEXT NOT NULL DEFAULT ''",
    "ALTER TABLE packs ADD COLUMN license_note TEXT NOT NULL DEFAULT ''",
    "ALTER TABLE packs ADD COLUMN manifest TEXT NOT NULL DEFAULT '[]'",
    "ALTER TABLE mods ADD COLUMN repo TEXT NOT NULL DEFAULT ''",
    "ALTER TABLE mods ADD COLUMN source_url TEXT NOT NULL DEFAULT ''",
    "ALTER TABLE mods ADD COLUMN license TEXT NOT NULL DEFAULT ''",
    "ALTER TABLE mods ADD COLUMN license_url TEXT NOT NULL DEFAULT ''",
    "ALTER TABLE mods ADD COLUMN author TEXT NOT NULL DEFAULT ''",
    "ALTER TABLE mods ADD COLUMN release_tag TEXT NOT NULL DEFAULT ''",
    "ALTER TABLE mods ADD COLUMN release_url TEXT NOT NULL DEFAULT ''",
    "ALTER TABLE mods ADD COLUMN kind TEXT NOT NULL DEFAULT ''",
    "ALTER TABLE mods ADD COLUMN note TEXT NOT NULL DEFAULT ''",
    "ALTER TABLE files ADD COLUMN kv_key TEXT NOT NULL DEFAULT ''",
    "ALTER TABLE market_listings ADD COLUMN data_key TEXT NOT NULL DEFAULT ''",
  ]) {
    try {
      await execute(column);
    } catch (error) {
      const message = String(error?.message || error);
      if (!/duplicate column|already exists/i.test(message)) throw error;
    }
  }
  const users = await all("SELECT id, username, username_lc FROM users");
  for (const row of users) {
    const key = usernameKey(row.username);
    if (row.username_lc !== key) {
      await execute("UPDATE users SET username_lc = ? WHERE id = ?", [key, row.id]);
    }
  }
  await execute("CREATE INDEX IF NOT EXISTS idx_users_username_lc ON users(username_lc)");
}
