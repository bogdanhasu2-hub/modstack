const assert = require("node:assert/strict");
const BASE = process.env.TEST_BASE || "http://127.0.0.1:8799";

async function request(path, options = {}, token) {
  const headers = new Headers(options.headers || {});
  if (token) headers.set("Authorization", "Bearer " + token);
  const response = await fetch(BASE + path, { ...options, headers });
  const type = response.headers.get("content-type") || "";
  const body = type.includes("application/json") ? await response.json() : await response.text();
  return { status: response.status, body };
}

(async () => {
  const stamp = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const username = "AuthCase" + stamp;
  const email = "auth-" + stamp + "@modstack.test";
  const password = "AuthTest!2026";
  const nextPassword = "AuthTest!2027";

  const registered = await request("/api/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, email, password }),
  });
  assert.equal(registered.status, 201, JSON.stringify(registered.body));
  const firstToken = registered.body.token;

  const duplicateName = await request("/api/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username: username.toLowerCase(), email: "other-" + stamp + "@modstack.test", password }),
  });
  assert.equal(duplicateName.status, 409, JSON.stringify(duplicateName.body));
  assert.ok(duplicateName.body.fields.username, "nick collision must point at username field");
  assert.ok(!duplicateName.body.fields.email, "nick collision must not blame email");

  const cyrillicName = "Тестер" + stamp;
  const cyrillicEmail = "auth-cyr-" + stamp + "@modstack.test";
  const cyrillicRegistered = await request("/api/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username: cyrillicName, email: cyrillicEmail, password }),
  });
  assert.equal(cyrillicRegistered.status, 201, JSON.stringify(cyrillicRegistered.body));

  const cyrillicDuplicate = await request("/api/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username: cyrillicName.toLowerCase(), email: "auth-cyr-other-" + stamp + "@modstack.test", password }),
  });
  assert.equal(cyrillicDuplicate.status, 409, JSON.stringify(cyrillicDuplicate.body));
  assert.ok(cyrillicDuplicate.body.fields.username, "cyrillic nick collision must point at username");

  const cyrillicLogin = await request("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ login: cyrillicName.toUpperCase(), password }),
  });
  assert.equal(cyrillicLogin.status, 200, JSON.stringify(cyrillicLogin.body));

  const duplicateEmail = await request("/api/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username: "Other" + stamp, email: email.toUpperCase(), password }),
  });
  assert.equal(duplicateEmail.status, 409, JSON.stringify(duplicateEmail.body));
  assert.ok(duplicateEmail.body.fields.email, "email collision must point at email field");

  const loginCase = await request("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ login: username.toUpperCase(), password }),
  });
  assert.equal(loginCase.status, 200, JSON.stringify(loginCase.body));
  const secondToken = loginCase.body.token;
  assert.notEqual(secondToken, firstToken);

  const thirdLogin = await request("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ login: email, password }),
  });
  assert.equal(thirdLogin.status, 200, JSON.stringify(thirdLogin.body));
  const thirdToken = thirdLogin.body.token;

  const changed = await request("/api/me", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ currentPassword: password, newPassword: nextPassword }),
  }, secondToken);
  assert.equal(changed.status, 200, JSON.stringify(changed.body));

  const oldSession = await request("/api/auth/me", {}, firstToken);
  assert.equal(oldSession.body.user, null, "the first session must be revoked");
  const otherSession = await request("/api/auth/me", {}, thirdToken);
  assert.equal(otherSession.body.user, null, "other sessions must be revoked");
  const currentSession = await request("/api/auth/me", {}, secondToken);
  assert.equal(currentSession.status, 200, "the session that changed the password must survive");
  assert.ok(currentSession.body.user, "the current session must still see the user");

  const oldLogin = await request("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ login: username, password }),
  });
  assert.equal(oldLogin.status, 401, "old password must stop working");
  const newLogin = await request("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ login: username.toLowerCase(), password: nextPassword }),
  });
  assert.equal(newLogin.status, 200, JSON.stringify(newLogin.body));

  console.log(JSON.stringify({
    ok: true,
    nicknameConflict: duplicateName.status,
    emailConflict: duplicateEmail.status,
    cyrillicNicknameConflict: cyrillicDuplicate.status,
    cyrillicCaseInsensitiveLogin: cyrillicLogin.status,
    caseInsensitiveLogin: loginCase.status,
    revokedOldSession: oldSession.body.user === null,
    revokedOtherSession: otherSession.body.user === null,
    currentSessionKept: Boolean(currentSession.body.user),
  }, null, 2));
})().catch((error) => { console.error(error); process.exit(1); });
