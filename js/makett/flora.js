// Növényzet, levelenként: gyümölcsfa, fenyő, bokor, szőlőtőke. q: levelek sűrűsége, W: levélméret (a távoli változatok ritkábbak, de nagyobb levelűek).
import * as THREE from 'three';
import { Craft, Leaves, onSphere, WOOD, METAL, reseed, rnd, clamp, smooth } from './craft.js';
const PI = Math.PI, V = (x, y, z) => new THREE.Vector3(x, y, z), rr = (a, b) => a + (b - a) * rnd(), mix = (a, b, t) => a + (b - a) * t, C = h => new THREE.Color(h), GA = 2.39996;

// levélcsomók egy korona körül; l: 0 sötét belső, 1 napos széle
function foliage(lv, tips, centre, R, per, [dark, mid, hi], size, W, o = {}) {
  const c = C('#000'); dark = C(dark); mid = C(mid); hi = C(hi); let ti = 0;
  for (const [t, rad] of tips) { const tone = ((Math.sin(++ti * 91.7) * 4373.1 % 1 + 1) % 1 - 0.5) * 0.26, depth = clamp(t.distanceTo(centre) / R, 0, 1);
    for (let i = 0; i < per; i++) { const s = onSphere(), at = t.clone().addScaledVector(s, rad * Math.cbrt(rr(0.2, 1))), w = at.clone().sub(centre).normalize(), nrm = s.clone().multiplyScalar(0.6).addScaledVector(w, 0.75).add(V(rnd() - 0.5, rnd() - 0.2, rnd() - 0.5).multiplyScalar(0.5)).normalize(), l = clamp(0.34 * depth + 0.32 * (s.y * 0.5 + 0.5) + 0.3 * smooth(-R, R, at.y - centre.y) + tone + rr(-0.09, 0.09), 0, 1); c.copy(dark).lerp(mid, smooth(0, 0.6, l)).lerp(hi, smooth(0.6, 1.05, l) * 0.8); if (at.y < (o.floor ?? -9)) at.y = o.floor + rnd() * 0.03; lv.one(at, nrm, rr(0.8, 1.2) * size * W, rr(0.24, 0.36) * size * W, c); } }
}
const finish = (k, lv, mats) => { const g = k.mesh(mats); g.add(lv.mesh(mats.leaf)); return g; };

export function fruitTree(mats, q = 1, W = 1) {
  reseed(733); const k = new Craft(), lv = new Leaves(), bark = '#6d523e', centre = V(0.02, 0.76, 0), tips = [];
  k.tube([[0, -0.05, 0], [0.018, 0.16, 0.008], [-0.004, 0.32, -0.006], [0.02, 0.44, 0]], [0.062, 0.047, 0.042, 0.036], bark, { m: WOOD, seg: 11, steps: 12, knob: 0.07 }); for (let i = 0; i < 5; i++) { const a = i * 1.26 + 0.3; k.tube([[Math.cos(a) * 0.03, 0.08, Math.sin(a) * 0.03], [Math.cos(a) * 0.075, 0.01, Math.sin(a) * 0.075], [Math.cos(a) * 0.13, -0.03, Math.sin(a) * 0.13]], [0.026, 0.021, 0.008], bark, { m: WOOD, seg: 6 }); }
  for (let i = 0; i < 6; i++) { const a = i * 1.047 + rr(-0.2, 0.2), r = rr(0.2, 0.26), y = rr(0.66, 0.8), m = [Math.cos(a) * r * 0.55, 0.56, Math.sin(a) * r * 0.55]; k.tube([[0.015, 0.4, 0], m, [Math.cos(a) * r, y, Math.sin(a) * r]], [0.03, 0.02, 0.009], bark, { m: WOOD, seg: 7, steps: 8, v: 0.08 }); for (let j = 0; j < 3; j++) { const b = a + (j - 1) * 0.7; k.tube([m, [Math.cos(b) * 0.24, 0.7 + j * 0.06, Math.sin(b) * 0.24], [Math.cos(b) * 0.33, 0.74 + j * 0.09, Math.sin(b) * 0.33]], [0.012, 0.007, 0.003], bark, { m: WOOD, seg: 5, steps: 5 }); } }
  for (let i = 0; i < 40; i++) { const u = 1 - (i + 0.5) / 40 * 1.62, a = i * GA, s = Math.sqrt(1 - u * u), w = 1 + 0.12 * Math.sin(a * 3 + u * 4); tips.push([V(0.02 + Math.cos(a) * s * 0.37 * w, 0.76 + u * 0.27 * w, Math.sin(a) * s * 0.37 * w), rr(0.09, 0.13)]); } for (let i = 0; i < 10; i++) tips.push([V(rr(-0.18, 0.2), rr(0.62, 0.92), rr(-0.18, 0.18)), 0.12]);
  foliage(lv, tips, centre, 0.4, Math.max(1, Math.round(120 * q)), ['#35602a', '#6d9638', '#a9bf58'], 0.036, W);
  const pale = C('#fff0f3'), pink = C('#f6bccd'), c = C('#000'), n = Math.round(620 * Math.min(1, q * 1.4)), bw = Math.sqrt(W); for (let i = 0; i < n; i++) { const [t, r] = tips[i % 40], d = t.clone().sub(centre).normalize(), at = t.clone().addScaledVector(d, r * rr(0.5, 0.95)).add(onSphere().multiplyScalar(r * 0.6)); c.copy(pale).lerp(pink, rnd() * 0.8); for (let j = 0; j < 4; j++) lv.one(at, d.clone().add(onSphere().multiplyScalar(0.7)).normalize(), 0.017 * bw, 0.0085 * bw, c, 1); }
  return finish(k, lv, mats);
}

