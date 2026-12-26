// Építőkészlet: apró alakzatokból összeolvasztott, csúcsonként színezett modellek és a közös anyagok.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

import { U, craftMaterial, glassMaterial, glowMaterial, leafMaterial, leafDepth, PAINT, PLASTER, WOOD, CLAY, METAL, STRAW, STONE, RUBBER } from './makett/craft.js';
export { U };

// a felület fajtája a színből: a régi alaprajzok így külön jelölés nélkül is faerezetet, vakolatot, cserepet kapnak
const KNOWN = {};
for (const [m, l] of [[CLAY, 'a9563b 8f4a36 9a523e a2493a 95503b'], [STRAW, 'c9a765 b08f4d d9c08c e2bf62 d9b45c d8b968 c4a04c c69b3f b8903c'], [RUBBER, '26272b 34353a 2a2b30'], [METAL, 'c9ced2 8b9196 a4abb0 6d7478 54565c d5d9db c3c9cd 9ba3a8 d3d9dc c5ccd0 aeb6bb'], [WOOD, '4a372a 5d4330 6e4a2c 7d5a3c'], [PAINT, 'f3dfb8 f0a81c ee7a22']]) for (const h of l.split(' ')) KNOWN[h] = m;
const hsl = {}; const guess = c => { const k = c.getHexString(); if (k in KNOWN) return KNOWN[k]; c.getHSL(hsl, THREE.SRGBColorSpace); const { h, s, l } = hsl; return KNOWN[k] = l > 0.86 && s < 0.7 ? PLASTER : s < 0.24 && l > 0.3 && l < 0.86 ? STONE : h > 0.045 && h < 0.125 && s > 0.14 && s < 0.56 && l > 0.17 && l < 0.7 ? WOOD : PAINT; };
export const FAR = { on: false };         // távoli változat készül: kevesebb él, egybefüggő tető
let offs = 7; const off = () => (offs = (offs * 137.13 + 11.7) % 40);

const _t = new THREE.Color(), _c = new THREE.Color(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
let seed = 1;
export const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
export const reseed = s => { seed = s; };

const sg = n => FAR.on ? Math.max(5, n * 0.6 | 0) : Math.round(n * 1.6);
// egy hódfarkú cserép: ívelt alsó él, vékony oldalakkal, alja nincs
let TILE; const tileGeo = () => { if (TILE) return TILE; const w = 0.0515, l = 0.0825, t = 0.013, e = [[-w, -l], [-w, l * 0.55], [-w * 0.55, l * 0.93], [0, l], [w * 0.55, l * 0.93], [w, l * 0.55], [w, -l]], up = (x, z) => t - 2.2 * x * x, p = []; for (let i = 1; i < e.length - 1; i++) for (const q of [e[0], e[i], e[i + 1]]) p.push(q[0], up(...q), q[1]); for (let i = 0; i < e.length - 1; i++) { const [a, b] = [e[i], e[i + 1]]; p.push(a[0], up(...a), a[1], a[0], -0.004, a[1], b[0], up(...b), b[1], b[0], up(...b), b[1], a[0], -0.004, a[1], b[0], -0.004, b[1]); } TILE = new THREE.BufferGeometry(); TILE.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); TILE.computeVertexNormals(); return TILE; };

