// Builds the miniature Dubai: every shape is made here in code, nothing is downloaded.
import * as THREE from 'three';
const lin = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
const { PI, sin, cos, sqrt, abs, max, min, atan2, hypot } = Math, TAU = PI * 2;
let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
export const K = { stone: 0, windows: 1, glass: 2, script: 3, gold: 4, lattice: 5, rug: 6, leaf: 7, sail: 8, lamp: 9 };
export const C = { white: '#f3ece3', sand: '#e2c6a5', coral: '#d9b394', rose: '#d59f86', pale: '#ead9c6', teal: '#6fa5aa', sea: '#0f6f76', blue: '#8bb4c2', gold: '#d9a441', wood: '#6b4227', leaf: '#3f5a37', steel: '#c3ccce', red: '#b8432f', trav: '#e6d3bd', road: '#a79c92', saffron: '#eaa23a' };

/** Collects many shapes into one drawable. */
export class Kit {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.m = []; this.stack = new THREE.Matrix4(); }
  at(x, y, z, ry, f, s = 1) { const keep = this.stack.clone(); this.stack.multiply(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry || 0, 0)), new THREE.Vector3(s, s, s))); f(); this.stack = keep; }
  add(g, col, { k = 0, gloss = 0.04, metal = 0, lit = 1, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s, us = 1, vs = 1 } = {}) {
    if (g.index) g = g.toNonIndexed(); if (!g.attributes.normal) g.computeVertexNormals();
    const M = this.stack.clone().multiply(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), s ? new THREE.Vector3(...s) : new THREE.Vector3(1, 1, 1)));
    const NM = new THREE.Matrix3().getNormalMatrix(M), P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, a = new THREE.Vector3(), [r, G, b] = lin(col);
    for (let i = 0; i < P.count; i++) { a.fromBufferAttribute(P, i).applyMatrix4(M); this.p.push(a.x, a.y, a.z); a.fromBufferAttribute(N, i).applyMatrix3(NM).normalize(); this.n.push(a.x, a.y, a.z); this.u.push(U ? U.getX(i) * us : 0, U ? U.getY(i) * vs : 0); this.c.push(r, G, b); this.m.push(k, gloss, metal, lit); }
    g.dispose(); return this;
  }
  box(w, h, d, x, y, z, col, o = {}) { return this.add(new THREE.BoxGeometry(w, h, d), col, { x, y: y + h / 2, z, ...o }); }
  cyl(r0, r1, h, x, y, z, col, o = {}, seg = 20) { let g = new THREE.CylinderGeometry(r1, r0, h, seg); if (o.k) { g = g.toNonIndexed(); g.computeVertexNormals(); } return this.add(g, col, { x, y: y + h / 2, z, ...o }); }
  bar(a, b, r, col, o = {}, seg = 6) { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), g = new THREE.CylinderGeometry(r, r, d.length(), seg); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())); const m = A.add(B).multiplyScalar(0.5); return this.add(g, col, { x: m.x, y: m.y, z: m.z, ...o }); }
  /** flat outline [x,z] raised from y to y+h */
  slab(pts, y, h, col, o = {}) { const s = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z))); return this.add(new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false }).rotateX(-PI / 2), col, { y, ...o }); }
  /** surface from f(u,v) -> [x,y,z] */
  surf(f, nu, nv, col, o = {}) { const p = [], u = [], q = (i, j) => { p.push(...f(i / nu, j / nv)); u.push(i / nu, j / nv); }; for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { q(i, j); q(i + 1, j); q(i + 1, j + 1); q(i, j); q(i + 1, j + 1); q(i, j + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2));
    // smooth normals from the function itself
    const e = 1e-3, n = [], A = new THREE.Vector3(), B = new THREE.Vector3(), O = new THREE.Vector3(); for (let i = 0; i < u.length; i += 2) { const a = min(u[i], 1 - e), b = min(u[i + 1], 1 - e); O.set(...f(a, b)); A.set(...f(a + e, b)).sub(O); B.set(...f(a, b + e)).sub(O); A.cross(B).normalize(); n.push(A.x, A.y, A.z); } g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); return this.add(g, col, o); }
  mesh(mat) { const g = new THREE.BufferGeometry(), f = (n, a, s) => g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(a), s)); f('position', this.p, 3); f('normal', this.n, 3); f('uv', this.u, 2); f('aColor', this.c, 3); f('aMat', this.m, 4); const m = new THREE.Mesh(g, mat); m.frustumCulled = false; return m; }
}
const arc = (r, a0, a1, n) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [r * cos(a), r * sin(a)]; });
/** pointed Gulf arch outline from (x,y), w wide, h tall */
const arch = (P, x, y, w, h) => { const sp = y + h - w * 0.62, c = x + w / 2; P.moveTo(x, y); P.lineTo(x, sp); P.quadraticCurveTo(x, y + h - w * 0.2, c, y + h); P.quadraticCurveTo(x + w, y + h - w * 0.2, x + w, sp); P.lineTo(x + w, y); P.closePath(); return P; };
const wallGeo = (w, h, d, holes, step = 0) => { const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h); if (step) { const n = max(3, Math.round(w / step) | 1), q = w / n; for (let i = 0; i < n; i++) { const X = w / 2 - i * q, up = i % 2 ? 0 : 0.16; s.lineTo(X, h + up); s.lineTo(X - q, h + up); } } s.lineTo(-w / 2, h); s.closePath(); for (const [x, y, a, b] of holes) s.holes.push(arch(new THREE.Path(), x - a / 2, y, a, b)); return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 10 }).translate(0, 0, -d / 2); };

