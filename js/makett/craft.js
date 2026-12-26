// Makettkészlet: minden alkatrész hordozza a saját helyi koordinátáit (aL, a leghosszabb oldal = x) és a felülete fajtáját (aM),
// így egyetlen árnyaló rajzolja a faerezetet, vakolatot, cserepet, szalmát a megfelelő méretben és irányban.
import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const PAINT = 0, PLASTER = 1, WOOD = 2, CLAY = 3, METAL = 4, STRAW = 5, STONE = 6, RUBBER = 7, CLOTH = 8, SKIN = 9, HIDE = 10, FUR = 11;
const PI = Math.PI, V = (x, y, z) => new THREE.Vector3(x, y, z);
export const DET = { v: 2, t: 1, skip: 0, box: false };     // detail of the model being built: stones, tubes, thinnest twig kept, bevels
const RBox = (w, h, d, s, r) => DET.box ? new THREE.BoxGeometry(w, h, d) : new RoundedBoxGeometry(w, h, d, s, r);
let seed = 1;
export const reseed = s => { seed = s; };
export const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const rr = (a, b) => a + (b - a) * rnd();
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;

export const U = {                        // minden árnyaló által közösen használt értékek
  uTime: { value: 0 }, uWind: { value: 0.5 }, uSnow: { value: 0 }, uWet: { value: 0 }, uSky: { value: new THREE.Color('#dfeaff') }, uSun: { value: new THREE.Color('#ffffff') },
  uLeafA: { value: new THREE.Color(1, 1, 1) }, uLeafB: { value: new THREE.Color(1, 1, 1) }, uLeafSize: { value: 1 }, uBloom: { value: 0 },
  uGrassA: { value: new THREE.Color('#8f9c46') }, uGrassB: { value: new THREE.Color('#627a30') }, uSunV: { value: V(0, 1, 0) }, uSunC: { value: new THREE.Color(1, 1, 1) },
};

export const NOISE = `
float h31(vec3 p){ p = fract(p*vec3(.1031,.1130,.1373)); p += dot(p, p.yzx+33.33); return fract((p.x+p.y)*p.z); }
float n3(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z); }
`;

// ---- közös felület --------------------------------------------------
export function craftMaterial({ snow = true } = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0 });
  m.customProgramCacheKey = () => 'craft' + snow; m.onBeforeCompile = s => {
    s.uniforms.uSnow = U.uSnow; s.uniforms.uWet = U.uWet;
    s.vertexShader = 'attribute vec3 aL; attribute float aM; varying vec3 vL; varying float vM;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vL=aL; vM=aM;');
    s.fragmentShader = 'uniform float uSnow,uWet; varying vec3 vL; varying float vM;\n' + NOISE + `
      float surf(vec3 l, float m){
        if(m<.5) return .5+.12*n3(l*22.);
        if(m<1.5) return n3(l*19.)*.55+n3(l*61.)*.45;
        if(m<2.5) return n3(vec3(l.x*2.6,l.yz*95.))*.6+n3(vec3(l.x*1.3,l.yz*32.))*.4;
        if(m<3.5) return n3(l*48.)*.6+n3(l*9.)*.4;
        if(m<4.5) return .5+.1*n3(vec3(l.x*8.,l.yz*50.));
        if(m<5.5) return n3(vec3(l.x*7.,l.yz*120.));
        if(m<6.5) return n3(l*16.)*.6+n3(l*52.)*.4;
        if(m<7.5) return n3(l*30.);
        if(m<8.5) return n3(l*vec3(230.,120.,230.))*.45+n3(l*24.)*.55;
        if(m<9.5) return .5+.12*n3(l*60.);
        if(m<10.5) return n3(l*vec3(210.,130.,60.))*.6+n3(l*18.)*.4;
        return n3(vec3(l.x*16.,l.yz*300.));
      }\n` + s.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        float sf = surf(vL,vM), fw = length(fwidth(vL)), near_ = smoothstep(.03,.004,fw);
        float amp = vM<.5?.10: vM<1.5?.16: vM<2.5?.75: vM<3.5?.42: vM<4.5?.12: vM<5.5?.9: vM<6.5?.55: vM<7.5?.3: vM<8.5?.2: vM<9.5?.08: vM<10.5?.26: vM<11.5?1.1:.1;
        if(vM>12.5){ float rw=floor(vL.z/.1173), cl_=floor(vL.x/.107+.5*mod(rw,2.)), a_=h31(vec3(rw,cl_,7.)), b_=h31(vec3(cl_,rw,3.)); vec3 t_=diffuseColor.rgb*mix(.72,1.26,a_); if(b_<.05) t_=mix(t_,vec3(.227,.188,.068),.7); vec2 e_=vec2(fract(vL.x/.107+.5*mod(rw,2.)),fract(vL.z/.1173)); float ln=smoothstep(.0,.14,min(e_.x,1.-e_.x)*1.6)*smoothstep(.0,.2,min(e_.y,1.-e_.y)); diffuseColor.rgb=t_*mix(.88,mix(.5,1.04,ln),near_); }
        diffuseColor.rgb *= 1. + (sf-.5)*amp*mix(.45,1.,near_);`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = vM<.5?.36+.16*sf: vM<1.5?.95: vM<2.5?.66+.2*sf: vM<3.5?.8: vM<4.5?.34+.2*sf: vM<5.5?.85: vM<6.5?.92: vM<7.5?.86: vM<8.5?.95: vM<9.5?.58: vM<10.5?.74: vM<11.5?.62: vM<12.5?.07:.8;`)
      .replace('#include <opaque_fragment>', '#include <opaque_fragment>\n if(!(dot(gl_FragColor.rgb,vec3(1.))<1e4)) gl_FragColor.rgb=diffuseColor.rgb*.4;')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n metalnessFactor = (vM>3.5&&vM<4.5)?.55:0.;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n if(vM>8.5&&vM<9.5) totalEmissiveRadiance += diffuseColor.rgb*vec3(.20,.075,.05);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { float k = (vM<.5?0.: vM<1.5?.0045: vM<2.5?.0028: vM<3.5?.003: vM<4.5?0.: vM<5.5?.005: vM<6.5?.010: vM<7.5?.001: vM<8.5?.0010: vM<9.5?0.: vM<10.5?.0010: vM<11.5?.002:0.)*near_;
          vec3 px=dFdx(-vViewPosition), py=dFdy(-vViewPosition), r1=cross(py,normal), r2=cross(normal,px); float det=dot(px,r1);
          normal = normalize((abs(det)+1e-9)*normal - k*sign(det)*(dFdx(sf)*r1+dFdy(sf)*r2)); }${snow ? `
        { float sn = smoothstep(.35,.8,inverseTransformDirection(normal,viewMatrix).y+(sf-.5)*.25)*uSnow; diffuseColor.rgb = mix(diffuseColor.rgb*(1.-.22*uWet), vec3(.70,.76,.86), sn); roughnessFactor = mix(roughnessFactor*(1.-.35*uWet), .8, sn); }` : ''}`);
  };
  return m;
}
// levelek: mindegyik valódi kis alakzat. aF: 0..1 lomb (ősszel színesedik, télre lehull), 1..2 virág, 2..3 örökzöld
const LEAF_V = `
  float sw = position.y*position.y, wd = .5+uWind; transformed.x += (sin(uTime*1.3+position.y*1.2+lph)*.006 + sin(uTime*.7+lph)*.005)*sw*wd; transformed.z += cos(uTime*1.1+position.y+lph)*.005*sw*wd;
  transformed += vec3(sin(uTime*3.7+aF*40.),cos(uTime*4.3+aF*57.),sin(uTime*3.1+aF*23.))*.0035*wd;
  if (aF < 1. ? aF*.98+.01 > uLeafSize : aF < 2. && aF-1. > uBloom) transformed = vec3(0.);`;
const LEAF_P = `uniform float uTime,uWind,uLeafSize,uBloom; attribute float aF;
#ifdef USE_INSTANCING
#define lph (instanceMatrix[3].x*1.3+instanceMatrix[3].z*.9)
#else
#define lph 0.
#endif
`;
export function leafMaterial() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, side: THREE.DoubleSide }); m.customProgramCacheKey = () => 'leaf';
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = LEAF_P + 'uniform vec3 uLeafA,uLeafB; varying vec3 vLeaf; varying float vUp;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>' + LEAF_V + `
      vUp = normal.y; vLeaf = aF < 1. ? mix(uLeafA, uLeafB, clamp(fract(sin(lph*12.9)*43758.5)*.75+fract(aF*61.)*.35,0.,1.)) : vec3(1.);`);
    s.fragmentShader = 'uniform vec3 uSunV,uSunC; uniform float uSnow,uWet; varying vec3 vLeaf; varying float vUp;\n' + s.fragmentShader
      .replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb = mix(diffuseColor.rgb*vLeaf*(1.-.2*uWet), vec3(.72,.78,.87), uSnow*smoothstep(.15,.7,vUp)*.85);')
      .replace('#include <normal_fragment_begin>', 'float faceDirection=1.; vec3 normal=normalize(vNormal); vec3 nonPerturbedNormal=normal;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        { vec3 e=normalize(vViewPosition); float back=pow(saturate(dot(e,-uSunV)*.5+.5),4.); totalEmissiveRadiance += diffuseColor.rgb*vec3(1.05,1.,.35)*uSunC*(.035+.16*back)*(1.-uSnow); }`);
  };
  return m;
}
export const leafDepth = () => { const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }); m.customProgramCacheKey = () => 'leafd'; m.onBeforeCompile = s => { Object.assign(s.uniforms, U); s.vertexShader = LEAF_P + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>' + LEAF_V); }; return m; };
export const glassMaterial = () => new THREE.MeshStandardMaterial({ color: '#33505c', roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.42, envMapIntensity: 2 });
export const glowMaterial = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.12, emissive: '#ffb45a', emissiveIntensity: 0, envMapIntensity: 1.6 });

