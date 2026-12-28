import { useMemo, useState } from 'react';
import arb from '../content/odr_rules_arbitration.json';
import med from '../content/odr_rules_mediation.json';
import { Page } from '../components/Page';
import { Btn, Next } from '../components/ui';
import { asset } from '../lib/util';
import { useRouter } from '../lib/router';
import { scrollToEl } from '../lib/scroll';

type Clause = { num: string; term: string; text: string; sub: boolean };
type Book = { label: string; title: string; sopTitle: string; lead: string; inForce: string; chapters: { id: string; roman: string; short: string; title: string; rules: { n: number; title: string; tag: string; clauses: Clause[] }[] }[] };
const Hit = ({ t, q }: { t: string; q: string }) => { if (!q) return <>{t}</>; const o: React.ReactNode[] = []; let i = 0, k = t.toLowerCase().indexOf(q); while (k >= 0) { o.push(t.slice(i, k), <mark key={k}>{t.slice(k, k + q.length)}</mark>); i = k + q.length; k = t.toLowerCase().indexOf(q, i); } o.push(t.slice(i)); return <>{o}</>; };

export default function Rules() {
  const { path } = useRouter(), isArb = path === '/odr/arbitration', B = (isArb ? arb : med) as unknown as Book, [ch, setCh] = useState(0), [find, setFind] = useState(''), q = find.trim().toLowerCase().length > 1 ? find.trim().toLowerCase() : '';
  const C = B.chapters[ch], total = B.chapters.reduce((a, c) => a + c.rules.length, 0);
  const shown = useMemo(() => (q ? B.chapters.flatMap(c => c.rules.map(r => ({ ...r, c: c.roman, clauses: r.title.toLowerCase().includes(q) ? r.clauses : r.clauses.filter(k => (k.term + ' ' + k.text).toLowerCase().includes(q)) }))).filter(r => r.clauses.length) : C.rules.map(r => ({ ...r, c: C.roman }))), [B, C, q]);
  const pick = (i: number) => { setCh(i); setFind(''); scrollToEl(document.getElementById('reader')); };
  return <Page short model={<img className="model" src={asset(`model/n${isArb ? '06' : '13'}.webp`)} alt="" />} eye={`SOP 2026 · In force from ${B.inForce}`} h={B.title} lead={B.lead} aside={<dl className="nums mini"><div><dd>{B.chapters.length}</dd><dt>chapters</dt></div><div><dd>{total}</dd><dt>rules</dt></div><div><dd>100%</dd><dt>on the Portal</dt></div></dl>}>
    <div className="reader wrap" id="reader">
      <aside className="toc"><label htmlFor="find">Find in these rules</label><input id="find" type="search" value={find} placeholder="e.g. notice, fees, award" onChange={e => setFind(e.target.value)} /><p role="status" className="cnt">{q ? `${shown.length} of ${total} rules mention this` : B.sopTitle}</p>
        <nav aria-label="Chapters">{B.chapters.map((c, i) => <button key={c.id} type="button" aria-current={!q && i === ch ? 'true' : undefined} onClick={() => pick(i)}><b>{c.roman}</b>{c.short}<span>{c.rules.length}</span></button>)}</nav>
        {!__PREVIEW__ && <Btn kind="text" icon="↓" href={asset(`files/bharatnyay-${isArb ? 'arbitration' : 'mediation-conciliation'}-sop-2026.pdf`)}>Download the PDF</Btn>}</aside>
      <section className="rules"><header><p className="eye">{q ? 'Search results' : `Chapter ${C.roman}`}</p><h2>{q ? `“${find.trim()}”` : C.title}</h2>{!q && <nav className="inch" aria-label="In this chapter">{C.rules.map(r => <button key={r.n} type="button" onClick={() => scrollToEl(document.getElementById('rule-' + r.n))}>{r.n}. {r.title}</button>)}</nav>}</header>
        {q && !shown.length && <p className="lede">No rule mentions “{find.trim()}”. Try a shorter word.</p>}
        {shown.map(r => <article key={r.n} id={'rule-' + r.n}><h3><b>{r.n}</b><span>{r.title}{r.tag && <small>{r.tag}</small>}</span>{q && <em>Chapter {r.c}</em>}</h3><ol>{r.clauses.map((k, i) => <li key={k.num + i} className={k.sub ? 'sub-c' : ''}><span>{k.num}</span><p>{k.term && <strong><Hit t={k.term} q={q} /> </strong>}<Hit t={k.text} q={q} /></p></li>)}</ol></article>)}
        {!q && <footer>{ch > 0 ? <button type="button" onClick={() => pick(ch - 1)}>← Chapter {B.chapters[ch - 1].roman}<span>{B.chapters[ch - 1].title}</span></button> : <i />}{ch < B.chapters.length - 1 ? <button type="button" onClick={() => pick(ch + 1)}>Chapter {B.chapters[ch + 1].roman} →<span>{B.chapters[ch + 1].title}</span></button> : <i />}</footer>}</section>
    </div>
    <Next h={`Also read: ${((isArb ? med : arb) as unknown as Book).title}`}><Btn to={isArb ? '/odr/mediation' : '/odr/arbitration'}>Open the rules</Btn><Btn kind="text" to="/odr/model-clause">Model clause</Btn></Next>
  </Page>;
}
