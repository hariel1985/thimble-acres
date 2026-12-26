// A táblák: barázdált föld, tövenként elhelyezett növények, tarlómaradvány és névtáblák.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { U, NOISE, Craft, WOOD, METAL, STRAW, reseed, rnd } from './craft.js';
import { CROPS as SHAPE, cropGeometry, cropMaterials } from './crops.js';
import { shadowOnly } from './pool.js';
import { matProp, mats } from '../kit.js';
import { HALF, hash, tileX, inMap, idx } from '../map.js';
import { CROPS } from '../data.js';

const T2 = Math.PI * 2, THIN = { buza: [[1, 0.75, 0.55], [1, 1.1, 1.2]], lucerna: [[1, 0.7, 0.5], [1, 1.12, 1.35]], paprika: [[1, 1, 0.75], [1, 1, 1.15]] };
const spec = {}; for (const k in SHAPE) { const c = SHAPE[k], R = Math.round(1 / c.row), G = Math.round(1 / c.gap); spec[k] = { ...c, R, G, n: R * G, keep: THIN[k]?.[0] || [1, 1, 1], fat: THIN[k]?.[1] || [1, 1, 1] }; }
const geoms = {}, geom = (k, l) => (geoms[k] ||= [])[l] ||= cropGeometry(k, l);

// egy termény egy részletességben: a tövek adatai egyetlen, képkockánként összerakott tömbben
class Rows {
  constructor(root, k, lv, cast) { this.root = root; this.g0 = geom(k, lv); const { m, d } = cropMaterials(spec[k], spec[k].fat[lv]); this.mat = m; this.dep = d; this.cast = cast; this.cap = this.n = this.shown = 0; }
  room(n) { if (n <= this.cap) return; this.cap = Math.ceil(n * 1.3) + 64; if (this.mesh) { this.root.remove(this.mesh); this.g.dispose(); } const g = this.g = new THREE.InstancedBufferGeometry(); for (const a in this.g0.attributes) g.setAttribute(a, this.g0.attributes[a]); const b = this.b = new THREE.InstancedInterleavedBuffer(new Float32Array(this.cap * 8), 8, 1); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iA', new THREE.InterleavedBufferAttribute(b, 4, 0)); g.setAttribute('iB', new THREE.InterleavedBufferAttribute(b, 4, 4)); g.instanceCount = 0;
    const m = this.mesh = new THREE.Mesh(g, this.mat); m.customDepthMaterial = this.dep; m.frustumCulled = false; if (this.cast) shadowOnly(m, () => this.shown, q => { g.instanceCount = q; }, true); else m.receiveShadow = true; this.root.add(m); }
  add(a, n) { this.b.array.set(n * 8 === a.length ? a : a.subarray(0, n * 8), this.n * 8); this.n += n; }
  end() { if (!this.mesh) return; this.shown = this.n; if (!this.cast) { this.g.instanceCount = this.n; this.mesh.visible = this.n > 0; } if (this.n) { this.b.clearUpdateRanges(); this.b.addUpdateRange(0, this.n * 8); this.b.needsUpdate = true; } this.n = 0; }
}

