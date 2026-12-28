/*
 * Shapes, rules and sample data for the workspace pages. Field names follow Sulhe's CaseFile where one exists, so the
 * live API can return these shapes. The rules are the ones in bharatnyay_core: one stage at a time, postal billing on
 * Notice 1, Hearing 1 and Award only when the post office status is billable, and a charge on leaving the other stages.
 * Every person, lender, phone number and amount below is invented.
 */
const STEPS = [
  { code: 'commencement', name: 'Commencement', short: 'Start', fee: 0, days: 7 }, { code: 'notice_1', name: 'Notice 1', short: 'N1', fee: 1200, days: 15 }, { code: 'notice_2', name: 'Notice 2', short: 'N2', fee: 900, days: 10 }, { code: 'notice_3', name: 'Notice 3', short: 'N3', fee: 900, days: 10 },
  { code: 'hearing_1', name: 'Hearing 1', short: 'H1', fee: 2500, days: 14 }, { code: 'hearing_2', name: 'Hearing 2', short: 'H2', fee: 2000, days: 14 }, { code: 'hearing_3', name: 'Hearing 3', short: 'H3', fee: 2000, days: 14 }, { code: 'award', name: 'Award', short: 'Award', fee: 3500, days: 10 },
] as const;
export type Stage = (typeof STEPS)[number]['code'];
/* days and fees are sample values; a live sign-in replaces them with the ones from Sulhe */
export const STAGES: { code: Stage; name: string; short: string; fee: number; days: number }[] = STEPS.map(s => ({ ...s }));
export const at = (s: Stage) => STAGES.findIndex(x => x.code === s), stageName = (s: Stage) => STAGES[at(s)].name;
export const POSTS = [{ code: 'notice_1', doc: 'Notice 1' }, { code: 'hearing_1', doc: 'Interim Order 1' }, { code: 'award', doc: 'Award' }] as const;
export type PostCode = (typeof POSTS)[number]['code'];
export const POST_STATUS = [
  { name: 'Dispatched', delivered: false, bills: false, locks: false }, { name: 'In transit', delivered: false, bills: false, locks: false }, { name: 'POD received', delivered: true, bills: false, locks: false },
  { name: 'Delivered', delivered: true, bills: true, locks: false }, { name: 'RRN locked', delivered: true, bills: true, locks: true }, { name: 'Returned undelivered', delivered: false, bills: false, locks: false },
];
/* a status that counts as done for billing: Delivered, RRN locked, and any added later under Masters */
export const billed = (s: string) => !!POST_STATUS.find(x => x.name === s)?.bills;
export type Post = { code: PostCode; tracking: string; sent: string; delivered: string; status: string };
export type Notice = { n: number; sent: string; by: string; reply: string; mail?: string };
/* How a notice went out. The live site says only what is on record: a posting date, or an email that was accepted. */
export const sentBy = (c: { posts: Post[] }, n: Notice) => { if (__PREVIEW__) return n.n === 1 ? 'Post and email' : 'Email and SMS'; const by = [n.n === 1 && c.posts.some(p => p.code === 'notice_1' && p.sent) && 'post', n.mail === 'sent' && 'email'].filter(Boolean).join(' and '); return by ? by[0].toUpperCase() + by.slice(1) : ''; };
export type Hearing = { n: number; date: string; slot: number; held: boolean; link?: string };
export type Order = { id?: string; title: string; date: string; note: string };
export type Award = { type: 'Interim award' | 'Final award'; date: string; note: string; signed: boolean };
export type Charge = { id: string; stage: Stage; amount: number; date: string; invoice: string };
export type Log = { who: string; when: string; text: string; kind?: 'note' | 'mail'; track?: [field: string, from: string, to: string] };
export const TODO = ['To-do', 'Call', 'Email', 'Meeting'] as const;
export type Todo = { id: string; type: (typeof TODO)[number]; text: string; due: string; who: string };
export type Case = {
  id: string; caseNumber: string; batch: string; loanNumber: string; customer: string; lender: string; region: string; state: string; location: string; branch: string; product: string; productClass: string;
  financed: number; pos: number; claim: number; milestone: Stage; entered: string; caseManager: string; arbitrator: string; lawFirm: string; writeoff: string; deliver: string; lokAdalat: string; email: string; phone: string; address: string; disbursed: string; locked: boolean;
  notices: Notice[]; hearings: Hearing[]; orders: Order[]; awards: Award[]; posts: Post[]; charges: Charge[]; activity: Log[]; todos: Todo[]; full?: boolean;
};
export type Invoice = { id: string; lender: string; date: string; charges: number; cases: number; amount: number; paid: boolean };
export type Job = { id: string; name: string; batch: string; by: string; state: 'Queued' | 'Running' | 'Completed' | 'Failed'; done: number; total: number; started: string; message: string };
export type Pack = { batch: string; cases: number; state: 'Ready' | 'Building' | 'Not built'; built: string };
export type Role = 'admin' | 'case_manager' | 'arbitrator' | 'lender' | 'borrower';
export type Person = { role: Role; name: string; email: string; title: string; about: string; lenders?: string[] };

