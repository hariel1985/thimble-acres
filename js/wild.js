// Apró életjelek a makett körül: verebek a gabonában, pillangók, szentjánosbogarak, hulló levelek és szalmabálák a tarlón.
import * as THREE from 'three';
import { HALF, clamp, hash, tileX, footing, waterField } from './map.js';
import { T_CUT } from './sim.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { matProp } from './kit.js';
import { Craft, reseed } from './makett/craft.js';
import { roundBale } from './makett/houses.js';

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), E = new THREE.Euler(), C = new THREE.Color(), R = (a = 1) => (Math.random() - 0.5) * 2 * a;
// madár: test és két szárny; a szárnyak csapkodását a függőleges nyújtás adja
const bird = () => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 1, -0.16, 0, -0.5, 0.16, 0, -0.5, 0, 0, 0.35, -0.1, 0, -0.35, -1.05, 0.55, -0.15, 0, 0, 0.35, 1.05, 0.55, -0.15, 0.1, 0, -0.35], 3)); g.computeVertexNormals(); return g; };
const wing = () => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.7, 0, 0, -0.7, -1, 0.9, -0.5, 0, 0, 0.7, -1, 0.9, -0.5, -1, 0.9, 0.8, 0, 0, 0.7, 1, 0.9, -0.5, 0, 0, -0.7, 0, 0, 0.7, 1, 0.9, 0.8, 1, 0.9, -0.5], 3)); g.computeVertexNormals(); return g; };