export function fir(mats, q = 1, W = 1) {
  reseed(551); const k = new Craft(), lv = new Leaves(), bark = '#6a4f3b', H = 1.62, dark = C('#1f4530'), mid = C('#3c6d43'), hi = C('#7d9f5c'), c = C('#000');
  k.tube([[0, -0.05, 0], [0.008, 0.5, 0], [0, H, 0]], [0.06, 0.04, 0.006], bark, { m: WOOD, seg: 10, steps: 12, knob: 0.05 }); for (let i = 0; i < 5; i++) { const a = i * 1.26; k.tube([[Math.cos(a) * 0.03, 0.08, Math.sin(a) * 0.03], [Math.cos(a) * 0.07, 0.01, Math.sin(a) * 0.07], [Math.cos(a) * 0.12, -0.03, Math.sin(a) * 0.12]], [0.026, 0.02, 0.008], bark, { m: WOOD, seg: 6 }); }
  const n = 128; for (let i = 0; i < n; i++) {        // lelógó ágak, rajtuk tűlevél-fésű
    const t = i / n, y = 0.2 + t * (H - 0.24), a = i * GA + rr(-0.15, 0.15), L = (0.44 * Math.pow(1 - t, 0.82) + 0.035) * rr(0.86, 1.1), dx = Math.cos(a), dz = Math.sin(a), at = s => V(dx * L * s, y - L * (0.34 * s - 0.2 * s * s * s) + 0.05 * (1 - t) * s, dz * L * s), tone = rr(-0.16, 0.16);
    k.tube([[0, y, 0], at(0.5).toArray(), at(1).toArray()], [0.011 * (1 - t) + 0.004, 0.006, 0.002], bark, { m: WOOD, seg: 5, steps: 5 });
    const m = Math.max(2, Math.round((44 + L * 330) * q)); for (let j = 0; j < m; j++) { const s = Math.pow(rnd(), 0.75) * 0.95 + 0.05, w = L * 0.36 * (1.08 - s) + 0.02, u = rr(-1, 1), p = at(s).add(V(-dz * u * w, -Math.abs(u) * w * 0.35 + rr(-0.012, 0.014), dx * u * w)), nr = V(dx * 0.7 - dz * u * 0.4, 0.85, dz * 0.7 + dx * u * 0.4).normalize(), l = clamp(0.16 + s * 0.62 + tone + rr(-0.12, 0.12) + 0.12 * t, 0, 1); c.copy(dark).lerp(mid, smooth(0, 0.6, l)).lerp(hi, smooth(0.62, 1.1, l) * 0.85); const d = V(dx * 0.9 - dz * u * 0.8, -0.1, dz * 0.9 + dx * u * 0.8).normalize(); needle(lv, p, d, nr, rr(0.04, 0.06) * W, rr(0.0085, 0.0125) * W, c); }
  }
  for (let j = 0; j < 60 * q + 3; j++) { const a = rnd() * 6.28, y = H - 0.12 + rnd() * 0.15; c.copy(mid).lerp(hi, rnd() * 0.7); needle(lv, V(0, y, 0), V(Math.cos(a), 0.9, Math.sin(a)).normalize(), V(Math.cos(a), 0.6, Math.sin(a)).normalize(), 0.045 * Math.sqrt(W), 0.006 * W, c); }
  return finish(k, lv, mats);
}
// adott irányba álló tűcsomó
function needle(lv, p, d, n, L, w, c) { const s = d.clone().cross(n).normalize(), f = 2 + rnd() * 0.99, b = p.clone().addScaledVector(d, L * 0.4), t = p.clone().addScaledVector(d, L); for (const v of [p, b.clone().addScaledVector(s, w), t, p, t, b.addScaledVector(s, -w)]) { lv.p.push(v.x, v.y, v.z); lv.n.push(n.x, n.y, n.z); lv.c.push(c.r, c.g, c.b); lv.f.push(f); } }

