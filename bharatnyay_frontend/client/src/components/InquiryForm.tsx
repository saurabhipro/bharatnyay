import { useState } from 'react';
import { COMPANY } from '../content/site';
import { sendInquiry, validEmail } from '../lib/api';
import { useRouter } from '../lib/router';

const TOPICS = ['File a dispute', 'Book a discovery call', 'Platform architecture', 'Neutrality policy', 'Deployment', 'Clause workshop'];
const RULES: Record<string, (v: string) => string> = {
  name: v => (v.trim().length > 1 ? '' : 'Enter your name.'), email: v => (validEmail(v) ? '' : 'Enter an email address like name@company.in.'),
  phone: v => (!v.trim() || /^[+\d][\d\s-]{7,15}$/.test(v.trim()) ? '' : 'Enter a phone number with digits only, or leave it blank.'), message: v => (v.trim().length > 9 ? '' : 'Tell us a little more, at least 10 characters.'),
};
export function InquiryForm() {
  const [v, set] = useState<Record<string, string>>({ name: '', phone: '', email: '', organisation: '', subject: TOPICS[0], message: '' }), [seen, see] = useState<Record<string, boolean>>({}), [busy, setBusy] = useState(false), [out, setOut] = useState<'' | 'preview' | 'failed'>(''), { go } = useRouter();
  const err = (n: string) => (seen[n] && RULES[n] ? RULES[n](v[n]) : '');
  const mailto = `mailto:${COMPANY.support}?subject=${encodeURIComponent(v.subject)}&body=${encodeURIComponent(`${v.message}\n\n${v.name}\n${v.organisation}\n${v.phone}`)}`;
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault(); see({ name: true, email: true, phone: true, message: true }); const bad = Object.keys(RULES).find(n => RULES[n](v[n])); if (bad) return (e.currentTarget.elements.namedItem(bad) as HTMLElement).focus();
    setBusy(true); const r = await sendInquiry(v); setBusy(false); if (r === 'sent') go('/contactus-thank-you'); else setOut(r);
  };
  const field = (n: string, label: string, req: boolean, p: React.InputHTMLAttributes<HTMLInputElement> = {}) => <div className="f"><label htmlFor={'i-' + n}>{label}{req ? <i> *</i> : <small>Optional</small>}</label><input id={'i-' + n} name={n} value={v[n]} required={req} aria-invalid={!!err(n)} aria-describedby={'e-' + n} onChange={e => set({ ...v, [n]: e.target.value })} onBlur={() => v[n] && see({ ...seen, [n]: true })} {...p} /><p id={'e-' + n} className="bad">{err(n)}</p></div>;
  return <form className="inq" onSubmit={submit} noValidate>
    <fieldset><legend>Subject</legend><div className="pills">{TOPICS.map(t => <label key={t}><input type="radio" name="subject" checked={v.subject === t} onChange={() => set({ ...v, subject: t })} /><span>{t}</span></label>)}</div></fieldset>
    <div className="f2">{field('name', 'Name', true, { autoComplete: 'name' })}{field('email', 'Email', true, { type: 'email', autoComplete: 'email' })}{field('phone', 'Phone', false, { type: 'tel', autoComplete: 'tel' })}{field('organisation', 'Organisation', false, { autoComplete: 'organization' })}</div>
    <div className="f"><label htmlFor="i-message">Message<i> *</i></label><textarea id="i-message" name="message" rows={5} value={v.message} aria-invalid={!!err('message')} aria-describedby="e-message" onChange={e => set({ ...v, message: e.target.value })} onBlur={() => v.message && see({ ...seen, message: true })} /><p id="e-message" className="bad">{err('message')}</p></div>
    <div className="send"><button type="submit" className="btn solid" disabled={busy}>{busy ? 'Sending' : 'Send message'}<span aria-hidden>↗</span></button><p role="status">{out === 'preview' ? <>Your message is complete. This is a design preview, so nothing was sent. On the live site it goes to our team.</> : out === 'failed' ? <>The message could not be sent. <a className="lnk" href={mailto}>Send it by email instead</a>.</> : <>Or write to <a className="lnk" href={`mailto:${COMPANY.support}`}>{COMPANY.support}</a></>}</p></div>
  </form>;
}
