import { at, LIVE, SITE_ID, SULHE } from "@/lib/site";
import { placeOnFlow } from "@/lib/live-flow";
import { MILESTONES, milestoneName, type AwardDoc, type CaseFile, type Charge, type HearingLine, type InterimOrder, type MilestoneCode, type NoticeLine, type PodState } from "@/data/registry";
import type { MasterKey, MasterRow, User } from "@/data/masters";
import type { Tenant, TenantSettings } from "@/data/tenants";

/*
 * The workspace on real data. Sulhe's /api/v1 (forwarded by the website's server with the platform key) already returns
 * only what the signed-in person may see, so nothing here filters; it only turns Sulhe's rows into the workspace's shapes.
 * Real data is never written to the browser's storage.
 */
export { LIVE };

type Row = Record<string, unknown>;
type RealCase = {
  id: string; caseNumber: string; batch: string; loanNumber: string; customer: string; lender: string; region: string; state: string; location: string; branch: string; product: string;
  financed: number; pos: number; claim: number; milestone: string; entered: string; caseManager: string; arbitrator: string; lawFirm: string; deliver: string; email: string; phone: string; address: string; locked: boolean;
  notices: { n: number; sent: string | null; by: string | null; mail: string; reply: string }[];
  hearings: { n: number; date: string; slot: number; held: boolean; link: string | null }[];
  orders: { id: string; title: string; date: string; note: string }[];
  awards: { type: string; date: string | null; note: string; signed: boolean }[];
  posts: { code: string; tracking: string; sent: string; delivered: string; status: string }[];
  charges: { id: string; stage: string; amount: number; date: string; invoice: string }[];
  activity: { who?: string; when: string; text: string }[];
};
export type LiveState = {
  me: { role: string; name: string; email: string };
  cases: RealCase[];
  invoices: { id: string; paid: boolean }[];
  masters: Record<string, Record<string, string>[]>;
  lists: { arbitrators: string[]; managers: string[]; lenders: string[]; stages: { code: string; name: string }[] };
};

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** 2026-12-04 → "4 Dec 2026" */
export function shown(iso: string | null | undefined) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso ?? "");
  return m ? `${Number(m[3])} ${MONTHS[Number(m[2]) - 1]} ${m[1]}` : "";
}
/** Sulhe books hearings in half-hour slots from 09:00. */
export const slotTime = (i: number) => `${String(9 + (i >> 1)).padStart(2, "0")}:${i % 2 ? "30" : "00"}`;
export function slotOf(date: Date) { return (date.getHours() - 9) * 2 + (date.getMinutes() >= 30 ? 1 : 0); }
export function isoDay(date: Date) { return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`; }

const num = (v: unknown) => (typeof v === "number" ? v : Number(v) || 0);
const stage = (code: string): MilestoneCode => ((MILESTONES as readonly string[]).includes(code) ? (code as MilestoneCode) : "commencement");
function pod(post: RealCase["posts"][number] | undefined, issued: boolean): PodState {
  if (!post) return issued ? "pending" : "na";
  if (post.delivered) return "done";
  if (/return|refus|undeliver/i.test(post.status)) return "returned";
  return "pending";
}
const postFor = (c: RealCase, code: string) => c.posts.filter((p) => p.code === code || p.code.startsWith(`${code}`)).at(-1);

/** Sulhe's id of each interim order, by case, so its real PDF can be opened. */
export const ORDER_IDS = new Map<string, string[]>();

/** The address of a real document, or null when Sulhe does not make that kind. */
export function paperUrl(caseId: string, kind: string, code?: string): string | null {
  // Sulhe has no approved documents yet; its demo makes marked samples in the browser instead (see openDoc)
  // the documents are Indian loan notices. Sulhe gets its own once a UAE lawyer has approved the wording
  if (SULHE) return null;
  const id = encodeURIComponent(caseId);
  if (kind === "notice" && /^notice_\d$/.test(code ?? "")) return at(`/api/v1/pdf/${id}/${code}`);
  if (kind === "award") return at(`/api/v1/pdf/${id}/award`);
  if (kind === "interim") {
    const orders = ORDER_IDS.get(caseId) ?? [];
    const n = /_(\d)$/.exec(code ?? "")?.[1];
    const order = n ? orders[Number(n) - 1] : orders.at(-1);
    return order ? at(`/api/v1/pdf/${id}/order_${order}`) : null;
  }
  return null;
}

export function toCaseFile(c: RealCase, tenantId: string, paid: Set<string>): CaseFile {
  ORDER_IDS.set(c.id, c.orders.map((x) => x.id));
  const notices: NoticeLine[] = c.notices.map((x) => {
    const code = `notice_${x.n}` as NoticeLine["code"];
    return { code, mode: x.mail ? "Email" : x.sent ? "Post" : "", sent: shown(x.sent), sentBy: x.by ?? "", subject: x.sent ? `Notice ${x.n}` : "", pod: pod(postFor(c, code), Boolean(x.sent)) };
  });
  const hearings: HearingLine[] = c.hearings.map((x) => {
    const code = `hearing_${x.n}` as HearingLine["code"];
    return { code, when: x.date ? `${shown(x.date)}, ${slotTime(Math.max(0, x.slot))}` : "", mode: x.link ? "Video" : x.date ? "Video" : "", outcome: x.held ? "Heard" : x.date ? "Listed" : "", pod: pod(postFor(c, code), false), booked: Boolean(x.date) && !x.held };
  });
  const interim: InterimOrder[] = c.orders.map((x) => ({ title: x.title, date: shown(x.date), pod: "na", body: x.note }));
  const awards: AwardDoc[] = c.awards.map((x) => ({ title: x.type, date: shown(x.date), pod: x.signed ? "done" : "pending", body: x.note }));
  const charges: Charge[] = c.charges.map((x) => ({ milestone: stage(x.stage), label: milestoneName.en[stage(x.stage)], amount: num(x.amount), status: !x.invoice ? "unbilled" : paid.has(x.invoice) ? "paid" : "invoiced" }));
  return {
    ...placeOnFlow({ milestone: stage(c.milestone), locked: c.locked, awards }),
    id: c.id, caseNumber: c.caseNumber, batch: c.batch, loanNumber: c.loanNumber, customer: c.customer, location: c.location, emirate: c.state, region: c.region, branch: c.branch, product: c.product,
    financed: num(c.financed), pos: num(c.pos), claim: num(c.claim), milestone: stage(c.milestone), tenantId, caseManager: c.caseManager, arbitrator: c.arbitrator, lawFirm: c.lawFirm, lender: c.lender,
    language: "English", email: c.email, phone: c.phone, address: c.address, tenure: "", agreement: "", seat: SULHE ? c.state : "", governing: "", pathway: "Arbitration", claimant: c.lender, deliveryDate: shown(c.deliver), locked: c.locked,
    notices, hearings, interim, awards, charges, activity: c.activity.map((x) => ({ when: shown(x.when), text: x.who ? `${x.text} · ${x.who}` : x.text })), updated: shown(c.entered),
  };
}

export const tenantIdOf = (lender: string) => `lender:${lender}`;

export function liveTenants(names: string[], base: (name: string) => TenantSettings): Tenant[] {
  return names.map((name) => ({ id: tenantIdOf(name), name, code: name.slice(0, 6).toUpperCase(), active: true, adminEmail: "", platformId: SITE_ID, settings: base(name) }));
}

const ROLE: Record<string, User["role"]> = { Admin: "admin", "Case manager": "case_manager", Arbitrator: "arbitrator", Lender: "lender" };
/** People: the admin gets the full list; others get the names of active staff they may assign or see. */
export function liveUsers(s: LiveState): User[] {
  const rows = s.masters.users;
  const blank = { phone: "", emirates: [], branches: [], lender: "", notes: "" };
  if (rows?.length) return rows.map((r) => ({ ...blank, id: `u${r.id}`, name: r.Name, email: r.Login, role: ROLE[r.Role] ?? "case_manager", active: r.Active === "Yes", lender: r.Role === "Lender" ? r.Scope : "" }));
  const people: User[] = [];
  for (const name of s.lists.managers) people.push({ ...blank, id: `m:${name}`, name, email: "", role: "case_manager", active: true });
  for (const name of s.lists.arbitrators) people.push({ ...blank, id: `a:${name}`, name, email: "", role: "arbitrator", active: true });
  return people;
}

const yes = (v: string | undefined) => v !== "No";
const row = (id: string, name: string, code = "", parent = "", active = true): MasterRow => ({ id, name, code, parent, active });
/** The admin's lists, where Sulhe has the same idea. Lists Sulhe does not keep stay empty. */
export function liveMasters(s: LiveState, empty: Record<MasterKey, MasterRow[]>): Record<MasterKey, MasterRow[]> {
  const m = s.masters, out = Object.fromEntries(Object.keys(empty).map((k) => [k, [] as MasterRow[]])) as Record<MasterKey, MasterRow[]>;
  const put = (key: string, list: MasterRow[]) => { if (key in out) out[key as MasterKey] = list; };
  put("regions", (m.regions ?? []).map((r) => row(r.id, r.Region, r.Code, "", yes(r.Active))));
  put("emirates", (m.states ?? []).map((r) => row(r.id, r.State, "", r.Region)));
  put("locations", (m.locations ?? []).map((r) => row(r.id, r.Location, "", r.State)));
  put("branches", (m.branches ?? []).map((r) => row(r.id, r.Branch, "", r.State)));
  put("lenders", (m.lenders?.length ? m.lenders.map((r) => row(r.id, r.Lender, "", r.City, yes(r.Active))) : s.lists.lenders.map((n) => row(tenantIdOf(n), n))));
  put("products", (m.classes ?? []).map((r) => row(r.id, r.Product, r.Class)));
  return out;
}

export async function fetchLive(): Promise<LiveState | null> {
  try {
    const r = await fetch(at("/api/v1/state"), { credentials: "same-origin", cache: "no-store" });
    return r.ok ? ((await r.json()) as LiveState) : null;
  } catch {
    return null;
  }
}

/** One case with its full history. */
export async function fetchCase(id: string): Promise<RealCase | null> {
  try {
    const r = await fetch(at(`/api/v1/cases/${encodeURIComponent(id)}`), { credentials: "same-origin", cache: "no-store" });
    return r.ok ? (((await r.json()) as { cases?: RealCase[] }).cases?.[0] ?? null) : null;
  } catch {
    return null;
  }
}

export type ActReply = { ok: boolean; error?: string; tell?: string; cases: RealCase[]; invoices?: LiveState["invoices"] };
/** One of Sulhe's actions. The reply carries the changed cases, already in the person's view. */
export async function act(name: string, body: Row): Promise<ActReply> {
  try {
    const r = await fetch(at(`/api/v1/act/${name}`), { method: "POST", credentials: "same-origin", cache: "no-store", headers: { "Content-Type": "application/json", "x-bn": "1" }, body: JSON.stringify(body) });
    const j = ((await r.json().catch(() => ({}))) ?? {}) as Partial<ActReply> & { error?: string };
    return { ok: r.ok, error: j.error ?? (r.ok ? undefined : "Could not save. Please try again."), tell: j.tell, cases: j.cases ?? [], invoices: j.invoices };
  } catch {
    return { ok: false, error: "Could not reach the server. Check your connection and try again.", cases: [] };
  }
}
