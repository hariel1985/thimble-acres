// A tanya mellé illeszthető makettdarabok: szőlőhegy, erdő, halastó. Vásárlás után becsúsznak a helyükre.
import * as THREE from 'three';
import { HALF, PLOT, own, plotHeight, terrace, WATER_Y, noise, smooth, lerp, clamp } from './map.js';
import { PIECES } from './data.js';
import { L } from './i18n.js';
import { Kit, mesh, matProp, matBody, reseed, rnd } from './kit.js';
import { grapeGeo } from './models.js';

const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), S = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
const compose = (x, y, z, ry, s, sy = s) => M4.compose(V.set(x, y, z), Q.setFromAxisAngle(UP, ry), S.set(s, sy, s));
const seg = (x, z, ax, az, bx, bz) => { const dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1); return Math.hypot(x - ax - dx * t, z - az - dz * t); };
const PATH = {                              // ösvény a pallóhídtól
  szolo: [[16.3, -3.2, 17.3, -3.2], [17.3, -3.2, 17.3, -4.4]],
  erdo: [[16.3, 6.5, 18, 6.7], [18, 6.7, 18.2, 7.6]],
  to: [[-16.3, 8.6, -18.2, 8.6]],
};
const path = (id, x, z) => Math.min(...PATH[id].map(p => seg(x, z, ...p))) - 0.3 + (noise(x * 1.7, z * 1.7) - 0.5) * 0.2;

export class Plots {
  constructor(world) {
    this.w = world; this.sim = world.sim; this.at = {}; this.t = 0; own([]);
    for (const id in this.sim.pieces) this.add(id);
    this.sim.on('pieceNew', id => this.add(id)).on('pieceDone', id => this.done(id));
  }
  ready() { return Object.keys(this.sim.pieces).filter(id => !this.sim.pieces[id].left); }
  add(id) {
    const g = new THREE.Group(), q = this.at[id] = { id, g }, p = PLOT[id]; q.cx = (p.x0 + p.x1) / 2; q.cz = (p.z0 + p.z1) / 2;
    this.terrain(q, p); this.skirt(q, p); this.plinth(q, p); this[id](q, p); this.weather(q, p); this.w.scene.add(g); this.w.mapPlot(p, (x, z) => { const y = plotHeight(id, x, z); return [path(id, x, z), id === 'to' ? clamp((y + 0.16) * 1.6, -2, 4) : 4, y]; }); this.w.turf.area(p.x0, p.x1, p.z0, p.z1, () => !this.sim.pieces[id]?.left);
    if (!this.sim.pieces[id].left) this.done(id, true);
  }
  done(id, quiet) {
    const q = this.at[id], p = PLOT[id], k = new Kit(), a = p.side > 0 ? HALF - 0.35 : p.x1 - 0.2, b = p.side > 0 ? p.x0 + 0.2 : -HALF + 0.35, n = Math.round((b - a) / 0.2); reseed(id.length * 91);
    for (let i = 0; i <= n; i++) k.box(0.17, 0.045, 0.92, i % 2 ? '#a9835a' : '#997249', lerp(a, b, i / n), 0.055, p.bz + (rnd() - 0.5) * 0.05, { vary: 0.12, r: [0, (rnd() - 0.5) * 0.05, 0] });
    for (const s of [-1, 1]) { k.box(b - a + 0.1, 0.08, 0.07, '#7d5a3c', (a + b) / 2, -0.03, p.bz + s * 0.3); for (let i = 0; i <= 4; i++) { const x = lerp(a, b, i / 4); k.box(0.05, 0.34, 0.05, '#7d5a3c', x, 0.06, p.bz + s * 0.44); } k.rod([a, 0.37, p.bz + s * 0.44], [b, 0.37, p.bz + s * 0.44], 0.016, '#7d5a3c'); }
    q.g.position.x = 0; q.g.add(mesh(k.build())); own(this.ready()); if (!quiet) q.pop = 1;
  }

