// A makett maga: domborzat, metszett földrétegek, víz, fű, fák, táblák, felhők, csapadék, fények.
import * as THREE from 'three';
import { L } from './i18n.js';
import { edge, owned, N, HALF, inMap, toTile, WATER_Y, height, waterField, roadMask, noise, hash, clamp, lerp, smooth, idx, tileX, BRIDGE, LAND, map, streamInfo } from './map.js';
import { BUILDINGS } from './data.js';
import { Plots } from './plots.js';
import { Kit, U, mats, mesh, matGlow, matBody, reseed, rnd } from './kit.js';
import { building, pickLod, warmUp } from './models.js';
import { bridge, NOISE } from './makett/craft.js';
import { Forest, LEVEL } from './makett/pool.js';
import { Turf, Meadow, MAP, X, mapTex, groundMaterial, earthMaterial, tableMaterial } from './makett/turf.js';
import { Fields } from './makett/fields.js';

const col = h => new THREE.Color(h);
const WHITE = col('#8cc4f0');             // a vízben tükröződő ég
const H = THREE.DataUtils.toHalfFloat;

// évszakok hangulata
const LOOK = [
  { bg: ['#c3cdc6', '#e2d3c1'], ga: '#83984a', gb: '#55702f', la: '#98bb52', lb: '#8fb24e', leaf: 0.94, bloom: 1, snow: 0 },
  { bg: ['#b9c6c6', '#d9cdb8'], ga: '#8a9646', gb: '#5a712e', la: '#8fb24e', lb: '#8fb24e', leaf: 1, bloom: 0, snow: 0 },
  { bg: ['#c8bfb1', '#d9c0a3'], ga: '#a5954b', gb: '#75743a', la: '#f0b04a', lb: '#d9763a', leaf: 0.8, bloom: 0, snow: 0 },
  { bg: ['#c5ccd7', '#cfd2da'], ga: '#a09c70', gb: '#82865f', la: '#a5683a', lb: '#8a5a38', leaf: 0.0, bloom: 0, snow: 1 },
];
const LEAF0 = col('#8fb24e');             // a levelek nyári alapszíne; a többi évszak ehhez képest színez
// napszakok: idő, magasság, irány, napfény színe és ereje, ég, talaj, környezeti fény, éjszaka mértéke
const SKY = [                             // a fényerők a filmes színkezeléshez igazodnak
  [0.00, 0.40, -1.15, '#ffd3a2', 4.09, '#c3d3f2', '#a08a6e', 0.53, 0],
  [0.20, 0.84, -0.75, '#ffeccd', 4.62, '#c9dcfa', '#a3926f', 0.57, 0],
  [0.48, 0.90, 0.35, '#ffe9c9', 4.62, '#c9dcfa', '#a3926f', 0.57, 0],
  [0.66, 0.44, 0.95, '#ffc58a', 4.62, '#c9c6ea', '#96785e', 0.5, 0],
  [0.75, 0.21, 1.2, '#ff9c5e', 4.75, '#a99ad8', '#7a5660', 0.48, 0.18],
  [0.80, 0.16, 1.28, '#ff8a66', 2.51, '#8580cc', '#574a66', 0.48, 0.6],
  [0.85, 0.55, 0.6, '#93aaff', 1.91, '#5569c0', '#2a3058', 0.41, 1],
  [0.94, 0.55, -0.5, '#93aaff', 1.91, '#5569c0', '#2a3058', 0.41, 1],
  [1.00, 0.40, -1.15, '#ffd3a2', 4.09, '#c3d3f2', '#a08a6e', 0.53, 0],
];

export class World {
  constructor(scene, sim, q) {
    this.scene = scene; this.sim = sim; this.q = q;
    this.tod = 0.1; this.todMode = 'auto'; this.night = 0; this.cloudy = 0; this.rainAmt = 0; this.snowAmt = 0; this.dark = 0;
    this.lod = LEVEL[q.lod || 'opt']; this.sunAt = { x: 0, z: 0, r: 21 }; this.fr = new THREE.Frustum(); this.pv = new THREE.Matrix4(); this.look = { ...this.lookNow(), first: true };
    this.lights(); this.backdrop(); this.dataMap(); this.terrain(); this.skirt(); this.water(); this.plinth(); this.bridge();
    this.turf = new Turf(scene); this.turf.area(-HALF, HALF, -HALF, HALF); this.meadow = new Meadow(scene, matBody); this.forest = new Forest(scene); this.refreshTrees(); this.sky(); this.fieldsInit();
    this.buildings = new Map();
    for (const b of sim.buildings) this.addBuilding(b, true);
    this.warm = warmUp(); this.warmT = 4; scene.add(this.warm); this.plots = new Plots(this); this.applySeason(1);
    sim.on('buildingNew', ({ b, quiet }) => this.addBuilding(b, quiet)).on('buildingGone', b => this.dropBuilding(b)).on('buildingDone', b => this.finish(b));
    const road = () => this.dirtyRoad = this.dirtyGrass = true; sim.on('road', road).on('roadNew', road); if (sim.roads.size || sim.roadJobs.length) road();
  }

