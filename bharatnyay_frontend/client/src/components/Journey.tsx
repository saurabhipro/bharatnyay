import { useEffect, useRef, useState } from 'react';
import { COMPANY, TOUR } from '../content/site';
import { useReduceMotion } from '../context/ReduceMotionContext';
import { Link } from '../lib/router';
import { gsap, scrollToEl } from '../lib/scroll';
import { FrameScrubber, PER_STOP, SEQ, STOPS } from '../lib/scrubber';
import { asset, clamp, ease, room } from '../lib/util';
import { Spot } from './Companion';
import { Btn } from './ui';

const FLY = 1.9, STEP = 1.05, HOLD = 0.35; // screens of scrolling: fly into the model, each step inside, a pause at the end
const TOTAL = FLY + 0.12 + STEP * (STOPS - 1) + HOLD;
const Hero = () => <><p className="eye">{TOUR[0].eye}</p><h1>{COMPANY.name}</h1><p className="motto">{COMPANY.motto}</p><p className="lede">{TOUR[0].p}</p><div className="acts"><Btn to="/contactus">File dispute</Btn><Btn kind="text" icon="↓" onClick={() => scrollToEl(document.getElementById('inside'), 0)}>Explore</Btn><Spot className="s-hero" /></div></>;
const Step = ({ i }: { i: number }) => <><p className="eye">{TOUR[i].eye}</p><h2>{TOUR[i].h}</h2><p className="lede">{TOUR[i].p}</p><ul>{TOUR[i].li!.map(l => <li key={l}>{l}</li>)}</ul><Link to={TOUR[i].to!} className="btn text">Read more<span aria-hidden>↗</span></Link></>;

export function Journey() {
  const { reduced } = useReduceMotion(), narrow = () => innerWidth / innerHeight < 1.15, [small, set] = useState(narrow), [bare, setBare] = useState(false);
  useEffect(() => { const f = () => set(narrow()); addEventListener('resize', f); return () => removeEventListener('resize', f); }, []);
  useEffect(() => { fetch(asset(SEQ.room.url(0)), { method: 'HEAD' }).then(r => setBare(!r.ok || !/image/.test(r.headers.get('content-type') ?? 'image')), () => setBare(true)); }, []);
  return small || reduced ? <Simple phone={small} /> : <Pinned key={bare ? 'a' : 'b'} bare={bare} />;
}

