import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { COMPANY, LEGAL, NAV } from '../content/site';
import { Link, useRouter } from '../lib/router';
import { lock } from '../lib/scroll';
import { useReduceMotion } from '../context/ReduceMotionContext';
import { room } from '../lib/util';

export const Brand = () => <Link to="/" className="brand"><i>BN</i>{COMPANY.name}</Link>;
const TOP = ['/features', '/how-it-works', '/odr/what-is', '/about'].map(t => NAV.find(n => n.to === t)!), PIC = ['s1', 's4', 's5', 's3', 'x0', 'x2', 'x1', 'x3'];
export function Header() {
  const [open, set] = useState(false), [pic, setPic] = useState(0), { path } = useRouter(), { reduced } = useReduceMotion(), btn = useRef<HTMLButtonElement>(null), panel = useRef<HTMLDivElement>(null), was = useRef(false), head = useRef<HTMLElement>(null);
  useEffect(() => set(false), [path]);
  useEffect(() => { let id = 0; const f = () => { id = 0; const h = head.current; if (!h) return; h.classList.toggle('solid', scrollY > 30); let d = false; document.querySelectorAll<HTMLElement>('[data-tone=dark]').forEach(e => { const r = e.getBoundingClientRect(); if (r.top <= 36 && r.bottom > 36) d = true; }); h.classList.toggle('dark', d); }, s = () => { id ||= requestAnimationFrame(f); }; f(); addEventListener('scroll', s, { passive: true }); return () => { removeEventListener('scroll', s); cancelAnimationFrame(id); }; }, [path]);
  useEffect(() => {
    lock(open); document.querySelectorAll<HTMLElement>('main,footer').forEach(e => { e.inert = open; });
    if (open) panel.current?.querySelector<HTMLElement>('button')?.focus(); else if (was.current) btn.current?.focus({ preventScroll: true }); was.current = open;
    const k = (e: KeyboardEvent) => e.key === 'Escape' && set(false); addEventListener('keydown', k); return () => removeEventListener('keydown', k);
  }, [open]);
  return <>
    <header ref={head} className="head" inert={open}><div className="wrap"><Brand /><nav aria-label="Main">{TOP.map(n => <Link key={n.to} to={n.to}>{n.label}</Link>)}</nav><div className="head-r"><Link to="/contactus" className="btn solid sm">File dispute<span aria-hidden>↗</span></Link><button ref={btn} type="button" className="menu-b" aria-expanded={open} onClick={() => set(true)}>Menu <span aria-hidden>+</span></button></div></div></header>
    <AnimatePresence>{open && <motion.div ref={panel} className="menu" role="dialog" aria-modal="true" aria-label="Menu" initial={reduced ? false : { clipPath: 'inset(0 0 100% 0)' }} animate={{ clipPath: 'inset(0 0 0% 0)' }} exit={reduced ? undefined : { clipPath: 'inset(0 0 100% 0)' }} transition={{ duration: 0.65, ease: [0.7, 0, 0.2, 1] }}>
      <div className="menu-pic" aria-hidden>{PIC.map((p, i) => <img key={p} src={room(p, '-card')} alt="" style={{ opacity: i === pic ? 1 : 0 }} />)}</div>
      <div className="menu-m"><div className="menu-t"><Brand /><button type="button" className="menu-b" onClick={() => set(false)}>Close <span aria-hidden>×</span></button></div>
        <ol>{NAV.map((n, i) => <motion.li key={n.to} initial={reduced ? false : { opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.18 + i * 0.04, duration: 0.6, ease: [0.16, 0.8, 0.24, 1] }}><Link to={n.to} onPointerEnter={() => setPic(i)} onFocus={() => setPic(i)} onClick={() => path === n.to && set(false)}><strong>{n.label}</strong><span>{n.note}</span></Link></motion.li>)}</ol>
        <div className="menu-f"><Link to="/login">Login</Link>{LEGAL.map(l => <Link key={l.to} to={l.to}>{l.label}</Link>)}<a href={`mailto:${COMPANY.support}`}>{COMPANY.support}</a></div></div>
    </motion.div>}</AnimatePresence>
  </>;
}