export function bush(mats, q = 1, W = 1) {
  reseed(204); const k = new Craft(), lv = new Leaves(), tips = [], centre = V(0, 0.12, 0); for (let i = 0; i < 9; i++) { const a = i * GA, r = 0.05 + (i % 3) * 0.05; k.tube([[0, -0.03, 0], [Math.cos(a) * r * 0.5, 0.09, Math.sin(a) * r * 0.5], [Math.cos(a) * r, 0.2, Math.sin(a) * r]], [0.011, 0.007, 0.003], '#6d523e', { m: WOOD, seg: 5, steps: 5 }); }
  for (let i = 0; i < 20; i++) { const u = 1 - (i + 0.5) / 20 * 1.15, a = i * GA, s = Math.sqrt(1 - u * u), w = 1 + 0.18 * Math.sin(a * 2 + 1); tips.push([V(Math.cos(a) * s * 0.21 * w, 0.11 + u * 0.15 * w, Math.sin(a) * s * 0.17 * w), rr(0.06, 0.085)]); }
  foliage(lv, tips, centre, 0.22, Math.max(1, Math.round(88 * q)), ['#2f5a26', '#5f8d35', '#a0b850'], 0.03, W, { floor: 0.004 }); return finish(k, lv, mats);
}
// szőlőtőke karóval, drótra kötött hajtásokkal; a sor iránya z
export function vine(mats, q = 1, W = 1) {
  reseed(87); const k = new Craft(), lv = new Leaves(), tips = []; k.box(0.034, 0.62, 0.034, '#93704d', 0, 0.26, -0.27, { m: WOOD, bev: 0.005 }); for (const y of [0.28, 0.48]) k.rod([0, y, -0.28], [0, y, 0.28], 0.0032, '#8b9196', { m: METAL, seg: 4 });
  k.tube([[0, -0.04, 0], [0.018, 0.08, 0.006], [-0.008, 0.17, -0.008], [0.01, 0.27, 0]], [0.026, 0.019, 0.02, 0.015], '#5d4330', { m: WOOD, seg: 8, steps: 10, knob: 0.16 }); for (const s of [-1, 1]) k.tube([[0.01, 0.26, 0], [0.004, 0.3, s * 0.09], [0, 0.29, s * 0.25]], [0.012, 0.009, 0.005], '#5d4330', { m: WOOD, seg: 6, steps: 7, knob: 0.1 });
  for (let i = 0; i < 9; i++) { const z = -0.25 + i * 0.0625; k.tube([[0, 0.29, z], [rr(-0.03, 0.03), 0.42, z + rr(-0.03, 0.03)], [rr(-0.05, 0.05), 0.57, z + rr(-0.04, 0.04)]], [0.005, 0.0035, 0.002], '#7d8a45', { m: WOOD, seg: 4, steps: 4 }); for (const y of [0.3, 0.4, 0.51]) tips.push([V(rr(-0.03, 0.03), y + rr(-0.03, 0.03), z), rr(0.055, 0.075)]); }
  foliage(lv, tips, V(0, 0.36, 0), 0.24, Math.max(1, Math.round(17 * q)), ['#3d6a28', '#719a3a', '#b0be58'], 0.05, W * 1.05); return finish(k, lv, mats);
}
