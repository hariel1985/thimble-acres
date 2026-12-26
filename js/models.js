// Az összes makettdarab: épületek, gépek, állatok, növények. Minden kódból épül, külső modell nélkül.
import * as THREE from 'three';
import { Kit, FAR, mesh, mats, matsLive, reseed, rnd } from './kit.js';
import { combine, barn, barnFar } from './makett/craft.js';
import { tractor, truck } from './makett/machines.js';
import { farmerNew } from './makett/figures.js';
import { BEASTS } from './makett/beasts.js';

const PI = Math.PI;
const C = {
  meszelt: '#f6f1e6', kek: '#2b4a9b', cserep: '#a9563b', cserep2: '#8f4a36', fa: '#8a6242', fa2: '#a9835a', sotet: '#4a372a',
  nad: '#c9a765', piros: '#d3382b', acel: '#c9ced2', gumi: '#26272b', sarga: '#f1b92f', fold: '#a98c62', szalma: '#e2bf62', zold: '#4d8a3c',
};
const lin = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };

// --- épületek -------------------------------------------------------------
const flowers = (k, x, y, z, n, w, cols) => { for (let i = 0; i < n; i++) k.ball(0.028, cols[i % cols.length], x + (rnd() - 0.5) * w, y + rnd() * 0.05, z + (rnd() - 0.5) * 0.06, { seg: 6, seg2: 4 }); };