// ---- építőkészlet ---------------------------------------------------------------
const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();
export class Craft {
  constructor() { this.b = { main: [], glass: [], glow: [] }; }
  add(geo, color, o = {}) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    g.computeBoundingBox(); const d = g.boundingBox.getSize(V()), ax = d.x >= d.y && d.x >= d.z ? [0, 1, 2] : d.y >= d.z ? [1, 0, 2] : [2, 1, 0];
    const n = g.attributes.position.count, P = g.attributes.position.array, L = new Float32Array(n * 3), off = [rnd() * 40, rnd() * 40, rnd() * 40];
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) L[i * 3 + k] = o.lf ? o.lf(P[i * 3], P[i * 3 + 1], P[i * 3 + 2])[k] : P[i * 3 + ax[k]] + off[k] - (o.curve && ax[k] === 1 ? o.curve(P[i * 3 + 2]) : 0);
    const s = o.s ?? 1; M4.compose(V(...(o.p || [0, 0, 0])), o.q || Q.setFromEuler(E.set(...(o.r || [0, 0, 0]))), Array.isArray(s) ? V(...s) : V(s, s, s)); g.applyMatrix4(M4);
    const c = new THREE.Color(color), j = 1 + (rnd() - 0.5) * 2 * (o.v ?? 0.05), C = new Float32Array(n * 3), A = g.attributes.position.array;
    c.offsetHSL((rnd() - 0.5) * (o.hue ?? 0.008), 0, 0);
    for (let i = 0; i < n; i++) { let k = j; if (o.grad) k *= mix(o.grad[2], o.grad[3], smooth(o.grad[0], o.grad[1], A[i * 3 + 1])); C[i * 3] = c.r * k; C[i * 3 + 1] = c.g * k; C[i * 3 + 2] = c.b * k; }
    g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setAttribute('aL', new THREE.BufferAttribute(L, 3)); g.setAttribute('aM', new THREE.BufferAttribute(new Float32Array(n).fill(o.m ?? PAINT), 1));
    this.b[o.to || 'main'].push(g); return this;
  }
  box(w, h, d, c, x, y, z, o = {}) { const m = Math.min(w, h, d); return this.add(m < 0.012 ? new THREE.BoxGeometry(w, h, d) : RBox(w, h, d, o.seg ?? (m < 0.035 ? 1 : 2), Math.min(o.bev ?? 0.012, m * 0.32)), c, { ...o, p: [x, y, z] }); }
  rod(a, b, r, c, o = {}) { const A = V(...a), D = V(...b).sub(A), L = D.length(); return this.add(new THREE.CylinderGeometry(o.r2 ?? r, r, L, Math.max(3, Math.round((o.seg || 10) * DET.t))), c, { ...o, p: A.clone().addScaledVector(D, 0.5).toArray(), q: new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), D.normalize()) }); }
  ball(r, c, x, y, z, o = {}) { return this.add(new THREE.SphereGeometry(r, Math.max(5, Math.round((o.seg || 16) * DET.t)), Math.max(4, Math.round((o.seg2 || 12) * DET.t))), c, { ...o, p: [x, y, z] }); }
  // side profile in (z, y), extruded across x and softly bevelled
  prof(pts, w, c, o = {}) {
    const s = new THREE.Shape(), n = pts.length, R = o.round ?? 0.03;
    pts.forEach((p, i) => { const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n], cut = q => { const d = Math.hypot(q[0] - p[0], q[1] - p[1]), t = Math.min(0.45, R / d); return [mix(p[0], q[0], t), mix(p[1], q[1], t)]; }; const A = cut(a), B = cut(b); i ? s.lineTo(...A) : s.moveTo(...A); s.quadraticCurveTo(p[0], p[1], ...B); }); s.closePath();
    const b = Math.min(o.bev ?? 0.012, w * 0.3), g = new THREE.ExtrudeGeometry(s, { depth: w - 2 * b, bevelEnabled: b > 0, bevelSize: b * 0.8, bevelOffset: -b * 0.8, bevelThickness: b, bevelSegments: 2, curveSegments: 4 });
    g.translate(0, 0, -(w - 2 * b) / 2); g.rotateY(-PI / 2); return this.add(toCreasedNormals(g, 0.7), c, { ...o, p: [o.x || 0, 0, 0] });
  }
  tube(pts, rad, c, o = {}) {
    if (Math.max(...rad) < DET.skip) { for (let i = 0; i < 5; i++) rnd(); return this; } const curve = new THREE.CatmullRomCurve3(pts.map(p => V(...p))), S = Math.max(2, Math.round((o.steps || pts.length * 3) * DET.t)), seg = Math.max(3, Math.round((o.seg || 8) * DET.t)), f = curve.computeFrenetFrames(S), pos = [], idx = [];
    for (let i = 0; i <= S; i++) { const t = i / S, p = curve.getPointAt(t), k = t * (rad.length - 1), r = mix(rad[Math.floor(k)], rad[Math.min(rad.length - 1, Math.floor(k) + 1)], k % 1); for (let j = 0; j <= seg; j++) { const a = j / seg * PI * 2, w = 1 + (o.knob || 0) * Math.sin(a * 3 + i * 0.8); pos.push(...p.clone().addScaledVector(f.normals[i], Math.cos(a) * r * w).addScaledVector(f.binormals[i], Math.sin(a) * r * w).toArray()); if (i < S && j < seg) { const q = i * (seg + 1) + j; idx.push(q, q + 1, q + seg + 1, q + 1, q + seg + 2, q + seg + 1); } } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return this.add(g, c, o);
  }
  stone(w, h, d, c, x, y, z, o = {}) { const g = new THREE.IcosahedronGeometry(1, o.det ?? DET.v), p = g.attributes.position, k = rnd() * 60, v = V(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const q = 1 + 0.11 * Math.sin(v.x * 2.7 + k) * Math.sin(v.y * 3.1 + k * 2) + 0.07 * Math.sin(v.z * 4.3 + k * 3); for (const a of ['x', 'y', 'z']) v[a] = Math.sign(v[a]) * Math.pow(Math.abs(v[a]), 0.72) * q; p.setXYZ(i, v.x, v.y, v.z); } const s = toCreasedNormals(g, 1.4); return this.add(s, c, { m: STONE, v: 0.14, ...o, p: [x, y, z], s: [w / 2, h / 2, d / 2] }); }
  mesh(mats) { const g = new THREE.Group(); for (const k in this.b) if (this.b[k].length) { const m = new THREE.Mesh(mergeGeometries(this.b[k]), mats[k]); m.castShadow = k === 'main'; m.receiveShadow = true; if (k === 'glass') m.renderOrder = 3; g.add(m); } return g; }
}
export const tris = o => { let n = 0; o.traverse(m => { if (m.isMesh) n += (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3; }); return Math.round(n); };

// ---- fák --------------------------------------------------------------------------
export class Leaves {
  constructor() { this.p = []; this.n = []; this.c = []; this.f = []; }
  one(at, nrm, L, W, col, kind = 0) {
    const d = V(rnd() - 0.5, rnd() - 0.62, rnd() - 0.5).normalize().addScaledVector(nrm, 0.55).normalize(), side = V(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).cross(d).normalize(), up = d.clone().cross(side), f = rnd();
    const a = at, b = at.clone().addScaledVector(d, L * 0.45).addScaledVector(side, W).addScaledVector(up, W * 0.35), t = at.clone().addScaledVector(d, L), e = at.clone().addScaledVector(d, L * 0.45).addScaledVector(side, -W).addScaledVector(up, W * 0.35);
    for (const v of [a, b, t, a, t, e]) { this.p.push(v.x, v.y, v.z); this.n.push(nrm.x, nrm.y, nrm.z); this.c.push(col.r, col.g, col.b); this.f.push(kind + f * 0.999); }
  }
  mesh(mat) { const g = new THREE.BufferGeometry(); for (const [k, a, n] of [['position', this.p, 3], ['normal', this.n, 3], ['color', this.c, 3], ['aF', this.f, 1]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; return m; }
}
export const onSphere = () => { const u = rnd() * 2 - 1, a = rnd() * PI * 2, s = Math.sqrt(1 - u * u); return V(s * Math.cos(a), u, s * Math.sin(a)); };

export function broadleaf(mats, q = 1, W = 1) {
  reseed(4127); const k = new Craft(), lv = new Leaves(), tips = [], bark = '#74604d', centre = V(0.02, 1.2, 0);
  const grow = (p, d, len, r, lvl) => {
    const pts = [p.toArray()], rad = [r]; let c = p.clone(), dir = d.clone();
    for (let i = 1; i <= 4; i++) { dir.add(V(rnd() - 0.5, rnd() * 0.35 - 0.05, rnd() - 0.5).multiplyScalar(lvl ? 0.42 : 0.2)).normalize(); c = c.clone().addScaledVector(dir, len / 4); pts.push(c.toArray()); rad.push(r * (1 - i * 0.12)); if (lvl === 1 && i === 3) tips.push([c.clone(), 0.17]); }
    if (!lvl) rad[0] = r * 1.25; k.tube(pts, rad, bark, { m: WOOD, v: 0.08, seg: [12, 8, 6, 5][lvl], knob: lvl ? 0 : 0.05, steps: lvl ? 6 : 12 });
    if (lvl === 3) return tips.push([c, rr(0.13, 0.19)]);
    const n = [6, 3, 3][lvl], a0 = rnd() * 6; for (let i = 0; i < n; i++) { const a = a0 + i / n * PI * 2 + rr(-0.3, 0.3), sp = lvl ? rr(0.45, 0.85) : i ? rr(0.55, 1.05) : 0.1, s = V(Math.cos(a), 0, Math.sin(a)); const nd = dir.clone().multiplyScalar(Math.cos(sp)).addScaledVector(s, Math.sin(sp)).normalize(); grow(c.clone().addScaledVector(dir, -len * (lvl ? 0.1 : 0.16) * rnd()), nd, len * [0.66, 0.64, 0.66][lvl] * rr(0.85, 1.12), r * [0.5, 0.56, 0.55][lvl], lvl + 1); }
  };
  grow(V(0, -0.04, 0), V(0.05, 1, 0.02).normalize(), 0.6, 0.075, 0);
  // fill the crown so it reads as one full, lobed dome, each lobe fed by its own twig
  for (const t of tips) { const o = t[0].clone().sub(centre), l = Math.hypot(o.x / 0.6, o.y / 0.52, o.z / 0.6); if (l > 1) t[0].copy(centre).addScaledVector(o, 1 / l); }
  for (let i = 0; i < 46; i++) { const u = 1 - (i + 0.5) / 46 * 1.52, a = i * 2.39996, s = Math.sqrt(1 - u * u), w = 1 + 0.13 * Math.sin(a * 3 + u * 5), T = V(Math.cos(a) * s * 0.58 * w, 1.24 + u * 0.5 * w, Math.sin(a) * s * 0.58 * w); k.tube([[T.x * 0.25, 0.95 + u * 0.12, T.z * 0.25], [T.x * 0.6, mix(0.95, T.y, 0.6), T.z * 0.6], T.toArray()], [0.009, 0.006, 0.002], bark, { m: WOOD, seg: 5, steps: 5 }); tips.push([T, rr(0.13, 0.19)]); }
  for (let i = 0; i < 6; i++) { const a = i * 1.05 + rnd() * 0.4; k.tube([[Math.cos(a) * 0.035, 0.13, Math.sin(a) * 0.035], [Math.cos(a) * 0.085, 0.03, Math.sin(a) * 0.085], [Math.cos(a) * 0.17, -0.03, Math.sin(a) * 0.17]], [0.035, 0.03, 0.01], bark, { m: WOOD, seg: 6 }); }
  const dark = new THREE.Color('#2f5a22'), mid = new THREE.Color('#5d8f34'), hi = new THREE.Color('#a3bd52'), c = new THREE.Color(), per = Math.max(1, Math.round(178 * q));
  let ti = 0; for (const [t, R] of tips) {
    const out = t.clone().sub(centre), tone = ((Math.sin(++ti * 91.7) * 4373.1 % 1 + 1) % 1 - 0.5) * 0.26, depth = clamp(out.length() / 0.55, 0, 1);
    for (let i = 0; i < per; i++) {
      const s = onSphere(), at = t.clone().add(s.clone().multiplyScalar(R * Math.cbrt(rr(0.25, 1)))); at.y = t.y + (at.y - t.y) * 0.8;
      const w = at.clone().sub(centre).normalize(), nrm = s.clone().multiplyScalar(0.62).add(w.multiplyScalar(0.75)).add(V(rnd() - 0.5, rnd() - 0.2, rnd() - 0.5).multiplyScalar(0.5)).normalize();
      const l = clamp(0.32 * depth + 0.3 * (s.y * 0.5 + 0.5) + 0.32 * smooth(0.8, 1.75, at.y) + tone + rr(-0.09, 0.09), 0, 1); c.copy(dark).lerp(mid, smooth(0, 0.6, l)).lerp(hi, smooth(0.6, 1.05, l) * 0.8);
      lv.one(at, nrm, rr(0.03, 0.046) * W, rr(0.0095, 0.0145) * W, c);
    }
  }
  const g = k.mesh(mats); g.add(lv.mesh(mats.leaf)); return g;
}
export function poplar(mats, q = 1, W = 1) {
  reseed(911); const k = new Craft(), lv = new Leaves(), bark = '#8b8172', H = 2.45, env = y => 0.30 * Math.pow(smooth(0.2, 0.95, y), 0.8) * Math.pow(clamp((H + 0.03 - y) / 1.8, 0, 1), 0.72);
  k.tube([[0, -0.05, 0], [0.012, 0.5, 0.01], [-0.012, 1.2, 0], [0.01, H - 0.1, 0]], [0.066, 0.05, 0.036, 0.008], bark, { m: WOOD, seg: 12, steps: 18, knob: 0.04 });
  for (let i = 0; i < 5; i++) { const a = i * 1.26; k.tube([[Math.cos(a) * 0.03, 0.1, Math.sin(a) * 0.03], [Math.cos(a) * 0.075, 0.02, Math.sin(a) * 0.075], [Math.cos(a) * 0.13, -0.03, Math.sin(a) * 0.13]], [0.03, 0.024, 0.008], bark, { m: WOOD, seg: 6 }); }
  const cl = []; for (let i = 0; i < 74; i++) {
    const y = 0.32 + (i / 74) * 1.72, a = i * 2.39996, up = rr(0.3, 0.46), r = env(Math.min(H - 0.06, y + up)) * rr(0.72, 1.0), T = V(Math.cos(a) * r, y + up, Math.sin(a) * r), m = V(Math.cos(a) * r * 0.75, y + up * 0.45, Math.sin(a) * r * 0.75);
    k.tube([[0, y, 0], m.toArray(), T.toArray()], [0.014, 0.009, 0.003], bark, { m: WOOD, seg: 5, steps: 5 }); cl.push([T, a], [m, a]);
  }
  cl.push([V(0, H, 0), 0], [V(0.01, H - 0.12, 0), 2]);
  const dark = new THREE.Color('#33602c'), mid = new THREE.Color('#6b9640'), hi = new THREE.Color('#b3c561'), c = new THREE.Color(), per = Math.max(1, Math.round(118 * q));
  let ti = 0; for (const [t] of cl) { const tone = ((Math.sin(++ti * 91.7) * 4373.1 % 1 + 1) % 1 - 0.5) * 0.28, R = t.y > H - 0.2 ? 0.055 : 0.088;
    for (let i = 0; i < per; i++) { const s = onSphere(), at = t.clone().add(V(s.x * R, s.y * R * 1.75, s.z * R).multiplyScalar(Math.cbrt(rr(0.15, 1)))), w = V(at.x, 0.05, at.z).normalize(), nrm = s.clone().multiplyScalar(0.55).add(w.multiplyScalar(0.85)).add(V(rnd() - 0.5, rnd() - 0.2, rnd() - 0.5).multiplyScalar(0.5)).normalize();
      const l = clamp(0.36 * Math.hypot(at.x, at.z) / 0.28 + 0.32 * (s.y * 0.5 + 0.5) + 0.16 * at.y / H + tone + rr(-0.1, 0.1), 0, 1); c.copy(dark).lerp(mid, smooth(0, 0.55, l)).lerp(hi, smooth(0.55, 1, l) * 0.75); lv.one(at, nrm, rr(0.024, 0.037) * W, rr(0.0085, 0.013) * W, c); } }
  const g = k.mesh(mats); g.add(lv.mesh(mats.leaf)); return g;
}

// ---- kombájn (eleje = +z) ---------------------------------------------------
function wheel(k, r, w, x, z, side) {
  const P = [[0.62, -0.42], [0.72, -0.5], [0.88, -0.48], [0.955, -0.36], [0.965, 0], [0.955, 0.36], [0.88, 0.48], [0.72, 0.5], [0.62, 0.42]].map(([a, b]) => new THREE.Vector2(a * r, b * w)), rot = [0, 0, PI / 2], o = { p: [x, r, z], r: rot };
  k.add(new THREE.LatheGeometry(P, 36), '#2b2b2c', { ...o, m: RUBBER, v: 0 });
  for (let i = 0; i < 20; i++) for (const s of [-1, 1]) { const a = (i + (s > 0 ? 0.5 : 0)) / 20 * PI * 2, g = RBox(w * 0.56, r * 0.085, r * 0.105, 1, r * 0.022); g.rotateY(s * 0.62); g.translate(s * w * 0.225, r * 0.975, 0); g.rotateX(a); k.add(g, '#323130', { p: [x, r, z], m: RUBBER, v: 0.08 }); }
  const D = [[0, 0.1], [0.2, 0.1], [0.24, 0.02], [0.5, -0.04], [0.56, 0.3], [0.66, 0.44], [0.66, 0.36], [0.6, 0.2]].map(([a, b]) => new THREE.Vector2(a * r, b * w)), g = toCreasedNormals(new THREE.LatheGeometry(D, 32), 0.6); g.rotateZ(-side * PI / 2);
  const back = new THREE.CylinderGeometry(r * 0.64, r * 0.64, w * 0.5, 28); back.rotateZ(PI / 2); k.add(back, '#b98a1c', { p: [x - side * w * 0.12, r, z], v: 0 }); k.add(g, '#e2aa28', { p: [x + side * w * 0.06, r, z], v: 0 });
  for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2; k.rod([x + side * w * 0.12, r + Math.cos(a) * r * 0.32, z + Math.sin(a) * r * 0.32], [x + side * w * 0.2, r + Math.cos(a) * r * 0.32, z + Math.sin(a) * r * 0.32], r * 0.035, '#8d8f90', { m: METAL, seg: 6 }); }
  k.rod([x, r, z], [x + side * w * 0.3, r, z], r * 0.11, '#c9942a', { seg: 14 });
}
// külön forgatható kerék a [tárgy, sugár] párral
export function looseWheel(mats, g, r, w, x, z) { const k = new Craft(); wheel(k, r, w, 0, 0, Math.sign(x)); for (const q of k.b.main) q.translate(0, -r, 0); const m = k.mesh(mats); m.position.set(x, r, z); g.add(m); return [m, r]; }
export function combine(mats, paint = '#ece3cd') {
  reseed(77); const k = new Craft(), cream = paint, blue = '#2c4c8c', red = '#b8372a', dark = '#3a3a3b', steel = '#a9adae';
  // hull, stripe, panels
  k.prof([[-0.64, 0.33], [-0.70, 0.47], [-0.62, 0.625], [-0.42, 0.665], [0.15, 0.665], [0.17, 0.30], [0.02, 0.235], [-0.46, 0.235]], 0.45, cream, { round: 0.05, bev: 0.022, v: 0 });
  k.prof([[-0.665, 0.39], [-0.67, 0.45], [0.165, 0.45], [0.165, 0.39]], 0.458, blue, { round: 0.012, bev: 0.004, v: 0 });
  k.prof([[-0.655, 0.365], [-0.66, 0.378], [0.166, 0.378], [0.166, 0.365]], 0.457, '#d9a531', { round: 0.004, bev: 0.002, v: 0 });
  k.box(0.36, 0.12, 0.68, dark, 0, 0.215, -0.2, { bev: 0.02 });
  for (const s of [-1, 1]) {
    for (const [z, y, h] of [[-0.12, 0.555, 0.17], [-0.12, 0.31, 0.1]]) k.box(0.004, h, 0.006, '#8f8874', s * 0.2255, y, z);
    k.box(0.004, 0.005, 0.27, '#8f8874', s * 0.2255, 0.64, 0.015); k.box(0.01, 0.018, 0.04, dark, s * 0.227, 0.52, -0.09, { bev: 0.003 });
    k.box(0.012, 0.13, 0.24, '#2d2e2f', s * 0.223, 0.55, -0.37, { bev: 0.004 }); for (let i = 0; i < 8; i++) k.box(0.01, 0.007, 0.23, '#747879', s * 0.231, 0.497 + i * 0.0152, -0.37, { r: [0, 0, s * 0.5], m: METAL });
    k.box(0.006, 0.026, 0.05, '#c43022', s * 0.13, 0.4, -0.688, { r: [0, 0, 0] }); k.box(0.05, 0.03, 0.012, '#d1382a', s * 0.17, 0.51, -0.69, { bev: 0.004 });
  }
  for (const [y, z] of [[0.6, -0.665], [0.565, -0.678], [0.53, -0.69]]) k.box(0.2, 0.012, 0.012, dark, 0, y, z, { bev: 0.003 });
  // straw hood and trailing straw
  k.prof([[-0.6, 0.36], [-0.74, 0.31], [-0.79, 0.17], [-0.66, 0.2], [-0.54, 0.25]], 0.36, '#47484a', { round: 0.025, v: 0 });
  for (let i = 0; i < 46; i++) { const x = rr(-0.15, 0.15), z = rr(-0.8, -0.68), l = rr(0.03, 0.08); k.rod([x, rr(0.13, 0.2), z], [x + rr(-0.03, 0.03), rr(0.1, 0.13), z - l], 0.0025, '#d6b260', { m: STRAW, seg: 4 }); }
  // grain tank with a heap of wheat
  for (const s of [-1, 1]) { k.box(0.014, 0.115, 0.46, cream, s * 0.225, 0.715, -0.15, { r: [0, 0, -s * 0.38], bev: 0.005 }); k.box(0.47, 0.115, 0.014, cream, 0, 0.715, -0.15 + s * 0.235, { r: [s * 0.38, 0, 0], bev: 0.005 }); }
  { const g = new THREE.SphereGeometry(1, 40, 18, 0, PI * 2, 0, PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) * (0.92 + 0.16 * rnd())); g.computeVertexNormals(); k.add(g, '#d29f3f', { m: STRAW, s: [0.215, 0.105, 0.225], p: [0, 0.695, -0.15], v: 0 }); }
  for (let i = 0; i < 620; i++) { const a = rnd() * PI * 2, r = Math.sqrt(rnd()) * 0.95, x = Math.cos(a) * r, z = Math.sin(a) * r; k.add(new THREE.OctahedronGeometry(0.0062, 0), ['#e0b257', '#c98f35', '#ecc675'][i % 3], { p: [x * 0.215, 0.697 + 0.105 * Math.sqrt(Math.max(0, 1 - r * r)), z * 0.225 - 0.15], s: [0.7, 0.7, 1.5], r: [rnd() * 3, rnd() * 3, 0], m: STRAW }); }
  // cab
  k.box(0.46, 0.022, 0.36, dark, 0, 0.44, 0.31, { bev: 0.005 }); k.prof([[0.16, 0.45], [0.16, 0.51], [0.46, 0.51], [0.49, 0.45]], 0.34, cream, { round: 0.015, v: 0 });
  const pil = [[0.175, 0.185], [0.475, 0.415]]; for (const s of [-1, 1]) { for (const [a, b] of pil) k.rod([s * 0.158, 0.5, a], [s * 0.15, 0.795, b], 0.0085, dark); k.rod([s * 0.158, 0.51, 0.31], [s * 0.15, 0.795, 0.295], 0.006, dark); }
  for (const s of [-1, 1]) k.prof([[0.18, 0.51], [0.19, 0.79], [0.413, 0.79], [0.473, 0.51]], 0.006, '#fff', { to: 'glass', x: s * 0.155, round: 0.01, bev: 0.001 });
  { const h = Math.hypot(0.28, 0.06); k.box(0.3, h, 0.006, '#fff', 0, 0.65, 0.445, { to: 'glass', r: [-0.211, 0, 0] }); k.box(0.3, 0.28, 0.006, '#fff', 0, 0.65, 0.182, { to: 'glass' }); }
  k.prof([[0.13, 0.792], [0.15, 0.838], [0.42, 0.846], [0.475, 0.815], [0.47, 0.792]], 0.37, blue, { round: 0.022, bev: 0.014, v: 0 });
  k.box(0.13, 0.03, 0.12, '#2b2b2d', 0, 0.545, 0.25, { bev: 0.012 }); k.box(0.13, 0.13, 0.03, '#2b2b2d', 0, 0.605, 0.2, { bev: 0.012, r: [-0.12, 0, 0] });
  k.prof([[0.23, 0.56], [0.215, 0.66], [0.25, 0.685], [0.285, 0.66], [0.285, 0.56]], 0.085, '#456a9c', { round: 0.02 }); k.ball(0.036, '#d6a07c', 0, 0.722, 0.25, { v: 0 }); k.rod([0, 0.738, 0.25], [0, 0.746, 0.25], 0.056, '#d8b769', { m: STRAW, seg: 20 }); k.rod([0, 0.742, 0.25], [0, 0.768, 0.25], 0.034, '#d8b769', { m: STRAW, r2: 0.03, seg: 16 });
  for (const s of [-1, 1]) k.tube([[s * 0.045, 0.655, 0.255], [s * 0.065, 0.615, 0.3], [s * 0.028, 0.612, 0.36]], [0.014, 0.012, 0.01], '#456a9c', { seg: 7 });
  k.add(new THREE.TorusGeometry(0.036, 0.0045, 8, 22), '#222', { p: [0, 0.608, 0.37], r: [-0.9, 0, 0] }); k.rod([0, 0.52, 0.41], [0, 0.606, 0.371], 0.007, '#222');
  for (const x of [-0.135, -0.09, 0.09, 0.135]) { k.rod([x, 0.822, 0.455], [x, 0.819, 0.482], 0.014, '#d5d6d2', { m: METAL, seg: 14 }); k.rod([x, 0.819, 0.478], [x, 0.8185, 0.484], 0.012, '#fff3cf', { to: 'glow', seg: 14 }); }
  k.rod([0.11, 0.84, 0.2], [0.11, 0.872, 0.2], 0.014, '#e88a22', { seg: 12 });
  for (const s of [-1, 1]) { k.tube([[s * 0.17, 0.79, 0.44], [s * 0.235, 0.785, 0.475], [s * 0.245, 0.745, 0.48]], [0.0035, 0.0035], dark, { seg: 6 }); k.box(0.042, 0.075, 0.012, dark, s * 0.247, 0.71, 0.48, { bev: 0.005 }); k.box(0.034, 0.064, 0.003, '#b9c6cb', s * 0.247, 0.71, 0.473, { m: METAL }); }
  // ladder and handrails
  for (const z of [0.35, 0.46]) { k.rod([0.225, 0.44, z], [0.3, 0.13, z], 0.006, steel, { m: METAL }); k.rod([0.215, 0.45, z], [0.215, 0.6, z], 0.005, '#d9a531'); }
  for (let i = 0; i < 4; i++) k.box(0.035, 0.007, 0.115, steel, 0.234 + i * 0.019, 0.395 - i * 0.078, 0.405, { m: METAL }); k.rod([0.215, 0.6, 0.35], [0.215, 0.6, 0.46], 0.005, '#d9a531');
  // unloading auger, exhaust
  k.tube([[-0.2, 0.62, 0.08], [-0.255, 0.7, 0.07], [-0.262, 0.735, 0.0], [-0.262, 0.735, -0.3], [-0.262, 0.735, -0.86]], [0.034, 0.034, 0.034, 0.034], blue, { seg: 18, steps: 30, v: 0 }); k.rod([-0.262, 0.735, -0.85], [-0.262, 0.705, -0.92], 0.04, '#262627', { m: RUBBER, seg: 16 }); for (const z of [-0.1, -0.5]) k.rod([-0.262, 0.735, z - 0.012], [-0.262, 0.735, z + 0.012], 0.038, '#1f3868', { seg: 18 }); k.box(0.07, 0.03, 0.02, dark, -0.235, 0.695, -0.52);
  k.rod([0.15, 0.64, -0.5], [0.15, 0.79, -0.5], 0.014, '#5b5550', { m: METAL }); k.tube([[0.15, 0.785, -0.5], [0.15, 0.815, -0.505], [0.15, 0.83, -0.535]], [0.0145, 0.014], '#5b5550', { m: METAL, seg: 12 });
  // feeder house
  k.prof([[0.2, 0.42], [0.5, 0.235], [0.56, 0.21], [0.56, 0.08], [0.44, 0.08], [0.1, 0.27]], 0.23, cream, { round: 0.02, v: 0 }); for (const s of [-1, 1]) k.rod([s * 0.13, 0.22, 0.16], [s * 0.13, 0.12, 0.47], 0.011, steel, { m: METAL });
  // header
  const W = 1.26; k.box(W, 0.2, 0.016, red, 0, 0.17, 0.565, { bev: 0.005, v: 0 }); k.box(W, 0.024, 0.03, '#8e2a20', 0, 0.275, 0.565, { bev: 0.008, v: 0 }); k.box(W, 0.012, 0.25, '#8b8d8c', 0, 0.062, 0.68, { m: METAL, bev: 0.003 });
  for (const s of [-1, 1]) { k.prof([[0.55, 0.05], [0.55, 0.285], [0.64, 0.28], [0.8, 0.14], [0.99, 0.055], [0.99, 0.035]], 0.026, red, { x: s * W / 2, round: 0.02, bev: 0.007, v: 0 }); k.box(0.008, 0.045, 0.045, '#f1ead7', s * (W / 2 + 0.0135), 0.2, 0.61, { bev: 0.002 }); k.rod([s * (W / 2 - 0.03), 0.28, 0.575], [s * (W / 2 - 0.03), 0.3, 0.75], 0.012, red); k.rod([s * (W / 2 - 0.05), 0.24, 0.575], [s * (W / 2 - 0.04), 0.285, 0.7], 0.008, steel, { m: METAL }); }
  k.rod([-W / 2, 0.14, 0.64], [W / 2, 0.14, 0.64], 0.03, '#96999a', { m: METAL, seg: 16 });
  for (const s of [-1, 1]) { const pos = [], idx = [], n = 96; for (let i = 0; i <= n; i++) { const t = i / n, x = s * (0.09 + t * (W / 2 - 0.1)), a = s * t * PI * 2 * 4.5; for (const r of [0.03, 0.062]) pos.push(x, 0.14 + Math.cos(a) * r, 0.64 + Math.sin(a) * r); if (i < n) { const q = i * 2; idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2, q, q + 2, q + 1, q + 1, q + 2, q + 3); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); const f = g.toNonIndexed(); f.computeVertexNormals(); k.add(f, '#b9bcbc', { m: METAL, v: 0 }); }
  for (let i = 0; i < 30; i++) { const x = -W / 2 + 0.035 + i * (W - 0.07) / 29; k.add(new THREE.ConeGeometry(0.0085, 0.065, 6), '#c8cbca', { p: [x, 0.062, 0.835], r: [PI / 2, 0, 0], m: METAL }); } k.box(W - 0.03, 0.01, 0.024, '#6d6f70', 0, 0.064, 0.806, { m: METAL });
  k.rod([-0.28, 0.225, 0.12], [0.28, 0.225, 0.12], 0.04, dark); k.rod([-0.22, 0.135, -0.5], [0.22, 0.135, -0.5], 0.025, dark);
  const g = k.mesh(mats), r = new Craft(); g.userData.wheels = [[0.225, 0.155, 0.315, 0.12], [0.225, 0.155, -0.315, 0.12], [0.135, 0.1, 0.235, -0.5], [0.135, 0.1, -0.235, -0.5]].map(w => looseWheel(mats, g, ...w));      // a motolla a saját tengelyén forog
  r.rod([-W / 2 + 0.03, 0, 0], [W / 2 - 0.03, 0, 0], 0.013, '#d9a531', { seg: 12 });
  for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2, y = Math.sin(a) * 0.135, z = Math.cos(a) * 0.135; r.rod([-W / 2 + 0.035, y, z], [W / 2 - 0.035, y, z], 0.0085, '#e2b03a', { v: 0.03 }); for (const x of [-W / 2 + 0.05, -0.2, 0.2, W / 2 - 0.05]) r.rod([x, 0, 0], [x, y, z], 0.006, '#d9a531'); for (let q = 0; q < 22; q++) { const x = -W / 2 + 0.07 + q * (W - 0.14) / 21; r.rod([x, y, z], [x, y - 0.052, z - 0.012], 0.0022, '#6b6c6c', { m: METAL, seg: 4 }); } }
  const reel = r.mesh(mats); reel.position.set(0, 0.3, 0.775); g.add(reel); g.userData.reel = reel; return g;
}

