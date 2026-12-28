import { at } from "@/lib/site";
import { isStaffRole, SESSION_KEY, type StaffRole } from "@/lib/session";

/*
 * The real sign-in. On bharatnyay.com the website's own server forwards /api/v1 to Sulhe with the platform key,
 * and Sulhe keeps the session in an HttpOnly cookie. The browser never sees the key or the session token.
 */
export type LiveMe = { role: string; name: string; email: string };
type Reply = { ok: boolean; status: number; data: Record<string, unknown> };

async function post(path: string, body: object = {}): Promise<Reply> {
  try {
    const r = await fetch(at(`/api/v1/${path}`), { method: "POST", credentials: "same-origin", cache: "no-store", headers: { "Content-Type": "application/json", "x-bn": "1" }, body: JSON.stringify(body) });
    return { ok: r.ok, status: r.status, data: ((await r.json().catch(() => ({}))) ?? {}) as Record<string, unknown> };
  } catch {
    return { ok: false, status: 0, data: {} };
  }
}

export const liveLogin = (email: string, password: string) => post("auth/login", { email, password });
export const liveForgot = (email: string) => post("auth/forgot", { email });
export const liveLogout = () => post("auth/logout");

/** The person signed in now, `null` when nobody is (or the session expired), `undefined` when the server could not be asked. */
export async function liveMe(): Promise<LiveMe | null | undefined> {
  try {
    const r = await fetch(at("/api/v1/state"), { credentials: "same-origin", cache: "no-store" });
    if (r.status === 401) return null;
    if (!r.ok) return undefined;
    const me = ((await r.json()) as { me?: LiveMe }).me;
    return me?.email ? me : null;
  } catch {
    return undefined;
  }
}

/** Sulhe's roles that have a desk in this workspace. Lenders and borrowers do not, yet. */
export function deskRoleOf(role: string): StaffRole | null {
  return isStaffRole(role) ? role : null;
}

export function keepSession(me: LiveMe, role: StaffRole) {
  sessionStorage.setItem(SESSION_KEY, JSON.stringify({ email: me.email, name: me.name || me.email, role, userId: me.email }));
}

export const errorOf = (r: Reply, fallback: string) => (typeof r.data.error === "string" && r.data.error) || (r.status === 0 ? "Could not reach the server. Check your connection and try again." : fallback);
