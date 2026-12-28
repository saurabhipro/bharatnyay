import { useRef, useState, type CSSProperties } from 'react';
import { FAQ, ROLE_MORE, STAGES } from '../content/more';
import { DEPLOY, ROLES, STORIES } from '../content/site';
import { room } from '../lib/util';
import { Spot } from './Companion';
import { InquiryForm } from './InquiryForm';
import { Btn, Rise, Up } from './ui';

/*
 * "In the round": the sections after the library. Each one is a small 3D object built in CSS — a curved wall of room views that
 * turns to a seat, statements stacked in depth, a rotary card file, and a card that turns over to show the request form.
 * Nothing here replaces the pre-rendered animations above it; it only continues their perspective.
 */
const SEAT: Record<string, [string, string]> = { Borrowers: ['At the claimant’s table', 'y4'], Neutrals: ['At the bench', 's3'], 'Lenders & NBFCs': ['At the respondent’s table', 'y7'], 'Regulators / audit': ['Watching the clock', 'y1'] };
const ORDER = ['Borrowers', 'Neutrals', 'Lenders & NBFCs', 'Regulators / audit'].map(n => ROLES.find(r => r[0] === n)!);
const STEP = 28, STEPS = ['Your request arrives', 'The Case opens and the Notice is served', 'An independent neutral is appointed'];

/* nearest angle to `from` that shows card `i` of `n` at `step` degrees apart */
const near = (from: number, i: number, step: number, n: number) => { const lap = step * n; let a = i * step; a += Math.round((from - a) / lap) * lap; return a; };

export function RolesRing() {
  const [at, setAt] = useState(1), x0 = useRef<number | null>(null), ang = at * STEP;
  const go = (i: number) => setAt((i + ORDER.length) % ORDER.length);
  const [name, d] = ORDER[at];
  return <section className="orb-s" aria-label="Governance-ready roles">
    <div className="wrap orb-h"><Up><p className="eye">Four seats, one room</p><Rise>Governance-ready roles</Rise></Up><p className="lede">Consumers, financiers, neutrals, and supervisors converge on one fabric — aligning with fiduciary duties and supervisory expectations for fair recovery (RBI).</p></div>
    <div className="orb" onPointerDown={e => { x0.current = e.clientX; }} onPointerUp={e => { if (x0.current == null) return; const dx = e.clientX - x0.current; x0.current = null; if (Math.abs(dx) > 40) go(at + (dx < 0 ? 1 : -1)); }}>
      <div className="orb-r" style={{ '--a': -ang + 'deg' } as CSSProperties}>
        {ORDER.map(([n], i) => { const [where, img] = SEAT[n]; return <button key={n} type="button" className={i === at ? 'on' : ''} aria-pressed={i === at} onClick={() => go(i)} style={{ '--t': i * STEP + 'deg' } as CSSProperties}>
          <img src={room(img)} alt="" loading="lazy" draggable={false} /><span><small>{where}</small>{n}</span></button>; })}
      </div>
    </div>
    <div className="wrap orb-d"><div aria-live="polite" key={name} className="orb-t"><p>{d}</p><ul>{ROLE_MORE[name].map(l => <li key={l}>{l}</li>)}</ul></div>
      <div className="orb-n"><button type="button" onClick={() => go(at - 1)} aria-label="Previous role">←</button><button type="button" onClick={() => go(at + 1)} aria-label="Next role">→</button></div></div>
  </section>;
}

export function StoryStack() {
  const [at, setAt] = useState(0), n = STORIES.length;
  return <section className="deck-s wrap" id="stories" aria-label="Stories">
    <Up className="deck-h"><p className="eye">From the docket</p><Rise>Said on the record</Rise><button type="button" className="btn solid" onClick={() => setAt((at + 1) % n)}>Next statement<span aria-hidden>→</span></button><p className="small">Trusted by thousands. Illustrative stories — to be customised with live references after deployment.</p></Up>
    <div className="deck" aria-live="polite">{STORIES.map(([q, who, role], i) => { const k = (i - at + n) % n; return <button key={who} type="button" className={`deck-c k${k}`} onClick={() => setAt(i)} aria-hidden={k !== 0} tabIndex={k ? -1 : 0} style={{ '--k': k } as CSSProperties}>
      <span className="deck-q">{q}</span><span className="deck-w"><b>{who}</b> · {role}</span></button>; })}</div>
  </section>;
}

export function CardDrum() {
  const [at, setAt] = useState(0), [ang, setAng] = useState(0);
  const go = (i: number) => { const n = (i + FAQ.length) % FAQ.length; setAt(n); setAng(a => near(a, n, 45, FAQ.length)); };
  return <section className="drum-s wrap" id="questions">
    <div className="drum-h"><Up><p className="eye">Questions</p><Rise>What people ask before they file</Rise></Up>
      <ol>{FAQ.map((f, i) => <li key={f.q}><button type="button" aria-pressed={i === at} aria-controls="drum" onClick={() => go(i)}><b>{i + 1}</b>{f.q}</button></li>)}</ol>
      <Btn kind="text" to="/contactus">Ask us something else</Btn></div>
    <div className="drum" id="drum" aria-live="polite"><i className="drum-ax" aria-hidden />
      <div className="drum-r" style={{ '--a': ang + 'deg' } as CSSProperties}>{FAQ.map((f, i) => { const lap = Math.round((ang - i * 45) / 360) * 360; return <article key={f.q} className={i === at ? 'on' : ''} aria-hidden={i !== at} style={{ '--t': -(i * 45 + lap) + 'deg' } as CSSProperties}>
        <h3>{f.q}</h3><p>{f.a}</p><small>{f.r}</small></article>; })}</div>
      <div className="drum-n"><button type="button" onClick={() => go(at - 1)} aria-label="Previous question">↑</button><span>{at + 1} / {FAQ.length}</span><button type="button" onClick={() => go(at + 1)} aria-label="Next question">↓</button></div></div>
  </section>;
}

export function FlipContact() {
  const [back, setBack] = useState(false), card = useRef<HTMLDivElement>(null);
  const flip = (b: boolean) => { setBack(b); setTimeout(() => card.current?.querySelector<HTMLElement>(b ? '.flip-b input' : '.flip-f .btn')?.focus({ preventScroll: true }), 450); };
  return <section className="flip-s wrap" aria-label="Contact">
    <div ref={card} className={`flip${back ? ' back' : ''}`}>
      <div className="flip-f" inert={back}><img src={room('y7')} alt="" loading="lazy" /><div>
        <Rise>{DEPLOY.h}</Rise><p className="lede">{DEPLOY.p}</p>
        <ol>{STEPS.map((t, i) => <li key={t}><b>{STAGES[i].tag}</b>{t}</li>)}</ol>
        <div className="flip-a"><button type="button" className="btn solid" onClick={() => flip(true)}>Start a request<span aria-hidden>↻</span></button><Btn kind="text" to="/odr/model-clause">Review model clause cues</Btn></div></div>
        {!back && <Spot className="s-contact" />}</div>
      <div className="flip-b" inert={!back}><div className="flip-bh"><h2>File a request</h2><button type="button" onClick={() => flip(false)}>↻ Turn back</button></div><InquiryForm /></div>
    </div>
  </section>;
}
