import { randomBytes } from "node:crypto";
import { parseArgs } from "node:util";
import { hash, sixDigits } from "../auth.ts";
import { pool, system, today } from "../db.ts";
import { STAGES } from "../setup.ts";

/*
 * Fills Sulhe's workspace with invented people, clients and cases, dated around today. Running it again starts the demo afresh.
 * It works on the platform "sulh" only, and it stops when it finds a case or a client that it did not make.
 * --remove takes everything away again: do that before the first real case.
 * Contact form messages and accounts outside sulhe.example are never touched.
 */
const { values: v } = parseArgs({ options: { remove: { type: "boolean" } } });
const CODE = "sulh", MAIL = "sulhe.example", PASSWORD = process.env.DEMO_PASSWORD || "Sulhe-Demo-2026";

const CLIENTS = [["Wadi Finance", "Dubai"], ["Sahel Credit", "Abu Dhabi"], ["Marsa Contracting", "Dubai"], ["Rimal Properties", "Sharjah"], ["BharatNyay", "Dubai"]] as const; // BharatNyay is one tenant inside Sulhe; its cases here are invented too, never the real ones
/** The three with a login come first in their role. The others have no password, so nobody can sign in as them. */
const PEOPLE: [role: string, name: string, login: string, branches: string[]][] = [
  ["admin", "Mariam Al Rashid", "admin", []], ["case_manager", "Hessa Al Mazrouei", "manager", ["Dubai Desk"]], ["arbitrator", "Layla Al Hashimi", "arbitrator", []],
  ["case_manager", "Omar Al Suwaidi", "omar", ["Abu Dhabi Desk"]], ["case_manager", "Maryam Al Ketbi", "maryam", ["Sharjah Desk"]], ["arbitrator", "Samir Haddad", "samir", []], ["arbitrator", "Noura Al Shamsi", "noura", []]];
const LOGINS = ["admin", "manager", "arbitrator"];
const FEES: Record<string, [days: number, rate: number]> = { commencement: [3, 0], notice_1: [15, 1600], notice_2: [15, 1850], notice_3: [15, 2100], hearing_1: [14, 2400], hearing_2: [14, 4200], hearing_3: [14, 4800], award: [30, 2500] };
const PLACES: Record<string, [state: string, region: string, branch: string]> = {
  "Dubai Marina": ["Dubai", "Dubai", "Dubai Desk"], "Business Bay": ["Dubai", "Dubai", "Dubai Desk"], "Deira": ["Dubai", "Dubai", "Dubai Desk"], "Jumeirah Lakes": ["Dubai", "Dubai", "Dubai Desk"], "Al Barsha": ["Dubai", "Dubai", "Dubai Desk"],
  "Al Zahiyah": ["Abu Dhabi", "Abu Dhabi", "Abu Dhabi Desk"], "Khalidiya": ["Abu Dhabi", "Abu Dhabi", "Abu Dhabi Desk"], "Al Ain": ["Abu Dhabi", "Abu Dhabi", "Abu Dhabi Desk"],
  "Al Majaz": ["Sharjah", "Northern Emirates", "Sharjah Desk"], "Al Khan": ["Sharjah", "Northern Emirates", "Sharjah Desk"], "Ajman Corniche": ["Ajman", "Northern Emirates", "Sharjah Desk"] };
