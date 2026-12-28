import { useEffect, useRef, useState } from 'react';
import { useReduceMotion } from '../context/ReduceMotionContext';
import { gsap } from '../lib/scroll';
import { Spot } from './Companion';

/* the six stages along a length of red tape that is drawn as you scroll; the case file rides beside it */
const line = (w: number, h: number, n: number) => { // drawn in real pixels, swinging to one side at the middle of every stage
  const r = h / n, x = (i: number) => w * (i % 2 ? 0.82 : 0.18); let d = `M ${w / 2} 0 C ${w / 2} ${r * 0.3} ${x(0)} ${r * 0.1} ${x(0)} ${r / 2}`;
  for (let i = 1; i < n; i++) d += ` S ${x(i)} ${r * i} ${x(i)} ${r * (i + 0.5)}`; return d + ` S ${w / 2} ${h - r * 0.2} ${w / 2} ${h}`;
};
export function CasePath({ items, tags }: { items: string[][]; tags?: string[] }) {
  const r = useRef<HTMLOListElement>(null), { reduced } = useReduceMotion(), [box, setBox] = useState([1000, 1440]), D = line(box[0], box[1], items.length);
  useEffect(() => { const o = new ResizeObserver(([e]) => setBox([Math.round(e.contentRect.width), Math.round(e.contentRect.height)])); o.observe(r.current!); return () => o.disconnect(); }, []);
  useEffect(() => { const p = r.current!.querySelector<SVGPathElement>('.tape')!; if (reduced) { p.style.strokeDashoffset = '0'; return; } const t = gsap.fromTo(p, { strokeDashoffset: 1000 }, { strokeDashoffset: 0, ease: 'none', scrollTrigger: { trigger: r.current, start: 'top 70%', end: 'bottom 62%', scrub: 0.4 } }); return () => { t.scrollTrigger?.kill(); t.kill(); }; }, [reduced]);
  return <ol ref={r} className="path"><svg viewBox={`0 0 ${box[0]} ${box[1]}`} preserveAspectRatio="none" aria-hidden><path d={D} className="bed" pathLength={1000} /><path d={D} className="tape" pathLength={1000} /></svg>{items.map(([t, d], i) => <li key={t} className={i % 2 ? 'r' : 'l'}><b aria-hidden>{i + 1}</b><div>{tags && <span className="tag">{tags[i]}</span>}<h3>{t}</h3><p>{d}</p></div>{i % 2 === 0 && <Spot className="s-path" />}</li>)}</ol>;
}