// ---- istálló (3,3 hosszú, eleje = +z) --------------------------------------------------------
export function barn(mats, far = false) {
  reseed(1885); const k = new Craft(), L = 3.3, D = 1.36, wall = 0.68, rise = 0.84, wash = '#efe8d8', oak = '#7d5b3e', oak2 = '#93704d', trim = '#355b8c', iron = '#36332f';
  k.box(L, wall, D, wash, 0, wall / 2, 0, { m: PLASTER, bev: 0.03, seg: 3, v: 0, grad: [0.02, 0.36, 0.72, 1] });
  // rubble plinth
  const stones = ['#a59b8a', '#8f877a', '#b7ab95', '#9a8f7e', '#7f796e'];
  const run = (len, put) => { for (let row = 0; row < 2; row++) { let u = -len / 2 - rnd() * 0.05; while (u < len / 2) { const w = Math.min(rr(0.09, 0.19), len / 2 - u + 0.03); if (w < 0.05) break; put(u + w / 2, 0.035 + row * 0.075, w * 1.03, rr(0.076, 0.09)); u += w; } } };
  for (const s of [-1, 1]) { run(L, (u, y, w, h) => { if (s > 0 && Math.abs(u) < 0.44) return; k.stone(w, h, 0.075, stones[rnd() * 5 | 0], u, y, s * D / 2); }); run(D, (u, y, w, h) => k.stone(0.075, h, w, stones[rnd() * 5 | 0], s * L / 2, y, u)); }
  // gables: weathered vertical boards
  const half = D / 2, sl = z => wall + rise * (1 - Math.abs(z) / (half + 0.13)) - 0.05;
  for (const s of [-1, 1]) { const n = 15; for (let i = 0; i < n; i++) { const a = -half + D * i / n + 0.002, b = -half + D * (i + 1) / n - 0.004, m = (a + b) / 2; const top = a < 0 && b > 0 ? [[b, sl(b)], [0, sl(0)], [a, sl(a)]] : [[b, sl(b)], [a, sl(a)]]; k.prof([[a, wall - 0.03 - rnd() * 0.02], [b, wall - 0.03 - rnd() * 0.02], ...top], 0.035, rnd() < 0.5 ? oak : oak2, { x: s * (L / 2 - 0.012 + rnd() * 0.006), m: WOOD, v: 0.16, round: 0.003, bev: 0.004 }); }
    k.box(0.05, 0.05, D + 0.05, oak, s * (L / 2 - 0.004), wall - 0.03, 0, { m: WOOD }); k.box(0.03, 0.26, 0.24, '#5c4431', s * (L / 2 + 0.008), wall + 0.33, 0, { m: WOOD }); for (const y of [0.24, 0.42]) k.box(0.014, 0.022, 0.24, iron, s * (L / 2 + 0.026), wall + y, 0, { m: METAL }); k.box(0.06, 0.05, 0.05, oak, s * (L / 2 + 0.16), wall + rise - 0.12, 0, { m: WOOD }); }
  // roof: deck, rafters, then every clay tile on its own
  const over = 0.15, hd = half + 0.13, S = Math.hypot(hd, rise), ang = Math.atan2(rise, hd), RL = L + over * 2, sag = x => -0.022 * (1 - (2 * x / RL) ** 2) + 0.006 * Math.sin(x * 4.1);
  for (const s of [-1, 1]) { k.box(RL - 0.05, 0.022, S - 0.02, '#5f4632', 0, wall + rise / 2 - 0.035, s * hd / 2, { r: [s * ang, 0, 0], m: WOOD }); for (let i = 0; i < 13; i++) k.box(0.05, 0.05, 0.24, oak, -L / 2 + 0.06 + i * (L - 0.12) / 12, wall + 0.045, s * (hd - 0.09), { r: [s * ang, 0, 0], m: WOOD, v: 0.12 }); }
  const TW = 0.107, TL = 0.165, cols = Math.round(RL / TW), rows = 10, tw = RL / cols, sh = new THREE.Shape(); sh.moveTo(-TW * 0.485, TL * 0.5); sh.lineTo(-TW * 0.485, -TL * 0.3); sh.quadraticCurveTo(-TW * 0.44, -TL * 0.5, 0, -TL * 0.5); sh.quadraticCurveTo(TW * 0.44, -TL * 0.5, TW * 0.485, -TL * 0.3); sh.lineTo(TW * 0.485, TL * 0.5); sh.closePath();
  const tile = new THREE.ExtrudeGeometry(sh, { depth: 0.011, bevelEnabled: true, bevelSize: 0.0025, bevelThickness: 0.0025, bevelOffset: -0.0025, bevelSegments: 1, curveSegments: 3 }); { const p = tile.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) - 2.4 * p.getX(i) ** 2); } const T = far ? new THREE.BoxGeometry(TW * 0.97, TL, 0.014) : toCreasedNormals(tile, 0.8), clay = ['#b4583a', '#a84d33', '#c06a46', '#98452f', '#bb6240', '#a65a40', '#8c4a38'];
  for (const s of [-1, 1]) for (let r = 0; r < rows; r++) for (let c = 0; c < cols + (r % 2); c++) {
    const x = -RL / 2 + (c + (r % 2 ? 0 : 0.5)) * tw, t = (r + 0.42) / rows, y = wall + rise * (1 - t) + sag(x) + 0.012, z = s * hd * t, e = new THREE.Quaternion().setFromEuler(new THREE.Euler(-(PI / 2 - ang) + 0.085, s > 0 ? 0 : PI, rr(-0.025, 0.025), 'YXZ'));
    const moss = s < 0 || r > 7 ? rnd() < 0.10 : rnd() < 0.03; k.add(T, moss ? '#83784a' : clay[rnd() * 7 | 0], { p: [x, y + 0.004 + rnd() * 0.002, z], q: e, m: CLAY, v: 0.1, hue: 0.012 });
  }
  for (let i = 0, n = 25; i < n; i++) { const x = -RL / 2 + (i + 0.5) * RL / n, g = new THREE.CylinderGeometry(0.052, 0.045, RL / n * 1.18, 14, 1, false, 0, PI); g.rotateZ(PI / 2); g.rotateX(0); k.add(g, clay[rnd() * 7 | 0], { p: [x, wall + rise + sag(x) + 0.004, 0], r: [-PI / 2 * 0, 0, rr(-0.02, 0.03)], m: CLAY, v: 0.1 }); }
  for (const s of [-1, 1]) for (const q of [-1, 1]) k.box(0.028, 0.075, S + 0.03, oak, s * (RL / 2 - 0.012), wall + rise / 2 - 0.045, q * hd / 2, { r: [q * ang, 0, 0], m: WOOD });
  // big doors, one ajar
  const F = D / 2; k.box(0.84, 0.6, 0.02, '#1d1712', 0, 0.3, F + 0.004); for (const s of [-1, 1]) k.box(0.06, 0.64, 0.075, oak, s * 0.44, 0.32, F + 0.018, { m: WOOD }); k.box(0.98, 0.075, 0.085, oak, 0, 0.64, F + 0.02, { m: WOOD });
  for (const s of [-1, 1]) { const door = new Craft(); for (let i = 0; i < 5; i++) door.box(0.079, 0.565, 0.022, i % 2 ? '#3a6494' : trim, 0.04 + i * 0.081, 0, 0, { m: WOOD, v: 0.1, bev: 0.004 }); for (const y of [-0.21, 0.21]) { door.box(0.4, 0.05, 0.016, '#2f527f', 0.202, y, 0.018, { m: WOOD }); door.box(0.24, 0.018, 0.008, iron, 0.12, y, 0.029, { m: METAL }); door.rod([-0.002, y - 0.025, 0.02], [-0.002, y + 0.025, 0.02], 0.01, iron, { m: METAL }); } door.box(0.5, 0.046, 0.014, '#2f527f', 0.202, 0, 0.018, { m: WOOD, r: [0, 0, 0.78] }); door.rod([0.375, -0.03, 0.03], [0.375, 0.05, 0.03], 0.007, iron, { m: METAL });
    const mt = new THREE.Matrix4().makeTranslation(s * 0.41, 0.3, F + 0.03).multiply(new THREE.Matrix4().makeRotationY(s < 0 ? -0.62 : 0)).multiply(new THREE.Matrix4().makeScale(s < 0 ? 1 : -1, 1, 1)); for (const g of door.b.main) { g.applyMatrix4(mt); if (s > 0) for (const a of Object.values(g.attributes)) for (let i = 0; i < a.count; i += 3) for (let c = 0; c < a.itemSize; c++) { const t = a.array[i * a.itemSize + c]; a.array[i * a.itemSize + c] = a.array[(i + 1) * a.itemSize + c]; a.array[(i + 1) * a.itemSize + c] = t; } k.b.main.push(g); } }
  // windows with shutters
  const win = (x, z, ry) => { const c = Math.cos(ry), sn = Math.sin(ry), at = (u, y, v) => [x + u * c + v * sn, y, z - u * sn + v * c], bx = (w, h, d, col, u, y, v, o) => { const p = at(u, y, v); k.box(w, h, d, col, ...p, { r: [0, ry, 0], m: WOOD, ...o }); };
    bx(0.23, 0.23, 0.012, '#2d3d47', 0, 0.42, 0.004, { to: 'glow' }); for (const u of [-0.122, 0.122]) bx(0.026, 0.27, 0.035, '#e8dfca', u, 0.42, 0.012); for (const y of [0.298, 0.542]) bx(0.27, 0.026, 0.035, '#e8dfca', 0, y, 0.012); bx(0.013, 0.23, 0.02, '#e8dfca', 0, 0.42, 0.012); bx(0.23, 0.013, 0.02, '#e8dfca', 0, 0.42, 0.012); bx(0.32, 0.026, 0.075, '#cfc2a8', 0, 0.277, 0.03, { m: STONE });
    for (const s of [-1, 1]) { for (let i = 0; i < 3; i++) bx(0.04, 0.26, 0.014, trim, s * (0.163 + i * 0.041), 0.42, 0.016, { v: 0.1 }); for (const y of [0.34, 0.5]) bx(0.12, 0.024, 0.01, '#2f527f', s * 0.204, y, 0.027); } };
  win(-1.05, F, 0); win(1.05, F, 0); win(L / 2, 0, PI / 2); win(-L / 2, 0, -PI / 2);
  // gutter, lantern, ladder, bales, barrel
  { const g = new THREE.CylinderGeometry(0.03, 0.03, RL, 14, 1, true, PI / 2, PI); g.rotateZ(PI / 2); g.rotateX(PI); k.rod([-RL / 2, wall - 0.038, hd + 0.03], [RL / 2, wall - 0.038, hd + 0.03], 0.02, '#8a7f70', { m: METAL, seg: 14 }); k.tube([[L / 2 - 0.04, wall - 0.05, hd + 0.03], [L / 2 - 0.04, wall - 0.11, hd - 0.02], [L / 2 - 0.04, wall - 0.17, F + 0.025], [L / 2 - 0.04, 0.03, F + 0.025]], [0.014, 0.014], '#8a7f70', { m: METAL, seg: 10, steps: 24 }); }
  k.tube([[0.6, 0.6, F], [0.6, 0.63, F + 0.06], [0.6, 0.59, F + 0.1]], [0.006, 0.006], iron, { m: METAL }); k.rod([0.6, 0.5, F + 0.1], [0.6, 0.57, F + 0.1], 0.024, '#ffd58a', { to: 'glow', seg: 8 }); k.add(new THREE.ConeGeometry(0.04, 0.032, 8), iron, { p: [0.6, 0.585, F + 0.1], m: METAL }); k.rod([0.6, 0.49, F + 0.1], [0.6, 0.5, F + 0.1], 0.03, iron, { m: METAL, seg: 8 });
  for (const x of [1.43, 1.58]) k.rod([x, 0, F + 0.27], [x, 0.6, F + 0.05], 0.012, oak2, { m: WOOD }); for (let i = 0; i < 6; i++) { const t = (i + 0.7) / 6.5; k.rod([1.43, 0.6 * t, F + 0.27 - 0.22 * t], [1.58, 0.6 * t, F + 0.27 - 0.22 * t], 0.008, oak2, { m: WOOD, seg: 7 }); }
  const bale = (x, y, z, ry) => { k.box(0.34, 0.17, 0.19, '#cfa958', x, y, z, { r: [0, ry, 0], m: STRAW, bev: 0.03, seg: 3, v: 0.08 }); const c = Math.cos(ry), s = Math.sin(ry); for (const u of [-0.08, 0.08]) k.box(0.007, 0.176, 0.196, '#7d5a32', x + u * c, y, z - u * s, { r: [0, ry, 0], bev: 0.03 }); for (let i = 0; i < 70; i++) { const u = rr(-0.17, 0.17), v = rr(-0.1, 0.1), h = rr(-0.08, 0.09), p = [x + u * c + v * s, y + h, z - u * s + v * c]; const d = onSphere().multiplyScalar(0.03); k.rod(p, [p[0] + d.x + Math.sign(v) * s * 0.02, p[1] + d.y, p[2] + d.z + Math.sign(v) * c * 0.02], 0.0022, i % 2 ? '#e0bd6c' : '#b98f42', { m: STRAW, seg: 3 }); } };
  bale(-1.43, 0.085, F + 0.2, 0.08); bale(-1.40, 0.255, F + 0.19, -0.16); bale(-1.08, 0.085, F + 0.24, 0.42);
  { const P = [[0, 0], [0.085, 0], [0.1, 0.07], [0.106, 0.125], [0.1, 0.18], [0.086, 0.25], [0.076, 0.25], [0.074, 0.22], [0, 0.22]].map(p => new THREE.Vector2(...p)); k.add(toCreasedNormals(new THREE.LatheGeometry(P, 24), 0.7), oak2, { p: [0.78, 0, F + 0.16], m: WOOD }); for (const [y, r] of [[0.045, 0.098], [0.2, 0.0985]]) k.rod([0.78, y, F + 0.16], [0.78, y + 0.018, F + 0.16], r + 0.004, iron, { m: METAL, seg: 24 }); }
  // weather vane
  k.rod([1.2, wall + rise, 0], [1.2, wall + rise + 0.3, 0], 0.01, iron, { m: METAL }); k.rod([1.08, wall + rise + 0.21, 0], [1.34, wall + rise + 0.21, 0], 0.008, iron, { m: METAL }); k.add(new THREE.ConeGeometry(0.018, 0.05, 8), iron, { p: [1.36, wall + rise + 0.21, 0], r: [0, 0, -PI / 2], m: METAL }); k.box(0.06, 0.05, 0.006, iron, 1.09, wall + rise + 0.21, 0, { m: METAL }); k.ball(0.013, '#b98a3a', 1.2, wall + rise + 0.3, 0, { m: METAL });
  return k.mesh(mats);
}

