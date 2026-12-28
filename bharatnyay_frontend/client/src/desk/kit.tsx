import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Link, useRouter } from '../lib/router';
import { at, billed, LENDERS, MASTERS, parse, short, showDay, SLOTS, STAGES, TODAY, type Case, type Role, type Stage } from './data';
import { useDesk } from './store';

export const I = ({ n, c = '' }: { n: string; c?: string }) => <i className={`fa fa-${n} ${c}`} aria-hidden />;
export const initials = (s: string) => s.split(' ').map(w => w[0]).slice(0, 2).join('');
export const TONE: Record<Stage, string> = { commencement: '#55627a', notice_1: '#2257df', notice_2: '#0b76b5', notice_3: '#0b7a75', hearing_1: '#6d45c9', hearing_2: '#9a3cae', hearing_3: '#bb3270', award: '#1c7a45' };
export const STAGE_ICON: Record<Stage, string> = { commencement: 'flag-o', notice_1: 'envelope-o', notice_2: 'envelope', notice_3: 'envelope-open-o', hearing_1: 'gavel', hearing_2: 'video-camera', hearing_3: 'balance-scale', award: 'trophy' };
export const tone = (s: Stage) => ({ '--t': TONE[s] }) as CSSProperties;

/* Odoo's menu tree, with the same groups and the same roles */
type Item = { to?: string; l: string; i: string; r: Role[]; kids?: Item[] };
const ALL: Role[] = ['admin', 'case_manager', 'arbitrator', 'lender'], STAFF: Role[] = ['admin', 'case_manager'], ADMIN: Role[] = ['admin'], WORK: Role[] = ['admin', 'case_manager', 'arbitrator'];
export const NAV: Item[] = [
  { to: '/desk', l: 'Dashboard', i: 'tachometer', r: ALL }, { to: '/desk/cases', l: 'Cases', i: 'briefcase', r: ALL }, { to: '/desk/hearings', l: 'Hearings', i: 'video-camera', r: ALL }, { to: '/desk/vault', l: 'Case Vault', i: 'archive', r: STAFF },
  { l: 'Workflow queues', i: 'tasks', r: WORK, kids: [{ to: '/desk/queue/notice', l: 'Notice', i: 'envelope-o', r: STAFF }, { to: '/desk/queue/today', l: "Today's hearings", i: 'calendar-check-o', r: WORK }, { to: '/desk/queue/status', l: 'Hearing status', i: 'history', r: WORK }, { to: '/desk/queue/arbitrator', l: 'Arbitrator appointed', i: 'gavel', r: STAFF }, { to: '/desk/queue/award', l: 'Award', i: 'trophy', r: WORK }] },
  { l: 'Billing', i: 'money', r: ['admin', 'lender'], kids: [{ to: '/desk/billing', l: 'Unbilled charges', i: 'clock-o', r: ADMIN }, { to: '/desk/invoices', l: 'All customer invoices', i: 'file-text-o', r: ['admin', 'lender'] }, { to: '/desk/masters/products', l: 'Products', i: 'cube', r: ADMIN }] },
  { to: '/desk/jobs', l: 'Background processes', i: 'cogs', r: ADMIN },
  { l: 'Masters', i: 'database', r: ADMIN, kids: Object.entries(MASTERS).filter(([k]) => k !== 'products').map(([k, m]) => ({ to: `/desk/masters/${k}`, l: m.title, i: m.icon, r: ADMIN })) },
];
const MINE: Item[] = [{ to: '/my-case', l: 'My case', i: 'briefcase', r: ['borrower'] }, { to: '/my-case/documents', l: 'Documents', i: 'files-o', r: ['borrower'] }, { to: '/my-case/hearings', l: 'Hearings', i: 'video-camera', r: ['borrower'] }, { to: '/my-case/claim', l: 'The claim', i: 'money', r: ['borrower'] }, { to: '/my-case/rights', l: 'Your rights', i: 'balance-scale', r: ['borrower'] }];
const flat = (a: Item[]): Item[] => a.flatMap(x => (x.kids ? flat(x.kids) : [x])), hit = (path: string, to: string) => path === to || (to !== '/desk' && to !== '/my-case' && path.startsWith(to + '/'));
export const mayOpen = (path: string, r: Role) => !!flat(r === 'borrower' ? MINE : NAV).find(x => hit(path, x.to!))?.r.includes(r);

