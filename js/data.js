// A játék összes hangolható adata egy helyen. A nevek és leírások a js/lang fájlokban vannak.
import { L } from './i18n.js';

export const DAY_SEC = 8;                 // egy játéknap másodpercben, 1× sebességnél
export const SEASON_DAYS = 12;

// sow: vethető évszakok, grow: növekedési szorzó évszakonként; fam: vetésváltásnál azonos családnak számít,
// drain: ennyi talajerőt visz el egy aratás, depth: ekkora mennyiségtől feleződik az ára (a piac felvevőképessége)
export const CROPS = {
  buza:       { seed: 350,  days: 12, yield: 4, price: 420,  water: 0.75, sow: [0, 2],    grow: [1, 1, 0.8, 0.2],  hardy: true,  color: '#e0b13c', fam: 'gabona', drain: 9, depth: 480 },
  kukorica:   { seed: 480,  days: 13, yield: 5, price: 430,  water: 1.05, sow: [0, 1],    grow: [1, 1.05, 0.7, 0], color: '#f2c22e', fam: 'gabona', drain: 14, depth: 560 },
  napraforgo: { seed: 420,  days: 12, yield: 3, price: 760,  water: 0.85, sow: [0, 1],    grow: [1, 1.1, 0.6, 0],  bee: true, color: '#f6a81c', fam: 'olaj', drain: 13, depth: 300 },
  krumpli:    { seed: 520,  days: 9,  yield: 6, price: 340,  water: 1.0,  sow: [0, 1, 2], grow: [1, 0.9, 0.95, 0], color: '#b98a55', fam: 'gumo', drain: 10, depth: 560 },
  tok:        { seed: 450,  days: 13, yield: 4, price: 540,  water: 1.0,  sow: [0, 1],    grow: [0.9, 1, 1, 0],    bee: true, color: '#ee7a22', fam: 'kabak', drain: 11, depth: 380 },
  paprika:    { seed: 900,  days: 12, yield: 5, price: 690,  water: 1.5,  sow: [0, 1],    grow: [0.85, 1.15, 0.5, 0], bee: true, color: '#d8281e', fam: 'zoldseg', drain: 14, depth: 260 },
  levendula:  { seed: 1600, days: 13, yield: 2, price: 1080, water: 0.5,  sow: [0, 2],    grow: [1, 1, 0.5, 0],    hardy: true, bee: true, regrow: 0.12, cuts: 5, color: '#8a63c9', fam: 'evelo', drain: 7, depth: 170 },
  lucerna:    { seed: 300,  days: 9,  yield: 3, price: 270,  water: 0.7,  sow: [0, 1, 2], grow: [1, 1, 0.8, 0.1],  hardy: true, bee: true, regrow: 0.2, cuts: 4, color: '#5aa05a', fam: 'here', drain: -16, depth: 420 },
};
export const PRODUCTS = {
  tojas:  { price: 95,   color: '#f3dfc4', depth: 1500 },
  tej:    { price: 200,  color: '#f7f7f2', depth: 800 },
  gyapju: { price: 780,  color: '#e9e2d2', depth: 110 },
  mez:    { price: 1450, color: '#eaa21a', depth: 90 },
};
// feldolgozott áruk és a makettdarabok termékei
export const CRAFTS = {
  liszt:  { price: 660,  color: '#f4ecd8', depth: 210 },
  kenyer: { price: 92,   color: '#c98a45', depth: 900 },
  orolt:  { price: 290,  color: '#c8321c', depth: 210 },
  sajt:   { price: 2400, color: '#f2c84b', depth: 60 },
  szolo:  { price: 900,  color: '#6a3b86', depth: 130 },
  bor:    { price: 800,  color: '#7a1f3d', depth: 160 },
  ronk:   { price: 720,  color: '#a9784a', depth: 70 },
  hal:    { price: 980,  color: '#8a94a0', depth: 90 },
};
export const GOODS = { ...CROPS, ...PRODUCTS, ...CRAFTS };
// mennyi helyet foglal egy egység a raktárban
export const BULK = { tojas: 0.05, tej: 0.1, gyapju: 0.3, mez: 0.3, kenyer: 0.03, orolt: 0.1, sajt: 0.3, bor: 0.05, ronk: 1.2, hal: 0.2 };

