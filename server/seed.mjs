import { all, one, execute } from "./db.mjs";
import { hashPassword, newId, usernameKey } from "./security.mjs";
import { seedPacks, seedMods, seedConfigs, seedInjectors, seedDonations } from "./seed-data.mjs";
import { githubPacks, githubMods, obsoleteDemoModIds, obsoleteDemoPackIds } from "./github-catalog.mjs";

const now = () => new Date().toISOString();

async function seedCatalog() {
  const existing = await one("SELECT value FROM meta WHERE key = ?", ["seeded_v1"]);
  if (existing) return false;
  const stamp = now();

  for (const [index, pack] of seedPacks.entries()) {
    await execute(
      "INSERT OR IGNORE INTO packs (id, title, subtitle, description, game, mods, version, loader, size, rating, downloads, tags, art, accent, updated, status, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
      [pack.id, pack.title, pack.subtitle, pack.description, pack.game, pack.mods, pack.version, pack.loader, pack.size, pack.rating, pack.downloads, JSON.stringify(pack.tags), pack.art, pack.accent, pack.updated, "active", index, stamp, stamp],
    );
  }
  for (const [index, mod] of seedMods.entries()) {
    await execute(
      "INSERT OR IGNORE INTO mods (id, name, summary, category, version, downloads, icon, tone, updated, status, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
      [mod.id, mod.name, mod.summary, mod.category, mod.version, mod.downloads, mod.icon, mod.tone, mod.updated, "active", index, stamp, stamp],
    );
  }
  for (const [index, config] of seedConfigs.entries()) {
    await execute(
      "INSERT OR IGNORE INTO configs (id, name, tagline, tag, category, accent, description, features, stats, compatibility, downloads, version, code, status, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
      [config.id, config.name, config.tagline, config.tag, config.category, config.accent, config.description, JSON.stringify(config.features), JSON.stringify(config.stats), config.compatibility, config.downloads, config.version, JSON.stringify(config.code), "active", index, stamp, stamp],
    );
  }
  for (const [index, injector] of seedInjectors.entries()) {
    await execute(
      "INSERT OR IGNORE INTO injectors (id, name, game, loader, version, description, process_name, accent, status, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
      [injector.id, injector.name, injector.game, injector.loader, injector.version, injector.description, injector.process_name, injector.accent, injector.status, index, stamp, stamp],
    );
  }
  for (const donation of seedDonations) {
    await execute(
      "INSERT OR IGNORE INTO donations (id, name, network, address, accent, note, status, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
      [donation.id, donation.name, donation.network, donation.address, donation.accent, donation.note, "active", donation.sort_order, stamp, stamp],
    );
  }
  await execute("INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)", ["seeded_v1", stamp]);
  return true;
}

async function seedLoaderProfiles() {
  const existing = await one("SELECT value FROM meta WHERE key = ?", ["seeded_loaders_v1"]);
  if (existing) return false;
  const stamp = now();
  const ids = ["forge-core", "neoforge-core", "quilt-core"];
  const additions = seedInjectors.filter((injector) => ids.includes(injector.id));
  for (const [index, injector] of additions.entries()) {
    await execute(
      "INSERT OR IGNORE INTO injectors (id, name, game, loader, version, description, process_name, accent, status, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
      [injector.id, injector.name, injector.game, injector.loader, injector.version, injector.description, injector.process_name, injector.accent, injector.status, 100 + index, stamp, stamp],
    );
  }
  await execute("INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)", ["seeded_loaders_v1", stamp]);
  return true;
}