/* who, where, client, kind of dispute, contract value, open amount, stage 0-7, days in that stage, arbitrator, hearing in how many days ("" = not booked) */
type Seed = [string, string, number, string, number, number, number, number, number?, (number | "")?];
const SEEDS: Seed[] = [
  ["Rania Boutros", "Al Barsha", 0, "Personal finance", 36000, 29100, 0, 1], ["Sara Al Mansoori", "Al Khan", 3, "Tenancy", 96000, 24000, 0, 2], ["Karim Nassar", "Business Bay", 2, "Supply agreement", 310000, 118000, 0, 0], ["Dana Khoury", "Khalidiya", 1, "Auto finance", 118000, 86500, 0, 3],
  ["Khalid Bin Darwish", "Al Zahiyah", 1, "Auto finance", 96000, 71400, 1, 6], ["James Okonkwo", "Ajman Corniche", 0, "Auto finance", 88000, 63200, 1, 9], ["Leila Mansour", "Dubai Marina", 3, "Tenancy", 145000, 36250, 1, 4], ["Vikas Anand", "Deira", 2, "Supply agreement", 275000, 92000, 1, 12],
  ["Amina Al Suwaidi", "Al Majaz", 0, "Business loan", 420000, 388000, 2, 5], ["Hassan Al Blooshi", "Al Zahiyah", 1, "Business loan", 510000, 455000, 2, 8], ["Peter Novak", "Dubai Marina", 3, "Property sale", 1650000, 165000, 2, 3], ["Farah Siddiqui", "Jumeirah Lakes", 0, "Personal finance", 72000, 58300, 2, 11],
  ["Lina Haddad", "Business Bay", 0, "Personal finance", 64000, 51200, 3, 4], ["Faris Al Muhairi", "Khalidiya", 1, "Business loan", 330000, 276000, 3, 7], ["Tomas Rivera", "Deira", 2, "Construction contract", 890000, 214000, 3, 9],
  ["Noor Al Falasi", "Dubai Marina", 0, "Personal finance", 180000, 142500, 4, 6, 0, 0], ["Priya Nair", "Al Majaz", 3, "Tenancy", 84000, 21000, 4, 4, 1, 2], ["Bilal Aziz", "Jumeirah Lakes", 2, "Construction contract", 1240000, 367000, 4, 2, 0, 3], ["Elena Petrova", "Business Bay", 3, "Property sale", 2100000, 210000, 4, 1, 0, ""], ["Saif Al Nuaimi", "Al Ain", 1, "Auto finance", 134000, 97800, 4, 8, 2, 1],
  ["Tariq Al Zaabi", "Al Ain", 1, "Auto finance", 125000, 98000, 5, 5, 2, 0], ["Adel Al Shamsi", "Ajman Corniche", 0, "Auto finance", 77000, 54000, 5, 3, 1, 5], ["Grace Mwangi", "Deira", 0, "Personal finance", 58000, 44900, 5, 6, 0, 1],
  ["Omar Farouk", "Khalidiya", 1, "Personal finance", 54000, 47600, 6, 4, 0, 6], ["Nadia Rahimi", "Al Barsha", 2, "Construction contract", 760000, 188000, 6, 7, 0, 0],
  ["Yusuf Rahman", "Jumeirah Lakes", 3, "Property sale", 910000, 182000, 7, 21, 0], ["Huda Al Kaabi", "Deira", 0, "Business loan", 740000, 690000, 7, 16, 1], ["Maya Chen", "Dubai Marina", 2, "Construction contract", 1200000, 404000, 7, 11, 2], ["Ivan Horvat", "Business Bay", 2, "Supply agreement", 445000, 139000, 7, 3, 0], ["Salma Idris", "Al Khan", 3, "Tenancy", 120000, 30000, 7, 2, 1],
  ["Rohit Bansal", "Al Barsha", 4, "Business loan", 240000, 176000, 0, 1], ["Anita Desai", "Deira", 4, "Personal finance", 68000, 49500, 1, 7], ["Zain Malik", "Al Majaz", 4, "Auto finance", 102000, 77400, 3, 5],
  ["Kavita Menon", "Business Bay", 4, "Business loan", 385000, 291000, 4, 5, 1, 0], ["Imran Sheikh", "Khalidiya", 4, "Personal finance", 91000, 70200, 5, 4, 0, 4], ["Neha Kapoor", "Dubai Marina", 4, "Business loan", 560000, 418000, 7, 12, 2]];
const MASTERS: Record<string, Record<string, string>[]> = {
  regions: [["Dubai", "DXB", "Hessa Al Mazrouei"], ["Abu Dhabi", "AUH", "Omar Al Suwaidi"], ["Northern Emirates", "NEM", "Maryam Al Ketbi"]].map(([Region, Code, m]) => ({ Region, Code, "Case manager": m, Active: "Yes" })),
  states: [["Dubai", "Dubai"], ["Abu Dhabi", "Abu Dhabi"], ["Sharjah", "Northern Emirates"], ["Ajman", "Northern Emirates"]].map(([State, Region]) => ({ State, Region, Country: "United Arab Emirates" })),
  locations: Object.entries(PLACES).map(([Location, [State, Region]]) => ({ Location, State, Region })),
  branches: [["Dubai Desk", "Business Bay", "Dubai", "Hessa Al Mazrouei"], ["Abu Dhabi Desk", "Al Zahiyah", "Abu Dhabi", "Omar Al Suwaidi"], ["Sharjah Desk", "Al Majaz", "Sharjah", "Maryam Al Ketbi"]].map(([Branch, Location, State, m]) => ({ Branch, Location, State, "Case manager": m })),
  classes: [["Personal finance", "Finance"], ["Auto finance", "Finance"], ["Business loan", "Finance"], ["Construction contract", "Construction"], ["Supply agreement", "Commercial"], ["Tenancy", "Real estate"], ["Property sale", "Real estate"]].map(([Product, Class]) => ({ Product, Class, "Usual interim order": "File documents within 7 days" })) };