  // --- talapzat -----------------------------------------------------------
  terrain(q, p) {
    const nx = Math.round((p.x1 - p.x0) * 4), nz = Math.round((p.z1 - p.z0) * 4), n = (nx + 1) * (nz + 1), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), index = [], e = 0.1, h = (x, z) => plotHeight(q.id, x, z);
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
      const k = (j * (nx + 1) + i) * 3, x = lerp(p.x0, p.x1, i / nx), z = lerp(p.z0, p.z1, j / nz), y = h(x, z), a = h(x - e, z) - h(x + e, z), b = h(x, z - e) - h(x, z + e), l = Math.hypot(a, 2 * e, b);
      pos.set([x, y, z], k); nor.set([a / l, 2 * e / l, b / l], k);
      if (i < nx && j < nz) { const A = j * (nx + 1) + i; index.push(A, A + nx + 1, A + 1, A + 1, A + nx + 1, A + nx + 2); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setIndex(index);
    const m = new THREE.Mesh(g, this.w.ground.material); m.castShadow = m.receiveShadow = true; q.g.add(m);
  }
  skirt(q, p) {
    const rows = 16, bot = -2.25, pos = [], dep = [], index = []; let base = 0;
    const side = (x0, z0, x1, z1, nx, nz) => {
      const cnt = Math.round(Math.hypot(x1 - x0, z1 - z0) * 4);
      for (let i = 0; i <= cnt; i++) {
        const x = lerp(x0, x1, i / cnt), z = lerp(z0, z1, i / cnt), top = plotHeight(q.id, x, z), u = x + z * 1.7;
        for (let r = 0; r <= rows; r++) {
          const y = lerp(top, bot, r / rows), out = r ? (noise(u * 1.9, y * 3.2) - 0.35) * 0.13 : 0; pos.push(x + nx * out, y, z + nz * out);
          dep.push(y - top * 0.55);
          if (i < cnt && r < rows) { const a = base + i * (rows + 1) + r, b = a + rows + 1; index.push(a, a + 1, b, b, a + 1, b + 1); }
        }
      }
      base += (cnt + 1) * (rows + 1);
    };
    side(p.x0, p.z1, p.x1, p.z1, 0, 1); side(p.x1, p.z1, p.x1, p.z0, 1, 0); side(p.x1, p.z0, p.x0, p.z0, 0, -1); side(p.x0, p.z0, p.x0, p.z1, -1, 0);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aY', new THREE.Float32BufferAttribute(dep, 1)); g.setIndex(index); g.computeVertexNormals();
    const m = new THREE.Mesh(g, this.w.earth); m.castShadow = m.receiveShadow = true; q.g.add(m);
  }
  plinth(q, p) {
    const k = new Kit(), w = p.x1 - p.x0 + 1.5, d = p.z1 - p.z0 + 1.5; reseed(q.id.length * 13);
    k.box(w, 0.95, d, '#7d4a2c', q.cx, -3.32, q.cz, { bev: 0.12, vary: 0 }); k.box(w - 0.75, 0.22, d - 0.75, '#93592f', q.cx, -2.44, q.cz, { bev: 0.08, vary: 0 });
    q.g.add(mesh(k.build(), matBody));
    const ao = new THREE.Mesh(new THREE.PlaneGeometry(w * 2.03, d * 2.03), this.w.ao.material); ao.rotation.x = -Math.PI / 2; ao.position.set(q.cx, -3.35, q.cz); q.g.add(ao);
    q.plate = this.w.plate(() => PIECES[q.id].name, 3.1, 0.46); q.plate.position.set(q.cx, -2.86, p.z1 + 0.78); q.g.add(q.plate);
  }
  weather(q, p) {                          // saját eső és hó, hogy a rések fölött ne essen
    q.fall = [this.w.rain, this.w.snow].map(o => { const g = o.geometry.clone(), part = (p.x1 - p.x0) * (p.z1 - p.z0) / 760; g.setDrawRange(0, Math.floor(g.attributes.position.count * part / 2) * 2); const m = new o.constructor(g, o.material); m.scale.set((p.x1 - p.x0) / 27.8, 1, (p.z1 - p.z0) / 27.8); m.position.set(q.cx, 0, q.cz); m.frustumCulled = false; m.renderOrder = 6; m.visible = false; q.g.add(m); return m; });
  }
  many(q, geo, list, mat, depth) { const m = new THREE.InstancedMesh(geo, mat, Math.max(1, list.length)); list.forEach((a, i) => m.setMatrixAt(i, compose(...a))); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; if (depth) m.customDepthMaterial = depth; q.g.add(m); return m; }

