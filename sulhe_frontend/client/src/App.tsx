import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { BOOK, FIRM, words, type Copy, type Lang, type Page } from './copy';
import { BASE, pageOf, send, signInOf } from './env';
import { calm, goStop, startJourney, type Journey } from './journey';

const other = (l: Lang): Lang => (l === 'en' ? 'ar' : 'en'), EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const Mark = () => <svg viewBox="0 0 40 40" aria-hidden="true"><path d="M20 2l5.3 7.2 8.9-1.4-1.4 8.9L40 20l-7.2 5.3 1.4 8.9-8.9-1.4L20 38l-5.3-5.2-8.9 1.4 1.4-8.9L0 20l7.2-3.3-1.4-8.9 8.9 1.4z" fill="currentColor" /><path d="M12 29V19.500c0-4 4.200-5 8-9.500 3.800 4.500 8 5.500 8 9.500V29h-4.600v-8.200c0-2-1.700-2.900-3.400-4.700-1.700 1.800-3.400 2.700-3.400 4.700V29z" className="hole" /></svg>;
const Shapes = () => <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true"><defs><clipPath id="gulf" clipPathUnits="objectBoundingBox"><path d="M0 1V.38C0 .2.33.2.5 0 .67.2 1 .2 1 .38V1z" /></clipPath><clipPath id="gulfpx"><path d="M0 324V123C0 65 99 65 150 0c51 65 150 65 150 123v201z" /></clipPath><pattern id="girih" width="50" height="54" patternUnits="userSpaceOnUse"><g fill="none" stroke="#a9dcd6" strokeWidth="2"><path d="M12 14h26v26H12z" /><path d="M25 8.600L43.400 27 25 45.400 6.600 27z" /><path d="M25 0v8.600M25 45.400V54M0 27h6.600M43.400 27H50M0 0l12 14M50 0L38 14M0 54l12-14M50 54L38 40" /></g></pattern></defs></svg>;
const Shutter = () => <svg viewBox="0 0 300 324" preserveAspectRatio="none" aria-hidden="true"><g clipPath="url(#gulfpx)"><path fill="#17868a" d="M0 0h300v324H0z" /><path fill="url(#girih)" d="M0 0h300v324H0z" /><path fill="#0b545b" d="M146 0h8v324h-8z" /><path d="M4 324V122C4 70 100 62 150 4c50 58 146 66 146 118v202" fill="none" stroke="#0b545b" strokeWidth="14" /><circle cx="136" cy="200" r="5" fill="#f2a53a" /><circle cx="164" cy="200" r="5" fill="#f2a53a" /></g></svg>;

