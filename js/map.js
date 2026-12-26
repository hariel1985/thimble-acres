// A makett alakja: domborzat, patak, út, udvar. Tiszta matematika, Three.js nélkül,
// így a szimuláció Node alatt is futtatható.

export const N = 28;            // csempék egy oldalon
export const HALF = N / 2;
export const WATER_Y = -0.2;

export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

export function hash(x, y) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}
export function noise(x, y) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  return lerp(lerp(hash(ix, iy), hash(ix + 1, iy), u), lerp(hash(ix, iy + 1), hash(ix + 1, iy + 1), u), v);
}

// --- tájak ---------------------------------------------------------------
// tint: a fű színe, fa: jellemző fafajok; hill: dombok magassága, wet: a patak szélessége, pond: a tó mérete, trees: erdősültség; a többi a gazdálkodásra hat
export const LAND = {
  patak: { tint: [1, 1, 1],          fa: null, hill: 1,    wet: 1,    pond: 1,    trees: 1,   evap: 1,    soil: 0,   field: 1,    fox: 1,   honey: 1,    bites: 0, risk: 1 },
  homok: { tint: [1.3, 1.04, 0.72],   fa: ['akac', 'fenyo', 'akac'], hill: 0.35, wet: 0.72, pond: 0.72, trees: 0.6, evap: 1.25, soil: -8,  field: 0.65, fox: 1,   honey: 1,    bites: 0, risk: 0.85 },
  domb:  { tint: [0.86, 0.98, 0.98],  fa: ['fenyo', 'fenyo', 'akac'], hill: 1.5,  wet: 0.9,  pond: 0.85, trees: 1.2, evap: 1,    soil: 10,  field: 1.25, fox: 1,   honey: 1.1,  bites: 0, risk: 1 },
  arter: { tint: [0.84, 1.08, 0.84],  fa: ['nyar', 'nyar', 'gyumolcs'], hill: 0.45, wet: 1.35, pond: 1.4,  trees: 0.8, evap: 0.75, soil: 5,   field: 1,    fox: 1,   honey: 1,    bites: 2, risk: 1.3 },
  erdo:  { tint: [0.76, 0.9, 0.78],   fa: ['akac', 'fenyo', 'gyumolcs'], hill: 0.9,  wet: 0.85, pond: 0.8,  trees: 2.6, evap: 0.9,  soil: 0,   field: 0.85, fox: 1.6, honey: 1.35, bites: 0, risk: 0.9 },
};
// patakmedrek: a dombos sarok a folyásirány jobb oldalán van; [tó közepe x, z, sugár]
const BEDS = [
  { ctrl: [[-1.4, -17], [-2.5, -14.4], [-4.2, -10.6], [-7.4, -7.8], [-10.0, -4.4], [-10.3, -0.6], [-14.4, 2.4], [-17, 3.6]], pond: [-9.6, -1.5, 2.15] },
  { ctrl: [[-6, -17], [-6.4, -14.4], [-7.6, -11.4], [-9.4, -8.6], [-10.8, -5.6], [-10.9, -2.2], [-14.4, 0.4], [-17, 1]], pond: [-10.4, -3.4, 2.2] },
  { ctrl: [[1.5, -17], [0.8, -14.4], [-0.6, -11.6], [-3.6, -9.6], [-7.2, -8.8], [-10.8, -7.2], [-14.4, -6.2], [-17, -6]], pond: [-3.6, -9.4, 2.0] },
  { ctrl: [[17, -6.6], [14.4, -6.8], [11.6, -7.6], [9.2, -8.8], [6.4, -9.6], [4.2, -11.6], [3.4, -14.4], [3, -17]], pond: [8.4, -8.8, 2.1] },
];
// kezdő elrendezések: érő búzatábla, üres tábla, tyúkudvar, siló, bála, virágoskert
export const START = [
  { ripe: [14, 18, 6, 4], bare: [7, 18, 5, 5], tyuk: [7, 12], silo: [22, 12], bala: [21, 13], viragos: [14, 11] },
  { ripe: [7, 18, 5, 4], bare: [14, 18, 5, 6], tyuk: [17, 8], silo: [22, 12], bala: [21, 13], viragos: [10, 12] },
  { ripe: [14, 19, 7, 3], bare: [5, 19, 7, 4], tyuk: [7, 12], silo: [16, 9], bala: [18, 10], viragos: [14, 12] },
  { ripe: [8, 18, 4, 5], bare: [15, 17, 6, 4], tyuk: [22, 9], silo: [8, 13], bala: [10, 14], viragos: [10, 11] },
];
export const map = { seed: 0, land: 'patak', bed: 0, start: START[0], ne: 1, se: 1, nw: 1, sw: 0, off: 0 };
const mix = (a, b) => { let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x165667b1, 0xc2b2ae35); h = Math.imul(h ^ h >>> 15, 0x2c1b3c6d); h = Math.imul(h ^ h >>> 12, 0x297a2d39); return (h ^ h >>> 15) >>> 0; };
export { mix };