const B = {
  haz(k) {
    k.box(2.62, 0.08, 1.72, '#b9ab92', 0, 0, 0.02);
    k.box(2.3, 0.66, 1.0, C.meszelt, 0, 0.06, -0.18); k.box(2.34, 0.16, 1.04, C.kek, 0, 0.06, -0.18);
    k.gable(2.3, 1.38, 0.5, C.meszelt, 0, 0.68, 0);
    k.roof(2.3, 1.46, 0.62, C.cserep, 0, 0.66, 0.0, { rows: 7 });
    for (const x of [-1.05, -0.35, 0.35, 1.05]) { k.cyl(0.05, 0.06, 0.56, C.meszelt, x, 0.08, 0.68); k.box(0.15, 0.05, 0.15, C.kek, x, 0.07, 0.68); }
    k.box(2.3, 0.06, 0.09, C.fa, 0, 0.63, 0.68);
    for (const x of [-0.72, 0.72]) k.window(0.3, 0.3, x, 0.3, 0.335, 0, C.kek);
    k.box(0.34, 0.5, 0.04, C.kek, 0, 0.08, 0.33); k.box(0.24, 0.16, 0.05, '#2c3f55', 0, 0.38, 0.335, { glow: true, vary: 0 });
    for (const s of [1, -1]) { k.window(0.24, 0.26, s * 1.155, 0.32, -0.2, s * PI / 2, C.kek); k.ball(0.07, C.kek, s * 1.16, 0.95, -0.18, { s: [0.3, 1, 1] }); }
    k.box(0.2, 0.42, 0.2, C.meszelt, 0.62, 1.06, -0.12); k.box(0.26, 0.05, 0.26, C.cserep2, 0.62, 1.46, -0.12);
    for (const x of [-0.72, 0.72]) { k.box(0.34, 0.06, 0.09, C.cserep2, x, 0.24, 0.4); flowers(k, x, 0.32, 0.4, 9, 0.3, ['#e23a4b', '#ff6a78', '#d42338']); }
    for (const x of [-0.98, -0.44, 0.44, 0.98]) for (let i = 0; i < 6; i++) k.add(new THREE.ConeGeometry(0.022, 0.07, 5), '#c81e16', { p: [x + (i % 2 ? 0.02 : -0.02), 0.6 - i * 0.045, 0.73], r: [PI, 0, (i % 2 ? 0.5 : -0.5)] });
    k.box(0.5, 0.035, 0.14, C.fa, -0.35 + 0.75, 0.2, 0.5); k.box(0.04, 0.12, 0.12, C.fa, 0.2, 0.08, 0.5); k.box(0.04, 0.12, 0.12, C.fa, 0.6, 0.08, 0.5);
  },
  gepszin(k) {
    k.box(4.8, 0.05, 1.8, '#a39782', 0, 0, 0);
    for (const x of [-2.3, -1.15, 0, 1.15, 2.3]) { k.box(0.1, 1.0, 0.1, C.fa, x, 0.04, 0.78); k.box(0.1, 0.78, 0.1, C.fa, x, 0.04, -0.8); }
    for (let i = 0; i < 24; i++) k.box(0.19, 0.74, 0.035, i % 5 ? C.fa2 : '#94704a', -2.28 + i * 0.198, 0.05, -0.84, { vary: 0.1 });
    for (const s of [-1, 1]) for (let i = 0; i < 8; i++) k.box(0.035, 0.74 + i * 0.028, 0.19, C.fa2, s * 2.36, 0.05, -0.72 + i * 0.2, { vary: 0.1 });
    for (let q = 0; q < 9; q++) for (let i = 0; i < 27; i++) k.box(0.185, 0.02, 0.29, ['#8a6a4c', '#775a41', '#96765a', '#6e5a49'][(i * 5 + q * 3) % 4], -2.5 + (i + (q % 2) * 0.5) * 0.187, 1.088 - q * 0.0288, 0.93 - q * 0.23, { r: [-0.075, 0, (rnd() - 0.5) * 0.02], vary: 0.12, bev: 0.004 }); k.box(5.05, 0.05, 0.035, C.fa, 0, 1.055, 1.03); k.box(4.7, 0.06, 0.08, C.fa, 0, 1.0, 0.78); k.box(4.7, 0.06, 0.08, C.fa, 0, 0.8, -0.8); for (let q = 0; q < 7; q++) k.box(0.05, 0.05, 2.0, C.fa, -2.36 + q * 0.787, 0.945, 0, { r: [-0.125, 0, 0] });
    k.box(0.7, 0.34, 0.3, C.fa, -1.7, 0.05, -0.6); k.box(0.3, 0.3, 0.3, C.kek, -0.8, 0.05, -0.62); k.cyl(0.13, 0.13, 0.32, C.piros, 0.5, 0.05, -0.62); k.cyl(0.13, 0.13, 0.32, C.kek, 0.8, 0.05, -0.62);
    k.rod([1.4, 0.05, -0.72], [1.5, 0.72, -0.78], 0.015, C.fa); k.rod([1.62, 0.05, -0.72], [1.64, 0.7, -0.78], 0.015, C.fa);
  },
  gemes(k) {
    for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2; k.box(0.15, 0.2, 0.09, '#b5aa98', Math.sin(a) * 0.17 + 0.18, 0, Math.cos(a) * 0.17, { r: [0, a, 0], vary: 0.12 }); }
    k.cyl(0.13, 0.13, 0.02, '#24465c', 0.18, 0.1, 0);
    k.rod([-0.3, 0, 0], [-0.3, 0.92, 0], 0.04, C.fa, { r2: 0.03 }); k.rod([-0.3, 0.86, 0], [-0.35, 1.02, 0.06], 0.02, C.fa); k.rod([-0.3, 0.86, 0], [-0.35, 1.02, -0.06], 0.02, C.fa);
    k.rod([-0.86, 0.5, 0], [0.18, 1.42, 0], 0.03, C.fa2, { r2: 0.016 }); k.box(0.12, 0.14, 0.12, '#8d8578', -0.82, 0.42, 0);
    k.rod([0.18, 1.42, 0], [0.18, 0.42, 0], 0.009, C.sotet); k.cyl(0.055, 0.045, 0.1, C.fa, 0.18, 0.32, 0);
    k.box(0.5, 0.1, 0.16, C.fa, 0.1, 0, 0.34); k.box(0.44, 0.02, 0.1, '#4c8fb0', 0.1, 0.085, 0.34);
  },
  malom(k) {
    k.cyl(0.62, 0.72, 0.14, '#a99d8a', 0, -0.06, 0, { seg: 20 });
    k.cyl(0.4, 0.6, 1.35, C.meszelt, 0, 0.06, 0, { seg: 20 }); k.cyl(0.575, 0.6, 0.12, C.kek, 0, 0.07, 0, { seg: 20 });
    k.add(new THREE.ConeGeometry(0.52, 0.5, 18), C.fa, { p: [0, 1.65, 0], vary: 0 }); k.cyl(0.52, 0.5, 0.05, C.sotet, 0, 1.38, 0, { seg: 18 });
    k.box(0.24, 0.42, 0.06, C.kek, 0, 0.06, 0.575, { r: [-0.13, 0, 0] });
    k.window(0.16, 0.2, 0, 0.75, 0.5, 0, C.kek); k.window(0.16, 0.2, 0.5, 0.62, 0, PI / 2, C.kek);
    k.rod([0, 1.5, 0.2], [0, 1.53, 0.68], 0.04, C.sotet);
  },
  silo(k) {
    k.box(1.8, 0.07, 1.8, '#b9b4aa', 0, 0, 0);
    for (const [x, z, h, r] of [[-0.42, -0.32, 1.65, 0.42], [0.45, 0.3, 1.25, 0.38]]) {
      for (let i = 0; i < 9; i++) k.cyl(r, r, h / 9 - 0.012, i % 2 ? '#d5d9db' : '#c3c9cd', x, 0.07 + i * h / 9, z, { seg: 20, vary: 0.02 });
      k.cyl(r - 0.012, r - 0.012, h, '#9ba3a8', x, 0.07, z, { seg: 20 });
      k.add(new THREE.ConeGeometry(r + 0.05, 0.28, 20), C.piros, { p: [x, h + 0.21, z] }); k.cyl(0.06, 0.06, 0.08, C.acel, x, h + 0.32, z);
      for (let i = 0; i < h * 8; i++) k.box(0.13, 0.012, 0.012, '#6d7478', x, 0.15 + i * 0.12, z + r + 0.03);
      for (const s of [-1, 1]) k.rod([x + s * 0.065, 0.07, z + r + 0.03], [x + s * 0.065, h + 0.1, z + r + 0.03], 0.008, '#6d7478');
    }
    k.rod([-0.42, 1.95, -0.32], [0.45, 1.6, 0.3], 0.035, C.sarga); k.rod([0.45, 1.6, 0.3], [0.45, 1.45, 0.3], 0.035, C.sarga);
    k.box(0.36, 0.3, 0.3, C.kek, -0.45, 0.07, 0.55); k.rod([-0.45, 0.2, 0.5], [-0.42, 1.95, -0.32], 0.028, C.sarga);
  },
  tyuk(k) {
    k.fence(-1.42, -1.42, 1.42, -1.42); k.fence(-1.42, -1.42, -1.42, 1.42); k.fence(1.42, -1.42, 1.42, 1.42); k.fence(-1.42, 1.42, 0.3, 1.42); k.fence(0.85, 1.42, 1.42, 1.42);
    for (const [x, z] of [[-1.05, -1.15], [-0.15, -1.15], [-1.05, -0.55], [-0.15, -0.55]]) k.box(0.07, 0.26, 0.07, C.fa, x, 0, z);
    k.box(1.05, 0.5, 0.75, '#e8dcc2', -0.6, 0.25, -0.85); for (let i = 0; i < 9; i++) k.box(0.018, 0.5, 0.77, '#cbbd9e', -1.08 + i * 0.12, 0.25, -0.85);
    k.gable(1.0, 0.72, 0.26, '#e8dcc2', -0.6, 0.74, -0.85); k.roof(1.0, 0.75, 0.32, '#a2493a', -0.6, 0.72, -0.85, { rows: 4, over: 0.08 });
    k.box(0.2, 0.24, 0.03, C.sotet, -0.6, 0.27, -0.465); k.window(0.16, 0.14, -0.28, 0.45, -0.465, 0, C.fa);
    for (let i = 0; i < 7; i++) k.box(0.2, 0.02, 0.07, C.fa, -0.6, 0.235 - i * 0.036, -0.42 + i * 0.07, { r: [0.48, 0, 0] });
    k.box(0.6, 0.07, 0.13, C.fa, 0.75, 0.02, -0.9); k.box(0.54, 0.03, 0.08, C.sarga, 0.75, 0.07, -0.9);
    k.cyl(0.14, 0.14, 0.05, C.acel, 0.95, 0.03, 0.55); k.cyl(0.12, 0.12, 0.02, '#5fa3c4', 0.95, 0.07, 0.55);
  },
  juh(k) {
    k.fence(-1.92, -1.42, 1.92, -1.42); k.fence(-1.92, -1.42, -1.92, 1.42); k.fence(1.92, -1.42, 1.92, 1.42); k.fence(-1.92, 1.42, 0.6, 1.42); k.fence(1.2, 1.42, 1.92, 1.42);
    k.box(2.1, 0.4, 0.95, C.meszelt, -0.75, 0, -0.85); k.box(0.5, 0.36, 0.04, C.sotet, -0.75, 0.02, -0.37); k.box(2.14, 0.1, 0.99, '#c3b79f', -0.75, 0, -0.85);
    k.gable(2.1, 0.95, 0.5, '#d8c9a4', -0.75, 0.4, -0.85);
    k.thatch(2.46, 0.95, 0.52, -0.75, 0.42, -0.85);
    k.box(0.9, 0.08, 0.2, C.fa, 1.0, 0.1, -0.95); for (const x of [0.62, 1.38]) k.box(0.05, 0.12, 0.2, C.fa, x, 0, -0.95); k.blob(0.12, C.szalma, 0.85, 0.2, -0.95, { det: 1, s: [1.6, 0.7, 0.8] }); k.blob(0.12, C.szalma, 1.15, 0.2, -0.95, { det: 1, s: [1.6, 0.7, 0.8] });
  },
  tehen(k) {
    k.fence(-1.92, -1.92, 1.92, -1.92); k.fence(-1.92, -1.92, -1.92, 1.92); k.fence(1.92, -1.92, 1.92, 1.92); k.fence(-1.92, 1.92, 0.8, 1.92); k.fence(1.5, 1.92, 1.92, 1.92);
    k.box(1.3, 0.13, 0.28, '#9b9384', -0.9, 0, 1.62); k.box(1.2, 0.03, 0.18, '#5fa3c4', -0.9, 0.105, 1.62);
    k.cyl(0.19, 0.19, 0.3, C.szalma, 1.6, 0.05, 0.35, { r: [0, 0, PI / 2], seg: 14 });
    for (const x of [1.0, 1.16]) k.cyl(0.055, 0.06, 0.15, C.acel, x, 0.02, -0.3, { seg: 14 });
  },
  mehes(k) {
    ['#e8b730', '#3f6bb8', '#f3efe4', '#d8573f'].forEach((c, i) => {
      const x = -0.66 + i * 0.44; k.box(0.26, 0.1, 0.26, C.fa, x, 0.02, 0); k.box(0.31, 0.17, 0.31, c, x, 0.12, 0); k.box(0.31, 0.15, 0.31, c, x, 0.3, 0); k.box(0.36, 0.05, 0.36, '#c9ced2', x, 0.45, 0); k.box(0.16, 0.025, 0.02, C.sotet, x, 0.14, 0.158);
    });
    for (let i = 0; i < 10; i++) { const x = -0.8 + i * 0.18, z = i % 2 ? 0.33 : -0.33; k.rod([x, 0, z], [x, 0.12, z], 0.008, C.zold); k.ball(0.03, ['#8a63c9', '#f2d53c', '#f5f0ff'][i % 3], x, 0.13, z, { seg: 6, seg2: 4 }); }
  },
  szelkut(k) {
    const h = 1.75; for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) k.rod([x * 0.3, 0, z * 0.3], [x * 0.06, h, z * 0.06], 0.02, '#8b9196');
    for (let i = 0; i < 4; i++) { const t = i / 4 + 0.08, r = 0.3 - 0.24 * t, y = h * t, c = [[-r, -r], [r, -r], [r, r], [-r, r]]; for (let q = 0; q < 4; q++) { const a = c[q], b = c[(q + 1) % 4]; k.rod([a[0], y, a[1]], [b[0], y, b[1]], 0.01, '#a4abb0', { seg: 4 }); k.rod([a[0], y, a[1]], [b[0] * 0.82, y + h * 0.2, b[1] * 0.82], 0.007, '#a4abb0', { seg: 4 }); } }
    k.cyl(0.2, 0.22, 0.16, '#a99d8a', 0, 0, 0); k.cyl(0.17, 0.17, 0.02, '#4c8fb0', 0, 0.15, 0);
    k.rod([0, h, -0.42], [0, h, 0.16], 0.022, '#6d7478'); k.box(0.02, 0.22, 0.26, C.piros, 0, h - 0.11, -0.5);
  },
  golya(k) {
    k.rod([0, 0, 0], [0, 1.6, 0], 0.04, C.fa); k.box(0.36, 0.04, 0.36, C.fa2, 0, 1.58, 0);
    for (let i = 0; i < 46; i++) { const a = rnd() * PI * 2, r = 0.2 + rnd() * 0.07, y = 1.63 + rnd() * 0.16; k.rod([Math.sin(a) * r, y, Math.cos(a) * r], [Math.sin(a + 1.1) * r, y + rnd() * 0.05, Math.cos(a + 1.1) * r], 0.009, i % 2 ? '#8b6b47' : '#6e5236', { seg: 4 }); }
    k.cyl(0.2, 0.17, 0.1, '#a88a58', 0, 1.62, 0);
  },
  orlo(k) {
    k.box(2.76, 0.05, 1.76, '#b9ab93', 0, 0, 0); k.box(1.55, 0.62, 1.12, C.meszelt, -0.5, 0.05, -0.2); k.box(1.59, 0.14, 1.16, '#a99d8a', -0.5, 0.05, -0.2);
    k.gable(1.55, 1.12, 0.46, C.fa2, -0.5, 0.67, -0.2); k.roof(1.55, 1.14, 0.52, C.cserep, -0.5, 0.65, -0.2, { rows: 6 }); k.box(0.34, 0.46, 0.04, C.kek, -0.75, 0.06, 0.37); k.window(0.22, 0.22, -0.15, 0.34, 0.375, 0, C.kek);
    for (const [y, r] of [[0.05, 0.4], [0.2, 0.36], [0.3, 0.3]]) k.cyl(r, r, 0.11, y > 0.25 ? '#cfc6b6' : '#a99d8a', 0.85, y, -0.2, { seg: 20 }); k.cyl(0.2, 0.07, 0.26, C.fa, 0.85, 0.5, -0.2, { seg: 4, r: [0, PI / 4, 0] }); for (const s of [-1, 1]) k.rod([0.85 + s * 0.3, 0.2, -0.2], [0.85 + s * 0.2, 0.72, -0.2], 0.025, C.fa);
    for (const [x, z, c] of [[0.5, 0.55, '#efe6d2'], [0.78, 0.6, '#e6dabf'], [1.06, 0.52, '#efe6d2'], [0.66, 0.42, '#e0c9a0']]) { k.blob(0.14, c, x, 0.17, z, { det: 1, rough: 0.08, s: [0.9, 1.15, 0.8] }); k.cyl(0.04, 0.06, 0.06, c, x, 0.29, z, { seg: 8 }); }
  },
  kemence(k) {
    k.box(2.76, 0.05, 1.76, '#c4a884', 0, 0, 0); k.box(1.45, 0.6, 1.12, '#f3dfb8', -0.55, 0.05, -0.2); k.box(1.49, 0.13, 1.16, '#9a523e', -0.55, 0.05, -0.2);
    k.gable(1.45, 1.12, 0.46, '#f3dfb8', -0.55, 0.65, -0.2); k.roof(1.45, 1.14, 0.52, C.cserep2, -0.55, 0.63, -0.2, { rows: 6 }); k.box(0.34, 0.46, 0.04, '#6e4a2c', -0.9, 0.06, 0.37); k.window(0.4, 0.24, -0.32, 0.32, 0.375, 0, '#6e4a2c'); k.box(0.56, 0.03, 0.26, C.piros, -0.32, 0.62, 0.48, { r: [0.4, 0, 0] });
    k.cyl(0.5, 0.52, 0.24, '#d9c8a8', 0.8, 0.05, -0.1, { seg: 20 }); k.ball(0.46, C.meszelt, 0.8, 0.28, -0.1, { seg: 18, seg2: 12, s: [1, 0.85, 1] }); k.box(0.24, 0.2, 0.12, '#2a1c14', 0.8, 0.28, 0.3); k.box(0.16, 0.1, 0.14, '#ff9a3c', 0.8, 0.28, 0.3, { glow: true, vary: 0 }); k.box(0.36, 0.06, 0.16, '#a99d8a', 0.8, 0.22, 0.34); k.box(0.19, 0.55, 0.19, C.meszelt, 0.8, 0.55, -0.32); k.box(0.24, 0.05, 0.24, C.cserep2, 0.8, 1.08, -0.32);
    for (let i = 0; i < 9; i++) k.cyl(0.045, 0.045, 0.34, C.fa, 1.24, 0.06 + (i / 3 | 0) * 0.085, 0.3 + (i % 3) * 0.095, { r: [0, 0, PI / 2], seg: 7, vary: 0.15 });
    k.box(0.62, 0.03, 0.24, C.fa2, 0.15, 0.25, 0.62); for (const s of [-0.26, 0.26]) k.box(0.04, 0.2, 0.2, C.fa, 0.15 + s, 0.05, 0.62); for (const x of [-0.05, 0.15, 0.35]) k.ball(0.085, '#c98a45', x, 0.32, 0.62, { s: [1, 0.62, 1.15], vary: 0.12 });
  },
  sajt(k) {
    k.box(2.76, 0.05, 1.76, '#b7b1a4', 0, 0, 0); k.box(1.7, 0.26, 1.16, '#a79d90', -0.45, 0.05, -0.2); for (let i = 0; i < 22; i++) k.box(0.2, 0.1, 0.03, ['#b5aa98', '#938a7c', '#c3b8a4'][i % 3], -1.2 + (i % 8) * 0.215, 0.07 + (i / 8 | 0) * 0.08, 0.385, { vary: 0.1 }); k.box(1.66, 0.4, 1.12, C.meszelt, -0.45, 0.3, -0.2);
    k.gable(1.66, 1.12, 0.48, C.fa, -0.45, 0.7, -0.2); k.roof(1.66, 1.14, 0.54, '#5d7488', -0.45, 0.68, -0.2, { rows: 6 }); k.box(0.36, 0.5, 0.04, '#3f7a72', -0.95, 0.06, 0.4); for (const x of [-0.4, 0.05]) k.window(0.24, 0.22, x, 0.4, 0.37, 0, '#3f7a72');
    for (const s of [-1, 1]) for (const z of [-0.5, 0.2]) k.box(0.05, 0.86, 0.05, C.fa, 0.92 + s * 0.3, 0.05, z); for (const y of [0.2, 0.46, 0.72]) { k.box(0.7, 0.03, 0.8, C.fa2, 0.92, y, -0.15); for (const x of [0.76, 1.08]) for (const z of [-0.4, -0.12, 0.14]) k.cyl(0.115, 0.115, 0.11, (x + z) % 0.2 > 0.05 ? '#f2c84b' : '#e8b33a', x, y + 0.03, z, { seg: 14, vary: 0.08 }); } k.box(0.86, 0.04, 0.96, '#5d7488', 0.92, 0.95, -0.15, { r: [0.08, 0, 0] });
    for (const x of [0.62, 0.86]) { k.cyl(0.08, 0.09, 0.2, C.acel, x, 0.05, 0.6, { seg: 12 }); k.cyl(0.05, 0.08, 0.05, C.acel, x, 0.25, 0.6, { seg: 12 }); }
  },
  bala(k) { for (const [x, y, z] of [[-0.22, 0, 0], [0.22, 0, 0], [0, 0.36, 0]]) { k.cyl(0.21, 0.21, 0.62, C.szalma, x, y - 0.1, z, { r: [PI / 2, 0, 0], seg: 16, vary: 0.08 }); for (const s of [-0.18, 0, 0.18]) k.cyl(0.214, 0.214, 0.02, '#c69b3f', x, y + 0.2, z + s, { r: [PI / 2, 0, 0], seg: 16 }); } },
  viragos(k) {
    k.box(0.86, 0.09, 0.86, '#b5aa98', 0, 0, 0); k.box(0.76, 0.05, 0.76, '#5b4030', 0, 0.06, 0);
    for (let i = 0; i < 26; i++) { const x = (rnd() - 0.5) * 0.66, z = (rnd() - 0.5) * 0.66, h = z < -0.05 ? 0.35 + rnd() * 0.25 : 0.14 + rnd() * 0.1; k.rod([x, 0.1, z], [x, 0.1 + h, z], 0.009, C.zold, { seg: 4 }); const cs = ['#e8385a', '#ffd23e', '#f7f2ff', '#c33fa0', '#ff7a3c']; for (let q = 0; q < (z < -0.05 ? 4 : 1); q++) k.ball(0.04 - q * 0.004, cs[i % 5], x, 0.1 + h - q * 0.075, z + (q % 2) * 0.02, { seg: 7, seg2: 5 }); }
  },
};

