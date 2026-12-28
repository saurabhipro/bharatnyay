import { resetLink } from "./auth.ts";
import { Bad, type Tx } from "./db.ts";
import { ROLE_NAMES } from "./shape.ts";
import type { Out } from "./rules.ts";

type Rec = Record<string, string>;
/** Simple lists, with their columns. The first one is the name and must be unique. */
export const LISTS: Record<string, string[]> = {
  regions: ["Region", "Code", "Case manager", "Active"], states: ["State", "Region", "Country"], locations: ["Location", "State", "Region"], branches: ["Branch", "Location", "State", "Case manager"], classes: ["Product", "Class", "Usual interim order"],
  writeoffs: ["Write-off", "Code", "Active"], firms: ["Law firm", "City", "Email", "Active"], templates: ["Template", "Type", "Subject", "Channels", "Language"],
};
const yes = (v: string | undefined) => v === "Yes", mail = (s: string) => { if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s)) throw new Bad(422, "Enter a valid email address."); return s.toLowerCase(); }, parts = (s: string) => s.split(",").map(x => x.trim()).filter(Boolean);
const amount = (s: string) => { const n = Number(s.replace(/[₹,\s]/g, "")); if (!Number.isFinite(n) || n < 0 || n > 1e7) throw new Bad(422, "Enter a valid rate."); return n; };