export class Kit {
  constructor() { this.parts = []; this.glows = []; }
  // o: p hely, r forgatás, s méret, glow világít, vary színszórás, plusz tetszőleges saját attribútum (x)
  add(geo, color, o = {}) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal'].includes(k)) g.deleteAttribute(k);
    const p = o.p || [0, 0, 0], r = o.r || [0, 0, 0], s = o.s ?? 1;
    _m.compose(new THREE.Vector3(...p), _q.setFromEuler(_e.set(...r)), Array.isArray(s) ? new THREE.Vector3(...s) : new THREE.Vector3(s, s, s));
    g.computeBoundingBox(); const bs = g.boundingBox.getSize(new THREE.Vector3()), ax = bs.x >= bs.y && bs.x >= bs.z ? [0, 1, 2] : bs.y >= bs.z ? [1, 0, 2] : [2, 1, 0], P0 = g.attributes.position.array, sc = Array.isArray(s) ? s : [s, s, s], aL = new Float32Array(P0.length), of = [off(), off(), off()];
    for (let i = 0; i < P0.length; i += 3) for (let k = 0; k < 3; k++) aL[i + k] = P0[i + ax[k]] * sc[ax[k]] + of[k];
    g.applyMatrix4(_m);
    if (o.flat) g.computeVertexNormals();
    const n = g.attributes.position.count, col = new Float32Array(n * 3), v = o.vary ?? 0.04;
    _c.set(color);
    const j = 1 + (rnd() - 0.5) * 2 * v;
    for (let i = 0; i < n; i++) {
      let k = j;
      if (o.grad) { const y = g.attributes.position.getY(i); k *= o.grad[2] + (o.grad[3] - o.grad[2]) * Math.min(1, Math.max(0, (y - o.grad[0]) / (o.grad[1] - o.grad[0]))); }
      col[i * 3] = _c.r * k; col[i * 3 + 1] = _c.g * k; col[i * 3 + 2] = _c.b * k;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('aL', new THREE.BufferAttribute(aL, 3)); g.setAttribute('aM', new THREE.BufferAttribute(new Float32Array(n).fill(o.m ?? guess(_c)), 1));
    for (const a in o.x || {}) {
      const val = o.x[a], w = val.length || 1, arr = new Float32Array(n * w);
      for (let i = 0; i < n; i++) for (let q = 0; q < w; q++) arr[i * w + q] = w === 1 ? +val : val[q];
      g.setAttribute(a, new THREE.BufferAttribute(arr, w));
    }
    (o.glow ? this.glows : this.parts).push(g);
    return this;
  }
  // y mindig az alja
  box(w, h, d, c, x = 0, y = 0, z = 0, o = {}) {
    const m = Math.min(w, h, d), g = m > 0.03 && !FAR.on ? new RoundedBoxGeometry(w, h, d, 2, Math.min(o.bev ?? 0.018, m * 0.3)) : new THREE.BoxGeometry(w, h, d);
    return this.add(g, c, { ...o, p: [x, y + h / 2, z] });
  }
  cyl(r1, r2, h, c, x = 0, y = 0, z = 0, o = {}) { return this.add(new THREE.CylinderGeometry(r1, r2, h, sg(o.seg || 12)), c, { ...o, p: [x, y + h / 2, z] }); }
  rod(a, b, r, c, o = {}) {               // rúd két pont között
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), L = d.length();
    const g = new THREE.CylinderGeometry(o.r2 ?? r, r, L, FAR.on ? 4 : Math.max(o.seg || 0, 7));
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
    return this.add(g, c, { ...o, p: A.add(B).multiplyScalar(0.5).toArray() });
  }
  ball(r, c, x = 0, y = 0, z = 0, o = {}) { return this.add(new THREE.SphereGeometry(r, sg(o.seg || 12), sg(o.seg2 || 8)), c, { ...o, p: [x, y, z] }); }
  blob(r, c, x = 0, y = 0, z = 0, o = {}) {   // csomós gömb: lomb, felhő, szőr
    const g = new THREE.IcosahedronGeometry(r, o.det ?? 2), p = g.attributes.position, k = rnd() * 50, v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const u = v.clone().multiplyScalar(3.1 / r);
      const n = Math.sin(u.x + k) * Math.sin(u.y * 1.2 + k * 2) * Math.sin(u.z * 1.1 + k * 3);
      v.multiplyScalar(1 + n * (o.rough ?? 0.22)); p.setXYZ(i, v.x, v.y, v.z);
    }
    g.computeVertexNormals();
    // sima normálisok gömbszerűen, kis facettával
    const nn = g.attributes.normal;
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); nn.setXYZ(i, nn.getX(i) * 0.35 + v.x * 0.65, nn.getY(i) * 0.35 + v.y * 0.65, nn.getZ(i) * 0.35 + v.z * 0.65); }
    return this.add(g, c, { ...o, p: [x, y, z] });
  }
  // nyeregtető: közelről minden cserép külön darab, kissé megereszkedett gerinccel; a gerinc x irányú
  roof(w, d, h, c, x, y, z, o = {}) {
    const over = o.over ?? 0.12, W = w + over * 2, half = d / 2 + over, sl = Math.hypot(half, h), a = Math.atan2(h, half), base = new THREE.Color(c), hs = {}; base.getHSL(hs);
    if (FAR.on) { for (const s of [1, -1]) this.add(new THREE.BoxGeometry(W, 0.03, sl), c, { p: [x, y + h / 2 + 0.02, z + s * half / 2], r: [s * a, 0, 0], m: 13, vary: 0 }); this.add(new THREE.BoxGeometry(W, 0.05, 0.08), c, { p: [x, y + h + 0.03, z], m: CLAY }); return this; }
    const sag = u => -0.016 * (1 - (2 * u / W) ** 2) + 0.004 * Math.sin(u * 5.1), nx = Math.round(W / 0.107), nr = Math.max(4, Math.round(sl / 0.094)), tw = W / nx, tl = sl / nr, sx = tw / 0.105, sz = tl * 1.5 / 0.165;
    for (const s of [1, -1]) {
      this.add(new THREE.BoxGeometry(W - 0.04, 0.02, sl - 0.02), '#5f4632', { p: [x, y + h / 2 - 0.012, z + s * half / 2], r: [s * a, 0, 0], m: WOOD });
      for (let k = 0; k < nr; k++) for (let q = 0; q < nx + (k % 2); q++) { const u = Math.max(-W / 2 + 0.02, Math.min(W / 2 - 0.02, -W / 2 + (q + (k % 2 ? 0 : 0.5)) * tw)), t = (k + 0.42) / nr, moss = rnd() < (s < 0 || k > nr - 3 ? 0.07 : 0.02), cc = moss ? '#83784a' : _t.setHSL(hs.h + (rnd() - 0.5) * 0.022, hs.s * (0.9 + rnd() * 0.15), hs.l * (0.8 + rnd() * 0.36)).getHex(); this.add(tileGeo(), cc, { p: [x + u, y + h * (1 - t) + sag(u) + 0.01, z + s * half * t], r: s > 0 ? [a - 0.085, (rnd() - 0.5) * 0.05, 0] : [-(a - 0.085), Math.PI + (rnd() - 0.5) * 0.05, 0], s: [sx, 1, sz], m: CLAY, vary: 0.05 }); }
      for (const e of [-1, 1]) this.add(new THREE.BoxGeometry(0.026, 0.06, sl + 0.02), '#7d5b3e', { p: [x + e * (W / 2 - 0.01), y + h / 2 - 0.025, z + s * half / 2], r: [s * a, 0, 0], m: WOOD });
    }
    const nn = Math.round(W / 0.14); for (let i = 0; i < nn; i++) { const u = -W / 2 + (i + 0.5) * W / nn, g = new THREE.CylinderGeometry(0.05, 0.043, W / nn * 1.18, 10, 1, false, 0, Math.PI); g.rotateZ(Math.PI / 2); this.add(g, _t.setHSL(hs.h, hs.s, hs.l * (0.82 + rnd() * 0.3)).getHex(), { p: [x + u, y + h + sag(u) + 0.008, z], r: [0, 0, (rnd() - 0.5) * 0.05], m: CLAY }); }
    return this;
  }
  // nádtető: egymásra boruló, egyenetlen végű nádkévék sorai, varrott gerinccel
  thatch(W, d, h, x, y, z) {
    const half = d / 2 + 0.14, sl = Math.hypot(half, h + 0.06), a = Math.atan2(h + 0.06, half), rows = FAR.on ? 1 : 9, n = FAR.on ? 1 : Math.round(W / 0.042);
    for (const s of [1, -1]) for (let r = 0; r < rows; r++) for (let i = 0; i < n; i++) { const t = (r + 0.5) / rows, L = sl / rows * (FAR.on ? 1 : 2.3) * (FAR.on ? 1 : 0.85 + rnd() * 0.3), g = new THREE.BoxGeometry(FAR.on ? L : W / n * 1.5, 0.04, FAR.on ? W : L, 1, 1, 1); if (FAR.on) g.rotateY(Math.PI / 2); this.add(g, ['#a98e58', '#a18550', '#b0965f', '#998050'][rnd() * 4 | 0], { p: [x - W / 2 + (i + 0.5) * W / n + (rnd() - 0.5) * 0.01, y + (h + 0.06) * (1 - t) + 0.035 + rnd() * 0.014, z + s * half * t], r: [s * (a - (FAR.on ? 0 : 0.07)), (rnd() - 0.5) * 0.06, 0], m: STRAW, vary: 0.1 }); }
    const m = FAR.on ? 1 : Math.round(W / 0.12); for (let i = 0; i < m; i++) this.add(new THREE.CylinderGeometry(0.075, 0.075, W / m * 1.12, 10), i % 2 ? '#8f7442' : '#9c8049', { p: [x - W / 2 + (i + 0.5) * W / m, y + h + 0.075, z], r: [0, 0, Math.PI / 2], s: [0.75, 1, 1.1], m: STRAW, vary: 0.1 });
    return this;
  }
  gable(w, d, h, c, x, y, z, o) {         // oromfal a tető alá
    const s = new THREE.Shape(); s.moveTo(-d / 2, 0); s.lineTo(d / 2, 0); s.lineTo(0, h); s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false }); g.rotateY(Math.PI / 2); g.translate(-w / 2, 0, 0);
    return this.add(g, c, { ...o, p: [x, y, z] });
  }
  window(w, h, x, y, z, ry = 0, frame = '#3f6fa8') {
    const c = Math.cos(ry), s = Math.sin(ry), at = (u, v) => [x + u * c + v * s, z - u * s + v * c];
    const put = (bw, bh, bd, col, u, yy, v, o = {}) => { const [px, pz] = at(u, v); this.box(bw, bh, bd, col, px, y + yy, pz, { r: [0, ry, 0], ...o }); };
put(w + 0.05, h + 0.05, 0.03, '#e8dfca', 0, -0.025, 0, { m: WOOD });
    put(w, h, 0.03, '#2c3f55', 0, 0, 0.008, { glow: true, vary: 0 });
    put(0.014, h, 0.03, '#e8dfca', 0, 0, 0.014, { m: WOOD }); put(w, 0.014, 0.03, '#e8dfca', 0, h * 0.58, 0.014, { m: WOOD });
    put(w + 0.09, 0.028, 0.07, '#cfc2a8', 0, -0.055, 0.02, { m: STONE });
    const sw = Math.min(0.1, w * 0.36); for (const s of [-1, 1]) { put(sw, h + 0.03, 0.018, frame, s * (w / 2 + 0.03 + sw / 2), -0.015, 0.012, { m: WOOD }); for (const q of [0.2, 0.76]) put(sw + 0.004, 0.02, 0.012, frame, s * (w / 2 + 0.03 + sw / 2), h * q, 0.026, { m: WOOD, vary: 0.2 }); }
    return this;
  }
  fence(x0, z0, x1, z1, c = '#a9835a', gate) {
    const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / 0.5)), a = -Math.atan2(z1 - z0, x1 - x0);
    for (let k = 0; k <= n; k++) this.box(0.055, 0.34, 0.055, c, x0 + (x1 - x0) * k / n, 0, z0 + (z1 - z0) * k / n, { vary: 0.15, r: [0, a, (rnd() - 0.5) * 0.06] });
    for (const y of [0.12, 0.24]) this.box(L, 0.035, 0.025, c, (x0 + x1) / 2, y, (z0 + z1) / 2, { r: [0, a, 0], vary: 0.12 });
    return this;
  }
  build() {
    const main = this.parts.length ? mergeGeometries(this.parts) : null, glow = this.glows.length ? mergeGeometries(this.glows) : null;
    return { main, glow };
  }
  geo() { return mergeGeometries(this.parts); }
}

