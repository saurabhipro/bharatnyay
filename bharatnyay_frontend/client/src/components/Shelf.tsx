import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { LIBRARY, type Page } from '../content/library';
import { useReduceMotion } from '../context/ReduceMotionContext';
import { lock, scrollToEl } from '../lib/scroll';
import { asset } from '../lib/util';
import { Btn, Rise, Up } from './ui';

/*
 * A stack of law books. Each spine is a menu entry: point at one and it slides out, click it and the book lifts off the stack and
 * opens with its pages set in real text. The motion is pre-rendered (render/src/books.js): model/stack.webp, b<book>-00…27, leaf00…13.
 */
const N = 28, NL = 14, PEEK = 4, url = (b: number, f: number) => asset(`model/b${b}-${String(f).padStart(2, '0')}.webp`), leafUrl = (f: number) => asset(`model/leaf${String(f).padStart(2, '0')}.webp`);
/* where each spine sits in the picture, per cent: left, top, right, bottom */
const SPINE = [[40.8, 16.5, 90.1, 27.7], [39.6, 28, 88.2, 40.6], [42, 40.8, 89.7, 51.3], [40.7, 51.5, 87.7, 62.6], [42.6, 62.8, 88.8, 72], [41.7, 72.2, 87.4, 81.5]];
const mem = new Map<string, Promise<ImageBitmap | null>>();
const get = (u: string) => { let p = mem.get(u); if (!p) { p = fetch(u).then(r => (r.ok ? r.blob() : Promise.reject())).then(b => createImageBitmap(b)).catch(() => { mem.delete(u); return null; }); mem.set(u, p); } return p; };
const book = (b: number, to = N) => Promise.all(Array.from({ length: to }, (_, f) => get(url(b, f))));
/* keep decoded frames of two books at most */
const forget = (keep: number) => { for (const [k, p] of mem) if (/\/b\d-/.test(k) && !k.includes(`/b${keep}-`) && Number(k.slice(-7, -5)) > PEEK) { p.then(m => m?.close()); mem.delete(k); } };
/* which rule book a bare "Rule 7" footnote refers to */
const SRC: Record<string, string> = { mediation: 'Mediation & Conciliation', conciliation: 'Mediation & Conciliation', 'med-rules': 'Mediation & Conciliation', arbitration: 'Arbitration', 'arb-rules': 'Arbitration' };
const inOut = (x: number) => (x < 0.5 ? 2 * x * x : 1 - (2 - 2 * x) ** 2 / 2);

export function PageText({ p, n, src = '', leave }: { p: Page; n?: number; src?: string; leave?: () => void }) {
  const paras = p.p && <div className="pg-p">{p.p.map(t => <p key={t}>{t}</p>)}</div>, list = p.li && <ol>{p.li.map(t => <li key={t}>{t}</li>)}</ol>, dl = p.dl && <dl>{p.dl.map(([a, b], i) => <div key={i}><dt>{a}</dt><dd>{b}</dd></div>)}</dl>;
  return <><p className="pg-k">{n ? <>§ {n} · </> : null}{p.k}</p><i className="pg-o" aria-hidden /><h3>{p.h}{p.rule && n ? <sup>{n}</sup> : null}</h3><div className="pg-b">{p.after ? <>{list}{dl}{paras}</> : <>{paras}{list}{dl}</>}{p.quote && <blockquote>{p.quote.split(/(\[[^\]]+\])/).map((s, i) => (i % 2 ? <mark key={i}>{s}</mark> : s))}</blockquote>}
    {p.to && <div className="pg-to" onClick={leave}><Btn kind="text" to={p.to[0]}>{p.to[1]}</Btn></div>}</div>{p.rule && <p className="pg-r">{n ? <sup>{n}</sup> : null}Bharat Nyay {src ? p.rule.replace(/^(Rules?) /, `${src} $1 `) : p.rule}.</p>}</>;
}