export class Wild {
  constructor(scene, sim, fx, life) {
    this.sim = sim; this.fx = fx; this.life = life; this.t = 0; this.still = matchMedia('(prefers-reduced-motion:reduce)').matches; const flat = o => new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.9, ...o }), inst = (g, m, n, sh) => { const q = new THREE.InstancedMesh(g, m, n); q.frustumCulled = false; q.castShadow = !!sh; q.count = 0; scene.add(q); return q; };
    this.birds = Array.from({ length: 16 }, (_, i) => ({ i, x: 0, y: 0, z: 0, h: R(3), k: i / 16, st: 'ul', tx: 0, tz: 0, hop: Math.random() * 3 })); this.bm = inst(bird(), flat({ color: '#4a3324' }), 16, true); this.home = null;
    this.flies = Array.from({ length: 12 }, (_, i) => ({ x: R(11), z: R(11), a: R(3), k: i })); this.fm = inst(wing(), flat({ color: '#ffffff' }), 12); this.flies.forEach((f, i) => this.fm.setColorAt(i, C.set(['#f6d04d', '#ffffff', '#ef8b3c', '#8db7ef'][i % 4])));
    const n = 90, p = new Float32Array(n * 3); for (let i = 0; i < n; i++) { let x, z, t = 0; do { x = R(12.5); z = R(12.5); } while (++t < 30 && (hash(i * 3 + t, i) > 0.4 && waterField(x, z).w > 3)); p.set([x, 0.3 + Math.random() * 0.7 + Math.max(0, footing(x, z) || 0), z], i * 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); this.glowU = { uTime: { value: 0 }, uA: { value: 0 }, uPx: { value: 1 } };
    this.glow = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: this.glowU,
      vertexShader: 'uniform float uTime,uPx; varying float vB; void main(){ vec3 p = position; float s = p.x*3.7 + p.z*5.1; p += vec3(sin(uTime*0.5+s), 0.35*sin(uTime*0.8+s*1.7), cos(uTime*0.43+s*1.3))*0.45; vB = pow(max(0.0, sin(uTime*1.7 + s*2.3)), 1.6); vec4 v = modelViewMatrix*vec4(p,1.0); gl_PointSize = max(2.5, uPx*0.22/-v.z); gl_Position = projectionMatrix*v; }',
      fragmentShader: 'uniform float uA; varying float vB; void main(){ float d = length(gl_PointCoord-0.5)*2.0; float a = (exp(-d*d*5.0) - 0.006)*vB*uA; if (a < 0.004) discard; gl_FragColor = vec4(vec3(1.0,0.92,0.34)*2.6, a); }' })); this.glow.frustumCulled = false; this.glow.visible = false; this.glow.renderOrder = 6; scene.add(this.glow);
    // szalmabála a learatott búzatáblán
    reseed(35); const k = new Craft(); roundBale(k, 0, 0, Math.PI / 2, 0.2, 0.36); this.bales = inst(mergeGeometries(k.b.main), matProp, 90, true); this.bales.receiveShadow = true; this.stubble();
    sim.on('tile', ({ f, t }) => this.cut(f, t)).on('field', () => this.stubble()).on('fieldGone', () => this.stubble()).on('reaped', ({ f }) => this.feast(f));
  }
  // bálák: abból látszanak, hogy hol van tarló, így mentés után is ugyanott állnak
  stubble() {
    let n = 0; for (const f of this.sim.fields) { const c = f.crop || f.lastCrop; if (c !== 'buza' || !['aratas', 'erett', 'tarlo'].includes(f.stage)) continue; for (let t = 0; t < f.tiles.length && n < 90; t++) { if (+f.tiles[t] !== T_CUT || hash(f.i * 7 + t * 3.1, f.j * 5 + t) > 0.2) continue; const x = f.i + t % f.w, z = f.j + Math.floor(t / f.w), h = hash(x * 3.3, z * 7.7) * 6.28; this.bales.setMatrixAt(n++, M.compose(P.set(tileX(x), 0.02, tileX(z)), Q.setFromEuler(E.set(0, h, 0)), S.set(1, 1, 1))); } }
    this.bales.count = n; this.bales.instanceMatrix.needsUpdate = true;
  }
  cut(f, t) {
    if (f.job !== 'harvest') return; const x = tileX(f.i + t % f.w), z = tileX(f.j + Math.floor(t / f.w)); for (let i = 0; i < 7; i++) this.fx.spawn('mag', x + R(0.4), 0.35, z + R(0.4), R(0.7), 1.3 + Math.random() * 0.9, R(0.7)); for (let i = 0; i < 4; i++) this.fx.spawn('szal', x + R(0.4), 0.25, z + R(0.4), R(0.9), 0.9 + Math.random() * 0.7, R(0.9));
    for (let i = 0; i < 3; i++) this.fx.spawn('fenypor', x + R(0.4), 0.2, z + R(0.4), R(0.3), 0.35, R(0.3), 1.6); this.stubble(); if (this.home === f) this.scare();
  }
  // kész az aratás: magvak szökőkútja a tábla fölött
  feast(f) { const n = Math.min(90, 26 + f.w * f.d * 2); for (let i = 0; i < n; i++) { const a = i / n * 6.28 * 3, r = Math.random(); this.fx.spawn('mag', tileX(f.i) + Math.random() * (f.w - 1), 0.2, tileX(f.j) + Math.random() * (f.d - 1), Math.cos(a) * r * 0.8, 2.2 + Math.random() * 1.6, Math.sin(a) * r * 0.8, 1.35); } }
  scare() { for (const b of this.birds) if (b.st === 'ul') { b.st = 'fel'; b.v = 1.4 + Math.random() * 0.5; } this.home = null; this.away = 7 + Math.random() * 6; }
  update(dt, run, cam) {
    this.t += dt; const s = this.sim, t = this.t, winter = s.season === 3, wet = ['eso', 'vihar', 'jeg'].includes(s.weather), night = this.life.night || 0, still = this.still;
    // verebek: érett táblán vagy tarlón csipegetnek, a gép és az ember elől felszállnak
    if (!this.home && (this.away = (this.away ?? 2) - dt) < 0 && !wet && night < 0.4) { const l = s.fields.filter(f => ['erett', 'tarlo', 'vetes'].includes(f.stage) && !s.machines.some(m => m.state !== 'all' && Math.hypot(m.x - tileX(f.i), m.z - tileX(f.j)) < 6)); this.home = l[Math.floor(Math.random() * l.length)] || null; this.away = 4; if (this.home) for (const b of this.birds) { b.tx = tileX(this.home.i) + Math.random() * (this.home.w - 1); b.tz = tileX(this.home.j) + Math.random() * (this.home.d - 1); b.st = 'le'; if (!this.seen) Object.assign(b, { x: b.tx + 8 + R(2), y: 4 + R(0.6), z: b.tz - 7 + R(2) }); } this.seen = true; }
    const F = this.home; if (F && (wet || night > 0.6 || !s.fields.includes(F) || s.machines.some(m => m.state !== 'all' && m.x > tileX(F.i) - 1.4 && m.x < tileX(F.i + F.w) + 0.4 && m.z > tileX(F.j) - 1.4 && m.z < tileX(F.j + F.d) + 0.4) || (this.life.walking && this.life.f.x > tileX(F.i) - 1.3 && this.life.f.x < tileX(F.i + F.w) + 0.3 && this.life.f.z > tileX(F.j) - 1.3 && this.life.f.z < tileX(F.j + F.d) + 0.3))) { this.scare(); this.life.flew = true; }
    let n = 0; for (const b of this.birds) {
      let flap = 0.12; const top = F && F.stage === 'erett' ? 0.72 : 0.08;
      if (b.st === 'ul') { if (!this.seen) continue; b.hop -= dt * run; if (b.hop < 0) { b.hop = 0.6 + Math.random() * 3; b.h += R(1.5); b.j = 0.25; } b.j = Math.max(0, (b.j || 0) - dt); b.x += Math.sin(b.h) * dt * (b.j > 0 ? 0.6 : 0); b.z += Math.cos(b.h) * dt * (b.j > 0 ? 0.6 : 0); b.y = top + Math.sin(b.j / 0.25 * Math.PI) * 0.08; }
      else if (b.st === 'fel') { const a = t * 0.9 + b.k * 1.6, q = 6 + b.k * 2.4, X = Math.cos(a) * q, Z = Math.sin(a) * q, Y = 3.4 + Math.sin(t * 1.3 + b.i) * 0.5 + b.k; const dx = X - b.x, dy = Y - b.y, dz = Z - b.z, d = Math.hypot(dx, dy, dz) + 0.01, v = Math.min(5, 2.6 + d); b.x += dx / d * v * dt; b.y += dy / d * v * dt; b.z += dz / d * v * dt; b.h = Math.atan2(dx, dz); flap = Math.sin(t * 26 + b.i * 2); }
      else { const dx = b.tx - b.x, dy = top - b.y, dz = b.tz - b.z, d = Math.hypot(dx, dz), v = Math.min(4.2, 0.8 + d * 1.2) * dt; if (d < 0.1 && Math.abs(dy) < 0.12) { b.st = 'ul'; b.y = top; } else { b.x += dx / (d + 0.01) * Math.min(d, v); b.z += dz / (d + 0.01) * Math.min(d, v); b.y += clamp(dy + d * 0.42, -1, 1) * Math.min(1, dt * 2.6) * (d < 0.1 ? 3 : 1); b.h = Math.atan2(dx, dz); flap = Math.sin(t * 24 + b.i * 2); } }
      this.bm.setMatrixAt(n++, M.compose(P.set(b.x, b.y + 0.05, b.z), Q.setFromEuler(E.set(b.st === 'ul' ? (b.hop < 0.5 ? 0.6 : 0) : -0.1, b.h, 0)), S.set(b.st === 'ul' ? 0.075 : 0.15, b.st === 'ul' ? 0.05 : 0.17 * flap, 0.15)));
    }
    this.bm.count = winter && !this.home ? 0 : n; this.bm.instanceMatrix.needsUpdate = true;
    // pillangók tavasszal és nyáron, napos időben
    const show = s.season < 2 && !wet && night < 0.3; this.fa = clamp((this.fa || 0) + (show ? dt : -dt) * 0.7, 0, 1); this.fm.count = this.fa > 0 ? 12 : 0;
    if (this.fa > 0) { for (const f of this.flies) { f.a += R(3) * dt * 2; const v = 0.55 * dt; f.x = clamp(f.x + Math.sin(f.a) * v, -12.5, 12.5); f.z = clamp(f.z + Math.cos(f.a) * v, -12.5, 12.5); if (Math.abs(f.x) > 12.4 || Math.abs(f.z) > 12.4) f.a += 2; const y = Math.max(0, footing(f.x, f.z) || 0) + 0.42 + Math.sin(t * 1.9 + f.k * 3) * 0.16 + Math.sin(t * 7 + f.k) * 0.03, sz = 0.062 * this.fa; this.fm.setMatrixAt(f.k, M.compose(P.set(f.x, y, f.z), Q.setFromEuler(E.set(0, f.a, 0)), S.set(sz, sz * Math.sin(t * 17 + f.k * 5) * (still ? 0.3 : 1), sz))); } this.fm.instanceMatrix.needsUpdate = true; }
    // szentjánosbogarak meleg éjszakákon
    const g = this.glowU, on = s.season < 2 && !wet ? night : 0; g.uA.value += (on - g.uA.value) * Math.min(1, dt); g.uTime.value = t; this.glow.visible = g.uA.value > 0.02; g.uPx.value = innerHeight / Math.tan((cam?.fov || 30) * Math.PI / 360);
    // ősszel levelek hullanak a fákról
    if (s.season === 2 && !still && Math.random() < dt * 8) { const l = this.trees ||= []; if (!l.length || Math.random() < 0.02) this.trees = s.buildings.filter(b => b.type === 'fa'); const any = () => this.trees[Math.floor(Math.random() * this.trees.length)], far = q => q ? Math.hypot(q.i - HALF - (cam?.position.x || 0), q.j - HALF - (cam?.position.z || 0)) : 99; let b = any(); for (let i = 0; i < 3; i++) { const q = any(); if (far(q) < far(b)) b = q; } if (b) { const x = b.i - HALF + 0.5, z = b.j - HALF + 0.5; this.fx.spawn('level', x + R(0.35), Math.max(0, footing(x, z) || 0) + 0.8 + Math.random() * 0.4, z + R(0.35), 0.25 + R(0.3), 0.05, R(0.3)); } }
  }
}
