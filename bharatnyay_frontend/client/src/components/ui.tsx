import { Fragment, useEffect, useRef, type ReactNode } from 'react';
import { motion } from 'framer-motion';
import { useReduceMotion } from '../context/ReduceMotionContext';
import { Link } from '../lib/router';
import { gsap } from '../lib/scroll';
import { room } from '../lib/util';

export const Btn = ({ to, href, onClick, kind = 'solid', children, icon = '↗' }: { to?: string; href?: string; onClick?: () => void; kind?: 'solid' | 'text'; children: ReactNode; icon?: string }) => {
  const c = <>{children}<span aria-hidden>{icon}</span></>;
  return to ? <Link to={to} className={`btn ${kind}`}>{c}</Link> : href ? <a href={href} className={`btn ${kind}`}>{c}</a> : <button type="button" onClick={onClick} className={`btn ${kind}`}>{c}</button>;
};
/* slides up out of a soft fade when it enters the screen */
export function Up({ children, d = 0, className = '' }: { children: ReactNode; d?: number; className?: string }) {
  const { reduced } = useReduceMotion(); if (reduced) return <div className={className}>{children}</div>;
  return <motion.div className={className} initial={{ opacity: 0, y: 54 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '0px 0px -6% 0px' }} transition={{ duration: 0.95, delay: d, ease: [0.16, 0.8, 0.24, 1] }}>{children}</motion.div>;
}
/* heading whose words rise one after another from behind their own baseline */
export function Rise({ as: T = 'h2', children, className = '', d = 0 }: { as?: 'h1' | 'h2' | 'h3' | 'p'; children: string; className?: string; d?: number }) {
  const r = useRef<HTMLHeadingElement>(null), { reduced } = useReduceMotion();
  useEffect(() => { const e = r.current!; if (reduced) { e.classList.add('in'); return; } const o = new IntersectionObserver(([x]) => { if (x.isIntersecting) { e.classList.add('in'); o.disconnect(); } }, { rootMargin: '0px 0px -8% 0px' }); o.observe(e); return () => o.disconnect(); }, [reduced, children]);
  return <T ref={r} className={`rise ${className}`} aria-label={children}>{children.split(/(?<= )|(?<=\w{5}-)/).map((w, i, A) => <Fragment key={i}>{i > 0 && (A[i - 1].endsWith(' ') ? ' ' : <wbr />)}<span aria-hidden><i style={{ transitionDelay: `${d + i * 0.055}s` }}>{w.trim()}</i></span></Fragment>)}</T>;
}
const Head = ({ as, children }: { as: 'h1' | 'h2'; children: ReactNode }) => typeof children === 'string' ? <Rise as={as}>{children}</Rise> : as === 'h1' ? <h1>{children}</h1> : <h2>{children}</h2>;
export { Head };
/* words ink in as the paragraph is scrolled through */
export function InkText({ children, className = '' }: { children: string; className?: string }) {
  const r = useRef<HTMLParagraphElement>(null), { reduced } = useReduceMotion();
  useEffect(() => { if (reduced) return; const w = r.current!.querySelectorAll('span'), t = gsap.fromTo(w, { opacity: 0.22 }, { opacity: 1, stagger: 0.1, ease: 'none', scrollTrigger: { trigger: r.current, start: 'top 82%', end: 'bottom 48%', scrub: 0.3 } }); return () => { t.scrollTrigger?.kill(); t.revert(); }; }, [reduced, children]);
  return <p ref={r} className={`ink ${className}`}>{children.split(' ').map((w, i) => <span key={i}>{w} </span>)}</p>;
}
/* photograph that opens from a window to the full width of the screen */
export function Reveal({ img, alt = '', children, tall }: { img: string; alt?: string; children?: ReactNode; tall?: boolean }) {
  const r = useRef<HTMLDivElement>(null), { reduced } = useReduceMotion();
  useEffect(() => { if (reduced) return; const q = r.current!, a = gsap.fromTo(q, { clipPath: 'inset(9% 15% 9% 15% round 28px)' }, { clipPath: 'inset(0% 0% 0% 0% round 0px)', ease: 'none', scrollTrigger: { trigger: q, start: 'top 92%', end: 'top 12%', scrub: 0.4 } }), b = gsap.fromTo(q.querySelector('img'), { yPercent: -9, scale: 1.16 }, { yPercent: 9, scale: 1.16, ease: 'none', scrollTrigger: { trigger: q, start: 'top bottom', end: 'bottom top', scrub: true } }); return () => { for (const t of [a, b]) { t.scrollTrigger?.kill(); t.revert(); } }; }, [reduced, img]);
  return <div ref={r} className={`reveal${tall ? ' tall' : ''}`}><img src={room(img)} alt={alt} loading="lazy" />{children && <div>{children}</div>}</div>;
}
export const Lines = ({ items, cols = 1, n }: { items: string[]; cols?: 1 | 2 | 3 | 4; n?: boolean }) => <ul className={`lines c${cols}`}>{items.map((i, k) => <li key={i}>{n && <b>{String(k + 1).padStart(2, '0')}</b>}{i}</li>)}</ul>;
const Mailed = ({ text }: { text: string }) => { const m = text.match(/\S+@\S+/)![0], [a, b] = text.split(m); return <>{a}<a className="lnk" href={`mailto:${m}`}>{m}</a>{b}</>; };
export const Terms = ({ items, n }: { items: string[][]; n?: boolean }) => <dl className="terms">{items.map(([t, d], i) => <div key={t}><dt>{n && <b>{String(i + 1).padStart(2, '0')}</b>}{t}</dt><dd>{d.includes('@') ? <Mailed text={d} /> : d}</dd></div>)}</dl>;
export const Aside = ({ h, children }: { h: string; children: ReactNode }) => <p className="aside"><strong>{h}</strong>{children}</p>;
/* editorial section: label and heading on the left, matter on the right */
export function Sec({ id, eye, h, p, children, dark, wide }: { id?: string; eye: string; h: ReactNode; p?: ReactNode; children?: ReactNode; dark?: boolean; wide?: boolean }) {
  return <section id={id} className={`sec${dark ? ' dark' : ''}${wide ? ' wide' : ''}`} data-tone={dark ? 'dark' : undefined}><div className="wrap"><Up className="sec-h"><p className="eye">{eye}</p><Head as="h2">{h}</Head></Up><div className="sec-b">{p && <Up><div className="lede">{p}</div></Up>}{children && <Up d={0.06}>{children}</Up>}</div></div></section>;
}
export const Next = ({ h, p, children }: { h: string; p?: string; children: ReactNode }) => <section className="next"><div className="wrap"><Up><Head as="h2">{h}</Head>{p && <p className="lede">{p}</p>}<div className="acts">{children}</div></Up></div></section>;
