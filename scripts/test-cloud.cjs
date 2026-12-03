const base = process.env.API_BASE || 'http://127.0.0.1:8787';
let cookie = '';
async function call(path, options = {}) {
  const headers = new Headers(options.headers || {});
  if (cookie) headers.set('Cookie', cookie);
  const res = await fetch(base + path, { ...options, headers });
  const set = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
  for (const line of set) {
    const pair = line.split(';')[0];
    if (pair.startsWith('modstack_session=')) cookie = pair;
  }
  const type = res.headers.get('content-type') || '';
  const body = type.includes('json') ? await res.json() : await res.text();
  if (!res.ok) throw new Error(path + ' -> ' + res.status + ' ' + JSON.stringify(body).slice(0, 300));
  return body;
}
(async () => {
  const email = 'cloud' + Date.now() + '@example.com';
  const reg = await call('/api/auth/register', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email, username: 'cloud' + Date.now(), password: 'CloudTest!2026-abc' }) });
  console.log('registered', Boolean(reg.user));
  const form = new FormData();
  form.append('file', new Blob([Buffer.from('[Graphics]\nQuality=High\nShadows=Ultra\nTextureQuality=High\n// MODSTACK test profile for GTA V\n')], { type: 'text/plain' }), 'test-graphics.cfg');
  form.append('game', 'GTA V');
  form.append('kind', 'config');
  form.append('note', 'test upload');
  const up = await call('/api/cloud', { method: 'POST', body: form });
  console.log('uploaded', up.file.id, up.file.sha256.slice(0, 12), up.duplicate || false);
  const listing = await call('/api/cloud');
  console.log('list', listing.files.length, listing.quota.used);
  const check = await call('/api/cloud/check', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ hashes: [up.file.sha256] }) });
  console.log('dedupe', check.existing.length);
  const down = await fetch(base + '/api/cloud/' + up.file.id + '/download', { headers: { Cookie: cookie } });
  console.log('download', down.status, (await down.text()).trim());
  const publish = await call('/api/cloud/' + up.file.id + '/publish', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ note: 'test' }) });
  console.log('published', publish.listing.status);
  await call('/api/cloud/' + up.file.id, { method: 'DELETE' });
  console.log('deleted');
})().catch((error) => { console.error(error.message); process.exit(1); });
