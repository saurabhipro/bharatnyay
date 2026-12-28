import { limit } from "./auth.ts";
import type { Row } from "./rules.ts";
import type { Platform, Tx } from "./db.ts";

/** Puts a message in the outbox; the worker sends it. With no mail server it is kept as 'held' and never sent. */
export async function post(t: Tx, c: Pick<Row, "id"> | null, to: string, subject: string, body: string, attach?: string) {
  const ok = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(to), state = process.env.SMTP_HOST && ok ? "queued" : "held"; if (!ok) return "held";
  await t.sys("insert into outbox (platform_id, case_id, recipient, subject, body, attach, state) values ($1,$2,$3,$4,$5,$6,$7)", [t.me.platform.id, c?.id ?? null, to, subject.replace(/[\r\n]+/g, " ").slice(0, 200), body, attach ?? null, state]); return state;
}
export async function forgot(p: Platform, email: string, ip: string, run: <T>(f: (q: Tx["q"]) => Promise<T>) => Promise<T>, link: (id: number) => Promise<string>) {
  await limit(`forgot ${p.id} ${ip}`, 10, 60); await limit(`forgot ${p.id} ${email}`, 4, 60); if (!process.env.SMTP_HOST) return false;
  const [u] = await run(q => q<{ id: number; name: string; email: string }>("select id, name, email from users where platform_id = $1 and lower(email) = lower($2) and active", [p.id, email]));
  if (u) { const l = await link(u.id); await run(q => q("insert into outbox (platform_id, recipient, subject, body, state) values ($1,$2,$3,$4,'queued')", [p.id, u.email, `Reset your ${p.name} password`, `Dear ${u.name},\n\nOpen this link to choose a new password. It works once and expires in 30 minutes.\n${l}\n\nIf you did not ask for it, ignore this message.`])); }
  return true;
}