export const POS = { burj: [8, -17], frame: [-5, -2], museum: [24, -9], sail: [-34, 12], wheel: [-37, -17], house: [2, 22], lake: [7, -7], palm: [-31, 37] };
export const HOUSE = { w: 9.4, d: 7, h: 3.3 };

function burj(k) {
  const H = 42, st = C.steel, o = { k: K.glass, gloss: 0.7, metal: 0.35 };
  k.at(POS.burj[0], 0.35, POS.burj[1], 0.35, () => {
    k.cyl(6.6, 6.6, 0.25, 0, 0, 0, C.pale, {}, 40); k.cyl(5.4, 5.2, 0.5, 0, 0.2, 0, C.white, {}, 40);
    for (let w = 0; w < 3; w++) for (let j = 0; j < 9; j++) {
      const t = (j * 3 + w) / 26, h = H * (0.8 - 0.7 * Math.pow(t, 0.82)), L = 0.75 + j * 0.46, r = 0.62 - j * 0.012, s = [];
      for (let i = 0; i <= 8; i++) { const a = -PI / 2 + PI * i / 8; s.push([L + r * cos(a), r * sin(a)]); } s.push([0, r], [0, -r]);
      k.at(0, 0, 0, w * TAU / 3, () => { k.slab(s, 0, h, st, o); k.slab(s.map(([x, z]) => [x * 1.012, z * 1.05]), h * 0.62 - j * 0.6, 0.12, C.white, { gloss: 0.4 }); k.bar([L + r * 0.4, h, 0], [L + r * 0.4, h + 0.7, 0], 0.03, C.white); });
    }
    k.cyl(1.05, 0.95, H * 0.83, 0, 0, 0, st, o, 12); let y = H * 0.83; for (const [r, h] of [[0.72, 1.8], [0.5, 1.7], [0.33, 1.7], [0.2, 1.6], [0.1, 1.7], [0.045, 1.6]]) { k.cyl(r, r * 0.86, h, 0, y, 0, st, { ...o, gloss: 0.8 }, 12); y += h; }
  });
}
function sailHotel(k) {
  const H = 17, prof = y => { const t = y / H; return 5.9 * sqrt(max(0, 1 - Math.pow(t, 1.75))) * (1 + 0.16 * sin(t * PI)); };
  k.at(POS.sail[0], 0, POS.sail[1], -0.42, () => {
    k.add(new THREE.CylinderGeometry(6.4, 7.4, 0.9, 40), C.trav, { y: 0.1, x: 2 }); k.box(17, 0.22, 1, 14, 0.3, 0, C.trav); k.at(2, 0.5, 0, 0, () => k.cyl(5, 4.7, 0.5, 0, 0, 0, C.white, {}, 32));
    const y0 = 1; k.at(-1, y0, 0, 0, () => {
      const wz = y => prof(y) * 0.5 + 0.16;
      for (const s of [1, -1]) k.surf((u, v) => { const y = v * H * 0.985; const q = s > 0 ? u : 1 - u; return [prof(y) * q, y, s * wz(y) * q]; }, 8, 28, C.blue, { k: K.glass, gloss: 0.6 });
      k.surf((u, v) => { const y = v * H * 0.985, a = (0.5 - u) * 2; return [prof(y) * (1 + 0.2 * (1 - a * a)), y, wz(y) * a]; }, 14, 32, C.white, { k: K.sail, gloss: 0.1, vs: 1.4 });
      for (const s of [1, -1]) { let q; for (let i = 0; i <= 26; i++) { const y = H * i / 26, p = [prof(y) + 0.42, y, s * (wz(y) + 0.3)]; if (q) { k.bar(q, p, 0.15, C.white, { gloss: 0.3 }, 8); } q = p; } for (let i = 0; i < 4; i++) { const y = 1 + i * 3.5; k.bar([0, y, s * 0.35], [prof(y + 3) + 0.4, y + 3, s * (wz(y + 3) + 0.3)], 0.09, C.white, { gloss: 0.3 }); } }
      k.cyl(0.34, 0.22, H + 1, 0, 0, 0, C.white, { gloss: 0.4 }, 12); k.cyl(0.13, 0.03, 4.2, 0, H + 1, 0, C.white, { gloss: 0.4 }, 8);
      k.cyl(0.85, 1.35, 0.18, 1.6, H * 0.87, 2.3, C.white, {}, 28); k.cyl(1.3, 1.3, 0.05, 1.6, H * 0.87 + 0.18, 2.3, C.sea, {}, 28); k.bar([1.6, H * 0.87, 2.3], [1.4, H * 0.75, 0.6], 0.16, C.white);
      k.box(1.3, 0.55, 4.6, -0.9, H * 0.83, 0, C.white, { k: K.glass, gloss: 0.4 });
    });
  });
}
function frame(k) {
  const W = 9.4, H = 14.5, t = 1.35, d = 1.5, o = (u, v) => ({ k: K.gold, gloss: 0.5, metal: 0.5, us: u, vs: v });
  k.at(POS.frame[0], 0.35, POS.frame[1], atan2(12, -14) + PI, () => {
    k.box(14, 0.3, 7, 0, 0, 0, C.white); k.box(11.4, 0.8, 3.2, 0, 0.3, 0, C.pale, { k: K.glass, gloss: 0.4 });
    for (const s of [1, -1]) { k.box(t, H, d, s * (W - t) / 2, 0.9, 0, C.gold, o(1, H / t)); k.box(t * 0.5, H, d + 0.12, s * (W - t) / 2, 0.9, 0, C.pale, { k: K.glass, gloss: 0.7 }); }
    k.box(W, t, d, 0, H + 0.9 - t, 0, C.gold, o(W / t, 1)); k.box(W - t * 2, 0.4, d + 0.12, 0, H + 0.4 - t / 2 + 0.3, 0, C.teal, { k: K.glass, gloss: 0.8 }); k.box(W - 2 * t, 0.7, d, 0, 0.9, 0, C.gold, o(W / t, 0.5));
  });
}
function museum(k) {
  k.at(POS.museum[0], 0.35, POS.museum[1], -0.75, () => {
    k.add(new THREE.SphereGeometry(6, 40, 14, 0, TAU, 0, PI / 2), C.leaf, { k: K.leaf, s: [1.1, 0.36, 0.95] }); k.cyl(7.4, 7.2, 0.22, 0, 0, 0, C.trav, {}, 44);
    const f = (u, v) => { const a = u * TAU, b = v * TAU, w = 1.18 + 0.34 * cos(a + 0.55), cx = cos(a), cy = sin(a), R = 1; const nx = cos(b), nz = sin(b); const px = 4.1 * cx * R, py = 3.05 * cy * R, l = hypot(cx / 4.1, cy / 3.05), ox = cx / 4.1 / l, oy = cy / 3.05 / l; return [px + ox * nx * w, py + oy * nx * w, nz * w * 1.55]; };
    k.surf((u, v) => f(1 - u, v), 72, 28, '#93a5aa', { k: K.script, gloss: 0.75, metal: 0.75, y: 5.9, us: 1, vs: 1 });
  });
}
export function wheel(mat) {
  const k = new Kit(), R = 9; k.add(new THREE.TorusGeometry(R, 0.2, 8, 80), C.white, { gloss: 0.3 }); k.add(new THREE.TorusGeometry(R - 0.65, 0.09, 6, 80), C.white, { gloss: 0.3 });
  for (let i = 0; i < 48; i++) { const a = i / 48 * TAU; k.bar([0.5 * cos(a), 0.5 * sin(a), i % 2 ? 0.5 : -0.5], [(R - 0.2) * cos(a), (R - 0.2) * sin(a), 0], 0.028, C.white, {}, 4); if (!(i % 2)) k.add(new THREE.SphereGeometry(0.42, 12, 8), C.teal, { x: (R + 0.55) * cos(a), y: (R + 0.55) * sin(a), s: [1, 1, 1.5], gloss: 0.8, k: K.glass, lit: 1.6 }); }
  k.add(new THREE.CylinderGeometry(0.75, 0.75, 2.6, 20).rotateX(PI / 2), C.white, { gloss: 0.4 }); return k.mesh(mat);
}
function wheelBase(k) { k.at(POS.wheel[0], 0, POS.wheel[1], 0.5, () => { k.cyl(9, 8.4, 0.75, 0, -0.2, 0, C.trav, {}, 48); for (const s of [1, -1]) for (const q of [1, -1]) k.bar([q * 4.8, 0.5, s * 2.9], [0, 10.9, s * 1.1], 0.34, C.white, { gloss: 0.3 }, 10); k.box(9, 1, 4.4, 0, 0.5, 0, C.white, { k: K.windows }); }); }
function palmIsland(k) {
  const [x, z] = POS.palm; k.at(x, 0, z, 0.72, () => { const o = {}; k.slab([[-0.6, 8.5], [-0.6, -7], [0.6, -7], [0.6, 8.5]], -0.1, 0.32, C.sand, o);
    for (let i = 0; i < 8; i++) for (const s of [1, -1]) { const z0 = 5 - i * 1.35, L = 5.4 * sin(PI * (0.24 + i * 0.075)), a = [], b = []; for (let j = 0; j <= 8; j++) { const t = j / 8, X = s * (0.4 + L * t), Z = z0 - t * t * 1.5 - t * 0.6; a.push([X, Z - 0.24]); b.unshift([X, Z + 0.24]); } const P = [...a, ...b]; k.slab(s > 0 ? P : P.reverse(), -0.1, 0.28, C.sand, o); for (let j = 1; j < 8; j += 1) { const t = j / 8; k.box(0.24, 0.2, 0.2, s * (0.4 + L * t), 0.18, z0 - t * t * 1.5 - t * 0.6, j % 2 ? C.white : C.coral); } }
    const ring = (a, b) => k.slab([...arc(9.4, a, b, 24), ...arc(8.7, b, a, 24)], -0.1, 0.36, C.sand, o); ring(-PI * 0.98, -PI * 0.7); ring(-PI * 0.68, -PI * 0.32); ring(-PI * 0.3, -PI * 0.02);
    k.box(2.6, 1.4, 0.7, 0, 0.2, -9, C.rose, { k: K.windows }); k.box(0.8, 1.9, 0.8, 0, 0.2, -9, C.rose, { k: K.windows }); });
}
function windTower(k, x, z, s, h) { k.at(x, 0, z, 0, () => { k.box(s, h, s, 0, 0, 0, C.sand); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (let i = -1; i <= 1; i++) { const t = s * 0.27 * i, e = s / 2 + 0.004; k.box(a ? 0.02 : s * 0.17, h * 0.34, b ? 0.02 : s * 0.17, a * e + (b ? t : 0), h * 0.58, b * e + (a ? t : 0), '#4a3527'); }
    k.box(s * 1.12, 0.09, s * 1.12, 0, h, 0, C.pale); k.box(s * 1.08, 0.07, s * 1.08, 0, h * 0.53, 0, C.pale); for (let i = -1; i <= 1; i++) { k.bar([-s * 0.75, h * 0.75, i * s * 0.3], [s * 0.75, h * 0.75, i * s * 0.3], 0.025, C.wood, {}, 5); k.bar([i * s * 0.3, h * 0.88, -s * 0.75], [i * s * 0.3, h * 0.88, s * 0.75], 0.025, C.wood, {}, 5); } }); }