const sails = () => { const k = new Kit(); for (let i = 0; i < 4; i++) { const a = i * PI / 2, c = Math.cos(a), s = Math.sin(a); k.rod([0, 0, 0], [c * 1.15, s * 1.15, 0], 0.025, C.fa); for (let q = 0; q < 8; q++) { const r = 0.28 + q * 0.115; k.rod([c * r - s * 0.02, s * r + c * 0.02, 0], [c * r - s * 0.3, s * r + c * 0.3, 0.03], 0.01, C.fa2, { seg: 4 }); } k.box(0.86, 0.25, 0.012, '#efe6d2', 0, -0.125, 0); const g = k.parts.pop(); g.translate(0.69, 0.165, 0.012); g.rotateZ(a); k.parts.push(g); } k.ball(0.06, C.sotet); return mesh(k.build()); };
const rotor = () => { const k = new Kit(); for (let i = 0; i < 14; i++) { const a = i / 14 * PI * 2; k.box(0.075, 0.26, 0.01, i % 2 ? '#eef1f2' : '#cfd6da', 0, 0.09, 0, { r: [0, 0.4, 0] }); const g = k.parts.pop(); g.rotateZ(a); k.parts.push(g); } k.ball(0.045, C.piros); k.add(new THREE.TorusGeometry(0.34, 0.008, 4, 28), '#8b9196'); return mesh(k.build()); };