const SOIL_V = `attribute vec4 iT,iS; varying vec3 vW; varying float vDry,vLum,vRaw; ${''}
float h2(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
float top(vec2 u){ vec2 p=iT.xy+u+40.; float v=iT.z<.5?u.y+.5:u.x+.5; return .014+iS.z*cos(6.28318*iT.w*v-3.14159)+(vn(p*16.)-.5)*.014*iS.y+(vn(p*34.)-.5)*.009; }
float shape(vec2 u){ int b=int(iS.w+.5); float d=9.; if((b&1)!=0) d=min(d,u.x+.5); if((b&2)!=0) d=min(d,.5-u.x); if((b&4)!=0) d=min(d,u.y+.5); if((b&8)!=0) d=min(d,.5-u.y); d+=(vn((iT.xy+u+40.)*7.)-.5)*.11; return mix(-.06,top(u),smoothstep(-.02,.05,d)); }\n`;
function soilMaterial() {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.96 }); m.customProgramCacheKey = () => 'szanto'; m.onBeforeCompile = s => { Object.assign(s.uniforms, U);
    s.vertexShader = SOIL_V + s.vertexShader.replace('#include <beginnormal_vertex>', 'vec2 uu=position.xz; float y0=shape(uu), e=.02; vec3 objectNormal=normalize(vec3(y0-shape(uu+vec2(e,0.)),e,y0-shape(uu+vec2(0.,e))));').replace('#include <begin_vertex>', 'vec3 transformed=vec3(iT.x+uu.x,.014+y0,iT.y+uu.y); vW=transformed; vDry=iS.x; vRaw=1.-iS.y; vLum=.74+9.*clamp(y0-.006,0.,.04);');
    s.fragmentShader = 'uniform float uSnow,uWet; varying vec3 vW; varying float vDry,vLum,vRaw;\n' + NOISE + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n float g1=n3(vW*31.), g2=n3(vW*88.), big=n3(vW*2.3); vec3 wet=mix(vec3(.115,.066,.036),vec3(.21,.125,.07),g1*.6+big*.4), pale=mix(vec3(.26,.160,.078),vec3(.37,.245,.128),g1*.6+big*.4); float cr=1.-smoothstep(.0,.05,abs(n3(vW*13.)-.5)); pale*=1.-.5*cr*smoothstep(.45,1.,vDry); diffuseColor.rgb=mix(wet,pale,vDry)*(.66+.62*g2)*vLum*(1.+.25*vRaw)*(1.-.3*uWet); float sn=uSnow*smoothstep(.2,.5,.78+(big-.5)*.7-vLum*.12+g1*.2); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.70,.76,.86),sn);').replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.96,.7,uWet);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n { float h=g1*.6+g2*.4; vec3 px=dFdx(-vViewPosition),py=dFdy(-vViewPosition),a=cross(py,normal),b=cross(normal,px); float d=dot(px,a); normal=normalize((abs(d)+1e-9)*normal-.010*(1.-.7*sn)*sign(d)*(dFdx(h)*a+dFdy(h)*b)); }'); }; return m;
}
const seen = (x, z, r, fr, b) => { b.center.set(x, 0.3, z); b.radius = r; return fr.intersectsSphere(b); };

