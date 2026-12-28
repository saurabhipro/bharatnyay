import { randomBytes } from "node:crypto";
import { sixDigits } from "./auth.ts";
import { Bad, today, type Tx } from "./db.ts";
import { attach } from "./files.ts";
import { post } from "./mail.ts";

/* The rules of bharatnyay_core. Screens may hide a button, but these decide. */
export const POSTS: Record<string, string> = { notice_1: "Notice 1", hearing_1: "Interim Order 1", award: "Award" };
export type Row = { id: string; tenant_id: number; stage: string; entered: string; manager_id: number | null; arbitrator_id: number | null; branch: string; location: string; locked: boolean; case_number: string; loan_number: string; customer: string; email: string };
type Track = [string, string, string];
const day = (v: unknown, what = "date") => { const s = String(v ?? ""); if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || Number.isNaN(Date.parse(s)) || new Date(s).toISOString().slice(0, 10) !== s) throw new Bad(422, `Enter a valid ${what}.`); return s; };
const text = (v: unknown, max: number, what: string) => { const s = typeof v === "string" ? v.trim() : ""; if (!s) throw new Bad(422, `${what} is empty.`); if (s.length > max) throw new Bad(422, `${what} is too long.`); return s; };
const role = (t: Tx, ...r: string[]) => { if (!r.includes(t.me.role)) throw new Bad(403, "Your role cannot do this."); };
const STAFF = ["admin", "case_manager"], WORK = [...STAFF, "arbitrator"];

export const say = (t: Tx, id: string, words: string, o: { kind?: "note" | "mail"; track?: Track; who?: string } = {}) => t.q("insert into events (case_id, who, user_id, text, kind, track) values ($1,$2,$3,$4,$5,$6)", [id, o.who ?? t.me.name, o.who ? null : t.me.id, words, o.kind ?? null, o.track ? JSON.stringify(o.track) : null]);
export async function one(t: Tx, id: unknown, o: { locked?: boolean } = {}): Promise<Row> {
  if (!/^\d{1,18}$/.test(String(id))) throw new Bad(404, "Case not found.");
  const [c] = await t.q<Row>(`select id::text, tenant_id, stage, entered::text, manager_id, arbitrator_id, branch, location, locked, case_number, loan_number, customer, email from cases where id = $1${t.me.role === "lender" ? "" : " for update"}`, [id]);
  if (!c) throw new Bad(404, "Case not found."); if (c.locked && !o.locked) throw new Bad(409, "This case is locked, so it cannot be changed."); return c;
}
const person = async (t: Tx, name: unknown, r: "arbitrator" | "case_manager") => { const [u] = await t.sys<{ id: number }>("select id from users where platform_id = $1 and role = $2 and active and name = $3", [t.me.platform.id, r, String(name)]); if (!u) throw new Bad(422, `${r === "arbitrator" ? "Arbitrator" : "Case manager"} not found.`); return u.id; };
const nameOf = async (t: Tx, id: number | null) => (id ? (await t.sys<{ name: string }>("select name from users where id = $1", [id]))[0].name : "None");