// --- patak ---------------------------------------------------------------
export const STREAM = [];

export function streamInfo(x, z) {
  let best = 1e9, side = 1, idx = 0;
  for (let i = 0; i < STREAM.length - 1; i++) {
    const [ax, az] = STREAM[i], [bx, bz] = STREAM[i + 1];
    const dx = bx - ax, dz = bz - az;
    const t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1);
    const d = Math.hypot(x - ax - dx * t, z - az - dz * t);
    if (d < best) { best = d; idx = i; side = dx * (z - az) - dz * (x - ax) > 0 ? 1 : -1; }
  }
  return { d: best, side, idx };
}
export const POND = { x: -9.6, z: -1.5, r: 2.15 };
let wide = 0.78;

// negatív: vízben vagyunk
export function waterField(x, z) {
  const s = streamInfo(x, z);
  const wob = (noise(x * 0.9 + 7, z * 0.9) - 0.5) * 0.5;
  const pond = Math.hypot((x - POND.x) * 0.92, z - POND.z) - POND.r + wob;
  return { w: Math.min(s.d - wide + wob * 0.6, pond), d: s.d, side: s.side };
}

export function height(x, z) {
  const f = waterField(x, z);
  let h = 0;
  if (f.side > 0) {                       // északnyugati domb a patakon túl
    const n = noise(x * 0.22 + 3, z * 0.22 + 9);
    h += smooth(0.9, 8.5, f.d) * (1.7 + n * 1.5) * map.nw + smooth(0.9, 3, f.d) * noise(x * 0.8, z * 0.8) * 0.18;
  }
  const ne = Math.hypot(x - 15, z + 15), se = Math.hypot(x - 15.5, z - 15.5);
  h += smooth(8, 0.5, ne) * 2.1 * map.ne + smooth(5.2, 0.5, se) * 1.15 * map.se; if (map.sw) h += smooth(5, 0.5, Math.hypot(x + 15.5, z - 15.8)) * map.sw;
  return lerp(h, -0.72, smooth(0.42, -0.75, f.w));
}

// --- csempék -------------------------------------------------------------
export const tileX = i => i - HALF + 0.5;
export const toTile = x => Math.floor(x + HALF);
export const inMap = (i, j) => i >= 0 && j >= 0 && i < N && j < N;
export const idx = (i, j) => j * N + i;

export const ROAD_J = 15;                 // az út sora (z = 1..2)
export const ROAD_END = 13;
export const PARK_J = 14;                 // gépek parkolója
export const PARK_I = 16;