const now = today(), DAY = 864e5, add = (d: string, n: number) => new Date(Date.parse(d) + n * DAY).toISOString().slice(0, 10), workday = (d: string): string => (new Date(d).getUTCDay() % 6 === 0 ? workday(add(d, 1)) : d), back = (d: string): string => (new Date(d).getUTCDay() % 6 === 0 ? back(add(d, -1)) : d);
const shown = (d: string) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }), time = (i: number) => `${String(9 + (i >> 1)).padStart(2, "0")}:${i % 2 ? "30" : "00"}`;
const product = Object.fromEntries(MASTERS.classes.map(c => [c.Product, c.Class]));

const stop = (why: string) => { throw new Error(`${why} Nothing was changed.`); };
const pass = await hash(PASSWORD);
try {
  const made = await system(async q => {
    const [p] = await q<{ id: number }>("select id from platforms where code = $1 for update", [CODE]); if (!p) return stop(`There is no platform "${CODE}".`);
    const names = CLIENTS.map(c => c[0] as string);
    const [other] = await q<{ cases: number; clients: number }>("select (select count(*)::int from cases where platform_id = $1 and extra->>'demo' is distinct from '1') as cases, (select count(*)::int from tenants where platform_id = $1 and not (name = any($2) and email like $3)) as clients", [p.id, names, `%.${MAIL}`]);
    if (other.cases || other.clients) return stop(`Sulhe has ${other.cases} cases and ${other.clients} clients that are not demo data.`);

    await q("select set_config('app.import', '1', true)"); // the case history may be cleared only by the owner, and only like this
    await q("delete from cases where platform_id = $1 and extra->>'demo' = '1'", [p.id]);
    await q("delete from invoices where platform_id = $1 and tenant_id in (select id from tenants where platform_id = $1)", [p.id]);
    for (const t of ["jobs", "packs", "outbox", "blockouts"]) await q(`delete from ${t} where platform_id = $1`, [p.id]);
    await q("delete from masters where platform_id = $1 and data->>'_demo' = '1'", [p.id]); await q("delete from counters where platform_id = $1", [p.id]);
    const demo = `%@${MAIL}`;
    if (v.remove) { await q("delete from users where platform_id = $1 and email like $2", [p.id, demo]); await q("delete from tenants where platform_id = $1", [p.id]); return null; }

    for (const [code, [days, rate]] of Object.entries(FEES)) await q("update stages set days = $3, rate = $4 where platform_id = $1 and code = $2", [p.id, code, days, rate]);
    for (const [kind, rows] of Object.entries(MASTERS)) for (const r of rows) await q("insert into masters (platform_id, kind, data) values ($1,$2,$3)", [p.id, kind, { ...r, _demo: "1" }]);
    const client: number[] = [], staff: Record<string, { id: number; name: string }[]> = {};
    for (const [name, city] of CLIENTS) client.push((await q<{ id: number }>("insert into tenants (platform_id, name, email, city) values ($1,$2,$3,$4) on conflict (platform_id, name) do update set email = excluded.email, city = excluded.city, active = true returning id", [p.id, name, `legal@${name.split(" ")[0].toLowerCase()}.${MAIL}`, city]))[0].id);
    for (const [role, name, login, branches] of PEOPLE) {
      const [u] = await q<{ id: number }>("insert into users (platform_id, role, name, email, password, branches) values ($1,$2,$3,$4,$5,$6) on conflict (platform_id, lower(email)) do update set role = excluded.role, name = excluded.name, password = excluded.password, branches = excluded.branches, active = true returning id", [p.id, role, name, `${login}@${MAIL}`, LOGINS.includes(login) ? pass : null, branches]);
      (staff[role] ??= []).push({ id: u.id, name });
    }

    const bills: { id: string; client: number; date: string; open: boolean }[] = [];
    for (const [i, [who, place, c, kind, value, open, k, age, arb = 0, inDays]] of SEEDS.entries()) {
      const [state, region, branch] = PLACES[place], at: string[] = []; at[k] = add(now, -age); for (let s = k - 1; s >= 0; s--) at[s] = add(at[s + 1], -(s === 0 ? 3 : 9 + ((i + s) % 5)));
      const boss = PEOPLE.filter(x => x[0] === "case_manager").findIndex(x => x[3][0] === branch), manager = k ? staff.case_manager[boss] : null, judge = k >= 4 ? staff.arbitrator[arb] : null, n = 1042 + i * 3, number = `SLH/${at[0].slice(0, 4)}/${n}`, signed = k === 7 && age > 5, locked = k === 7 && age > 15;
      const [{ id }] = await q<{ id: string }>(`insert into cases (platform_id, tenant_id, case_number, batch, loan_number, customer, region, state, location, branch, product, product_class, financed, pos, claim, stage, entered, manager_id, arbitrator_id, law_firm, email, phone, address, locked, extra)
        values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,'Sulhe',$20,$21,$22,$23,'{"demo":"1"}') returning id::text`,
      [p.id, client[c], number, `B-${at[0].slice(0, 7)}`, `REF-${50019 + i * 7}`, who, region, state, place, branch, kind, product[kind], value, open, Math.round(open * 1.08), STAGES[k][0], at[k], manager?.id ?? null, judge?.id ?? null, `${who.toLowerCase().replace(/[^a-z]+/g, ".")}@respondent.${MAIL}`, `+971 50 000 ${String(1000 + i)}`, `${12 + i} Sample Street, ${place}, ${state}`, locked]);

      const log: [day: string, who: string, text: string, track?: [string, string, string], kind?: string][] = [[at[0], "System", `Case opened for ${CLIENTS[c][0]}`]];
      const charge = async (stage: string, date: string) => { const [x] = await q<{ id: string }>("insert into charges (case_id, stage, amount, date) values ($1,$2,$3,$4) returning id::text", [id, stage, FEES[stage][1], date]); bills.push({ id: x.id, client: client[c], date, open: date > add(now, -14) }); };
      const send = async (code: string, title: string, day: string, state: string, got: string | null) => { const sent = state ? day : null, tracking = state ? `DEMO${n}${code.length}AE` : ""; await q("insert into dispatches (case_id, code, tracking, sent, delivered, status) values ($1,$2,$3,$4,$5,$6)", [id, code, tracking, sent, got, state]); if (state) log.push([got ?? day, manager!.name, `${title}: ${state}, tracking ${tracking}`, ["Delivery status", "Dispatched", state]]); if (got) await charge(code, got); };
      for (let s = 1; s <= k; s++) {
        const [code, title] = STAGES[s], past = s < k, [type, x] = code.split("_"), by = manager!.name; log.push([at[s], by, `Moved to ${title}`, ["Milestone", STAGES[s - 1][1], title]]);
        if (type === "notice") {
          const reply = past && (i + s) % 3 === 0 ? ["I dispute the amount and ask for a full statement.", "I would like to settle in four monthly instalments.", "Please send me the signed agreement."][i % 3] : ""; await q("insert into notices (case_id, n, sent, by_name, token, code, reply) values ($1,$2,$3,$4,$5,$6,$7)", [id, +x, at[s], by, randomBytes(16).toString("hex"), sixDigits(), reply]); if (reply) log.push([add(at[s], 4), by, `Reply to ${title} recorded`]);
          if (s === 1) await (past ? send(code, title, at[s], "Delivered", add(at[s], 4)) : age > 10 ? send(code, title, at[s], "Returned undelivered", null) : age > 5 ? send(code, title, at[s], "In transit", null) : send(code, title, at[s], "", null)); else if (past) await charge(code, at[s + 1]);
        }
        if (type === "hearing") {
          const date = past ? back(add(at[s + 1], -1)) : inDays === "" ? null : workday(add(now, Number(inDays))), slot = past ? 4 : 2 + ((i * 3) % 12), link = `https://video.${MAIL}/${n}-${x}`;
          await q("insert into hearings (case_id, n, date, slot, held, arbitrator_id, link) values ($1,$2,$3,$4,$5,$6,$7)", [id, +x, date, date ? slot : null, past, judge!.id, date ? link : ""]);
          if (s === 4) log.push([at[s], "System", "Arbitrator appointed by the registry", ["Arbitrator", "None", judge!.name]]); if (date) log.push([at[s], by, `Hearing ${x} booked for ${shown(date)}, ${time(slot)}`]);
          if (past) { const note = [`1. The claimant shall file a statement of account within 7 days.\n2. The respondent shall file a written answer within 14 days.\n3. The parties shall say in writing whether they agree to a settlement meeting.`, `1. The respondent's request for more time is granted once, for 7 days.\n2. Both parties shall exchange the documents they rely on.`, `1. The hearing is closed.\n2. Each party may file a last written statement within 5 days.`][+x - 1]; await q("insert into orders (case_id, hearing, title, date, note, by_name) values ($1,$2,$3,$4,$5,$6)", [id, +x, `Interim order ${x}`, date, note, judge!.name]); log.push([date!, judge!.name, `Hearing ${x} held. Interim order ${x} passed`]); }
          if (s === 4) await (past ? send(code, "Interim Order 1", back(add(at[s + 1], -1)), "Delivered", at[s + 1]) : send(code, "Interim Order 1", at[s], "", null)); else if (past) await charge(code, at[s + 1]);
        }
        if (code === "award") {
          const note = signed ? `The claim is allowed in part.\n\n1. ${who} shall pay ${CLIENTS[c][0]} the sum of AED ${open.toLocaleString("en-US")} within 30 days.\n2. Each party shall bear its own legal costs.\n3. The costs of the arbitration are shared equally.` : ""; await q("insert into awards (case_id, type, date, note, signed) values ($1,'Final award',$2,$3,$4)", [id, at[s], note, signed]); if (signed) log.push([add(at[s], 2), judge!.name, "Signed final award uploaded"]);
          await (locked ? send(code, "Award", add(at[s], 3), "RRN locked", add(at[s], 7)) : signed ? send(code, "Award", add(at[s], 3), "In transit", null) : send(code, "Award", at[s], "", null));
        }
      }
      const todo = k === 1 && age > 10 ? ["Call", "Ask the client for a new address"] : k === 4 && inDays === "" ? ["To-do", "Book the first hearing"] : k === 7 && !signed ? ["To-do", "Write the final award"] : k >= 4 && k < 7 && i % 2 ? ["Email", "Confirm that both parties received the video link"] : k === 3 ? ["Meeting", "Settlement call with both parties"] : null;
      if (todo) await q("insert into todos (case_id, type, text, due, who) values ($1,$2,$3,$4,$5)", [id, todo[0], todo[1], add(now, i % 3), k === 7 ? judge!.name : manager!.name]);
      if (k === 4) log.push([add(at[4], 1), manager!.name, "Spoke to the respondent. Prefers an afternoon hearing.", undefined, "note"]);
      for (const [j, [day, name, text, track, note]] of log.map((l, j) => [j, l] as const).sort((a, b) => a[1][0].localeCompare(b[1][0]) || a[0] - b[0]).map(x => x[1]).entries()) await q("insert into events (case_id, at, who, text, kind, track) values ($1, least(now(), ($2::date + time '05:00' + $3 * interval '7 minutes') at time zone 'UTC'), $4, $5, $6, $7)", [id, day, j, name, text, note ?? null, track ? JSON.stringify(track) : null]);
    }

    // one invoice for each client and month; the newest charges stay open, so an invoice can be made during the demo
    const groups = new Map<string, typeof bills>(); for (const b of bills) if (!b.open) { const key = `${b.date.slice(0, 7)}|${b.client}`; groups.set(key, [...(groups.get(key) ?? []), b]); }
    const last: Record<string, number> = {};
    for (const [key, list] of [...groups].sort(([a], [b]) => a.localeCompare(b))) {
      const month = key.slice(0, 7), first = `${month}-01`, end = add(add(first, 32).slice(0, 7) + "-01", -1), date = end < now ? end : now, year = date.slice(0, 4), paid = add(date, 20) < now; last[year] = (last[year] ?? 0) + 1;
      const [x] = await q<{ id: string }>("insert into invoices (platform_id, tenant_id, number, date, amount, paid, paid_on) select $1,$2,$3,$4, sum(amount), $5, $6 from charges where id = any($7::bigint[]) returning id::text", [p.id, list[0].client, `INV/${year}/${String(last[year]).padStart(4, "0")}`, date, paid, paid ? add(date, 15) : null, list.map(b => b.id)]); await q("update charges set invoice_id = $1 where id = any($2::bigint[])", [x.id, list.map(b => b.id)]);
    }
    for (const [year, n] of Object.entries(last)) await q("insert into counters (platform_id, key, n) values ($1,$2,$3)", [p.id, `invoice ${year}`, n]);
    return { cases: SEEDS.length, invoices: groups.size };
  });
  if (made) console.log(`Demo data is ready: ${made.cases} cases, ${made.invoices} invoices.\n${LOGINS.map(l => `${l}@${MAIL}`).join("\n")}\nPassword for all three: ${PASSWORD}`); else console.log("The demo data and the demo accounts are gone.");
} catch (e) { console.error((e as Error).message); process.exitCode = 1; } finally { await pool().end(); }