// ---- gyaloghíd (z irányú, 2,5 hosszú) -------------------------------------------------------
export function bridge(mats) {
  reseed(303); const k = new Craft(), L = 2.5, W = 0.62, H = 0.27, y = t => 0.07 + H * (1 - t * t), wood = ['#9a7751', '#8b6946', '#a58560', '#7f6143'], post = '#6f5238';
  const arc = (a, b, off, th, n = 18) => { const u = [], d = []; for (let i = 0; i <= n; i++) { const t = mix(a, b, i / n); u.push([t * L / 2, y(t) + off]); d.unshift([t * L / 2, y(t) + off - th]); } return [...u, ...d]; };
  for (const s of [-1, 1]) k.prof(arc(-1, 1, -0.012, 0.085), 0.062, post, { x: s * (W / 2 - 0.09), m: WOOD, round: 0.004, bev: 0.006 });
  const n = 25; for (let i = 0; i < n; i++) { const t = (i + 0.5) / n * 2 - 1, a = Math.atan2(2 * H * t, L / 2); k.box(W + rr(-0.03, 0.035), 0.034, L / n * 0.9, wood[rnd() * 4 | 0], rr(-0.012, 0.012), y(t) + 0.006 + rr(-0.003, 0.004), t * L / 2, { r: [a + rr(-0.02, 0.02), rr(-0.018, 0.018), rr(-0.008, 0.008)], m: WOOD, v: 0.14, bev: 0.007 }); for (const s of [-1, 1]) for (const q of [-1, 1]) k.ball(0.0055, '#4b443d', s * (W / 2 - 0.09), y(t) + 0.0255, t * L / 2 + q * 0.02, { m: METAL, seg: 6, seg2: 4 }); }
  const T = [-0.96, -0.5, 0, 0.5, 0.96], curve = z => y(z / (L / 2));
  for (const s of [-1, 1]) { const x = s * (W / 2 - 0.018); for (const t of T) { k.box(0.055, 0.44, 0.055, post, x, y(t) + 0.15, t * L / 2, { r: [0, rr(-0.05, 0.05), rr(-0.02, 0.02)], m: WOOD, v: 0.1 }); k.add(new THREE.ConeGeometry(0.044, 0.03, 4), post, { p: [x, y(t) + 0.383, t * L / 2], r: [0, PI / 4, 0], m: WOOD }); for (const q of [-1, 1]) k.rod([x + s * 0.026, y(t) - 0.03, t * L / 2 + q * 0.012], [x + s * 0.034, y(t) - 0.03, t * L / 2 + q * 0.012], 0.007, '#4b443d', { m: METAL, seg: 6 }); }
    k.prof(arc(-1.0, 1.0, 0.335, 0.036), 0.05, '#8b6946', { curve, x, m: WOOD, round: 0.004, bev: 0.008 }); k.prof(arc(-0.97, 0.97, 0.195, 0.026), 0.022, '#93704b', { curve, x: x + s * 0.012, m: WOOD, round: 0.003, bev: 0.004 });
    for (let i = 0; i < 4; i++) { const a = i < 2 ? T[i] : T[i + 1], b = i < 2 ? T[i + 1] : T[i]; k.rod([x, y(a) + 0.03, a * L / 2], [x, y(b) + 0.18, b * L / 2], 0.011, '#7f6143', { m: WOOD, seg: 7 }); } }
  const st = ['#a39a8a', '#8d867a', '#b3a894', '#7d776d']; for (const e of [-1, 1]) for (let r = 0; r < 3; r++) for (let i = 0; i < 5; i++) k.stone(rr(0.15, 0.2), 0.105, rr(0.16, 0.24), st[rnd() * 4 | 0], -0.33 + i * 0.165 + (r % 2) * 0.05 - 0.02, 0.0 - r * 0.09, e * (L / 2 - 0.02 - r * 0.045 + rr(-0.02, 0.02)));
  for (const e of [-1, 1]) for (let i = 0; i < 7; i++) { const w = rr(0.06, 0.15); k.stone(w, w * 0.7, w, st[rnd() * 4 | 0], rr(-0.55, 0.55), -0.12 - rnd() * 0.08, e * rr(0.75, 1.02)); }
  return k.mesh(mats);
}