export async function save(t: Tx, key: string, id: string | null, raw: Rec | null): Promise<Out> {
  const p = t.me.platform.id, row: Rec = Object.fromEntries(Object.entries(raw ?? {}).map(([k, v]) => [k, String(v ?? "").trim().slice(0, 1000)])), n = Number(id), dup = (e: { code?: string }): never => { if (e.code === "23505") throw new Bad(409, "This name or email is already used."); throw e; };
  const done = (tell = raw ? "Saved" : "Removed") => ({ ids: [], tell }); if (id && !["stages", "products"].includes(key) && !Number.isInteger(n)) throw new Bad(404, "Not found.");
  if (key === "stages" || key === "products") {
    if (!id || !raw) throw new Bad(409, "The stages of a case are fixed. You can change the days and the rate."); const price = row[key === "stages" ? "Rate" : "Sales price"], d = Number(row["Days allowed"]); if (key === "stages" && (!Number.isInteger(d) || d < 0 || d > 365)) throw new Bad(422, "Enter the days as a whole number.");
    const r = await t.sys("update stages set rate = case when bill = 'never' then 0 else $3 end, days = coalesce($4, days) where platform_id = $1 and code = $2 returning code", [p, id, /\d/.test(price ?? "") ? amount(price) : 0, key === "stages" ? d : null]); if (!r.length) throw new Bad(404, "Not found."); return done("Saved. Charges already added keep their old rate.");
  }
  if (key === "postal") {
    const used = id ? await t.sys<{ name: string; used: boolean }>("select name, exists(select 1 from dispatches d join cases c on c.id = d.case_id where c.platform_id = $1 and d.status = s.name) as used from post_statuses s where platform_id = $1 and id = $2", [p, n]) : []; if (id && !used.length) throw new Bad(404, "Not found.");
    if (!raw) { if (used[0].used) throw new Bad(409, "Cases use this status, so it cannot be deleted."); await t.sys("delete from post_statuses where platform_id = $1 and id = $2", [p, n]); return done(); }
    if (!row.Status) throw new Bad(422, "Enter a name."); const f = [yes(row["Counts as delivered"]) || yes(row["Adds a charge"]), yes(row["Adds a charge"]), yes(row["Locks the case"])];
    if (id) { await t.sys("update post_statuses set name = $3, delivered = $4, bills = $5, locks = $6 where platform_id = $1 and id = $2", [p, n, row.Status, ...f]).catch(dup); if (row.Status !== used[0].name) await t.sys("update dispatches d set status = $3 from cases c where c.id = d.case_id and c.platform_id = $1 and d.status = $2", [p, used[0].name, row.Status]); }
    else await t.sys("insert into post_statuses (platform_id, name, seq, delivered, bills, locks) values ($1,$2,(select coalesce(max(seq),0)+10 from post_statuses where platform_id = $1),$3,$4,$5)", [p, row.Status, ...f]).catch(dup); return done();
  }
  if (key === "lenders") {
    if (!raw) { const r = await t.sys("delete from tenants n where platform_id = $1 and id = $2 and not exists (select 1 from cases where tenant_id = n.id) returning id", [p, n]); if (!r.length) throw new Bad(409, "This lender has cases. Set Active to No instead."); return done(); }
    if (!row.Lender) throw new Bad(422, "Enter a name."); const v = [row.Lender, row.Email ? mail(row.Email) : "", row.City ?? "", row["Invoice cycle"] || "Monthly", yes(row.Active)];
    const r = await (id ? t.sys("update tenants set name = $3, email = $4, city = $5, cycle = $6, active = $7 where platform_id = $1 and id = $2 returning id", [p, n, ...v]) : t.sys("insert into tenants (platform_id, name, email, city, cycle, active) values ($1,$2,$3,$4,$5,$6) returning id", [p, ...v])).catch(dup); if (!r!.length) throw new Bad(404, "Not found."); return done();
  }
  if (key === "users") {
    if (!raw) row.Active = "No";
    const [old] = id ? await t.sys<{ name: string; role: string; email: string; active: boolean }>("select name, role, email, active from users where platform_id = $1 and id = $2", [p, n]) : []; if (id && !old) throw new Bad(404, "Not found.");
    const role = raw ? ROLE_NAMES[row.Role] : old.role; if (!role) throw new Bad(422, `Role must be one of: ${Object.keys(ROLE_NAMES).join(", ")}.`); const name = raw ? row.Name : old.name, email = raw ? mail(row.Login) : old.email, active = yes(row.Active); if (!name) throw new Bad(422, "Enter a name."); if (n === t.me.id && (!active || role !== "admin")) throw new Bad(409, "You cannot remove your own admin access.");
    let uid = n, branches: string[] = [], locations: string[] = [], firms: number[] = [];
    if (raw && role === "case_manager") for (const s of parts(row.Scope ?? "")) { const [k] = await t.sys<{ b: boolean; l: boolean }>("select exists(select 1 from masters where platform_id = $1 and kind = 'branches' and data->>'Branch' = $2) or exists(select 1 from cases where platform_id = $1 and branch = $2) as b, exists(select 1 from masters where platform_id = $1 and kind = 'locations' and data->>'Location' = $2) or exists(select 1 from cases where platform_id = $1 and location = $2) as l", [p, s]); if (k.b) branches.push(s); else if (k.l) locations.push(s); else throw new Bad(422, `“${s}” is not a branch or a location.`); }
    if (raw && role === "lender") { const s = parts(row.Scope ?? ""), f = await t.sys<{ id: number; name: string }>("select id, name from tenants where platform_id = $1 and name = any($2)", [p, s]); firms = f.map(x => x.id); if (!s.length || f.length < s.length) throw new Bad(422, "Write the lender’s name in Scope, exactly as in Lenders."); }
    if (!id) uid = (await t.sys<{ id: number }>("insert into users (platform_id, role, name, email, branches, locations, active) values ($1,$2,$3,$4,$5,$6,$7) returning id", [p, role, name, email, branches, locations, active]).catch(dup))![0].id;
    else if (raw) await t.sys("update users set role = $3, name = $4, email = $5, branches = $6, locations = $7, active = $8 where platform_id = $1 and id = $2", [p, n, role, name, email, branches, locations, active]).catch(dup); else await t.sys("update users set active = false where platform_id = $1 and id = $2", [p, n]);
    if (raw) { await t.sys("delete from memberships where user_id = $1", [uid]); for (const f of firms) await t.sys("insert into memberships values ($1,$2)", [uid, f]); }
    if (id && (!active || old.role !== role || old.email !== email)) await t.sys("delete from sessions where user_id = $1", [uid]);
    if (!active) await t.sys("delete from resets where user_id = $1", [uid]);
    return { ...done(!raw ? "Access removed. The person stays in the case history." : id ? "Saved" : "Person added"), invite: !id && active ? uid : undefined };
  }
  const cols = Object.hasOwn(LISTS, key) ? LISTS[key] : undefined; if (!cols) throw new Bad(404, "Not found.");
  if (!raw) { await t.sys("delete from masters where platform_id = $1 and kind = $2 and id = $3", [p, key, n]); return done(); }
  const data = Object.fromEntries(cols.map(c => [c, row[c] ?? ""])); if (!data[cols[0]]) throw new Bad(422, `Enter: ${cols[0]}.`); if ((await t.sys("select 1 from masters where platform_id = $1 and kind = $2 and lower(data->>$3) = lower($4) and id is distinct from $5", [p, key, cols[0], data[cols[0]], id ? n : null])).length) throw new Bad(409, "This name is already in the list.");
  if (!id) { await t.sys("insert into masters (platform_id, kind, data) values ($1,$2,$3)", [p, key, data]); return done(); }
  const [old] = await t.sys<{ data: Rec }>("select data from masters where platform_id = $1 and kind = $2 and id = $3 for update", [p, key, n]); if (!old) throw new Bad(404, "Not found."); await t.sys("update masters set data = $2 where id = $1", [n, data]);
  // a case manager's area is stored by name
  const col = { branches: "branches", locations: "locations" }[key]; if (col && old.data[cols[0]] !== data[cols[0]]) await t.sys(`update users set ${col} = array_replace(${col}, $2, $3) where platform_id = $1`, [p, old.data[cols[0]], data[cols[0]]]); return done();
}
/** For an admin: a link with which a person chooses a password. */
export async function invite(t: Tx, id: unknown) { if (t.me.role !== "admin") throw new Bad(403, "Your role cannot do this."); const [u] = await t.sys<{ id: number; name: string }>("select id, name from users where platform_id = $1 and id = $2 and active", [t.me.platform.id, Number(id) || 0]); if (!u) throw new Bad(404, "This person is not active."); return { id: u.id, name: u.name, make: () => resetLink(t.me.platform, u.id, 72) }; }
