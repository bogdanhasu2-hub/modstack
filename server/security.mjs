import { randomBytes, createHash, timingSafeEqual } from "node:crypto";

// Workers Free allows only 10 ms CPU per request. scrypt is far too expensive
// there, so passwords use WebCrypto PBKDF2. The iteration count is deliberately
// bounded; the login/register endpoints also have per-IP rate limits.
const PBKDF2_ITERATIONS = 30000;
const PBKDF2_KEYLEN = 32;
const supported = typeof globalThis.crypto?.subtle?.importKey === "function";

function toBase64Url(bytes) {
  return Buffer.from(bytes).toString("base64url");
}

function fromBase64Url(value) {
  return Buffer.from(String(value), "base64url");
}

async function derivePbkdf2(password, salt, iterations) {
  const key = await globalThis.crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(String(password)),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = await globalThis.crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations },
    key,
    PBKDF2_KEYLEN * 8,
  );
  return new Uint8Array(bits);
}

function equalBytes(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let index = 0; index < a.length; index += 1) diff |= a[index] ^ b[index];
  return diff === 0;
}

export async function hashPassword(password) {
  if (!supported) throw new Error("WebCrypto is unavailable");
  const salt = randomBytes(16);
  const derived = await derivePbkdf2(password, salt, PBKDF2_ITERATIONS);
  return "pbkdf2-sha256$" + PBKDF2_ITERATIONS + "$" + toBase64Url(salt) + "$" + toBase64Url(derived);
}

export async function verifyPassword(password, stored) {
  const value = String(stored || "");
  if (value.startsWith("pbkdf2-sha256$")) {
    const [, iterationsText, saltText, hashText] = value.split("$");
    const iterations = Number(iterationsText);
    if (!supported || !Number.isInteger(iterations) || iterations < 1000 || iterations > 1000000) return false;
    let expected;
    try { expected = fromBase64Url(hashText); } catch { return false; }
    const derived = await derivePbkdf2(password, fromBase64Url(saltText), iterations);
    return equalBytes(derived, expected);
  }
  if (value.startsWith("scrypt$")) {
    // Keep existing local accounts working; scrypt is never used for new hashes.
    const [, salt, hash] = value.split("$");
    if (!salt || !hash) return false;
    const { scrypt } = await import("node:crypto");
    const key = await new Promise((resolve, reject) => {
      scrypt(String(password), salt, 64, (error, result) => (error ? reject(error) : resolve(result)));
    });
    const expected = Buffer.from(hash, "hex");
    if (expected.length !== key.length) return false;
    return timingSafeEqual(expected, key);
  }
  return false;
}

export function newToken() {
  return randomBytes(32).toString("base64url");
}

export function hashToken(token) {
  return createHash("sha256").update(token).digest("hex");
}

export function usernameKey(value) {
  return String(value || "").normalize("NFC").toLowerCase();
}

export function newId(prefix = "id") {
  return prefix + "_" + randomBytes(9).toString("hex");
}

export function slugify(value, fallback = "item") {
  const map = { а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ё: "e", ж: "zh", з: "z", и: "i", й: "y", к: "k", л: "l", м: "m", н: "n", о: "o", п: "p", р: "r", с: "s", т: "t", у: "u", ф: "f", х: "h", ц: "c", ч: "ch", ш: "sh", щ: "sch", ъ: "", ы: "y", ь: "", э: "e", ю: "yu", я: "ya" };
  const slug = String(value || "")
    .toLowerCase()
    .split("")
    .map((char) => map[char] ?? char)
    .join("")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 42);
  return slug || fallback;
}

export function publicUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    email: row.email,
    username: row.username,
    displayName: row.display_name || row.username,
    role: row.role,
    supporter: Number(row.supporter) === 1,
    avatarColor: row.avatar_color || "#c9ff45",
    createdAt: row.created_at,
  };
}