const cache = {};
const pair = (key, near, far) => cache[key] ||= [near(), far()];
const kitPair = (key, fn, sd) => pair(key, () => { reseed(sd); const k = new Kit(); fn(k); return k.build(); }, () => { FAR.on = true; reseed(sd); const k = new Kit(); fn(k); FAR.on = false; return k.build(); });
// közeli és távoli változat egy csoportban; a kattintás mindig az egyszerűbbet vizsgálja
export function twoFold(g, near, far) { near.traverse(o => { o.raycast = () => {}; }); far.visible = false; g.add(near, far); g.userData.lod = [near, far]; return g; }
export const pickLod = (g, d, at) => { const l = g.userData.lod; if (l) { l[0].visible = d < at; l[1].visible = d >= at; } };
const group = l => { const g = new THREE.Group(); for (const m of l) { const c = new THREE.Mesh(m.geometry, m.material); c.castShadow = m.castShadow; c.receiveShadow = m.receiveShadow; c.renderOrder = m.renderOrder; g.add(c); } return g; };
export function building(type) {
  const [a, b] = kitPair(type, B[type], type.length * 7919 + 13), near = mesh(a), far = mesh(b), g = new THREE.Group();
  if (type === 'tehen') { const [n, f] = pair('istallo', () => barn(mats), () => barnFar(mats)); for (const [t, q] of [[near, n], [far, f]]) { const c = group(q.children); c.position.set(0, 0, -1.15); t.add(c); } }
  twoFold(g, near, far);
  if (type === 'malom') { const s = sails(); s.position.set(0, 1.53, 0.7); g.add(s); g.userData.anim = (t, dt, wind) => { s.rotation.z -= dt * (0.25 + wind * 0.9); }; }
  if (type === 'szelkut') { const s = rotor(); s.position.set(0, 1.75, 0.18); g.add(s); g.userData.anim = (t, dt, wind) => { s.rotation.z -= dt * (0.8 + wind * 3); }; }
  if (type === 'golya') { const s = stork(); s.position.set(0, 1.74, 0); s.scale.setScalar(1.1); g.add(s); g.userData.anim = (t, dt, w, season) => { s.visible = season !== 3; s.rotation.y = Math.sin(t * 0.13) * 1.5; s.userData.head.rotation.x = Math.max(0, Math.sin(t * 0.7)) * -0.9; }; }
  return g;
}