export function Shelf() {
  const { reduced } = useReduceMotion(), sec = useRef<HTMLElement>(null), cv = useRef<HTMLCanvasElement>(null), stage = useRef<HTMLDivElement>(null), closeB = useRef<HTMLButtonElement>(null), spines = useRef<(HTMLButtonElement | null)[]>([]);
  const [hot, setHot] = useState(1), [open, setOpen] = useState(-1), [ready, setReady] = useState(false), [sp, setSp] = useState(0), [turning, setTurning] = useState(false), [small, setSmall] = useState(innerWidth < 1100), [wait, setWait] = useState(false);
  const run = useRef({ f: 0, id: 0, book: -1, want: -1, busy: false });
  useEffect(() => { const f = () => setSmall(innerWidth < 1100); addEventListener('resize', f); return () => removeEventListener('resize', f); }, []);
  const put = useCallback((m: ImageBitmap | null, under?: ImageBitmap | null) => { const c = cv.current; if (!c) return; const g = c.getContext('2d')!; g.clearRect(0, 0, c.width, c.height); if (under) g.drawImage(under, 0, 0, c.width, c.height); if (m) g.drawImage(m, 0, 0, c.width, c.height); }, []);
  /* play frames a→b of one book */
  const play = useCallback((b: number, from: number, to: number, ms: number, curve = inOut) => new Promise<void>(done => { const R = run.current, me = ++R.id; R.book = b; book(b, Math.max(from, to) + 1).then(M => { const t0 = performance.now(); const step = (t: number) => { if (R.id !== me) return done(); const k = ms ? Math.min(1, Math.max(0, (t - t0) / ms)) : 1; R.f = Math.round(from + (to - from) * curve(k)); let i = R.f; while (i > 0 && !M[i]) i--; put(M[i]); k < 1 ? requestAnimationFrame(step) : done(); }; requestAnimationFrame(step); }); }), [put]);
  useEffect(() => { const o = new IntersectionObserver(([e]) => { if (!e.isIntersecting) return; o.disconnect(); if (!reduced) (async () => { for (let i = 0; i < LIBRARY.length; i++) await book(i, PEEK + 1); book(1); for (let f = 0; f < NL; f++) get(leafUrl(f)); })(); }, { rootMargin: '900px' }); o.observe(sec.current!); return () => { o.disconnect(); run.current.id++; }; }, [reduced]);

  const peek = (i: number) => { setHot(i); if (open >= 0 || reduced || run.current.busy || small) return; run.current.want = i; play(i, run.current.book === i ? run.current.f : 0, PEEK, 260); book(i); };
  const rest = () => { if (open >= 0 || reduced || run.current.busy || run.current.book < 0) return; const b = run.current.book; play(b, run.current.f, 0, 260).then(() => { if (run.current.f === 0 && !run.current.busy) put(null); }); };
  const go = async (i: number) => {
    if (run.current.busy || open >= 0) return; const R = run.current; R.busy = true; setHot(i); setSp(0); setWait(true); if (!small) scrollToEl(sec.current, 0); else { const s = stage.current!; scrollToEl(s, (s.offsetHeight - innerHeight) / 2); }
    const from = R.book === i ? R.f : 0; if (!reduced) await book(i); setWait(false); setOpen(i); await play(i, reduced ? N - 1 : from, N - 1, reduced ? 0 : 1650, x => 1 - (1 - x) ** 1.7 * (1 - x * 0.35)); setReady(true); R.busy = false; forget(i);
  };
  const shut = useCallback(async () => { const R = run.current, b = open; if (b < 0 || R.busy) return; R.busy = true; setReady(false); await new Promise(r => setTimeout(r, reduced ? 0 : 180)); const p = play(b, N - 1, 0, reduced ? 0 : 1050); setTimeout(() => setOpen(-1), reduced ? 0 : 520); await p; put(null); R.busy = false; spines.current[b]?.focus({ preventScroll: true }); }, [open, play, put, reduced]);
  const turn = useCallback(async (d: number) => {
    const b = LIBRARY[open], n = sp + d; if (!b || n < 0 || n >= b.spreads.length || turning) return; if (reduced || small) return setSp(n);
    setTurning(true); const [base, ...M] = await Promise.all([get(url(open, N - 1)), ...Array.from({ length: NL }, (_, f) => get(leafUrl(f)))]); const t0 = performance.now(); let swapped = false;
    const step = (t: number) => { const k = Math.min(1, Math.max(0, (t - t0) / 620)), i = Math.round(inOut(k) * (NL - 1)); if (k > 0.45 && !swapped) { swapped = true; setSp(n); } put(k < 1 ? M[d > 0 ? i : NL - 1 - i] : null, base); k < 1 ? requestAnimationFrame(step) : setTurning(false); }; requestAnimationFrame(step);
  }, [open, sp, turning, reduced, small, put]);
  useEffect(() => { if (open < 0) return; const k = (e: KeyboardEvent) => { if (e.key === 'Escape') shut(); else if (e.key === 'ArrowRight') turn(1); else if (e.key === 'ArrowLeft') turn(-1); }; addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, [open, shut, turn]);
  useEffect(() => { if (ready) closeB.current?.focus({ preventScroll: true }); }, [ready]);
  const sheet = small && ready; useEffect(() => { if (!sheet) return; lock(true); return () => lock(false); }, [sheet]);
  useEffect(() => { document.documentElement.classList.toggle('reading', open >= 0); return () => document.documentElement.classList.remove('reading'); }, [open]);

  const B = LIBRARY[open], H = LIBRARY[hot];
  return <section ref={sec} id="library" className={`shelf${open >= 0 ? ' open-book' : ''}${ready ? ' read' : ''}`} aria-label="The BharatNyay law library">
    <div className="shelf-t wrap" aria-hidden={open >= 0} inert={open >= 0}><Up><p className="eye">The library</p><Rise as="h2">Take a book off the shelf</Rise><p className="lede">Six volumes on how disputes are settled on BharatNyay. Choose a spine and the book opens.</p></Up>
      <div className="shelf-n" aria-live="polite"><div key={hot}><p className="eye">{H.vol}</p><h3>{H.title}</h3><p><strong>{H.line}</strong> {H.about}</p></div></div><Btn onClick={() => go(hot)} icon={wait ? '…' : '↗'}>Open this book</Btn></div>
    <div className="stage" ref={stage}><img src={asset('model/stack.webp')} alt="" loading="lazy" className="stack" /><canvas ref={cv} width={1440} height={810} aria-hidden />
      <ul className="spines" inert={open >= 0}>{LIBRARY.map((b, i) => { const [l, t, r, d] = SPINE[i]; return <li key={b.id} style={{ left: l + '%', top: t + '%', width: r - l + '%', height: d - t + '%' }}><button ref={e => { spines.current[i] = e; }} type="button" onPointerEnter={e => e.pointerType === 'mouse' && peek(i)} onPointerLeave={e => e.pointerType === 'mouse' && rest()} onFocus={() => peek(i)} onClick={() => go(i)} aria-label={`Open ${b.title}. ${b.line}`} /></li>; })}</ul>
      {B && !small && <div className="pages" style={{ '--tint': B.tint } as CSSProperties} role="region" aria-label={`${B.title}, open`}>{B.spreads[sp].map((p, i) => <article key={sp + '-' + i} className={i ? 'pr' : 'pl'}><p className="pg-h"><span>{i ? p.k : B.vol}</span><span>{i ? B.title : p.k}</span></p><PageText p={p} n={sp * 2 + i + 1} src={SRC[B.id]} /><span className="pg-n">— {sp * 2 + i + 1} —</span></article>)}<i className="pg-g" aria-hidden /></div>}</div>
    {B && !small && <div className="shelf-c"><button type="button" onClick={() => turn(-1)} disabled={sp === 0} aria-label="Previous pages">←</button><span aria-live="polite">Chapter {['I', 'II', 'III', 'IV'][sp] ?? sp + 1} of {['I', 'II', 'III', 'IV'][B.spreads.length - 1] ?? B.spreads.length}</span><button type="button" onClick={() => turn(1)} disabled={sp === B.spreads.length - 1} aria-label="Next pages">→</button><button ref={closeB} type="button" className="x" onClick={shut}>Close book</button></div>}
    {B && sheet && createPortal(<div className="sheet" role="dialog" aria-modal="true" aria-label={B.title} data-lenis-prevent style={{ '--tint': B.tint } as CSSProperties}><div className="sheet-h"><span>{B.vol}</span><button ref={closeB} type="button" onClick={shut}>Close ×</button></div><h2>{B.title}</h2><p className="lede">{B.about}</p>{B.spreads.flat().map((p, i) => <article key={i}><PageText p={p} n={i + 1} src={SRC[B.id]} leave={() => lock(false)} /></article>)}<Btn onClick={shut} icon="×">Close book</Btn></div>, document.body)}
  </section>;
}
