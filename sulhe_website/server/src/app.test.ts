import assert from 'node:assert/strict';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { createServer, type IncomingHttpHeaders, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { createApp } from './app.ts';

type Seen = { url: string; headers: IncomingHttpHeaders; body: string } | null; let app: Server, root: Server, sulhe: Server, portal: Server, at = '', own = '', api: Seen = null, desk: Seen = null;
const port = (s: Server) => (s.address() as AddressInfo).port, on = (s: Server) => new Promise<Server>(ok => (s.listening ? ok(s) : s.once('listening', () => ok(s))));
const fake = (tell: (s: Seen) => void, cookie: string) => createServer((q, r) => { let body = ''; q.on('data', c => (body += c)).on('end', () => { tell({ url: q.url!, headers: q.headers, body }); r.writeHead(q.url!.includes('bad') ? 401 : 200, { 'Content-Type': 'application/json', 'Set-Cookie': cookie, 'X-Powered-By': 'secret' }); r.end('{"ok":true}'); }); }).listen(0, '127.0.0.1');
before(async () => {
  const dist = await mkdtemp(path.join(tmpdir(), 'sulh-')); for (const f of ['en', 'ar', 'index']) await writeFile(path.join(dist, `${f}.html`), `<!doctype html><title>${f}</title>`);
  sulhe = await on(fake(s => (api = s), 'bn_session=abc; Path=/; HttpOnly; SameSite=Lax; Max-Age=9; Secure')); portal = await on(fake(s => (desk = s), 'x=1'));
  const o = { sulhe: `http://127.0.0.1:${port(sulhe)}`, portal: `http://127.0.0.1:${port(portal)}`, platform: 'sulh', key: 'K', dist }; app = await on(createApp({ ...o, base: '/sulh' }).listen(0, '127.0.0.1')); root = await on(createApp({ ...o, index: true }).listen(0, '127.0.0.1')); at = `http://127.0.0.1:${port(app)}`; own = `http://127.0.0.1:${port(root)}`;
});
after(() => { for (const s of [app, root, sulhe, portal]) s.close(); });
const post = (p: string, body: object, headers = {}) => fetch(`${at}/sulh/api/v1/${p}`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-bn': '1', ...headers }, body: JSON.stringify(body) });

test('requests reach Sulhe with this firm\'s key and the real address', async () => {
  const r = await post('auth/login?x=1', { email: 'a' }, { 'x-sulhe-key': 'forged', 'x-sulhe-platform': 'bharatnyay', 'x-forwarded-for': '6.6.6.6' }); assert.equal(r.status, 200);
  assert.equal(api!.url, '/api/v1/auth/login?x=1'); assert.equal(api!.body, '{"email":"a"}'); assert.equal(api!.headers['x-sulhe-key'], 'K'); assert.equal(api!.headers['x-sulhe-platform'], 'sulh'); assert.equal(api!.headers['x-bn'], '1'); assert.doesNotMatch(String(api!.headers['x-forwarded-for']), /6\.6\.6\.6/);
});
test('the session has its own name and place, and a BharatNyay session is never passed on', async () => {
  const r = await post('auth/login', {}); assert.equal(r.headers.getSetCookie()[0], 'sulh_session=abc; Path=/sulh; HttpOnly; SameSite=Lax; Max-Age=9; Secure');
  await fetch(`${at}/sulh/api/v1/state`, { headers: { cookie: 'bn_session=theirs; sulh_session=ours' } }); assert.equal(api!.headers.cookie, 'bn_session=ours');
  await fetch(`${at}/sulh/api/v1/state`, { headers: { cookie: 'bn_session=theirs' } }); assert.equal(api!.headers.cookie, undefined);
  assert.match((await fetch(`${own}/api/v1/state`)).headers.getSetCookie()[0], /^sulh_session=abc; Path=\/;/);
});
test('no Indian document can be made or sent', async () => {
  api = null; for (const p of ['pdf/1/notice_1', 'invoice/INV', 'pack/B/award', 'respond/0123456789abcdef', 'PDF/1/award', 'pdf//1/award', '%70df/1/award', 'x/%2e%2e/pdf/1/award']) assert.notEqual((await fetch(`${at}/sulh/api/v1/${p}`)).status, 200, p); for (const p of ['act/pack', 'respond']) assert.equal((await post(p, {})).status, 409);
  for (const p of ['act/move', 'act/%6dove']) assert.equal((await post(p, { ids: ['1'], mail: true })).status, 409); assert.equal(api, null); assert.equal((await post('act/move', { ids: ['1'] })).status, 200); assert.equal(api!.body, '{"ids":["1"]}');
});
test('the public demo accounts cannot add people, change lists, load files or write to anyone', async () => {
  const d = await on(createApp({ sulhe: `http://127.0.0.1:${port(sulhe)}`, portal: 'http://127.0.0.1:9', platform: 'sulh', key: 'K', demo: true }).listen(0, '127.0.0.1')), go = (p: string) => fetch(`http://127.0.0.1:${port(d)}/api/v1/${p}`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-bn': '1' }, body: '{}' });
  api = null; for (const p of ['act/master', 'act/%6daster', 'ACT/master', 'act/link', 'invite', 'import/cases', 'award/1']) assert.equal((await go(p)).status, 403, p); assert.equal(api, null);
  for (const p of ['auth/login', 'act/move', 'act/book', 'inquiries']) assert.equal((await go(p)).status, 200, p); d.close(); assert.equal((await post('act/master', {})).status, 200);
});
test('the workspace is passed through without cookies', async () => {
  for (const p of ['/en/signin', '/ar/signin/admin', '/en/workspace', '/ar/workspace/cases/12?_rsc=1', '/_next/static/a.js', '/vendor/bpmn/x.css']) { desk = null; const r = await fetch(`${at}/sulh${p}`, { headers: { cookie: 'sulh_session=x', rsc: '1' } }); assert.equal(r.status, 200, p); assert.equal(desk!.url, `/sulh${p}`); assert.equal(desk!.headers.cookie, undefined); assert.equal(desk!.headers.rsc, '1'); assert.equal(r.headers.get('x-powered-by'), null); assert.equal(r.headers.getSetCookie().length, 0); }
  desk = null; assert.equal((await fetch(`${at}/sulh/xx/signin`)).status, 404); assert.equal(desk, null);
});
test('pages, languages and unknown addresses', async () => {
  const go = async (p: string, headers = {}) => { const r = await fetch(at + p, { redirect: 'manual', headers }); return [r.status, r.headers.get('location')]; };
  assert.deepEqual(await go('/sulh'), [302, '/sulh/en']); assert.deepEqual(await go('/sulh/', { 'accept-language': 'ar-AE,ar;q=0.9,en;q=0.5' }), [302, '/sulh/ar']); assert.deepEqual(await go('/sulh', { cookie: 'sulhe-lang=ar', 'accept-language': 'en' }), [302, '/sulh/ar']); assert.deepEqual(await go('/sulh/login'), [302, '/sulh/en/signin']);
  for (const [p, t] of [['/sulh/en', 'en'], ['/sulh/ar', 'ar'], ['/sulh/login/reset/abcDEF_-1', 'index']]) { const r = await fetch(at + p); assert.equal(r.status, 200); assert.match(await r.text(), new RegExp(`<title>${t}<`)); assert.equal(r.headers.get('referrer-policy'), 'same-origin'); assert.match(r.headers.get('x-robots-tag')!, /noindex/); }
  for (const p of ['/', '/sulh/nothing', '/sulh/assets/none.js', '/sulhx']) assert.equal((await fetch(at + p)).status, 404, p); assert.equal((await fetch(`${own}/en`)).headers.get('x-robots-tag'), null);
});
test('a clear message when Sulhe or the workspace is down', async () => { const a = await on(createApp({ sulhe: 'http://127.0.0.1:9', portal: 'http://127.0.0.1:9', platform: 'x', key: 'K' }).listen(0)), u = `http://127.0.0.1:${port(a)}`; assert.equal((await fetch(`${u}/api/v1/state`)).status, 502); assert.equal((await fetch(`${u}/en/signin`)).status, 502); a.close(); });
