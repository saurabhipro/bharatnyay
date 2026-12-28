// Runs the model: light for the time of day, shadows, sea reflections and the camera journey.
import * as THREE from 'three';
import { COMMON, DEPTH, JET, SKY, SOLID, WATER } from './glsl.js';
import { abra, buildCity, dhow, LAMPS, POS, wheel } from './city.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z), col = h => new THREE.Color(h), clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t;
const T = (az, el, sun, k, zen, hor, low, gnd, night, lamp) => ({ az, el, sun: col(sun).multiplyScalar(k), zen: col(zen), hor: col(hor).multiplyScalar(az === 122 ? 1.1 : 1), low: col(low), gnd: col(gnd), night, lamp });
const DAY = [ // sunrise → noon → gold → sunset → night
  T(122, 26, '#ffc48e', 3.1, '#6cc0d2', '#ffc6a2', '#a4d6d6', '#c08e6c', 0, 0),
  T(150, 40, '#ffedd2', 3.1, '#1f86a8', '#b9dfe2', '#cfe6e3', '#c7a583', 0, 0),
  T(222, 27, '#ffb468', 3.4, '#3a93ab', '#f8cc98', '#eccfae', '#cc9264', 0.05, 0.1),
  T(286, 12, '#ff8a48', 3.0, '#276f88', '#fba069', '#c98768', '#b06c4b', 0.3, 0.5),
  T(264, 24, '#ff9354', 3.7, '#15506a', '#f08a5e', '#7d5550', '#8a5a48', 0.62, 1),
  T(205, 42, '#7fb0d6', 0.5, '#02161d', '#174753', '#08262e', '#12313a', 1, 1),
];
// u = place in the journey, p = camera, t = looks at, f = lens, s = how far the subject sits from centre, d = time of day, g = haze
const PATH = [
  { u: 0, p: [-33, 41, 104], t: [1, 13, -2], f: 36, s: 0.285, d: 0, g: 0.0013, m: 0 },
  { u: 0.55, p: [22, 17, 46], t: [12, 4, 6], f: 40, s: 0.1, d: 0.35, g: 0.0036, m: 0.06 },
  { u: 1, p: [31.5, 3.3, 10.6], t: [10, 3.7, 9.4], f: 46, s: 0.15, d: 0.7, g: 0.0075, m: 0.12 },
  { u: 1.5, p: [4, 5.4, 11.4], t: [-5, 7, 0], f: 48, s: 0.06, d: 0.9, g: 0.0065, m: 0.05 },
  { u: 2, p: [-15.6, 4.2, 11.4], t: [-5, 8.6, -2], f: 50, s: 0.17, d: 1, g: 0.0055, m: 0.04 },
  { u: 2.42, p: [-6.4, 7.2, -0.4], t: [6, 10, -13], f: 54, s: 0, d: 1.2, g: 0.0055, m: 0 },
  { u: 2.7, p: [7.6, 6.5, -4.6], t: [22, 6, -9], f: 50, s: 0.06, d: 1.35, g: 0.0055, m: 0 },
  { u: 3, p: [13.2, 3.1, 1.6], t: [24, 5.6, -9], f: 47, s: 0.17, d: 1.5, g: 0.005, m: 0 },
  { u: 3.5, p: [15, 5, 6], t: [12, 12, -14], f: 50, s: 0.1, d: 1.75, g: 0.0045, m: 0 },
  { u: 4, p: [10.6, 4.9, 7.6], t: [8, 19.6, -17], f: 62, s: 0.17, d: 2, g: 0.0045, m: 0 },
  { u: 4.5, p: [-15, 17, 17], t: [-26, 9, 4], f: 48, s: 0.08, d: 2.6, g: 0.0055, m: 0.04 },
  { u: 5, p: [-15.4, 2.9, 25.6], t: [-34, 8, 9.5], f: 46, s: 0.16, d: 3, g: 0.0075, m: 0.12 },
  { u: 5.5, p: [-10, 6.6, 36], t: [0, 3, 22], f: 46, s: 0.05, d: 3.6, g: 0.0065, m: 0.08 },
  { u: 5.8, p: [-1.6, 3.3, 32.5], t: [2, 2.4, 20], f: 50, s: 0.05, d: 3.9, g: 0.0065, m: 0.05 },
  { u: 6, p: [0.1, 2.15, 27.9], t: [2.35, 1.95, 18.6], f: 57, s: 0.12, d: 4, g: 0.0065, m: 0.05 },
  { u: 7, p: [0.4, 8, 17], t: [8.5, 14.5, -14], f: 60, s: 0.17, d: 5, g: 0.006, m: 0.03 }, // the contact view, reached on its own
];
const KEYS = ['f', 's', 'd', 'g', 'm'];
function pose(u) { // smooth curve through the points above
  let i = 0; while (i < PATH.length - 2 && u > PATH[i + 1].u) i++; const a = PATH[i], b = PATH[i + 1], z = PATH[Math.max(0, i - 1)], c = PATH[Math.min(PATH.length - 1, i + 2)], h = b.u - a.u, t = clamp((u - a.u) / h), t2 = t * t, t3 = t2 * t;
  const q = (Z, A, B, C) => { const m0 = a === z ? (B - A) / h : (B - Z) / (b.u - z.u), m1 = c === b || c.u === 7 ? (B - A) / h * 0.4 : (C - A) / (c.u - a.u); return (2 * t3 - 3 * t2 + 1) * A + (t3 - 2 * t2 + t) * h * m0 + (-2 * t3 + 3 * t2) * B + (t3 - t2) * h * m1; };
  const o = { p: [0, 1, 2].map(j => q(z.p[j], a.p[j], b.p[j], c.p[j])), t: [0, 1, 2].map(j => q(z.t[j], a.t[j], b.t[j], c.t[j])) }; const e = t * t * (3 - 2 * t); for (const k of KEYS) o[k] = mix(a[k], b[k], e); return o;
}
export const STOPS = 6;
/** slows the camera down around each stop */
export const dwell = u => { const i = Math.floor(u), f = u - i; return i + f - Math.sin(f * Math.PI * 2) / (Math.PI * 2) * 0.86; };

