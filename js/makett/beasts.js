// Csoportosan rajzolt állatok: egyetlen háló, a lábak és a fej csúcsonkénti súllyal mozognak (aLeg, aHead). A tehén és a puli a csontvázas figurákból készül.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { Craft, HIDE, FUR, SKIN, PAINT, CLOTH, reseed, rnd, smooth } from './craft.js';
import { Clay, Rig } from './sculpt.js';
import { cowNew, puliNew } from './figures.js';
const PI = Math.PI, S = Math.sin, C = Math.cos, col = h => new THREE.Color(h);

// csontvázas figura -> egy háló; def: csontnév -> { leg: [fázis, forgáspont y] } vagy 'head'; hp: a nyak forgáspontja [y, z]
export function flatten(ch, role, hp) {
  const rig = ch.rig, id = rig.list.map((_, i) => Object.keys(rig.id).find(n => rig.id[n] === i)), out = [];
  const put = (g, W) => { const n = g.attributes.position.count, L = new Float32Array(n * 3), H = new Float32Array(n * 3); for (let i = 0; i < n; i++) { let l = 0, best = 0, ph = 0, py = 0, h = 0; for (const [b, w] of W(i)) { const r = role(id[b]); if (r === 'head') h += w; else if (r) { l += w; if (w > best) { best = w; [ph, py] = r; } } } L.set([ph, py, l], i * 3); H.set([hp[0], hp[1], h], i * 3); }
    g.setAttribute('aLeg', new THREE.BufferAttribute(L, 3)); g.setAttribute('aHead', new THREE.BufferAttribute(H, 3)); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color', 'aL', 'aM', 'aLeg', 'aHead'].includes(k)) g.deleteAttribute(k); out.push(g.index ? g.toNonIndexed() : g); };
  ch.g.traverse(o => { if (o.isSkinnedMesh) { const a = o.geometry.attributes, g = o.geometry.clone(); put(g, i => [0, 1, 2, 3].map(q => [a.skinIndex.array[i * 4 + q], a.skinWeight.array[i * 4 + q]]).filter(q => q[1] > 0.001)); } });
  for (const n in rig.b) for (const o of rig.b[n].children) if (!o.isBone) o.traverse(m => { if (!m.isMesh) return; const g = m.geometry.clone(), p = rig.pos[n], N = g.attributes.position.count; g.translate(p[0] + m.position.x, p[1] + m.position.y, p[2] + m.position.z); if (!g.attributes.color) g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(N * 3).fill(0.008), 3)); if (!g.attributes.aL) { g.setAttribute('aL', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); g.setAttribute('aM', new THREE.BufferAttribute(new Float32Array(N).fill(12), 1)); } put(g, () => [[rig.id[n], 1]]); });
  return mergeVertices(mergeGeometries(out));
}
const four = y => ({ FL: [0, y], FR: [PI, y], BL: [PI, y], BR: [0, y] });
const eye = (k, r, x, y, z) => { for (const s of [-1, 1]) k.ball(r, '#17100c', s * x, y, z, { m: 12, v: 0 }); };

const cow = (mats, D) => flatten(cowNew(mats, D), n => /^(neck|head|jaw|ear)/.test(n) ? 'head' : /^[FBfb][LR]$/.test(n) ? four(0.3)[n.toUpperCase()] : null, [0.4, 0.235]);
const puli = (mats, D) => flatten(puliNew(mats, D > 1.5 ? 0.35 : 0.8, D), n => /^(head|jaw)/.test(n) ? 'head' : n.startsWith('leg') ? four(0.11)[n.slice(3)] : null, [0.185, 0.1]);

