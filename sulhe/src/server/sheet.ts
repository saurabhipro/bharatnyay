import { readSheet } from "read-excel-file/node";
import { LISTS } from "./masters.ts";
import { count, dispatch } from "./rules.ts";
import { Bad, today, type Tx } from "./db.ts";

/* The column names that bharatnyay_core accepts, plus the plain ones shown on the upload window. */
const CASE: Record<string, [col: string, kind: "t" | "n" | "d"]> = {
  "loan number": ["loan_number", "t"], "customer name": ["customer", "t"], customer: ["customer", "t"], branch: ["branch", "t"], location: ["location", "t"], region: ["region", "t"], state: ["state", "t"], product_classi: ["product_class", "t"], product_class: ["product_class", "t"], "product class": ["product_class", "t"], "product classification": ["product_class", "t"],
  "write off": ["writeoff", "t"], "write-off": ["writeoff", "t"], current_pos: ["pos", "n"], pos: ["pos", "n"], "current pos": ["pos", "n"], "lok adalat/conciliation date": ["lok_adalat", "d"], "law firm name": ["law_firm", "t"], "law firm": ["law_firm", "t"], "financed amt": ["financed", "n"], financed: ["financed", "n"], "financed amount": ["financed", "n"], "date of disbursment": ["disbursed", "d"], "date of disbursement": ["disbursed", "d"], product: ["product", "t"],
  "complete address along with customer name": ["address", "t"], address: ["address", "t"], "claim amt": ["claim", "n"], claim: ["claim", "n"], "claim amount": ["claim", "n"], "deliver date": ["deliver", "d"], email: ["email", "t"], "customer email": ["email", "t"], phone: ["phone", "t"], "contact no of colletion person.": ["phone", "t"], "contact no of collection person.": ["phone", "t"],
};
const KEPT = ["followup_mode", "follow up mode", "lok adalat/conciliation", "lok adalat/conciliation location", "lok adalat/conciliation location address", "acm name", "legal fpr", "notice handover date", "pod", "deliver status"];
const POD: Record<string, string> = { "loan number": "ref", "loan no": "ref", "loan no.": "ref", "case reference": "ref", "case #": "ref", "case number": "ref", "notice number": "doc", "notice no": "doc", "notice no.": "doc", document: "doc", "document type": "doc", "notice/document": "doc", notice: "doc", pod: "pod", "pod number": "pod", "pod no": "pod", "pod no.": "pod", "tracking no": "pod", "tracking no.": "pod", "tracking number": "pod", tracking: "pod", "deliver status": "status", "delivery status": "status", status: "status", "post office status": "status", "deliver date": "delivered", "delivery date": "delivered", "dispatch date": "sent", "sent date": "sent" };
const DOCS: Record<string, string[]> = { notice_1: ["1", "01", "n1", "notice 1", "notice_1", "notice1", "notice one"], hearing_1: ["2", "interim order 1", "interim_order_1", "io1", "interim 1", "interim order one"], award: ["3", "award", "final award", "final", "award document"] };
const head = (v: unknown) => String(v ?? "").replace(/\s+/g, " ").trim().toLowerCase().replace(/\s*\/\s*/g, "/"), str = (v: unknown) => (v instanceof Date ? v.toISOString().slice(0, 10) : typeof v === "number" ? (Number.isInteger(v) ? v.toFixed(0) : String(v)) : String(v ?? "")).trim();
export function date(v: unknown): string | null {
  if (v instanceof Date) return v.toISOString().slice(0, 10); if (v === null || v === undefined || v === "") return null; const s = str(v); if (/^\d{5}(\.\d+)?$/.test(s)) return new Date(Date.UTC(1899, 11, 30) + Math.floor(+s) * 864e5).toISOString().slice(0, 10);
  const a = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/), b = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/), [y, m, d] = a ? [+a[1], +a[2], +a[3]] : b ? [+b[3], +b[2], +b[1]] : [0, 0, 0], x = new Date(Date.UTC(y, m - 1, d)); if (!y || x.getUTCMonth() !== m - 1 || x.getUTCDate() !== d) throw new Bad(422, `“${s}” is not a date (use day-month-year)`); return x.toISOString().slice(0, 10);
}
const num = (v: unknown) => { const s = str(v).replace(/[₹,\s]/g, ""); if (!s) return 0; const n = Number(s); if (!Number.isFinite(n) || n < 0 || n > 1e12) throw new Bad(422, `“${str(v)}” is not an amount`); return Math.round(n * 100) / 100; };
export function csv(s: string) { const out: string[][] = [[]]; let cell = "", q = false; s = s.replace(/^﻿/, ""); for (let i = 0; i < s.length; i++) { const c = s[i]; if (q) { if (c === '"') { if (s[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; } else if (c === '"') q = true; else if (c === ",") { out.at(-1)!.push(cell); cell = ""; } else if (c === "\n" || c === "\r") { if (c === "\r" && s[i + 1] === "\n") i++; out.at(-1)!.push(cell); cell = ""; out.push([]); } else cell += c; } out.at(-1)!.push(cell); return out; }
async function table(file: Buffer) {
  let rows: unknown[][]; if (file.subarray(0, 2).toString() === "PK") { try { rows = await readSheet(file) as unknown[][]; } catch { throw new Bad(422, "This Excel file could not be read. Save it as .xlsx and try again."); } } else if (file.subarray(0, 4).toString("hex") === "d0cf11e0") throw new Bad(422, "This is an old .xls file. Save it as .xlsx and try again."); else rows = csv(file.toString("utf8"));
  const at = rows.findIndex(r => r.filter(c => str(c)).length > 1); if (at < 0) throw new Bad(422, "The sheet is empty."); const body = rows.slice(at + 1).map((r, i) => ({ line: at + i + 2, r })).filter(x => x.r.some(c => str(c))); if (body.length > 20000) throw new Bad(422, "The sheet has more than 20,000 rows. Split it into smaller files."); return { heads: rows[at].map(h => [head(h), str(h)] as const), body };
}
export type Report = { rows: number; fresh: number; changed: number; skipped: number; problems: string[]; unknown: string[]; batch?: string; ids: string[] };
class Undo extends Error { report: Report; constructor(r: Report) { super("undo"); this.report = r; } }
/** Reads a sheet. With `save` off everything runs for real and is then undone, so the preview is exact. */
export async function importSheet(t: Tx, kind: string, lender: string, file: Buffer, save: boolean): Promise<Report> {
  if (!["admin", "lender"].includes(t.me.role) && !(t.me.role === "case_manager" && kind === "pod")) throw new Bad(403, "Your role cannot do this."); if (t.me.role === "lender" && kind === "pod") throw new Bad(403, "Your role cannot do this.");
  const s = await table(file), work = () => (kind === "pod" ? pods(t, s) : newCases(t, lender, s));
  if (save) return work(); try { return await t.point(async () => { throw new Undo(await work()); }); } catch (e) { if (e instanceof Undo) return { ...e.report, batch: undefined, ids: [] }; throw e; }
}
type Sheet = Awaited<ReturnType<typeof table>>;
const start = (s: Sheet, known: (h: string) => boolean): Report => ({ rows: s.body.length, fresh: 0, changed: 0, skipped: 0, problems: [], unknown: s.heads.filter(([h]) => h && !known(h)).map(h => h[1]), ids: [] });
const trouble = (r: Report, line: number, e: unknown) => { if (!(e instanceof Bad)) throw e; r.skipped++; r.problems.push(`Row ${line}: ${e.message}`); };
async function newCases(t: Tx, lender: string, s: Sheet): Promise<Report> {
  const p = t.me.platform, rep = start(s, h => !!CASE[h] || KEPT.includes(h)), has = (c: string) => s.heads.some(([h]) => CASE[h]?.[0] === c); if (!has("loan_number") || !has("customer")) throw new Bad(422, "The sheet needs at least the columns Loan number and Customer name.");
  const [n] = await t.q<{ id: number; name: string }>(t.me.role === "lender" ? "select n.id, n.name from memberships m join tenants n on n.id = m.tenant_id where n.active and ($1 = '' or n.name = $1)" : "select id, name from tenants where active and name = $1", [lender]); if (!n) throw new Bad(422, "Choose the lender these cases belong to.");
  const seen = new Set<string>(), [b] = await t.sys<{ n: number }>("select coalesce(max(substring(batch from '^[Bb]atch\\s*(\\d{1,6})\\s*$')::int),0)+1 as n from cases where platform_id = $1", [p.id]), batch = `Batch ${b.n}`, year = today().slice(0, 4), fresh: Record<string, unknown>[] = [];
  for (const { line, r } of s.body) try {
    await t.point(async () => {
      const v: Record<string, unknown> = {}, extra: Record<string, string> = {}; s.heads.forEach(([h], i) => { const c = CASE[h]; if (KEPT.includes(h) && str(r[i])) extra[h] = str(r[i]); if (!c || str(r[i]) === "") return; v[c[0]] = c[1] === "n" ? num(r[i]) : c[1] === "d" ? date(r[i]) : str(r[i]).slice(0, 2000); });
      const loan = String(v.loan_number ?? ""); if (!loan) throw new Bad(422, "there is no loan number"); if (seen.has(loan)) throw new Bad(422, `loan ${loan} is in the sheet twice`); seen.add(loan); if (v.phone) v.phone = String(v.phone).replace(/[^\d+]/g, "");
      const cols = Object.keys(v).filter(c => c !== "loan_number"), [had] = await t.sys<{ id: string; locked: boolean; stage: string }>("select id::text, locked, stage from cases where tenant_id = $1 and loan_number = $2 for update", [n.id, loan]);
      if (had) { if (had.locked || had.stage === "award") throw new Bad(409, `loan ${loan} is at Award or locked, so it was not changed`); await t.sys(`update cases set ${cols.map((c, i) => `${c} = $${i + 2}`).concat(`extra = extra || $${cols.length + 2}`).join(", ")} where id = $1`, [had.id, ...cols.map(c => v[c]), extra]); await t.sys("insert into events (case_id, who, user_id, text) values ($1,$2,$3,'Loan data updated from a sheet')", [had.id, t.me.name, t.me.id]); rep.changed++; rep.ids.push(had.id); return; }
      if (!v.customer) throw new Bad(422, "there is no customer name"); const no = `${(await t.sys<{ prefix: string }>("select prefix from platforms where id = $1", [p.id]))[0].prefix}/${year}/${String(await count(t.sys, p.id, `case ${year}`)).padStart(4, "0")}`;
      const [c] = await t.sys<{ id: string }>(`insert into cases (platform_id, tenant_id, case_number, batch, loan_number, entered, extra${cols.map(x => ", " + x).join("")}) values ($1,$2,$3,$4,$5,$6,$7${cols.map((_, i) => `, $${i + 8}`).join("")}) returning id::text`, [p.id, n.id, no, batch, loan, today(), extra, ...cols.map(x => v[x])]);
      await t.sys("insert into events (case_id, who, user_id, text) values ($1,$2,$3,$4)", [c.id, t.me.name, t.me.id, `Imported from loan sheet, ${batch}`]); rep.fresh++; rep.ids.push(c.id); fresh.push(v);
    });
  } catch (e) { trouble(rep, line, e); }
  if (fresh.length) { rep.batch = batch; await t.sys("insert into packs (platform_id, batch) values ($1,$2) on conflict do nothing", [p.id, batch]); }
  const add = async (kind: string, rows: Record<string, unknown>[]) => { const k = LISTS[kind][0]; for (const r of new Map(rows.filter(r => r[k]).map(r => [String(r[k]).toLowerCase(), r])).values()) await t.sys("insert into masters (platform_id, kind, data) select $1,$2,$3 where not exists (select 1 from masters where platform_id = $1 and kind = $2 and lower(data->>$4) = lower($5))", [p.id, kind, Object.fromEntries(LISTS[kind].map(c => [c, r[c] ?? (c === "Active" ? "Yes" : "")])), k, r[k]]); };
  await add("regions", fresh.map(v => ({ Region: v.region }))); await add("states", fresh.map(v => ({ State: v.state, Region: v.region, Country: "India" }))); await add("locations", fresh.map(v => ({ Location: v.location, State: v.state, Region: v.region }))); await add("branches", fresh.map(v => ({ Branch: v.branch, Location: v.location, State: v.state })));
  await add("classes", fresh.map(v => ({ Product: v.product, Class: v.product_class }))); await add("writeoffs", fresh.map(v => ({ "Write-off": v.writeoff }))); await add("firms", fresh.map(v => ({ "Law firm": v.law_firm }))); return rep;
}
async function pods(t: Tx, s: Sheet): Promise<Report> {
  const rep = start(s, h => !!POD[h]), has = (c: string) => s.heads.some(([h]) => POD[h] === c); for (const [c, l] of [["ref", "Loan number"], ["doc", "Document type"], ["status", "Status"]]) if (!has(c)) throw new Bad(422, `The sheet needs the column ${l}.`);
  const names = await t.q<{ name: string; bills: boolean }>("select name, bills from post_statuses order by seq");
  for (const { line, r } of s.body) try {
    await t.point(async () => {
      const v: Record<string, unknown> = {}; s.heads.forEach(([h], i) => { if (POD[h] && str(r[i])) v[POD[h]] = r[i]; }); const ref = str(v.ref), found = await t.q<{ id: string }>("select id::text from cases where loan_number = $1 or case_number = $1", [ref]); if (found.length !== 1) throw new Bad(404, found.length ? `${ref} exists at more than one lender. Use the case number` : `${ref || "the loan number"} was not found`);
      const code = Object.entries(DOCS).find(([, a]) => a.includes(str(v.doc).toLowerCase()))?.[0]; if (!code) throw new Bad(422, `“${str(v.doc)}” is not a document. Use Notice 1, Interim Order 1 or Award`); const w = str(v.status).toLowerCase(), by = (x: string) => names.find(q => q.name.toLowerCase() === x)?.name;
      const status = by(w) ?? (/undeliver|return|refus|not deliver/.test(w) ? by("returned undelivered") : /pod/.test(w) ? by("pod received") : /deliver|complete/.test(w) ? by("delivered") : /transit/.test(w) ? by("in transit") : /dispatch|booked/.test(w) ? by("dispatched") : undefined); if (!status) throw new Bad(422, `the status “${str(v.status)}” is not known`);
      await dispatch(t, { id: found[0].id, code, status, tracking: str(v.pod), sent: date(v.sent) ?? undefined, delivered: date(v.delivered) ?? date(v.sent) ?? undefined }); rep.changed++; rep.ids.push(found[0].id);
    });
  } catch (e) { trouble(rep, line, e); }
  if (rep.changed) await t.sys("insert into jobs (platform_id, kind, name, batch, by_name, state, done, total, message) values ($1,'pod','POD status import','Sheet',$2,'Completed',$3,$4,$5)", [t.me.platform.id, t.me.name, rep.changed, rep.rows, `${rep.changed} rows matched${rep.skipped ? `, ${rep.skipped} skipped` : ""}`]); return rep;
}