/* a button that opens a menu under it; closes on outside click, Escape or choice */
export function Drop({ label, children, cls = 'dk-b', title, right, wide }: { label: ReactNode; children: (close: () => void) => ReactNode; cls?: string; title?: string; right?: boolean; wide?: boolean }) {
  const [on, set] = useState(false), box = useRef<HTMLDivElement>(null);
  useEffect(() => { if (!on) return; const f = (e: Event) => { if (e instanceof KeyboardEvent ? e.key === 'Escape' : !box.current?.contains(e.target as Node)) set(false); }; addEventListener('pointerdown', f); addEventListener('keydown', f); return () => { removeEventListener('pointerdown', f); removeEventListener('keydown', f); }; }, [on]);
  return <div className="dk-drop-w" ref={box}><button type="button" className={cls} aria-expanded={on} aria-label={title} title={title} onClick={() => set(v => !v)}>{label}</button>{on && <div className={`dk-menu${right ? ' r' : ''}${wide ? ' w' : ''}`}>{children(() => set(false))}</div>}</div>;
}
export const Mi = ({ i, children, on, onClick, to, sub }: { i?: string; children: ReactNode; on?: boolean; onClick?: () => void; to?: string; sub?: ReactNode }) => { const b = <>{on !== undefined ? <span className="ck">{on && <I n="check" />}</span> : i && <I n={i} />}<span>{children}{sub && <small>{sub}</small>}</span></>; return to ? <Link className="dk-mi" to={to} onClick={onClick}>{b}</Link> : <button type="button" className="dk-mi" aria-pressed={on} onClick={onClick}>{b}</button>; };

