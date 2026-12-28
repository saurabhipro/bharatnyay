import { useEffect, useRef, useState, type ReactNode } from 'react';
import { room } from '../lib/util';

/* split screen: the picture stays put and changes while the text scrolls past */
export function PinSplit({ items }: { items: { id: string; img: string; eye: string; h: string; body: ReactNode }[] }) {
  const [at, set] = useState(0), r = useRef<HTMLDivElement>(null);
  useEffect(() => { const o = new IntersectionObserver(E => E.forEach(e => e.isIntersecting && set(Number((e.target as HTMLElement).dataset.i))), { rootMargin: '-48% 0px -48% 0px' }); r.current!.querySelectorAll('article').forEach(a => o.observe(a)); return () => o.disconnect(); }, []);
  return <div ref={r} className="split"><div className="split-p" aria-hidden><div>{items.map((s, i) => <img key={s.id} src={room(s.img)} loading="lazy" alt="" style={{ opacity: i === at ? 1 : 0, transform: `scale(${i === at ? 1 : 1.08})` }} />)}</div></div><div>{items.map((s, i) => <article key={s.id} id={s.id} data-i={i}><img src={room(s.img, '-card')} loading="lazy" alt="" /><p className="eye">{s.eye}</p><h2>{s.h}</h2>{s.body}</article>)}</div></div>;
}