const canvasTex = (w, h, draw, srgb) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.colorSpace = THREE.NoColorSpace; return t; };
const star = (g, x, y, r, n = 8, k = 0.72) => { g.beginPath(); for (let i = 0; i < n * 2; i++) { const a = i * Math.PI / n - Math.PI / 2, q = i % 2 ? r * k : r; g.lineTo(x + q * Math.cos(a), y + q * Math.sin(a)); } g.closePath(); };
const script = () => canvasTex(2048, 1024, (g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.direction = 'rtl'; g.textBaseline = 'middle'; const L = ['صلح وعدل وحوار واتفاق', 'حوار واتفاق وثقة وأمان', 'عدل وإنصاف وصلح ووفاق', 'كلمة طيبة وعهد محفوظ']; for (let i = 0; i < 6; i++) { g.font = `700 ${i % 2 ? 190 : 230}px "Aref Ruqaa", "Reem Kufi", serif`; g.textAlign = 'center'; const t = L[i % 4], y = (i + 0.5) * h / 6, m = g.measureText(t).width; for (const X of [-w / 4, w / 4, w * 3 / 4, w * 5 / 4]) { g.save(); g.translate(X + (i % 2) * w / 4, y); g.scale(w / 2 / m * 0.98, 0.92); g.fillText(t, 0, 0); g.restore(); } } });
const gold = () => canvasTex(512, 512, (g, w) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, w); g.strokeStyle = '#fff'; g.lineWidth = 13; for (const [x, y, r] of [[256, 256, 236], [256, 256, 150], [0, 0, 150], [512, 0, 150], [0, 512, 150], [512, 512, 150]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); star(g, x, y, r * 0.78); g.stroke(); } g.fillStyle = '#fff'; star(g, 256, 256, 62); g.fill(); });
const rug = () => canvasTex(1536, 1180, (g, w, h) => { const f = (c, i) => { g.fillStyle = c; g.fillRect(i, i, w - 2 * i, h - 2 * i); }; f('#efd9b8', 0); f('#a8322c', 16); f('#f0c069', 56); f('#1c6f76', 68); for (let x = 116; x < w - 90; x += 58.3) for (const y of [112, h - 112]) { g.fillStyle = '#f3dcb4'; star(g, x, y, 21); g.fill(); g.fillStyle = '#a8322c'; star(g, x, y, 9); g.fill(); } for (let y = 170; y < h - 130; y += 58.3) for (const x of [112, w - 112]) { g.fillStyle = '#f3dcb4'; star(g, x, y, 21); g.fill(); g.fillStyle = '#a8322c'; star(g, x, y, 9); g.fill(); } f('#f0c069', 156); f('#b23a30', 168); g.lineWidth = 5; for (let y = 230; y < h - 180; y += 90) for (let x = 230 + (((y - 230) / 90) % 2) * 58; x < w - 190; x += 116) { g.fillStyle = '#c9553f'; star(g, x, y, 34); g.fill(); g.fillStyle = '#7e211f'; star(g, x, y, 14); g.fill(); } const X = w / 2, Y = h / 2; for (const [r, c] of [[330, '#f0c069'], [312, '#1c6f76'], [240, '#f3dcb4'], [226, '#a8322c'], [150, '#f0c069'], [136, '#1c6f76'], [60, '#f3dcb4']]) { g.fillStyle = c; star(g, X, Y, r, 8, 0.78); g.fill(); } });