export const PEOPLE: Person[] = [
  { role: 'admin', name: 'Registry Admin', email: 'admin@bharatnyay.example', title: 'Admin', about: 'Every case, billing and masters' }, { role: 'case_manager', name: 'Meera Kulkarni', email: 'meera@bharatnyay.example', title: 'Case manager', about: 'Own cases, notices and hearings' },
  { role: 'arbitrator', name: 'Arjun Deshmukh', email: 'arjun@panel.example', title: 'Arbitrator', about: 'Assigned hearings and awards' }, { role: 'lender', name: 'Narmada Finance', email: 'ops@narmada.example', title: 'Lender', about: 'Its own portfolio, read only' },
  { role: 'borrower', name: 'Ananya Iyer', email: 'ananya.iyer@mail.example', title: 'Borrower', about: 'One case, in plain words' },
];
export const MANAGERS = ['Meera Kulkarni', 'Vikram Shah', 'Kavya Reddy'], ARBITRATORS = ['Arjun Deshmukh', 'Neel Kapoor', 'Isha Banerjee'], LENDERS = ['Narmada Finance', 'Aravali Credit', 'Deccan Wheels Finance'], FIRMS = ['Kaveri Legal', 'Sahyadri Law Chambers'], WRITEOFFS = ['Active', 'Technical write-off', 'Full write-off'];
/* location, state, region, case manager in charge */
export const PLACES = [['Pune', 'Maharashtra', 'West', 0], ['Nashik', 'Maharashtra', 'West', 0], ['Surat', 'Gujarat', 'West', 0], ['Jaipur', 'Rajasthan', 'North', 1], ['Lucknow', 'Uttar Pradesh', 'North', 1], ['Noida', 'Uttar Pradesh', 'North', 1], ['Mysuru', 'Karnataka', 'South', 2], ['Coimbatore', 'Tamil Nadu', 'South', 2]] as const;
const FIRST = 'Rakesh Sunita Imran Lakshmi Harpreet Joseph Farida Manoj Deepa Anil Geeta Suresh Nafisa Tarun Pooja Balwinder Rekha Vinod Shalini Ganesh Asha Firoz Usha Naveen'.split(' '), LAST = 'Patil Sheikh Gowda Meena Solanki Pillai Yadav Thomas Chauhan Nair Bano Rawat'.split(' ');
export const PRODUCTS = [['Two-wheeler loan', 'Secured'], ['Personal loan', 'Unsecured'], ['Commercial vehicle loan', 'Secured'], ['Business loan', 'Unsecured'], ['Gold loan', 'Secured']];

