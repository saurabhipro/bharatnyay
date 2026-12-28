import { useEffect, useRef, useState } from 'react';
import { HEARINGS } from '../content/hearings';
import { useHearing, type From } from '../context/HearingContext';
import { useReduceMotion } from '../context/ReduceMotionContext';
import { getShowcase, type Show } from '../lib/api';
import { gsap } from '../lib/scroll';
import { clamp, ease, room } from '../lib/util';
import { Rise } from './ui';

/* x, width and height are in half screens; c crops the picture so it is never stretched */
const VS = `attribute vec2 a;uniform float x,w,h,y;varying vec2 u;varying float e;void main(){u=a;float X=x+(a.x-.5)*w;float k=1.+.2*X*X;e=abs(X);gl_Position=vec4(X*(1.+.05*X*X),((a.y-.5)*h+y)*k,0.,1.);}`;
const FS = `precision mediump float;uniform sampler2D t;uniform float s,z;uniform vec2 c;varying vec2 u;varying float e;void main(){vec2 q=(vec2(u.x,1.-u.y)-.5)*c*z+.5;q.x+=s+(1.-c.x)*.12;gl_FragColor=texture2D(t,q)*smoothstep(1.3,.8,e);}`;
/* a rhythm of wide, tall and small frames: [width, height, vertical offset] */
const SHAPE = [[1.12, 1.6, 0], [0.62, 1.32, -0.12], [0.86, 1.6, 0], [1.2, 1.46, 0.05], [0.6, 1.6, 0], [0.94, 1.36, 0.1], [1.12, 1.6, 0], [0.66, 1.4, -0.08], [1.2, 1.6, 0], [0.8, 1.5, 0.04]], GAP = 0.075;
/* the gallery: pictures on the inside of a curved wall, turned by scrolling. Click one to enter that hearing. Data: GET /api/showcase */
export function Curve({ title, sub }: { title: string; sub: string }) {
  const [items, setItems] = useState<Show[]>(HEARINGS), [at, setAt] = useState(0), { reduced } = useReduceMotion(), [flat, setFlat] = useState(innerWidth < 900), wrap = useRef<HTMLDivElement>(null), cv = useRef<HTMLCanvasElement>(null), disc = useRef<HTMLDivElement>(null), enter = useHearing(), hit = useRef<(cx: number) => { i: number; box: From } | null>(() => null);
  useEffect(() => { getShowcase().then(setItems); const f = () => setFlat(innerWidth < 900); addEventListener('resize', f); return () => removeEventListener('resize', f); }, []);
  const simple = flat || reduced, n = items.length;
  useEffect(() => {
    if (simple) return; const c = cv.current!, g = c.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: true }); if (!g) return setFlat(true);
    const sh = (t: number, s: string) => { const o = g.createShader(t)!; g.shaderSource(o, s); g.compileShader(o); return o; }, P = g.createProgram()!; g.attachShader(P, sh(g.VERTEX_SHADER, VS)); g.attachShader(P, sh(g.FRAGMENT_SHADER, FS)); g.linkProgram(P); g.useProgram(P);
    const N = 48, v: number[] = []; for (let i = 0; i <= N; i++) v.push(i / N, 0, i / N, 1); g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array(v), g.STATIC_DRAW); const a = g.getAttribLocation(P, 'a'); g.enableVertexAttribArray(a); g.vertexAttribPointer(a, 2, g.FLOAT, false, 0, 0);
    const U = Object.fromEntries(['x', 'w', 'h', 'y', 's', 'z', 'c'].map(k => [k, g.getUniformLocation(P, k)])); g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA);
    const S = items.map((_, i) => SHAPE[i % SHAPE.length]), X: number[] = []; let len = 0; S.forEach(([w]) => { X.push(len + w / 2); len += w + GAP; });
    const tex: (WebGLTexture | null)[] = items.map(() => null), zoom = items.map(() => 1), pos = items.map(() => 9); let dead = false, over = -1, id = 0; const o = { p: 0 };
    const draw = () => {
      if (dead) return; g.viewport(0, 0, c.width, c.height); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT); const r = o.p * (n - 1), b = Math.min(n - 1, Math.floor(r)), f = ease((r - b - 0.2) / 0.6), cur = X[b] + ((X[b + 1] ?? X[b]) - X[b]) * f;
      S.forEach(([w, h, y], i) => { const x = (((X[i] - cur + len / 2) % len) + len) % len - len / 2; pos[i] = x; const t = tex[i]; if (!t || Math.abs(x) - w / 2 > 1.25) return; const ar = (w * c.width) / (h * c.height) / (16 / 9); g.bindTexture(g.TEXTURE_2D, t); g.uniform1f(U.x, x); g.uniform1f(U.w, w); g.uniform1f(U.h, h); g.uniform1f(U.y, y); g.uniform1f(U.z, zoom[i]); g.uniform2f(U.c, Math.min(1, ar) * 0.93, Math.min(1, 1 / ar) * 0.93); g.uniform1f(U.s, clamp(x * -0.05, -0.03, 0.03)); g.drawArrays(g.TRIANGLE_STRIP, 0, v.length / 2); });
      setAt(Math.round(b + f)); };
    /* hovered picture eases closer */
    const tick = () => { id = 0; let go = false; zoom.forEach((z, i) => { const q = i === over ? 0.93 : 1, d = q - z; if (Math.abs(d) > 0.0008) { zoom[i] = z + d * 0.12; go = true; } }); if (go) { draw(); id = requestAnimationFrame(tick); } };
    hit.current = px => { const r = c.getBoundingClientRect(), q = ((px - r.left) / r.width) * 2 - 1; const i = S.findIndex(([w], k) => Math.abs(q - pos[k] * (1 + 0.05 * pos[k] ** 2)) < w / 2); if (i !== over) { over = i; if (!id) id = requestAnimationFrame(tick); } if (i < 0) return null; const [w, h] = S[i], bw = (w / 2) * r.width, bh = (h / 2) * r.height; return { i, box: { x: Math.max(0, r.left + ((pos[i] + 1) / 2) * r.width - bw / 2), y: r.top + (r.height - bh) / 2, w: bw, h: bh } }; };
    items.forEach((s, i) => { const im = new Image(); im.onload = () => { if (dead) return; const t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t); g.texImage2D(g.TEXTURE_2D, 0, g.RGB, g.RGB, g.UNSIGNED_BYTE, im); for (const [k, q] of [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, k, q); tex[i] = t; draw(); }; im.src = room(s.img); });
    const size = () => { const d = Math.min(devicePixelRatio || 1, 1.5); c.width = c.clientWidth * d; c.height = c.clientHeight * d; draw(); }; size(); addEventListener('resize', size);
    const t = gsap.to(o, { p: 1, ease: 'none', onUpdate: draw, scrollTrigger: { trigger: wrap.current, start: 'top top', end: 'bottom bottom', scrub: 0.45 } });
    return () => { dead = true; cancelAnimationFrame(id); t.scrollTrigger?.kill(); t.kill(); removeEventListener('resize', size); tex.forEach(q => q && g.deleteTexture(q)); };
  }, [simple, items, n]);
  const go = (i: number) => { const w = wrap.current!, y = w.getBoundingClientRect().top + scrollY; scrollTo({ top: y + (w.offsetHeight - innerHeight) * i / (n - 1), behavior: 'smooth' }); };
  const move = (e: React.PointerEvent) => { const h = hit.current(e.clientX), d = disc.current!, r = d.parentElement!.getBoundingClientRect(); d.style.transform = `translate(${e.clientX - r.left}px,${e.clientY - r.top}px)`; d.classList.toggle('on', !!h && e.pointerType === 'mouse'); (e.currentTarget as HTMLElement).style.cursor = h ? 'pointer' : ''; };
  const head = <div className="wrap curve-h"><Rise as="h2">{title}</Rise><p className="lede">{sub}</p></div>, cap = (s: Show, i: number) => <><p className="eye"><b>{String(i + 1).padStart(2, '0')}</b>{s.tag}</p><h3>{s.title}</h3><p>{s.line}</p></>;
  if (simple) return <section className="curve flat">{head}<ul tabIndex={0} aria-label={title}>{items.map((s, i) => <li key={s.id}><button type="button" onClick={e => { const r = e.currentTarget.querySelector('img')!.getBoundingClientRect(); enter(s.id, { x: r.left, y: r.top, w: r.width, h: r.height }); }}><img src={room(s.img, '-card')} loading="lazy" alt="" />{cap(s, i)}<span className="btn text">Enter the hearing<span aria-hidden>▸</span></span></button></li>)}</ul></section>;
  return <section ref={wrap} className="curve" style={{ height: `${n * 46 + 70}vh` }}><div className="curve-p">{head}
    <div className="curve-w"><canvas ref={cv} aria-hidden onPointerMove={move} onPointerLeave={() => { disc.current!.classList.remove('on'); hit.current(-9999); }} onClick={e => { const h = hit.current(e.clientX); if (h) enter(items[h.i].id, h.box); }} /><div ref={disc} className="disc" aria-hidden><span>Enter hearing</span></div></div>
    <div className="wrap curve-c"><div>{items.map((s, i) => <div key={s.id} className={at === i ? 'on' : ''} inert={at !== i}>{cap(s, i)}</div>)}</div><div className="curve-a"><button type="button" className="btn solid" onClick={() => enter(items[at].id)}>Enter the hearing<span aria-hidden>▸</span></button><nav aria-label="Hearings">{items.map((s, i) => <button key={s.id} type="button" aria-label={s.title} aria-current={at === i ? 'true' : undefined} onClick={() => go(i)}>{String(i + 1).padStart(2, '0')}</button>)}</nav></div></div></div></section>;
}