export const BRIDGE = { x: 0, z: 0, a: 0, len: 2.5, wid: 0.62 };      // gyaloghíd a dombra
function setBridge(k) { const [ax, az] = STREAM[k], [bx, bz] = STREAM[k + 1]; Object.assign(BRIDGE, { x: ax, z: az, a: Math.atan2(bz - az, bx - ax) }); }
// a két hídfő magassága és távolsága a víztől
export function bridgeEnds() { return [-1, 1].map(s => { const d = s * (BRIDGE.len / 2 + 0.1), x = BRIDGE.x - Math.sin(BRIDGE.a) * d, z = BRIDGE.z + Math.cos(BRIDGE.a) * d; return { x, z, h: height(x, z), w: waterField(x, z).w }; }); }
export function bridgeHeight(x, z) {
  const dx = x - BRIDGE.x, dz = z - BRIDGE.z, c = Math.cos(BRIDGE.a), s = Math.sin(BRIDGE.a);
  const along = -dx * s + dz * c, across = dx * c + dz * s;
  if (Math.abs(along) > BRIDGE.len / 2 + 0.15 || Math.abs(across) > BRIDGE.wid / 2 + 0.05) return null;
  const t = along / (BRIDGE.len / 2);
  return 0.12 + 0.24 * (1 - t * t);
}