export function Frame({ children }: { children: ReactNode }) {
  const { me, signOut, toast, cases, firms, setFirms } = useDesk(), { path, go } = useRouter(), [open, setOpen] = useState(false), [mini, setMini] = useState(false), nav = me?.role === 'borrower' ? MINE : NAV, [exp, setExp] = useState<string[]>([]), [q, setQ] = useState('');
  useEffect(() => { setOpen(false); setQ(''); const g = nav.find(n => n.kids?.some(k => hit(path, k.to!))); if (g) setExp(e => (e.includes(g.l) ? e : [...e, g.l])); }, [path, nav]);
  if (!me) return null;
  const today = cases.flatMap(c => c.hearings.filter(h => h.date === TODAY && !h.held).map(h => ({ c, h }))).sort((a, b) => a.h.slot - b.h.slot), todos = cases.flatMap(c => c.todos.map(t => ({ c, t }))).sort((a, b) => a.t.due.localeCompare(b.t.due)), due = todos.filter(x => x.t.due <= TODAY), found = q.trim().length > 1 ? cases.filter(c => `${c.caseNumber} ${c.loanNumber} ${c.customer}`.toLowerCase().includes(q.trim().toLowerCase())).slice(0, 7) : [], casePath = (c: Case) => (me.role === 'borrower' ? '/my-case' : `/desk/cases/${c.id}`);
  const row = (x: Item) => <Link key={x.to} to={x.to!} className={hit(path, x.to!) ? 'on' : ''} title={x.l}><I n={x.i} /><span>{x.l}</span></Link>;
  return <div className={`dk dk-app${mini ? ' mini' : ''}${open ? ' open' : ''}`}><aside className="dk-side"><Link to={me.role === 'borrower' ? '/my-case' : '/desk'} className="dk-brand"><i>BN</i><span>BharatNyay</span></Link>
    <nav aria-label="Workspace">{nav.filter(n => n.r.includes(me.role)).map(n => (n.kids ? <div key={n.l} className="grp"><button type="button" aria-expanded={exp.includes(n.l)} title={n.l} onClick={() => { setMini(false); setExp(e => (e.includes(n.l) && !mini ? e.filter(x => x !== n.l) : [...e, n.l])); }}><I n={n.i} /><span>{n.l}</span><I n={exp.includes(n.l) ? 'angle-down' : 'angle-right'} c="car" /></button>{exp.includes(n.l) && <div className="kids">{n.kids.filter(k => k.r.includes(me.role)).map(row)}</div>}</div> : row(n)))}</nav>
    {__PREVIEW__ && <p>Design preview with invented cases. Changes last until you reload.</p>}</aside><button type="button" className="dk-veil" aria-label="Close menu" onClick={() => setOpen(false)} />
    <div className="dk-col"><header className="dk-bar"><button type="button" className="ico" aria-label="Menu" onClick={() => (innerWidth < 1000 ? setOpen(v => !v) : setMini(v => !v))}><I n="bars" /></button>
      {me.role !== 'borrower' ? <div className="dk-find"><I n="search" /><input type="search" aria-label="Find a case" placeholder="Find a case" value={q} onChange={e => setQ(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && found[0]) go(casePath(found[0])); if (e.key === 'Escape') setQ(''); }} />{q.trim().length > 1 && <div className="dk-menu">{found.length ? found.map(c => <Mi key={c.id} i="briefcase" to={casePath(c)} sub={`${c.caseNumber}, loan ${c.loanNumber}`}>{c.customer}</Mi>) : <p className="dk-none">No case found.</p>}</div>}</div> : <span className="dk-grow" />}
      <div className="dk-tray">
        <Drop cls="ico" right title={`Today's hearings: ${today.length}`} label={<><I n="video-camera" />{today.length > 0 && <em>{today.length}</em>}</>}>{close => <><h3>Today’s hearings</h3>{today.length ? today.slice(0, 6).map(({ c, h }) => <Mi key={c.id} i="gavel" to={casePath(c)} onClick={close} sub={`${SLOTS[h.slot]}, Hearing ${h.n}`}>{c.customer}</Mi>) : <p className="dk-none">None today.</p>}</>}</Drop>
        {me.role !== 'borrower' && me.role !== 'lender' && <Drop cls="ico" right title={`Activities due: ${due.length}`} label={<><I n="clock-o" />{due.length > 0 && <em>{due.length}</em>}</>}>{close => <><h3>Activities</h3>{todos.length ? todos.slice(0, 7).map(({ c, t }) => <Mi key={t.id} i={TODO_ICON[t.type]} to={casePath(c)} onClick={close} sub={<><b className={t.due < TODAY ? 'bad' : t.due === TODAY ? 'warn' : 'ok'}>{dueText(t.due)}</b>, {c.caseNumber}</>}>{t.text}</Mi>) : <p className="dk-none">Nothing planned.</p>}</>}</Drop>}
        {(me.role === 'admin' || me.role === 'case_manager') && <Drop cls="dk-co" right title="Switch lender" label={<><I n="building-o" /><span>{firms.length === LENDERS.length ? 'All lenders' : firms.length === 1 ? firms[0] : `${firms.length} lenders`}</span><I n="caret-down" /></>}>{() => <><h3>Lenders</h3>{LENDERS.map(l => <Mi key={l} on={firms.includes(l)} onClick={() => { const n = firms.includes(l) ? firms.filter(x => x !== l) : [...firms, l]; setFirms(n.length ? n : [l]); }}>{l}</Mi>)}{firms.length < LENDERS.length && <button type="button" className="dk-lnk" onClick={() => setFirms([...LENDERS])}>Show all lenders</button>}</>}</Drop>}
        <Drop cls="dk-user" right title={`Account: ${me.name}`} label={<><b>{initials(me.name)}</b><span>{me.name}<small>{me.title}</small></span></>}>{() => <><h3>{me.name}</h3><p className="dk-none">{me.email}</p>{__PREVIEW__ && <Mi i="exchange" onClick={() => { signOut(); go('/login'); }}>Change sample account</Mi>}<Mi i="globe" to="/">Public website</Mi><Mi i="sign-out" onClick={() => { signOut(); go('/login'); }}>Log out</Mi></>}</Drop></div></header>
      <main className="dk-main">{children}</main></div><div className={`dk-toast${toast ? ' on' : ''}`} role="status">{toast}</div></div>;
}
export const TODO_ICON: Record<string, string> = { 'To-do': 'check', Call: 'phone', Email: 'envelope', Meeting: 'users' };
export const dueText = (d: string) => { const n = Math.round((parse(d).getTime() - parse(TODAY).getTime()) / 864e5); return n < -1 ? `${-n} days overdue` : n === -1 ? 'Yesterday' : !n ? 'Today' : n === 1 ? 'Tomorrow' : `Due in ${n} days`; };

