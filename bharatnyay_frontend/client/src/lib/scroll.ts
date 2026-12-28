import Lenis from 'lenis';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
gsap.registerPlugin(ScrollTrigger);
export { gsap, ScrollTrigger };

let lenis: Lenis | null = null;
const raf = (t: number) => lenis?.raf(t * 1000);
export function smooth(on: boolean) {
  if (on && !lenis) { lenis = new Lenis({ lerp: 0.09 }); lenis.on('scroll', ScrollTrigger.update); gsap.ticker.add(raf); gsap.ticker.lagSmoothing(0); }
  if (!on && lenis) { gsap.ticker.remove(raf); lenis.destroy(); lenis = null; }
}
export const lock = (v: boolean) => { if (lenis) v ? lenis.stop() : lenis.start(); document.documentElement.classList.toggle('lock', v); };
export const scrollTop = (soft = false) => { if (lenis) lenis.scrollTo(0, { immediate: !soft, force: true }); else scrollTo(0, 0); };
export const scrollToEl = (el: Element | null, offset = -96) => { if (!el) return; if (lenis) lenis.scrollTo(el as HTMLElement, { offset, duration: 1.1 }); else scrollTo(0, el.getBoundingClientRect().top + scrollY + offset); };
