import { createContext, lazy, Suspense, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { advance, LENDERS, MASTERS, PEOPLE, seed, setPost, TODAY, uid, visible, type Log, type Rec, type Todo, type Case, type Data, type Person, type Post, type PostCode, type Role, type Busy, type Hearing } from './data';
import { useHearing } from '../context/HearingContext';

/*
 * State for the workspace pages, in two versions with the same shape. `Sample` is for the preview build: invented cases in
 * memory, forgotten on reload. `Live` (live.tsx) is for the real site: every action goes to Sulhe, which checks the rules.
 */
const KEY = 'bn-desk-role';
const read = (): Role | null => { try { return sessionStorage.getItem(KEY) as Role | null; } catch { return null; } };
export type Acts = {
  move: (ids: string[], opts?: string[]) => void; post: (id: string, code: PostCode, p: Partial<Post>) => void; posts: (a: (Partial<Post> & { id: string; code: PostCode })[]) => void; book: (id: string, n: number, date: string, slot: number, arbitrator?: string, link?: string) => void; link: (id: string) => void; code: (id: string, n: number) => void; invite: (user: string) => void; held: (id: string, n: number, title: string, note: string) => void;
  sign: (id: string, note: string) => void; say: (id: string, text: string, kind?: 'note' | 'mail') => void; set: (id: string, p: Partial<Case>, field: string, from: string, to: string) => void; todo: (id: string, t: Omit<Todo, 'id'>) => void; done: (id: string, todo: string, how: 'done' | 'cancel') => void; master: (key: string, i: number | null, r: Rec | null) => void; reply: (id: string, n: number, text: string) => void; invoice: (chargeIds: string[]) => void; pay: (ids: string[]) => void; pack: (batch: string) => void; assign: (id: string, p: Partial<Pick<Case, 'caseManager' | 'arbitrator'>>) => void;
};
export type Report = { rows: number; fresh: number; changed: number; skipped: number; problems: string[]; unknown: string[]; batch?: string };
export type Answer = { error?: string; tell?: string };
export type Ctx = { ready: boolean; busy: Busy[]; can: { mail: boolean; sms: boolean }; load: (id: string) => void; refresh: () => Promise<void>; enter: (at: string, body: object) => Promise<string>; ask: (at: string, body?: object) => Promise<Answer>; upload: (id: string, f: File) => void; sheet: (kind: 'cases' | 'pod', f: File, lender: string, save: boolean) => Promise<Report | null>; firms: string[]; setFirms: (f: string[]) => void; masters: Record<string, Rec[]>; me: Person | null; signIn: (r: Role) => void; signOut: () => void; all: Case[]; cases: Case[]; data: Data; act: Acts; toast: string; tell: (t: string) => void };
export const C = createContext<Ctx>(null as unknown as Ctx);
export const useDesk = () => useContext(C);

const Live = lazy(() => import('./live'));
export const DeskProvider = ({ children }: { children: ReactNode }) => (__PREVIEW__ ? <Sample>{children}</Sample> : <Suspense fallback={<main className="dk dk-wait" role="status">Opening your workspace…</main>}><Live>{children}</Live></Suspense>);
/* Join: the preview opens the demonstration hearing, the live site the video link of the hearing */
export function useJoin() { const { tell } = useDesk(), show = useHearing(); return (h?: Hearing) => { if (__PREVIEW__) show('hearing'); else if (h?.link) window.open(h.link, '_blank', 'noopener,noreferrer'); else tell('This hearing has no video link yet. The case manager adds it when booking.'); }; }
const none = async () => {}, NOTHING = { ready: true, busy: [], can: { mail: true, sms: true }, load: () => {}, refresh: none, enter: async () => '', ask: async () => ({}), upload: () => {}, sheet: async () => null };
function Sample({ children }: { children: ReactNode }) {
  const [role, setRole] = useState<Role | null>(read), [data, set] = useState<Data>(seed), [toast, setToast] = useState(''), [firms, setFirms] = useState<string[]>([...LENDERS]), [masters, setMasters] = useState<Record<string, Rec[]>>(() => Object.fromEntries(Object.entries(MASTERS).map(([k, m]) => [k, m.rows]))), timer = useRef(0), me = PEOPLE.find(p => p.role === role) ?? null, who = me?.name ?? 'Borrower';
  const tell = useCallback((t: string) => { setToast(t); clearTimeout(timer.current); timer.current = window.setTimeout(() => setToast(''), 4200); }, []);
  const put = (r: Role | null) => { setRole(r); try { r ? sessionStorage.setItem(KEY, r) : sessionStorage.removeItem(KEY); } catch { /* storage can be blocked */ } };
  const edit = useCallback((id: string, f: (c: Case) => Case) => set(d => ({ ...d, cases: d.cases.map(c => (c.id === id ? f(c) : c)) })), []);
  /* background jobs tick forward */
  const busy = data.jobs.some(j => j.state === 'Running');
  useEffect(() => { if (!busy) return; const t = setInterval(() => set(d => { let packs = d.packs; const jobs = d.jobs.map(j => { if (j.state !== 'Running') return j; const done = Math.min(j.total, j.done + Math.max(1, Math.round(j.total / 8))); if (done < j.total) return { ...j, done }; packs = packs.map(p => (p.batch === j.batch ? { ...p, state: 'Ready', built: TODAY } : p)); return { ...j, done, state: 'Completed' as const, message: '3 packs built' }; }); return { ...d, jobs, packs }; }), 450); return () => clearInterval(t); }, [busy]);
  const act = useMemo<Acts>(() => {
    const note = (c: Case, text: string, more: Partial<Log> = {}): Case => ({ ...c, activity: [{ who, when: TODAY, text, ...more }, ...c.activity] });
    return {
      move: (ids, opts = []) => { set(d => ({ ...d, cases: d.cases.map(c => (ids.includes(c.id) ? advance(c, TODAY, who) : c)), jobs: ids.length > 1 ? [{ id: uid('j'), name: 'Milestone advance', batch: 'Selected cases', by: who, state: 'Completed', done: ids.length, total: ids.length, started: TODAY, message: opts.length ? opts.join(', ') : 'Stage only, nothing sent' }, ...d.jobs] : d.jobs })); tell(ids.length === 1 ? 'Case moved to the next stage' : `${ids.length} cases moved forward one stage`); },
      post: (id, code, p) => { edit(id, c => setPost(c, code, p, who)); tell('Delivery status saved'); },
      posts: a => { a.forEach(({ id, code, ...p }) => edit(id, c => setPost(c, code, p, who))); tell(`${a.length} documents marked as delivered`); },
      link: id => { edit(id, c => note(c, `Hearing link prepared for ${c.customer} and ${c.lender}. Nothing was sent from this preview.`, { kind: 'mail' })); tell('Preview only: no link was sent'); }, code: () => {}, invite: () => {},
      book: (id, n, date, slot, arbitrator) => { edit(id, c => note({ ...c, arbitrator: arbitrator ?? c.arbitrator, hearings: c.hearings.map(h => (h.n === n ? { ...h, date, slot } : h)) }, `Hearing ${n} booked for ${date}`)); tell('Hearing booked'); },
      held: (id, n, title, t) => { edit(id, c => note({ ...c, hearings: c.hearings.map(h => (h.n === n ? { ...h, held: true } : h)), orders: [...c.orders, { title, date: TODAY, note: t }] }, `Hearing ${n} held. ${title} passed`)); tell('Order recorded'); },
      sign: (id, t) => { edit(id, c => note({ ...c, awards: c.awards.map(a => (a.type === 'Final award' ? { ...a, signed: true, note: t, date: TODAY } : a)) }, 'Final award signed')); tell('Award signed'); },
      say: (id, t, kind = 'note') => edit(id, c => note(c, t, { kind })),
      set: (id, p, f, a, b) => { edit(id, c => note({ ...c, ...p }, `${f} changed`, { track: [f, a || 'None', b || 'None'] })); tell(`${f} saved`); },
      todo: (id, t) => { edit(id, c => ({ ...c, todos: [...c.todos, { ...t, id: uid('td') }].sort((a, b) => a.due.localeCompare(b.due)) })); tell('Activity scheduled'); },
      done: (id, k, how) => edit(id, c => { const t = c.todos.find(x => x.id === k), n = { ...c, todos: c.todos.filter(x => x.id !== k) }; return how === 'done' && t ? note(n, `${t.type} done: ${t.text}`) : n; }),
      master: (key, i, r) => { setMasters(m => ({ ...m, [key]: i === null ? [...m[key], r!] : r ? m[key].map((x, k) => (k === i ? r : x)) : m[key].filter((_, k) => k !== i) })); tell(r ? 'Saved in this preview' : 'Removed in this preview'); },
      reply: (id, n, t) => { edit(id, c => note({ ...c, notices: c.notices.map(x => (x.n === n ? { ...x, reply: t } : x)) }, `Reply to Notice ${n} recorded`)); tell('Reply recorded'); },
      invoice: ids => { set(d => { const invoices = [...d.invoices], hit = new Set(ids), next = new Map<string, { id: string; n: number; cases: Set<string>; amount: number }>(); const cases = d.cases.map(c => { if (!c.charges.some(x => hit.has(x.id) && !x.invoice)) return c; let g = next.get(c.lender); if (!g) { g = { id: `INV/2026/${String(invoices.length + next.size + 1).padStart(4, '0')}`, n: 0, cases: new Set(), amount: 0 }; next.set(c.lender, g); } const q = g; return { ...c, charges: c.charges.map(x => { if (!hit.has(x.id) || x.invoice) return x; q.n++; q.amount += x.amount; q.cases.add(c.id); return { ...x, invoice: q.id }; }) }; }); next.forEach((g, lender) => invoices.push({ id: g.id, lender, date: TODAY, charges: g.n, cases: g.cases.size, amount: g.amount, paid: false })); return { ...d, cases, invoices }; }); tell('Consolidated invoice created, one per lender'); },
      pay: ids => { set(d => ({ ...d, invoices: d.invoices.map(i => (ids.includes(i.id) ? { ...i, paid: true } : i)) })); tell(ids.length === 1 ? `${ids[0]} marked as paid` : `${ids.length} invoices marked as paid`); },
      pack: batch => { set(d => ({ ...d, packs: d.packs.map(p => (p.batch === batch ? { ...p, state: 'Building' } : p)), jobs: [{ id: uid('j'), name: 'Case Vault build', batch, by: who, state: 'Running', done: 0, total: d.packs.find(p => p.batch === batch)?.cases ?? 1, started: TODAY, message: 'Merging documents' }, ...d.jobs] })); tell(`Building packs for ${batch}`); },
      assign: (id, p) => { edit(id, c => { const f = 'arbitrator' in p ? 'arbitrator' : 'caseManager'; return note({ ...c, ...p }, 'Assignment changed', { track: [f === 'arbitrator' ? 'Arbitrator' : 'Case manager', c[f] || 'None', p[f] || 'None'] }); }); tell('Assignment saved'); },
    };
  }, [edit, tell, who]);
  const cases = useMemo(() => (me ? data.cases.filter(c => visible(me, c) && (me.role === 'lender' || me.role === 'borrower' || firms.includes(c.lender))) : []), [data.cases, me, firms]);
  return <C.Provider value={{ ...NOTHING, firms, setFirms, masters, me, signIn: put, signOut: () => put(null), all: data.cases, cases, data, act, toast, tell }}>{children}</C.Provider>;
}
