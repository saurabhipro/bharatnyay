import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Modal, B } from './kit';
import { hydrate, LENDERS, type Busy, type Case, type Data, type Lists, type Person, type Rec } from './data';
import { C, type Acts, type Answer, type Ctx, type Report } from './store';

/*
 * The workspace on real data. Calls go to /api/v1 on this site's own address and the server of this app passes them to
 * Sulhe, so the sign-in cookie stays here. Sulhe decides what a person may see and do; these pages only show the answer.
 */
type Reply = Partial<Data> & Partial<{ me: Person; busy: Busy[]; masters: Record<string, Rec[]>; lists: Lists; tell: string; error: string; link: string; report: Report }>;
const EMPTY: Data = { cases: [], invoices: [], jobs: [], packs: [] };
async function call(at: string, body?: object | File): Promise<Reply & { status: number }> {
  try {
    const raw = body instanceof File, r = await fetch(`/api/v1/${at}`, body === undefined ? {} : { method: 'POST', headers: { 'x-bn': '1', 'Content-Type': raw ? 'application/octet-stream' : 'application/json' }, body: raw ? body : JSON.stringify(body) }), j = (await r.json().catch(() => ({}))) as Reply;
    return { ...j, error: r.ok ? undefined : j.error ?? 'Something went wrong. Please try again.', status: r.status };
  } catch { return { error: 'There is no connection to the server. Please try again.', status: 0 }; }
}
export default function Live({ children }: { children: ReactNode }) {
  const [me, setMe] = useState<Person | null>(null), [ready, setReady] = useState(false), [data, set] = useState<Data>(EMPTY), [busy, setBusy] = useState<Busy[]>([]), [masters, setMasters] = useState<Record<string, Rec[]>>({}), [can, setCan] = useState({ mail: false, sms: false }), [firms, setFirms] = useState<string[]>([]), [toast, setToast] = useState(''), [link, setLink] = useState(''), timer = useRef(0), fresh = useRef(0);
  const tell = useCallback((t: string) => { setToast(t); clearTimeout(timer.current); timer.current = window.setTimeout(() => setToast(''), Math.max(4200, t.length * 70)); }, []);
  const clear = useCallback(() => { setMe(null); set(EMPTY); setMasters({}); setBusy([]); }, []);
  /* `all` is a first load; otherwise the answer holds only what changed */
  const take = useCallback((r: Reply, all = false) => {
    if (r.lists) { hydrate(r.lists); setCan(r.lists.can); if (all) setFirms(f => (f.length && f.every(x => LENDERS.includes(x)) ? f : [...LENDERS])); else setFirms(f => [...f, ...LENDERS.filter(l => !f.includes(l))].filter(l => LENDERS.includes(l))); }
    if (r.me) setMe(r.me); if (r.busy) setBusy(r.busy); if (r.masters) setMasters(r.masters);
    set(d => { const got = new Map((r.cases ?? []).map(c => [c.id, c])), keep = (n: Case, o?: Case) => (!n.full && o?.full ? { ...n, activity: o.activity, full: true } : n); return { cases: all ? (r.cases ?? []).map(c => keep(c, d.cases.find(o => o.id === c.id))) : [...d.cases.map(c => { const n = got.get(c.id); got.delete(c.id); return n ? keep(n, c) : c; }), ...got.values()], invoices: r.invoices ?? d.invoices, jobs: r.jobs ?? d.jobs, packs: r.packs ?? d.packs }; });
  }, []);
  const refresh = useCallback(async () => { fresh.current = Date.now(); const r = await call('state'); if (r.status === 401) clear(); else if (r.error) tell(r.error); else take(r, true); setReady(true); }, [clear, take, tell]);
  const send = useCallback(async (at: string, body: object | File) => { const r = await call(at, body); if (r.status === 401) { clear(); return r; } if (r.error) { tell(r.error); if (r.status === 409 || r.status === 404) refresh(); return r; } take(r); if (r.tell) tell(r.tell); if (r.link) setLink(r.link); return r; }, [clear, refresh, take, tell]);
  useEffect(() => { refresh(); const f = () => { if (!document.hidden && Date.now() - fresh.current > 60_000) refresh(); }; document.addEventListener('visibilitychange', f); return () => document.removeEventListener('visibilitychange', f); }, [refresh]);
  /* while packs are being built, look again every two seconds */
  const working = data.jobs.some(j => j.state === 'Running' || j.state === 'Queued'); useEffect(() => { if (!working) return; const t = setInterval(async () => { const r = await call('jobs'); if (!r.error) take(r); }, 2000); return () => clearInterval(t); }, [working, take]);
  const act = useMemo<Acts>(() => {
    const go = (n: string, b: object) => { void send(`act/${n}`, b); };
    return {
      move: (ids, opts = []) => go('move', { ids, mail: opts.includes('Send email to borrower') }), post: (id, code, p) => go('post', { items: [{ ...p, id, code }] }), posts: items => go('post', { items }), book: (id, n, date, slot, arbitrator, link) => go('book', { id, n, date, slot, arbitrator, link }), link: id => go('link', { id }), code: (id, n) => go('code', { id, n }),
      held: (id, n, title, note) => go('held', { id, n, title, note }), sign: (id, note) => go('sign', { id, note }), say: (id, text, kind = 'note') => go('say', { id, text, kind }), set: (id, p) => { const [field, value] = Object.entries(p)[0]; go('set', { id, field, value }); }, todo: (id, t) => go('todo', { id, ...t }), done: (id, todo, how) => go('done', { id, todo, how }), reply: (id, n, text) => go('reply', { id, n, text }),
      master: (key, i, row) => { const id = i === null ? null : masters[key]?.[i]?.id; if (i === null || id) go('master', { key, id, row }); }, invite: async user => { const r = await call('invite', { id: user }); r.error ? tell(r.error) : setLink(r.link ?? ''); }, invoice: charges => go('invoice', { charges }), pay: numbers => go('pay', { numbers }), pack: batch => go('pack', { batch }), assign: (id, p) => go('assign', { id, ...p }),
    };
  }, [send, masters, tell]);
  const load = useCallback((id: string) => { call(`cases/${id}`).then(r => { if (!r.error) take(r); }); }, [take]);
  const ask = useCallback(async (at: string, body?: object): Promise<Answer> => { const r = await call(at, body); if (r.status === 401) clear(); if (!r.error && r.cases) take(r); return { error: r.error, tell: r.tell }; }, [clear, take]);
  const enter = useCallback(async (at: string, body: object) => { const r = await call(at, body); if (r.error) return r.error; fresh.current = Date.now(); take(r, true); return ''; }, [take]);
  const cases = useMemo(() => (me && me.role !== 'lender' && me.role !== 'borrower' && me.role !== 'arbitrator' ? data.cases.filter(c => firms.includes(c.lender)) : data.cases), [data.cases, me, firms]);
  const value: Ctx = { ready, busy, can, load, refresh, enter, ask, upload: (id, f) => { void send(`award/${id}`, f); }, sheet: async (kind, f, lender, save) => (await (save ? send : call)(`import/${kind}?save=${save ? 1 : 0}&lender=${encodeURIComponent(lender)}`, f).then(r => { if (r.error && !save) tell(r.error); return r; })).report ?? null, firms, setFirms, masters, me, signIn: () => {}, signOut: () => { void call('auth/logout', {}); clear(); }, all: data.cases, cases, data, act, toast, tell };
  return <C.Provider value={value}>{children}{link && <Modal title="Password link" onClose={() => setLink('')}><p>Give this link to the person. They choose their own password with it. It works once, for 72 hours.</p><label className="dk-pick">Link<input readOnly value={link} onFocus={e => e.target.select()} /></label><footer><B onClick={() => setLink('')}>Close</B><B kind="pri" i="files-o" onClick={() => { navigator.clipboard?.writeText(link).then(() => tell('Link copied'), () => tell('Copy the link by hand')); }}>Copy link</B></footer></Modal>}</C.Provider>;
}
