import { useEffect } from 'react';

/*
 * One continuous page ground. Each top-level block names its colour in CSS as --tone (index.css, "one continuous ground").
 * As the middle of the screen crosses a boundary between two tones, the page background blends from one to the other over
 * half a screen of scrolling, so light sections dim into walnut and come back up without a hard edge.
 * Sets --ground on <html>, and html.ground-dark while the ground is dark enough to need light header text.
 */
type RGB = [number, number, number];
const hex = (s: string): RGB | null => { const m = s.trim().match(/^#([0-9a-f]{6})$/i); if (!m) return null; const n = parseInt(m[1], 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
const smooth = (x: number) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
const lum = ([r, g, b]: RGB) => (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;

export function useGround(key: string) {
  useEffect(() => {
    if (!key) return; // the workspace keeps its own look
    const root = document.documentElement, tones = new WeakMap<Element, RGB | null>();
    const tone = (e: Element) => { if (!tones.has(e)) tones.set(e, hex(getComputedStyle(e).getPropertyValue('--tone'))); return tones.get(e)!; };
    let id = 0, last = '';
    const paint = () => {
      id = 0; const mid = innerHeight / 2, W = innerHeight * 0.32;
      const list = [...document.querySelectorAll('main > *')].map(e => [e, tone(e)] as const).filter((x): x is readonly [Element, RGB] => !!x[1]);
      if (!list.length) return;
      /* start from the first tone and add each later boundary's change, weighted by how far the middle of the screen is past it */
      const c: RGB = [...list[0][1]];
      for (let i = 1; i < list.length; i++) {
        const [e, t] = list[i], p = list[i - 1][1]; if (t[0] === p[0] && t[1] === p[1] && t[2] === p[2]) continue;
        const k = smooth((mid - e.getBoundingClientRect().top + W / 2) / W); if (!k) continue;
        for (let j = 0; j < 3; j++) c[j] += (t[j] - p[j]) * k;
        /* a straight mix of ivory and walnut passes through grey; lean the middle of every change toward warm tan */
        const warm = Math.sin(Math.PI * k) * Math.min(1, Math.abs(lum(t) - lum(p)) * 1.4); c[0] += 24 * warm; c[1] += 8 * warm; c[2] -= 12 * warm;
      }
      const v = `rgb(${c.map(x => Math.round(Math.min(255, Math.max(0, x)))).join(' ')})`; if (v === last) return; last = v;
      root.style.setProperty('--ground', v); root.classList.toggle('ground-dark', lum(c) < 0.2);
      document.querySelector('meta[name=theme-color]')?.setAttribute('content', v);
    };
    const ask = () => { id ||= requestAnimationFrame(paint); };
    /* blocks appear late (lazy pages, Suspense), so look again whenever the page's children change */
    const mo = new MutationObserver(ask); mo.observe(document.body, { childList: true, subtree: true });
    addEventListener('scroll', ask, { passive: true }); addEventListener('resize', ask); paint();
    return () => { cancelAnimationFrame(id); mo.disconnect(); removeEventListener('scroll', ask); removeEventListener('resize', ask); root.style.removeProperty('--ground'); root.classList.remove('ground-dark'); };
  }, [key]);
}
