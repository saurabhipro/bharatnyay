import type { Me, Tx } from "./db.ts";

/** One case in the shape the front ends use. What a role must not see is left out here, not hidden on screen. */
export const CASE = (r: Me["role"], log: boolean) => {
  const staff = r === "admin" || r === "case_manager", list = (cols: string, from: string, order: string) => `coalesce((select jsonb_agg(jsonb_build_object(${cols}) order by ${order}) from ${from}), '[]')`;
  const kinds = r === "borrower" ? "(e.kind = 'mail' or e.track->>0 = 'Milestone' or e.text like 'Imported%' or e.text ~ '^Hearing [0-9]+ (booked|held)')" : r === "lender" ? "e.kind is distinct from 'note'" : "true";
  return `jsonb_build_object('id', c.id::text, 'caseNumber', c.case_number, 'batch', c.batch, 'loanNumber', c.loan_number, 'customer', c.customer, 'lender', t.name, 'region', c.region, 'state', c.state, 'location', c.location, 'branch', c.branch, 'product', c.product, 'productClass', c.product_class,
  'financed', c.financed, 'pos', c.pos, 'claim', c.claim, 'milestone', c.stage, 'entered', c.entered, 'caseManager', coalesce(m.name,''), 'arbitrator', coalesce(a.name,''), 'lawFirm', c.law_firm, 'writeoff', ${r === "borrower" ? "''" : "c.writeoff"}, 'deliver', coalesce(c.deliver::text,''), 'lokAdalat', coalesce(c.lok_adalat::text,''), 'email', c.email, 'phone', c.phone, 'address', c.address, 'disbursed', coalesce(c.disbursed::text,''), 'locked', c.locked,
  'notices', ${list("'n', x.n, 'sent', x.sent, 'by', x.by_name, 'mail', coalesce((select o.state from outbox o where o.case_id = c.id and o.attach = 'notice_' || x.n order by o.id desc limit 1),''), 'reply', concat_ws(' ', nullif(x.reply,''), nullif(x.preference,''))", "notices x where x.case_id = c.id", "x.n")},
  'hearings', ${list("'n', x.n, 'date', coalesce(x.date::text,''), 'slot', coalesce(x.slot,-1), 'held', x.held, 'link', x.link", "hearings x where x.case_id = c.id", "x.n")},
  'orders', ${list("'id', x.id::text, 'title', x.title, 'date', x.date, 'note', x.note", "orders x where x.case_id = c.id", "x.id")},
  'awards', ${list(`'type', x.type, 'date', x.date, 'note', ${r === "arbitrator" || staff ? "x.note" : "case when x.signed then x.note else '' end"}, 'signed', x.signed`, `awards x where x.case_id = c.id${r === "borrower" ? " and x.signed" : ""}`, "x.id")},
  'posts', ${list("'code', x.code, 'tracking', x.tracking, 'sent', coalesce(x.sent::text,''), 'delivered', coalesce(x.delivered::text,''), 'status', x.status", "dispatches x where x.case_id = c.id", "x.id")},
  'charges', ${r === "borrower" || r === "arbitrator" ? "'[]'::jsonb" : list("'id', x.id::text, 'stage', x.stage, 'amount', x.amount, 'date', x.date, 'invoice', coalesce(i.number,'')", `charges x left join invoices i on i.id = x.invoice_id where x.case_id = c.id${r === "lender" ? " and x.invoice_id is not null" : ""}`, "x.id")},
  'todos', ${r === "lender" || r === "borrower" ? "'[]'::jsonb" : list("'id', x.id::text, 'type', x.type, 'text', x.text, 'due', x.due, 'who', x.who", "todos x where x.case_id = c.id", "x.due, x.id")},
  'activity', ${log ? `coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('who', e.who, 'when', (e.at at time zone 'Asia/Kolkata')::date, 'text', e.text, 'kind', e.kind, 'track', e.track)) order by e.at desc, e.id desc) from events e where e.case_id = c.id and ${kinds}), '[]')` : "'[]'::jsonb"}, 'full', ${log})`;
};
const FROM = "from cases c join tenants t on t.id = c.tenant_id left join users m on m.id = c.manager_id left join users a on a.id = c.arbitrator_id";
export const cases = async (t: Tx, ids?: string[], log = false) => (await t.q<{ c: unknown }>(`select ${CASE(t.me.role, log)} as c ${FROM} ${ids ? "where c.id = any($1::bigint[])" : ""} order by c.id`, ids ? [ids] : [])).map(r => r.c);

const TITLE = { admin: "Admin", case_manager: "Case manager", arbitrator: "Arbitrator", lender: "Lender", borrower: "Borrower" };
export const ROLE_NAMES: Record<string, string> = { Admin: "admin", "Case manager": "case_manager", Arbitrator: "arbitrator", Lender: "lender" };
export const money = (n: number) => "₹" + Math.round(n).toLocaleString("en-IN");
const mail = () => !!process.env.SMTP_HOST;

