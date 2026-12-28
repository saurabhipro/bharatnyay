import { still } from './env';
import type { City } from './scene/scene.js';

/*
 * The scroll journey: one 3D city shown first behind the landmarks and again, at night, behind the contact form.
 * It runs outside React, because it moves things on every frame. Without WebGL it shows pictures instead.
 */
const STOPS = 6, clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x)), smooth = (x: number, a: number, b: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!, all = (s: string) => [...document.querySelectorAll<HTMLElement>(s)];
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export function goStop(i: number) { const j = $('.journey'); scrollTo({ top: j.offsetTop + ((j.offsetHeight - innerHeight) * i) / STOPS, behavior: calm() ? 'auto' : 'smooth' }); }

export type Journey = { setLang(rtl: boolean, label: string): void; hold(): void; stop(): void };
export function startJourney(onStage: (i: number) => void): Journey {
  const quiet = calm(), journey = $('.journey'), pin = $('#pin'), night = $('#night'), hero = $('.hero'), shade = $('.pin .shade'), tickbar = $('#ticks'), head = $('#head'), path = $('#path'), steps = all('.step'), ticks = all('#ticks button'), tones = all('[data-tone]');
  const canvas = document.createElement('canvas'); canvas.setAttribute('role', 'img'); canvas.hidden = true; pin.prepend(canvas);
  let city: City | null = null, dwell = (u: number) => u, cur = -1, drawn = -1, shown = -9, stage = 0, held = -1e9, rtl = false, on = true, id = 0, resize = 0; const off = new AbortController();

  const show = (e: HTMLElement, o: number, y: number) => { e.style.opacity = String(o); e.style.visibility = o < 0.02 ? 'hidden' : 'visible'; e.style.transform = `translateY(${y}px)`; };
  const poster = (e: HTMLElement, i: number) => { if (e.dataset.p !== String(i)) { e.dataset.p = String(i); e.style.backgroundImage = `url(${still(i)})`; } };
  function captions(u: number) {
    const phone = innerWidth / innerHeight < 1.05; show(hero, 1 - smooth(u, 0.12, 0.4), -u * 160);
    steps.forEach((s, i) => { const d = u - (i + 1), last = i === STOPS - 1 && d > 0; show(s, last ? 1 : 1 - smooth(Math.abs(d), 0.17, 0.36), quiet || phone ? 0 : -d * 150); });
    const near = Math.abs(u - Math.round(u)); shade.style.opacity = String(u < 0.5 ? smooth(u, 0.55, 0.9) : 1 - 0.75 * smooth(near, 0.2, 0.45)); tickbar.style.opacity = u > 0.6 ? '1' : '0'; tickbar.style.pointerEvents = u > 0.6 ? 'auto' : 'none';
    const n = Math.round(u); if (n !== shown) { shown = n; ticks.forEach((t, i) => t.setAttribute('aria-current', String(i + 1 === n))); }
  }
  function tick(now: number) {
    if (!on) return; id = requestAnimationFrame(tick); const vh = innerHeight, J = journey.getBoundingClientRect(), N = night.getBoundingClientRect(), t = clamp(-J.top / (J.height - vh)) * STOPS;
    const mid = 38, inJ = J.bottom > mid, sec = tones.find(s => { const r = s.getBoundingClientRect(); return r.top <= mid && r.bottom > mid; }); head.classList.toggle('dark', inJ ? t > 0.7 : sec?.dataset.tone === 'dark'); head.classList.toggle('solid', !inJ);
    // the boat crosses as the page scrolls, unless someone has just picked a stage
    if (now - held > 6000) { const P = path.getBoundingClientRect(); if (P.top < vh && P.bottom > 0) { const i = Math.round(clamp((vh * 0.62 - P.top) / (P.height * 0.72)) * 5); if (i !== stage) onStage((stage = i)); } }
    if (J.bottom > 0) {
      cur = quiet ? Math.round(t) : cur < 0 ? t : cur + (t - cur) * 0.085; if (Math.abs(cur - t) < 0.0004) cur = t; captions(cur);
      if (city) { city.move(pin); if (!quiet || drawn !== cur) { city.frame(dwell(cur), quiet ? 20000 : now); drawn = cur; } } else poster(pin, Math.round(cur));
    } else {
      cur = STOPS; if (N.top < vh && N.bottom > 0) { if (city) { city.move(night); if (!quiet || drawn !== 7) { city.frame(7, quiet ? 20000 : now); drawn = 7; } } else poster(night, 7); }
    }
  }
  id = requestAnimationFrame(tick);
  addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && !quiet) city?.point(e.clientX / innerWidth - 0.5, e.clientY / innerHeight - 0.5); }, { passive: true, signal: off.signal });

  const watch = new ResizeObserver(() => { cancelAnimationFrame(resize); resize = requestAnimationFrame(() => { city?.size(); drawn = -1; }); });
  void (async () => {
    try {
      // the museum's ring is written in this face, so it has to be ready first
      const [m] = await Promise.all([import('./scene/scene.js'), Promise.race([document.fonts.load('700 40px "Aref Ruqaa"', 'صلح'), new Promise(r => setTimeout(r, 2500))])]); if (!on) return;
      const low = Math.min(screen.width, screen.height) < 700 || (navigator.hardwareConcurrency || 8) <= 4, c = m.createScene(canvas, { low }); c.setRtl(rtl); dwell = m.dwell; canvas.hidden = false; watch.observe(pin); city = c; pin.style.backgroundImage = 'none'; delete pin.dataset.p;
      canvas.addEventListener('webglcontextlost', () => { city = null; canvas.hidden = true; }, { signal: off.signal });
    } catch (e) { console.warn('3D view unavailable, showing pictures', e); city = null; canvas.hidden = true; }
  })();
  return {
    setLang(v, label) { rtl = v; canvas.setAttribute('aria-label', label); city?.setRtl(v); drawn = -1; },
    hold() { held = performance.now(); },
    stop() { on = false; off.abort(); cancelAnimationFrame(id); watch.disconnect(); canvas.remove(); },
  };
}