  // --- fények és háttér ---------------------------------------------------
  lights() {
    const sun = this.sun = new THREE.DirectionalLight('#fff', 3), r = 20.5;
    sun.castShadow = true; sun.shadow.mapSize.setScalar(this.q.shadow);
    Object.assign(sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 1, far: 100 });
    sun.shadow.bias = -0.0003; sun.shadow.radius = 2;
    this.hemi = new THREE.HemisphereLight('#dfeaff', '#b59a78', 1.2);
    this.lamps = [[-2.4, 1.0, 1.0], [4.4, 1.3, 0.4], [8.6, 1.2, 0.6]].map(p => { const l = new THREE.PointLight('#ffb566', 0, 7, 1.8); l.position.set(...p); this.scene.add(l); return l; });
    this.scene.add(sun, sun.target, this.hemi);
  }
  backdrop() {
    this.bg = { uTop: { value: col('#fff') }, uLow: { value: col('#ccc') } };
    const dome = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 20), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, uniforms: this.bg,
      vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: 'varying vec3 vD; uniform vec3 uTop,uLow; void main(){ float t = smoothstep(-0.02, 0.55, vD.y); gl_FragColor = vec4(mix(uLow, uTop, t), 1.0); }',
    }));
    dome.renderOrder = -10; this.dome = dome; this.scene.add(dome);
    const floor = this.table = new THREE.Mesh(new THREE.CircleGeometry(150, 64), tableMaterial(this.bg.uLow));
    floor.rotation.x = -Math.PI / 2; floor.position.y = -3.36; floor.receiveShadow = true;
    const cv = document.createElement('canvas'); cv.width = cv.height = 256; const x = cv.getContext('2d');
    x.filter = 'blur(16px)'; x.fillStyle = '#000'; x.fillRect(58, 58, 140, 140);
    this.ao = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, opacity: 0.55, depthWrite: false, color: '#1c120c' }));
    this.ao.rotation.x = -Math.PI / 2; this.ao.position.y = -3.35;
    this.scene.add(floor, this.ao);
  }

  // --- föld ---------------------------------------------------------------
  // adatkép: r az út, g a víz, b a beépített hely távolsága (negatív: rajta vagyunk), a a magasság
  dataMap() { const n = MAP.w * MAP.h; this.mapT = mapTex(); X.uMap.value = this.mapT; this.roadBase = new Float32Array(n).fill(9); const a = this.mapT.image.data; for (let j = 0; j < MAP.h; j++) for (let i = 0; i < MAP.w; i++) { const k = j * MAP.w + i, x = MAP.x0 + i / MAP.s, z = MAP.z0 + j / MAP.s, on = Math.abs(x) <= HALF; this.roadBase[k] = on ? roadMask(x, z) : 9; a.set([this.roadBase[k], on ? Math.min(4, waterField(x, z).w) : 9, on ? 1 : -1, on ? height(x, z) : 0].map(H), k * 4); } }
  // egy makettdarab beírása: út, víz, magasság
  mapPlot(p, at) { const a = this.mapT.image.data; for (let j = 0; j < MAP.h; j++) for (let i = 0; i < MAP.w; i++) { const k = j * MAP.w + i, x = MAP.x0 + i / MAP.s, z = MAP.z0 + j / MAP.s; if (x < p.x0 - 0.13 || x > p.x1 + 0.13 || z < p.z0 - 0.13 || z > p.z1 + 0.13) continue; const [road, water, y] = at(clamp(x, p.x0, p.x1), clamp(z, p.z0, p.z1)); this.roadBase[k] = road; a.set([road, water, x > p.x1 - 0.05 || z > p.z1 - 0.05 ? -0.05 : 1, y].map(H), k * 4); } this.mapT.needsUpdate = true; }
  // a játékos útjai és a foglalt csempék
  paintMap() {
    const a = this.mapT.image.data, s = this.sim, busy = (i, j) => { if (!inMap(i, j)) return false; const c = s.grid[idx(i, j)]; return !!c && typeof c === 'object' && !['fa', 'juh', 'tehen', 'mehes'].includes(c.type); };      // a karámokban legelő nő
    for (let j = 0; j < MAP.h; j++) for (let i = 52; i <= 164; i++) { const k = j * MAP.w + i, x = clamp(MAP.x0 + i / MAP.s, -HALF + 0.001, HALF - 0.001), z = clamp(MAP.z0 + j / MAP.s, -HALF + 0.001, HALF - 0.001), r = this.builtRoad(x, z), ti = toTile(x), tj = toTile(z), me = busy(ti, tj); let d = 1;
      for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) if (busy(ti + p, tj + q) !== me) { const dx = Math.max(0, tileX(ti + p) - 0.5 - x, x - tileX(ti + p) - 0.5), dz = Math.max(0, tileX(tj + q) - 0.5 - z, z - tileX(tj + q) - 0.5); d = Math.min(d, Math.hypot(dx, dz)); }
      a[k * 4] = H(Math.min(this.roadBase[k], r.d + (r.soft ? 0.12 : 0))); a[k * 4 + 2] = H(me ? (s.grid[idx(ti, tj)].tiles ? -4 * d : -d) : d); }
    this.mapT.needsUpdate = true;
    this.meadow.place((x, z) => { const c = s.cell(toTile(x), toTile(z)); return (c === null || c === 'domb' || ['fa', 'juh', 'tehen', 'mehes'].includes(c?.type)) && waterField(x, z).w > 0.45 && roadMask(x, z) > 0.35 && this.builtRoad(x, z).d > 0.25; }, (x, z) => Math.min(roadMask(x, z), this.builtRoad(x, z).d), height);
  }
  terrain() {
    const seg = N * 4, n = seg + 1, pos = new Float32Array(n * n * 3), nor = new Float32Array(n * n * 3), index = [];
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const k = (j * n + i) * 3, x = i / 4 - HALF, z = j / 4 - HALF, h = height(x, z), e = 0.12;
      pos.set([x, h, z], k);
      const nx = height(x - e, z) - height(x + e, z), nz = height(x, z - e) - height(x, z + e), l = Math.hypot(nx, 2 * e, nz);
      nor.set([nx / l, 2 * e / l, nz / l], k);
      if (i < seg && j < seg) { const a = j * n + i; index.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setIndex(index);
    const mat = groundMaterial();
    const m = this.ground = new THREE.Mesh(g, mat); m.receiveShadow = true; m.castShadow = true; this.scene.add(m);
  }
  // a játékos útjai: a csempék közepét összekötő sávok; negatív = rajta vagyunk, soft: még készül
  builtRoad(x, z) {
    const s = this.sim, ti = toTile(x), tj = toTile(z); let d = 9, soft = false;
    for (let j = tj - 1; j <= tj + 1; j++) for (let i = ti - 1; i <= ti + 1; i++) {
      if (!inMap(i, j)) continue; const c = s.grid[idx(i, j)], wip = c === 'utalap'; if (!wip && !s.roads.has(idx(i, j))) continue;
      const cx = tileX(i), cz = tileX(j); let q = Math.hypot(x - cx, z - cz);
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { if (!['ut', 'utalap'].includes(s.cell(i + a, j + b)) && inMap(i + a, j + b)) continue; const t = clamp((x - cx) * a + (z - cz) * b, 0, 0.6); q = Math.min(q, Math.hypot(x - cx - a * t, z - cz - b * t)); }
      if (q - 0.37 < d) { d = q - 0.37; soft = wip; }
    }
    return { d, soft };
  }
  skirt() {
    const rows = 22, bot = -2.25, pos = [], dep = [], index = [];
    let base = 0;
    const side = (at, nx, nz) => {
      const cnt = N * 4;
      for (let i = 0; i <= cnt; i++) {
        const [x, z] = at(i / 4 - HALF), top = height(x, z), u = x * 1.0 + z * 1.7;
        for (let r = 0; r <= rows; r++) {
          const t = r / rows, y = lerp(top, bot, t), out = r === 0 ? 0 : (noise(u * 1.9, y * 3.2) - 0.35) * 0.13;
          pos.push(x + nx * out, y, z + nz * out);
          dep.push(y - top * 0.55);
          if (i < cnt && r < rows) { const a = base + i * (rows + 1) + r, b = a + rows + 1; index.push(a, a + 1, b, b, a + 1, b + 1); }
        }
      }
      base += (cnt + 1) * (rows + 1);
    };
    side(u => [u, HALF], 0, 1); side(u => [HALF, -u], 1, 0); side(u => [-u, -HALF], 0, -1); side(u => [-HALF, u], -1, 0);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aY', new THREE.Float32BufferAttribute(dep, 1)); g.setIndex(index); g.computeVertexNormals();
    const m = new THREE.Mesh(g, this.earth = earthMaterial()); m.receiveShadow = true; m.castShadow = true; this.scene.add(m);
    reseed(77); const k = new Kit();
    for (let i = 0; i < 90; i++) {
      const u = (rnd() - 0.5) * 27.4, y = -0.7 - rnd() * 1.4, f = i % 4, p = f === 0 ? [u, y, HALF] : f === 1 ? [HALF, y, u] : f === 2 ? [u, y, -HALF] : [-HALF, y, u];
      if (y > height(p[0], p[2]) - 0.35) continue;
      k.blob(0.06 + rnd() * 0.13, ['#a79d90', '#8b8279', '#c3b8a4'][i % 3], ...p, { det: 1, rough: 0.25, s: [1.2, 0.8, 1.2] });
    }
    this.scene.add(mesh(k.build(), matBody));
  }
  water() {
    const n = 113, pos = [], dep = [], index = [], map = new Map();
    const vid = (i, j) => { const k = j * n + i; if (!map.has(k)) { map.set(k, pos.length / 3); const x = i / 4 - HALF, z = j / 4 - HALF; pos.push(x, 0, z); dep.push(clamp((WATER_Y - height(x, z)) / 0.5, 0, 1)); } return map.get(k); };
    for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) {
      if ([[0, 0], [1, 0], [0, 1], [1, 1]].every(([a, b]) => height((i + a) / 4 - HALF, (j + b) / 4 - HALF) > WATER_Y)) continue;
      const a = vid(i, j), b = vid(i + 1, j), c = vid(i, j + 1), d = vid(i + 1, j + 1); index.push(a, c, b, b, c, d);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aDep', new THREE.Float32BufferAttribute(dep, 1)); g.setIndex(index); g.computeVertexNormals();
    const mat = this.waterMat = new THREE.MeshStandardMaterial({ color: '#fff', roughness: 0.06, transparent: true, envMapIntensity: 1.5, depthWrite: false }); mat.customProgramCacheKey = () => 'viz';
    mat.onBeforeCompile = s => { Object.assign(s.uniforms, U); s.vertexShader = 'attribute float aDep; varying float vD; varying vec3 vW;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vD=aDep; vW=position;');
      s.fragmentShader = 'uniform float uTime,uSnow,uWind,uWet; uniform vec3 uSky,uSun; varying float vD; varying vec3 vW;\n' + NOISE + 'float wv(vec2 p){ return n3(vec3(p.x*5.,p.y*3.6-uTime*.42,uTime*.25))*.6+n3(vec3(p.x*13.+uTime*.3,p.y*9.-uTime*.7,uTime*.4))*.4; }\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        float w0=wv(vW.xz), shore=vD+.05*(w0-.5)+.012*sin(uTime*1.1+vW.x*2.+vW.z*1.6); diffuseColor.rgb=mix(vec3(.16,.25,.18),vec3(.024,.088,.082),smoothstep(.08,.85,vD)); diffuseColor.a=smoothstep(0.,.07,vD)*mix(.34,.88,smoothstep(.05,.8,vD));
        float ca=1.-abs(n3(vec3(vW.xz*6.+vec2(uTime*.25,-uTime*.2),uTime*.2))-n3(vec3(vW.xz*6.7-vec2(uTime*.2,uTime*.25),4.)))*7.; diffuseColor.rgb+=max(0.,ca)*.09*smoothstep(.55,.08,vD)*vec3(.8,1.,.8)*(1.-uSnow);
        float foam=smoothstep(.085,.03,shore)*smoothstep(.3,.6,n3(vec3(vW.xz*11.,uTime*.3))+.2)*(1.-uSnow); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.78,.82,.78),foam*.7); diffuseColor.a=max(diffuseColor.a,foam*.55);
        float ice=uSnow*smoothstep(1.3,.7,vD+.3*n3(vec3(vW.xz*1.3,2.))); float crack=1.-smoothstep(0.,.03,abs(n3(vec3(vW.xz*1.9,7.))-.5)); diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.30,.44,.54),vec3(.62,.72,.80),n3(vec3(vW.xz*2.3,1.))*.7+.4*smoothstep(.35,.05,vD))+crack*.12,ice); diffuseColor.a=mix(diffuseColor.a,.96*smoothstep(0.,.02,vD),ice);`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.06,.34,ice);')
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n { float e=.02; vec2 g=vec2(wv(vW.xz+vec2(e,0.))-w0,wv(vW.xz+vec2(0.,e))-w0)/e*(.016+.016*uWind+.02*uWet)*(1.-.92*ice)*smoothstep(.07,.012,fwidth(vW.x)+fwidth(vW.z)); normal=normalize(normal+(viewMatrix*vec4(-g.x,0.,-g.y,0.)).xyz); }')
        .replace('#include <opaque_fragment>', 'float fz=pow(1.-saturate(dot(normal,normalize(vViewPosition))),4.)*(1.-.6*ice); outgoingLight+=uSky*fz*(.03+.045*dot(uSun,vec3(.33))); diffuseColor.a=max(diffuseColor.a,fz*.9*smoothstep(0.,.1,vD));\n#include <opaque_fragment>'); };
    const m = new THREE.Mesh(g, mat); m.position.y = WATER_Y; m.receiveShadow = true; m.renderOrder = 2; this.scene.add(m);
    // a vágott széleken látszó „műgyanta" vízfal
    const p2 = [], ix = []; let b = 0;
    const wall = (at, o) => { let prev = false; for (let i = 0; i <= N * 8; i++) { const [x, z] = at(i / 8 - HALF), h = height(x, z), wet = h < WATER_Y; if (wet) { p2.push(x + o[0], WATER_Y, z + o[1], x + o[0], h, z + o[1]); if (prev) ix.push(b - 2, b - 1, b, b, b - 1, b + 1); b += 2; } prev = wet; } };
    wall(u => [u, -HALF], [0, -0.05]); wall(u => [-HALF, u], [-0.05, 0]);
    const g2 = new THREE.BufferGeometry(); g2.setAttribute('position', new THREE.Float32BufferAttribute(p2, 3)); g2.setIndex(ix); g2.computeVertexNormals();
    this.scene.add(new THREE.Mesh(g2, new THREE.MeshStandardMaterial({ color: '#2b6f72', roughness: 0.1, transparent: true, opacity: 0.8, side: THREE.DoubleSide })));
    // kavicsok, nád
    reseed(41); const k = new Kit();
    for (let i = 0; i < 1500 && k.parts.length < 460; i++) {
      const x = (rnd() - 0.5) * 27.5, z = (rnd() - 0.5) * 27.5, w = waterField(x, z).w;
      if (w > 0.28 || w < -0.35) continue;
      const h = height(x, z);
      if (i % 3) k.blob(0.05 + rnd() * 0.1, ['#b0a797', '#938a7c', '#cfc5b0'][i % 3], x, h + 0.02, z, { det: 1, rough: 0.2, s: [1.2, 0.75, 1] });
      else for (let q = 0; q < 4; q++) { const a = rnd() * 6, l = 0.3 + rnd() * 0.3, X = x + (rnd() - 0.5) * 0.2, Z = z + (rnd() - 0.5) * 0.2; k.rod([X, h, Z], [X + Math.cos(a) * 0.05, h + l, Z + Math.sin(a) * 0.05], 0.011, '#7d9a4a', { seg: 4, r2: 0.005 }); k.rod([X + Math.cos(a) * 0.05, h + l, Z + Math.sin(a) * 0.05], [X + Math.cos(a) * 0.06, h + l + 0.1, Z + Math.sin(a) * 0.06], 0.018, '#6e4a2c', { seg: 5 }); }
    }
    this.scene.add(mesh(k.build()));
  }
  plinth() {
    const k = new Kit(); reseed(5);
    k.box(29.5, 0.95, 29.5, '#7d4a2c', 0, -3.32, 0, { bev: 0.12, vary: 0 }); k.box(28.75, 0.22, 28.75, '#93592f', 0, -2.44, 0, { bev: 0.08, vary: 0 });
    this.scene.add(mesh(k.build(), matBody));
    this.plates = []; const p = this.plate(() => this.sim.name || L.ui.title, 4.6, 0.62); p.position.set(0, -2.86, 14.78); this.scene.add(p);
  }
  nameplate() { for (const f of this.plates) f(); this.fields?.relabel(); }
  plate(name, w, h) {                      // réztábla; nyelvváltáskor újraíródik
    const cv = document.createElement('canvas'); cv.width = 1024; cv.height = Math.round(1024 * h / w / 4) * 4; const H = cv.height, x = cv.getContext('2d');
    const gr = x.createLinearGradient(0, 0, 1024, H); gr.addColorStop(0, '#c99b45'); gr.addColorStop(0.5, '#f1d488'); gr.addColorStop(1, '#b98a3a');
    x.strokeStyle = '#6b4a17'; x.lineWidth = 5; x.textAlign = 'center'; x.textBaseline = 'middle';
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    const draw = () => { x.fillStyle = gr; x.fillRect(0, 0, 1024, H); x.strokeRect(16, 16, 992, H - 32); x.fillStyle = '#4f3510'; x.font = '74px "Paytone One", Georgia, serif'; x.fillText(name(), 512, H / 2 + 6); t.needsUpdate = true; }; this.plates.push(draw); draw();
    return new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.05), [0, 1, 2, 3, 5].reduce((a, i) => (a[i] = new THREE.MeshStandardMaterial({ color: '#b98a3a', roughness: 0.4 }), a), [,,,, new THREE.MeshStandardMaterial({ map: t, roughness: 0.35, metalness: 0.25 })]));
  }
  bridge() { const g = bridge(mats); g.position.set(BRIDGE.x, 0.03, BRIDGE.z); g.rotation.y = -BRIDGE.a; this.scene.add(g); }

  // --- fű, fák ------------------------------------------------------------
  refreshTrees() {
    const l = []; this.treeAt = [];
    for (const b of this.sim.buildings) if (b.type === 'fa') {
      const h = hash(b.i * 1.7, b.j * 2.3), h2 = hash(b.j * 3.1, b.i * 1.1), x = tileX(b.i) + (h - 0.5) * 0.35, z = tileX(b.j) + (h2 - 0.5) * 0.35, hill = height(x, z) > 0.25, wet = waterField(x, z).w < 2.2;
      const own = LAND[map.land].fa, kind = own ? own[Math.floor(h * 2.999)] : hill ? (h < 0.4 ? 'fenyo' : h < 0.8 ? 'akac' : 'nyar') : wet && h < 0.6 ? 'nyar' : h < 0.45 ? 'gyumolcs' : 'akac';
      const s = 0.82 + h2 * 0.4, put = (k, X_, Z_, sc, r) => l.push([k, X_, height(X_, Z_) - 0.01, Z_, r, sc, 0.92 + hash(X_, Z_) * 0.2]); put(kind, x, z, s * (kind === 'gyumolcs' ? 1.1 : 1), h * 6.28); this.treeAt.push([x, z]);
      if (h2 > 0.45) put('bokor', x + (h - 0.5) * 0.9, z + 0.32, 0.6 + h * 0.6, h2 * 6);
    }
    this.forest.set('fo', l);
  }

  // --- épületek -----------------------------------------------------------
  addBuilding(b, quiet) {
    if (b.type === 'fa') { if (this.buildings) this.dirtyTrees = true; return; }
    const g = building(b.type), x = b.i - HALF + b.w / 2, z = b.j - HALF + b.d / 2;
    let y = 0; if (b.type === 'malom') { y = 9; for (const [a, c] of [[0, 0], [0.6, 0], [-0.6, 0], [0, 0.6], [0, -0.6]]) y = Math.min(y, height(x + a, z + c)); y += 0.06; }
    g.position.set(x, y, z); this.scene.add(g); this.buildings.set(b, g); this.dirtyGrass = true;
    if (b.left) this.scaffold(b, g); else if (!quiet) { g.userData.pop = 0; g.scale.setScalar(0.01); }
  }
  // építkezés: a ház alulról fölfelé készül el, körülötte állvány és faanyag
  scaffold(b, g) {
    g.updateMatrixWorld(true); const h = new THREE.Box3().setFromObject(g).max.y, plane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0), k = new Kit(), W = b.w / 2 - 0.12, D = b.d / 2 - 0.12, H = Math.min(1.7, Math.max(0.7, h * 0.8)); reseed(b.i * 31 + b.j * 7 + 3);
    g.traverse(o => { if (!o.isMesh) return; const m = o.material.clone(); m.onBeforeCompile = o.material.onBeforeCompile; m.customProgramCacheKey = o.material.customProgramCacheKey; m.clippingPlanes = [plane]; m.clipShadows = true; m.side = THREE.DoubleSide; o.userData.done = o.material; o.material = m; });
    const nx = Math.max(1, Math.round(b.w / 1.4)), nz = Math.max(1, Math.round(b.d / 1.4));
    for (let a = 0; a <= nx; a++) for (const s of [-1, 1]) k.rod([-W + 2 * W * a / nx, 0, s * D], [-W + 2 * W * a / nx, H, s * D], 0.022, '#c7a36c', { vary: 0.1 });
    for (let a = 1; a < nz; a++) for (const s of [-1, 1]) k.rod([s * W, 0, -D + 2 * D * a / nz], [s * W, H, -D + 2 * D * a / nz], 0.022, '#c7a36c', { vary: 0.1 });
    for (const y of [0.45, 0.92, 1.4]) if (y < H) { for (const s of [-1, 1]) { k.box(2 * W + 0.12, 0.025, 0.16, '#b98f5a', 0, y, s * D, { vary: 0.12 }); k.box(0.16, 0.025, 2 * D + 0.12, '#b98f5a', s * W, y, 0, { vary: 0.12 }); } }
    k.rod([-W + 0.1, 0, D + 0.1], [-W + 0.35, H, D + 0.02], 0.014, '#8a6242'); k.rod([-W + 0.24, 0, D + 0.1], [-W + 0.49, H, D + 0.02], 0.014, '#8a6242'); for (let i = 1; i < H * 7; i++) { const t = i / (H * 7); k.rod([-W + 0.1 + 0.25 * t, H * t, D + 0.1 - 0.08 * t], [-W + 0.24 + 0.25 * t, H * t, D + 0.1 - 0.08 * t], 0.01, '#8a6242', { seg: 4 }); }
    for (let i = 0; i < 6; i++) k.box(0.75, 0.05, 0.1, '#cfa771', W * 0.45 + (i % 2) * 0.05, 0.03 + (i / 3 | 0) * 0.055, D * 0.55 + (i % 3) * 0.12, { vary: 0.14 }); k.add(new THREE.ConeGeometry(0.24, 0.2, 10), '#d9c08c', { p: [-W * 0.4, 0.1, D * 0.6] });
    const s = mesh(k.build()); s.position.copy(g.position); this.scene.add(s); g.userData.site = { b, plane, h, s, base: g.position.y };
  }
  finish(b) {
    const g = this.buildings.get(b), q = g?.userData.site; if (!q) return; this.scene.remove(q.s); q.s.traverse(o => o.geometry?.dispose()); delete g.userData.site;
    g.traverse(o => { if (o.userData.done) { o.material.dispose(); o.material = o.userData.done; delete o.userData.done; } }); g.userData.pop = 0.35;
  }
  dropBuilding(b) {
    if (b.type === 'fa') { this.dirtyTrees = true; return; }
    const g = this.buildings.get(b); if (g) { if (g.userData.site) this.scene.remove(g.userData.site.s); this.scene.remove(g); this.buildings.delete(b); } this.dirtyGrass = true;
  }

  // --- táblák -------------------------------------------------------------
  fieldsInit() {      // földet, növényt, névtáblát a makett/fields.js rajzol
    this.fields = new Fields(this.scene, this.sim); this.fv = new Map(); this.fieldT = 0;
    const s = this.sim; for (const f of s.fields) this.syncField(f);
    s.on('fieldNew', f => { this.syncField(f); this.dirtyGrass = true; }).on('field', f => this.syncField(f)).on('tile', ({ f }) => this.syncField(f))
      .on('fieldGone', f => { const v = this.fv.get(f); this.fields.drop(f); if (v?.irr) this.scene.remove(v.irr); this.fv.delete(f); this.dirtyGrass = true; }); this.dirtyGrass = true;
  }
  syncField(f) {
    let v = this.fv.get(f); if (!v) this.fv.set(f, v = {});
    this.fields.sync(f);
    if (f.irrig && !v.irr) {
      const k = new Kit(); v.heads = [];
      for (let b = 1; b < f.d + 1; b += 2) for (let a = 1; a < f.w + 1; a += 2) { const x = Math.min(a, f.w - 0.5) - 0.0, z = Math.min(b, f.d - 0.5); k.rod([x, 0, z], [x, 0.62, z], 0.014, '#aeb6bb'); k.box(0.07, 0.03, 0.03, '#2b4a9b', x, 0.61, z); v.heads.push([f.i - HALF + x, 0.66, f.j - HALF + z]); }
      v.irr = mesh(k.build()); v.irr.position.set(f.i - HALF, 0, f.j - HALF); this.scene.add(v.irr);
    }
  }

  // --- felhők, csapadék ---------------------------------------------------
  sky() {
    this.cloudMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, transparent: true, emissive: '#ffffff', emissiveIntensity: 0.12 });
    this.clouds = []; reseed(21);
    for (let i = 0; i < 7; i++) {
      const k = new Kit(), n = 5 + (i % 3);
      for (let q = 0; q < n; q++) { const t = q / (n - 1) - 0.5, r = 0.95 - Math.abs(t) * 0.8 + rnd() * 0.25; k.blob(r, '#ffffff', t * 4.2, r * 0.45 + rnd() * 0.15, (rnd() - 0.5) * 1.1, { det: 2, rough: 0.16, vary: 0, s: [1, 0.72, 1] }); }
      const m = new THREE.Mesh(k.geo(), this.cloudMat); m.castShadow = true; m.renderOrder = 5;
      m.userData = { x: (i / 7) * 34 - 17, z: ((i * 5) % 7) / 7 * 24 - 11, y: 7.4 + (i % 3) * 0.7, s: 0.8 + rnd() * 0.5, v: 0.35 + rnd() * 0.25, rank: i }; this.clouds.push(m); this.scene.add(m);
    }
    const make = (n, line) => {
      const p = [], e = [];
      for (let i = 0; i < n; i++) { const x = (Math.random() - 0.5) * 27.6, y = Math.random(), z = (Math.random() - 0.5) * 27.6; p.push(x, y, z); e.push(0); if (line) { p.push(x, y, z); e.push(1); } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aE', new THREE.Float32BufferAttribute(e, 1));
      const u = { uTime: U.uTime, uA: { value: 0 }, uPx: { value: 1 } };
      const m = new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false,
        vertexShader: line
          ? 'attribute float aE; uniform float uTime; varying float vE; void main(){ vec3 p=position; float s=fract(p.y - uTime*(1.5+fract(p.x*7.3)*0.5)); p.y = s*8.6 + aE*0.42; p.x += (p.y)*0.06; vE=aE; gl_Position = projectionMatrix*modelViewMatrix*vec4(p,1.0); }'
          : 'uniform float uTime,uPx; void main(){ vec3 p=position; float s=fract(p.y - uTime*(0.09+fract(p.x*7.3)*0.05)); p.y=s*8.6; p.x+=sin(uTime*0.8+position.z*3.0)*0.35; p.z+=cos(uTime*0.7+position.x*3.0)*0.35; vec4 v=modelViewMatrix*vec4(p,1.0); gl_PointSize = min(uPx*0.075/-v.z, uPx*0.011); gl_Position=projectionMatrix*v; }',
        fragmentShader: line ? 'varying float vE; uniform float uA; void main(){ gl_FragColor=vec4(0.82,0.9,1.0, uA*(0.12+0.5*(1.0-vE))); }' : 'uniform float uA; void main(){ float d=length(gl_PointCoord-0.5); gl_FragColor=vec4(vec3(1.0), uA*smoothstep(0.5,0.25,d)); }' });
      const o = line ? new THREE.LineSegments(g, m) : new THREE.Points(g, m); o.frustumCulled = false; o.renderOrder = 6; o.visible = false; this.scene.add(o); return o;
    };
    this.rain = make(this.q.rain, true); this.snow = make(this.q.rain, false);
  }

  lookNow() {                              // az évszakok lágyan mennek át egymásba
    const s = this.sim, t = (s.day % 12 + s.time) / 12, cur = LOOK[s.season], nxt = LOOK[(s.season + 1) % 4], k = smooth(0.78, 1, t) * 0.5, p = 0.5 + smooth(0, 0.18, t) * 0.5, prv = s.day < 12 ? cur : LOOK[(s.season + 3) % 4];
    const mix = f => { let a = f(cur); if (t < 0.18) a = blend(f(prv), a, p); return k ? blend(a, f(nxt), k) : a; };
    const blend = (a, b, q) => typeof a === 'number' ? lerp(a, b, q) : col(a).lerp(col(b), q);
    const T = LAND[map.land].tint.map(v => 1 + (v - 1) * 0.7), wash = c => { c.r *= T[0]; c.g *= T[1]; c.b *= T[2]; return c; };      // minden tájnak saját zöldje van
    return { top: col(mix(l => l.bg[0])), low: col(mix(l => l.bg[1])), ga: wash(col(mix(l => l.ga))), gb: wash(col(mix(l => l.gb))), la: col(mix(l => l.la)), lb: col(mix(l => l.lb)), leaf: mix(l => l.leaf), bloom: mix(l => l.bloom), snow: mix(l => l.snow) };
  }
  applySeason(k) {
    const n = this.lookNow(), c = this.look;
    for (const q in n) c[q] = typeof n[q] === 'number' ? lerp(c[q], n[q], k) : c[q].lerp(n[q], k);
    U.uGrassA.value.copy(c.ga); U.uGrassB.value.copy(c.gb); for (const [u, q] of [[U.uLeafA, c.la], [U.uLeafB, c.lb]]) u.value.setRGB(q.r / LEAF0.r, q.g / LEAF0.g, q.b / LEAF0.b); U.uLeafSize.value = c.leaf; U.uBloom.value = c.bloom; U.uSnow.value = c.snow;
  }

  update(dt, simDt, cam, fx) {
    const w = this.sim.weather, k = 1 - Math.exp(-dt * 0.9);
    U.uTime.value += dt;
    const want = { napos: 0.25, hoseg: 0.05, felhos: 0.8, eso: 0.95, vihar: 1, ho: 0.85, jeg: 0.95 }[w];
    this.cloudy = lerp(this.cloudy, want, k); this.dark = lerp(this.dark, w === 'vihar' ? 1 : w === 'jeg' ? 0.75 : w === 'eso' ? 0.55 : w === 'ho' ? 0.2 : w === 'felhos' ? 0.18 : 0, k);
    this.rainAmt = lerp(this.rainAmt, w === 'eso' ? 0.75 : w === 'vihar' ? 1 : w === 'jeg' ? 0.55 : 0, k * 1.4); this.snowAmt = lerp(this.snowAmt, w === 'ho' ? 1 : 0, k * 1.2);
    U.uWind.value = lerp(U.uWind.value, w === 'vihar' ? 2.2 : w === 'jeg' ? 1.7 : w === 'eso' ? 1.0 : w === 'hoseg' ? 0.3 : 0.6, k); U.uWet.value = lerp(U.uWet.value, this.rainAmt, k * 0.5);
    this.applySeason(1 - Math.exp(-dt * 1.2));

    // napszak
    if (this.todMode === 'auto') this.tod = (this.tod + dt / 260) % 1;
    else { const goal = typeof this.todMode === 'number' ? this.todMode : { nap: 0.32, alkony: 0.745, ej: 0.88 }[this.todMode]; this.tod = lerp(this.tod, goal, 1 - Math.exp(-dt * 1.6)); }
    let a = SKY[0], b = SKY[1]; for (let i = 0; i < SKY.length - 1; i++) if (this.tod >= SKY[i][0]) { a = SKY[i]; b = SKY[i + 1]; }
    const t = smooth(0, 1, (this.tod - a[0]) / (b[0] - a[0])), mixc = (o, i) => o.set(a[i]).lerp(col(b[i]), t), el = lerp(a[1], b[1], t), az = lerp(a[2], b[2], t);
    this.night = lerp(a[8], b[8], t);
    const D = this.aim?.dist ?? 40, far = 20.5 + (edge.x1 - edge.x0 - 2 * HALF) * 0.42, sr = clamp(D * 0.62, 5.5, far), whole = sr > far - 0.5, sc = this.sun.shadow.camera, sp = sr * 2 / this.sun.shadow.mapSize.x * 8, sx = whole ? (edge.x0 + edge.x1) / 2 : clamp(this.aim.x, edge.x0, edge.x1), sz = whole ? 0 : clamp(this.aim.z, -HALF, HALF), tx = Math.round(sx / sp) * sp, tz = Math.round(sz / sp) * sp;
    if (this.sun.shadow.normalBias === 0 || Math.abs(sc.right - sr) > sr * 0.03) { Object.assign(sc, { left: -sr, right: sr, top: sr, bottom: -sr }); sc.updateProjectionMatrix(); this.sun.shadow.normalBias = 0.003 + sr * 0.0012; } Object.assign(this.sunAt, { x: tx, z: tz, r: sc.right });
    this.sun.target.position.set(tx, 0, tz); this.sun.position.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(48); U.uSunV.value.copy(this.sun.position).normalize().transformDirection(cam.matrixWorldInverse); this.sun.position.add(this.sun.target.position);
    mixc(this.sun.color, 3); this.sun.intensity = lerp(a[4], b[4], t) * (1 - this.dark * 0.62) * (w === 'hoseg' ? 1.06 : 1) * (1 - U.uSnow.value * 0.4);
    mixc(this.hemi.color, 5); mixc(this.hemi.groundColor, 6); this.hemi.intensity = lerp(a[7], b[7], t) * (1 - this.dark * 0.12) * (1 - U.uSnow.value * 0.1);
    this.flash = Math.max(0, (this.flash || 0) - dt * 3.2); this.hemi.intensity += this.flash * 3.5;
    U.uSunC.value.copy(this.sun.color).multiplyScalar(this.sun.intensity * 0.5 * (1 - this.night * 0.7)); const nite = col('#2b3164'), dk = Math.max(this.night * 0.88, this.dark * 0.36);
    this.bg.uTop.value.copy(this.look.top).lerp(nite, dk); this.bg.uLow.value.copy(this.look.low).lerp(col('#171a3c'), dk); this.dusk = smooth(0.62, 0.74, this.tod) * smooth(0.83, 0.77, this.tod) * (1 - this.dark); this.bg.uTop.value.lerp(col('#e0b596'), this.dusk * 0.7); this.bg.uLow.value.lerp(col('#cf9a80'), this.dusk * 0.7); this.bg.uTop.value.addScalar(this.flash * 0.25); U.uSky.value.copy(this.bg.uTop.value).lerp(WHITE, 0.72 * (1 - this.dusk * 0.6) * (1 - this.night * 0.8)); U.uSun.value.copy(this.sun.color).multiplyScalar(this.sun.intensity * (1 - this.night * 0.6));
    matGlow.emissiveIntensity = this.night * 3.2 + this.dark * 0.09; for (const l of this.lamps) l.intensity = this.night * 5.5;
    this.scene.environmentIntensity = lerp(0.62, 0.17, this.night) * (1 - this.dark * 0.2) * (1 - this.dusk * 0.25);

    // felhők: fentről áttetszők, alulról vattaszerűek
    const see = smooth(5.5, 13, cam.position.y); this.cloudMat.opacity = lerp(0.96, 0, see); this.cloudMat.color.set('#ffffff').lerp(col('#7c8399'), this.dark); this.cloudMat.depthWrite = see < 0.4;
    for (const c of this.clouds) {
      const u = c.userData; u.x += dt * u.v * (0.6 + U.uWind.value * 0.7); if (u.x > 16.5) { u.x = -16.5; u.z = Math.random() * 24 - 12; }
      const edge = smooth(16.5, 12.5, Math.abs(u.x)), vis = clamp(this.cloudy * 7.6 - u.rank, 0, 1), s = u.s * edge * vis; c.visible = s > 0.02; c.scale.setScalar(Math.max(0.001, s)); c.position.set(u.x, u.y + Math.sin(U.uTime.value * 0.3 + u.rank) * 0.12, u.z);
    }
    this.rain.visible = this.rainAmt > 0.02; this.rain.material.uniforms.uA.value = this.rainAmt; this.snow.visible = this.snowAmt > 0.02; this.snow.material.uniforms.uA.value = this.snowAmt; this.snow.material.uniforms.uPx.value = innerHeight / Math.tan(cam.fov * Math.PI / 360);

    this.plots.update(dt, simDt, fx);
    for (const g of this.buildings.values()) {
      const q = g.userData.site; if (q) { const p = 1 - q.b.left / (BUILDINGS[q.b.type].days || 1); q.plane.constant = q.base + 0.06 + (q.h - q.base) * clamp(p * 1.03, 0, 1); if (simDt > 0 && Math.random() < dt * 3) fx.spawn('por', q.b.i - HALF + Math.random() * q.b.w, q.plane.constant, q.b.j - HALF + Math.random() * q.b.d, 0, 0.1, 0, 0.8); }
      g.userData.anim?.(U.uTime.value, dt, U.uWind.value, this.sim.season);
      if (g.userData.pop !== undefined) { const p = g.userData.pop = g.userData.pop + dt * 2.2; const e = p >= 1 ? 1 : 1 + 2.7 * (p - 1) ** 3 + 1.7 * (p - 1) ** 2; g.scale.set(1, Math.max(0.01, e), 1).multiplyScalar(Math.min(1, 0.6 + p * 0.4)); if (p >= 1) { g.scale.setScalar(1); delete g.userData.pop; } }
    }
    // növekvő táblák ritkított frissítése
    this.fieldT -= dt; if (this.fieldT <= 0) { this.fieldT = 0.3; for (const f of this.sim.fields) if (f.stage === 'no') this.syncField(f); this.fields.dirtySoil = true; }
    if (this.dirtyTrees) { this.refreshTrees(); this.dirtyTrees = false; }
    if (this.dirtyRoad || this.dirtyGrass) { this.paintMap(); this.dirtyRoad = this.dirtyGrass = false; }
    // mi látszik, és milyen részletesen
    if (this.warm && --this.warmT < 0) { this.scene.remove(this.warm); this.warm = null; }
    for (const m of this.meadow.kinds) m.visible = this.look.bloom + (this.sim.season === 1 ? 1 : 0) > 0.3 && this.look.snow < 0.2; this.meadow.peb.visible = this.look.snow < 0.5;
    this.fr.setFromProjectionMatrix(this.pv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); const L_ = this.lod, eye = cam.position;
    this.turf.update(eye, this.fr, L_.grass); this.forest.update(eye, this.fr, this.sunAt, L_); this.fields.update(cam, this.fr, this.sunAt, L_); for (const g of this.buildings.values()) pickLod(g, eye.distanceTo(g.position), L_.near, dt);
    if (this.sim.season !== 3 && simDt > 0) for (const f of this.sim.fields) if (f.irrig && f.pumpOn && f.moist < 73) for (const h of this.fv.get(f)?.heads || []) if (Math.random() < dt * 26) { const a = U.uTime.value * 2.4 + h[0], v = 0.7 + Math.random() * 0.7; fx.spawn('viz', h[0], h[1], h[2], Math.cos(a) * v, 1.5, Math.sin(a) * v); }
  }
}
export { streamInfo };