// --- közös anyagok --------------------------------------------------------
const SNOW = `#include <normal_fragment_maps>
  { float sn = smoothstep(0.35, 0.8, inverseTransformDirection(normal, viewMatrix).y) * uSnow * snCover; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.71,0.76,0.86) * snTone, sn); }`;
function patch(mat, { vpars = '', vert = '', frag = '', fpars = '', snow = true, up = false, key }) {
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U, mat.userData.uniforms || {});
    const un = 'uniform float uTime,uWind,uSnow,uWet,uLeafSize,uBloom; uniform vec3 uLeafA,uLeafB,uGrassA,uGrassB;\n';
    sh.vertexShader = un + vpars + '\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + vert);
    if (sh.fragmentShader.includes('<normal_fragment_maps>')) {
      sh.fragmentShader = un + fpars + '\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n float snCover = 1.0; vec3 snTone = vec3(1.0);\n' + frag);
      if (up) sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz); vec3 nonPerturbedNormal = normal;');      // a fűszálak a talajjal együtt kapják a fényt
      if (snow) sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_maps>', SNOW);
    }
  };
  mat.customProgramCacheKey = () => key;
  return mat;
}
const std = o => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0, ...o });

export const matProp = craftMaterial(), matMetal = matProp, matGlow = glowMaterial(), matGlass = glassMaterial(), matLeaf = leafMaterial(), depthLeaf = leafDepth(), matBody = craftMaterial({ snow: false });
export const mats = { main: matProp, glass: matGlass, glow: matGlow, leaf: matLeaf }, matsLive = { ...mats, main: matBody };      // az élőlényekre nem rakódik hó
export const matGhostOk = new THREE.MeshStandardMaterial({ color: '#bfe8ff', transparent: true, opacity: 0.62, roughness: 0.6, emissive: '#2f6fd0', emissiveIntensity: 0.25 });
export const matGhostBad = new THREE.MeshStandardMaterial({ color: '#ff8a7a', transparent: true, opacity: 0.6, roughness: 0.6, emissive: '#d0281e', emissiveIntensity: 0.35 });

