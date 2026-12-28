import { HEARINGS } from '../content/hearings';
export type Show = { id: string; tag: string; title: string; line: string; img: string };
const SHOWCASE: Show[] = HEARINGS;
/* Talks to the server of this app, which passes forms on to Sulhe. The preview build has no server: it shows the same content and never claims to have sent anything. */
export type Result = 'sent' | 'preview' | 'failed';
const post = async (url: string, body: unknown): Promise<Result> => { if (__PREVIEW__) return 'preview'; try { const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-bn': '1' }, body: JSON.stringify(body) }); return r.ok ? 'sent' : 'failed'; } catch { return 'failed'; } };
export const getShowcase = async (): Promise<Show[]> => { if (__PREVIEW__) return SHOWCASE; try { const r = await fetch('/api/showcase'); return r.ok ? await r.json() : SHOWCASE; } catch { return SHOWCASE; } };
export const sendInquiry = (b: Record<string, string>) => post('/api/inquiries', b);
export const subscribe = (email: string) => post('/api/newsletter', { email });
export const validEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