export function stork(flying) {
  const g = new THREE.Group(), k = new Kit(), h = new Kit();
  k.ball(0.1, '#fbfaf5', 0, 0.2, 0, { s: [0.8, 0.8, 1.45] });
  if (flying) { k.box(0.42, 0.012, 0.13, '#fbfaf5', 0.24, 0.21, 0.02); k.box(0.42, 0.012, 0.13, '#fbfaf5', -0.24, 0.21, 0.02); k.box(0.2, 0.012, 0.16, '#23242a', 0.52, 0.21, -0.01); k.box(0.2, 0.012, 0.16, '#23242a', -0.52, 0.21, -0.01); k.rod([0.02, 0.18, -0.1], [0.02, 0.17, -0.36], 0.008, '#d8402c'); k.rod([-0.02, 0.18, -0.1], [-0.02, 0.17, -0.36], 0.008, '#d8402c'); }
  else { k.ball(0.075, '#23242a', 0, 0.2, -0.11, { s: [0.9, 0.6, 1.3] }); k.rod([0.03, 0, 0], [0.03, 0.16, 0], 0.008, '#d8402c'); k.rod([-0.03, 0, 0], [-0.03, 0.16, 0], 0.008, '#d8402c'); }
  h.rod([0, 0, 0], flying ? [0, 0.02, 0.18] : [0, 0.18, 0.05], 0.022, '#fbfaf5'); const [hy, hz] = flying ? [0.02, 0.19] : [0.19, 0.06];
  h.ball(0.035, '#fbfaf5', 0, hy, hz); h.rod([0, hy, hz + 0.02], [0, hy - 0.02, hz + 0.2], 0.011, '#d8402c', { r2: 0.003 });
  const head = mesh(h.build()); head.position.set(0, 0.24, 0.11);
  g.add(mesh(k.build()), head); g.userData.head = head;
  return g;
}

