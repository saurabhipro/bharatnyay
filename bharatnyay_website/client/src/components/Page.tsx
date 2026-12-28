import type { ReactNode } from 'react';
import { scrollToEl } from '../lib/scroll';
import { Spot } from './Companion';
import { Head, Reveal, Up } from './ui';

/* opening of every inner page: open type on the light ground, then a photograph that widens as you scroll */
export function Page({ img, eye, h, lead, jump, aside, children, model, short }: { img?: string; eye: string; h: ReactNode; lead: ReactNode; jump?: string[][]; aside?: ReactNode; children?: ReactNode; model?: ReactNode; short?: boolean }) {
  return <main className={`page${short ? ' short' : ''}`}><section className="open wrap"><Up><p className="eye">{eye}</p><Head as="h1">{h}</Head></Up><Up d={0.08} className="open-b"><div className="lede">{lead}</div>{aside}</Up>{model ?? <Spot className="s-open" />}
    {jump && <nav className="jump" aria-label="On this page">{jump.map(([id, t]) => <button key={id} type="button" onClick={() => scrollToEl(document.getElementById(id))}>{t}<span aria-hidden>↓</span></button>)}</nav>}</section>
    {img && <Reveal img={img} tall />}{children}</main>;
}
