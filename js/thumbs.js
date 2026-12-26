// Bolti képek: a valódi 3D modellekről készülnek induláskor, így az ikon mindig azt mutatja, amit a pályán látsz.
import * as THREE from 'three';
import { Kit, mesh, matProp, mats, reseed, rnd } from './kit.js';
import { building, vehicle, grapeGeo, person } from './models.js';
import { treeParts } from './makett/pool.js';
import { sample } from './makett/fields.js';

const tree = (k, l = 1) => { const g = new THREE.Group(); for (const [q, m] of treeParts(k)[l]) g.add(new THREE.Mesh(q, m)); return g; };
import { CROPS, BUILDINGS, MACHINES, PIECES, FOLK } from './data.js';

const goods = {
  tojas: k => { for (const [x, z, c] of [[-0.12, 0, '#f6e4cc'], [0.12, 0.04, '#e9c9a2'], [0, 0.16, '#fbf4e8']]) k.ball(0.11, c, x, 0.13, z, { s: [0.85, 1.12, 0.85] }); k.cyl(0.32, 0.26, 0.09, '#a9835a', 0, 0, 0.05, { seg: 18 }); },
  tej: k => { k.cyl(0.17, 0.19, 0.36, '#d3d9dc', 0, 0, 0, { seg: 18 }); k.cyl(0.1, 0.17, 0.09, '#c5ccd0', 0, 0.36, 0, { seg: 18 }); k.cyl(0.12, 0.12, 0.07, '#2b4a9b', 0, 0.45, 0, { seg: 18 }); k.cyl(0.192, 0.192, 0.06, '#2b4a9b', 0, 0.12, 0, { seg: 18 }); k.cyl(0.09, 0.075, 0.17, '#ffffff', 0.27, 0, 0.12, { seg: 14 }); },
  gyapju: k => { k.blob(0.2, '#efe8d8', -0.08, 0.17, 0, { rough: 0.14 }); k.blob(0.16, '#e2d8c2', 0.18, 0.14, 0.08, { rough: 0.14 }); k.blob(0.13, '#8a7758', 0.04, 0.12, 0.22, { rough: 0.14 }); },
  mez: k => { k.cyl(0.17, 0.17, 0.27, '#f0a81c', 0, 0, 0, { seg: 18 }); k.cyl(0.178, 0.178, 0.07, '#d0331f', 0, 0.28, 0, { seg: 18 }); k.box(0.2, 0.12, 0.02, '#fff7e4', 0, 0.08, 0.165); k.rod([0.25, 0.02, 0.1], [0.36, 0.34, -0.02], 0.014, '#a9835a'); k.ball(0.05, '#c98d2c', 0.25, 0.05, 0.1); },
  liszt: k => { k.blob(0.22, '#f1e8d2', 0, 0.22, 0, { rough: 0.08, s: [0.9, 1.15, 0.7] }); k.cyl(0.06, 0.11, 0.09, '#e6dabf', 0, 0.42, 0, { seg: 12 }); k.box(0.16, 0.12, 0.02, '#2b4a9b', 0, 0.16, 0.155); k.add(new THREE.ConeGeometry(0.15, 0.08, 14), '#fffaf0', { p: [0.27, 0.04, 0.1] }); },
  kenyer: k => { k.ball(0.22, '#c98a45', 0, 0.12, 0, { s: [1.25, 0.62, 0.9], seg: 18, seg2: 12 }); for (const x of [-0.12, 0, 0.12]) k.box(0.03, 0.02, 0.2, '#f0d3a0', x, 0.235, 0, { r: [0, 0.5, 0] }); k.cyl(0.36, 0.36, 0.03, '#a9835a', 0, -0.03, 0, { seg: 20 }); },
  orolt: k => { k.cyl(0.15, 0.15, 0.26, '#c8321c', 0, 0, 0, { seg: 18 }); k.cyl(0.155, 0.155, 0.06, '#e9e2d2', 0, 0.26, 0, { seg: 18 }); k.add(new THREE.ConeGeometry(0.16, 0.1, 16), '#d23a20', { p: [0.26, 0.05, 0.08] }); k.add(new THREE.ConeGeometry(0.035, 0.2, 8), '#dd1f14', { p: [-0.22, 0.03, 0.14], r: [Math.PI / 2, 0, 0.7] }); },
  sajt: k => { const g = new THREE.CylinderGeometry(0.27, 0.27, 0.16, 24, 1, false, 0.5, 5.3); k.add(g, '#f2c84b', { p: [0, 0.08, 0] }); k.box(0.26, 0.15, 0.012, '#fbe08a', 0.06, 0.005, 0.115, { r: [0, -1.07, 0] }); k.box(0.26, 0.15, 0.012, '#fbe08a', 0.125, 0.005, 0.03, { r: [0, 0.02, 0] }); k.cyl(0.34, 0.34, 0.03, '#a9835a', 0, -0.03, 0, { seg: 20 }); },
  szolo: k => { for (let i = 0; i < 26; i++) { const y = i / 26, r = 0.13 * (1 - y * 0.75), a = i * 2.4; k.ball(0.045, i % 4 ? '#5d2f7c' : '#8a55ab', Math.cos(a) * r, 0.36 - y * 0.32, Math.sin(a) * r, { seg: 9, seg2: 7 }); } k.rod([0, 0.38, 0], [0.03, 0.5, 0], 0.014, '#6e4a2c'); k.blob(0.1, '#5a9a3a', 0.1, 0.43, 0.02, { det: 1, s: [1.2, 0.25, 0.9] }); },
  bor: k => { k.cyl(0.075, 0.075, 0.28, '#4a1628', 0, 0, 0, { seg: 18 }); k.cyl(0.028, 0.075, 0.08, '#4a1628', 0, 0.28, 0, { seg: 18 }); k.cyl(0.028, 0.028, 0.12, '#4a1628', 0, 0.36, 0, { seg: 12 }); k.cyl(0.033, 0.033, 0.05, '#c9a03a', 0, 0.45, 0, { seg: 12 }); k.cyl(0.078, 0.078, 0.12, '#f6eeda', 0, 0.08, 0, { seg: 18 }); k.cyl(0.05, 0.03, 0.09, '#8c2346', 0.2, 0.13, 0.08, { seg: 14 }); k.rod([0.2, 0, 0.08], [0.2, 0.13, 0.08], 0.008, '#e9edf0'); k.cyl(0.05, 0.05, 0.01, '#e9edf0', 0.2, 0, 0.08, { seg: 14 }); },
  ronk: k => { for (const [x, y] of [[-0.13, 0.1], [0.13, 0.1], [0, 0.31]]) { k.cyl(0.115, 0.115, 0.6, '#8a6242', x, y - 0.3, 0, { r: [Math.PI / 2, 0, 0], seg: 14, vary: 0.1 }); k.cyl(0.1, 0.1, 0.012, '#dfbf92', x, y - 0.006, 0.302, { r: [Math.PI / 2, 0, 0], seg: 14 }); k.cyl(0.05, 0.05, 0.014, '#c99c68', x, y - 0.007, 0.303, { r: [Math.PI / 2, 0, 0], seg: 12 }); } },
  hal: k => { k.ball(0.14, '#8fa0ad', 0, 0.16, 0, { s: [2.1, 0.95, 0.5], seg: 18, seg2: 12 }); k.ball(0.12, '#dfe6e9', 0, 0.13, 0, { s: [2.1, 0.75, 0.52], seg: 18, seg2: 12 }); k.add(new THREE.ConeGeometry(0.12, 0.18, 4), '#7f8d99', { p: [-0.35, 0.16, 0], r: [0, 0, -Math.PI / 2], s: [1, 1, 0.3] }); k.add(new THREE.ConeGeometry(0.08, 0.12, 4), '#7f8d99', { p: [0, 0.31, 0], s: [1.4, 1, 0.25] }); k.ball(0.018, '#14181c', 0.21, 0.19, 0.058, { seg: 8, seg2: 6 }); },
};
// kicsinyített makettdarabok
const plots = {
  szolo: g => { const k = new Kit(); for (let i = 0; i < 3; i++) k.box(2.4 - i * 0.6, 0.22, 1.7, i % 2 ? '#7fae48' : '#8cbb50', i * 0.3, i * 0.22, 0); g.add(mesh(k.build())); reseed(14); const b = grapeGeo(); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) for (const o of [tree('toke'), new THREE.Mesh(b, matProp)]) { o.position.set(-0.75 + i * 0.62, 0.22 + i * 0.22, -0.55 + j * 0.55); g.add(o); } },
  erdo: g => { const k = new Kit(); k.box(2.4, 0.14, 1.7, '#7fae48', 0, 0, 0); g.add(mesh(k.build())); [['fenyo', -0.8, -0.4], ['akac', -0.1, -0.45], ['fenyo', 0.65, -0.35], ['nyar', 0.95, 0.3], ['akac', 0.35, 0.35], ['fenyo', -0.55, 0.35]].forEach(([t, x, z]) => { const o = tree(t); o.position.set(x, 0.14, z); g.add(o); }); },
  to: g => { const k = new Kit(); reseed(3); k.box(2.4, 0.16, 1.7, '#7fae48', 0, 0, 0); k.cyl(0.95, 0.95, 0.02, '#c3b48a', 0, 0.155, 0, { seg: 30, s: [1.08, 1, 0.76] }); k.cyl(0.88, 0.88, 0.02, '#4d9fae', 0, 0.165, 0, { seg: 30, s: [1.08, 1, 0.76] }); k.box(0.3, 0.1, 0.7, '#2b4a9b', 0.15, 0.17, 0, { r: [0, 0.7, 0] }); k.box(0.2, 0.05, 0.56, '#a9835a', 0.15, 0.24, 0, { r: [0, 0.7, 0] }); for (let i = 0; i < 26; i++) { const a = i / 26 * 6.28 + rnd() * 0.2, x = Math.cos(a) * 1.0, z = Math.sin(a) * 0.72; if (i % 5 < 3) { k.rod([x, 0.16, z], [x + 0.03, 0.5 + rnd() * 0.2, z], 0.012, '#7d9a4a', { seg: 4 }); k.rod([x + 0.03, 0.5, z], [x + 0.03, 0.66, z], 0.022, '#6e4a2c', { seg: 5 }); } else k.blob(0.07, '#b0a797', x, 0.18, z, { det: 1 }); } g.add(mesh(k.build())); },
};