/* control panel: breadcrumb and title on the left, options in the middle, pager and views on the right */
export const Panel = ({ crumbs, title, lead, mid, right, children }: { crumbs?: [string, string][]; title: ReactNode; lead?: ReactNode; mid?: ReactNode; right?: ReactNode; children?: ReactNode }) => <div className="dk-panel"><div className="dk-cp"><div className="l">{lead}<div>{crumbs && <p className="dk-crumb">{crumbs.map(([to, l]) => <Link key={to} to={to}>{l}</Link>)}</p>}<h1>{title}</h1></div></div>{mid && <div className="m">{mid}</div>}{right && <div className="r">{right}</div>}</div>{children}</div>;
export const B = ({ children, onClick, kind = '', disabled, type = 'button', to, i, title }: { children?: ReactNode; onClick?: () => void; kind?: '' | 'pri' | 'txt' | 'grn'; disabled?: boolean; type?: 'button' | 'submit'; to?: string; i?: string; title?: string }) => { const c = <>{i && <I n={i} />}{children}</>; return to ? <Link to={to} title={title} className={`dk-b ${kind}`}>{c}</Link> : <button type={type} title={title} aria-label={children ? undefined : title} className={`dk-b ${kind}`} onClick={onClick} disabled={disabled}>{c}</button>; };
export type Mark = 'ok' | 'wait' | 'bad' | 'off' | 'info';
export const Tag = ({ s, children }: { s: Mark; children: ReactNode }) => <span className={`dk-tag ${s}`}><I n={{ ok: 'check-circle', wait: 'clock-o', bad: 'exclamation-circle', off: 'circle-o', info: 'info-circle' }[s]} />{children}</span>;
export const postTag = (s: string) => <Tag s={!s ? 'off' : billed(s) ? 'ok' : s === 'Returned undelivered' ? 'bad' : 'wait'}>{s || 'Not dispatched'}</Tag>;
export const StagePill = ({ s }: { s: Stage }) => <span className="dk-stage" style={tone(s)}><I n={STAGE_ICON[s]} />{STAGES[at(s)].name}</span>;
export const Who = ({ n }: { n: string }) => (n ? <span className="dk-who"><b aria-hidden>{initials(n)}</b>{n}</span> : <span className="dk-mute">Not set</span>);
export const Pick = ({ label, value, set, items, all }: { label: string; value: string; set: (v: string) => void; items: readonly string[]; all?: string }) => <label className="dk-pick">{label}<select value={value} onChange={e => set(e.target.value)}>{all && <option value="">{all}</option>}{items.map(i => <option key={i}>{i}</option>)}</select></label>;
export const count = <T,>(a: T[], f: (x: T) => string) => [...a.reduce((m, x) => m.set(f(x), (m.get(f(x)) ?? 0) + 1), new Map<string, number>())].sort((x, y) => y[1] - x[1]) as [string, number][];
export const unbilled = (c: Case) => c.charges.filter(x => !x.invoice);
export const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
export const ageing = (c: Case) => Math.round((parse(TODAY).getTime() - parse(c.entered).getTime()) / 864e5);
export const late = (c: Case) => c.milestone !== 'award' && STAGES[at(c.milestone)].days > 0 && ageing(c) > STAGES[at(c.milestone)].days;
export const lakh = short, when = (d: string) => (d === TODAY ? 'Today' : showDay(d)), plural = (n: number, w: string) => `${n} ${n === 1 ? w : w + 's'}`;

export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const r = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = r.current!; d.showModal(); return () => d.close(); }, []);
  return createPortal(<dialog ref={r} className={`dk dk-dlg${wide ? ' wide' : ''}`} aria-label={title} onCancel={e => { e.preventDefault(); onClose(); }} onPointerDown={e => e.target === r.current && onClose()}><div><header><h2>{title}</h2><button type="button" onClick={onClose} aria-label="Close"><I n="times" /></button></header>{children}</div></dialog>, document.body);
}
/* the live build saves a CSV file, which Excel opens. The preview cannot save files, so it shows the rows as text */
const saveCsv = (t: string) => { const u = URL.createObjectURL(new Blob(['\uFEFF' + t], { type: 'text/csv;charset=utf-8' })), a = document.createElement('a'); a.href = u; a.download = `bharatnyay-${TODAY}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(u), 5000); };
export function Csv({ head, rows, onClose }: { head: string[]; rows: (string | number)[][]; onClose: () => void }) {
  const [ok, set] = useState(false), box = useRef<HTMLTextAreaElement>(null), t = [head, ...rows].map(r => r.map(v => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : typeof v === 'string' && /^[=+\-@\t]/.test(v) ? `'${v}` : v)).join(',')).join('\n');
  return <Modal wide title="Export" onClose={onClose}><p>{plural(rows.length, 'row')}, {head.length} columns.{__PREVIEW__ && ' The live system saves this as a file that Excel opens.'}</p><textarea ref={box} readOnly rows={12} className="dk-csv" aria-label="Exported rows" value={t} /><footer><B onClick={onClose}>Close</B>{!__PREVIEW__ && <B kind="pri" i="download" onClick={() => saveCsv(t)}>Download CSV</B>}<B kind={__PREVIEW__ ? 'pri' : ''} i={ok ? 'check' : 'files-o'} onClick={() => { box.current!.select(); try { document.execCommand('copy'); set(true); } catch { /* the text stays selected for copying by hand */ } }}>{ok ? 'Copied' : 'Copy rows'}</B></footer></Modal>;
}