async function bill(t: Tx, c: Row, stage: string, date: string) {
  const r = await t.sys<{ id: string }>("insert into charges (case_id, stage, amount, date) select $1, s.code, coalesce(r.rate, s.rate), $4 from stages s left join rates r on r.tenant_id = $3 and r.stage = s.code where s.platform_id = $5 and s.code = $2 on conflict (case_id, stage) do nothing returning id", [c.id, stage, c.tenant_id, date, t.me.platform.id]);
  return r.length > 0;
}
/* the branch decides the case manager, then the location, then anyone without a fixed area, then the first one */
async function managerFor(t: Tx, c: Row) {
  const all = await t.sys<{ id: number; name: string; branches: string[]; locations: string[] }>("select id, name, branches, locations from users where platform_id = $1 and role = 'case_manager' and active order by id", [t.me.platform.id]);
  const fit = all.find(u => (u.branches.length || u.locations.length) && (!u.branches.length || u.branches.includes(c.branch)) && (!u.locations.length || u.locations.includes(c.location))) ?? all.find(u => !u.branches.length && !u.locations.length) ?? all[0];
  if (!fit) throw new Bad(409, `There is no case manager for the branch ${c.branch || "of this case"}.`); return fit;
}
async function arbitratorFor(t: Tx) {
  const [u] = await t.sys<{ id: number; name: string }>("select u.id, u.name from users u left join cases c on c.arbitrator_id = u.id where u.platform_id = $1 and u.role = 'arbitrator' and u.active group by u.id order by count(c.id), u.id limit 1", [t.me.platform.id]);
  if (!u) throw new Bad(409, "There is no active arbitrator to appoint."); return u;
}
async function enter(t: Tx, c: Row, code: string, names: Map<string, string>) {
  const [kind, i] = code.split("_"), date = today(); let { manager_id, arbitrator_id } = c; const notes: [string, Track][] = [];
  if (code === "notice_1" && !manager_id) { const m = await managerFor(t, c); manager_id = m.id; notes.push(["Case manager assigned by branch", ["Case manager", "None", m.name]]); }
  if (kind === "hearing" && !arbitrator_id) { const a = await arbitratorFor(t); arbitrator_id = a.id; notes.push(["Arbitrator appointed by the Portal", ["Arbitrator", "None", a.name]]); }
  if (kind === "notice") await t.q("insert into notices (case_id, n, sent, by_name, token, code) values ($1,$2,$3,$4,$5,$6) on conflict (case_id, n) do nothing", [c.id, +i, date, t.me.name, randomBytes(16).toString("hex"), sixDigits()]);
  if (kind === "hearing") await t.q("insert into hearings (case_id, n, arbitrator_id) values ($1,$2,$3) on conflict (case_id, n) do nothing", [c.id, +i, arbitrator_id]);
  if (code === "award") await t.q("insert into awards (case_id, type, date) values ($1,'Final award',$2) on conflict (case_id) where type = 'Final award' do nothing", [c.id, date]);
  if (POSTS[code]) await t.q("insert into dispatches (case_id, code) values ($1,$2) on conflict (case_id, code) do nothing", [c.id, code]);
  await say(t, c.id, `Moved to ${names.get(code)}`, { track: ["Milestone", names.get(c.stage)!, names.get(code)!] });
  for (const [w, track] of notes) await say(t, c.id, w, { track, who: "System" });
  // by the owner role: a case manager may be moving a case that is being assigned for the first time
  await t.sys("update cases set stage = $2, entered = $3, manager_id = $4, arbitrator_id = $5 where id = $1", [c.id, code, date, manager_id, arbitrator_id]);
}
type Stage = { code: string; name: string; bill: string };
async function advance(t: Tx, c: Row, stages: Stage[]) {
  const i = stages.findIndex(s => s.code === c.stage), at = stages[i], next = stages[i + 1];
  if (!next) throw new Bad(409, "This case is at the last stage.");
  if (at.bill === "exit") await bill(t, c, at.code, today());
  if (at.code.startsWith("hearing")) {
    // a hearing whose day has passed took place; one that has not is cancelled and its slot is free again
    const n = +at.code.split("_")[1]; await t.q("update hearings set held = true where case_id = $1 and n = $2 and date <= $3", [c.id, n, today()]);
    const gone = await t.q<{ date: string | null }>("delete from hearings where case_id = $1 and n = $2 and not held returning date::text", [c.id, n]);
    if (gone[0]?.date) await say(t, c.id, `Hearing ${n} of ${gone[0].date} cancelled because the case moved on`);
  }
  await enter(t, c, next.code, new Map(stages.map(s => [s.code, s.name]))); return next;
}