export async function makeThumbs(r, tick) {
  const S = 192, out = {}, T = THREE.HalfFloatType, sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 1.5, 0.1, 60);
  const sun = new THREE.DirectionalLight('#fff0da', 3); sun.position.set(3, 5, 4); sc.add(sun, new THREE.HemisphereLight('#eef4ff', '#c9ae8c', 1.7));
  const W = Math.round(S * 1.5), a = new THREE.WebGLRenderTarget(W, S, { type: T, samples: 4 }), b = new THREE.WebGLRenderTarget(W, S);
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, uniforms: { t: { value: a.texture } }, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.0,1.0); }', fragmentShader: 'varying vec2 u; uniform sampler2D t; void main(){ vec4 c=texture2D(t,u); vec3 x=clamp(c.rgb/max(c.a,0.001),0.0,1.0); gl_FragColor=vec4(pow(x,vec3(0.4545)),c.a); }' }));
  const qs = new THREE.Scene(); qs.add(quad); const qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), px = new Uint8Array(W * S * 4), cv = document.createElement('canvas'); cv.width = W; cv.height = S; const x = cv.getContext('2d');
  const old = r.getClearColor(new THREE.Color()), oa = r.getClearAlpha();
  const shot = (id, o, az = 0.6, el = 0.42, k = 1, up = 0) => {
    sc.add(o); const bb = new THREE.Box3().setFromObject(o), c = bb.getCenter(new THREE.Vector3()).add(new THREE.Vector3(0, up, 0)), rad = bb.getSize(new THREE.Vector3()).length() / 2;
    const d = rad / Math.sin(12 * Math.PI / 180) * 0.86 * k; cam.position.set(c.x + Math.sin(az) * Math.cos(el) * d, c.y + Math.sin(el) * d, c.z + Math.cos(az) * Math.cos(el) * d); cam.lookAt(c);
    r.setClearColor(0, 0); r.setRenderTarget(a); r.clear(); r.render(sc, cam); r.setRenderTarget(b); r.clear(); r.render(qs, qc); r.readRenderTargetPixels(b, 0, 0, W, S, px);
    const im = x.createImageData(W, S); for (let y = 0; y < S; y++) im.data.set(px.subarray((S - 1 - y) * W * 4, (S - y) * W * 4), y * W * 4); x.putImageData(im, 0, 0); out[id] = cv.toDataURL('image/png'); sc.remove(o); r.setRenderTarget(null);
  };
  const crop = id => {
    const { g, W, D } = sample(id), k = new Kit(), gr = new THREE.Group(); k.box(W + 0.12, 0.08, D + 0.12, '#6b4a31', 0, -0.08, 0, { bev: 0.02 }); const top = new THREE.Mesh(new THREE.BoxGeometry(W, id === 'tok' || id === 'krumpli' ? 0.3 : 0.6, D)); top.visible = false; top.position.y = top.geometry.parameters.height / 2; gr.add(g, top, mesh(k.build())); return gr;
  };
  const jobs = [];
  for (const id in CROPS) jobs.push(() => shot(id, crop(id), 0.5, 0.36, id === 'tok' || id === 'krumpli' ? 0.95 : 0.9));
  for (const id in goods) jobs.push(() => { reseed(5); const k = new Kit(); goods[id](k); shot(id, mesh(k.build()), 0.35, 0.4); });
  for (const id in BUILDINGS) jobs.push(() => { if (id === 'fa') shot(id, tree('akac'), 0.5, 0.2); else shot('b_' + id, building(id), 0.55, 0.42, 0.86); });
  for (const id in PIECES) jobs.push(() => { const g = new THREE.Group(); plots[id](g); shot('d_' + id, g, 0.5, 0.5, 0.82); });
  jobs.push(() => { reseed(7); const k = new Kit(); k.box(2.4, 0.1, 1.5, '#86ab4c', 0, 0, 0); k.box(2.4, 0.03, 0.62, '#b08a5c', 0, 0.09, 0); for (const z of [-0.16, 0.16]) k.box(2.4, 0.012, 0.09, '#8f6d47', 0, 0.115, z); for (let i = 0; i < 26; i++) k.blob(0.03, '#cbb18a', (i / 26 - 0.5) * 2.3, 0.12, (i % 2 ? 1 : -1) * (0.27 + (i % 5) * 0.012), { det: 1 }); shot('b_ut', mesh(k.build()), 0.75, 0.5, 0.86); });
  for (const id in FOLK) jobs.push(() => { const p = person(id); p.update(1.2, 0.01, 0); shot('f_' + id, p.g, 0.35, 0.06, 0.5, id === 'bence' ? 0.13 : 0.17); });
  for (const id in MACHINES) jobs.push(() => shot('m_' + id, vehicle(id), 0.75, 0.32, 0.9));
  for (let i = 0; i < jobs.length; i++) { jobs[i](); if (i % 4 === 3) { tick(i / jobs.length); await new Promise(f => setTimeout(f, 0)); } }
  out.b_fa = out.fa; r.setClearColor(old, oa); a.dispose(); b.dispose();
  return out;
}
