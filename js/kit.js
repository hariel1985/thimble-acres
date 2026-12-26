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
let offs = 7; const off = () => (offs = (offs * 137.13 + 11.7) % 40);

const _c = new THREE.Color(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
let seed = 1;
export const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
export const reseed = s => { seed = s; };

const sg = n => Math.round(n * 1.6);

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
    const m = Math.min(w, h, d), g = m > 0.03 ? new RoundedBoxGeometry(w, h, d, 2, Math.min(o.bev ?? 0.018, m * 0.3)) : new THREE.BoxGeometry(w, h, d);
    return this.add(g, c, { ...o, p: [x, y + h / 2, z] });
  }
  cyl(r1, r2, h, c, x = 0, y = 0, z = 0, o = {}) { return this.add(new THREE.CylinderGeometry(r1, r2, h, sg(o.seg || 12)), c, { ...o, p: [x, y + h / 2, z] }); }
  rod(a, b, r, c, o = {}) {               // rúd két pont között
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), L = d.length();
    const g = new THREE.CylinderGeometry(o.r2 ?? r, r, L, Math.max(o.seg || 0, 7));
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
// áttűnő anyag: képpontonként, pontmintával cserél helyet a két részletesség. dir: 1 megjelenik, -1 eltűnik (a kettő pontosan kiegészíti egymást)
export function fading(base, dir) {
  const m = base.clone(), u = m.userData = { uFade: { value: 0 }, base }, f = base.onBeforeCompile, key = base.customProgramCacheKey.call(base); m.customProgramCacheKey = () => key + 'at' + dir;
  m.onBeforeCompile = (s, r) => { f.call(base, s, r); s.uniforms.uFade = u.uFade; s.fragmentShader = 'uniform float uFade;\n' + s.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n { float q = fract(52.9829189*fract(dot(floor(gl_FragCoord.xy), vec2(.06711056,.00583715)))); if (${dir > 0 ? 'q >= uFade' : 'q < uFade'}) discard; }`); }; return m;
}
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