const pad = (n: number) => String(n).padStart(2, '0'), iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const day = (n: number, from = new Date()) => { const d = new Date(from); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + n); return iso(d); };
export const parse = (s: string) => new Date(s + 'T12:00:00');
/* hearings sit Monday to Friday */
export const workday = (s: string) => { const d = parse(s); while (d.getDay() % 6 === 0) d.setDate(d.getDate() + 1); return iso(d); };
export const TODAY = iso(new Date());
export const showDay = (s: string, long = false) => (s ? parse(s).toLocaleDateString('en-IN', long ? { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' } : { day: 'numeric', month: 'short', year: 'numeric' }) : '—');
export const money = (n: number) => '₹' + Math.round(n).toLocaleString('en-IN');
export const short = (n: number) => (n >= 1e7 ? `₹${(n / 1e7).toFixed(2)} crore` : n >= 1e5 ? `₹${(n / 1e5).toFixed(1)} lakh` : money(n));
/* sixteen half-hour slots, 09:00 to 17:00 */
export const SLOTS = Array.from({ length: 16 }, (_, i) => `${pad(9 + (i >> 1))}:${i % 2 ? '30' : '00'}`), slotRange = (i: number) => `${SLOTS[i]}–${SLOTS[i + 1] ?? '17:00'}`;

const rng = (a: number) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
let serial = 0; export const uid = (p: string) => `${p}${++serial}`;
const log = (who: string, when: string, text: string, track?: Log['track']): Log => ({ who, when, text, track });
const charge = (stage: Stage, date: string): Charge => ({ id: uid('ch'), stage, amount: STAGES[at(stage)].fee, date, invoice: '' });

/* what happens when a case reaches a stage */
export function enter(c: Case, s: Stage, date: string, who: string): Case {
  const n = { ...c, milestone: s, entered: date, activity: [log(who, date, `Moved to ${stageName(s)}`, ['Milestone', stageName(c.milestone), stageName(s)]), ...c.activity] }, [k, i] = s.split('_');
  if (s === 'notice_1' && !n.caseManager) { n.caseManager = MANAGERS[PLACES.find(p => p[0] === c.location)?.[3] ?? 0]; n.activity = [log('System', date, `Case manager assigned by branch`, ['Case manager', 'None', n.caseManager]), ...n.activity]; }
  if (k === 'notice') n.notices = [...n.notices, { n: +i, sent: date, by: n.caseManager, reply: '' }];
  if (k === 'hearing') { n.hearings = [...n.hearings, { n: +i, date: '', slot: -1, held: false }]; if (!n.arbitrator) n.arbitrator = ARBITRATORS[Number(c.id) % 3]; }
  if (s === 'award') n.awards = [...n.awards, { type: 'Final award', date, note: '', signed: false }];
  if (POSTS.some(p => p.code === s)) n.posts = [...n.posts, { code: s as PostCode, tracking: '', sent: '', delivered: '', status: '' }];
  return n;
}
/* one stage forward: the stage being left may raise a charge */
export function advance(c: Case, date: string, who: string): Case {
  const i = at(c.milestone); if (c.locked || i >= STAGES.length - 1) return c;
  const bill = i > 0 && !POSTS.some(p => p.code === c.milestone), left = bill ? { ...c, charges: [...c.charges, charge(c.milestone, date)] } : c;
  /* a hearing is over once the case leaves its stage */
  const n = c.milestone.startsWith('hearing') ? +c.milestone[8] : 0;
  return enter(n ? { ...left, hearings: left.hearings.map(h => (h.n === n ? { ...h, held: true, date: h.date && h.date < date ? h.date : date, slot: Math.max(0, h.slot) } : h)) } : left, STAGES[i + 1].code, date, who);
}
export function setPost(c: Case, code: PostCode, patch: Partial<Post>, who: string): Case {
  const st = POST_STATUS.find(s => s.name === patch.status), had = c.charges.some(x => x.stage === code), doc = POSTS.find(p => p.code === code)!.doc;
  return { ...c, posts: c.posts.map(p => (p.code === code ? { ...p, ...patch } : p)), locked: c.locked || !!st?.locks, charges: st?.bills && !had ? [...c.charges, charge(code, TODAY)] : c.charges, activity: [log(who, TODAY, `${doc}: ${patch.status}${patch.tracking ? `, tracking ${patch.tracking}` : ''}${st?.bills && !had ? '. Unbilled charge added' : ''}`, ['Delivery status', c.posts.find(p => p.code === code)?.status || 'None', patch.status ?? '']), ...c.activity] };
}
function make(i: number): Case {
  const r = rng(i * 7919 + 13), pick = <T,>(a: readonly T[]) => a[Math.floor(r() * a.length)], place = i === 0 ? (pick(PLACES), PLACES[0]) : pick(PLACES), [product, productClass] = pick(PRODUCTS), name = i === 0 ? 'Ananya Iyer' : `${pick(FIRST)} ${pick(LAST)}`, financed = Math.round((product === 'Commercial vehicle loan' ? 9e5 : product === 'Two-wheeler loan' ? 9e4 : 2.6e5) * (0.6 + r() * 1.5) / 1000) * 1000, pos = Math.round(financed * (0.35 + r() * 0.5)), lender = i === 0 ? LENDERS[0] : pick(LENDERS);
  const goal = i === 0 ? 4 : i === 4 ? 7 : [0, 0, 1, 1, 1, 1, 2, 2, 3, 3, 4, 4, 4, 5, 5, 6, 7, 7, 7][Math.floor(r() * 19)], who = 'Registry Admin'; let when = -(goal * 13 + Math.floor(r() * 9) + 3);
  let c: Case = { id: String(1001 + i), caseNumber: `BN/2026/${String(i + 1).padStart(4, '0')}`, batch: `Batch ${1 + Math.floor(i / 16)}`, loanNumber: `${lender.slice(0, 2).toUpperCase()}${String(48210000 + i * 1373 + Math.floor(r() * 900))}`, customer: name, lender, region: place[2], state: place[1], location: place[0], branch: `${place[0]} Main`, product, productClass, financed, pos, claim: Math.round(pos * (1.08 + r() * 0.16)), milestone: 'commencement', entered: day(when), caseManager: '', arbitrator: i === 0 || i === 4 ? ARBITRATORS[0] : '', lawFirm: pick(FIRMS), writeoff: WRITEOFFS[i % 3], deliver: '', lokAdalat: i % 5 === 2 ? workday(day(6 + (i % 17))) : '', email: name.toLowerCase().replace(' ', '.') + '@mail.example', phone: `+91 ••••• ••${String(100 + Math.floor(r() * 899))}`, address: `${10 + Math.floor(r() * 180)}, ${pick(['Station Road', 'Gandhi Marg', 'Lake View Colony', 'MG Road'])}, ${place[0]}`, disbursed: day(when - 500 - Math.floor(r() * 300)), locked: false, notices: [], hearings: [], orders: [], awards: [], posts: [], charges: [], activity: [log(who, day(when), `Imported from loan sheet, Batch ${1 + Math.floor(i / 16)}`)], todos: [] };
  for (let g = 1; g <= goal; g++) {
    when += 10 + Math.floor(r() * 4); if (when > 0) when = 0; c = advance(c, day(when), g === 1 ? who : c.caseManager || who); const s = c.milestone;
    const past = g < goal;
    if (POSTS.some(p => p.code === s) && (past || r() > 0.4)) { const ok = past || r() > 0.5, sent = day(Math.min(0, when + 1)), del = day(Math.min(0, when + 6)), st = ok ? (r() > 0.2 ? 'Delivered' : 'POD received') : pick(['Dispatched', 'In transit', 'Returned undelivered']); c = { ...c, posts: c.posts.map(p => (p.code === s ? { code: p.code, tracking: `EN${String(Math.floor(1e8 + r() * 8e8))}IN`, sent, delivered: ok ? del : '', status: st } : p)), charges: st === 'Delivered' ? [...c.charges, charge(s, del)] : c.charges }; }
    if (s.startsWith('hearing')) { const ahead = !past && (i === 0 || r() > 0.3), slot = i === 0 ? 4 : Math.floor(r() * 16), d = past ? workday(day(Math.min(-1, when + 5))) : ahead ? workday(day(i === 0 ? 0 : Math.floor(r() * 9))) : ''; c = { ...c, hearings: c.hearings.map(h => (h.n === +s[8] ? { ...h, date: d, slot: d ? slot : -1, held: past } : h)) }; if (past && s === 'hearing_1') c = { ...c, orders: [{ title: productClass === 'Secured' ? 'Preservation of asset' : 'Asset disclosure order', date: d, note: 'Parties to file their documents on the Portal.' }] }; }
    if (s === 'award' && i !== 4 && r() > 0.45) c = { ...c, awards: c.awards.map(a => ({ ...a, signed: true, note: 'Claim allowed in part, with costs.' })) };
  }
  if (c.notices[0] && r() > 0.6) c = { ...c, notices: c.notices.map((n, k) => (k ? n : { ...n, reply: 'Respondent asked for a settlement discussion.' })) };
  if (i % 4 === 0) c = { ...c, todos: [{ id: `t${i}`, type: TODO[(i / 4) % 4], text: ['Check the signed loan agreement', 'Call the borrower about the hearing link', 'Ask the lender for a fresh statement', 'Short review with the case team'][(i / 4) % 4], due: day((i % 7) - 2), who: c.caseManager || 'Registry Admin' }] };
  return { ...c, deliver: day(8, parse(c.entered)) };
}
/* two cases of one arbitrator never share a slot */
function untangle(list: Case[]) { const taken = new Set<string>(); return list.map(c => ({ ...c, hearings: c.hearings.map(h => { if (!h.date) return h; let s = h.slot; while (taken.has(c.arbitrator + h.date + s)) s = (s + 1) % 16; taken.add(c.arbitrator + h.date + s); return { ...h, slot: s }; }) })); }
export type Data = { cases: Case[]; invoices: Invoice[]; jobs: Job[]; packs: Pack[] };
export function seed(): Data {
  serial = 0; let cases = untangle(Array.from({ length: 64 }, (_, i) => make(i))); const invoices: Invoice[] = [];
  LENDERS.forEach((l, i) => { const id = `INV/2026/${String(i + 1).padStart(4, '0')}`, old = day(-24); let n = 0, amount = 0; const hit = new Set<string>(); cases = cases.map(c => (c.lender !== l ? c : { ...c, charges: c.charges.map(x => { if (x.date > old) return x; n++; amount += x.amount; hit.add(c.id); return { ...x, invoice: id }; }) })); if (n) invoices.push({ id, lender: l, date: day(-20 + i * 3), charges: n, cases: hit.size, amount, paid: i !== 1 }); });
  const packs = [...new Set(cases.map(c => c.batch))].map((batch, i): Pack => ({ batch, cases: cases.filter(c => c.batch === batch).length, state: i < 2 ? 'Ready' : 'Not built', built: i < 2 ? day(-3 - i * 6) : '' }));
  const jobs: Job[] = [{ id: 'j1', name: 'Case Vault build', batch: 'Batch 1', by: 'Registry Admin', state: 'Completed', done: 16, total: 16, started: day(-3), message: '3 packs built' }, { id: 'j2', name: 'POD status import', batch: 'Batch 2', by: 'Registry Admin', state: 'Completed', done: 11, total: 11, started: day(-4), message: '11 rows matched' }, { id: 'j3', name: 'Milestone advance', batch: 'Batch 3', by: 'Registry Admin', state: 'Failed', done: 14, total: 16, started: day(-6), message: '2 cases have no case manager for their branch' }];
  return { cases, invoices, jobs, packs };
}
/* master lists, editable in the preview; the first field is the name */
export type Rec = Record<string, string>;
const yn = (b: boolean) => (b ? 'Yes' : 'No');
export const MASTERS: Record<string, { title: string; icon: string; intro: string; rows: Rec[] }> = {
  regions: { title: 'Regions', icon: 'globe', intro: 'Regions group the states used in filters and notices.', rows: ['North', 'South', 'West'].map((r, i) => ({ Region: r, Code: r.slice(0, 1), 'Case manager': MANAGERS[[1, 2, 0][i]], Active: 'Yes' })) },
  states: { title: 'States', icon: 'map', intro: 'Each state belongs to one region.', rows: [...new Map(PLACES.map(p => [p[1], p[2]]))].map(([s, r]) => ({ State: s, Region: r, Country: 'India' })) },
  locations: { title: 'Locations', icon: 'map-marker', intro: 'The location of a loan decides its branch.', rows: PLACES.map(p => ({ Location: p[0], State: p[1], Region: p[2] })) },
  branches: { title: 'Branches', icon: 'building-o', intro: 'The branch decides which case manager gets a new case.', rows: PLACES.map(p => ({ Branch: `${p[0]} Main`, Location: p[0], State: p[1], 'Case manager': MANAGERS[p[3]] })) },
  lenders: { title: 'Lenders', icon: 'university', intro: 'Each lender is a separate company with its own users, cases and invoices.', rows: LENDERS.map((l, i) => ({ Lender: l, Email: PEOPLE[3].email.replace('narmada', l.split(' ')[0].toLowerCase()), City: ['Pune', 'Jaipur', 'Mysuru'][i], 'Invoice cycle': 'Monthly', Active: 'Yes' })) },
  users: { title: 'User roles', icon: 'users', intro: 'Case managers receive cases from their own branches. Arbitrators see only cases assigned to them.', rows: [{ Name: 'Registry Admin', Role: 'Admin', Scope: 'Everything', Login: PEOPLE[0].email, Active: 'Yes' }, ...MANAGERS.map((m, i) => ({ Name: m, Role: 'Case manager', Scope: PLACES.filter(p => p[3] === i).map(p => p[0]).join(', '), Login: `${m.split(' ')[0].toLowerCase()}@bharatnyay.example`, Active: 'Yes' })), ...ARBITRATORS.map(a => ({ Name: a, Role: 'Arbitrator', Scope: 'Assigned cases', Login: `${a.split(' ')[0].toLowerCase()}@panel.example`, Active: 'Yes' })), ...LENDERS.map(l => ({ Name: `${l} Ops`, Role: 'Lender', Scope: l, Login: `ops@${l.split(' ')[0].toLowerCase()}.example`, Active: 'Yes' }))] },
  stages: { title: 'Loan stages', icon: 'flag-checkered', intro: 'The order every case follows, the time allowed at each stage and what it costs.', rows: STAGES.map((s, i) => ({ Stage: s.name, Sequence: String(i + 1), 'Days allowed': String(s.days), 'Charged when': !s.fee ? 'Never' : POSTS.some(p => p.code === s.code) ? 'Document is delivered' : 'Case leaves the stage', Rate: s.fee ? money(s.fee) : '—' })) },
  postal: { title: 'Post office status', icon: 'truck', intro: 'What each status means for delivery, billing and locking.', rows: POST_STATUS.map(s => ({ Status: s.name, 'Counts as delivered': yn(s.delivered), 'Adds a charge': yn(s.bills), 'Locks the case': yn(s.locks) })) },
  products: { title: 'Products', icon: 'cube', intro: 'The arbitration services that appear as invoice lines.', rows: STAGES.filter(s => s.fee).map(s => ({ Product: `Arbitration: ${s.name}`, 'Internal reference': `BN-${s.short.toUpperCase()}`, 'Sales price': money(s.fee), Type: 'Service', 'Can be sold': 'Yes' })) },
  classes: { title: 'Product classes', icon: 'tags', intro: 'Secured and unsecured loans follow different interim orders.', rows: PRODUCTS.map(([p, c]) => ({ Product: p, Class: c, 'Usual interim order': c === 'Secured' ? 'Preservation of asset' : 'Asset disclosure order' })) },
  writeoffs: { title: 'Write-offs', icon: 'eraser', intro: 'The accounting position of the loan at the lender.', rows: WRITEOFFS.map((w, i) => ({ 'Write-off': w, Code: ['ACT', 'TWO', 'FWO'][i], Active: 'Yes' })) },
  firms: { title: 'Law firms', icon: 'balance-scale', intro: 'Firms that represent lenders on their cases.', rows: FIRMS.map((f, i) => ({ 'Law firm': f, City: ['Mysuru', 'Pune'][i], Email: `desk@${f.split(' ')[0].toLowerCase()}.example`, Active: 'Yes' })) },
  templates: { title: 'Notification templates', icon: 'envelope-o', intro: 'Words in braces are filled from the case when a message is sent.', rows: [['Notice, default', 'Notice', 'Notice | Loan {loan_number}'], ['Hearing scheduled', 'Hearing', 'Hearing on {hearing_date} | {case_number}'], ['Hearing link', 'Hearing', 'Join your hearing | {case_number}'], ['Interim order', 'Order', 'Interim order | Loan {loan_number}'], ['Final award', 'Award', 'Award | {case_number}']].map(([n, t, s]) => ({ Template: n, Type: t, Subject: s, Channels: t === 'Hearing' ? 'Email, SMS' : 'Email', Language: 'English' })) },
};
export type Busy = { arbitrator: string; date: string; slot: number };
export type Lists = { stages: { code: Stage; name: string; days: number; fee: number }[]; statuses: typeof POST_STATUS; arbitrators: string[]; managers: string[]; lenders: string[]; can: { mail: boolean; sms: boolean } };
const fill = <T,>(a: T[], b: T[]) => { a.splice(0, a.length, ...b); };
/* live data: the lists above are filled from Sulhe before any page is drawn, so the pages read them the same way in both builds */
export function hydrate(l: Lists) { for (const s of STAGES) Object.assign(s, l.stages.find(x => x.code === s.code)); fill(POST_STATUS, l.statuses); fill(ARBITRATORS, l.arbitrators); fill(MANAGERS, l.managers); fill(LENDERS, l.lenders); }
/* the lenders a person belongs to */
export const own = (p: Person, lender: string) => (p.lenders ?? [p.name]).includes(lender);
/* who may see what: the Odoo record rules. The server must enforce these too. */
export const visible = (p: Person, c: Case) => p.role === 'admin' || (p.role === 'case_manager' ? c.caseManager === p.name : p.role === 'arbitrator' ? c.arbitrator === p.name : p.role === 'lender' ? c.lender === p.name : c.customer === p.name);