function oldHouse(k, x, z, w, d, h, ry, tower) { k.at(x, 0.35, z, ry, () => { const c = [C.sand, C.coral, C.pale][(rnd() * 3) | 0]; k.box(w, h, d, 0, 0, 0, c);
    for (const s of [1, -1]) { k.box(w + 0.08, 0.16, 0.1, 0, h, s * d / 2, c); k.box(0.1, 0.16, d + 0.08, s * w / 2, h, 0, c); const n = max(2, (w / 0.8) | 0); for (let i = 0; i < n; i++) { const X = -w / 2 + w * (i + 0.5) / n, door = i === (n >> 1); k.add(wallGeo(0.36, door ? 0.95 : 0.6, 0.02, []), door ? C.sea : '#5a4231', { x: X, y: door ? 0 : h * 0.42, z: s * (d / 2 + 0.012) }); } const m = max(2, (d / 0.8) | 0); for (let i = 0; i < m; i++) k.box(0.02, 0.5, 0.26, s * (w / 2 + 0.01), h * 0.45, -d / 2 + d * (i + 0.5) / m, '#5a4231'); }
    if (tower) windTower(k, (rnd() < 0.5 ? -1 : 1) * (w / 2 - 0.55), -(d / 2 - 0.55), 0.95, h + 1.7 + rnd() * 0.7); }); }

