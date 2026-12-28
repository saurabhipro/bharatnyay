import { useEffect, type ComponentType } from 'react';
import { useRouter } from '../lib/router';
import { CASE_QUEUES, CasePage, Cases } from './Cases';
import { Dashboard } from './Dashboard';
import { Frame, mayOpen, Panel, B } from './kit';
import { MASTERS } from './data';
import { Billing, Hearings, InvoicePage, Invoices, Jobs, Masters, Vault } from './Pages';
import { Forgot, Login, MyCase, Reset, Respond } from './Public';
import { DeskProvider, useDesk } from './store';
import './icons.css';
import './desk.css';

const PAGES: Record<string, ComponentType> = { '/desk': Dashboard, '/desk/cases': Cases, '/desk/hearings': Hearings, '/desk/vault': Vault, '/desk/billing': Billing, '/desk/invoices': Invoices, '/desk/jobs': Jobs };
function find(path: string): React.ReactNode {
  const P = PAGES[path], [, a, id] = path.match(/^\/desk\/(\w+)\/(\w+)$/) ?? [];
  if (P) return <P key={path} />;
  if (a === 'cases') return <CasePage key={id} id={id} />; if (a === 'invoices') return <InvoicePage key={id} n={id} />; if (a === 'masters' && MASTERS[id]) return <Masters key={id} k={id} />;
  if (a === 'queue') return CASE_QUEUES[id] ? <Cases key={id} queue={id} /> : ['today', 'status', 'arbitrator'].includes(id) ? <Hearings key={id} queue={id} /> : null;
  return /^\/my-case(\/(documents|hearings|claim|rights))?$/.test(path) ? <MyCase tab={path.split('/')[2] ?? ''} /> : null;
}
function Pages() {
  const { path, go } = useRouter(), { me, ready } = useDesk(), open = path.startsWith('/login') || /^\/bn\/respond(\/|$)/.test(path);
  useEffect(() => { if (ready && !open && !me) go('/login'); }, [open, me, go, ready]);
  if (path === '/bn/respond' || path.startsWith('/bn/respond/')) return <Respond token={path.split('/')[3] ?? ''} />; if (path.startsWith('/login/reset/')) return <Reset token={path.split('/')[3]} />; if (path === '/login/forgot') return <Forgot />; if (path === '/login') return <Login />;
  if (!ready) return <main className="dk dk-wait" role="status">Opening your workspace…</main>; if (!me) return null;
  const page = mayOpen(path, me.role) && find(path);
  return <Frame>{page || <><Panel title="This page is not available to you" /><div className="dk-empty"><p>Your role, {me.title}, does not include it, or the page does not exist.</p><B to={me.role === 'borrower' ? '/my-case' : '/desk'}>Go to your home page</B></div></>}</Frame>;
}
export default () => <DeskProvider><Pages /></DeskProvider>;