/** Lists that change often and are small. */
export async function desk(t: Tx) {
  const r = t.me.role, staff = r === "admin" || r === "case_manager";
  const invoices = r === "arbitrator" || r === "borrower" ? [] : await t.q(`select i.number as id, n.name as lender, i.date::text, count(c.id)::int as charges, count(distinct c.case_id)::int as cases, i.amount::float, i.paid from invoices i join tenants n on n.id = i.tenant_id left join charges c on c.invoice_id = i.id group by i.id, n.name ${r === "case_manager" ? "having count(c.id) > 0" : ""} order by i.id`);
  const jobs = r === "admin" ? await t.q("select id::text, name, batch, by_name as by, state, done, total, (started at time zone 'Asia/Kolkata')::date::text as started, message from jobs order by id desc limit 100") : r === "case_manager" ? await t.q("select j.id::text, j.name, j.batch, j.by_name as by, j.state, j.done, j.total, (j.started at time zone 'Asia/Kolkata')::date::text as started, j.message from jobs j where j.kind = 'pack' and j.batch in (select batch from cases) order by j.id desc limit 30") : [];
  const packs = r === "borrower" ? [] : await t.q(`select c.batch, count(*)::int as cases, ${staff ? "coalesce(max(p.state),'Not built')" : "'Not built'"} as state, ${staff ? "coalesce(max(p.built)::text,'')" : "''"} as built from cases c left join packs p on p.batch = c.batch group by c.batch order by length(c.batch), c.batch`);
  // only that a slot is taken, never by whom
  const busy = await t.sys("select a.name as arbitrator, h.date::text, h.slot from hearings h join users a on a.id = h.arbitrator_id where a.platform_id = $1 and h.date >= current_date - 7 and not h.held union all select a.name, d::date::text, s from blockouts b join users a on a.id = b.user_id, generate_series(greatest(b.start, current_date - 7), b.finish, '1 day') d, generate_series(0, 15) s where b.platform_id = $1", [t.me.platform.id]);
  return { invoices, jobs, packs, busy };
}
export async function masters(t: Tx) {
  const r = t.me.role, admin = r === "admin", staff = admin || r === "case_manager", yn = (b: boolean) => (b ? "Yes" : "No");
  const people = await t.q<{ id: number; name: string; role: string; email: string; branches: string[]; locations: string[]; active: boolean }>("select id, name, role, email, branches, locations, active from users order by role, name");
  const tenants = await t.q<{ id: number; name: string; email: string; city: string; cycle: string; active: boolean }>(r === "lender" ? "select n.* from tenants n where n.id in (select tenant_id from memberships) order by n.name" : r === "borrower" || r === "arbitrator" ? "select n.* from tenants n where n.id in (select tenant_id from cases) order by n.name" : "select * from tenants order by name");
  const stages = await t.q<{ code: string; name: string; days: number; fee: number; bill: string }>("select code, name, days, rate::float as fee, bill from stages order by seq"), posts = await t.q<{ id: number; name: string; delivered: boolean; bills: boolean; locks: boolean }>("select id, name, delivered, bills, locks from post_statuses order by seq, id");
  const active = (role: string) => people.filter(p => p.role === role && p.active).map(p => p.name), rows: Record<string, Record<string, string>[]> = {};
  if (admin) {
    for (const m of await t.q<{ id: number; kind: string; data: Record<string, string> }>("select id, kind, data from masters order by kind, data->>'_o', id")) (rows[m.kind] ??= []).push({ ...m.data, id: String(m.id) });
    const own = await t.q<{ user_id: number; names: string }>("select m.user_id, string_agg(n.name, ', ' order by n.name) as names from memberships m join tenants n on n.id = m.tenant_id group by 1"), scope = new Map(own.map(o => [o.user_id, o.names]));
    rows.lenders = tenants.map(n => ({ id: String(n.id), Lender: n.name, Email: n.email, City: n.city, "Invoice cycle": n.cycle, Active: yn(n.active) }));
    rows.users = people.map(p => ({ id: String(p.id), Name: p.name, Role: TITLE[p.role as "admin"], Scope: p.role === "admin" ? "Everything" : p.role === "arbitrator" ? "Assigned cases" : p.role === "lender" ? scope.get(p.id) ?? "" : [...p.branches, ...p.locations].join(", "), Login: p.email, Active: yn(p.active) }));
    rows.stages = stages.map((s, i) => ({ id: s.code, Stage: s.name, Sequence: String(i + 1), "Days allowed": String(s.days), "Charged when": { never: "Never", delivery: "Document is delivered", exit: "Case leaves the stage" }[s.bill]!, Rate: s.bill === "never" ? "—" : money(s.fee) }));
    rows.postal = posts.map(s => ({ id: String(s.id), Status: s.name, "Counts as delivered": yn(s.delivered), "Adds a charge": yn(s.bills), "Locks the case": yn(s.locks) }));
    rows.products = stages.filter(s => s.bill !== "never").map(s => ({ id: s.code, Product: `Arbitration: ${s.name}`, "Internal reference": `BN-${s.code.toUpperCase().replace("_", "")}`, "Sales price": money(s.fee), Type: "Service", "Can be sold": "Yes" }));
  }
  return { masters: rows, lists: { stages: r === "lender" || staff ? stages : stages.map(s => ({ ...s, fee: 0 })), statuses: posts.map(({ id: _, ...p }) => p), arbitrators: active("arbitrator"), managers: staff ? active("case_manager") : [], lenders: tenants.filter(n => n.active || !admin).map(n => n.name), can: { mail: mail(), sms: false } } };
}
export const person = async (t: Tx) => ({ role: t.me.role, name: t.me.name, email: t.me.email, title: TITLE[t.me.role], about: "", lenders: t.me.role === "lender" ? (await t.q<{ name: string }>("select n.name from memberships m join tenants n on n.id = m.tenant_id order by 1")).map(r => r.name) : undefined });
export const state = async (t: Tx) => ({ me: await person(t), cases: await cases(t), ...(await desk(t)), ...(await masters(t)) });