export type Out = { ids: string[]; tell?: string; invite?: number };
type Args = Record<string, unknown>;
const ids = (v: unknown) => { const a = Array.isArray(v) ? [...new Set(v.map(String))] : []; if (!a.length || a.length > 5000 || a.some(x => !/^\d{1,18}$/.test(x))) throw new Bad(422, "Nothing was chosen."); return a; };

export const ACTS: Record<string, (t: Tx, a: Args) => Promise<Out>> = {
  async move(t, a) {
    role(t, ...STAFF); const list = ids(a.ids), stages = await t.q<Stage>("select code, name, bill from stages order by seq"), done: string[] = [], bad: string[] = [], mail = a.mail === true; let unsent = 0;
    for (const id of list) try { await t.point(async () => { const c = await one(t, id), s = await advance(t, c, stages); if (mail && s.code.startsWith("notice")) { const ok = await post(t, c, c.email, `${s.name} | Loan ${c.loan_number}`, await noticeBody(t, c, +s.code.split("_")[1]), s.code); if (ok !== "queued") unsent++; } }); done.push(id); } catch (e) { if (!(e instanceof Bad)) throw e; if (list.length === 1) throw e; bad.push(`${id}: ${e.message}`); }
    if (list.length > 1) await t.sys("insert into jobs (platform_id, kind, name, batch, by_name, state, done, total, message) values ($1,'move','Milestone advance','Selected cases',$2,$3,$4,$5,$6)", [t.me.platform.id, t.me.name, done.length ? "Completed" : "Failed", done.length, list.length, [mail ? "Notices by email" : "Stage only, nothing sent", bad.length ? `${bad.length} not moved. ${bad.slice(0, 5).join(" ")}` : ""].filter(Boolean).join(". ")]);
    return { ids: done, tell: (list.length === 1 ? "Case moved to the next stage" : `${done.length} of ${list.length} cases moved forward one stage`) + (unsent ? `. ${unsent} emails were not sent` : "") };
  },
  async post(t, a) {
    role(t, ...STAFF); const items = Array.isArray(a.items) ? (a.items as Args[]).slice(0, 5000) : []; if (!items.length) throw new Bad(422, "Nothing was chosen."); for (const i of items) await dispatch(t, i);
    return { ids: items.map(i => String(i.id)), tell: items.length === 1 ? "Delivery status saved" : `${items.length} documents updated` };
  },
  async book(t, a) {
    role(t, ...STAFF); const c = await one(t, a.id); await book(t, c, Number(a.n), a); return { ids: [c.id], tell: "Hearing booked" };
  },
  async held(t, a) {
    role(t, ...WORK); const c = await one(t, a.id), n = Number(a.n), title = text(a.title, 120, "The order"), note = text(a.note, 10000, "The text");
    const h = await t.q("update hearings set held = true where case_id = $1 and n = $2 and not held and date <= $3 returning id", [c.id, n, today()]); if (!h.length) throw new Bad(409, "Record the hearing on or after its date.");
    await t.q("insert into orders (case_id, hearing, title, date, note, by_name) values ($1,$2,$3,$4,$5,$6)", [c.id, n, title, today(), note, await nameOf(t, c.arbitrator_id)]); await say(t, c.id, `Hearing ${n} held. ${title} passed`); return { ids: [c.id], tell: "Order recorded" };
  },
  /* the words of the award. It counts as signed only when the signed PDF is uploaded, as in Odoo */
  async sign(t, a) {
    role(t, "arbitrator"); const c = await one(t, a.id), r = await t.q("update awards set note = $2, date = $3 where case_id = $1 and type = 'Final award' and not signed returning id", [c.id, text(a.note, 50000, "The award"), today()]);
    if (!r.length) throw new Bad(409, "There is no open award on this case."); await say(t, c.id, "Final award written"); return { ids: [c.id], tell: "Award saved. Download it, sign it and upload the signed copy." };
  },
  async say(t, a) {
    const c = await one(t, a.id, { locked: true }), w = text(a.text, 5000, "The message"), kind = a.kind === "note" ? "note" : "mail"; if (kind === "note") role(t, ...WORK);
    await say(t, c.id, w, { kind }); if (kind === "note") return { ids: [c.id] };
    const to = await t.sys<{ email: string }>("select email from users where id = any($1::int[]) and active and id is distinct from $2", [[c.manager_id, c.arbitrator_id].filter(Boolean), t.me.id]); let ok = to.length > 0;
    for (const p of to) if ((await post(t, c, p.email, `${c.case_number}: message from ${t.me.name}`, w)) !== "queued") ok = false;
    return { ids: [c.id], tell: ok ? "Message sent" : "Message saved on the case. No email was sent." };
  },
  async link(t, a) {
    role(t, ...STAFF); const c = await one(t, a.id), [h] = await t.q<{ n: number; date: string; slot: number; link: string }>("select n, date::text, slot, link from hearings where case_id = $1 and not held and date is not null order by n limit 1", [c.id]);
    if (!h) throw new Bad(409, "Book the hearing first."); if (!h.link) throw new Bad(409, "Add the video link when you book the hearing."); if (!c.email) throw new Bad(409, "This borrower has no email address.");
    const ok = await post(t, c, c.email, `Join your hearing | ${c.case_number}`, `Dear ${c.customer},\n\nHearing ${h.n} of case ${c.case_number} is on ${shown(h.date)} at ${slot(h.slot)}.\nJoin by video: ${h.link}\n\n${t.me.platform.name}`);
    if (ok === "queued") await say(t, c.id, `Hearing ${h.n} link sent to ${c.customer}`, { kind: "mail" }); return { ids: [c.id], tell: ok === "queued" ? "Hearing link sent" : "Not sent: email is not set up yet" };
  },
  async set(t, a) {
    role(t, ...STAFF); const c = await one(t, a.id), f = { deliver: ["deliver", "Deliver date"], lokAdalat: ["lok_adalat", "Lok Adalat date"] }[String(a.field)]; if (!f) throw new Bad(422, "This field cannot be changed.");
    const v = a.value ? day(a.value) : null, [o] = await t.q<{ v: string | null }>(`select ${f[0]}::text as v from cases where id = $1`, [c.id]); await t.q(`update cases set ${f[0]} = $2 where id = $1`, [c.id, v]); await say(t, c.id, `${f[1]} changed`, { track: [f[1], o.v ?? "None", v ?? "None"] }); return { ids: [c.id], tell: `${f[1]} saved` };
  },
  async todo(t, a) { role(t, ...WORK); const c = await one(t, a.id, { locked: true }); if (!["To-do", "Call", "Email", "Meeting"].includes(String(a.type))) throw new Bad(422, "Choose an activity type."); await t.q("insert into todos (case_id, type, text, due, who) values ($1,$2,$3,$4,$5)", [c.id, a.type, text(a.text, 300, "The summary"), day(a.due, "due date"), text(a.who, 160, "The person")]); return { ids: [c.id], tell: "Activity scheduled" }; },
  async done(t, a) { role(t, ...WORK); const c = await one(t, a.id, { locked: true }), [x] = await t.q<{ type: string; text: string }>("delete from todos where id = $1 and case_id = $2 returning type, text", [ids([a.todo])[0], c.id]); if (x && a.how === "done") await say(t, c.id, `${x.type} done: ${x.text}`); return { ids: [c.id] }; },
  async reply(t, a) { role(t, ...STAFF); const c = await one(t, a.id), n = Number(a.n), r = await t.q("update notices set reply = $3 where case_id = $1 and n = $2 returning id", [c.id, n, text(a.text, 5000, "The reply")]); if (!r.length) throw new Bad(404, "Notice not found."); await say(t, c.id, `Reply to Notice ${n} recorded`); return { ids: [c.id], tell: "Reply recorded" }; },
  async assign(t, a) {
    const c = await one(t, a.id), arb = "arbitrator" in a; role(t, ...(arb ? STAFF : ["admin"])); const to = !arb && !a.caseManager ? null : await person(t, arb ? a.arbitrator : a.caseManager, arb ? "arbitrator" : "case_manager"), was = await nameOf(t, arb ? c.arbitrator_id : c.manager_id);
    if (arb) await changeArbitrator(t, c, to!); else await t.q("update cases set manager_id = $2 where id = $1", [c.id, to]);
    await say(t, c.id, "Assignment changed", { track: [arb ? "Arbitrator" : "Case manager", was, await nameOf(t, to)] }); return { ids: [c.id], tell: "Assignment saved" };
  },
  async invoice(t, a) {
    role(t, "admin"); const rows = await t.q<{ id: string; case_id: string; tenant_id: number; amount: string }>("select h.id::text, h.case_id::text, c.tenant_id, h.amount from charges h join cases c on c.id = h.case_id where h.id = any($1::bigint[]) and h.invoice_id is null order by h.id for update of h", [ids(a.charges)]); if (!rows.length) throw new Bad(409, "These charges are already invoiced.");
    const year = today().slice(0, 4), made: string[] = [];
    for (const n of new Set(rows.map(r => r.tenant_id))) {
      const mine = rows.filter(r => r.tenant_id === n), number = `INV/${year}/${String(await count(t.sys, t.me.platform.id, `invoice ${year}`)).padStart(4, "0")}`;
      const [v] = await t.q<{ id: string }>("insert into invoices (platform_id, tenant_id, number, date, amount) select $1,$2,$3,$4, sum(amount) from charges where id = any($5::bigint[]) returning id::text", [t.me.platform.id, n, number, today(), mine.map(r => r.id)]);
      await t.q("update charges set invoice_id = $1 where id = any($2::bigint[])", [v.id, mine.map(r => r.id)]); made.push(number);
    }
    return { ids: [...new Set(rows.map(r => r.case_id))], tell: made.length === 1 ? `${made[0]} created` : `${made.length} invoices created, one per lender` };
  },
  async pay(t, a) { role(t, "admin"); const n = Array.isArray(a.numbers) ? a.numbers.map(String) : [], r = await t.q<{ number: string }>("update invoices set paid = true, paid_on = $2 where number = any($1) and not paid returning number", [n, today()]); if (!r.length) throw new Bad(409, "Nothing to mark as paid."); return { ids: [], tell: r.length === 1 ? `${r[0].number} marked as paid` : `${r.length} invoices marked as paid` }; },
  /* a fresh code for a notice link, also when it was locked by wrong tries */
  async code(t, a) { role(t, ...STAFF); const c = await one(t, a.id), n = Number(a.n), code = sixDigits(), r = await t.q("update notices set code = $3, tries = 0 where case_id = $1 and n = $2 returning id", [c.id, n, code]); if (!r.length) throw new Bad(404, "Notice not found."); await say(t, c.id, `New code made for the link on Notice ${n}`, { kind: "note" }); return { ids: [c.id], tell: `New code for Notice ${n}: ${code}. The old code no longer works.` }; },
  async pack(t, a) {
    role(t, ...STAFF); const b = String(a.batch), [n] = await t.q<{ n: number }>("select count(*)::int as n from cases where batch = $1", [b]), [all] = await t.sys<{ n: number; busy: number }>("select (select count(*)::int from cases where platform_id = $1 and batch = $2) as n, (select count(*)::int from jobs where platform_id = $1 and batch = $2 and kind = 'pack' and state in ('Queued','Running')) as busy", [t.me.platform.id, b]);
    if (!n.n) throw new Bad(404, "Batch not found."); if (n.n < all.n) throw new Bad(403, "Other case managers also have cases in this batch, so only an admin can build its packs."); if (all.busy) throw new Bad(409, `Packs for ${b} are already being built.`);
    await t.sys("insert into jobs (platform_id, kind, name, batch, by_name, total, message) values ($1,'pack','Case Vault build',$2,$3,$4,'Waiting to start')", [t.me.platform.id, b, t.me.name, all.n]); return { ids: [], tell: `Building packs for ${b}` };
  },
  async master(t, a) { role(t, "admin"); const { save } = await import("./masters.ts"); return save(t, String(a.key), a.id ? String(a.id) : null, (a.row ?? null) as Record<string, string> | null); },
};
export async function count(run: Tx["q"], platform: number, key: string) { return (await run<{ n: number }>("insert into counters (platform_id, key, n) values ($1,$2,1) on conflict (platform_id, key) do update set n = counters.n + 1 returning n", [platform, key]))[0].n; }
const shown = (d: string) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
export const slot = (i: number) => `${String(9 + (i >> 1)).padStart(2, "0")}:${i % 2 ? "30" : "00"}`;

