import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { HEARINGS, SEAT } from '../content/hearings';
import { useReduceMotion } from '../context/ReduceMotionContext';
import type { From } from '../context/HearingContext';
import { useRouter } from '../lib/router';
import { lock } from '../lib/scroll';
import { clamp, room } from '../lib/util';

/* A demonstration hearing that plays like a live stream: camera cuts, captions that arrive word by word, exhibits on screen, a transcript. */
const PACE = 0.36; // seconds per spoken word
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
export default function HearingRoom({ start, from, onClose }: { start: number; from?: From; onClose: () => void }) {
  const { reduced } = useReduceMotion(), { go } = useRouter(), [n, setN] = useState(start), H = HEARINGS[n], [t, setT] = useState(0), [on, setOn] = useState(!reduced), [cc, setCc] = useState(true), [voice, setVoice] = useState(false), [bye, setBye] = useState(false), [inn, setInn] = useState(false), box = useRef<HTMLDivElement>(null), log = useRef<HTMLOListElement>(null);
  const can = 'speechSynthesis' in window, [slim, setSlim] = useState(innerWidth <= 800);
  useEffect(() => { const f = () => setSlim(innerWidth <= 800); addEventListener('resize', f); return () => removeEventListener('resize', f); }, []);
  const plan = useMemo(() => { let a = 0; return H.beats.map(b => { const w = b.t.split(' ').length, d = 0.7 + w * PACE + 1.6, r = { a, d, w }; a += d; return r; }); }, [H]), total = plan[plan.length - 1].a + plan[plan.length - 1].d;
  let k = plan.findIndex(p => t < p.a + p.d); if (k < 0) k = plan.length - 1; const b = H.beats[k], P = plan[k], words = b.t.split(' '), said = reduced || t >= total ? words.length : clamp(Math.floor((t - P.a - 0.7) / PACE) + 1, 0, words.length), done = t >= total - 0.01, talking = on && said < words.length && said > 0;
  const x = [...H.beats.slice(0, k + 1)].reverse().find(q => q.x !== undefined)?.x, E = x === undefined || (b.x === undefined && H.beats.slice(0, k).filter(q => q.x !== undefined).length === 0) ? undefined : H.exhibits[x];
  const seats = useMemo(() => [...new Set(H.beats.map(q => q.r))], [H]);
  const pick = useCallback((i: number) => { setN((i + HEARINGS.length) % HEARINGS.length); setT(0); setOn(!reduced); }, [reduced]), jump = useCallback((i: number) => { setT(i < 0 ? 0 : i >= plan.length ? total : plan[i].a + (reduced ? 1 : 0)); }, [plan, total, reduced]);
  const leave = useCallback(() => { setBye(true); if (can) speechSynthesis.cancel(); setTimeout(onClose, reduced ? 0 : 420); }, [onClose, reduced, can]);
  useEffect(() => { if (!on) return; let id = 0, last = performance.now(); const f = (now: number) => { const d = Math.min(0.1, (now - last) / 1000); last = now; setT(v => { const w = v + d; if (w >= total) { setOn(false); return total; } return w; }); id = requestAnimationFrame(f); }; id = requestAnimationFrame(f); return () => cancelAnimationFrame(id); }, [on, total]);
  /* optional voice, off until asked for */
  useEffect(() => { if (!can) return; speechSynthesis.cancel(); if (!voice || !on) return; const u = new SpeechSynthesisUtterance(b.t); u.lang = 'en-IN'; u.rate = 1.04; const v = speechSynthesis.getVoices().filter(q => /^en/.test(q.lang)); if (v.length) u.voice = v.find(q => q.lang === 'en-IN') ?? v[0]; u.pitch = 0.85 + (seats.indexOf(b.r) % 4) * 0.12; speechSynthesis.speak(u); return () => speechSynthesis.cancel(); }, [voice, on, k, n, can]); // eslint-disable-line
  useEffect(() => { const back = document.activeElement as HTMLElement | null; lock(true); box.current?.focus(); requestAnimationFrame(() => requestAnimationFrame(() => setInn(true))); return () => { lock(false); back?.focus?.({ preventScroll: true }); }; }, []);
  useEffect(() => { HEARINGS[n].beats.forEach(q => { new Image().src = room(q.cam); }); }, [n]);
  useEffect(() => { const l = log.current, li = l?.children[k] as HTMLElement | undefined; if (l && li) l.scrollTo({ top: li.offsetTop - l.clientHeight / 2 + li.clientHeight / 2, behavior: reduced ? 'auto' : 'smooth' }); }, [k, n, reduced]);
  const key = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') { e.stopPropagation(); return leave(); } if (e.key === 'ArrowRight') return jump(k + 1); if (e.key === 'ArrowLeft') return jump(k - 1); if (e.key === ' ' && !(e.target as HTMLElement).closest('button')) { e.preventDefault(); return done ? jump(0) : setOn(v => !v); }
    if (e.key !== 'Tab') return; const f = [...box.current!.querySelectorAll<HTMLElement>('button:not(:disabled)')].filter(q => q.offsetParent), a = document.activeElement; if (e.shiftKey && (a === f[0] || a === box.current)) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && a === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
  };
  const F = from ?? { x: innerWidth * 0.25, y: innerHeight * 0.25, w: innerWidth * 0.5, h: innerHeight * 0.5 }, clip = inn && !bye ? 'inset(0px 0px 0px 0px round 0px)' : `inset(${F.y}px ${Math.max(0, innerWidth - F.x - F.w)}px ${Math.max(0, innerHeight - F.y - F.h)}px ${F.x}px round 18px)`;
  const nx = HEARINGS[(n + 1) % HEARINGS.length];
  /* on phones the exhibit sits under the picture and the closing card covers both */
  const exhibit = E && <div key={n + '-x' + x} className="hr-ex"><p className="eye">Shared on screen</p><h3>{E.t}</h3><dl>{E.rows.map(([a, c], i) => <div key={a} style={{ animationDelay: `${0.25 + i * 0.12}s` }}><dt>{a}</dt><dd>{c}</dd></div>)}</dl></div>;
  const end = done && <div className="hr-end"><p className="eye">{H.rule}</p><h3>{H.line}</h3><div className="acts"><button type="button" className="btn solid" onClick={() => pick(n + 1)}>Next: {nx.title}<span aria-hidden>→</span></button><button type="button" className="btn text" onClick={() => { leave(); lock(false); go(H.to[0]); }}>{H.to[1]}<span aria-hidden>↗</span></button><button type="button" className="btn text" onClick={() => { setT(0); setOn(!reduced); }}>Watch again<span aria-hidden>↺</span></button></div></div>;
  return createPortal(<div ref={box} className={`hr${bye ? ' bye' : ''}`} style={{ clipPath: clip }} role="dialog" aria-modal="true" aria-label={`${H.title}: demonstration hearing`} tabIndex={-1} onKeyDown={key} data-lenis-prevent>
    <div className="hr-top"><p><b>{H.room}</b><strong>{H.title}</strong></p><span className={`hr-live${on ? ' on' : ''}`}>{on ? 'Streaming demo' : done ? 'Demo ended' : 'Demo paused'}</span><button type="button" onClick={leave}>Leave hearing ×</button></div>
    <div className="hr-main"><div className="hr-feed">
      {H.beats.map((q, i) => <img key={n + '-' + i} src={Math.abs(i - k) < 2 ? room(q.cam) : undefined} alt="" className={i === k ? 'on' : ''} style={{ transformOrigin: `${[30, 70, 55, 40, 62][i % 5]}% ${[40, 55, 35, 60, 45][i % 5]}%`, animationPlayState: on ? 'running' : 'paused' }} />)}
      {!slim && exhibit}
      <div className="hr-say"><p className="hr-who"><i className={talking ? 'on' : ''} aria-hidden><u /><u /><u /><u /></i>{b.r}</p>{cc && <p className="hr-cc" aria-hidden>{words.map((w, i) => <span key={k + '-' + i} className={i < said ? 'on' : ''}>{w} </span>)}</p>}<p className="sr" aria-live="polite">{b.r}: {b.t}</p></div>
      {!slim && end}
    </div>
    <div className="hr-side">{slim && exhibit}<ul className="hr-seats" aria-label="In the room">{seats.map(s => <li key={s} className={s === b.r ? 'on' : ''}><img src={room(SEAT[s], '-card')} alt="" /><span>{s}</span></li>)}</ul><p className="hr-lab">Transcript</p><ol ref={log} className="hr-log">{H.beats.map((q, i) => <li key={n + '-' + i} className={i === k ? 'on' : i < k ? 'past' : ''}><button type="button" onClick={() => jump(i)}><b>{q.r}<em>{clock(plan[i].a)}</em></b>{q.t}</button></li>)}</ol></div>{slim && end}</div>
    <div className="hr-bar"><button type="button" className="hr-play" onClick={() => { if (done) { setT(0); setOn(true); } else setOn(v => !v); }}>{on ? 'Pause' : done ? 'Replay' : 'Play'}</button><div className="hr-seek">{plan.map((p, i) => <button key={i} type="button" style={{ flexGrow: p.d }} aria-label={`Go to part ${i + 1}: ${H.beats[i].r}`} onClick={() => jump(i)}><i style={{ transform: `scaleX(${clamp((t - p.a) / p.d)})` }} /></button>)}</div><span className="hr-time">{clock(t)} / {clock(total)}</span>
      <button type="button" aria-pressed={cc} onClick={() => setCc(v => !v)}>Captions</button>{can && <button type="button" aria-pressed={voice} onClick={() => setVoice(v => !v)}>Voice</button>}<button type="button" onClick={() => pick(n - 1)} aria-label="Previous hearing">←</button><button type="button" onClick={() => pick(n + 1)} aria-label="Next hearing">→</button></div>
    <p className="hr-note">A scripted demonstration. The roles are illustrative; no real person, case or recording is shown.</p>
  </div>, document.body);
}