// racka juh: göndör gyapjú, sötét fej, pödrött szarvak
function sheep(mats, D) {
  reseed(61); const rig = new Rig({ body: [null, 0, 0.27, 0], head: ['body', 0, 0.31, 0.17], FL: ['body', 0.07, 0.2, 0.12], FR: ['body', -0.07, 0.2, 0.12], BL: ['body', 0.075, 0.2, -0.14], BR: ['body', -0.075, 0.2, -0.14] }), g = new THREE.Group(), geo = [], face = '#4d3a2c';
  const w = new Clay(); w.ell([0, 0.275, 0.01], [0.128, 0.122, 0.2], 'body'); w.ell([0, 0.27, -0.12], [0.12, 0.115, 0.1], 'body'); w.cap([0, 0.31, 0.12], [0, 0.37, 0.2], 0.1, 0.07, 'head', { k: 0.05 }); w.both(s => { w.ell([s * 0.07, 0.2, 0.12], [0.05, 0.06, 0.055], s > 0 ? 'FL' : 'FR'); w.ell([s * 0.075, 0.2, -0.14], [0.055, 0.065, 0.065], s > 0 ? 'BL' : 'BR'); }); w.ell([0, 0.25, -0.22], [0.03, 0.055, 0.03], 'body');
  const n = Math.round(620 / D), curls = []; for (let i = 0; i < n; i++) { const u = 1 - (i + 0.5) / n * 2, a = i * 2.39996, s = Math.sqrt(1 - u * u); curls.push([C(a) * s, u, S(a) * s]); }
  geo.push(w.mesh(rig, { cell: 0.0062 * D, k: 0.03, m: HIDE, color: '#e9dfc8', dent: (x, y, z) => -0.0075 * Math.abs(S(x * 62 + S(z * 40) * 1.3) * S(y * 58 + S(x * 44) * 1.2) * S(z * 55 + y * 21)) - 0.004 * S(x * 21 + z * 17) * S(y * 24), paint: (c, x, y, z) => { const q = Math.abs(S(x * 62 + S(z * 40) * 1.3) * S(y * 58 + S(x * 44) * 1.2) * S(z * 55 + y * 21)); c.multiplyScalar(0.72 + 0.4 * smooth(0, 0.45, q)); c.lerp(col('#a8906a'), 0.35 * smooth(0.2, 0.15, y)); } }));
  const f = new Clay(); f.cap([0, 0.385, 0.235], [0, 0.335, 0.315], 0.043, 0.027, 'head'); f.ell([0, 0.328, 0.323], [0.027, 0.021, 0.02], 'head'); f.both(s => { f.ell([s * 0.075, 0.375, 0.222], [0.04, 0.012, 0.018], 'head', { r: [0.2, s * 0.2, s * -0.35], k: 0.012 }); }); for (const [q, x, z] of [['FL', 0.07, 0.125], ['FR', -0.07, 0.125], ['BL', 0.075, -0.145], ['BR', -0.075, -0.145]]) { f.cap([x, 0.17, z], [x, 0.03, z], 0.021, 0.0155, q); f.ell([x, 0.017, z + 0.007], [0.019, 0.017, 0.024], q, { k: 0.008 }); }
  geo.push(f.mesh(rig, { cell: 0.0045 * D, k: 0.015, m: HIDE, color: face, paint: (c, x, y) => c.multiplyScalar(y < 0.034 ? 0.55 : 1) })); rig.skin(mergeGeometries(geo), mats.main, g);
  const h = new Craft(); for (const s of [-1, 1]) { const p = []; for (let i = 0; i <= 26; i++) { const t = i / 26, a = t * PI * 4.2, r = 0.026 * (1 - t * 0.55); p.push([s * (0.024 + t * 0.15 + C(a) * r * 0.35), 0.415 + t * 0.105 + S(a) * r, 0.212 + C(a) * r]); } h.tube(p, [0.0135, 0.0125, 0.01, 0.007, 0.002], '#a08c68', { m: SKIN, seg: 9, steps: 60, knob: 0.12, v: 0.03 }); } eye(h, 0.0062, 0.037, 0.373, 0.266); rig.hang('head', h.mesh(mats));
  return flatten({ g, rig }, q => q === 'head' ? 'head' : four(0.2)[q], [0.31, 0.15]);
}

// tyúk: tollazott test, faroktoll, taréj
function hen(mats, D) {
  reseed(33); const rig = new Rig({ body: [null, 0, 0.11, 0], head: ['body', 0, 0.14, 0.05], FL: ['body', 0.03, 0.08, 0], FR: ['body', -0.03, 0.08, 0] }), g = new THREE.Group(), w = new Clay();
  w.ell([0, 0.115, 0.004], [0.052, 0.054, 0.08], 'body', { r: [-0.25, 0, 0] }); w.cap([0, 0.14, 0.045], [0, 0.2, 0.075], 0.036, 0.021, 'head', { k: 0.03 }); w.ell([0, 0.21, 0.081], [0.021, 0.021, 0.025], 'head', { k: 0.012 }); w.cap([0, 0.14, -0.055], [0, 0.205, -0.1], 0.028, 0.012, 'body', { k: 0.03 }); w.both(s => { w.ell([s * 0.05, 0.118, -0.008], [0.013, 0.031, 0.055], 'body', { r: [-0.3, s * 0.12, 0], k: 0.008 }); w.ell([s * 0.03, 0.078, 0.004], [0.018, 0.024, 0.02], s > 0 ? 'FL' : 'FR', { k: 0.01 }); });
  const rust = col('#b8743a'), body = w.mesh(rig, { cell: 0.0032 * D, k: 0.012, m: HIDE, color: '#f4eee0', dent: (x, y, z) => -0.0016 * Math.abs(S(z * 130 + Math.floor(y * 90) * 1.6) * S(y * 283)), paint: (c, x, y, z) => { c.multiplyScalar(0.84 + 0.2 * Math.abs(S(z * 130 + Math.floor(y * 90) * 1.6))); c.lerp(rust, 0.4 * smooth(-0.05, -0.1, z) + 0.3 * smooth(0.16, 0.19, y) * smooth(0.2, 0.18, y)); } }); rig.skin(body, mats.main, g);
  const t = new Craft(); for (let i = 0; i < 9; i++) { const a = (i - 4) * 0.22; t.tube([[S(a) * 0.012, 0.18, -0.08], [S(a) * 0.035, 0.225 - Math.abs(a) * 0.02, -0.115], [S(a) * 0.055, 0.232 - Math.abs(a) * 0.05, -0.15 + Math.abs(a) * 0.02]], [0.008, 0.0095, 0.002], i % 2 ? '#efe6d2' : '#c98f55', { m: HIDE, seg: 6, steps: 6 }); } rig.hang('body', t.mesh(mats));
  const h = new Craft(), red = '#c22a1c'; for (let i = 0; i < 4; i++) h.ball(0.0088 - Math.abs(i - 1.4) * 0.0012, red, 0, 0.233 - Math.abs(i - 1) * 0.0028, 0.096 - i * 0.0125, { s: [0.5, 1.35, 0.9], m: SKIN }); h.add(new THREE.ConeGeometry(0.0085, 0.028, 8), '#e0a03a', { p: [0, 0.206, 0.114], r: [PI / 2 + 0.15, 0, 0], v: 0 }); for (const s of [-1, 1]) h.ball(0.0062, red, s * 0.006, 0.191, 0.101, { s: [0.7, 1.5, 0.8], m: SKIN }); eye(h, 0.0032, 0.0185, 0.2145, 0.091); rig.hang('head', h.mesh(mats));
  for (const [q, s] of [['FL', 1], ['FR', -1]]) { const l = new Craft(), x = s * 0.028, y = '#d9a03c'; l.rod([x, 0.066, 0.002], [x, 0.008, 0.004], 0.0042, y, { seg: 6, m: SKIN }); for (const a of [-0.5, 0, 0.5, PI]) l.rod([x, 0.006, 0.004], [x + S(a) * 0.024, 0.003, 0.004 + C(a) * 0.024], 0.0032, y, { r2: 0.0014, seg: 5, m: SKIN }); rig.hang(q, l.mesh(mats)); }
  return flatten({ g, rig }, q => q === 'head' ? 'head' : { FL: [0, 0.07], FR: [PI, 0.07] }[q], [0.13, 0.05]);
}

