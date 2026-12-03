const assert = require("node:assert/strict");
const BASE = process.env.TEST_BASE || "http://127.0.0.1:8799";

async function request(path, options = {}) {
  const response = await fetch(BASE + path, options);
  const type = response.headers.get("content-type") || "";
  const body = type.includes("application/json") ? await response.json() : await response.text();
  return { status: response.status, body };
}

(async () => {
  const malformed = await request("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: "modstack_session=%E0%A4%A" },
    body: JSON.stringify({ login: "admin@modstack.local", password: "ModstackAdmin!2026" }),
  });
  assert.equal(malformed.status, 200, JSON.stringify(malformed.body));
  const token = malformed.body.token;
  const cookie = "modstack_session=" + encodeURIComponent(token);

  const loginFromFile = await request("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: "null" },
    body: JSON.stringify({ login: "admin@modstack.local", password: "ModstackAdmin!2026" }),
  });
  assert.equal(loginFromFile.status, 200, JSON.stringify(loginFromFile.body));

  const csrf = await request("/api/admin/settings", {
    method: "PUT",
    headers: { "Content-Type": "application/json", Origin: "null", Cookie: cookie },
    body: JSON.stringify({ siteName: "hacked" }),
  });
  assert.equal(csrf.status, 403, JSON.stringify(csrf.body));

  const readWithCookie = await request("/api/admin/stats", {
    headers: { Origin: "null", Cookie: cookie },
  });
  assert.equal(readWithCookie.status, 403, JSON.stringify(readWithCookie.body));

  const evil = await request("/api/admin/stats", {
    method: "PUT",
    headers: { "Content-Type": "application/json", Origin: "https://evil.example", Authorization: "Bearer " + token },
    body: JSON.stringify({ siteName: "hacked" }),
  });
  assert.equal(evil.status, 403, JSON.stringify(evil.body));

  const bearerOk = await request("/api/auth/me", {
    headers: { Origin: "null", Authorization: "Bearer " + token },
  });
  assert.equal(bearerOk.status, 200, JSON.stringify(bearerOk.body));

  console.log(JSON.stringify({ ok: true, malformedCookie: malformed.status, loginFromFile: loginFromFile.status, csrf: csrf.status, cookieRead: readWithCookie.status, evilOrigin: evil.status, bearerFromFile: bearerOk.status }, null, 2));
})().catch((error) => { console.error(error); process.exit(1); });