  // --- a három darab --------------------------------------------------------
  szolo(q, p) {
    const vines = []; reseed(311);
    for (let z = p.z0 + 0.5; z < p.z1 - 0.3; z += 0.56) for (let l = 1; l < 6; l++) {   // a sorok a teraszokat követik
      let a = null, b = null; for (let x = p.x0; x < p.x1; x += 0.05) { const t = terrace(x, z); if (a === null && t > l + 0.03) a = x; if (t > l + 0.6) { b = x; break; } } if (a === null) continue; b ??= p.x1 - 0.3; const rows = b - a > 1.5 ? 2 : 1;
      for (let r = 0; r < rows; r++) { const x = lerp(a, b, (r + 0.6) / rows); if (x < p.x1 - 0.2) vines.push([x, plotHeight('szolo', x, z), z, (rnd() - 0.5) * 0.14 + (r % 2 ? Math.PI : 0), 0.92 + rnd() * 0.18]); }
    }
    this.w.forest.set('szolo', vines.map(([x, y, z, ry, sc]) => ['toke', x, y - 0.01, z, ry, sc])); q.vines = vines; reseed(14); q.grapes = this.many(q, grapeGeo(), vines, matProp); q.shown = -1;
    const k = new Kit(), x = 17.25, z = -5.7;                      // présház pincével
    k.box(1.3, 0.62, 1.7, '#f6f1e6', x, 0, z); k.box(1.34, 0.14, 1.74, '#b5aa98', x, 0, z); k.box(0.42, 0.44, 0.05, '#4d7a3c', x, 0.02, z + 0.86); k.box(0.05, 0.3, 0.3, '#4a372a', x - 0.66, 0.2, z + 0.25);
    const g = new THREE.Group(), r = new Kit(); r.gable(1.7, 1.3, 0.5, '#f6f1e6', 0, 0, 0); r.thatch(2.02, 1.3, 0.5, 0, 0.01, 0); g.add(mesh(r.build())); g.position.set(x, 0.62, z); g.rotation.y = Math.PI / 2; q.g.add(g);
    for (const [a, b] of [[0.95, 0.55], [0.95, 0.05]]) { k.cyl(0.17, 0.17, 0.36, '#8a6242', x + a - 0.05, 0.01, z + b, { r: [Math.PI / 2, 0, 0], seg: 14 }); for (const s of [-0.13, 0, 0.13]) k.cyl(0.178, 0.178, 0.025, '#54565c', x + a - 0.05, 0.175, z + b + s, { r: [Math.PI / 2, 0, 0], seg: 14 }); }
    k.cyl(0.2, 0.17, 0.2, '#a9835a', x - 0.35, 0, z + 1.15, { seg: 14 }); for (let i = 0; i < 9; i++) k.ball(0.05, i % 3 ? '#6a3b86' : '#7d4a9c', x - 0.35 + (rnd() - 0.5) * 0.24, 0.2 + rnd() * 0.04, z + 1.15 + (rnd() - 0.5) * 0.24, { seg: 6, seg2: 4 });
    q.g.add(mesh(k.build()));
  }
  erdo(q, p) {
    reseed(977); let n = 0; q.trees = [];
    for (let z = p.z0 + 0.6; z < p.z1 - 0.3; z += 1.02) for (let x = p.x0 + 0.6; x < p.x1 - 0.3; x += 1.02) {
      const X = x + (rnd() - 0.5) * 0.6, Z = z + (rnd() - 0.5) * 0.6, h = rnd(), s = 0.85 + rnd() * 0.5, r = rnd() * 6.28, o = rnd(); if (path('erdo', X, Z) < 0.45 || Math.hypot(X - 18.4, Z - 8.7) < 1.5) continue;
      q.trees.push({ k: h < 0.46 ? 'fenyo' : h < 0.84 ? 'akac' : 'nyar', a: [X, plotHeight('erdo', X, Z), Z, r, s], o }); n++;
    }
    const st = new Kit(); st.cyl(0.075, 0.1, 0.13, '#8a6242', 0, -0.03, 0, { seg: 9 }); st.cyl(0.07, 0.07, 0.008, '#d9b88a', 0, 0.1, 0, { seg: 9 }); q.stumps = this.many(q, st.geo(), Array(n).fill([0, 0, 0, 0, 1]), matProp);
    const k = new Kit(), x = 18.5, z = 8.8, y = plotHeight('erdo', x, z) - 0.05;      // rönkház
    k.box(1.5, 0.12, 1.15, '#8d8578', x, y, z); for (let i = 0; i < 6; i++) { for (const s of [-1, 1]) { k.rod([x - 0.76, y + 0.16 + i * 0.1, z + s * 0.48], [x + 0.76, y + 0.16 + i * 0.1, z + s * 0.48], 0.052, '#94704a', { seg: 7, vary: 0.12 }); k.rod([x + s * 0.68, y + 0.2 + i * 0.1, z - 0.58], [x + s * 0.68, y + 0.2 + i * 0.1, z + 0.58], 0.052, '#8a6242', { seg: 7, vary: 0.12 }); } }
    k.gable(1.4, 0.95, 0.36, '#94704a', x, y + 0.74, z); k.roof(1.45, 1.0, 0.42, '#5f7a4a', x, y + 0.74, z, { rows: 4 }); k.box(0.3, 0.46, 0.04, '#4a372a', x - 0.2, y + 0.12, z + 0.53); k.window(0.2, 0.18, x + 0.32, y + 0.36, z + 0.54, 0, '#4d7a3c');
    k.box(0.16, 0.34, 0.16, '#8d8578', x + 0.42, y + 1.0, z - 0.12); q.g.add(mesh(k.build())); q.smoke = [x + 0.42, y + 1.36, z - 0.12];
    q.piles = [0, 1].map(i => { const s = new Kit(); for (let r = 0; r < 3; r++) for (let c = 0; c < 4 - r; c++) { const Z = 0.17 * (c - (3 - r) / 2), Y = 0.085 + r * 0.146; s.cyl(0.082, 0.082, 1.0, '#8a6242', 0, Y - 0.5, Z, { r: [0, 0, Math.PI / 2], seg: 9, vary: 0.12 }); for (const e of [-1, 1]) s.cyl(0.07, 0.07, 0.012, '#d9b88a', e * 0.503, Y - 0.006, Z, { r: [0, 0, Math.PI / 2], seg: 9 }); } const m = mesh(s.build()), a = [[16.98, 7.75], [17.0, 8.75]][i]; m.position.set(a[0], plotHeight('erdo', ...a), a[1]); q.g.add(m); return m; });
    this.wood(q);
  }
  to(q, p) {
    const pos = [], dep = [], index = [], n = Math.round((p.x1 - p.x0) * 4) + 1, map = new Map(), h = (x, z) => plotHeight('to', x, z), nz = Math.round((p.z1 - p.z0) * 4), X = i => lerp(p.x0, p.x1, i / (n - 1)), Z = j => lerp(p.z0, p.z1, j / nz);
    const id = (i, j) => { const k = j * n + i; if (!map.has(k)) { map.set(k, pos.length / 3); pos.push(X(i), 0, Z(j)); dep.push(clamp((WATER_Y - h(X(i), Z(j))) / 0.6, 0, 1)); } return map.get(k); };
    for (let j = 0; j < nz; j++) for (let i = 0; i < n - 1; i++) if ([[0, 0], [1, 0], [0, 1], [1, 1]].some(([a, b]) => h(X(i + a), Z(j + b)) <= WATER_Y)) { const a = id(i, j), b = id(i + 1, j), c = id(i, j + 1), d = id(i + 1, j + 1); index.push(a, c, b, b, c, d); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aDep', new THREE.Float32BufferAttribute(dep, 1)); g.setIndex(index); g.computeVertexNormals();
    const m = new THREE.Mesh(g, this.w.waterMat); m.position.y = WATER_Y; m.receiveShadow = true; m.renderOrder = 2; q.g.add(m);
    const k = new Kit(); reseed(63);
    for (let i = 0; i < 9; i++) k.box(0.19, 0.04, 0.62, i % 2 ? '#a9835a' : '#997249', -17.95 - i * 0.21, 0.02, 8.6, { vary: 0.12 }); for (const x of [-18.6, -19.6]) for (const s of [-1, 1]) k.box(0.07, 0.75, 0.07, '#7d5a3c', x, -0.55, 8.6 + s * 0.3);
    for (let i = 0; i < 150; i++) { const a = rnd() * 6.28, r = 0.88 + rnd() * 0.2, x = -22 + Math.cos(a) * 3.9 * r, z = 9.2 + Math.sin(a) * 3.75 * r, y = h(x, z); if (y < -0.42 || y > 0.02 || Math.hypot(x + 18.6, z - 8.6) < 0.9) continue;
      if (i % 4 === 0) { k.blob(0.06 + rnd() * 0.12, ['#b0a797', '#938a7c', '#cfc5b0'][i % 3], x, y + 0.02, z, { det: 1, rough: 0.2, s: [1.2, 0.75, 1] }); continue; }
      for (let c = 0; c < 4; c++) { const b = rnd() * 6, l = 0.38 + rnd() * 0.4, u = x + (rnd() - 0.5) * 0.26, w = z + (rnd() - 0.5) * 0.26; k.rod([u, y, w], [u + Math.cos(b) * 0.06, y + l, w + Math.sin(b) * 0.06], 0.012, '#7d9a4a', { seg: 4, r2: 0.005 }); if (c < 2) k.rod([u + Math.cos(b) * 0.06, y + l, w + Math.sin(b) * 0.06], [u + Math.cos(b) * 0.07, y + l + 0.11, w + Math.sin(b) * 0.07], 0.02, '#6e4a2c', { seg: 5 }); } }
    for (let i = 0; i < 16; i++) { const a = 2 + rnd() * 2.2, r = 0.45 + rnd() * 0.35, x = -22 + Math.cos(a) * 3.9 * r, z = 9.2 + Math.sin(a) * 3.75 * r; k.cyl(0.13, 0.13, 0.012, '#4f9a4a', x, WATER_Y + 0.004, z, { seg: 9, vary: 0.12 }); if (i % 4 === 0) k.ball(0.05, '#fbe6f0', x, WATER_Y + 0.05, z, { seg: 7, seg2: 5, s: [1, 0.7, 1] }); }
    q.g.add(mesh(k.build()));
    const b = new Kit(); b.box(0.46, 0.06, 1.2, '#7d5a3c', 0, -0.04, 0, { bev: 0.03 }); for (const s of [-1, 1]) { b.box(0.045, 0.17, 1.16, '#2b4a9b', s * 0.24, 0, 0, { r: [0, 0, s * -0.22] }); b.box(0.5, 0.17, 0.05, '#2b4a9b', 0, 0, s * 0.6, { r: [s * 0.25, 0, 0] }); b.box(0.44, 0.03, 0.14, '#a9835a', 0, 0.1, s * 0.26); } b.rod([-0.1, 0.15, -0.5], [0.12, 0.15, 0.55], 0.015, '#c7a36c'); b.box(0.09, 0.015, 0.2, '#c7a36c', 0.13, 0.14, 0.62); q.boat = mesh(b.build()); q.g.add(q.boat);
    const f = new Kit(); f.ball(0.07, '#9aa7b2', 0, 0, 0, { s: [0.55, 0.9, 2], seg: 9, seg2: 7 }); f.add(new THREE.ConeGeometry(0.06, 0.12, 4), '#7f8d99', { p: [0, 0, -0.17], r: [Math.PI / 2, 0, 0], s: [0.35, 1, 1] }); q.fish = mesh(f.build()); q.fish.visible = false; q.g.add(q.fish); q.jump = 3;
    const w = []; reseed(8); for (const [x, z, s] of [[-25.7, 5.4, 1.25], [-25.4, 12.6, 1.1], [-18.4, 12.9, 1.2], [-17.6, 5.2, 0.9]]) w.push(['nyar', x, h(x, z), z, rnd() * 6, s * 0.95], ['bokor', x + 0.6, h(x + 0.6, z - 0.3), z - 0.3, rnd() * 6, s * 0.8]); this.w.forest.set('to', w);
  }
  wood(q) {                                // annyi fa áll, amennyit az erdő sűrűsége mutat
    const e = this.sim.pieces.erdo, l = []; let n = 0; q.health = Math.round(e.health);
    for (const t of q.trees) if (t.o < 0.12 + e.health / 100 * 0.88) { const [x, y, z, a, k] = t.a; l.push([t.k, x, y - 0.01, z, a, k]); if (t.o * 977 % 1 < 0.35) l.push(['bokor', x + 0.42, plotHeight('erdo', x + 0.42, z + 0.2), z + 0.2, a, 0.7]); } else q.stumps.setMatrixAt(n++, compose(...t.a));
    this.w.forest.set('erdo', l); q.stumps.count = n; q.stumps.instanceMatrix.needsUpdate = true;
  }

  update(dt, simDt, fx) {
    this.t += dt;
    for (const id in this.at) {
      const q = this.at[id], P = this.sim.pieces[id]; if (!P) continue; const w = this.w;
      const set = w.forest.sets.get(id); if (set) set.dx = q.g.position.x;
      if (P.left) { const k = 1 - P.left / PIECES[id].days; q.g.position.x = PLOT[id].side * 13 * (1 - smooth(0, 1, k)); if (simDt > 0 && Math.random() < dt * 9) fx.spawn('por', q.cx + q.g.position.x + (Math.random() - 0.5) * 11, -3.1, PLOT[id].z1 + 0.6, 0, 0.2, 0, 1.6); }
      if (q.pop) { q.pop = Math.max(0, q.pop - dt * 1.8); q.g.position.y = Math.sin(q.pop * 9) * q.pop * 0.12; }
      q.fall[0].visible = w.rain.visible; q.fall[1].visible = w.snow.visible;
      this['tick_' + id](q, P, dt, simDt, fx);
    }
  }
  tick_szolo(q, P) {                       // a fürtök nyár közepétől látszanak, szüretkor fogynak
    const s = this.sim, d = s.dayOfSeason, S = PIECES.szolo, size = s.season === 1 ? smooth(4, 12, d) : s.season === 2 && d <= S.to ? 1 : 0, part = s.season === 2 ? 1 - clamp((d - 1 + s.time - S.from) / (S.to - S.from), 0, 1) : 1, key = Math.round(size * 12) * 100 + Math.round(part * 40);
    if (key === q.shown) return; q.shown = key; const n = Math.round(q.vines.length * part); for (let i = 0; i < n; i++) q.grapes.setMatrixAt(i, compose(...q.vines[i].slice(0, 4), Math.max(0.01, size) * q.vines[i][4], q.vines[i][4])); q.grapes.count = size ? n : 0; q.grapes.instanceMatrix.needsUpdate = true;
  }
  tick_erdo(q, P, dt, simDt, fx) {
    if (Math.abs(P.health - q.health) > 1.5) this.wood(q); q.piles[0].visible = P.mode > 0; q.piles[1].visible = P.mode > 1;
    if (Math.random() < dt * 1.5) fx.spawn('fust', q.smoke[0] + q.g.position.x, q.smoke[1], q.smoke[2], 0.1, 0.35, 0, 0.7);
  }
  tick_to(q, P, dt, simDt, fx) {
    const t = this.t, ice = this.sim.season === 3; q.boat.position.set(-19.9, WATER_Y + 0.03 + (ice ? 0 : Math.sin(t * 1.4) * 0.018), 9.5); q.boat.rotation.set(ice ? 0 : Math.sin(t * 1.1) * 0.03, 0.5 + (ice ? 0 : Math.sin(t * 0.37) * 0.12), ice ? 0 : Math.sin(t * 1.7) * 0.05);
    if (P.fish > 0 && !P.left && !ice) { q.jump -= dt * (0.4 + P.fish / 60); if (q.jump < 0) { q.jump = 2.5 + Math.random() * 6; const a = Math.random() * 6.28, r = Math.random() * 0.5; q.arc = { x: -22 + Math.cos(a) * 3.6 * r, z: 9.2 + Math.sin(a) * 3.4 * r, a: Math.random() * 6.28, t: 0 }; fx.burst('viz', q.arc.x, WATER_Y + 0.02, q.arc.z, 10, 0.6); } }
    const c = q.arc; q.fish.visible = !!c; if (c) { c.t += dt * 1.5; const u = c.t; q.fish.position.set(c.x + Math.sin(c.a) * u * 0.8, WATER_Y - 0.05 + Math.sin(u * Math.PI) * 0.55, c.z + Math.cos(c.a) * u * 0.8); q.fish.rotation.set(-(1 - 2 * u) * 1.1, c.a, 0, 'YXZ'); if (u >= 1) { fx.burst('viz', q.fish.position.x, WATER_Y + 0.02, q.fish.position.z, 12, 0.7); q.arc = null; } }
  }
}
