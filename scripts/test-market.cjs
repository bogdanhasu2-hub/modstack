const assert = require("node:assert/strict");

const BASE = process.env.TEST_BASE || "http://127.0.0.1:8799";

async function request(path, options = {}, token) {
  const headers = new Headers(options.headers || {});
  if (token) headers.set("Authorization", "Bearer " + token);
  const response = await fetch(BASE + path, { ...options, headers });
  const type = response.headers.get("content-type") || "";
  const body = type.includes("application/json") ? await response.json() : await response.text();
  return { status: response.status, body, headers: response.headers };
}

async function register(username, email) {
  const response = await request("/api/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, email, password: "MarketTest!2026" }),
  });
  assert.equal(response.status, 201, JSON.stringify(response.body));
  return response.body.token;
}

function form(fields, file, fileName) {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.append(key, String(value));
  if (file !== undefined) data.append("file", new Blob([file], { type: "text/plain" }), fileName);
  return data;
}

const baseFields = {
  game: "CS2",
  title: "Тестовый кфг для маркета",
  summary: "Проверка витрины и заказов без реальной оплаты",
  description: "Тестовое описание конфига. Достаточная длина для валидации маркета и ручной проверки модератором.",
  contact: "@market_test",
  version: "1.0",
};

(async () => {
  const suffix = Date.now();
  const seller = await register("seller" + suffix.toString().slice(-6), "seller" + suffix + "@test.local");
  const buyer = await register("buyer" + suffix.toString().slice(-6), "buyer" + suffix + "@test.local");
  const adminLogin = await request("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ login: "admin@modstack.local", password: "ModstackAdmin!2026" }),
  });
  assert.equal(adminLogin.status, 200, JSON.stringify(adminLogin.body));
  const admin = adminLogin.body.token;

  const blockedCheat = await request("/api/market/listings", {
    method: "POST",
    body: form({ ...baseFields, title: "Aimbot config", priceRub: 0 }, "sensitivity = 2\naimbot = true\n", "cheat.cfg"),
  }, seller);
  assert.equal(blockedCheat.status, 422, "cheat file must be rejected");
  assert.match(blockedCheat.body.error, /Читы|чит/i);

  const blockedDll = await request("/api/market/listings", {
    method: "POST",
    body: form({ ...baseFields, priceRub: 0 }, "MZ fake library", "mod.dll"),
  }, seller);
  assert.equal(blockedDll.status, 422, "DLL must be rejected");
  assert.ok(blockedDll.body.fields.file);

  const free = await request("/api/market/listings", {
    method: "POST",
    body: form({ ...baseFields, title: "Free test config · читаемый HUD", priceRub: 0 }, "sensitivity = 1.2\nviewmodel_fov = 68\n", "free.cfg"),
  }, seller);
  assert.equal(free.status, 201, JSON.stringify(free.body));
  assert.equal(free.body.listing.status, "pending");
  assert.equal(free.body.listing.canDownload, false);

  const paid = await request("/api/market/listings", {
    method: "POST",
    body: form({ ...baseFields, title: "Paid test config", priceRub: 350 }, "sensitivity = 1.5\nviewmodel_fov = 64\n", "paid.cfg"),
  }, seller);
  assert.equal(paid.status, 201, JSON.stringify(paid.body));

  const rejectNoNote = await request("/api/admin/market/" + free.body.listing.id, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status: "rejected", moderatorNote: "" }),
  }, admin);
  assert.equal(rejectNoNote.status, 422, "rejection requires note");

  for (const id of [free.body.listing.id, paid.body.listing.id]) {
    const approve = await request("/api/admin/market/" + id, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "approved", moderatorNote: "Проверено вручную" }),
    }, admin);
    assert.equal(approve.status, 200, JSON.stringify(approve.body));
    assert.equal(approve.body.listing.status, "approved");
  }

  const publicList = await request("/api/market?game=CS2");
  assert.equal(publicList.status, 200);
  const freePublic = publicList.body.listings.find((item) => item.id === free.body.listing.id);
  const paidPublic = publicList.body.listings.find((item) => item.id === paid.body.listing.id);
  assert.ok(freePublic && paidPublic, "approved listings must be public");
  assert.equal(freePublic.canDownload, true);
  assert.equal(paidPublic.canDownload, false);

  const freeDownload = await request("/api/market/" + free.body.listing.id + "/download");
  assert.equal(freeDownload.status, 200);
  assert.match(freeDownload.body, /sensitivity/);

  const prematurePaid = await request("/api/market/" + paid.body.listing.id + "/download", {}, buyer);
  assert.equal(prematurePaid.status, 403, "paid file is protected before payment");

  const order = await request("/api/market/" + paid.body.listing.id + "/orders", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message: "Напишу в Telegram" }),
  }, buyer);
  assert.equal(order.status, 201, JSON.stringify(order.body));

  const buyerConfirm = await request("/api/market/orders/" + order.body.order.id, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status: "paid" }),
  }, buyer);
  assert.equal(buyerConfirm.status, 403, "only seller confirms payment");

  const sellerConfirm = await request("/api/market/orders/" + order.body.order.id, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status: "paid" }),
  }, seller);
  assert.equal(sellerConfirm.status, 200, JSON.stringify(sellerConfirm.body));
  assert.equal(sellerConfirm.body.order.status, "paid");

  const paidDownload = await request("/api/market/" + paid.body.listing.id + "/download", {}, buyer);
  assert.equal(paidDownload.status, 200);
  assert.match(paidDownload.body, /viewmodel_fov/);

  const buyerOrders = await request("/api/market/orders/me", {}, buyer);
  const sellerOrders = await request("/api/market/orders/me", {}, seller);
  assert.equal(buyerOrders.body.purchases.length, 1);
  assert.equal(buyerOrders.body.purchases[0].status, "paid");
  assert.equal(sellerOrders.body.sales.length, 1);
  assert.equal(sellerOrders.body.sales[0].listing.title, "Paid test config");

  const mine = await request("/api/market/mine", {}, seller);
  assert.equal(mine.body.listings.length, 2);
  const stats = await request("/api/admin/stats", {}, admin);
  assert.equal(stats.status, 200);
  assert.ok(stats.body.counts.market >= 2, "admin stats include market count");
  assert.ok(stats.body.counts.marketPending >= 0);

  console.log(JSON.stringify({
    ok: true,
    blockedCheat: blockedCheat.body.error,
    blockedDll: blockedDll.body.fields.file,
    approved: 2,
    freeDownload: freeDownload.status,
    paidBeforeOrder: prematurePaid.status,
    orderId: order.body.order.id,
    paidDownload: paidDownload.status,
    buyerOrders: buyerOrders.body.purchases.length,
    sellerSales: sellerOrders.body.sales.length,
    marketCount: stats.body.counts.market,
  }, null, 2));
})().catch((error) => { console.error(error); process.exit(1); });