// --- gépek ----------------------------------------------------------------
export function vehicle(type, lvl = 1) {
  const g = new THREE.Group(), lamp = (at, y, z) => { if (lvl < 2) return; const k = new Kit(); k.cyl(0.018, 0.021, 0.034, '#ff9a2e', 0, y, z, { seg: 10, glow: true }); if (lvl > 2) for (const s of [-1, 1]) k.box(0.05, 0.026, 0.03, '#fff2c4', s * 0.11, y, z + 0.1, { glow: true, vary: 0 }); at.add(mesh(k.build())); };
  if (type === 'kombajn') { const c = combine(mats, ['#ece3cd', '#7fb05e', '#e6b23a'][lvl - 1]), body = new THREE.Group(), wh = c.userData.wheels; for (const m of [...c.children]) if (!wh.some(w => w[0] === m)) body.add(m); lamp(body, 0.845, 0.3); g.add(body, ...wh.map(w => w[0])); g.userData = { wheels: wh, body, reel: c.userData.reel }; }
  else if (type === 'traktor') { const t = tractor(mats, ['#b8372a', '#2f8a4a', '#d9871e'][lvl - 1]); lamp(t.body, 0.735, -0.12); g.add(t.g); g.userData = { wheels: t.wheels, body: t.body, imp: t.imp }; }
  else { const t = truck(mats); g.add(t.g); g.userData = { wheels: t.wheels, body: t.body, load: t.load }; }
  return g;
}