// alap csempetípusok: null = szabad és sík
export function baseGrid() {
  const g = new Array(N * N).fill(null);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    let lo = 9, hi = -9;
    for (let a = 0; a <= 2; a++) for (let b = 0; b <= 2; b++) {
      const h = height(i - HALF + a / 2, j - HALF + b / 2);
      lo = Math.min(lo, h); hi = Math.max(hi, h);
    }
    if (lo < -0.03) g[idx(i, j)] = 'viz';
    else if (hi > 0.06) g[idx(i, j)] = 'domb';
  }
  for (let i = ROAD_END; i < N; i++) g[idx(i, ROAD_J)] = 'ut';
  for (let j = PARK_J; j <= ROAD_J + 1; j++) for (let i = ROAD_END; i < PARK_I; i++) g[idx(i, j)] = 'ut';
  for (let i = PARK_I; i < PARK_I + 5; i++) g[idx(i, PARK_J)] = 'ut';
  return g;
}
// --- egy tanya térképe: ugyanabból a számból mindig ugyanaz a táj lesz; a 0 az eredeti makett ------
function shape(seed, land, turn) {
  const r = n => mix(seed + turn * 7919, n) / 2 ** 32, T = LAND[land], o = seed === 0; map.seed = seed; map.land = land; map.off = o ? 0 : 3 + mix(seed, 1) % 900; map.start = START[o ? 0 : mix(seed, 4) % START.length];
  map.bed = o ? 0 : mix(seed, 2) % BEDS.length; const B = BEDS[map.bed], c = B.ctrl.map(([x, z], i) => o || i < 2 || i > 5 ? [x, z] : [x + (r(10 + i) - 0.5) * 1.3, z + (r(20 + i) - 0.5) * 1.1]); wide = 0.78 * T.wet;
  STREAM.length = 0;
  for (let k = 1; k < c.length - 2; k++) {
    const [p0, p1, p2, p3] = [c[k - 1], c[k], c[k + 1], c[k + 2]];
    for (let s = 0; s < 10; s++) { const t = s / 10, t2 = t * t, t3 = t2 * t; STREAM.push([0, 1].map(a => 0.5 * ((2 * p1[a]) + (-p0[a] + p2[a]) * t + (2 * p0[a] - 5 * p1[a] + 4 * p2[a] - p3[a]) * t2 + (-p0[a] + 3 * p1[a] - 3 * p2[a] + p3[a]) * t3))); }
  }
  STREAM.push(c[c.length - 2]);
  const R = B.pond[2] * T.pond, in_ = o ? 0 : Math.max(0, R - B.pond[2]); Object.assign(POND, { x: B.pond[0] + (o ? 0 : (r(30) - 0.5) * 0.7) - in_ * (map.bed === 2 ? 0 : map.bed === 3 ? -0.6 : 0.9), z: B.pond[1] + (o ? 0 : (r(31) - 0.5) * 0.7) - in_ * 0.7, r: R });
  Object.assign(map, o ? { nw: 1, ne: 1, se: 1, sw: 0 } : { nw: T.hill * (0.75 + r(40) * 0.5), ne: T.hill * (map.bed === 3 ? 0.35 : 0.35 + r(41) * 1.1), se: T.hill * (0.1 + r(42) * 1.2), sw: r(43) < 0.5 ? 0 : T.hill * (0.4 + r(44) * 0.9) });
  if (o) return setBridge(19), true;
  let best = null; for (let k = 6; k < 44; k++) { setBridge(k); const e = bridgeEnds(); if (Math.hypot(BRIDGE.x + 10, BRIDGE.z + 11) < 2.6 || e.some(q => q.w < 0.28 || Math.abs(q.x) > 12.4 || Math.abs(q.z) > 12.4 || q.h > 0.75) || waterField(BRIDGE.x, BRIDGE.z).w < -1.1) continue; const s = Math.abs(e[0].h - e[1].h) * 6 + Math.hypot(BRIDGE.x, BRIDGE.z) * 0.2; if (!best || s < best.s) best = { s, k }; }
  if (!best) return false; setBridge(best.k); return true;
}
// a kezdő tanya helyének síknak és száraznak kell lennie, és maradjon elég hely építkezni
const KEEP = [[11, 11, 14, 14], [16, 12, 21, 14], [11, 14, 13, 16], [13, 14, 28, 17]];
function good() {
  const g = baseGrid(); const box = (p, w = 1, d = w) => [p[0], p[1], p[0] + (p[2] || w), p[1] + (p[3] || d)], S = map.start;
  for (const [a, b, c, d] of [...KEEP, box(S.ripe), box(S.bare), box(S.tyuk, 3), box(S.silo, 2), box(S.bala), box(S.viragos)]) for (let j = b; j < d; j++) for (let i = a; i < c; i++) if (['viz', 'domb'].includes(g[idx(i, j)])) return false;
  for (const [x, z] of [[13.8, -3.2], [13.8, 6.5], [-13.8, 8.6]]) { const h = height(x, z); if (h < -0.05 || h > 0.5) return false; }      // ide csatlakoznak a megvehető makettdarabok
  return g.filter(c => c === null).length > 430;
}
// az induló épületek helye: a legtöbbé előre adott, a szélkút a ház mögé, a méhes a szántó mellé kerül, a legközelebbi szabad helyre
export function startSites(kinds) {
  const S = map.start, g = baseGrid(), full = [...KEEP, [13, 17, 14, 21], ...['ripe', 'bare'].map(k => [S[k][0], S[k][1], S[k][0] + S[k][2], S[k][1] + S[k][3]]), [...S.tyuk, S.tyuk[0] + 3, S.tyuk[1] + 3], [...S.silo, S.silo[0] + 2, S.silo[1] + 2], [...S.bala, S.bala[0] + 1, S.bala[1] + 1], [...S.viragos, S.viragos[0] + 1, S.viragos[1] + 1]];
  const near = (x, z, w) => { for (const gap of [1, 0]) { let best = null; for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - w; i++) { let ok = !full.some(q => i < q[2] + gap && i + w > q[0] - gap && j < q[3] + gap && j + 1 > q[1] - gap); for (let a = 0; a < w && ok; a++) ok = g[idx(i + a, j)] === null; const e = Math.hypot(i - x, j - z); if (ok && (!best || e < best.e)) best = { e, i, j }; } if (best) { full.push([best.i, best.j, best.i + w, best.j + 1]); return [best.i, best.j]; } } return null; };
  return kinds.map(k => [k, k === 'szelkut' ? near(9, 10, 1) : k === 'mehes' ? near(S.bare[0] + S.bare[2] / 2 - 1, S.bare[1] + S.bare[3] + 1, 2) : S[k]]).filter(q => q[1]);
}
export const lands = Object.keys(LAND), landOf = seed => seed ? lands[mix(seed, 3) % lands.length] : 'patak';
export function setMap(seed = 0, land) { seed = Math.abs(seed | 0); if (!LAND[land]) land = landOf(seed); for (let t = 0; t < 90; t++) if (shape(seed, land, t) && (!seed || good())) return map; return shape(0, land, 0), map; }