function fox(mats, D) {
  reseed(19); const rig = new Rig({ body: [null, 0, 0.17, 0], head: ['body', 0, 0.2, 0.12], FL: ['body', 0.04, 0.14, 0.1], FR: ['body', -0.04, 0.14, 0.1], BL: ['body', 0.042, 0.14, -0.1], BR: ['body', -0.042, 0.14, -0.1] }), g = new THREE.Group(), w = new Clay(), white = col('#f4ead8'), dark = col('#38261e');
  w.cap([0, 0.178, 0.09], [0, 0.18, -0.1], 0.064, 0.056, 'body'); w.ell([0, 0.165, 0.1], [0.05, 0.062, 0.05], 'body'); w.cap([0, 0.195, 0.12], [0, 0.245, 0.17], 0.044, 0.036, 'head', { k: 0.03 }); w.ell([0, 0.25, 0.18], [0.047, 0.04, 0.044], 'head', { k: 0.015 }); w.cap([0, 0.24, 0.2], [0, 0.227, 0.264], 0.027, 0.0095, 'head', { k: 0.018 }); w.both(s => { w.cap([s * 0.03, 0.275, 0.165], [s * 0.04, 0.325, 0.16], 0.0165, 0.004, 'head', { k: 0.01 }); });
  w.cap([0, 0.18, -0.13], [0, 0.15, -0.22], 0.026, 0.044, 'body', { k: 0.02 }); w.cap([0, 0.15, -0.22], [0, 0.135, -0.33], 0.046, 0.012, 'body', { k: 0.02 }); for (const [q, x, z] of [['FL', 0.038, 0.1], ['FR', -0.038, 0.1], ['BL', 0.04, -0.1], ['BR', -0.04, -0.1]]) { w.cap([x, 0.14, z], [x, 0.03, z + 0.004], z > 0 ? 0.022 : 0.028, 0.0115, q, { k: 0.02 }); w.ell([x, 0.0135, z + 0.012], [0.0135, 0.0125, 0.02], q, { k: 0.008 }); }
  rig.skin(w.mesh(rig, { cell: 0.0048 * D, k: 0.018, m: HIDE, color: '#c8662a', dent: (x, y, z) => 0.0011 * S(z * 160 + y * 90) * S(x * 150), paint: (c, x, y, z) => { if (z < -0.3 || (z > 0.2 && y < 0.236) || (z > 0.08 && z < 0.2 && y < 0.165 && Math.abs(x) < 0.03) || (y < 0.14 && Math.abs(x) < 0.02 && z > -0.12)) c.lerp(white, 0.94); if (y < 0.085 && z > -0.14) c.lerp(dark, smooth(0.09, 0.06, y)); if (y > 0.298) c.lerp(dark, smooth(0.298, 0.312, y)); } }), mats.main, g);
  const h = new Craft(); h.ball(0.0092, '#14100e', 0, 0.23, 0.272, { m: 12, v: 0 }); eye(h, 0.0058, 0.025, 0.258, 0.213); rig.hang('head', h.mesh(mats));
  return flatten({ g, rig }, q => q === 'head' ? 'head' : four(0.14)[q], [0.2, 0.12]);
}
export const BEASTS = { tehen: cow, puli, juh: sheep, tyuk: hen, roka: fox };