export async function dispatch(t: Tx, a: Args) {
  const c = await one(t, a.id), code = String(a.code), [st] = await t.q<{ name: string; delivered: boolean; bills: boolean; locks: boolean }>("select name, delivered, bills, locks from post_statuses where name = $1", [String(a.status)]); if (!st) throw new Bad(422, "Choose a post office status.");
  const [was] = await t.q<{ status: string; sent: string | null; tracking: string }>("select status, sent::text, tracking from dispatches where case_id = $1 and code = $2", [c.id, code]); if (!was) throw new Bad(409, `${c.case_number} has not reached ${POSTS[code] ?? "this document"} yet.`);
  const sent = a.sent ? day(a.sent, "sent date") : was.sent, got = st.delivered ? (a.delivered ? day(a.delivered, "delivery date") : today()) : null, now = today(); if ((sent && sent > now) || (got && got > now)) throw new Bad(422, "The date is in the future."); if (sent && got && got < sent) throw new Bad(422, "A document cannot be delivered before it was sent.");
  const tracking = (typeof a.tracking === "string" && a.tracking.trim().slice(0, 60)) || was.tracking; await t.q("update dispatches set tracking = $3, sent = $4, delivered = $5, status = $6 where case_id = $1 and code = $2", [c.id, code, tracking, sent, got, st.name]);
  const billed = st.bills && (await bill(t, c, code, got ?? now)); if (st.locks) await t.q("update cases set locked = true where id = $1", [c.id]);
  await say(t, c.id, `${POSTS[code]}: ${st.name}${tracking ? `, tracking ${tracking}` : ""}${billed ? ". Unbilled charge added" : ""}`, { track: ["Delivery status", was.status || "None", st.name] });
}
async function changeArbitrator(t: Tx, c: Row, to: number) { if (to === c.arbitrator_id) return; await t.q("update hearings set arbitrator_id = $2 where case_id = $1 and not held", [c.id, to]); await t.q("update cases set arbitrator_id = $2 where id = $1", [c.id, to]); }
export async function book(t: Tx, c: Row, n: number, a: Args) {
  const date = day(a.date), s = Number(a.slot), week = new Date(date).getUTCDay(); if (!Number.isInteger(s) || s < 0 || s > 15) throw new Bad(422, "Choose a time slot."); if (week % 6 === 0) throw new Bad(422, "Hearings are held Monday to Friday.");
  const now = new Date().toLocaleTimeString("en-GB", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit" }); if (date < today() || (date === today() && slot(s) <= now)) throw new Bad(422, "That time has passed. Choose a later slot."); if (Date.parse(date) - Date.now() > 366 * 864e5) throw new Bad(422, "Choose a date within a year.");
  const arb = a.arbitrator ? await person(t, a.arbitrator, "arbitrator") : c.arbitrator_id; if (!arb) throw new Bad(422, "Choose an arbitrator."); const link = typeof a.link === "string" ? a.link.trim() : undefined; if (link && !/^https:\/\/[^\s"'<>]{4,500}$/.test(link)) throw new Bad(422, "The video link must start with https://");
  if ((await t.sys("select 1 from blockouts where user_id = $1 and $2::date between start and finish", [arb, date])).length) throw new Bad(409, "The arbitrator is not available on that day.");
  await changeArbitrator(t, c, arb).catch(taken); const r = await t.q("update hearings set date = $3, slot = $4, arbitrator_id = $5, link = coalesce($6, link) where case_id = $1 and n = $2 and not held returning id", [c.id, n, date, s, arb, link ?? null]).catch(taken);
  if (!r!.length) throw new Bad(409, "This hearing cannot be booked now."); await say(t, c.id, `Hearing ${n} booked for ${shown(date)}, ${slot(s)}`);
}
const taken = (e: { code?: string }): never => { if (e.code === "23505") throw new Bad(409, "That slot was just taken. Please choose another."); throw e; };

/** The borrower's answer from the notice link: an arbitrator, a slot and a note. */
export async function respond(t: Tx, a: Args): Promise<Out> {
  role(t, "borrower"); const c = await one(t, t.me.caseId); if (a.consent !== true) throw new Bad(422, "Please confirm that you may answer for the borrower."); if (c.stage === "award") throw new Bad(409, "The hearings of this case are over.");
  const [h] = await t.q<{ n: number; held: boolean }>("select n, held from hearings where case_id = $1 order by held, n limit 1", [c.id]), began = h && (h.held || h.n > 1), arb = await person(t, a.arbitrator, "arbitrator");
  if (began && arb !== c.arbitrator_id) throw new Bad(409, "The hearings have started, so the arbitrator cannot be changed.");
  const date = day(a.date), s = Number(a.slot);
  if (h && !h.held) await book(t, c, h.n, { arbitrator: a.arbitrator, date, slot: s });
  else { if (!Number.isInteger(s) || s < 0 || s > 15) throw new Bad(422, "Choose a time slot."); await changeArbitrator(t, c, arb); await say(t, c.id, `Borrower chose ${a.arbitrator} and asked for ${shown(date)}, ${slot(s)}`); }
  await t.q("update notices set preference = $2 where case_id = $1 and n = (select max(n) from notices where case_id = $1)", [c.id, `Asked for ${a.arbitrator}, ${shown(date)} ${slot(s)}.`]);
  if (typeof a.note === "string" && a.note.trim()) await say(t, c.id, `Borrower note: ${a.note.trim().slice(0, 2000)}`, { kind: "mail" });
  return { ids: [c.id], tell: "Your answer is on the case file" };
}
export async function signedAward(t: Tx, id: string, pdf: Uint8Array): Promise<Out> {
  role(t, ...WORK); if (Buffer.from(pdf.subarray(0, 5)).toString() !== "%PDF-") throw new Bad(422, "Choose the signed award as a PDF file."); const c = await one(t, id);
  const r = await t.q("update awards set signed = true, date = $2 where case_id = $1 and type = 'Final award' and not signed returning id", [c.id, today()]); if (!r.length) throw new Bad(409, "There is no open award on this case.");
  await attach(t.sys, t.me.platform.id, { case: c.id }, "award", `Award ${c.loan_number}.pdf`, pdf); await say(t, c.id, "Signed final award uploaded"); return { ids: [c.id], tell: "Signed award saved" };
}
export async function noticeBody(t: Tx, c: Row, n: number) { const [x] = await t.sys<{ token: string; code: string }>("select token, code from notices where case_id = $1 and n = $2", [c.id, n]); return `Dear ${c.customer},\n\nNotice ${n} in case ${c.case_number}, loan ${c.loan_number}, is attached.\n\nTo reply, or to choose an arbitrator and a hearing slot, open:\n${t.me.platform.url}/bn/respond/${x.token}\nYour 6-digit code: ${x.code}\n\n${t.me.platform.name}`; }