// állat: aLeg = (fázis, forgáspont y, mennyi), aHead = (y, z, mennyi); példányonként aAct = (fázis, lépés, fejhajtás)
const ANIMAL_V = `
  if (aLeg.z > 0.0) { float s = sin(aAct.x + aLeg.x) * aAct.y; transformed.z += s * (aLeg.y - transformed.y) * 0.9; }
  if (aHead.z > 0.0) { float a = aAct.z * aHead.z, c = cos(a), n = sin(a); vec2 q = transformed.yz - aHead.xy; transformed.yz = aHead.xy + vec2(q.x * c - q.y * n, q.x * n + q.y * c); }`;
const ANIMAL_P = 'attribute vec3 aLeg; attribute vec3 aHead; attribute vec3 aAct;';
export const matAnimal = craftMaterial({ snow: false });
{ const f = matAnimal.onBeforeCompile; matAnimal.customProgramCacheKey = () => 'animal'; matAnimal.onBeforeCompile = s => { f(s); s.vertexShader = ANIMAL_P + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>' + ANIMAL_V); }; }

const depth = (pars, vert, key) => patch(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), { vpars: pars, vert, key: 'd' + key });
export const depthAnimal = depth(ANIMAL_P, ANIMAL_V, 'animal');
export function mesh(built, mat = matProp) {
  const g = new THREE.Group();
  if (built.main) { const m = new THREE.Mesh(built.main, mat); m.castShadow = m.receiveShadow = true; g.add(m); }
  if (built.glow) { const m = new THREE.Mesh(built.glow, matGlow); g.add(m); }
  return g;
}
export { patch, std };