function Windows({ T }: { T: Copy }) {
  const [open, set] = useState(0);
  return <section id="practice" data-tone="light"><div className="wrap"><div className="top"><h2>{T.practice.h}</h2><p className="lede">{T.practice.p}</p></div>
    <ul id="windows">{T.practice.items.map(([h, p, more], i) => <li key={i}><button type="button" aria-expanded={i === open} aria-label={`${T.practice.open}: ${h}`} onClick={() => set(i === open ? -1 : i)}><span className="arch"><span className="fr" /><span className="in">{more}</span><span className="lf a"><Shutter /></span><span className="lf b"><Shutter /></span></span><span className="sill" /></button><h3>{h}</h3><p>{p}</p></li>)}</ul></div></section>;
}
function Crossing({ T, stage, pick }: { T: Copy; stage: number; pick: (i: number) => void }) {
  return <section id="path" data-tone="dark"><div className="sea"><div className="wrap top"><h2>{T.path.h}</h2><p className="lede">{T.path.p}</p></div>
    <div className="creek" aria-hidden="true">
      <svg className="bank" viewBox="0 0 1440 190" preserveAspectRatio="xMidYMax slice"><g fill="#2c9396"><path d="M0 190V96h52V52h12V30h38v22h12v44h40V120h44V74h10V56h32v18h10v46h52v70zM1440 190h-250v-46h26v-34h30v34h20V92h26V40l8-34 8 34v52h20v52h24V72h34v72h24v-34h30z" /></g><g fill="#0c5c64"><path d="M70 38h6v26h-6zM80 38h6v26h-6zM90 38h6v26h-6zM210 62h5v20h-5zM219 62h5v20h-5zM228 62h5v20h-5z" /></g><g fill="#ffcf94"><path d="M16 128h12v22H16zM120 132h10v20h-10zM168 142h12v24h-12zM276 138h10v18h-10zM1224 126h6v8h-6zM1236 126h6v8h-6zM1236 142h6v8h-6zM1286 108h5v8h-5zM1296 132h5v8h-5zM1286 156h5v8h-5zM1350 90h6v8h-6zM1362 108h6v8h-6zM1350 126h6v8h-6zM1404 124h7v9h-7z" /></g></svg>
      <i className="wave w1" /><div id="boat" style={{ '--at': stage } as React.CSSProperties}><svg viewBox="0 0 220 210"><path d="M92 150L96 12l5 0 3 138z" fill="#5a3320" /><path d="M30 118C70 96 112 50 134 4c18 46 18 84 4 118-30 8-70 8-108-4z" fill="#fff6ea" /><path d="M134 4c18 46 18 84 4 118-14 4-30 6-46 6 30-30 44-74 42-124z" fill="#f3d3b1" /><path d="M8 138c30 14 150 18 204-10-10 34-26 54-48 58H62C38 182 18 164 8 138z" fill="#7a4527" /><path d="M8 138c30 14 150 18 204-10l-3 10c-54 24-164 22-196 9z" fill="#f2a53a" /></svg></div><i className="wave w2" /><i className="wave w3" />
    </div></div>
    <div className="wrap"><ol id="stages">{T.path.steps.map(([h, p, t], i) => <li key={i}><button type="button" aria-current={i === stage} onClick={() => pick(i)}><b>{h}</b>{p}<small>{t}</small></button></li>)}</ol></div></section>;
}
const Leaf = ({ side, p }: { side: string; p: Page }) => { const ar = /[؀-ۿ]/.test(p[0]); return <article className={`pg ${side}`} lang={ar ? 'ar' : 'en'} dir={ar ? 'rtl' : 'ltr'}><h3>{p[0]}</h3><p>{p[1]}</p>{p[2] && <ul>{p[2].map(l => <li key={l}>{l}</li>)}</ul>}<p className="src">{p[3]}</p></article>; };
function Book({ T, lang }: { T: Copy; lang: Lang }) {
  const [page, set] = useState(0), [turning, setTurn] = useState<{ low: number; high: number; right: boolean } | null>(null), [note, tell] = useState(''), leaf = useRef<HTMLDivElement>(null), end = BOOK.length - 1, me = lang === 'ar' ? 1 : 0;
  const flip = (to: number) => {
    if (turning || to === page || to < 0 || to > end) return; tell(''); set(to); if (calm() || innerWidth <= 820) return;
    // an Arabic reader's book turns the other way: the leaf lifts from the left
    const right = to > page === (lang === 'en'); setTurn(right ? { low: page, high: to, right } : { low: to, high: page, right });
  };
  useLayoutEffect(() => {
    if (!turning || !leaf.current) return; const flat = { transform: 'rotateY(0)' }, over = { transform: 'rotateY(-180deg)' };
    const a = leaf.current.animate(turning.right ? [flat, over] : [over, flat], { duration: 950, easing: 'cubic-bezier(.45,.05,.3,1)', fill: 'both' }); a.onfinish = () => setTurn(null); return () => a.cancel();
  }, [turning]);
  const copy = async () => { try { await navigator.clipboard.writeText(BOOK[end][me][1]); tell(T.law.copied); } catch { tell(T.law.fail); } };
  return <section id="law" data-tone="light" onKeyDown={e => { const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (d) flip(page + (lang === 'en' ? d : -d)); }}><div className="wrap"><div className="law-t"><h2>{T.law.h}</h2><p className="lede">{T.law.p}</p><div id="chapters">{BOOK.map((b, i) => <button key={i} type="button" aria-current={i === page} onClick={() => flip(i)}>{b[me][0]}</button>)}</div></div>
    <div className="book" id="book" dir="ltr"><div className="cover" /><div className="edge" /><Leaf side="l" p={BOOK[turning ? turning.low : page][0]} /><Leaf side="r" p={BOOK[turning ? turning.high : page][1]} />{turning && <div className="leaf" ref={leaf}><Leaf side="f" p={BOOK[turning.low][1]} /><Leaf side="b" p={BOOK[turning.high][0]} /></div>}</div>
    <div className="turn"><button type="button" className="round" aria-label={T.law.prev} disabled={page === 0} onClick={() => flip(page - 1)}><span aria-hidden="true">←</span></button><span id="folio" aria-live="polite">{page + 1} / {BOOK.length}</span><button type="button" className="round" aria-label={T.law.next} disabled={page === end} onClick={() => flip(page + 1)}><span aria-hidden="true">→</span></button>{page === end && <button type="button" className="btn" onClick={copy}>{note || T.law.copy}</button>}</div>
  </div></section>;
}
const SPOKES = Array.from({ length: 32 }, (_, i) => { const a = (i / 32) * 6.2832; return `M200 200L${(200 + 164 * Math.cos(a)).toFixed(1)} ${(200 + 164 * Math.sin(a)).toFixed(1)}`; }).join('');
function Questions({ T }: { T: Copy }) {
  const [q, set] = useState(0), [turn, setTurn] = useState(0), rim = useRef<HTMLDivElement>(null);
  const ask = (i: number) => { set(i); setTurn(t => { const a = -i * 45; return a + Math.round((t - a) / 360) * 360; }); };
  useEffect(() => { const e = rim.current!, w = new ResizeObserver(([x]) => e.style.setProperty('--r', `${x.contentRect.width * 0.415}px`)); w.observe(e); return () => w.disconnect(); }, []);
  useEffect(() => { rim.current!.style.setProperty('--a', `${turn}deg`); }, [turn]);
  return <section id="questions" data-tone="light"><div className="wrap"><div className="q-t"><h2>{T.faq.h}</h2><p className="lede">{T.faq.p}</p><ul id="qs">{T.faq.items.map(([h], i) => <li key={i}><button type="button" aria-current={i === q} onClick={() => ask(i)}><b>{i + 1}</b>{h}</button></li>)}</ul></div>
    <div className="q-w"><div className="wheel"><svg viewBox="0 0 400 430" aria-hidden="true"><g fill="none" stroke="#0b3f47" strokeWidth="9" strokeLinecap="round"><path d="M200 200L118 420M200 200l82 220" /></g><path d="M80 416h240v12H80z" fill="#0b3f47" /></svg>
      <div className="rim" ref={rim}><svg viewBox="0 0 400 400" aria-hidden="true"><g fill="none" stroke="#0b3f47"><circle cx="200" cy="200" r="166" strokeWidth="9" /><circle cx="200" cy="200" r="148" strokeWidth="2.5" /><path strokeWidth="1.5" d={SPOKES} /></g></svg>{T.faq.items.map(([h], i) => <button key={i} type="button" aria-label={h} aria-current={i === q} style={{ '--t': `${i * 45}deg` } as React.CSSProperties} onClick={() => ask(i)}>{i + 1}</button>)}</div><i className="hub" /></div>
      <div className="ans" aria-live="polite"><h3>{T.faq.items[q][0]}</h3><p>{T.faq.items[q][1]}</p></div></div></div></section>;
}
type Field = 'name' | 'email' | 'message';
function Contact({ T, lang }: { T: Copy; lang: Lang }) {
  const C = T.contact, [v, set] = useState({ name: '', email: '', message: '' }), [topic, setTopic] = useState(0), [bad, setBad] = useState<Field[]>([]), [state, go] = useState<'' | 'sending' | 'sent' | 'failed' | 'many'>(''), form = useRef<HTMLFormElement>(null);
  const check = (): Field[] => [...(v.name.trim().length < 2 ? ['name' as const] : []), ...(EMAIL.test(v.email.trim()) ? [] : ['email' as const]), ...(v.message.trim().length < 10 ? ['message' as const] : [])];
  const point = (f: Field[]) => { setBad(f); (form.current!.elements.namedItem(f[0]) as HTMLElement | null)?.focus(); };
  const submit = async (e: FormEvent) => {
    e.preventDefault(); if (state === 'sending') return; go(''); const f = check(); if (f.length) return point(f); setBad([]); go('sending');
    // the firm reads the topic in English, whichever language the visitor used
    const r = await send('inquiries', { ...v, subject: `${words('en').contact.topics[topic]}${lang === 'ar' ? ' (Arabic site)' : ''}` });
    if (r.status === 201) { go('sent'); set({ name: '', email: '', message: '' }); } else if (r.status === 422) { go(''); const f = (['name', 'email', 'message'] as const).filter(k => r.data.errors?.[k]); if (f.length) point(f); else go('failed'); } else go(r.status === 429 ? 'many' : 'failed');
  };
  const on = (k: Field) => ({ id: `f-${k}`, name: k, value: v[k], required: true, 'aria-invalid': bad.includes(k), 'aria-describedby': `e-${k}`, onChange: (e: { target: { value: string } }) => { set({ ...v, [k]: e.target.value }); setBad(b => b.filter(x => x !== k)); if (state !== 'sending') go(''); } }), err = (k: Field) => <p className="bad" id={`e-${k}`}>{bad.includes(k) ? C.need[k] : ''}</p>;
  const info = (Object.keys(FIRM) as (keyof typeof FIRM)[]).filter(k => FIRM[k][lang]);
  return <section id="contact" data-tone="dark"><div className="night" id="night"><i className="shade" aria-hidden="true" /></div><div className="wrap"><div className="card"><h2>{C.h}</h2><p>{C.p}</p>
    <form ref={form} onSubmit={submit} noValidate>
      <div><label htmlFor="f-name"><span>{C.name}</span></label><input {...on('name')} autoComplete="name" maxLength={120} />{err('name')}</div>
      <div><label htmlFor="f-email"><span>{C.email}</span></label><input {...on('email')} type="email" autoComplete="email" dir="ltr" maxLength={200} />{err('email')}</div>
      <label htmlFor="f-topic"><span>{C.topic}</span><select id="f-topic" name="topic" value={topic} onChange={e => setTopic(+e.target.value)}>{C.topics.map((t, i) => <option key={i} value={i}>{t}</option>)}</select></label>
      <div><label htmlFor="f-message"><span>{C.msg}</span></label><textarea {...on('message')} rows={4} maxLength={5000} />{err('message')}</div>
      <button className="btn" disabled={state === 'sending'}>{state === 'sending' ? C.sending : C.send}</button><p id="said" role="status" className={state === 'sent' ? 'ok' : ''}>{state === 'sent' ? C.sent : state === 'many' ? C.many : state === 'failed' ? C.failed : ''}</p></form></div>
    <dl id="info">{info.map(k => <div key={k}><dt>{C.info[k]}</dt><dd>{FIRM[k][lang]}</dd></div>)}</dl></div></section>;
}