// days: ennyi napig épül
// proc: naponta miből mit készít (több recept közül lehet választani), ch: ettől a fejezettől építhető
export const MANURE = { tyuk: 0.4, juh: 0.8, tehen: 2 };       // napi trágya udvaronként
export const BUILDINGS = {
  tyuk:    { w: 3, d: 3, cost: 38000,  days: 2, upkeep: 60,  animal: 'tyuk',  count: 6, out: { tojas: 14 },   feed: 1 },
  juh:     { w: 4, d: 3, cost: 60000,  days: 3, upkeep: 90,  animal: 'juh',   count: 5, out: { gyapju: 2.4 }, feed: 1.5 },
  tehen:   { w: 4, d: 4, cost: 130000, days: 4, upkeep: 160, animal: 'tehen', count: 4, out: { tej: 17 },     feed: 3 },
  mehes:   { w: 2, d: 1, cost: 24000,  days: 1, upkeep: 20,  range: 6, out: { mez: 0.9 }, bee: true },
  silo:    { w: 2, d: 2, cost: 45000,  days: 3, upkeep: 40,  storage: 250 },
  szelkut: { w: 1, d: 1, cost: 36000,  days: 2, upkeep: 20,  pump: true },
  orlo:    { w: 3, d: 2, cost: 52000,  days: 3, upkeep: 90,  ch: 3, proc: { liszt: { in: { buza: 6 }, out: 5 }, orolt: { in: { paprika: 4 }, out: 14 } } },
  kemence: { w: 3, d: 2, cost: 85000,  days: 3, upkeep: 150, ch: 3, proc: { kenyer: { in: { liszt: 4 }, out: 42 } } },
  sajt:    { w: 3, d: 2, cost: 95000,  days: 4, upkeep: 160, ch: 3, proc: { sajt: { in: { tej: 17 }, out: 2 } } },
  fa:      { w: 1, d: 1, cost: 1500,   upkeep: 0,   deco: true },
  golya:   { w: 1, d: 1, cost: 9000,   days: 1, upkeep: 0,   deco: true },
  bala:    { w: 1, d: 1, cost: 800,    upkeep: 0,   deco: true },
  viragos: { w: 1, d: 1, cost: 1200,   upkeep: 0,   deco: true },
};
// előre elhelyezett, nem bontható
export const FIXED = {
  haz:    { w: 3, d: 2 },
  gepszin:{ w: 5, d: 2 },
  gemes:  { w: 1, d: 1 },
  malom:  { w: 2, d: 2 },
};

export const MACHINES = {
  traktor: { cost: 110000, max: 3, upkeep: 110, speed: 2.1, does: 'sow',     thirst: 1,   service: 2600 },
  kombajn: { cost: 170000, max: 2, upkeep: 170, speed: 1.9, does: 'harvest', thirst: 1.5, service: 3900 },
};

export const COST = { fieldTile: 900, irrigTile: 750, irrigDay: 20, clearTree: 700, feedPrice: 1.25, roadTile: 600, farmDay: 600, landTile: 6, fuel: 24, dung: 130, insure: 6 };
export const SOIL = { start: 78, rest: 0.6, grow: 0.12, dung: 22, dungTile: 0.3, repeat: [0.78, 0.62] };
export const SAT = 0.1;                   // naponta a telítettség ekkora része múlik el
// cost: működési költségek, price: árak, risk: viharkár, brk: lerobbanás, start: mi áll már az induláskor (a ház, a gépszín, a gémeskút és a malom mindig)
export const DIFF = {
  konnyu:  { money: 170000, cost: 0.7,  price: 1.08, risk: 0.6, brk: 0.5, start: ['silo', 'tyuk', 'viragos', 'bala', 'szelkut', 'mehes'] },
  kozepes: { money: 120000, cost: 1,    price: 1,    risk: 1,   brk: 1,   start: ['silo', 'tyuk', 'viragos', 'bala'] },
  nehez:   { money: 115000, cost: 1.25, price: 0.96, risk: 1.4, brk: 1.4, start: [] },
};
// a gépek haladása: az úton teljes tempó, a füvön csak döcögnek, sárban még lassabban
export const GROUND = { off: 0.24, mud: 0.68, work: 0.72 };
// egy csempényi út fogyasztása (liter) és kopása
export const RUN = { road: { fuel: 0.5, wear: 0.15 }, off: { fuel: 1.4, wear: 0.55 }, work: { fuel: 1.6, wear: 0.25 } };
export const BREAK = { base: 0.0009, grace: 9, cost: [0.035, 0.075], days: 2, fast: 1.7 };   // esély csempénként, türelmi napok, a javítás ára a gép árához képest
export const ROAD_PACE = 12;              // ennyi csempe út készül el naponta
export const FIELD_MIN = 2, FIELD_MAX = 9;
export const BASE_STORAGE = 300;
export const LOAN = { step: 50000, max: 400000, daily: 0.0025 };