export class Fields {
  constructor(scene, sim) {
    this.scene = scene; this.sim = sim; this.f = new Map(); this.rows = {}; this.ball = new THREE.Sphere(); this.eye = new THREE.Vector3(1e9, 0, 0); this.dir = new THREE.Vector3(); this.d_ = new THREE.Vector3(); this.dirty = true;
    const g = new THREE.InstancedBufferGeometry(), p = new THREE.PlaneGeometry(1, 1, 26, 26); p.rotateX(-Math.PI / 2); g.setAttribute('position', p.attributes.position); g.setAttribute('normal', p.attributes.normal); g.setIndex(p.index);
    this.iT = new THREE.InstancedBufferAttribute(new Float32Array(784 * 4), 4); this.iS = new THREE.InstancedBufferAttribute(new Float32Array(784 * 4), 4); g.setAttribute('iT', this.iT); g.setAttribute('iS', this.iS); g.instanceCount = 0; this.soil = new THREE.Mesh(g, soilMaterial()); this.soil.frustumCulled = false; this.soil.receiveShadow = true; scene.add(this.soil);
    const bits = (n, fn) => { const k = new Craft(); for (let i = 0; i < n; i++) fn(k, i); return mergeGeometries(k.b.main); }, u = () => (rnd() - 0.5) * 0.94, inst = geo => { const m = new THREE.InstancedMesh(geo, matProp, 784); m.count = 0; m.frustumCulled = false; m.receiveShadow = true; scene.add(m); return m; };
    reseed(60); this.clods = inst(bits(15, (k, q) => { const w = 0.012 + rnd() ** 3 * 0.034; k.stone(w, w * 0.7, w * (0.8 + rnd() * 0.4), ['#5a3d28', '#6b4a31', '#4b3322', '#7a5a3e'][q % 4], u(), 0.03, u(), { det: 0 }); }));
    this.litter = inst(bits(74, (k, q) => { const l = 0.03 + rnd() * 0.05; k.add(new THREE.BoxGeometry(l * 2, 0.0024, 0.0028), q % 3 ? '#d8b566' : '#b99550', { p: [u(), 0.036 + rnd() * 0.014, u()], r: [0, rnd() * T2, (rnd() - 0.5) * 0.3], m: STRAW }); }));
  }
  along(f) { return f.w >= f.d; }
  // a tábla adataiból kiszámolja minden tő állapotát
  sync(f) {
    let v = this.f.get(f); if (!v) this.f.set(f, v = { t: [] }); const k = f.crop || (f.stage === 'tarlo' && f.lastCrop) || null, along = this.along(f);
    if (v.k !== k) { v.k = k; v.t = []; if (k) { const c = spec[k]; for (let t = 0; t < f.w * f.d; t++) { const i = f.i + t % f.w, j = f.j + (t / f.w | 0), a = new Float32Array(c.n * 8), ord = [...Array(c.n).keys()].sort((p, q) => hash(p * 1.7 + 3, i + j * 5) - hash(q * 1.7 + 3, i + j * 5)); ord.forEach((q, w) => { const r = q % c.R, b = q / c.R | 0, s = i * 31.3 + j * 57.7 + q * 7.13, jr = 0.2 * Math.min(1 / c.R, 1 / c.G), U_ = (r + 0.5) / c.R - 0.5 + (hash(s, 1) - 0.5) * jr, W = (b + 0.5 + (r % 2) * 0.25 - 0.125) / c.G - 0.5 + (hash(s, 2) - 0.5) * jr * 1.6; a.set([tileX(i) + (along ? W : U_), 0.024 + c.ridge, tileX(j) + (along ? U_ : W), (hash(s, 3) - 0.5) * Math.min(6.28, c.turn), 0.88 + hash(s, 4) * 0.24, 0, 0, 9], w * 8); }); v.t.push({ x: tileX(i), z: tileX(j), a, on: false }); } } }
    if (k) { const c = spec[k], C = CROPS[k], old = C.regrow && f.cuts > 0, dry = f.stage === 'tarlo' ? 0.1 : Math.max(0, Math.min(1, (34 - f.moist) / 28)) * 0.75 + Math.max(0, (70 - f.health) / 70) * 0.6; for (let t = 0; t < f.tiles.length; t++) { const s = f.tiles[t], o = v.t[t]; o.on = s === 1 || (s === 2 && c.cut > 0); const g = s === 2 ? 1 : Math.max(0.022, old ? 0.36 + 0.64 * f.growth : f.growth); if (o.on) for (let q = 0; q < c.n; q++) { o.a[q * 8 + 5] = g; o.a[q * 8 + 6] = Math.min(1, dry); o.a[q * 8 + 7] = s === 2 ? c.cut : 9; } } }
    this.sign(f, v); this.dirty = this.dirtySoil = true; return v;
  }
  drop(f) { const v = this.f.get(f); if (v?.s) this.scene.remove(v.s); this.f.delete(f); this.dirty = this.dirtySoil = true; }
  // --- névtábla ------------------------------------------------------------
  sign(f, v) {
    const k = f.crop || null, name = k && CROPS[k].name; if (v.name === name) return; v.name = name; if (v.s) { this.scene.remove(v.s); v.s.traverse(o => { o.material?.map?.dispose(); o.geometry?.dispose(); }); v.s = null; } if (!k) return;
    const free = (i, j) => { const c = inMap(i, j) ? this.sim.grid[idx(i, j)] : 'x'; return c === null || c === 'domb'; }, a = this.along(f), opt = a ? [[f.i, f.j + f.d, 0, 1], [f.i, f.j - 1, 0, 0]] : [[f.i + f.w, f.j + f.d - 1, 1, 1], [f.i - 1, f.j + f.d - 1, 1, 0]], o = opt.find(q => free(q[0], q[1])) || opt[0];
    const g = new THREE.Group(), w = new Craft(); reseed(71 + f.i); w.box(0.036, 0.36, 0.026, '#7d5b3e', 0, 0.14, 0, { m: WOOD }); w.box(0.52, 0.14, 0.022, '#a98560', 0, 0.29, 0.02, { m: WOOD, r: [-0.12, 0, (rnd() - 0.5) * 0.05], bev: 0.006 }); for (const s of [-1, 1]) w.ball(0.006, '#4b443d', s * 0.22, 0.29, 0.034, { m: METAL, seg: 8, seg2: 6 }); g.add(w.mesh(mats));
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 132; const x = cv.getContext('2d'); let px = 74; do x.font = `${px}px "Paytone One", Georgia, serif`; while (x.measureText(name).width > 420 && --px > 30); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#2f1f12'; x.fillText(name, 256, 72); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    const p = new THREE.Mesh(new THREE.PlaneGeometry(0.51, 0.13), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2 })); p.position.set(0, 0.29, 0.0335); p.rotation.x = -0.12; p.receiveShadow = true; g.add(p);
    if (a) g.position.set(tileX(o[0]) - 0.12, 0, o[3] ? f.j + f.d - HALF + 0.24 : f.j - HALF - 0.24); else g.position.set(o[3] ? f.i + f.w - HALF + 0.24 : f.i - HALF - 0.24, 0, tileX(o[1]) + 0.1); g.rotation.y = a ? 0.06 : o[3] ? 0.55 : -0.35; v.s = g; this.scene.add(g);
  }
  relabel() { for (const [f, v] of this.f) this.sign(f, v); }
  // --- föld -----------------------------------------------------------------
  ground() {
    let n = 0, c = 0, l = 0; const M = new THREE.Matrix4();
    for (const [f, v] of this.f) { const a = this.along(f), k = v.k, dry = 1 - Math.max(0, Math.min(1, (f.moist - 12) / 45)), R = k ? spec[k].R : 5; for (let t = 0; t < f.tiles.length && n < 784; t++) { const p = t % f.w, q = t / f.w | 0, raw = f.tiles[t] === 0 && f.stage !== 'ures', x = tileX(f.i + p), z = tileX(f.j + q); this.iT.setXYZW(n, x, z, a ? 0 : 1, R); this.iS.setXYZW(n++, dry * 0.9, raw ? 0.4 : 1, raw ? 0.005 : f.stage === 'ures' ? 0.014 : Math.max(0.008, spec[k]?.ridge || 0.012), (p === 0 ? 1 : 0) + (p === f.w - 1 ? 2 : 0) + (q === 0 ? 4 : 0) + (q === f.d - 1 ? 8 : 0)); M.makeRotationY((f.i + p * 3 + f.j + q) % 4 * Math.PI / 2).setPosition(x, 0, z); this.clods.setMatrixAt(c++, M); if (f.tiles[t] === 2 && (k === 'buza' || k === 'kukorica' || k === 'napraforgo')) this.litter.setMatrixAt(l++, M); } }
    this.soil.geometry.instanceCount = n; this.clods.count = c; this.litter.count = l; this.iT.needsUpdate = this.iS.needsUpdate = this.clods.instanceMatrix.needsUpdate = this.litter.instanceMatrix.needsUpdate = true;
  }
  update(cam, fr, sun, lod) {
    if (this.dirtySoil) { this.ground(); this.dirtySoil = false; }
    const e = cam.position, d = cam.getWorldDirection(this.d_); if (!this.dirty && e.distanceTo(this.eye) < 0.02 && d.dot(this.dir) > 0.99999 && this.sr === sun.r && this.sx === sun.x && this.sz === sun.z && this.lod === lod) return; this.dirty = false; this.eye.copy(e); this.dir.copy(d); this.sr = sun.r; this.sx = sun.x; this.sz = sun.z; this.lod = lod;
    const need = {}; for (const v of this.f.values()) if (v.k) need[v.k] = (need[v.k] || 0) + v.t.length * spec[v.k].n;
    for (const k in need) { const R = this.rows[k] ||= [0, 1, 2, 1, 2].map((l, i) => new Rows(this.scene, k, l, i > 2)); for (const r of R) r.room(need[k]); }
    for (const v of this.f.values()) if (v.k) { const R = this.rows[v.k], c = spec[v.k]; for (const t of v.t) if (t.on) { const D = Math.max(0, Math.hypot(t.x - e.x, e.y - 0.2, t.z - e.z) - 0.6), n = l => Math.max(1, Math.round(c.n * c.keep[l])); if (seen(t.x, t.z, 1.05, fr, this.ball)) { const l = D < lod.crop[0] ? 0 : D < lod.crop[1] ? 1 : 2; R[l].add(t.a, n(l)); } if (Math.hypot(t.x - sun.x, t.z - sun.z) < sun.r * 1.5 + 1) { const l = D < lod.crop[0] * 1.4 ? 1 : 2; R[l + 2].add(t.a, n(l)); } } }
    for (const k in this.rows) for (const r of this.rows[k]) r.end();
  }
}
// bolti kép: egy kis darab tábla
export function sample(id) { const g = new THREE.Group(), c = spec[id], r = new Rows(g, id, 0, false), nx = Math.min(c.R, 4) + (c.R < 3 ? 1 : 0), nz = Math.min(c.G, 4) + (c.G < 3 ? 1 : 0), W = nx * c.row, D = nz * c.gap; r.room(nx * nz); for (let a = 0; a < nx; a++) for (let b = 0; b < nz; b++) r.add(new Float32Array([(a - (nx - 1) / 2) * c.row, 0, (b - (nz - 1) / 2) * c.gap, (hash(a, b) - 0.5) * Math.min(6, c.turn), 1, 1, 0, 9]), 1); r.end(); return { g, W, D }; }
