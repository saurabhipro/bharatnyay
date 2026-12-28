import assert from 'node:assert/strict';
import { createServer, type IncomingHttpHeaders, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { createApp } from './app.ts';

let app: Server, sulhe: Server, at = '', seen: { url: string; headers: IncomingHttpHeaders; body: string }; const port = (s: Server) => (s.address() as AddressInfo).port, on = (s: Server) => new Promise(ok => s.listening ? ok(0) : s.once('listening', ok));
before(async () => {
  const dist = await mkdtemp(path.join(tmpdir(), 'bn-')); await writeFile(path.join(dist, 'index.html'), '<!doctype html><title>BharatNyay</title>');
  sulhe = createServer((q, r) => { let body = ''; q.on('data', c => (body += c)).on('end', () => { seen = { url: q.url!, headers: q.headers, body }; r.writeHead(q.url!.includes('bad') ? 401 : 200, { 'Content-Type': 'application/json', 'Set-Cookie': 'bn_session=abc; HttpOnly', Server: 'secret' }); r.end('{"ok":true}'); }); }).listen(0); await on(sulhe);
  app = createApp({ sulhe: `http://127.0.0.1:${port(sulhe)}`, platform: 'bharatnyay', key: 'K', dist }).listen(0); await on(app); at = `http://127.0.0.1:${port(app)}`;
});
after(() => { app.close(); sulhe.close(); });

test('requests reach Sulhe with the key, the cookie and the real address', async () => {
  const r = await fetch(`${at}/api/v1/act/move?x=1`, { method: 'POST', headers: { 'Content-Type': 'application/json', cookie: 'bn_session=abc', 'x-bn': '1', 'x-forwarded-for': '6.6.6.6', 'x-sulhe-key': 'forged' }, body: '{"ids":["1"]}' }); assert.equal(r.status, 200);
  assert.equal(seen.url, '/api/v1/act/move?x=1'); assert.equal(seen.body, '{"ids":["1"]}'); assert.equal(seen.headers['x-sulhe-key'], 'K'); assert.equal(seen.headers.cookie, 'bn_session=abc'); assert.doesNotMatch(String(seen.headers['x-forwarded-for']), /6\.6\.6\.6/); assert.equal(r.headers.get('server'), null); assert.match(r.headers.getSetCookie()[0], /HttpOnly/);
});
test('errors from Sulhe keep their status', async () => assert.equal((await fetch(`${at}/api/v1/bad`)).status, 401));
test('website forms go to Sulhe', async () => { await fetch(`${at}/api/newsletter`, { method: 'POST', headers: { 'x-bn': '1' }, body: '{}' }); assert.equal(seen.url, '/api/v1/newsletter'); });
test('a clear message when Sulhe is down', async () => { const a = createApp({ sulhe: 'http://127.0.0.1:9', platform: 'x', key: 'K' }).listen(0); await on(a); const r = await fetch(`http://127.0.0.1:${port(a)}/api/v1/state`); assert.equal(r.status, 502); assert.match((await r.json()).error, /not available/); a.close(); });
test('pages, notice links and old Odoo addresses', async () => {
  for (const p of ['/', '/desk/cases/12', '/bn/respond/0123456789abcdef']) { const r = await fetch(at + p); assert.equal(r.status, 200, p); assert.match(await r.text(), /BharatNyay/); assert.equal(r.headers.get('referrer-policy'), 'same-origin'); }
  for (const [a, b] of [['/web/login', '/login'], ['/odr/proceedings', '/odr/what-is'], ['/terms', '/terms-and-conditions']]) assert.equal((await fetch(at + a, { redirect: 'manual' })).headers.get('location'), b); assert.equal((await fetch(`${at}/missing.js`)).status, 404); assert.equal((await fetch(`${at}/api/nothing`)).status, 404);
});