function house(k) {
  const { w, d, h } = HOUSE, T = 0.32, wl = C.pale, fl = 0.5; k.at(POS.house[0], 0, POS.house[1], 0, () => {
    k.box(w + 1.6, 0.16, d + 3.4, 0, fl - 0.16, 0.9, C.trav); for (let i = 0; i < 9; i++) for (let j = 0; j < 9; j++) if ((i + j) % 2) k.box(1.14, 0.012, 1.14, -4.6 + i * 1.15, fl, -3.3 + j * 1.15 + 0.6, C.white, { gloss: 0.12 });
    k.at(0, fl, 0, 0, () => {
      // north wall: the great arch towards the creek and the skyline
      k.add(wallGeo(w, h, T, [[0, 0, 2.9, 2.95], [-3.05, 0.75, 1.5, 1.85], [3.05, 0.75, 1.5, 1.85]], 0.36), wl, { z: -d / 2 });
      for (const s of [1, -1]) { k.add(new THREE.PlaneGeometry(1.5, 1.9), C.wood, { k: K.lattice, x: s * 3.05, y: 1.7, z: -d / 2, us: 5, vs: 6.3 }); }
      // west wall: three carved screens that the low sun comes through
      k.add(wallGeo(d, h, T, [[-2.1, 0.55, 1.5, 2.15], [0, 0.55, 1.5, 2.15], [2.1, 0.55, 1.5, 2.15]], 0.36), wl, { x: -w / 2, ry: PI / 2 }); for (const z of [-2.1, 0, 2.1]) k.add(new THREE.PlaneGeometry(1.5, 2.2), C.wood, { k: K.lattice, x: -w / 2, y: 1.65, z, ry: PI / 2, us: 4, vs: 5.9 });
      // east wall with book niches
      k.add(wallGeo(d, h, T, [[-2.1, 0.7, 1.5, 1.95], [0, 0.7, 1.5, 1.95], [2.1, 0.7, 1.5, 1.95]], 0.36), wl, { x: w / 2, ry: PI / 2 }); k.box(0.1, h * 0.93, d, w / 2 + 0.42, 0, 0, C.coral); const B = ['#0f6f76', '#8f3a2c', '#d9a441', '#24474d', '#b98a5c', '#e9dcc9']; for (const z of [-2.1, 0, 2.1]) for (let r = 0; r < 4; r++) { const y = 0.7 + r * 0.42; k.box(0.55, 0.035, 1.5, w / 2 + 0.14, y, z, C.wood); if (r < 4) for (let b = 0, q = z - 0.68; q < z + 0.62 && b < 14; b++) { const t = 0.06 + rnd() * 0.05, H = 0.24 + rnd() * 0.1; if (rnd() > 0.1 && !(r === 3 && abs(q - z) > 0.3)) k.box(0.3, H, t, w / 2 + 0.06, y + 0.035, q + t / 2, B[(rnd() * 6) | 0]); q += t + 0.006; } }
      for (const s of [1, -1]) { k.box(0.62, h + 0.35, 0.62, s * w / 2, 0, d / 2, wl); k.box(0.76, 0.1, 0.76, s * w / 2, h + 0.35, d / 2, C.white); }
      for (let i = 0; i < 8; i++) k.bar([-w / 2, h - 0.2, -3 + i * 0.86], [w / 2, h - 0.2, -3 + i * 0.86], 0.065, C.wood, {}, 8);
      // carpet, low seats on three sides, cushions
      k.add(new THREE.PlaneGeometry(5.6, 4.3).rotateX(-PI / 2), C.red, { k: K.rug, y: 0.03, z: 0.1 }); const seat = (x, z, L, ry) => k.at(x, 0, z, ry, () => { k.box(L, 0.2, 0.85, 0, 0, 0, C.wood); k.box(L - 0.04, 0.17, 0.82, 0, 0.2, 0.02, C.sea); k.box(L - 0.04, 0.025, 0.12, 0, 0.372, 0.3, C.saffron); const n = Math.round(L / 0.82); for (let i = 0; i < n; i++) { const X = -L / 2 + L * (i + 0.5) / n; k.add(new THREE.BoxGeometry(L / n - 0.05, 0.46, 0.18, 1, 1, 1), i % 2 ? C.sea : C.saffron, { x: X, y: 0.62, z: -0.28, rx: -0.2 }); } });
      seat(-4.05, 0, 5.6, PI / 2); seat(4.05, 0, 5.6, -PI / 2); seat(-2.95, -2.9, 2.3, 0); seat(2.95, -2.9, 2.3, 0);
      // the table: one file between two sides
      k.box(2.3, 0.07, 1.25, 0, 0.42, 0.1, C.wood, { gloss: 0.35 }); k.box(2.1, 0.02, 1.05, 0, 0.49, 0.1, '#8a5a36', { gloss: 0.5 }); for (const x of [-1, 1]) for (const z of [-0.45, 0.65]) k.cyl(0.05, 0.07, 0.42, x, 0, z, C.wood, {}, 8);
      k.box(0.62, 0.06, 0.8, 0, 0.51, 0.1, C.sea, { ry: 0.12 }); k.box(0.56, 0.02, 0.74, 0, 0.57, 0.1, C.white, { ry: 0.12 }); k.box(0.64, 0.014, 0.07, 0, 0.592, 0.1, C.saffron, { ry: 0.12 }); for (const s of [1, -1]) { k.box(0.4, 0.012, 0.5, s * 0.72, 0.51, 0.14, C.white, { ry: -s * 0.15 }); k.bar([s * 0.5, 0.53, 0.3], [s * 0.62, 0.53, 0.0], 0.012, C.gold, { metal: 0.6, gloss: 0.7 }); k.cyl(0.035, 0.05, 0.07, s * 0.62, 0.51, -0.28, C.white, { gloss: 0.4 }, 12); }
      // dallah: the coffee pot
      k.at(0, 0.51, -0.38, 0.6, () => { const p = [[0, 0], [0.13, 0], [0.14, 0.03], [0.1, 0.12], [0.06, 0.2], [0.08, 0.26], [0.085, 0.28], [0.03, 0.34], [0.012, 0.4], [0, 0.41]].map(a => new THREE.Vector2(...a)), o = { metal: 0.8, gloss: 0.9 }; k.add(new THREE.LatheGeometry(p, 20), C.gold, o); k.bar([0.09, 0.12, 0], [0.22, 0.29, 0], 0.018, C.gold, o); k.add(new THREE.TorusGeometry(0.09, 0.013, 6, 14, PI), C.gold, { ...o, x: -0.08, y: 0.16, rz: PI / 2 }); });
      for (const x of [-2.2, 0, 2.2]) { const y = 2.25; k.bar([x, y + 0.3, 0.5], [x, h - 0.2, 0.5], 0.01, C.gold, {}, 4); k.add(new THREE.OctahedronGeometry(0.2, 0), '#ffc56e', { k: K.lamp, x, y, z: 0.5, s: [0.85, 1.25, 0.85] }); for (let i = 0; i < 4; i++) { const a = i * PI / 2, X = cos(a) * 0.19, Z = sin(a) * 0.19; k.bar([x, y + 0.28, 0.5], [x + X, y, 0.5 + Z], 0.012, C.gold, { metal: 0.6, gloss: 0.7 }, 4); k.bar([x, y - 0.28, 0.5], [x + X, y, 0.5 + Z], 0.012, C.gold, { metal: 0.6, gloss: 0.7 }, 4); } }
    });
    windTower(k, -w / 2 + 0.2, -d / 2 - 1.05, 1.7, 7.6); windTower(k, w / 2 + 1.2, -d / 2 + 0.4, 1.5, 6.6);
  });
}
export const LAMPS = [-2.2, 0, 2.2].map(x => new THREE.Vector3(POS.house[0] + x, 2.75, POS.house[1] + 0.5));

