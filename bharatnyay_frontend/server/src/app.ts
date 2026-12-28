import express, { type NextFunction, type Request, type Response } from 'express';
import path from 'node:path';
import { Readable } from 'node:stream';
import { showcase } from './seed.ts';

/* Serves the site and passes /api/v1 on to Sulhe. The browser only ever talks to this address, so the sign-in cookie belongs to it. */
export type Settings = { sulhe: string; platform: string; key: string; dist?: string; trust?: number };
export function createApp(s: Settings) {
  const app = express(), dist = path.resolve(s.dist ?? '../client/dist'); app.disable('x-powered-by'); if (s.trust) app.set('trust proxy', s.trust);
  /* notice links hold a secret in the address, so the address is never passed to other sites */
  app.use((_q, r, next) => { r.set({ 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'SAMEORIGIN', 'Referrer-Policy': 'same-origin', 'Permissions-Policy': 'camera=(), microphone=(), geolocation=()' }); next(); });
  app.get('/api/showcase', (_q, r) => { r.json(showcase); });
  const pass = (to: (q: Request) => string) => async (q: Request, r: Response) => {
    if (!['GET', 'POST'].includes(q.method)) { r.status(405).json({ error: 'Not allowed' }); return; }
    const h: Record<string, string> = { 'x-sulhe-platform': s.platform, 'x-sulhe-key': s.key, 'x-forwarded-for': q.ip ?? '', 'x-forwarded-proto': q.protocol }; for (const k of ['cookie', 'content-type', 'content-length', 'x-bn']) { const v = q.get(k); if (v) h[k] = v; }
    let a: globalThis.Response; try { a = await fetch(s.sulhe.replace(/\/+$/, '') + to(q), { method: q.method, headers: h, body: q.method === 'GET' ? undefined : (Readable.toWeb(q) as ReadableStream), duplex: 'half', redirect: 'manual', signal: AbortSignal.timeout(120_000) } as RequestInit); }
    catch (e) { console.error('Sulhe is not answering:', (e as Error).message); if (!r.headersSent) r.status(502).json({ error: 'The service is not available right now. Please try again in a minute.' }); return; }
    r.status(a.status); for (const k of ['content-type', 'content-disposition', 'cache-control', 'x-content-type-options']) { const v = a.headers.get(k); if (v) r.set(k, v); } for (const c of a.headers.getSetCookie()) r.append('Set-Cookie', c);
    if (a.body) Readable.fromWeb(a.body as never).on('error', () => r.destroy()).pipe(r); else r.end();
  };
  app.all('/api/v1/{*any}', pass(q => q.originalUrl));
  for (const f of ['inquiries', 'newsletter']) app.post(`/api/${f}`, pass(() => `/api/v1/${f}`));
  app.use('/api', (_q, r) => { r.status(404).json({ error: 'Not found' }); });
  /* addresses of the Odoo site that people may have saved. /bn/respond/<token> is the same here, so printed notices keep working */
  const old: Record<string, string> = { '/odr/proceedings': '/odr/what-is', '/odr/procedural-rules': '/odr/arbitration', '/odr/arbitration-rules': '/odr/arbitration', '/web': '/desk', '/web/login': '/login', '/odoo': '/desk', '/bharat/cases': '/my-case', '/about-bharatnyay': '/about', '/terms': '/terms-and-conditions', '/privacy': '/privacy-policy', '/cookies': '/cookie-policy' };
  for (const [a, b] of Object.entries(old)) app.get(a, (_q, r) => r.redirect(/^\/(web|odoo|bharat)/.test(a) ? 302 : 301, b));
  app.use('/assets', express.static(path.join(dist, 'assets'), { immutable: true, maxAge: '1y', index: false, fallthrough: false }));
  app.use(express.static(dist, { index: false, maxAge: '1h' })); app.get('/{*any}', (q, r, next) => { if (path.extname(q.path)) return next(); r.set('Cache-Control', 'no-cache').sendFile(path.join(dist, 'index.html')); });
  app.use((e: Error & { status?: number }, _q: Request, r: Response, _n: NextFunction) => { if (!e.status || e.status >= 500) console.error(e); if (r.headersSent) return r.destroy(); r.status(e.status ?? 500).json({ error: e.status && e.status < 500 ? 'Not found' : 'Server error' }); });
  return app;
}