async function ensureAdmin() {
  const existingAdmin = await one("SELECT id FROM users WHERE role = 'admin' LIMIT 1");
  if (existingAdmin) return { created: false };
  if (process.env.NODE_ENV === 'production' && (!process.env.ADMIN_EMAIL || !process.env.ADMIN_PASSWORD)) {
    throw new Error('ADMIN_EMAIL and ADMIN_PASSWORD are required for the first production start');
  }
  const email = String(process.env.ADMIN_EMAIL || "admin@modstack.local").trim().toLowerCase();
  const password = String(process.env.ADMIN_PASSWORD || "ModstackAdmin!2026");
 if (process.env.NODE_ENV === "production") {
 if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("ADMIN_EMAIL must be a valid email address");
 if (password === "ModstackAdmin!2026") throw new Error("ADMIN_PASSWORD must not use the public default value");
 if (password.length < 12 || !/[A-Za-zА-Яа-я]/.test(password) || !/[0-9]/.test(password) || /^(password|admin|qwerty)/i.test(password)) {
 throw new Error("ADMIN_PASSWORD must be at least 12 characters and contain letters and digits");
 }
 }
  const existingUser = await one("SELECT id FROM users WHERE email = ?", [email]);
  if (existingUser) {
    await execute("UPDATE users SET role = 'admin', updated_at = ? WHERE id = ?", [now(), existingUser.id]);
    return { created: false, promoted: true, email };
  }
  const stamp = now();
  await execute(
    "INSERT INTO users (id, email, username, username_lc, password_hash, role, display_name, avatar_color, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
    [newId("usr"), email, "admin", usernameKey("admin"), await hashPassword(password), "admin", "MODSTACK Admin", "#c9ff45", stamp, stamp],
  );
  return { created: true, email, usingDefaultPassword: !process.env.ADMIN_PASSWORD };
}

async function seedGithubCatalog() {
 const existing = await one("SELECT value FROM meta WHERE key = ?", ["seeded_github_v1"]);
 if (existing) return false;
 const stamp = now();
 for (const [index, pack] of githubPacks.entries()) {
 const current = await one("SELECT id, file_id FROM packs WHERE id = ?", [pack.id]);
 if (current && current.file_id) continue;
 const values = [pack.title, pack.subtitle, pack.description, pack.game, pack.mods, pack.version, pack.loader, pack.size, pack.rating, pack.downloads, JSON.stringify(pack.tags), pack.art, pack.accent, pack.updated, pack.sourceUrl || "", pack.licenseNote || "", JSON.stringify(pack.manifest || []), stamp];
 if (current) {
 await execute(
 "UPDATE packs SET title = ?, subtitle = ?, description = ?, game = ?, mods = ?, version = ?, loader = ?, size = ?, rating = ?, downloads = ?, tags = ?, art = ?, accent = ?, updated = ?, source_url = ?, license_note = ?, manifest = ?, updated_at = ?, sort_order = ? WHERE id = ? AND file_id IS NULL",
 [...values, index, pack.id],
 );
 } else {
 await execute(
 "INSERT INTO packs (title, subtitle, description, game, mods, version, loader, size, rating, downloads, tags, art, accent, updated, source_url, license_note, manifest, updated_at, sort_order, id, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?)",
 [...values, index, pack.id, stamp],
 );
 }
 }
 for (const [index, mod] of githubMods.entries()) {
 const current = await one("SELECT id, file_id FROM mods WHERE id = ?", [mod.id]);
 if (current && current.file_id) continue;
 const values = [mod.name, mod.summary, mod.category, mod.version, mod.downloads, mod.icon, mod.tone, mod.updated, mod.repo || "", mod.sourceUrl || "", mod.license || "", mod.licenseUrl || "", mod.author || "", mod.releaseTag || "", mod.releaseUrl || "", mod.kind || "", mod.note || "", stamp];
 if (current) {
 await execute(
 "UPDATE mods SET name = ?, summary = ?, category = ?, version = ?, downloads = ?, icon = ?, tone = ?, updated = ?, repo = ?, source_url = ?, license = ?, license_url = ?, author = ?, release_tag = ?, release_url = ?, kind = ?, note = ?, updated_at = ?, sort_order = ? WHERE id = ? AND file_id IS NULL",
 [...values, index, mod.id],
 );
 } else {
 await execute(
 "INSERT INTO mods (name, summary, category, version, downloads, icon, tone, updated, repo, source_url, license, license_url, author, release_tag, release_url, kind, note, updated_at, sort_order, id, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?)",
 [...values, index, mod.id, stamp],
 );
 }
 }
 for (const id of obsoleteDemoModIds) {
 await execute("DELETE FROM mods WHERE id = ? AND file_id IS NULL", [id]);
 }
 for (const id of obsoleteDemoPackIds) {
 await execute("DELETE FROM packs WHERE id = ? AND file_id IS NULL", [id]);
 }
 await execute("INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)", ["seeded_github_v1", stamp]);
 return true;
}

export async function seed() {
 const seededCatalog = await seedCatalog();
 const seededLoaders = await seedLoaderProfiles();
 const seededGithub = await seedGithubCatalog();
 const admin = await ensureAdmin();
 return { seededCatalog, seededLoaders, seededGithub, ...admin };
}
