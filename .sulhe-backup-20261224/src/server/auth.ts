import { createHash, randomBytes, randomInt, scrypt, timingSafeEqual } from "node:crypto";
import { Bad, system, type Me, type Platform, type Role } from "./db.ts";

export const sha = (s: string | Buffer) => createHash("sha256").update(s).digest("hex");
export const secret = (n = 32) => randomBytes(n).toString("base64url");
export const sixDigits = () => String(randomInt(0, 1_000_000)).padStart(6, "0");
const derive = (p: string, salt: Buffer) => new Promise<Buffer>((ok, no) => scrypt(p.normalize("NFKC"), salt, 64, { N: 2 ** 15, r: 8, p: 1, maxmem: 2 ** 27 }, (e, k) => (e ? no(e) : ok(k))));
export async function hash(p: string) { const salt = randomBytes(16); return `s1$${salt.toString("base64")}$${(await derive(p, salt)).toString("base64")}`; }
const NOBODY = `s1$${Buffer.alloc(16).toString("base64")}$${Buffer.alloc(64).toString("base64")}`;
/** Takes the same time whether or not the account exists. */
export async function check(p: string, stored: string | null | undefined) { const [, salt, key] = (stored || NOBODY).split("$"), k = await derive(p, Buffer.from(salt, "base64")); return timingSafeEqual(k, Buffer.from(key, "base64")) && !!stored; }
export function strong(p: string, email: string) {
  if (p.length < 10) throw new Bad(422, "Use at least 10 characters.");
  if (p.length > 200) throw new Bad(422, "That password is too long.");
  if (new Set(p).size < 5 || p.toLowerCase().includes(email.split("@")[0].toLowerCase())) throw new Bad(422, "Choose a password that is harder to guess.");
}
/** Counts tries in the database, so the limit also holds with several servers. */
export async function limit(key: string, max: number, minutes: number) {
  const [r] = await system(q => q<{ n: number }>("insert into attempts (key, n, until) values ($1, 1, now() + $2 * interval '1 minute') on conflict (key) do update set n = case when attempts.until < now() then 1 else attempts.n + 1 end, until = case when attempts.until < now() then excluded.until else attempts.until end returning n", [sha(key), minutes]));
  if (r.n > max) throw new Bad(429, "Too many tries. Please wait a few minutes and try again.");
}
export async function open(platform: Platform, who: { user?: number; case?: string }) {
  const token = secret(), hours = who.user ? 12 : 2;
  await system(q => q("insert into sessions (token, user_id, case_id, platform_id, until) values ($1,$2,$3,$4, now() + $5 * interval '1 hour')", [sha(token), who.user ?? null, who.case ?? null, platform.id, hours]));
  return { token, seconds: hours * 3600 };
}
export async function whoIs(platform: Platform, token: string | undefined): Promise<Me | null> {
  if (!token) return null;
  const [r] = await system(q => q<{ user_id: number | null; case_id: string | null; role: Role | null; name: string; email: string }>("select s.user_id, s.case_id::text, u.role, coalesce(u.name, c.customer) as name, coalesce(u.email, c.email) as email from sessions s left join users u on u.id = s.user_id left join cases c on c.id = s.case_id where s.token = $1 and s.platform_id = $2 and s.until > now() and (u.id is null or u.active)", [sha(token), platform.id]));
  return r ? { platform, role: r.role ?? "borrower", id: r.user_id, caseId: r.case_id, name: r.name, email: r.email } : null;
}
/** A one-time link to choose a password. Used for new people and for forgotten passwords. */
export async function resetLink(platform: Platform, user: number, hours = 0.5) {
  const token = secret();
  await system(async q => { await q("delete from resets where user_id = $1 or until < now()", [user]); await q("insert into resets (token, user_id, until) values ($1,$2, now() + $3 * interval '1 hour')", [sha(token), user, hours]); });
  return `${platform.url}/login/reset/${token}`;
}