function Pinned({ bare }: { bare: boolean }) {
  const wrap = useRef<HTMLDivElement>(null), model = useRef<HTMLCanvasElement>(null), inside = useRef<HTMLCanvasElement>(null), sharp = useRef<HTMLImageElement>(null), pin = useRef<HTMLDivElement>(null), [at, setAt] = useState(0);
  useEffect(() => {
    const A = new FrameScrubber(model.current!, SEQ.model, asset('')), B = bare ? null : new FrameScrubber(inside.current!, SEQ.room, asset('')); let dead = false;
    A.load([13, 0, 4, 8, 12, 2, 6, 10]).then(() => { if (!dead) B?.load(); });
    const el = wrap.current!, P = pin.current!, $ = (s: string) => P.querySelector<HTMLElement>(s)!, steps = [...P.querySelectorAll<HTMLElement>('.step')], hero = $('.hero-t'), mid = $('.mid-t'), shade = $('.shade'), s = { p: 0, intro: scrollY > 40 ? 1 : 0 }; let stop = -1, idle: ReturnType<typeof setTimeout>;
    const vis = (e: HTMLElement, o: number, y: number) => { e.style.opacity = String(o); e.style.transform = `translate3d(0,${y}px,0)`; e.style.visibility = o < 0.02 ? 'hidden' : 'visible'; };
    const apply = () => { if (dead || !model.current) return;
      const p = s.p * TOTAL, f = p > 0.01 ? 13 + clamp(p / FLY) * 56 : s.intro * 13, u = clamp((p - FLY - 0.12) / STEP, 0, STOPS - 1), inn = clamp((f - 61) / 8), n = Math.round(u);
      A.seek(f); B?.seek(u * PER_STOP); vis(hero, 1 - ease(p / 0.5), -p * 150); vis(mid, ease((p - 0.62) / 0.3) * (1 - ease((p - 1.28) / 0.25)), (1.0 - p) * 90);
      const back = 1 - ease((p - 1.2) / 0.45), side = ease(p / 0.75); model.current!.style.opacity = inn >= 1 ? '0' : '1'; model.current!.style.transform = `translate3d(${(side * 9.5) * back}%,0,0) scale(${1 - (0.1 + side * 0.1) * back})`; P.style.setProperty('--in', String(inn)); shade.style.opacity = String(ease(u / 0.6)); document.documentElement.classList.toggle('on-dark', inn > 0.5 && P.getBoundingClientRect().bottom > 60);
      steps.forEach((e, i) => { const d = u - (i + 1), last = i === STOPS - 2 && d > 0; vis(e, last ? 1 : 1 - ease((Math.abs(d) - 0.2) / 0.24), -d * 130); });
      const g = sharp.current!; clearTimeout(idle); if (n !== stop) { stop = n; setAt(n); } if (!bare) { if (Math.abs(u - n) > 0.015 || inn < 1) g.style.opacity = '0'; else idle = setTimeout(() => { if (g.complete) sharp.current!.style.opacity = '1'; }, 110); }
    };
    const t = gsap.to(s, { p: 1, ease: 'none', onUpdate: apply, scrollTrigger: { trigger: el, start: 'top top', end: 'bottom bottom', scrub: 0.35 } }), k = gsap.to(s, { intro: 1, duration: 2.4, delay: 0.5, ease: 'power3.out', onUpdate: apply });
    const out = () => { if (P.getBoundingClientRect().bottom <= 60) document.documentElement.classList.remove('on-dark'); }; addEventListener('scroll', out, { passive: true });
    const q = $('.views'), x = gsap.quickTo(q, 'x', { duration: 1, ease: 'power3' }), y = gsap.quickTo(q, 'y', { duration: 1, ease: 'power3' }), mv = (e: PointerEvent) => { x((e.clientX / innerWidth - 0.5) * -28); y((e.clientY / innerHeight - 0.5) * -18); }; if (matchMedia('(hover:hover)').matches) addEventListener('pointermove', mv);
    apply(); return () => { dead = true; clearTimeout(idle); t.scrollTrigger?.kill(); t.kill(); k.kill(); A.destroy(); B?.destroy(); removeEventListener('pointermove', mv); removeEventListener('scroll', out); document.documentElement.classList.remove('on-dark'); };
  }, [bare]);
  return <div ref={wrap} className="journey" style={{ height: `${(TOTAL + 1) * 100}vh` }}>
    <i id="inside" style={{ top: `${(FLY + 0.12 + STEP) * 100}vh` }} />
    <div ref={pin} className="pin"><div className="sky" /><div className="views">
      <div className="in">{bare ? Array.from({ length: STOPS }, (_, i) => <img key={i} src={room('s' + i)} style={{ opacity: i <= at ? 1 : 0 }} className="fade" alt="" />) : <><img src={room('s0')} alt="" /><canvas ref={inside} width={1440} height={810} /></>}<img ref={sharp} key={at} className="sharp" src={room('s' + at)} alt="" style={{ opacity: 0 }} /></div>
      <canvas ref={model} width={1440} height={810} role="img" aria-label="Model of a courtroom with the judge's bench, counsel tables, witness box and law library" /></div>
      <div className="shade" />
      <div className="hero-t wrap"><div><Hero /></div></div>
      <div className="mid-t wrap"><h2>India’s governed dispute resolution platform</h2></div>
      {TOUR.slice(1).map((_, i) => <div key={i} className="step wrap"><div><Step i={i + 1} /></div></div>)}
      <div className="ticks" aria-hidden>{TOUR.slice(1).map((s, i) => <span key={s.h} className={at === i + 1 ? 'on' : ''}>{s.eye}</span>)}</div>
    </div></div>;
}
/* phones and reduced motion: the model, then full-screen views that stack over each other */
function Simple({ phone }: { phone: boolean }) {
  const cv = useRef<HTMLCanvasElement>(null), { reduced } = useReduceMotion();
  useEffect(() => { const s = new FrameScrubber(cv.current!, SEQ.phone, asset('')); s.load([6]); if (reduced) { s.seek(6); return () => s.destroy(); } const o = { f: 0 }, a = gsap.to(o, { f: 6, duration: 1.8, delay: 0.4, ease: 'power3.out', onUpdate: () => { if (scrollY < 5) s.seek(o.f); } }), t = gsap.fromTo({ f: 6 }, { f: 6 }, { f: 17, ease: 'none', scrollTrigger: { trigger: cv.current, start: () => 0, end: () => innerHeight * 0.9, scrub: 0.3, onUpdate: q => s.seek(6 + q.progress * 11) } }); return () => { a.kill(); t.scrollTrigger?.kill(); t.kill(); s.destroy(); }; }, [reduced]);
  return <div className="simple"><div className="s-hero-w wrap"><canvas ref={cv} width={760} height={640} role="img" aria-label="Model of a courtroom" /><div><Hero /></div></div>
    <i id="inside" />{TOUR.slice(1).map((_, i) => <section key={i} className="s-step" data-tone="dark"><img src={room((phone ? 'm' : 's') + (i + 1))} loading="lazy" alt="" /><div className="wrap"><div><Step i={i + 1} /></div></div></section>)}</div>;
}
