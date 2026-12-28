import { useState } from 'react';
import { COMPANY, LEGAL } from '../content/site';
import { subscribe, validEmail } from '../lib/api';
import { Link } from '../lib/router';
import { Brand } from './Header';

/* A quiet footer: the page fades to walnut, then one brass hairline, the mark, one row of links, a small newsletter field and the legal line. */
const LINKS = [['/features', 'Features'], ['/how-it-works', 'How it works'], ['/odr/what-is', 'What is ODR?'], ['/odr/arbitration', 'Arbitration rules'], ['/odr/mediation', 'Mediation rules'], ['/odr/model-clause', 'Model clause'], ['/about', 'About'], ['/login', 'Workspace login']];
export function Footer() {
  const [mail, setMail] = useState(''), [msg, setMsg] = useState<{ bad: boolean; t: string } | null>(null);
  const submit = async (e: React.FormEvent) => { e.preventDefault(); if (!validEmail(mail)) return setMsg({ bad: true, t: 'Enter an email address like name@company.in.' }); const r = await subscribe(mail); setMsg(r === 'sent' ? { bad: false, t: 'You are subscribed.' } : r === 'preview' ? { bad: false, t: 'Address looks good. This preview does not subscribe anyone yet.' } : { bad: true, t: `Could not subscribe just now. Write to ${COMPANY.support}.` }); };
  return <footer className="foot"><div className="wrap">
    <div className="foot-c"><Brand /><nav aria-label="Footer">{LINKS.map(([to, l]) => <Link key={to} to={to}>{l}</Link>)}</nav></div>
    <div className="foot-m"><form onSubmit={submit} noValidate><label htmlFor="nl">Newsletter</label><div className="nl"><input id="nl" type="email" autoComplete="email" placeholder="name@company.in" value={mail} onChange={e => setMail(e.target.value)} aria-invalid={!!msg?.bad} aria-describedby="nl-m" /><button type="submit" aria-label="Subscribe">→</button></div></form><p id="nl-m" role="status" className={msg?.bad ? 'bad' : ''}>{msg?.t}</p></div>
    <div className="foot-b"><p>© 2026 {COMPANY.legal} · CIN {COMPANY.cin} · {COMPANY.office}</p><p><a href={`mailto:${COMPANY.support}`}>{COMPANY.support}</a>{LEGAL.map(l => <Link key={l.to} to={l.to}>{l.label}</Link>)}</p></div>
  </div></footer>;
}