export function buildCity(mat) {
  const k = new Kit(), R = 58;
  // the plinth
  k.add(new THREE.CylinderGeometry(R + 1.6, R + 0.4, 3, 128, 1, true), C.trav, { y: -1.75 }); k.add(new THREE.RingGeometry(R - 0.3, R + 1.6, 128).rotateX(-PI / 2), C.trav, { y: -0.25 }); k.add(new THREE.TorusGeometry(R + 1.6, 0.22, 10, 160).rotateX(PI / 2), C.gold, { y: -0.3, metal: 0.7, gloss: 0.8 });
  // land
  const r = R - 0.6, town = [[-20, -54], [-23, -40], [-21, -25], [-24, -12], [-20.5, 0], [-12, 6], [4, 7], [20, 6.5], [40, 8], ...arc(r, atan2(8, r), atan2(-54, -20), 40)], old = [[-8, 17], [0, 14.2], [14, 13.6], [30, 14], [44, 14.6], ...arc(r, atan2(15, r), atan2(50, 28), 16), [14, 44], [2, 39], [-8, 31], [-10, 23]];
  for (const [p, c] of [[town, C.sand], [old, C.sand]]) { k.slab(p, -0.6, 0.95, c); } k.slab([[-19, -2.5], [-11.5, 3.4], [4, 4.4], [20, 4], [40, 5.4], [55, 5.6], [55, 4.8], [40, 4.6], [20, 3.1], [4, 3.5], [-11, 2.4], [-18, -3.4]], 0.35, 0.02, C.trav);
  for (const z of [-24, -11.6]) k.box(68, 0.02, 1.5, 20, 0.35, z, C.road); for (const x of [-1.5, 16.6, 34]) k.box(1.4, 0.022, 48, x, 0.35, -19, C.road);
  k.cyl(5.6, 5.6, 0.03, POS.lake[0], 0.345, POS.lake[1], '#1d8c92', { gloss: 1, metal: 0.2 }, 48); k.add(new THREE.TorusGeometry(5.7, 0.16, 6, 60).rotateX(PI / 2), C.white, { x: POS.lake[0], y: 0.4, z: POS.lake[1] });
  burj(k); sailHotel(k); frame(k); museum(k); wheelBase(k); palmIsland(k); house(k);
  // towers with their own shape
  for (const [x, z, H, ry] of [[25, -24.5, 17, 0.2], [30, -21.5, 14.5, 0.9]]) k.at(x, 0.35, z, ry, () => { const t = [[-1.9, 1.1], [1.9, 1.1], [0, -2.2]]; k.slab(t, 0, H, C.steel, { k: K.glass, gloss: 0.8, metal: 0.2 }); k.add(new THREE.ConeGeometry(2.2, 4.2, 3), C.steel, { y: H + 2.1, k: K.glass, gloss: 0.8, ry: PI }); k.cyl(0.07, 0.02, 4, 0, H + 3.6, 0, C.white, {}, 6); });
  k.at(-15.5, 0.35, -33, 0, () => { for (let i = 0; i < 38; i++) k.box(2.5, 0.42, 2.5, 0, i * 0.42, 0, C.white, { k: K.windows, ry: i * PI / 2 / 38 }); });
  const seg = (p, a, b) => { const [ax, az] = a, dx = b[0] - ax, dz = b[1] - az, t = max(0, min(1, ((p[0] - ax) * dx + (p[1] - az) * dz) / (dx * dx + dz * dz))); return hypot(p[0] - ax - t * dx, p[1] - az - t * dz); };
  const free = (x, z) => hypot(x - 8, z + 17) > 9.5 && hypot(x - 7, z + 7) > 8.5 && hypot(x + 5, z + 2) > 9 && hypot(x - 24, z + 9) > 10.5 && seg([x, z], [-14, 9], [8, -17]) > 6 && seg([x, z], [16, 3], [24, -9]) > 6 && hypot(x - 27, z + 23) > 5.5 && hypot(x + 15.5, z + 33) > 3.6 && hypot(x, z) < 53 && abs(z + 11.6) > 2 && abs(z + 24) > 2 && ![-1.5, 16.6, 34].some(q => abs(x - q) < 1.9) && x > -20 + max(0, -z - 40) * 0.3 && z < 2;
  const cols = [C.white, C.white, C.pale, C.coral, C.rose, C.blue, C.teal, C.steel];
  for (let gx = -18; gx < 54; gx += 3.9) for (let gz = -50; gz < 2; gz += 3.9) { const x = gx + rnd() * 1.1, z = gz + rnd() * 1.1; if (!free(x, z)) continue; const back = max(0, 1 - abs(z + 25) / 26), marina = max(0, 1 - hypot(x + 14, z + 34) / 16), H = 1.6 + rnd() * 3 + (rnd() ** 1.7) * 13 * max(back, marina), w = 1.7 + rnd() * 0.9, d = 1.7 + rnd() * 0.9, col = cols[(rnd() * 8) | 0], gl = [C.blue, C.teal, C.steel].includes(col), o = gl ? { k: K.glass, gloss: 0.7, lit: 1 } : { k: K.windows }, t = rnd();
    k.at(x, 0.35, z, (rnd() - 0.5) * 0.2, () => { k.box(w + 0.7, 0.4 + rnd() * 0.4, d + 0.7, 0, 0, 0, C.pale); if (H < 5) { k.box(w, H, d, 0, 0, 0, col, o); k.box(w * 0.4, 0.3, d * 0.4, 0, H, 0, C.pale); return; }
      if (t < 0.24) { k.cyl(w * 0.62, w * 0.62, H, 0, 0, 0, col, o, 18); k.cyl(w * 0.66, w * 0.66, 0.18, 0, H, 0, C.white, {}, 18); k.cyl(0.05, 0.02, 1.8, 0, H, 0, C.white, {}, 5); }
      else if (t < 0.5) { k.box(w, H * 0.72, d, 0, 0, 0, col, o); k.box(w * 0.76, H * 0.18, d * 0.76, 0, H * 0.72, 0, col, o); k.box(w * 0.5, H * 0.1, d * 0.5, 0, H * 0.9, 0, col, o); k.cyl(0.06, 0.02, 1.9, 0, H, 0, C.white, {}, 5); }
      else if (t < 0.72) { const s = new THREE.Shape([[-w / 2, 0], [w / 2, 0], [w / 2, H], [-w / 2, H * 0.86]].map(a => new THREE.Vector2(...a))); k.add(new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }).translate(0, 0, -d / 2), col, o); }
      else { k.box(w, H, d, 0, 0, 0, col, o); for (const s of [1, -1]) k.box(0.14, H + 0.5, d + 0.1, s * w * 0.5, 0, 0, C.white); k.box(w, 0.14, d, 0, H, 0, C.white); } }); }
  // the old quarter by the creek
  const clear = (x, z, m = 0) => abs(x - 2) > 6.6 + m || z > 32.5 || z < 15; const quarter = [[11.2, 17, 2.6, 2.2, 1], [14.6, 16.6, 2.7, 2.4], [18.4, 16.9, 3, 2.6, 1], [22.2, 16.6, 2.4, 2.2], [25.6, 17, 3, 2.7, 1], [29.4, 16.8, 2.5, 2.3], [33, 17.2, 3, 2.6, 1], [37, 17, 2.8, 2.4], [41, 17.6, 3, 2.6, 1], [45.4, 17.6, 2.8, 2.4]];
  for (const [x, z, w, d, t] of quarter) oldHouse(k, x, z, w, d, 1.5 + rnd() * 0.6, 0, t); for (let gx = 11; gx < 48; gx += 4) for (let gz = 21; gz < 44; gz += 4) { const x = gx + rnd(), z = gz + rnd(); if (hypot(x, z) > 52 || !clear(x, z) || z > 48 - x * 0.12 || rnd() < 0.12) continue; oldHouse(k, x, z, 2.2 + rnd() * 1.1, 2 + rnd() * 1.1, 1.3 + rnd() * 0.8, (rnd() - 0.5) * 0.24, rnd() < 0.36); }
  for (let x = 11; x < 50; x += 0.9) k.box(0.05, 0.3, 0.05, x, 0.3, 13.75 + (x > 30 ? (x - 30) * 0.05 : 0), C.wood); for (const x of [13, 20, 27, 35]) { k.box(0.8, 0.08, 1.9, x, 0.2, 12.9, C.wood); for (const s of [-0.35, 0.35]) k.cyl(0.04, 0.04, 0.5, x + s, -0.2, 12.1, C.wood, {}, 6); }
  const palms = []; const plant = (x, z, s = 1) => palms.push([x, 0.35, z, s * (0.8 + rnd() * 0.45), rnd() * TAU]);
  for (let x = -10; x < 50; x += 2.1) plant(x, 4.9 + (x > 20 ? (x - 20) * 0.045 : 0) - rnd() * 0.3); for (let i = 0; i < 26; i++) { const a = i / 26 * TAU; plant(POS.lake[0] + 6.9 * cos(a), POS.lake[1] + 6.9 * sin(a), 0.9); } for (let i = 0; i < 22; i++) { const a = i / 22 * TAU; plant(24 + 8.4 * cos(a), -9 + 8.4 * sin(a), 0.9); } for (const [x, z] of [[-4.4, 28.6], [-6.4, 30], [8.9, 27.6], [9.4, 25.3], [8.6, 30], [-3.9, 16.6], [8.8, 16.2]]) plant(x, z, 1.5); for (let i = 0; i < 50; i++) { const x = 11 + rnd() * 36, z = 19.2 + rnd() * 26; if (hypot(x, z) < 52) plant(x, z, 0.9); } for (let z = -46; z < -4; z += 2.6) plant(-20.3 + sin(z) * 0.5, z);
  const g = k.mesh(mat), pk = new Kit(); let q = [0, 0, 0]; for (let i = 1; i <= 5; i++) { const n = [0.05 * i * i * 0.12, i * 0.42, 0]; pk.bar(q, n, 0.055 - i * 0.004, '#8a6a4a', {}, 6); q = n; } for (let i = 0; i < 11; i++) { const a = i / 11 * TAU, L = 0.95; pk.surf((u, v) => { const t = u * L, x = t * 0.93, y = 0.42 * t - 0.95 * t * t, w = (v - 0.5) * 0.24 * sin(PI * min(1, u * 0.85 + 0.12)); return [q[0] + cos(a) * x - sin(a) * w, q[1] + y - abs(v - 0.5) * 0.12, sin(a) * x + cos(a) * w]; }, 5, 2, C.leaf, { k: K.leaf }); }
  const pm = pk.mesh(mat), inst = new THREE.InstancedMesh(pm.geometry, mat, palms.length); inst.frustumCulled = false; const M = new THREE.Matrix4(), Q = new THREE.Quaternion(); palms.forEach(([x, y, z, s, a], i) => inst.setMatrixAt(i, M.compose(new THREE.Vector3(x, y, z), Q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), a), new THREE.Vector3(s, s, s))));
  return [g, inst];
}
const hull = (k, L, B, H, col, rise = 0.5) => k.surf((u, v) => { const x = (u - 0.5) * L, e = abs(u - 0.5) * 2, w = B * sqrt(max(0, 1 - e ** 2.6)), a = (v - 0.5) * PI, up = H * (1 + rise * e ** 3); return [x * (1 + 0.07 * cos(a) * -1 + 0.07), up - cos(a) * (H + up * 0.2) , sin(a) * w]; }, 18, 8, col);
export function abra(mat) { const k = new Kit(); hull(k, 2.1, 0.42, 0.26, C.wood); k.box(1.7, 0.03, 0.66, 0, 0.2, 0, '#a87b4f'); for (const x of [-0.6, 0.6]) for (const z of [-0.28, 0.28]) k.bar([x, 0.2, z], [x, 0.86, z], 0.018, C.white, {}, 5); k.box(1.5, 0.05, 0.78, 0, 0.86, 0, C.white); k.box(1.52, 0.03, 0.2, 0, 0.9, 0, C.sea); k.box(1.1, 0.16, 0.2, 0, 0.23, 0, C.wood); return k.mesh(mat); }
export function dhow(mat) { const k = new Kit(); hull(k, 4.6, 0.75, 0.55, C.wood, 0.9); k.box(3.5, 0.05, 1.1, 0, 0.42, 0, '#a87b4f'); k.box(1, 0.5, 0.95, -1.3, 0.45, 0, C.sea); k.box(1.12, 0.06, 1.06, -1.3, 0.95, 0, C.white); k.bar([0.3, 0.4, 0], [0.45, 4, 0], 0.05, C.wood); k.bar([-1.6, 1.6, 0.05], [1.9, 4.7, 0.05], 0.035, C.wood); k.surf((u, v) => { const a = [-1.6 + 3.5 * u, 1.6 + 3.1 * u], b = [-1.5 + 2.6 * u, 1.05 + 0.1 * u], t = v; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, 0.08 + 0.75 * sin(PI * t) * sin(PI * min(1, u + 0.12))]; }, 12, 10, '#fbf3e6', {}); return k.mesh(mat); }
