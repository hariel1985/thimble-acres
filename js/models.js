// Az összes makettdarab: épületek, gépek, állatok, növények. Minden kódból épül, külső modell nélkül.
import * as THREE from 'three';
import { Kit, mesh, mats, matsLive, fading, reseed, rnd } from './kit.js';
import { Craft, reseed as reseedCraft, combine, barn } from './makett/craft.js';
import { HOUSES, sails, rotor, storkNew } from './makett/houses.js';
import { detail } from './makett/lod.js';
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
// minden ház a makett/houses.js-ből készül; a távoli változat ugyanaz a kód, apróságok nélkül, ezért a formák és a színek egyeznek
const cache = {};
const pair = (key, near, far) => cache[key] ||= [near(), far()];
const house = type => { reseedCraft(type.length * 7919 + 13); const k = new Craft(); HOUSES[type](k); return k.mesh(mats); }, simple = fn => detail(0.5, 0, true, 0, fn, 0.036);
const housePair = type => pair(type, () => house(type), () => simple(() => house(type)));
// közeli és távoli változat egy csoportban; a kattintás mindig az egyszerűbbet vizsgálja
export function twoFold(g, near, far) { near.traverse(o => { o.raycast = () => {}; }); far.visible = false; g.add(near, far); g.userData.lod = { near, far, on: null, f: 1 }; return g; }
const FADE = 0.55;                        // az áttűnés ideje másodpercben
const dress = (o, dir, f) => o.traverse(m => { if (!m.isMesh) return; const base = m.userData.solid ||= m.material; if (f === null) { m.material = base; return; } const q = (m.userData.fade ||= {})[dir] ||= fading(base, dir); q.userData.uFade.value = f; if (base.emissiveIntensity !== undefined) q.emissiveIntensity = base.emissiveIntensity; m.material = q; });
// távolság szerint vált, de nem ugrik: rövid ideig mindkettő látszik; a holtsáv miatt a határon sem ingadozik
export function pickLod(g, d, at, dt) {
  const l = g.userData.lod; if (!l) return; const want = d < at * (l.on ? 1.06 : 0.94);
  if (l.on === null || g.userData.site) { l.on = want; l.f = 1; l.near.visible = want; l.far.visible = !want; return; }
  if (want !== l.on && l.f >= 1) { l.on = want; l.f = 0; l.near.visible = l.far.visible = true; } if (l.f >= 1) return;
  l.f = Math.min(1, l.f + dt / FADE); const [a, b] = l.on ? [l.near, l.far] : [l.far, l.near]; if (l.f >= 1) { dress(a, 1, null); dress(b, -1, null); b.visible = false; } else { dress(a, 1, l.f); dress(b, -1, l.f); }
}
const group = l => { const g = new THREE.Group(); for (const m of l) { const c = new THREE.Mesh(m.geometry, m.material); c.castShadow = m.castShadow; c.receiveShadow = m.receiveShadow; c.renderOrder = m.renderOrder; g.add(c); } return g; };
export function building(type) {
  const [a, b] = housePair(type), near = group(a.children), far = group(b.children), g = new THREE.Group();
  if (type === 'tehen') { const [n, f] = pair('istallo', () => barn(mats), () => simple(() => barn(mats, true))); for (const [t, q] of [[near, n], [far, f]]) { const c = group(q.children); c.position.set(0, 0, -1.15); t.add(c); } }
  twoFold(g, near, far);
  if (type === 'malom') { const s = sails(mats); s.position.set(0, 1.53, 0.7); g.add(s); g.userData.anim = (t, dt, wind) => { s.rotation.z -= dt * (0.25 + wind * 0.9); }; }
  if (type === 'szelkut') { const s = rotor(mats); s.position.set(0, 1.75, 0.18); g.add(s); g.userData.anim = (t, dt, wind) => { s.rotation.z -= dt * (0.8 + wind * 3); }; }
  if (type === 'golya') { const s = stork(); s.position.set(0, 1.74, 0); s.scale.setScalar(1.1); g.add(s); g.userData.anim = (t, dt, w, season) => { s.visible = season !== 3; s.rotation.y = Math.sin(t * 0.13) * 1.5; s.userData.head.rotation.x = Math.max(0, Math.sin(t * 0.7)) * -0.9; }; }
  return g;
}

export const stork = flying => storkNew(matsLive, flying);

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
// az áttűnő anyagok árnyalóit az első képkocka készítse el, ne játék közben akadjon meg tőlük
export function warmUp() { const g = new THREE.Group(), k = new Craft(); k.box(0.1, 0.1, 0.1, '#fff', 0, 0, 0); k.box(0.1, 0.1, 0.1, '#fff', 0, 0, 0, { to: 'glow' }); for (const m of k.mesh(mats).children) for (const d of [1, -1]) { const q = new THREE.Mesh(m.geometry, fading(m.material, d)); q.frustumCulled = false; q.receiveShadow = true; g.add(q); } g.position.y = -2.9; return g; }
