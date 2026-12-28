import type { Lang } from './copy';

/** Where the site lives, without the last slash: "/sulh" for now, "" on its own domain. */
export const BASE = import.meta.env.BASE_URL.replace(/\/+$/, '');
export const pageOf = (lang: Lang) => `${BASE}/${lang}`;
/** Sulhe's own workspace, a separate app under the same address. */
export const signInOf = (lang: Lang, role = '') => `${BASE}/${lang}/signin${role && `/${role}`}`;
const files = import.meta.glob<string>('./img/*.webp', { eager: true, query: '?url', import: 'default' });
export const still = (i: number) => files[`./img/s${i}.webp`];

/** Sends to Sulhe through this site's own server. Status 0 means the server could not be reached. */
export async function send(path: string, body: object): Promise<{ status: number; data: { errors?: Record<string, string>; error?: string } }> {
  try {
    const r = await fetch(`${BASE}/api/v1/${path}`, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json', 'x-bn': '1' }, body: JSON.stringify(body) });
    return { status: r.status, data: (await r.json().catch(() => null)) ?? {} };
  } catch { return { status: 0, data: {} }; }
}