// az istálló távolról: ugyanaz a forma és szín néhány száz háromszögből
export function barnFar(mats) {
  reseed(1885); const k = new Craft(), L = 3.3, D = 1.36, wall = 0.68, rise = 0.84, half = D / 2, F = half, hd = half + 0.13, S = Math.hypot(hd, rise), ang = Math.atan2(rise, hd), RL = L + 0.3, B = (w, h, d, c, x, y, z, m, o = {}) => k.add(new THREE.BoxGeometry(w, h, d), c, { p: [x, y, z], m, v: 0, ...o }), oak = '#7d5b3e', trim = '#355b8c';
  B(L, wall, D, '#efe8d8', 0, wall / 2, 0, PLASTER, { grad: [0.02, 0.36, 0.72, 1] }); B(L + 0.05, 0.13, D + 0.05, '#968c7d', 0, 0.065, 0, STONE);
  for (const s of [-1, 1]) { const g = new THREE.BufferGeometry(), x = s * (L / 2 + 0.008), T = [[x, wall - 0.03, half], [x, wall - 0.03, -half], [x, wall + rise - 0.06, 0]]; if (s < 0) T.reverse(); g.setAttribute('position', new THREE.Float32BufferAttribute(T.flat(), 3)); g.computeVertexNormals(); k.add(g, '#87664a', { m: WOOD, v: 0 }); B(RL, 0.032, S, '#b4583a', 0, wall + rise / 2 - 0.018, s * hd / 2, 13, { r: [s * ang, 0, 0] }); for (const q of [-1, 1]) B(0.028, 0.075, S + 0.03, oak, s * (RL / 2 - 0.012), wall + rise / 2 - 0.05, q * hd / 2, WOOD, { r: [q * ang, 0, 0] }); B(0.012, 0.26, 0.24, '#5c4431', x + s * 0.004, wall + 0.33, 0, WOOD); }
  B(RL, 0.05, 0.085, '#ad5438', 0, wall + rise + 0.012, 0, CLAY); B(RL, 0.03, 0.035, '#8a7f70', 0, wall - 0.038, hd + 0.03, METAL);
  B(0.84, 0.6, 0.012, '#1d1712', 0, 0.3, F + 0.006, PAINT); for (const s of [-1, 1]) B(0.06, 0.64, 0.06, oak, s * 0.44, 0.32, F + 0.02, WOOD); B(0.98, 0.075, 0.07, oak, 0, 0.64, F + 0.02, WOOD); B(0.41, 0.565, 0.025, trim, 0.205, 0.3, F + 0.03, WOOD); B(0.41, 0.565, 0.025, trim, -0.41 + 0.205 * Math.cos(0.62), 0.3, F + 0.03 + 0.205 * Math.sin(0.62), WOOD, { r: [0, -0.62, 0] });
  for (const [x, z, a] of [[-1.05, F, 0], [1.05, F, 0], [L / 2, 0, PI / 2], [-L / 2, 0, -PI / 2]]) { const c = Math.cos(a), s = Math.sin(a), W = (w, h, d, col, u, v, m, o) => B(w, h, d, col, x + u * c + v * s, 0.42, z - u * s + v * c, m, { r: [0, a, 0], ...o }); W(0.27, 0.27, 0.02, '#e8dfca', 0, 0.01, WOOD); W(0.21, 0.21, 0.012, '#2d3d47', 0, 0.02, PAINT); for (const q of [-1, 1]) W(0.123, 0.26, 0.016, trim, q * 0.204, 0.014, WOOD); }
  for (const [x, y, z, a] of [[-1.43, 0.085, F + 0.2, 0.08], [-1.4, 0.255, F + 0.19, -0.16], [-1.08, 0.085, F + 0.24, 0.42]]) B(0.34, 0.17, 0.19, '#cfa958', x, y, z, STRAW, { r: [0, a, 0] }); return k.mesh(mats);
}
