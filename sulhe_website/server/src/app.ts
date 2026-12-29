import express, { type NextFunction, type Request, type Response } from 'express';
import { request as open } from 'node:http';
import path from 'node:path';
import { Readable } from 'node:stream';

/*
 * The one address of Sulhe: the website, the workspace (a separate Next.js app) and the API behind both.
 * `base` is where all of it lives: "/sulh" on bharatnyay.com for now, empty on sulh.com.
 */
export type Settings = { sulhe: string; portal: string; platform: string; key: string; base?: string; dist?: string; trust?: number; index?: boolean; demo?: boolean };
/* Sulhe names its cookie bn_session. BharatNyay uses that name on the same domain, so this site has its own name for it. */
const COOKIE = 'sulh_session', session = (h = '') => h.match(/(?:^|;\s*)sulh_session=([\w-]+)/)?.[1];
const LATER = 'Notices, orders, awards and statements for Sulhe are not ready yet. Their wording has to be approved for the UAE first.';

/* The demo accounts are public, so they may not add people, change the lists, load files or write to anyone. */
const SHUT = 'This is switched off in the demo.';

export function createApp(s: Settings) {
  const app = express(), site = express.Router(), base = (s.base ?? '').replace(/\/+$/, ''), dist = path.resolve(s.dist ?? '../client/dist'), portal = new URL(s.portal), api = s.sulhe.replace(/\/+$/, ''); app.disable('x-powered-by'); if (s.trust) app.set('trust proxy', s.trust);
  /* password links hold a secret in the address, so the address is never passed to other sites */
  app.use((_q, r, next) => { r.set({ 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'SAMEORIGIN', 'Referrer-Policy': 'same-origin', 'Permissions-Policy': 'geolocation=()' }); if (!s.index) r.set('X-Robots-Tag', 'noindex, nofollow'); next(); });

  /* The PDFs that Sulhe makes are Indian loan notices that name BharatNyay. None may leave in the name of a Dubai firm. */
  const target = (q: Request) => { const u = new URL(api + q.url); return { u, parts: u.pathname.slice(new URL(api).pathname.replace(/\/+$/, '').length).replace(/^\/api\/v1\/?/, '').split('/').map(x => decodeURIComponent(x)) }; }; // read the way Sulhe reads it, so no spelling of an address gets past
  const json = express.json({ limit: '1mb' });
  site.all('/api/v1/{*any}', (q, r, next) => {
    let a = '', b = ''; try { [a = '', b = ''] = target(q).parts.map(x => x.toLowerCase()); } catch { r.status(400).json({ error: 'Bad address.' }); return; }
    if (['pdf', 'invoice', 'pack', 'respond'].includes(a) || (a === 'act' && b === 'pack')) { r.status(409).json({ error: LATER }); return; }
    if (s.demo && q.method === 'POST' && (['invite', 'import', 'award'].includes(a) || (a === 'act' && ['master', 'link'].includes(b)))) { r.status(403).json({ error: SHUT }); return; }
    if (a !== 'act' || b !== 'move' || q.method !== 'POST') return next();
    json(q, r, e => { if (e) return next(e); if (q.body?.mail) r.status(409).json({ error: LATER }); else next(); }); // moving a case may also email its notice
  });
  site.all('/api/v1/{*any}', async (q, r) => {
    if (!['GET', 'POST'].includes(q.method)) { r.status(405).json({ error: 'Not allowed' }); return; }
    const h: Record<string, string> = { 'x-sulhe-platform': s.platform, 'x-sulhe-key': s.key, 'x-forwarded-for': q.ip ?? '', 'x-forwarded-proto': q.protocol }, token = session(q.get('cookie')), read = q.body !== undefined; if (token) h.cookie = `bn_session=${token}`;
    for (const k of ['content-type', 'x-bn', ...(read ? [] : ['content-length'])]) { const v = q.get(k); if (v) h[k] = v; }
    let a: globalThis.Response; try { a = await fetch(target(q).u, { method: q.method, headers: h, body: q.method === 'GET' ? undefined : read ? JSON.stringify(q.body) : (Readable.toWeb(q) as ReadableStream), duplex: 'half', redirect: 'manual', signal: AbortSignal.timeout(120_000) } as RequestInit); }
    catch (e) { console.error('Sulhe is not answering:', (e as Error).message); if (!r.headersSent) r.status(502).json({ error: 'The service is not available right now. Please try again in a minute.' }); return; }
    r.status(a.status); for (const k of ['content-type', 'content-disposition', 'cache-control', 'x-content-type-options']) { const v = a.headers.get(k); if (v) r.set(k, v); }
    for (const c of a.headers.getSetCookie()) if (c.startsWith('bn_session=')) r.append('Set-Cookie', c.replace(/^bn_session=/, `${COOKIE}=`).replace(/Path=\/(?=;|$)/i, `Path=${base || '/'}`));
    if (a.body) Readable.fromWeb(a.body as never).on('error', () => r.destroy()).pipe(r); else r.end();
  });
  site.use('/api', (_q, r) => { r.status(404).json({ error: 'Not found' }); });

  /* The workspace. Its pages hold no data, so it gets no cookies: everything private comes through the API above. */
  const workspace = (q: Request, r: Response) => {
    if (!['GET', 'HEAD'].includes(q.method)) { r.status(405).end(); return; }
    const { cookie: _c, connection: _k, ...headers } = q.headers, up = open({ host: portal.hostname, port: portal.port || 80, path: q.originalUrl, method: q.method, headers, timeout: 60_000 }, a => {
      const { connection: _a, 'keep-alive': _b, 'x-powered-by': _p, 'set-cookie': _s, ...keep } = a.headers; r.writeHead(a.statusCode ?? 502, keep); a.pipe(r); a.on('error', () => r.destroy());
    });
    up.on('timeout', () => up.destroy(new Error('timeout'))).on('error', e => { if (r.destroyed) return; console.error('The workspace is not answering:', e.message); if (r.headersSent) r.destroy(); else r.status(502).type('text').send('The workspace is not available right now. Please try again in a minute.'); });
    r.on('close', () => up.destroy()); up.end();
  };
  site.use(['/_next', '/vendor', '/bpmn', '/desk'], workspace); site.get(['/burj-mark.png', '/:lang/signin', '/:lang/signin/:role', '/:lang/workspace', '/:lang/workspace/{*any}'], (q, r, next) => (q.params.lang && !['en', 'ar'].includes(q.params.lang as string) ? next('route') : workspace(q, r)));

  /* The website */
  const send = (f: string, code = 200) => (_q: Request, r: Response) => { r.status(code).set('Cache-Control', 'no-cache').sendFile(path.join(dist, f)); };
  const lang = (q: Request) => { const c = q.get('cookie')?.match(/(?:^|;\s*)sulhe-lang=(en|ar)/)?.[1]; return c ?? (q.acceptsLanguages('en', 'ar') === 'ar' ? 'ar' : 'en'); };
  site.get('/', (q, r) => { r.set({ Vary: 'Accept-Language, Cookie', 'Cache-Control': 'no-store' }).redirect(302, `${base}/${lang(q)}`); });
  site.get('/en', send('en.html')); site.get('/ar', send('ar.html'));
  site.get(['/login', '/signin', '/workspace'], (q, r) => r.redirect(302, `${base}/${lang(q)}/${q.path.startsWith('/workspace') ? 'workspace' : 'signin'}`));
  site.get('/login/reset/:token', send('index.html')); site.get('/favicon.ico', (_q, r) => r.redirect(302, `${base}/favicon.svg`));
  site.use('/assets', express.static(path.join(dist, 'assets'), { immutable: true, maxAge: '1y', index: false, fallthrough: false }));
  site.use(express.static(dist, { index: false, maxAge: '1h', redirect: false }));
  site.use((q, r) => { const ar = lang(q) === 'ar'; r.status(404).type('html').send(`<!doctype html><html lang="${ar ? 'ar' : 'en'}" dir="${ar ? 'rtl' : 'ltr'}"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>404</title><body style="font:18px/1.6 system-ui;background:#083a42;color:#fff;display:grid;place-content:center;min-height:100vh;margin:0;text-align:center"><h1 style="font-weight:500">${ar ? 'الصفحة غير موجودة' : 'This page does not exist'}</h1><a style="color:#f2a53a" href="${base}/${ar ? 'ar' : 'en'}">${ar ? 'إلى موقع صُلح' : 'Go to the Sulhe website'}</a>`); });

  app.use(base || '/', site); app.use((_q, r) => { r.status(404).type('text').send('Not found'); });
  app.use((e: Error & { status?: number }, _q: Request, r: Response, _n: NextFunction) => { if (!e.status || e.status >= 500) console.error(e); if (r.headersSent) return r.destroy(); r.status(e.status ?? 500).json({ error: e.status && e.status < 500 ? 'Not found' : 'Server error' }); });
  return app;
}