export const WEATHER = {
  napos:  { evap: 1.15, rain: 0 },
  felhos: { evap: 0.75, rain: 0 },
  eso:    { evap: 0.2,  rain: 30 },
  vihar:  { evap: 0.2,  rain: 42 },
  hoseg:  { evap: 1.9,  rain: 0 },
  ho:     { evap: 0.2,  rain: 5 },
  jeg:    { evap: 0.3,  rain: 24 },
};
export const WEATHER_ODDS = [
  { napos: 40, felhos: 25, eso: 29, vihar: 4, jeg: 2 },
  { napos: 42, hoseg: 20, felhos: 14, eso: 14, vihar: 7, jeg: 3 },
  { napos: 30, felhos: 32, eso: 33, vihar: 5 },
  { napos: 25, felhos: 33, ho: 42 },
];
export const EVAP = [7, 12, 6, 2];

// a tanya mellé vehető makettdarabok
export const PIECES = {
  szolo: { cost: 240000, days: 4, upkeep: 260, ch: 4, care: 9000, yield: 42, from: 3, to: 9, wine: 4 },          // szüret az ősz 4–9. napján, egy q szőlőből 4 palack bor
  erdo:  { cost: 160000, days: 3, upkeep: 120, ch: 4, modes: [{ logs: 0, grow: 1.2 }, { logs: 1.6, grow: 0.15 }, { logs: 4.6, grow: -1.5 }] },
  to:    { cost: 150000, days: 4, upkeep: 110, ch: 4, fry: 12000, feed: 0.8, grow: 2.3, max: 95 },
};
// gépfejlesztés: 2 lépcső, mindegyik gyorsít, takarékosabb és strapabíróbb
export const UPGRADE = { cost: [0.38, 0.58], speed: 1.22, fuel: 0.85, wear: 0.72, off: 1.35, max: 3 };

// szomszédok: egymás után öt kérésük van; good: hozz ennyi árut, act: végezd el ennyiszer kézzel
export const FOLK = {
  juli:  { asks: [{ ch: 2, good: 'tojas', n: 30 }, { ch: 2, act: 'tojas', n: 8 }, { ch: 3, good: 'liszt', n: 10 }, { ch: 4, good: 'kenyer', n: 80 }, { ch: 5, good: 'mez', n: 5 }] },
  pista: { asks: [{ ch: 2, act: 'hajt', n: 12 }, { ch: 2, good: 'krumpli', n: 30 }, { ch: 3, act: 'hajt', n: 40 }, { ch: 4, good: 'orolt', n: 14 }, { ch: 5, good: 'ronk', n: 10 }] },
  erzsi: { asks: [{ ch: 2, act: 'simogat', n: 6 }, { ch: 2, good: 'gyapju', n: 6 }, { ch: 3, good: 'tej', n: 40 }, { ch: 4, good: 'sajt', n: 4 }, { ch: 5, act: 'roka', n: 1 }] },
  bence: { asks: [{ ch: 2, act: 'locsol', n: 8 }, { ch: 2, act: 'horgasz', n: 3 }, { ch: 3, good: 'napraforgo', n: 20 }, { ch: 4, good: 'tok', n: 10 }, { ch: 5, act: 'horgasz', n: 8 }] },
};
export const FRIEND = 3;                  // ennyi szívtől segít a szomszéd: Juli néni a kemencénél, Pista bácsi a javításnál, Erzsi az állatoknál, Bence a tojásoknál
export const HAND = { nest: 5, egg: 2, can: 10, water: 72, bites: 3, care: 1.08 };      // fészkenként ennyi tojáskupac, kannányi víz, napi kapás; kézi munkával ennyivel több a termés
export const FAIR = { from: 6, days: 3, price: 1.15, prize: [45000, 22000, 10000], show: { tojas: 20, tej: 10, gyapju: 2, mez: 2, liszt: 4, kenyer: 20, orolt: 6, sajt: 1, szolo: 4, bor: 6, ronk: 2, hal: 3 },
  points: { tok: 18, levendula: 17, paprika: 16, tojas: 17, tej: 17, gyapju: 19, mez: 22, liszt: 18, orolt: 22, kenyer: 25, szolo: 20, sajt: 29, bor: 31, ronk: 14, hal: 20 } };      // vásár ősszel; a fel nem sorolt termény 5 egység és 14 pont