export function App({ start }: { start: Lang }) {
  const [lang, setLang] = useState(start), [menu, setMenu] = useState(false), [stage, setStage] = useState(0), T = words(lang), run = useRef<Journey | null>(null), door = useRef<HTMLDialogElement>(null), first = useRef(true);
  useEffect(() => { const j = (run.current = startJourney(setStage)); return () => { j.stop(); run.current = null; }; }, []);
  useLayoutEffect(() => { document.documentElement.lang = lang; document.documentElement.dir = T.dir; document.title = T.meta.title; }, [lang, T]);
  useEffect(() => {
    run.current?.setLang(lang === 'ar', T.meta.city);
    if (first.current) { first.current = false; return; } // the server reads this cookie when someone opens the bare address
    document.cookie = `sulhe-lang=${lang}; Path=${BASE || '/'}; Max-Age=31536000; SameSite=Lax`;
  }, [lang, T]);
  useEffect(() => { const back = () => setLang(location.pathname.replace(/\/+$/, '').endsWith('/ar') ? 'ar' : 'en'); addEventListener('popstate', back); return () => removeEventListener('popstate', back); }, []);
  const swap = () => { const to = other(lang); setMenu(false); history.replaceState(null, '', pageOf(to) + location.hash); setLang(to); };
  const at = (s: Copy['stops'][number]) => `${s.what}${lang === 'ar' ? '، في' : ', at'} ${lang === 'en' ? s.at.replace(/^The /, 'the ').replace(/^(Museum|Dubai Frame)/, 'the $1') : s.at}`;
  return <>
    <Shapes /><a className="skip" href="#practice">{T.skip}</a>
    <header id="head" data-open={menu}><div className="wrap">
      <a className="brand" href="#top"><Mark /><b>{T.name}</b></a>
      <nav id="nav" aria-label={T.meta.nav} onClick={() => setMenu(false)}>{T.nav.map(([h, t]) => <a key={h} href={h}>{t}</a>)}</nav>
      <button type="button" className="plain" lang={other(lang)} onClick={swap}>{T.other}</button>
      <button type="button" className="plain" id="signin" onClick={() => door.current!.showModal()}>{T.signin}</button>
      <a className="btn" href="#contact">{T.start}</a>
      <button type="button" id="menub" className="plain" aria-expanded={menu} aria-controls="nav" onClick={() => setMenu(!menu)}>{menu ? T.close : T.menu}</button>
    </div></header>
    <main>
      <section id="top" className="journey" data-tone="light"><div className="pin" id="pin">
        <i className="shade" aria-hidden="true" />
        <div className="hero wrap"><div><p className="eye">{T.hero.eye}</p><h1>{T.name}</h1><p className="motto">{T.hero.motto}</p><p className="lede">{T.hero.p}</p><p className="acts"><a className="btn" href="#contact">{T.start}</a><button type="button" className="link" onClick={() => goStop(1)}>{T.hero.go}</button></p></div></div>
        <div id="steps">{T.stops.map((s, i) => <div className="step wrap" key={i}><div><p className="at">{at(s)}</p><h2>{s.h}</h2><p>{s.p}</p><ul>{s.li.map(l => <li key={l}>{l}</li>)}</ul></div></div>)}</div>
        <ol id="ticks">{T.stops.map((s, i) => <li key={i}><button type="button" onClick={() => goStop(i + 1)}>{s.at}</button></li>)}</ol>
      </div></section>
      <section className="state" data-tone="dark"><div className="wrap"><h2>{T.state.h}</h2><p className="lede">{T.state.p}</p><dl id="facts">{T.state.facts.map(([n, t]) => <div key={n}><dt>{t}</dt><dd>{n}</dd></div>)}</dl></div></section>
      <Windows T={T} /><Crossing T={T} stage={stage} pick={i => { run.current?.hold(); setStage(i); }} /><Book T={T} lang={lang} /><Questions T={T} /><Contact T={T} lang={lang} />
    </main>
    <footer data-tone="dark"><div className="wrap"><div><b className="big"><span lang="en">Sulhe</span> <span lang="ar">صُلح</span></b><p>{T.foot.p}</p></div><nav aria-label={T.meta.foot}>{T.nav.map(([h, t]) => <a key={h} href={h}>{t}</a>)}</nav><p className="legal">{T.foot.legal}</p><a href="#top">{T.foot.top}</a></div></footer>
    <dialog ref={door} aria-labelledby="sign-h" onClick={e => { if (e.target === e.currentTarget) e.currentTarget.close(); }}><button type="button" className="x" aria-label={T.close} onClick={() => door.current!.close()}>×</button><h2 id="sign-h">{T.sign.h}</h2><p>{T.sign.p}</p><div id="doors">{T.sign.doors.map(([r, h, p]) => <a key={r} href={signInOf(lang, r)}><b>{h}</b><span>{p}</span></a>)}</div></dialog>
  </>;
}
