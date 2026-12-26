// Ami mozog: gépek, teherautó, állatok, a gazda és a kutyája, gólya.
import * as THREE from 'three';
import { HALF, bridgeHeight, footing, ground, plank, plotAt, edge, PLOT, WATER_Y, toTile, clamp, waterField, inMap } from './map.js';
import { BUILDINGS } from './data.js';
import { matAnimal, depthAnimal } from './kit.js';
import { vehicle, animalGeo, farmer, stork } from './models.js';
import { LEVEL } from './makett/pool.js';
import { Folk } from './folk.js';
import { Wild } from './wild.js';

const PENS = {                             // hol járkálhatnak az állatok a karám közepéhez képest: x0, x1, z0, z1
  tyuk: { a: [-1.2, 1.2, -0.25, 1.2], sp: 0.42, step: 26, turn: 8, sz: 1 },
  juh: { a: [-1.65, 1.65, -0.1, 1.15], sp: 0.3, step: 17, turn: 3, sz: 1 },
  tehen: { a: [-1.5, 1.05, 0.0, 1.15], sp: 0.24, step: 12, turn: 2, sz: 1 },
};
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), E = new THREE.Euler();
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

export class Life {
  constructor(scene, sim, fx, q) {
    this.scene = scene; this.sim = sim; this.fx = fx; this.q = q; this.t = 0;
    this.cars = new Map(); for (const m of sim.machines) this.addCar(m); sim.on('machineNew', m => this.addCar(m)).on('machineUp', m => this.regear(m));
    this.herd = {}; for (const k of ['tyuk', 'juh', 'tehen', 'puli', 'roka']) {
      const cap = k === 'puli' || k === 'roka' ? 1 : 60, lv = [0, 1, 2].map(l => {      // három részletesség, távolság szerint
        const g = animalGeo(k, l).clone(), act = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3); act.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aAct', act);
        const m = new THREE.InstancedMesh(g, matAnimal, cap); m.customDepthMaterial = depthAnimal; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.count = 0; scene.add(m); return { m, act };
      }); this.herd[k] = { lv, list: [] };
    }
    for (const b of sim.buildings) this.addHerd(b); sim.on('buildingNew', ({ b }) => this.addHerd(b)).on('buildingDone', b => this.addHerd(b)).on('buildingGone', b => { for (const k in this.herd) this.herd[k].list = this.herd[k].list.filter(a => a.b !== b); });
    this.dog = { x: -0.6, z: 0.2, h: 0, tx: 0, tz: 1, wait: 1, phase: 0, amp: 0, head: 0, y: 0 }; this.herd.puli.list.push(this.dog);
    this.f = { x: -1.6, z: 0.3, y: 0, h: 0, v: 0, phase: 0, hop: 0, home: [-1.6, 0.3], fig: farmer(), act: {} }; this.f.mesh = this.f.fig.g; scene.add(this.f.mesh);
    this.truck = vehicle('teher'); this.truck.visible = false; scene.add(this.truck); this.truckT = -1;
    this.bird = stork(true); this.bird.visible = false; scene.add(this.bird);
    sim.on('sale', () => { if (this.truckT < 0) this.truckT = 0; }); this.folk = new Folk(scene, sim, fx, this); this.wild = new Wild(scene, sim, fx, this);
  }
  addCar(m) { const g = vehicle(m.type, m.lvl); g.position.set(m.x, 0, m.z); g.userData.m = m; this.scene.add(g); this.cars.set(m, g); }
  regear(m) { this.scene.remove(this.cars.get(m)); this.cars.delete(m); this.addCar(m); }
  addHerd(b) {
    const B = BUILDINGS[b.type]; if (!B?.animal || b.left) return; const p = PENS[B.animal], cx = b.i - HALF + b.w / 2, cz = b.j - HALF + b.d / 2;
    for (let i = 0; i < B.count; i++) this.herd[B.animal].list.push({ b, cx, cz, x: cx + p.a[0] + Math.random() * (p.a[1] - p.a[0]), z: cz + p.a[2] + Math.random() * (p.a[3] - p.a[2]), h: Math.random() * 6, tx: null, wait: Math.random() * 4, phase: 0, amp: 0, head: 0, s: 0.92 + Math.random() * 0.16, y: 0 });
  }

  update(dt, simDt, cam) {
    this.t += dt; this.wild.update(dt, simDt > 0 ? 1 : 0, cam); const run = simDt > 0 ? 1 : 0, season = this.sim.season, wx = this.sim.weather;
    // gépek
    for (const [m, g] of this.cars) {
      const u = g.userData; g.position.set(m.x, 0, m.z); g.rotation.y = m.h; const roll = m.v * simDt;
      for (const [w, r] of u.wheels) w.rotation.x += roll / r;
      const hurt = m.broken || m.fix, on = m.state !== 'all' && run && !hurt; if (m.broken && !m.fix && run && Math.random() < dt * 7) this.fx.spawn('korom', m.x + Math.sin(m.h) * 0.25, 0.5, m.z + Math.cos(m.h) * 0.25, 0.08, 0.4, 0.04);
      if (m.fix && run && Math.random() < dt * 5) this.fx.spawn('erme', m.x + Math.sin(m.h) * 0.2, 0.35, m.z + Math.cos(m.h) * 0.2, (Math.random() - 0.5) * 0.8, 0.7, (Math.random() - 0.5) * 0.8, 0.35); u.body.position.y = on ? Math.sin(this.t * 34) * 0.004 + Math.sin(this.t * 7 + m.id) * 0.006 : 0; u.body.rotation.z = on ? Math.sin(this.t * 5 + m.id) * 0.012 : 0;
      if (u.imp) u.imp.position.y += ((m.work ? -0.015 : 0.12) - u.imp.position.y) * Math.min(1, dt * 5);
      if (u.reel && m.work) u.reel.rotation.x += simDt * 5;
      if (on) {
        const s = Math.sin(m.h), c = Math.cos(m.h), at = (a, b) => [m.x + s * a + c * b, m.z + c * a - s * b];
        if (Math.random() < dt * 9) { const [x, z] = at(m.type === 'traktor' ? 0.3 : -0.5, m.type === 'traktor' ? 0.07 : -0.18); this.fx.spawn('fust', x, m.type === 'traktor' ? 0.56 : 0.76, z, 0.05, 0.35, 0, 0.45); }
        if (m.work) {
          if (Math.random() < dt * 34) { const [x, z] = at(-0.6, (Math.random() - 0.5) * 0.8); this.fx.spawn('por', x, 0.06, z, (Math.random() - 0.5) * 0.3, 0.25, (Math.random() - 0.5) * 0.3); }
          if (m.type === 'kombajn' && Math.random() < dt * 60) { const [x, z] = at(-0.75, (Math.random() - 0.5) * 0.3); this.fx.spawn('pelyva', x, 0.3, z, -s * 0.9 + (Math.random() - 0.5) * 0.6, 0.6 + Math.random() * 0.5, -c * 0.9 + (Math.random() - 0.5) * 0.6); }
        } else if (Math.random() < dt * 5) { const [x, z] = at(-0.3, (Math.random() - 0.5) * 0.4); this.fx.spawn('por', x, 0.04, z, 0, 0.12, 0, 0.7); }
      }
    }
    // állatok
    for (const k in PENS) {
      const H = this.herd[k], p = PENS[k];
      for (const a of H.list) {
        a.wait -= dt * run;
        if (a.tx === null) { a.amp += (0 - a.amp) * Math.min(1, dt * 8); if (a.wait <= 0) { a.tx = a.cx + p.a[0] + Math.random() * (p.a[1] - p.a[0]); a.tz = a.cz + p.a[2] + Math.random() * (p.a[3] - p.a[2]); } a.wantHead = a.graze ? (k === 'tyuk' ? 0.75 + Math.sin(this.t * 9 + a.cx + a.s * 90) * 0.35 : 0.95 + Math.sin(this.t * 2.4 + a.s * 50) * 0.06) : 0; }
        else {
          const dx = a.tx - a.x, dz = a.tz - a.z, d = Math.hypot(dx, dz), dh = wrap(Math.atan2(dx, dz) - a.h); a.h += dh * Math.min(1, dt * p.turn); const v = p.sp * Math.max(0, Math.cos(dh)) * run;
          a.x += Math.sin(a.h) * v * dt; a.z += Math.cos(a.h) * v * dt; a.phase += v * dt * p.step * 1.3; a.amp += (0.75 - a.amp) * Math.min(1, dt * 6); a.wantHead = 0;
          if (d < 0.12 || a.wait < -9) { a.tx = null; a.wait = 1.5 + Math.random() * 6; a.graze = Math.random() < 0.75; }
        }
        for (const o of H.list) if (o !== a && o.b === a.b) { const dx = a.x - o.x, dz = a.z - o.z, r = k === 'tehen' ? 0.55 : k === 'juh' ? 0.38 : 0.2, d = Math.hypot(dx, dz); if (d < r && d > 0.001) { const f = (r - d) * dt * 1.5; a.x += dx / d * f; a.z += dz / d * f; } }
        a.x = clamp(a.x, a.cx + p.a[0], a.cx + p.a[1]); a.z = clamp(a.z, a.cz + p.a[2], a.cz + p.a[3]);
        a.head += ((a.wantHead || 0) - a.head) * Math.min(1, dt * 5); a.jump = Math.max(0, (a.jump || 0) - dt * 2); a.y = Math.sin(a.jump * Math.PI) * 0.12;
      }
    }
    this.moveDog(dt); this.moveFarmer(dt); this.folk.update(dt, simDt); this.f.fig.update(this.t, dt, this.f.v, { ...this.f.act, ph: this.f.phase }); if (wx === 'jeg' && run) for (let i = 0; i < 3; i++) if (Math.random() < dt * 60) this.fx.spawn('jeg', (Math.random() - 0.5) * 26, 3.4, (Math.random() - 0.5) * 26, 0.4, -3, 0.2, 1.2);
    for (const k in this.herd) {
      const { lv, list } = this.herd[k], n = [0, 0, 0], at = LEVEL[this.q.lod || 'opt'].beast, big = k === 'tyuk' ? 0.6 : 1, e = cam?.position;
      for (const a of list.slice(0, 60)) { const s = a.s || 1, d = e ? Math.hypot(a.x - e.x, e.y - 0.2, a.z - e.z) / big : 0, l = d < at[0] ? 0 : d < at[1] ? 1 : 2, { m, act } = lv[l]; if (n[l] >= m.instanceMatrix.count) continue; m.setMatrixAt(n[l], M.compose(P.set(a.x, (a.y || 0) + 0.02 + Math.abs(Math.sin(a.phase)) * a.amp * 0.012, a.z), a.roll ? Q.setFromEuler(E.set(0, a.h, a.roll, 'YXZ')) : Q.setFromAxisAngle(UP, a.h), S.set(s, s, s))); act.array.set([a.phase, a.amp, a.head], n[l] * 3); n[l]++; }
      lv.forEach(({ m, act }, l) => { m.count = n[l]; m.visible = n[l] > 0; m.instanceMatrix.needsUpdate = true; act.needsUpdate = true; });
    }
    this.moveTruck(dt); this.moveBird(dt, season, wx);
    // kéményfüst, méhek
    if (Math.random() < dt * (season === 3 ? 5 : season === 2 ? 2.5 : 1)) this.fx.spawn('fust', -0.88, 1.56, -2.1, 0.12, 0.35, 0.02, 0.8);
    for (const b of this.sim.buildings) if (b.type === 'kemence' && !b.left && !b.off && !b.idle && Math.random() < dt * 5) this.fx.spawn('fust', b.i - HALF + 2.3, 1.2, b.j - HALF + 0.72, 0.1, 0.4, 0.02, 0.9);
    if (season < 2 && !['eso', 'vihar', 'jeg'].includes(wx)) for (const b of this.sim.buildings) if (b.type === 'mehes' && !b.left && Math.random() < dt * 8) this.fx.spawn('meh', b.i - HALF + 0.3 + Math.random() * 1.4, 0.35 + Math.random() * 0.35, b.j - HALF + 0.6 + Math.random() * 0.6);
  }

  moveDog(dt) {
    const d = this.dog, f = this.f; let tx = d.tx, tz = d.tz, sp = 0.9; const df = Math.hypot(f.x - d.x, f.z - d.z);
    d.belly = Math.max(0, (d.belly || 0) - dt); const flop = d.belly > 0.25 ? 2.6 : 0; d.roll = (d.roll || 0) + (flop - (d.roll || 0)) * Math.min(1, dt * 7); if (d.roll < 0.02) d.roll = 0;
    if (d.belly > 0) { d.amp *= 1 - Math.min(1, dt * 6); d.phase += dt * 9; d.y = footing(d.x, d.z) + Math.sin(Math.min(d.roll, 1.57)) * 0.12; return; }      // hanyatt fekszik, vakarni kell
    if (d.hunt > 0 && this.folk.fox) { d.hunt -= dt; tx = this.folk.fox.x; tz = this.folk.fox.z; const a = Math.atan2(tx - d.x, tz - d.z); d.h += wrap(a - d.h) * Math.min(1, dt * 8); d.x = clamp(d.x + Math.sin(d.h) * 3 * dt, -13, 13); d.z = clamp(d.z + Math.cos(d.h) * 3 * dt, -13, 13); d.phase += dt * 60; d.amp = 1; d.y = footing(d.x, d.z) + Math.abs(Math.sin(d.phase * 0.5)) * 0.06; return; }
    const still = this.walking && !this.driving && f.v < 0.15, side = still ? 0.75 : 2.6;     // ha a gazda megáll, elé ül
    if (this.walking) { const far = this.driving ? 1.15 : 0.6; tx = f.x + Math.sin(f.h - side) * far; tz = f.z + Math.cos(f.h - side) * far; sp = df > 1.6 ? 2.6 : 1.4; if (df > 6) { d.x = tx; d.z = tz; } }
    else { d.wait -= dt; if (d.wait < 0) { d.wait = 3 + Math.random() * 7; d.tx = -2.5 + Math.random() * 4.5; d.tz = 0.3 + Math.random() * 2.2; } }
    const dx = tx - d.x, dz = tz - d.z, l = Math.hypot(dx, dz), go = l > (this.walking ? 0.22 : 0.1);
    if (go) { d.h += wrap(Math.atan2(dx, dz) - d.h) * Math.min(1, dt * 7); const v = Math.min(sp, l * 4); d.x += dx / l * v * dt; d.z += dz / l * v * dt; d.phase += v * dt * 22; }
    else if (still) d.h += wrap(Math.atan2(f.x - d.x, f.z - d.z) - d.h) * Math.min(1, dt * 6);
    d.amp += ((go ? 1 : 0) - d.amp) * Math.min(1, dt * 8); d.head = go ? 0 : Math.sin(this.t * 1.3) * 0.12; d.y = footing(d.x, d.z) + Math.abs(Math.sin(d.phase * 0.5)) * d.amp * 0.05;
  }

  // --- séta ---------------------------------------------------------------
  solid(x, z) {
    if (plank(x, z) !== null) return false;
    if (Math.abs(x) > HALF - 0.25 || Math.abs(z) > HALF - 0.25) return this.offBoard(x, z);
    if (bridgeHeight(x, z) !== null) return false;
    if (waterField(x, z).w < 0.02) return true;
    const i = toTile(x), j = toTile(z), c = this.sim.cell(i, j);
    if (!inMap(i, j) || !c || !c.type) return false;
    const lx = x - (c.i - HALF + c.w / 2), lz = z - (c.j - HALF + c.d / 2), box = (a, b, e, f) => lx > a && lx < b && lz > e && lz < f;
    switch (c.type) {
      case 'fa': return false;
      case 'haz': return box(-1.3, 1.3, -0.85, 0.42);
      case 'gepszin': return box(-2.5, 2.5, -1.0, -0.65) || Math.abs(lx) > 2.2;
      case 'tyuk': return box(-1.25, 0.05, -1.35, -0.35);
      case 'juh': return box(-1.95, 0.45, -1.4, -0.3);
      case 'tehen': return box(-1.8, 1.8, -1.9, -0.45);
      case 'orlo': return box(-1.35, 0.35, -0.8, 0.45);
      case 'kemence': return box(-1.35, 0.25, -0.8, 0.45) || Math.hypot(lx - 0.8, lz + 0.1) < 0.5;
      case 'sajt': return box(-1.35, 0.45, -0.8, 0.45);
      case 'malom': return Math.hypot(lx, lz) < 0.78;
      case 'bala': case 'viragos': case 'silo': case 'gemes': return Math.abs(lx) < c.w / 2 - 0.02 && Math.abs(lz) < c.d / 2 - 0.02;
      case 'mehes': return Math.abs(lz) < 0.25;
      default: return Math.hypot(lx, lz) < 0.3;
    }
  }
  offBoard(x, z) {                         // a szomszéd makettdarabokon is lehet sétálni
    const id = plotAt(x, z), p = PLOT[id]; if (!id || x < p.x0 + 0.2 || x > p.x1 - 0.2 || z < p.z0 + 0.2 || z > p.z1 - 0.2) return true;
    const box = (a, b, c, d) => x > a && x < b && z > c && z < d;
    if (id === 'to') return !box(-20, -17.8, 8.25, 8.95) && ground(x, z) < WATER_Y + 0.06;
    return id === 'szolo' ? box(16.45, 18.05, -6.7, -4.7) : box(17.65, 19.35, 8.15, 9.45);
  }
  pen(x, z) { const c = this.sim.cell(toTile(x), toTile(z)); return c && PENS[c.type] ? c : null; }
  moveFarmer(dt) {
    const f = this.f; let want = 0; f.mesh.visible = !this.driving; if (this.driving) { const m = this.driving; Object.assign(f, { x: m.x, z: m.z, h: m.h, v: Math.max(0, m.v), y: 0 }); return; }
    if (this.walking && this.input) {
      const [ix, iz, yaw, run] = this.input, l = Math.min(1, Math.hypot(ix, iz));
      if (l > 0.08) {
        const a = Math.atan2(ix, iz) + yaw; f.h += wrap(a - f.h) * Math.min(1, dt * 10); want = l * (run ? 2.7 : 1.5);
      }
    } else if (!this.walking) { f.wait = (f.wait ?? 3) - dt; if (f.wait < 0) { f.wait = 5 + Math.random() * 8; f.gx = f.home[0] + Math.random() * 3; f.gz = f.home[1] + Math.random() * 1.6; }
      if (f.gx !== undefined) { const dx = f.gx - f.x, dz = f.gz - f.z, l = Math.hypot(dx, dz); if (l > 8) { f.x = f.gx; f.z = f.gz; } else if (l > 0.12) { f.h += wrap(Math.atan2(dx, dz) - f.h) * Math.min(1, dt * 6); want = 0.7; } } }
    f.v += (want - f.v) * Math.min(1, dt * 9);
    const sx = Math.sin(f.h) * f.v * dt, sz = Math.cos(f.h) * f.v * dt, was = this.pen(f.x, f.z);
    if (!this.solid(f.x + sx, f.z) || this.solid(f.x, f.z)) f.x = clamp(f.x + sx, edge.x0 + 0.3, edge.x1 - 0.3); if (!this.solid(f.x, f.z + sz) || this.solid(f.x, f.z)) f.z = clamp(f.z + sz, -13.7, 13.7);
    for (const [x, z] of this.trees?.() || []) { const dx = f.x - x, dz = f.z - z, d = Math.hypot(dx, dz); if (d < 0.2 && d > 0.001) { f.x = x + dx / d * 0.2; f.z = z + dz / d * 0.2; } }
    if (this.pen(f.x, f.z) !== was && f.hop <= 0) f.hop = 1;                       // átugrik a kerítésen
    f.hop = Math.max(0, f.hop - dt * 2.1);
    const g = footing(f.x, f.z); f.y += (g - f.y) * Math.min(1, dt * 14);
    if (this.walking && Math.floor((f.phase + f.v * dt * 9.5) / Math.PI) !== Math.floor(f.phase / Math.PI)) this.step = true;
    f.phase += f.v * dt * 9.5; f.act = f.hop > 0 ? { l: -f.hop, r: -f.hop } : {};
    f.mesh.position.set(f.x, f.y + 0.008 + Math.sin(f.hop * Math.PI) * 0.42 + Math.abs(Math.sin(f.phase)) * Math.min(1, f.v) * 0.018, f.z); f.mesh.rotation.y = f.h;
    if (this.pet > 0) { this.pet -= dt; if (this.walking) f.act = { l: -1.35 + Math.sin(this.t * 14) * 0.2 }; }
  }
  // mi van a gazda közelében, amivel kezdeni lehet valamit
  nearby() {
    const f = this.f, got = {}; if (this.folk.cast) return [{ kind: 'horgasz', up: this.folk.cast.up, on: true, d: 0 }];      // horgászat közben az F gomb a kapásé
    const tryIt = (d, r, o) => { const k = o.species === 'puli' ? 'puli' : o.kind; if (d < r && d < (got[k]?.d ?? 1e9)) got[k] = { ...o, d }; };
    for (const k in PENS) for (const a of this.herd[k].list) tryIt(Math.hypot(a.x - f.x, a.z - f.z) * 0.6, 0.45, { kind: 'pet', a, b: a.b, species: k });
    const dog = Math.hypot(this.dog.x - f.x, this.dog.z - f.z); if (dog < 1.3) tryIt(0.95, 1, { kind: 'pet', a: this.dog, species: 'puli' });      // mindig kéznél van, de a többi teendő előbbre való
    this.folk.nearby(tryIt);
    for (const m of this.sim.machines) tryIt(Math.hypot(m.x - f.x, m.z - f.z) * 0.8, 0.9, m.broken || m.fix ? { kind: 'gepek' } : { kind: 'vezet', m });
    const c = this.sim.cell(toTile(f.x), toTile(f.z)), c2 = this.sim.cell(toTile(f.x + Math.sin(f.h) * 0.7), toTile(f.z + Math.cos(f.h) * 0.7)); const fl = c?.tiles ? c : c2?.tiles ? c2 : null; if (fl) tryIt(0.8, 1, { kind: 'tabla', f: fl });
    if (Math.hypot(f.x + 1.5, f.z + 1.6) < 1.5) tryIt(0.7, 1, { kind: 'haz' });
    return Object.values(got).sort((a, b) => a.d - b.d).slice(0, 3);
  }
  // felszállás és leszállás
  mount(m) { this.driving = m; }
  dismount() {
    const m = this.driving, f = this.f; if (!m) return; this.driving = null; const s = Math.sin(m.h), c = Math.cos(m.h);
    for (const [a, b] of [[-0.62, 0], [0.62, 0], [0, -1.1], [0, 1.1], [-1, 0.6], [1, -0.6], [0, 0]]) { const x = m.x + c * -a + s * b, z = m.z + s * a + c * b; if (!this.solid(x, z) || (!a && !b)) { Object.assign(f, { x, z, v: 0, y: footing(x, z), h: m.h }); break; } }
  }
  doPet(n) {
    this.pet = 1; n.a.wait = 2; if (n.species === 'puli') { n.a.belly = 1.9; } else { n.a.jump = 1; n.a.tx = null; }
    for (let i = 0; i < 7; i++) this.fx.spawn('sziv', n.a.x + (Math.random() - 0.5) * 0.3, (n.a.y || 0) + 0.45, n.a.z + (Math.random() - 0.5) * 0.3, (Math.random() - 0.5) * 0.4, 0.5, (Math.random() - 0.5) * 0.4); }

  // --- teherautó: az út végéről begurul, rakodik, elviszi az árut -----------
  moveTruck(dt) {
    if (this.truckT < 0) return; const T = this.truck, s0 = this.truckT; this.truckT += dt; T.visible = true;
    const len = 12.2, arc = 4.6, v = 2.6, total = len / v + arc / v + 1.6 + len / v; let s = this.truckT * v; const stop = len + arc * 0.5; if (s > stop) s = Math.max(stop, s - 1.6 * v);
    const at = q => { if (q < len) return [13.4 - q, 1.26]; q -= len; if (q < arc) { const a = q / arc * Math.PI * 1.45 - Math.PI * 0.225, r = 0.78; return [0.62 - Math.sin(a) * r - 0.03, 1.5 - Math.cos(a) * r * 0.78]; } q -= arc; return [1.2 + q, 1.76]; };
    const a = at(Math.max(0, s - 0.2)), b = at(s + 0.2), p = at(s); T.position.set((a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2); const h = Math.atan2(b[0] - a[0], b[1] - a[1]); T.rotation.y += wrap(h - T.rotation.y) * Math.min(1, dt * 9); if (s0 === 0) T.rotation.y = -Math.PI / 2;
    const going = s > stop + 0.01; T.userData.load.visible = going; for (const [w, r] of T.userData.wheels) w.rotation.x += (s < stop - 0.01 || going) ? v * dt / r : 0; T.scale.setScalar(clamp(Math.min(this.truckT * 3, (13.6 - p[0]) * 2.5), 0.01, 1)); if (Math.random() < dt * 10) this.fx.spawn('por', T.position.x, 0.04, T.position.z, 0, 0.15, 0, 0.8);
    if (this.truckT > total || (going && p[0] > 13.6)) { this.truckT = -1; T.visible = false; }
  }
  moveBird(dt, season, wx) {
    const on = season !== 3 && wx !== 'vihar' && wx !== 'jeg' && this.sim.has('golya'); this.bird.visible = on; if (!on) return;
    const t = this.t * 0.16; this.bird.position.set(Math.cos(t) * 9.5, 4.6 + Math.sin(t * 2.3) * 0.7, Math.sin(t) * 8); this.bird.rotation.set(0, -t, 0.28 + Math.sin(this.t * 0.8) * 0.06); this.bird.scale.setScalar(1.5);
  }
}
