// Részletesség távolság szerint: minden ismétlődő darabból csak az látszik, ami a képen van, és csak olyan részletesen, amennyire kell.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { DET, broadleaf, poplar } from './craft.js';
import { fruitTree, fir, bush, vine } from './flora.js';
import { mats, matLeaf, matGlass, matGlow, depthLeaf } from '../kit.js';

// tree, near: ekkora távolságoknál vált durvább változatra; grass: a fűcsomók ritkulása (távolság, kitevő, szélesedés, sűrűség)
export const LEVEL = {
  opt: { tree: [5.5, 16, 38], crop: [5.5, 18], near: 17, beast: [3.2, 9], grass: [4.6, 1.35, 0.45, 1], cast: 15 },
  phone: { tree: [2.4, 8, 22], crop: [2.6, 7.5], near: 11, beast: [1.8, 6], grass: [2.6, 1.4, 0.45, 0.75], cast: 7 },
};
export const detail = (t, skip, box, v, fn) => { Object.assign(DET, { t, skip, box, v }); const o = fn(); Object.assign(DET, { t: 1, skip: 0, box: false, v: 2 }); return o; };
// csoport -> anyagonként egy-egy háló
export function flat(g) { const by = new Map(); g.updateMatrixWorld(true); g.traverse(m => { if (!m.isMesh) return; const q = m.geometry.clone().applyMatrix4(m.matrixWorld); by.set(m.material, by.has(m.material) ? mergeGeometries([by.get(m.material), q]) : q); }); return [...by].map(([m, q]) => [q, m]); }

const BLANK = [THREE.FrontSide, THREE.DoubleSide].map(side => new THREE.MeshBasicMaterial({ side, colorWrite: false, depthWrite: false }));
// csak az árnyéktérképen látszik: a kép rajzolásakor nulla példánya van
export function shadowOnly(m, get, set, twoSided) { m.castShadow = true; m.receiveShadow = false; m.frustumCulled = false; m.material = BLANK[twoSided ? 1 : 0]; m.onBeforeShadow = () => set(get()); m.onAfterShadow = () => set(0); set(0); return m; }

export class Pool {
  constructor(parts, cap, root, cast) {
    this.n = this.shown = 0; this.cap = cap;
    this.m = parts.map(([g, mat]) => { const m = new THREE.InstancedMesh(g, mat, cap); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.count = 0; if (!cast) { m.setColorAt(0, new THREE.Color(1, 1, 1)); m.instanceColor.setUsage(THREE.DynamicDrawUsage); m.receiveShadow = true; } else { if (mat === matLeaf) m.customDepthMaterial = depthLeaf; shadowOnly(m, () => this.shown, n => { m.count = n; }, mat === matLeaf); } root.add(m); return m; });
  }
  add(e, c, dx = 0) { if (this.n >= this.cap) return; const i = this.n * 16; for (const m of this.m) { m.instanceMatrix.array.set(e, i); if (dx) m.instanceMatrix.array[i + 12] += dx; if (m.instanceColor) { const a = m.instanceColor.array, q = this.n * 3; a[q] = a[q + 1] = c; a[q + 2] = c * 0.96; } } this.n++; }
  end(cast) { this.shown = this.n; for (const m of this.m) { if (!cast) { m.count = this.n; m.visible = this.n > 0; } if (this.n) for (const [a, k] of [[m.instanceMatrix, 16], [m.instanceColor, 3]]) if (a) { a.clearUpdateRanges(); a.addUpdateRange(0, this.n * k); a.needsUpdate = true; } } this.n = 0; }
}

// a fafajok négy részletességben; csak egyszer készülnek el
const MAKE = { akac: broadleaf, nyar: poplar, gyumolcs: fruitTree, fenyo: fir, bokor: bush, toke: vine }, SIZE = { akac: [1.1, 1.0], nyar: [1.3, 1.35], gyumolcs: [0.6, 0.65], fenyo: [0.8, 0.95], bokor: [0.15, 0.35], toke: [0.3, 0.45] }, kept = {};
export const treeParts = k => kept[k] ||= [() => flat(MAKE[k](mats)), () => detail(0.6, 0.0101, false, 1, () => flat(MAKE[k](mats, 0.46, 1.36))), () => detail(0.45, 0.02, false, 1, () => flat(MAKE[k](mats, 0.18, 2.05))), () => detail(0.34, k === 'toke' ? 0.012 : 0.034, true, 1, () => flat(MAKE[k](mats, 0.05, 3.7)))].map(f => f());
export const TREE_KINDS = Object.keys(MAKE);

const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), S = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
export class Forest {
  constructor(scene) { this.root = scene; this.sets = new Map(); this.p = {}; this.ball = new THREE.Sphere(); }
  // list: [faj, x, y, z, forgás, méret, magasság-szorzó]; dx: a becsúszó makettdarab eltolása
  set(key, list) {
    const o = this.sets.get(key) || { dx: 0 }; o.l = list.map(([k, x, y, z, r, s, sy = 1]) => { const h = Math.sin(x * 12.9 + z * 78.2) * 43758.5, [up, rad] = SIZE[k]; return { k, e: new Float32Array(M4.compose(V.set(x, y, z), Q.setFromAxisAngle(UP, r), S.set(s, s * sy, s)).elements), c: 0.88 + (h - Math.floor(h)) * 0.24, at: new THREE.Vector3(x, y + up * s, z), rad: rad * s * Math.max(1, sy) }; }); this.sets.set(key, o); return o;
  }
  pools(k) { return this.p[k] ||= (() => { const L = treeParts(k), cap = k === 'toke' ? 420 : 460; return { see: L.map(p => new Pool(p, cap, this.root, false)), cast: [L[2], L[3]].map(p => new Pool(p, cap, this.root, true)) }; })(); }
  update(eye, fr, sun, lod) {
    for (const { l, dx } of this.sets.values()) for (const t of l) {
      const P = this.pools(t.k), b = this.ball; b.center.copy(t.at); b.center.x += dx; b.radius = t.rad; const d = Math.max(0, eye.distanceTo(b.center) - t.rad * 0.6);
      if (fr.intersectsSphere(b)) { let i = 0; const k = t.k === 'bokor' || t.k === 'toke' ? 0.55 : 1; while (i < 3 && d > lod.tree[i] * k) i++; P.see[i].add(t.e, t.c, dx); }
      if (Math.hypot(b.center.x - sun.x, b.center.z - sun.z) < sun.r * 1.5 + t.rad) P.cast[d > lod.cast ? 1 : 0].add(t.e, 1, dx);
    }
    for (const k in this.p) { for (const p of this.p[k].see) p.end(false); for (const p of this.p[k].cast) p.end(true); }
  }
}
