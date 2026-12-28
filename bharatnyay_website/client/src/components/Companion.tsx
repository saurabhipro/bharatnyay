import { useEffect, useRef } from 'react';
import { FrameScrubber, SEQ } from '../lib/scrubber';
import { useReduceMotion } from '../context/ReduceMotionContext';
import { asset, clamp, ease } from '../lib/util';

/*
 * The case file that travels down the page. Put <Spot/> wherever it should rest: the file flies from one spot to the
 * next as they pass the middle of the screen, taking each spot's width as its size and turning on the way.
 */
export const Spot = ({ className = '' }: { className?: string }) => <i className={`spot ${className}`} aria-hidden />;
export function Companion() {
  const box = useRef<HTMLDivElement>(null), cv = useRef<HTMLCanvasElement>(null), { reduced } = useReduceMotion();
  useEffect(() => {
    const sc = new FrameScrubber(cv.current!, SEQ.file, asset('')); sc.load(); let id = 0, x = NaN, y = 0, w = 0, turn = 0;
    const loop = () => {
      id = requestAnimationFrame(loop); const b = box.current; if (!b) return;
      const E = [...document.querySelectorAll<HTMLElement>('.spot')].filter(s => s.offsetParent && s.closest<HTMLElement>('.hero-t')?.style.visibility !== 'hidden'), S = E.map(s => s.getBoundingClientRect()), fade = Number(E[0]?.closest<HTMLElement>('.hero-t')?.style.opacity || 1), mid = innerHeight / 2; if (!S.length) { b.style.opacity = '0'; return; }
      const cy = S.map(r => r.top + r.height / 2); let i = 0; while (i < S.length - 1 && cy[i + 1] < mid) i++;
      const a = S[i], c = S[Math.min(i + 1, S.length - 1)], t = cy[i] > mid || a === c ? 0 : ease((mid - cy[i]) / (cy[i + 1] - cy[i])), gap = a === c ? 0 : cy[i + 1] - cy[i];
      const far = gap > innerHeight * 3 || innerWidth < 800; // a long flight happens out of sight
      const q = far ? Math.round(t) : t, tx = a.left + a.width / 2 + (c.left + c.width / 2 - a.left - a.width / 2) * q, ty = far ? (t < 0.5 ? cy[i] : cy[i + 1]) : cy[i] + (cy[i + 1] - cy[i] || 0) * t - Math.sin(t * Math.PI) * 60, tw = a.width + (c.width - a.width) * q;
      const k = reduced || isNaN(x) || innerWidth < 800 ? 1 : 0.16; x = isNaN(x) ? tx : x + (tx - x) * k; y = k === 1 || Math.abs(ty - y) > innerHeight ? ty : y + (ty - y) * 0.4; w += ((tw || 1) - w) * (k === 1 ? 1 : 0.2); turn = (i + t) * 14 + 1;
      const show = y > -w && y < innerHeight + w; b.style.opacity = show ? String((far ? clamp(1 - Math.min(t, 1 - t) * 12) : 1) * (i === 0 && t < 0.5 ? fade : 1)) : '0'; if (show) { b.style.transform = `translate3d(${x - 220}px,${y - 220}px,0) scale(${w / 440}) rotate(${Math.sin(turn * 0.45) * 7}deg)`; sc.seek(reduced ? 1 : ((turn % 24) + 24) % 24); }
    };
    loop(); return () => { cancelAnimationFrame(id); sc.destroy(); };
  }, [reduced]);
  return <div ref={box} className="companion" aria-hidden><canvas ref={cv} width={440} height={440} /></div>;
}