export function roadMask(x, z) {
  const seg = (ax, az, bx, bz, r) => {
    const dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1);
    return Math.hypot(x - ax - dx * t, z - az - dz * t) - r;
  };
  const wob = (noise(x * 1.7, z * 1.7) - 0.5) * 0.22;
  return Math.min(seg(1, 1.5, 15, 1.5, 0.5), seg(0.4, 1.5, 1.2, 1.5, 1.35), seg(2.6, 0.55, 6.6, 0.55, 0.5)) + wob;
}

// --- a tanya mellé illeszthető makettdarabok -------------------------------
// bz: itt vezet át a pallóhíd, side: melyik oldalon van
export const PLOT = {
  szolo: { x0: 16.3, x1: 26.7, z0: -13.8, z1: -0.9, side: 1, bz: -3.2 },
  erdo:  { x0: 16.3, x1: 26.7, z0: 3.4, z1: 13.8, side: 1, bz: 6.5 },
  to:    { x0: -26.7, x1: -16.3, z0: 4.2, z1: 13.8, side: -1, bz: 8.6 },
};
export const owned = new Set();           // a már a helyükön lévő darabok
export const edge = { x0: -HALF, x1: HALF };   // meddig mehet a kamera
export function own(ids) { owned.clear(); for (const id of ids) owned.add(id); edge.x0 = owned.has('to') ? PLOT.to.x0 : -HALF; edge.x1 = owned.has('szolo') || owned.has('erdo') ? PLOT.erdo.x1 : HALF; }
export const terrace = (x, z) => smooth(0.13, 0.96, (x - PLOT.szolo.x0) / (PLOT.szolo.x1 - PLOT.szolo.x0) + (noise(z * 0.25, 4) - 0.5) * 0.14) * 5.4;
export function plotHeight(id, x, z) {
  const p = PLOT[id];
  if (id === 'szolo') {                   // teraszos domb
    const t = terrace(x, z), f = t - Math.floor(t);
    return (Math.floor(t) + smooth(0.6, 1, f)) / 2 + noise(x * 0.9, z * 0.9) * 0.05;
  }
  if (id === 'erdo') return smooth(0.3, 3.2, x - p.x0) * noise(x * 0.3 + 5, z * 0.3) * 1.25;
  const r = Math.hypot((x + 22) / 3.9, (z - 9.2) / 3.75) + (noise(x * 0.8, z * 0.8) - 0.5) * 0.16;
  return lerp(0.02 + smooth(0.95, 1.25, r) * noise(x * 0.5, z * 0.5) * 0.25 * smooth(0, 2, p.x1 - x), -0.95, smooth(1, 0.6, r));
}
export const plotAt = (x, z) => { for (const id of owned) { const p = PLOT[id]; if (x >= p.x0 && x <= p.x1 && z >= p.z0 && z <= p.z1) return id; } return null; };
export const plank = (x, z) => { for (const id of owned) { const p = PLOT[id], a = p.side > 0 ? HALF - 0.25 : p.x1 - 0.15, b = p.side > 0 ? p.x0 + 0.15 : -HALF + 0.25; if (Math.abs(z - p.bz) < 0.5 && x > a && x < b) return 0.1; } return null; };
// talajszint bárhol; null: a makett szélén túl
export function ground(x, z) { if (Math.abs(x) <= HALF && Math.abs(z) <= HALF) return plank(x, z) ?? height(x, z); const id = plotAt(x, z); return plank(x, z) ?? (id ? plotHeight(id, x, z) : null); }
// ahová a láb lép
setMap(0);
export const footing = (x, z) => bridgeHeight(x, z) ?? Math.max(-0.12, ground(x, z) ?? 0);