const stock = (s, k) => s.stats.made?.[k] || 0;      // eddig összesen ennyi készült belőle
// ch: fejezet; egy fejezet céljai tetszőleges sorrendben teljesíthetők
export const GOALS = [
  { id: 'vetes',   ch: 1, reward: 5000,   check: s => s.stats.sown >= 1 },
  { id: 'aratas',  ch: 1, reward: 8000,   check: s => s.stats.harvests >= 1 },
  { id: 'eladas',  ch: 1, reward: 8000,   check: s => s.stats.sales >= 30000 },
  { id: 'ujtabla', ch: 1, reward: 8000,   check: s => s.stats.fieldsMade >= 1 },
  { id: 'rendel',  ch: 2, reward: 12000,  check: s => s.stats.orders >= 1 },
  { id: 'seta',    ch: 2, reward: 6000,   check: s => s.stats.pets >= 1 },
  { id: 'ontozes', ch: 2, reward: 12000,  check: s => s.fields.some(f => f.irrig) },
  { id: 'allat',   ch: 2, reward: 25000,  check: s => s.herds() >= 2 },
  { id: 'segit',   ch: 2, reward: 10000,  uj: 1, check: s => s.helped >= 1 },
  { id: 'fajta',   ch: 3, reward: 30000,  check: s => s.stats.kinds.length >= 5 },
  { id: 'vagyon',  ch: 3, reward: 40000,  check: s => s.money >= 250000 && s.loan === 0 },
  { id: 'ut',      ch: 3, reward: 10000,  check: s => s.roads.size >= 14 },
  { id: 'valtas',  ch: 3, reward: 15000,  check: s => (s.stats.turns || 0) >= 4 },
  { id: 'orlo',    ch: 3, reward: 20000,  check: s => s.has('orlo') },
  { id: 'kezi',    ch: 3, reward: 15000,  uj: 1, check: s => (s.stats.hand.hajt || 0) >= 24 },
  { id: 'kenyer',  ch: 4, reward: 35000,  check: s => stock(s, 'kenyer') >= 600 },
  { id: 'sajt',    ch: 4, reward: 35000,  check: s => stock(s, 'sajt') >= 40 },
  { id: 'gep2',    ch: 4, reward: 25000,  check: s => s.machines.some(m => m.lvl > 1) },
  { id: 'darab',   ch: 4, reward: 40000,  check: s => Object.values(s.pieces).some(p => !p.left) },
  { id: 'szuret',  ch: 5, reward: 50000,  check: s => stock(s, 'bor') >= 200 },
  { id: 'ronk',    ch: 5, reward: 40000,  check: s => stock(s, 'ronk') >= 100 },
  { id: 'hal',     ch: 5, reward: 40000,  check: s => stock(s, 'hal') >= 100 },
  { id: 'negyallat', ch: 5, reward: 40000, check: s => s.herds() >= 3 && s.has('mehes') },
  { id: 'vasar',   ch: 6, reward: 30000,  uj: 1, check: s => s.stats.fairBest > 0 && s.stats.fairBest <= 3 },
  { id: 'baratok', ch: 6, reward: 60000,  uj: 1, check: s => Object.keys(FOLK).every(k => s.friend(k)) },
  { id: 'pecas',   ch: 6, reward: 15000,  uj: 1, check: s => (s.stats.hand.horgasz || 0) >= 25 },
  { id: 'hirnev',  ch: 7, reward: 60000,  check: s => s.reputation >= 5 && s.stats.orders >= 25 },
  { id: 'gyoztes', ch: 7, reward: 60000,  uj: 1, check: s => s.stats.fairWins >= 2 },
  { id: 'flotta',  ch: 7, reward: 60000,  check: s => s.machines.filter(m => m.lvl >= UPGRADE.max).length >= 3 },
  { id: 'tartalek', ch: 7, reward: 100000, check: s => s.money >= 4000000 && s.loan === 0 },
];
export const PIECE_START = { szolo: { care: false, must: 0, wine: true, health: 100 }, erdo: { mode: 1, health: 100 }, to: { fish: 0 } };      // egy frissen vett darab állapota
export const CHAPTERS = 7;

// a nevek mindig az éppen választott nyelven olvashatók: CROPS.buza.name, BUILDINGS.tyuk.info, GOALS[0].text
const texts = (table, pick, ...keys) => { for (const k in table) for (const key of keys) Object.defineProperty(table[k], key, { get: () => pick()[table[k].id || k][key] }); };
texts(GOODS, () => L.goods, 'name', 'note'); texts(BUILDINGS, () => L.buildings, 'name', 'info'); texts(FIXED, () => L.fixed, 'name', 'info');
texts(PIECES, () => L.pieces, 'name', 'info'); texts(MACHINES, () => L.machines, 'name', 'info'); texts(GOALS, () => L.goals, 'text', 'hint');