// --- állatok, emberek -------------------------------------------------------
// durvaság szintenként: közeli, középső, távoli
const COARSE = { tehen: [1.35, 2.4, 3.8], puli: [1.1, 2, 3], juh: [1.4, 2.4, 3.8], tyuk: [1.6, 2.6, 4], roka: [1.4, 2.4, 3.6] };
export const animalGeo = (k, l) => (cache['a_' + k] ||= [])[l] ||= BEASTS[k](matsLive, COARSE[k][l]);
export const farmer = () => farmerNew(matsLive, 1.15);
// a szomszédok: ugyanaz a csontváz, más ruha, haj és fejfedő
const FOLK = {
  juli: { skin: '#e3a883', hair: '#6b4a34', shirt: '#f3ecdd', skirt: '#34558f', apron: '#f1ead9', pants: '#4a4660', hat: 'scarf', band: '#b8322a', scarf: '#f1ead9', boots: '#3a2c28', bib: false, stache: false, can: false },
  pista: { skin: '#cf8f6c', hair: '#a9a194', shirt: '#5b6b4e', coat: '#4f5d45', pants: '#4a5040', hat: 'felt', band: '#8a6a3a', scarf: '#c9b48a', boots: '#3b2c22', bib: false, can: false },
  erzsi: { skin: '#e3a883', hair: '#6e4326', shirt: '#eef0ee', coat: '#f1f2ef', pants: '#4b6fa5', hat: 'bun', scarf: '#4fa396', boots: '#8a7a68', bib: false, stache: false, can: false },
  bence: { skin: '#e3a883', hair: '#b5803c', shirt: '#e8b63a', pants: '#3d609c', hat: 'cap', band: '#b8322a', scarf: '#e8b63a', boots: '#8c2f26', stache: false, can: false },
};
export function person(id) { return cache['f_' + id] ||= (() => { const p = farmerNew(matsLive, 1.2, FOLK[id]); if (id === 'bence') p.g.scale.setScalar(0.78); return p; })(); }
export const grapeGeo = () => { const k = new Kit(); for (const [x, z, y] of [[0.085, -0.15, 0.27], [-0.085, -0.02, 0.29], [0.085, 0.13, 0.26], [-0.08, 0.2, 0.28]]) for (let i = 0; i < 17; i++) { const t = i / 17, a = i * 2.4, r = 0.026 * (1 - t * 0.75); k.ball(0.0125, i % 3 ? '#5d2f7c' : '#7d4a9c', x + Math.cos(a) * r, y - t * 0.085, z + Math.sin(a) * r, { seg: 5, seg2: 4, vary: 0.16 }); } return k.geo(); };
