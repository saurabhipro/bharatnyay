export const asset = (p: string) => import.meta.env.BASE_URL + p;
export const room = (n: string, k = '') => asset(`img/room/${n}${k}.webp`);
export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const ease = (x: number) => { x = clamp(x); return x * x * (3 - 2 * x); };