export function createScene(canvas, { low = false } = {}) {
  const gl = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); gl.outputColorSpace = THREE.LinearSRGBColorSpace; gl.toneMapping = THREE.NoToneMapping; gl.autoClear = true; gl.info.autoReset = true;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(40, 1, 0.12, 400), mir = new THREE.PerspectiveCamera(40, 1, 0.12, 400), sunCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 320), SM = low ? 1536 : 3072;
  const sh = new THREE.WebGLRenderTarget(SM, SM, { depthTexture: new THREE.DepthTexture(SM, SM, THREE.UnsignedIntType) }); sh.texture.generateMipmaps = false;
  const refl = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: low ? 0 : 2 });
  const hm = new THREE.WebGLRenderTarget(1024, 1024, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const U = { uSun: { value: V3(0, 1, 0) }, uSunC: { value: col('#fff') }, uZen: { value: col('#fff') }, uHor: { value: col('#fff') }, uLow: { value: col('#fff') }, uGround: { value: col('#fff') }, uNight: { value: 0 }, uTime: { value: 0 }, uFog: { value: 0.004 }, uMist: { value: 0 }, tShadow: { value: sh.depthTexture }, tHeight: { value: hm.texture }, uShadowM: { value: new THREE.Matrix4() }, uShadowTexel: { value: 1 / SM }, uShadowWorld: { value: 0.03 }, uClip: { value: 0 }, uLinear: { value: 0 }, uLamp: { value: LAMPS }, uLampOn: { value: 0 }, tScript: { value: script() }, tGold: { value: gold() }, tRug: { value: rug() }, tRefl: { value: refl.texture }, uRes: { value: new THREE.Vector2(1, 1) }, uHasRefl: { value: low ? 0 : 1 }, uPx: { value: 800 }, uH: { value: 0 } };
  const mk = (s, o = {}) => new THREE.ShaderMaterial({ ...s, uniforms: U, defines: { TAPS: low ? 6 : 10 }, ...o });
  const solid = mk(SOLID, { side: THREE.DoubleSide }), depth = mk(DEPTH, { side: THREE.DoubleSide });
  const fixed = new THREE.Group(), moving = new THREE.Group(); fixed.add(...buildCity(solid)); const W = wheel(solid); W.position.set(POS.wheel[0], 10.9, POS.wheel[1]); W.rotation.y = 0.5; moving.add(W);
  const boats = []; const B1 = abra(solid), B2 = dhow(solid); const boat = (m, x, z, dir, sp, a, b, s = 1) => { const q = new THREE.Mesh(m.geometry, solid); q.frustumCulled = false; q.scale.setScalar(s); moving.add(q); boats.push({ q, x, z, dir, sp, a, b }); };
  boat(B1, 22, 10.3, -1, 0.5, -4, 50); boat(B1, 27.4, 11.9, -1, 0.34, -4, 50); boat(B1, 13, 9.4, 1, 0.42, -4, 50); boat(B1, 6, 11.5, 1, 0.38, -4, 50); boat(B1, 38, 10.2, 1, 0.4, -4, 50); boat(B2, 17.5, 11.2, -1, 0.16, -14, 48, 0.95); boat(B2, -44, 27, 1, 0.12, -56, -40, 0.95); boat(B2, -30, -4, -1, 0.2, -48, -26); boat(B2, -14, 45, 1, 0.24, -30, 14);
  const water = new THREE.Mesh(new THREE.CircleGeometry(57.75, 128).rotateX(-Math.PI / 2), mk(WATER)), dome = new THREE.Mesh(new THREE.SphereGeometry(50, 32, 24), mk(SKY, { side: THREE.BackSide, depthWrite: false })); dome.frustumCulled = false; dome.renderOrder = 1; water.renderOrder = 0;
  const N = low ? 900 : 2200, jp = new Float32Array(N * 3), jj = new Float32Array(N * 4); for (let i = 0; i < N; i++) { const ring = i % 3, a = (((i * 7) % 40) / 40) * 6.283, r = [4.4, 2.9, 1.2][ring]; jp.set([POS.lake[0] + r * Math.cos(a), 0.4, POS.lake[1] + r * Math.sin(a)], i * 3); const k = 0.1 + Math.random() * 0.22; jj.set([Math.cos(a + ring) * k, Math.sin(a + ring) * k, ring + a, Math.random()], i * 4); }
  const jg = new THREE.BufferGeometry(); jg.setAttribute('position', new THREE.BufferAttribute(jp, 3)); jg.setAttribute('aJ', new THREE.BufferAttribute(jj, 4)); const jets = new THREE.Points(jg, new THREE.ShaderMaterial({ ...JET, uniforms: U, transparent: true, depthWrite: false })); jets.frustumCulled = false; jets.renderOrder = 3;
  scene.add(fixed, moving, water, dome, jets);
  const bakeHeights = () => { const c = new THREE.OrthographicCamera(-60, 60, 60, -60, 0.1, 80); c.up.set(0, 0, -1); c.position.set(0, 60, 0); c.lookAt(0, 0, 0); moving.visible = water.visible = dome.visible = jets.visible = false; scene.overrideMaterial = depth; U.uH.value = 1; gl.setRenderTarget(hm); gl.setClearColor(0, 1); gl.clear(); gl.render(scene, c); U.uH.value = 0; scene.overrideMaterial = null; gl.setRenderTarget(null); moving.visible = water.visible = dome.visible = jets.visible = true; };

  let w = 1, h = 1, dpr = 1, rtl = false, narrow = false, last = 0, slow = 0, fast = 0, maxD = 1.6, busy = true; const S = { u: 0 }, drift = { x: 0, y: 0, tx: 0, ty: 0 }, tmp = V3(), L = V3();
  const size = () => { const r = canvas.parentElement.getBoundingClientRect(); w = Math.max(2, r.width); h = Math.max(2, r.height); narrow = w / h < 1.05; gl.setPixelRatio(dpr); gl.setSize(w, h, false); gl.getDrawingBufferSize(U.uRes.value); refl.setSize(U.uRes.value.x >> 1, U.uRes.value.y >> 1); U.uPx.value = U.uRes.value.y * 1.4; };
  maxD = Math.min(devicePixelRatio || 1, low ? 1.25 : 1.6); dpr = maxD;
  function light(d) { const i = Math.min(DAY.length - 2, Math.floor(d)), a = DAY[i], b = DAY[i + 1], t = clamp(d - i), az = mix(a.az, b.az, t) * Math.PI / 180, el = mix(a.el, b.el, t) * Math.PI / 180; U.uSun.value.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)); for (const [k, u] of [['sun', 'uSunC'], ['zen', 'uZen'], ['hor', 'uHor'], ['low', 'uLow'], ['gnd', 'uGround']]) U[u].value.lerpColors(a[k], b[k], t); U.uNight.value = mix(a.night, b.night, t); U.uLampOn.value = mix(a.lamp, b.lamp, t); }
  function draw(u, time) {
    const q = pose(u), far = narrow ? 1 + 0.55 * clamp(1 - u * 2.2) + (u > 6.5 ? 0.12 : 0) : 1; light(q.d); U.uFog.value = q.g; U.uMist.value = q.m; U.uTime.value = time;
    L.set(...q.t); cam.position.set(...q.p).sub(L).multiplyScalar(far).add(L); const near = cam.position.distanceTo(L), k = Math.min(near, 40) * 0.028; cam.fov = narrow ? Math.min(78, q.f * 1.22) : q.f + (rtl ? 7 * clamp(1 - u * 1.8) : 0); cam.aspect = w / h;
    tmp.set(L.z - cam.position.z, 0, -(L.x - cam.position.x)).normalize(); cam.position.addScaledVector(tmp, drift.x * k); cam.position.y = Math.max(0.6, cam.position.y - drift.y * k * 0.5); cam.lookAt(L);
    const dx = narrow ? 0 : -q.s * w * (rtl ? -1 : 1), dy = narrow ? h * (u > 6.5 ? 0.24 : 0.17) : 0; cam.setViewOffset(w, h, dx, dy, w, h); cam.updateMatrixWorld();
    water.scale.setScalar(1 + 7 * clamp((u - 0.25) / 0.6) ** 2);
    // sun shadows, sized to what the camera is looking at
    const R = clamp(near * 1.15, 13, 64), c = tmp.copy(L).lerp(cam.position, 0.25).setY(2); if (R > 60) c.set(0, 2, 0); const sx = 2 * R / SM; sunCam.left = sunCam.bottom = -R; sunCam.right = sunCam.top = R; sunCam.position.copy(c).addScaledVector(U.uSun.value, 130); sunCam.lookAt(c); sunCam.updateProjectionMatrix(); sunCam.updateMatrixWorld(); U.uShadowWorld.value = sx; U.uShadowM.value.multiplyMatrices(sunCam.projectionMatrix, sunCam.matrixWorldInverse);
    W.rotation.z = time * 0.035; for (const b of boats) { const n = b.b - b.a, x = b.a + (((b.x + b.dir * b.sp * time - b.a) % n) + n) % n; b.q.position.set(x, 0.02 + Math.sin(time * 1.1 + b.x) * 0.025, b.z); b.q.rotation.set(Math.sin(time * 0.8 + b.z) * 0.03, b.dir > 0 ? 0 : Math.PI, 0); }
    water.visible = dome.visible = jets.visible = false; scene.overrideMaterial = depth; gl.setRenderTarget(sh); gl.clear(); gl.render(scene, sunCam); scene.overrideMaterial = null; dome.visible = true;
    if (U.uHasRefl.value) { mir.fov = cam.fov; mir.aspect = cam.aspect; mir.position.copy(cam.position); mir.position.y *= -1; mir.lookAt(L.x, -L.y, L.z); mir.setViewOffset(w, h, dx, -dy, w, h); mir.updateMatrixWorld(); U.uClip.value = U.uLinear.value = 1; gl.setRenderTarget(refl); gl.clear(); gl.render(scene, mir); U.uClip.value = U.uLinear.value = 0; }
    water.visible = true; jets.visible = U.uNight.value > 0.02 || (u > 3.3 && u < 4.6); gl.setRenderTarget(null); gl.render(scene, cam);
  }
  size(); bakeHeights();
  return {
    S, draw, size, U, gl, cam,
    setRtl(v) { rtl = v; }, isNarrow: () => narrow,
    move(host) { if (canvas.parentElement !== host) { host.prepend(canvas); size(); } },
    point(x, y) { drift.tx = x; drift.ty = y; },
    redoScript() { U.tScript.value.dispose(); U.tScript.value = script(); },
    /** one frame; lowers the resolution by itself on slow machines */
    frame(u, now) { const dt = now - last; last = now; drift.x += (drift.tx - drift.x) * 0.05; drift.y += (drift.ty - drift.y) * 0.05; draw(u, now / 1000); if (dt > 0 && dt < 400) { if (dt > 27) { slow++; fast = 0; } else { slow = Math.max(0, slow - 0.5); fast++; } if (slow > 14 && dpr > 0.62) { dpr = Math.max(0.6, dpr * 0.84); slow = 0; size(); } } },
  };
}
