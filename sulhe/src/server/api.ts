import { timingSafeEqual } from "node:crypto";
import { check, hash, limit, open, resetLink, sha, strong, whoIs } from "./auth.ts";
import { as, Bad, system, type Me, type Platform, type Tx } from "./db.ts";
import { load } from "./files.ts";
import { forgot } from "./mail.ts";
import { invite } from "./masters.ts";
import { invoicePdf, paper } from "./pdf.ts";
import { ACTS, respond, signedAward, type Out } from "./rules.ts";
import { cases, desk, masters, state } from "./shape.ts";
import { importSheet } from "./sheet.ts";

/*
 * The one door into Sulhe. A front end's own server forwards /api/v1 with two headers: its platform code and its key.
 * The browser never sees the key, and the session cookie stays on the front end's own address.
 */
const json = (body: unknown, status = 200, headers: Record<string, string> = {}) => Response.json(body, { status, headers: { "Cache-Control": "no-store", ...headers } });
const pdf = (f: { name: string; data: Uint8Array }) => new Response(Buffer.from(f.data), { headers: { "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="${f.name.replace(/[^\w .()-]+/g, "-")}"`, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
const COOKIE = "bn_session", str = (v: unknown, max = 5000) => (typeof v === "string" ? v.trim().slice(0, max) : ""), EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
async function body(r: Request, max: number) { const n = Number(r.headers.get("content-length") ?? 0); if (n > max) throw new Bad(413, "This is too large."); const b = Buffer.from(await r.arrayBuffer()); if (b.length > max) throw new Bad(413, "This is too large."); return b; }
async function platformOf(r: Request): Promise<Platform> {
  const [p] = await system(q => q<Platform & { key_hash: string }>("select id, code, name, url, key_hash from platforms where code = $1", [r.headers.get("x-sulhe-platform") ?? ""])), given = Buffer.from(sha(r.headers.get("x-sulhe-key") ?? "")), want = Buffer.from(p?.key_hash ?? sha("none"));
  if (!p || given.length !== want.length || !timingSafeEqual(given, want)) throw new Bad(403, "Unknown front end."); return { id: p.id, code: p.code, name: p.name, url: p.url };
}
const login = (r: Request, token: string, age: number) => ({ "Set-Cookie": `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${age}${r.headers.get("x-forwarded-proto") === "https" ? "; Secure" : ""}` });
const result = async (t: Tx, o: Out, extra: object = {}) => ({ tell: o.tell, cases: o.ids.length ? await cases(t, o.ids, o.ids.length <= 3) : [], ...(await desk(t)), ...extra });

export async function handle(r: Request): Promise<Response> {
  try { return await route(r); } catch (e) {
    if (e instanceof Bad) return json({ error: e.message }, e.status); const code = (e as { code?: string }).code;
    if (code === "23505") return json({ error: "Someone else just changed this. Reload and try again." }, 409); if (code === "42501") return json({ error: "Your role cannot do this." }, 403);
    console.error("sulhe", r.method, new URL(r.url).pathname, e); return json({ error: "Something went wrong. Please try again." }, 500);
  }
}
async function route(r: Request): Promise<Response> {
  const url = new URL(r.url), [a = "", b = "", c = ""] = url.pathname.replace(/^\/api\/v1\/?/, "").split("/").map(x => { try { return decodeURIComponent(x); } catch { throw new Bad(400, "Bad address."); } }), get = r.method === "GET";
  if (a === "health") { await system(q => q("select 1")); return json({ ok: true }); }
  const p = await platformOf(r), ip = (r.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "unknown";
  // a form on another site cannot set this header, so it cannot act in someone's name
  if (!get && r.headers.get("x-bn") !== "1") throw new Bad(403, "This request did not come from the website.");
  const token = r.headers.get("cookie")?.match(/(?:^|;\s*)bn_session=([\w-]+)/)?.[1], say = async () => { let v: unknown; try { v = JSON.parse((await body(r, 2e6)).toString("utf8") || "{}"); } catch (e) { if (e instanceof Bad) throw e; throw new Bad(400, "Bad request."); } if (!v || typeof v !== "object" || Array.isArray(v)) throw new Bad(400, "Bad request."); return v as Record<string, unknown>; };

  if (a === "auth" && !get) {
    if (b === "logout") { if (token) await system(q => q("delete from sessions where token = $1", [sha(token)])); return json({ ok: true }, 200, login(r, "", 0)); }
    const x = await say();
    if (b === "login") {
      const email = str(x.email, 200).toLowerCase(), pass = typeof x.password === "string" ? x.password.slice(0, 200) : ""; await limit(`login ${p.id} ${ip}`, 40, 15); await limit(`login ${p.id} ${email} ${ip}`, 8, 15); await limit(`login ${p.id} ${email}`, 60, 60);
      const [u] = await system(q => q<{ id: number; password: string | null }>("select id, password from users where platform_id = $1 and lower(email) = $2 and active", [p.id, email])); if (!(await check(pass, u?.password))) throw new Bad(401, "The email or the password is not right.");
      const s = await open(p, { user: u.id }), me = (await whoIs(p, s.token))!; return json(await as(me, state), 200, login(r, s.token, s.seconds));
    }
    if (b === "forgot") { const ok = await forgot(p, str(x.email, 200).toLowerCase(), ip, system, id => resetLink(p, id)); return json({ tell: ok ? "If this address belongs to an account, a link is on its way. It works once and expires in 30 minutes." : "Email is not set up yet. Ask your admin for a password link." }); }
    if (b === "reset") {
      await limit(`reset ${ip}`, 20, 15); const [u] = await system(q => q<{ id: number; email: string }>("select u.id, u.email from resets x join users u on u.id = x.user_id where x.token = $1 and x.until > now() and u.active and u.platform_id = $2", [sha(str(x.token, 200)), p.id])); if (!u) throw new Bad(410, "This link was already used or has expired. Ask for a new one.");
      const pass = typeof x.password === "string" ? x.password : ""; strong(pass, u.email); const h = await hash(pass); const ok = await system(async q => { const g = await q("delete from resets where token = $1 returning user_id", [sha(str(x.token, 200))]); if (!g.length) return false; await q("update users set password = $2 where id = $1", [u.id, h]); await q("delete from sessions where user_id = $1", [u.id]); return true; }); if (!ok) throw new Bad(410, "This link was already used."); return json({ tell: "Your password is set. You can sign in now." });
    }
  }
  if (a === "respond" && b) {
    await limit(`respond ${ip}`, 60, 15); const [n] = /^[\w-]{16,80}$/.test(b) ? await system(q => q<{ id: string; case_id: string; code: string; tries: number }>("select x.id::text, x.case_id::text, x.code, x.tries from notices x join cases k on k.id = x.case_id where x.token = $1 and k.platform_id = $2", [b, p.id])) : []; if (!n) throw new Bad(404, "This link is not valid. Check the address on your notice."); if (n.tries >= 10) throw new Bad(423, "This link is locked after too many wrong codes. Please contact the case team.");
    if (get) return json({ ok: true });
    // counted before the code is compared, so tries sent at the same moment are all counted
    const x = await say(), [m] = await system(q => q<{ tries: number }>("update notices set tries = tries + 1 where id = $1 and tries < 10 returning tries", [n.id])); if (!m || !/^\d{6}$/.test(n.code) || str(x.code, 6) !== n.code) throw new Bad(401, "This code is not right. Check the 6 digits on your notice.");
    await system(q => q("update notices set tries = 0 where id = $1", [n.id])); const s = await open(p, { case: n.case_id }), me = (await whoIs(p, s.token))!; return json(await as(me, state), 200, login(r, s.token, s.seconds));
  }
  if (!get && (a === "inquiries" || a === "newsletter")) {
    await limit(`form ${p.id} ${ip}`, 10, 10); const x = await say(), email = str(x.email, 200).toLowerCase(), errors: Record<string, string> = {}; if (!EMAIL.test(email)) errors.email = "Enter a valid email address.";
    if (a === "newsletter") { if (errors.email) return json({ errors }, 422); await system(q => q("insert into subscribers (platform_id, email) values ($1,$2) on conflict do nothing", [p.id, email])); return json({ ok: true }, 201); }
    const v = { name: str(x.name, 120), phone: str(x.phone, 30), organisation: str(x.organisation, 160), subject: str(x.subject, 120), message: str(x.message) }; if (v.name.length < 2) errors.name = "Enter your name."; if (v.phone && !/^[+\d][\d\s-]{7,15}$/.test(v.phone)) errors.phone = "Enter a valid phone number."; if (v.message.length < 10) errors.message = "Enter at least 10 characters."; if (Object.keys(errors).length) return json({ errors }, 422);
    await system(q => q("insert into inquiries (platform_id, name, email, phone, organisation, subject, message) values ($1,$2,$3,$4,$5,$6,$7)", [p.id, v.name, email, v.phone, v.organisation, v.subject, v.message])); return json({ ok: true }, 201);
  }

  const me: Me | null = await whoIs(p, token); if (!me) throw new Bad(401, "Please sign in.");
  if (get) {
    if (a === "state") return json(await as(me, state));
    if (a === "jobs") return json(await as(me, desk));
    if (a === "cases" && /^\d{1,18}$/.test(b)) { const [x] = await as(me, t => cases(t, [b], true)); if (!x) throw new Bad(404, "Case not found."); return json({ cases: [x] }); }
    if (a === "pdf" && b && c) return pdf(await as(me, t => paper(t, b, c)));
    if (a === "invoice" && b) return pdf(await as(me, t => invoicePdf(t, b)));
    if (a === "pack" && b && c) {
      if (me.role !== "admin" && me.role !== "case_manager") throw new Bad(403, "Your role cannot do this."); const f = await as(me, async t => { const [mine] = await t.q<{ n: number }>("select count(*)::int as n from cases where batch = $1", [b]), [all] = await t.sys<{ n: number }>("select count(*)::int as n from cases where platform_id = $1 and batch = $2", [p.id, b]); if (!mine.n || mine.n < all.n) throw new Bad(403, "Other case managers also have cases in this batch, so only an admin can open its packs."); return (await t.q<{ name: string; sha: string }>("select name, sha from files where batch = $1 and kind = $2", [b, c]))[0]; });
      if (!f) throw new Bad(404, "This pack is not built yet."); return pdf({ name: f.name, data: await load(f.sha) });
    }
  } else {
    if (a === "act" && Object.hasOwn(ACTS, b)) {
      const x = await say(), out = await as(me, async t => { const o = await ACTS[b](t, x); return { o, res: await result(t, o, b === "master" ? await masters(t) : {}) }; });
      return json(out.o.invite ? { ...out.res, link: await as(me, async t => (await invite(t, out.o.invite)).make()) } : out.res);
    }
    if (a === "invite") { const x = await say(), i = await as(me, t => invite(t, x.id)); return json({ link: await i.make(), tell: `Password link for ${i.name}` }); }
    if (a === "respond") { const x = await say(); return json(await as(me, async t => result(t, await respond(t, x)))); }
    if (a === "award" && b) { const f = await body(r, 25e6); return json(await as(me, async t => result(t, await signedAward(t, b, f)))); }
    if (a === "import" && ["cases", "pod"].includes(b)) { const f = await body(r, 25e6), save = url.searchParams.get("save") === "1"; return json(await as(me, async t => { const { ids, ...report } = await importSheet(t, b, url.searchParams.get("lender") ?? "", f, save); return save ? { ...(await result(t, { ids })), ...(await masters(t)), report } : { report }; })); }
  }
  throw new Bad(404, "Not found.");
}
