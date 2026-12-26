// A gazdaság szimulációja. Nem ismeri a megjelenítést: eseményeket küld, amelyekre a nézet feliratkozik.
import { N, idx, inMap, baseGrid, setMap, startSites, mix, map, LAND, lands, clamp, hash, tileX, PARK_I, PARK_J } from './map.js';
import { L, LANGS } from './i18n.js';
import {
  DAY_SEC, SEASON_DAYS, CROPS, GOODS, BULK, BUILDINGS, MACHINES, COST, GROUND, RUN, BREAK, ROAD_PACE, FIELD_MIN, FIELD_MAX,
  BASE_STORAGE, LOAN, CRAFTS, PIECES, PIECE_START, UPGRADE, CHAPTERS, MANURE, SOIL, SAT, DIFF, WEATHER, WEATHER_ODDS, EVAP, GOALS, FIXED, FOLK, FRIEND, HAND, FAIR,
} from './data.js';

// a szomszédok, a vadak és a vásár állapota
const VILLAGE = () => ({ nests: {}, scare: {}, bites: HAND.bites, folk: {}, visit: null, nextVisit: 4, fox: null, nextFox: 14, fair: null });
export const T_RAW = 0, T_SOWN = 1, T_CUT = 2;   // csempeállapotok egy táblán belül

export class Sim {
  constructor(save, opt = {}) {
    this.handlers = {};
    const m = save ? save.map : [opt?.map ?? 1 + Math.floor(Math.random() * 99999), opt?.land], at = setMap(...(Array.isArray(m) ? m : [0])); this.map = [at.seed, at.land]; this.off = at.off;      // a térkép kódja és a táj
    this.flat = baseGrid(); this.grid = [...this.flat];
    if (save) this.load(save); else this.fresh(opt);
  }
  on(type, fn) { (this.handlers[type] ||= []).push(fn); return this; }
  emit(type, data) { for (const fn of this.handlers[type] || []) fn(data); }

  rnd() {                                  // mulberry32: a mentés után is ugyanúgy folytatódik
    this.seed = (this.seed + 0x6d2b79f5) | 0;
    let t = Math.imul(this.seed ^ (this.seed >>> 15), 1 | this.seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  gauss() { return (this.rnd() + this.rnd() + this.rnd() - 1.5) / 1.5; }

  // --- kezdés, mentés -----------------------------------------------------
  get k() { return DIFF[this.diff]; }
  get risk() { return this.k.risk * this.taj.risk; }
  get fieldTile() { return Math.round(COST.fieldTile * this.taj.field / 10) * 10; }
  get taj() { return LAND[this.map[1]]; }
  dice(n) { this.seed = mix(this.base, this.day * 8 + n) | 0; }      // naponta újrakevert véletlen: azonos térképen mindenkinél ugyanaz az idő, az ár és a rendelés
  fresh(opt) {
    this.base = this.map[0] ? mix(this.map[0], 77) | 0 : (Math.random() * 2 ** 31) | 0; this.seed = this.base; this.diff = DIFF[opt.diff] ? opt.diff : 'kozepes';
    Object.assign(this, {
      time: 0, day: 0, money: this.k.money, loan: 50000, dung: 0, insured: false, negDays: 0, rescued: false, over: false,
      stock: { kukorica: 30 }, fields: [], buildings: [], machines: [], orders: [], nextId: 1, reputation: 3,
      done: [], letter: 1, pieces: {}, ledger: {}, lastLedger: null, nextOrder: 2, roads: new Set(), roadJobs: [], roadWork: 0, fuel: 0, dogHappy: 0, ...VILLAGE(),
      stats: { sown: 0, harvests: 0, sales: 0, fieldsMade: 0, orders: 0, pets: 0, kinds: [], made: {}, turns: 0, hand: {}, fairBest: 0, fairWins: 0 },
    });
    this.name = opt.name || ''; this.daily = opt.daily || null; this.result = null; this.seasons = []; if (this.daily) this.letter = 99;
    this.prices = {};
    for (const k in GOODS) this.prices[k] = { f: 0.92 + this.rnd() * 0.2, hist: [], s: 0 };
    for (let d = 0; d < 20; d++) this.movePrices();
    this.weather = 'napos';
    this.forecast = ['felhos', 'eso', 'napos', 'napos'];
    this.putFixed('haz', 11, 11); this.putFixed('gepszin', 16, 12); this.putFixed('gemes', 11, 14); this.putFixed('malom', 3, 2);
    const S = map.start; for (const [k, at] of startSites(this.k.start)) this.putBuilding(k, ...at, true);      // a nehézség dönti el, mi áll már
    const a = this.putField(...S.ripe, true), b = this.putField(...S.bare, true);
    this.firstRoad(); this.scatterTrees();
    Object.assign(a, { crop: 'buza', stage: 'no', growth: 0.8, moist: 62 }); a.tiles.fill(T_SOWN);
    b.moist = 55;
    this.addMachine('traktor'); this.addMachine('kombajn');
  }
  firstRoad() { for (let j = 17; j < 21; j++) if (this.isFree(13, j)) { this.grid[idx(13, j)] = 'ut'; this.roads.add(idx(13, j)); } }      // néhány csempe út jár a tanyával
  scatterTrees() {
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const kind = this.grid[idx(i, j)], r = hash(i * 3.1 + 1 + this.off, j * 2.7 + 5);
      const edge = Math.min(i, j, N - 1 - i, N - 1 - j);
      let p = 0;
      if (kind === 'domb') p = 0.34;
      else if (kind === null) p = edge < 1 ? 0.24 : edge < 2 ? 0.1 : (i < 13 && j < 10) || (i > 21 && j < 10) ? 0.09 : (j < 10 ? 0.03 : 0.012); if (j < 11 || edge < 2 || kind === 'domb') p *= this.taj.trees;
      if (r < p) this.putBuilding('fa', i, j, true);
    }
  }
  save() {
    const keep = ['map', 'base', ...['daily', 'result', 'seasons', 'name'].filter(k => this[k]?.length || (this[k] !== null && this[k] !== undefined && typeof this[k] === 'number')), 'seed', 'time', 'day', 'money', 'loan', 'negDays', 'rescued', 'over', 'stock', 'orders', 'nextId', 'reputation', 'done', 'letter', 'pieces', 'ledger', 'lastLedger', 'nextOrder', 'stats', 'weather', 'forecast', 'prices', 'roadJobs', 'fuel', 'dogHappy', 'diff', 'dung', 'insured', ...Object.keys(VILLAGE())];
    const o = { v: 2 };
    for (const k of keep) o[k] = this[k];
    o.fields = this.fields.map(({ busy, full, ...f }) => ({ ...f, tiles: Array.from(f.tiles).join('') }));
    o.buildings = this.buildings.map(b => [b.id, b.type, b.i, b.j, b.fixed ? 1 : 0, b.happy | 0, b.left ? Math.round(b.left * 100) / 100 : 0, ...(b.rec || b.off ? [b.rec || null, b.off ? 1 : 0] : [])]);
    o.machines = this.machines.map(m => [m.type, Math.round(m.wear * 10) / 10, m.broken || 0, m.fix || 0, m.lvl]);
    o.roads = [...this.roads];
    return JSON.parse(JSON.stringify(o));
  }
  load(o) {
    const { fields, buildings, machines, roads, goal, ...rest } = o;
    Object.assign(this, { name: '', daily: null, result: null, seasons: [], roadJobs: [], fuel: 0, dogHappy: 0, diff: 'kozepes', dung: 0, insured: false, pieces: {}, done: GOALS.filter(g => !g.uj).slice(0, goal || 0).map(g => g.id), letter: 99, ...VILLAGE() }, structuredClone(rest)); this.stats.made ||= {}; this.stats.turns ||= 0; this.stats.hand ||= {}; this.stats.fairBest ||= 0; this.stats.fairWins ||= 0;
    if ((o.v || 1) < 2) { const c = GOALS.find(g => !g.uj && !this.done.includes(g.id))?.ch ?? 99; for (const g of GOALS) if (g.uj && g.ch < c && g.ch < 6) this.done.push(g.id); }      // régi mentés: az utólag betett célok nem visznek vissza korábbi fejezetbe
    this.base ??= this.seed; this.map = Array.isArray(o.map) ? this.map : [0, 'patak']; this.letter = this.daily ? 99 : this.letter === 99 ? Math.min(this.chapter, 2) : Math.min(this.letter, this.chapter); if (!DIFF[this.diff]) this.diff = 'kozepes';
    for (const k in GOODS) this.prices[k] ||= { f: 1, hist: [GOODS[k].price], s: 0 };
    this.roads = new Set(roads || []); this.roadWork = 0;
    for (const k of this.roads) this.grid[k] = 'ut'; for (const k of this.roadJobs) this.grid[k] = 'utalap';
    this.fields = []; this.buildings = []; this.machines = [];
    for (const [id, type, i, j, fixed, happy, left, rec, off] of buildings) {
      const b = fixed ? this.putFixed(type, i, j) : this.putBuilding(type, i, j, true);
      b.id = id; b.happy = happy; if (left) b.left = left; if (rec) b.rec = rec; if (off) b.off = true;
    }
    for (const f of fields) {
      const g = { ...f, tiles: Uint8Array.from(f.tiles, Number) }; g.soil ??= SOIL.start; g.last ??= f.lastCrop ? CROPS[f.lastCrop].fam : null; g.run ??= f.lastCrop ? 1 : 0; g.rot ??= 1;
      this.fields.push(g); this.markField(g);
    }
    for (const t of machines) { const [type, wear, broken, fix, lvl] = Array.isArray(t) ? t : [t], m = this.addMachine(type); Object.assign(m, { lvl: lvl || 1, wear: wear || 0, broken: broken || null, fix: fix || 0 }); }   // régi mentés: csak a gép neve
    for (const q of this.orders) if (typeof q.who === 'string') q.who = Math.max(0, LANGS.hu.customers.indexOf(q.who));   // régi mentés: még névvel
    this.nextId = o.nextId; if (!roads) this.firstRoad();
  }

  // --- idő ----------------------------------------------------------------
  get season() { return Math.floor(this.day / SEASON_DAYS) % 4; }
  get year() { return Math.floor(this.day / (SEASON_DAYS * 4)) + 1; }
  get dayOfSeason() { return this.day % SEASON_DAYS + 1; }
  get seasonName() { return L.seasons[this.season]; }

  tick(dt) {
    if (this.over) return;
    const d = dt / DAY_SEC;
    for (const f of this.fields) this.growField(f, d);
    this.progress(d);
    this.time += d;
    while (this.time >= 1) { this.time -= 1; this.newDay(); }
  }

  // ami menet közben készül: épületek, utak, javítások
  progress(d) {
    for (const b of this.buildings) if (b.left && (b.left -= d) <= 0) { delete b.left; this.emit('buildingDone', b); this.toast(L.msg.built(BUILDINGS[b.type].name), 'jo', b); }
    for (const id in this.pieces) { const p = this.pieces[id]; if (p.left && (p.left -= d) <= 0) { delete p.left; this.emit('pieceDone', id); this.toast(L.msg.built(PIECES[id].name), 'jo'); } }
    if (this.roadJobs.length) for (this.roadWork += d * ROAD_PACE; this.roadWork >= 1 && this.roadJobs.length; this.roadWork--) { const k = this.roadJobs.shift(); this.grid[k] = 'ut'; this.roads.add(k); this.emit('road', k); }
    for (const m of this.machines) if (m.fix && (m.fix -= d) <= 0) { m.fix = 0; m.wear = m.broken ? Math.max(0, m.wear - 40) : 0; const was = m.broken; m.broken = null; this.toast(was ? L.msg.repaired(MACHINES[m.type].name) : L.msg.serviced(MACHINES[m.type].name), 'jo', m); this.emit('machine', m); }
  }

  growField(f, d) {
    const w = WEATHER[this.weather], c = CROPS[f.crop];
    const need = c && f.stage !== 'ures' ? c.water : 0.6;
    f.moist = clamp(f.moist + (w.rain - EVAP[this.season] * w.evap * this.taj.evap * need) * d, 0, 100);
    if (f.irrig && f.pumpOn && f.moist < 72 && this.season !== 3) { f.moist = Math.min(74, f.moist + 30 * d); f.pumped = (f.pumped || 0) + d; }      // csak a kiszivattyúzott vízért kell fizetni
    f.soil = Math.min(100, f.soil + d * (['ures', 'tarlo'].includes(f.stage) ? SOIL.rest : SOIL.grow));
    if (f.stage !== 'no') return;
    f.growth = Math.min(1, f.growth + d / c.days * c.grow[this.season] * this.moistFactor(f));
    if (f.growth >= 1) {
      f.stage = 'erett'; f.ripeDays = 0;
      this.emit('ripe', f); this.emit('field', f);
      this.toast(L.msg.ripe(c.name, f.w, f.d), 'jo', f);
      if (f.auto) this.queue(f, 'harvest');
    }
  }
  moistFactor(f) { return f.moist < 12 ? 0.1 : f.moist < 26 ? 0.5 : f.moist < 40 ? 0.8 : f.moist > 94 ? 0.85 : 1; }

  // --- talajerő, vetésváltás -----------------------------------------------
  rotation(f, k) { return f.last !== CROPS[k].fam ? 1 : SOIL.repeat[Math.min(f.run, SOIL.repeat.length) - 1]; }
  soilK(f) { return 0.45 + 0.65 * f.soil / 100; }
  yieldK(f) { return (0.35 + 0.65 * f.health / 100) * this.beeBonus(f) * this.soilK(f) * (f.rot || 1) * (f.early || 1) * (1 + (HAND.care - 1) * (f.hand || 0)); }
  dungPlan(f) { const need = Math.round(f.w * f.d * SOIL.dungTile * 10) / 10, own = Math.min(need, this.dung); return { need, own, cost: Math.round(f.w * f.d * COST.dung * (1 - own / need)) }; }
  spreadDung(f) {
    const p = this.dungPlan(f); if (f.soil >= 97 || !this.afford(p.cost)) return false;
    if (p.cost) this.spend(p.cost, 'Trágyázás'); this.dung = Math.round((this.dung - p.own) * 10) / 10; f.soil = Math.min(100, f.soil + SOIL.dung); this.emit('field', f); this.emit('dung', f); return true;
  }

  rollWeather(dayIndex) {
    const odds = WEATHER_ODDS[Math.floor(dayIndex / SEASON_DAYS) % 4];
    if (this.forecast?.at(-1) === 'hoseg' && dayIndex % SEASON_DAYS && this.rnd() < 0.5) return 'hoseg';      // a hőség sokszor napokig kitart: aszály
    let r = this.rnd() * Object.values(odds).reduce((a, b) => a + b);
    for (const k in odds) if ((r -= odds[k]) <= 0) return k;
    return 'napos';
  }

  newDay() {
    const oldSeason = this.season;
    this.day++;
    this.weather = this.forecast.shift(); this.dice(1);
    this.forecast.push(this.rollWeather(this.day + 4));
    if (this.season !== oldSeason) {
      if (this.daily) this.seasons.push(Math.round(this.money - this.loan) - this.seasons.reduce((a, b) => a + b, Math.round(this.k.money) - 50000));
      this.lastLedger = this.ledger; this.ledger = {};
      this.emit('season', this.season);
      this.toast(L.msg.season[this.season], 'hir');
    }
    this.emit('weather', this.weather);

    // növények egészsége
    for (const f of this.fields) {
      const c = CROPS[f.crop];
      if (f.stage === 'no' || f.stage === 'erett') {
        let dh = 1;
        if (f.moist < 12) dh -= this.weather === 'hoseg' ? 11 : 7;
        if (this.weather === 'vihar' && f.growth > 0.35) { const hit = Math.min(f.health, (f.stage === 'erett' ? 17 : 9) * (0.7 + this.rnd() * 0.7) * this.risk); dh -= hit; this.claim(f, hit / 100 * 0.65); }
        if (this.weather === 'jeg' && f.growth > 0.12) { const hit = Math.min(f.health, (16 + this.rnd() * 16) * this.risk); dh -= hit; this.claim(f, hit / 100 * 0.65); }      // a jég a fiatal növényt is elveri
        if (this.season === 3 && !c.hardy) dh -= 24;
        if (f.stage === 'erett' && ++f.ripeDays > 8) dh -= 6;
        f.health = clamp(f.health + dh, 0, 100);
        if (f.health <= 0) {
          this.toast(L.msg.died(c.name), 'baj', f); this.claim(f, 0.4);
          this.clearCrop(f);
        }
      }
      if (f.pumped > 0.01) this.spend(this.pumpCost(f) * Math.min(1, f.pumped), 'Öntözés'); f.pumped = 0;
      this.emit('field', f);
    }

    if (this.payout > 0) { this.earn(this.payout, 'Biztosítás'); this.toast(L.msg.payout(L.ft(this.payout)), 'jo'); this.payout = 0; }
    if (this.insured) this.spend(this.premium(), 'Biztosítás');

    // állatok, méhek
    for (const b of this.buildings) {
      const B = BUILDINGS[b.type];
      if (!B || b.fixed || b.left) continue;
      if (B.upkeep) this.spend(B.upkeep * this.k.cost, 'Fenntartás'); if (B.animal) this.dung = Math.min(120, Math.round((this.dung + MANURE[B.animal]) * 10) / 10);
      if (!B.out) continue;
      if (this.scare[b.id]) { if (--this.scare[b.id] <= 0) delete this.scare[b.id]; this.feed(B.feed); continue; }      // a rókától megijedt tyúkok nem tojnak
      let k = 1 + 0.15 * (b.happy > 0 ? 1 : 0) + (B.animal && this.friend('erzsi') ? 0.1 : 0);
      if (b.happy > 0) b.happy--;
      if (B.feed) this.feed(B.feed);
      if (B.bee) { if (this.season > 1) continue; k *= this.taj.honey; }
      else if (this.weather === 'hoseg') k *= 0.85;
      for (const g in B.out) {
        const got = this.addStock(g, g === 'tojas' ? Math.round(B.out[g] * k) : Math.round(B.out[g] * k * 10) / 10);
        if (got > 0) this.emit('product', { b, good: g, qty: got });
      }
    }
    this.craft(); this.tendPieces(oldSeason); this.dice(2); this.village();
    this.spend(this.farmCost(), 'Fenntartás');
    for (const m of this.machines) this.spend(MACHINES[m.type].upkeep * this.k.cost, 'Gépek');
    if (this.fuel > 0) { this.spend(this.fuel * COST.fuel * this.k.cost, 'Üzemanyag'); this.fuel = 0; }
    if (this.dogHappy > 0) this.dogHappy--;
    if (this.loan) this.spend(this.loan * LOAN.daily, 'Kamat');

    this.dice(3); this.movePrices();
    this.dice(4); this.moveOrders(); this.dice(5);

    // fizetésképtelenség
    if (this.money < 0) {
      this.negDays++;
      if (this.negDays === 1) this.toast(L.msg.red, 'baj');
      if (this.negDays >= 10) { this.over = true; if (!this.daily) this.emit('broke'); }
    } else this.negDays = 0;

    if (this.daily && this.result === null && (this.day >= 48 || this.over)) { this.result = Math.round(this.money - this.loan); this.over = true; this.emit('finish', this.result); }      // a napi kihívás egy évig tart
    this.emit('day', this.day);
  }

  // --- feldolgozás --------------------------------------------------------
  recipe(b) { const P = BUILDINGS[b.type].proc, k = P[b.rec] ? b.rec : Object.keys(P)[0]; return { good: k, ...P[k] }; }
  craft() {
    for (const b of this.buildings) {
      if (!BUILDINGS[b.type]?.proc || b.left) continue; b.idle = false; if (b.off) continue;
      const r = this.recipe(b); let q = 1; for (const k in r.in) q = Math.min(q, ((this.stock[k] || 0) - this.promised(k)) / r.in[k]);
      if (q < 0.1) { b.idle = true; continue; }
      const got = this.make(r.good, Math.round(r.out * q * (r.good === 'kenyer' && this.friend('juli') ? 1.2 : 1) * 10) / 10); if (!got) { b.idle = true; continue; }
      for (const k in r.in) this.stock[k] = Math.max(0, Math.round((this.stock[k] - r.in[k] * q) * 10) / 10);
      this.emit('product', { b, good: r.good, qty: got });
    }
  }
  make(k, q) { const got = this.addStock(k, k === 'kenyer' || k === 'bor' ? Math.round(q) : q); this.stats.made[k] = Math.round(((this.stats.made[k] || 0) + got) * 10) / 10; return got; }

  // --- makettdarabok ------------------------------------------------------
  hasPiece(id) { return !!this.pieces[id] && !this.pieces[id].left; }
  buyPiece(id) {
    const P = PIECES[id]; if (this.pieces[id] || this.chapter < P.ch || !this.afford(P.cost)) return false;
    this.spend(P.cost, 'Beruházás'); this.pieces[id] = { left: P.days, ...PIECE_START[id] }; this.emit('pieceNew', id); return true;
  }
  tendPieces(oldSeason) {
    const { szolo, erdo, to } = this.pieces, turned = this.season !== oldSeason, give = (id, k, q) => { const got = this.make(k, Math.round(q * 10) / 10); if (got) this.emit('pieceGoods', { id, good: k, qty: got }); };
    for (const id in this.pieces) if (!this.pieces[id].left) this.spend(PIECES[id].upkeep * this.k.cost, 'Fenntartás');
    if (szolo && !szolo.left) {
      const P = PIECES.szolo, d = this.dayOfSeason; if (turned && this.season === 0) { szolo.health = 100; szolo.care = false; if (szolo.must > 0) { const n = Math.round(szolo.must * P.wine); szolo.must = 0; give('szolo', 'bor', n); this.toast(L.msg.wine(n), 'jo'); } }
      if (['vihar', 'jeg'].includes(this.weather) && this.season > 0 && this.season < 3) szolo.health = Math.max(20, szolo.health - (12 + this.rnd() * 10) * this.risk);
      if (this.season === 2 && d > P.from && d <= P.to) { const q = P.yield / (P.to - P.from) * (szolo.care ? 1 : 0.5) * szolo.health / 100; if (szolo.wine) szolo.must = Math.round((szolo.must + q) * 10) / 10; else give('szolo', 'szolo', q); }
    }
    if (erdo && !erdo.left) { const M = PIECES.erdo.modes[erdo.mode]; erdo.health = clamp(erdo.health + M.grow, 0, 100); if (M.logs && erdo.health > 25) give('erdo', 'ronk', M.logs); else if (M.logs && erdo.mode === 2) { erdo.mode = 0; this.toast(L.msg.forestTired, 'baj'); } }
    if (to && !to.left && to.fish > 0) { this.feed(PIECES.to.feed); to.fish = Math.min(PIECES.to.max, Math.round((to.fish + PIECES.to.grow * (this.season === 3 ? 0.3 : this.season === 1 ? 1.3 : 1)) * 10) / 10); }
  }
  careVines() { const p = this.pieces.szolo; if (p.care || this.season > 1 || !this.afford(PIECES.szolo.care)) return false; this.spend(PIECES.szolo.care, 'Fenntartás'); p.care = true; return true; }
  stockPond() { const p = this.pieces.to; if (p.fish > 0 || this.season === 3 || !this.afford(PIECES.to.fry)) return false; this.spend(PIECES.to.fry, 'Beruházás'); p.fish = 5; return true; }
  fishPond() { const p = this.pieces.to; if (p.fish < 20) return 0; const got = this.make('hal', p.fish); if (!got) { this.toast(L.msg.fullStore, 'baj'); return 0; } p.fish = Math.round((p.fish - got) * 10) / 10; if (p.fish < 5) p.fish = 0; this.emit('pieceGoods', { id: 'to', good: 'hal', qty: got }); return got; }

  // --- pénz és raktár -----------------------------------------------------
  toast(text, kind = 'hir', at) { this.emit('toast', { text, kind, at }); }
  spend(n, cat) { n = Math.round(n); this.money -= n; this.ledger[cat] = (this.ledger[cat] || 0) - n; this.emit('money'); }
  earn(n, cat) { n = Math.round(n); this.money += n; this.ledger[cat] = (this.ledger[cat] || 0) + n; this.emit('money'); }
  afford(n) {
    if (this.money >= n) return true;
    this.toast(L.msg.noMoney, 'baj'); return false;
  }
  get land() { return this.fields.reduce((s, f) => s + f.w * f.d, 0); }
  pumpCost(f) { return f.w * f.d * COST.irrigDay * (this.has('szelkut') ? 0.5 : 1); }
  premium() { return this.land * COST.insure; }
  claim(f, part) { if (this.insured) this.payout = (this.payout || 0) + Math.round(f.w * f.d * CROPS[f.crop].yield * GOODS[f.crop].price * part * 0.8); }      // a kár négyötöde jár vissza
  farmCost() { return (COST.farmDay + this.land * COST.landTile) * this.k.cost; }      // ház, adó, földbér
  dailyCost() { return this.farmCost() + this.loan * LOAN.daily + (this.insured ? this.premium() : 0) + this.k.cost * (this.machines.reduce((s, m) => s + MACHINES[m.type].upkeep, 0) + this.buildings.reduce((s, b) => s + (b.left ? 0 : BUILDINGS[b.type]?.upkeep || 0), 0)); }
  get capacity() { return BASE_STORAGE + this.buildings.reduce((s, b) => s + (b.left ? 0 : BUILDINGS[b.type]?.storage || 0), 0); }
  get used() { let s = 0; for (const k in this.stock) s += this.stock[k] * (BULK[k] || 1); return s; }
  addStock(k, q) {
    const room = Math.max(0, this.capacity - this.used) / (BULK[k] || 1);
    const got = Math.min(q, Math.floor(room * 10) / 10);
    if (got > 0) this.stock[k] = Math.round(((this.stock[k] || 0) + got) * 10) / 10;
    return got;
  }
  feed(q) {
    for (const k of ['lucerna', 'kukorica', 'buza', 'krumpli']) {
      const take = Math.min(q, this.stock[k] || 0);
      if (take > 0) { this.stock[k] = Math.round((this.stock[k] - take) * 10) / 10; q -= take; }
      if (q <= 0) return;
    }
    this.spend(q * GOODS.kukorica.price * COST.feedPrice, 'Takarmány');
  }
  has(type) { return this.buildings.some(b => b.type === type && !b.left); }

  // --- piac ---------------------------------------------------------------
  movePrices() {
    for (const k in GOODS) {
      const p = this.prices[k], c = CROPS[k];
      const goal = k === 'hal' ? [1, 0.9, 1, 1.5][this.season ?? 0] : c ? [1.08, 0.95, 0.94, 1.14][this.season ?? 0] + (k === 'tok' && this.season === 2 ? 0.3 : 0) : 1;
      p.f = clamp(p.f + (goal - p.f) * 0.09 + this.gauss() * 0.075, 0.5, 1.75); p.s = (p.s || 0) * (1 - SAT);
      p.hist.push(this.price(k));
      if (p.hist.length > 24) p.hist.shift();
    }
  }
  // minden eladott tétel telíti a piacot, és ez lassan múlik el: a sokféle termény többet ér, mint a sok egyféle
  glut(k, extra = 0) { return 1 / (1 + ((this.prices[k].s || 0) + extra) / GOODS[k].depth); }
  basePrice(k) { return GOODS[k].price * this.prices[k].f * this.k.price * (this.fair ? FAIR.price : 1); }
  price(k) { return Math.round(this.basePrice(k) * this.glut(k)); }
  quote(k, q) { const D = GOODS[k].depth, s = D + (this.prices[k].s || 0); return { total: Math.round(this.basePrice(k) * D * Math.log((s + q) / s)), drop: 1 - s / (s + q) }; }
  sell(k, q) {
    q = Math.min(q, this.stock[k] || 0);
    if (q <= 0) return 0;
    const { total } = this.quote(k, q);
    this.stock[k] = Math.round((this.stock[k] - q) * 10) / 10;
    this.prices[k].s = (this.prices[k].s || 0) + q;
    this.prices[k].hist[this.prices[k].hist.length - 1] = this.price(k);
    this.stats.sales += total;
    this.earn(total, 'Eladás');
    this.emit('sale', { good: k, qty: q, total });
    return total;
  }

  // --- megrendelések ------------------------------------------------------
  moveOrders() {
    for (const o of [...this.orders]) if (--o.left < 0) {
      this.orders.splice(this.orders.indexOf(o), 1);
      if (o.pinned) this.reputation = Math.max(1, this.reputation - 0.5);
      this.toast(L.msg.orderGone(L.customers[o.who]), 'hir');
    }
    if (--this.nextOrder <= 0 && this.orders.length < 3) {
      this.nextOrder = 3 + Math.floor(this.rnd() * 5);
      const pool = [];
      for (const k in CROPS) pool.push(k, ...(this.stats.kinds.includes(k) || this.fields.some(f => f.crop === k) ? [k, k, k] : []));
      for (const b of this.buildings) if (!b.left) for (const g in { ...BUILDINGS[b.type]?.out, ...BUILDINGS[b.type]?.proc }) pool.push(g, g);
      for (const [id, g] of [['szolo', 'bor'], ['erdo', 'ronk'], ['to', 'hal']]) if (this.hasPiece(id)) pool.push(g, g);
      const good = pool[Math.floor(this.rnd() * pool.length)];
      const base = CROPS[good] ? 25 + this.rnd() * 65 : { tojas: 60, tej: 80, gyapju: 14, mez: 7, liszt: 22, kenyer: 130, orolt: 40, sajt: 6, bor: 45, ronk: 16, hal: 20 }[good] * (0.7 + this.rnd());
      const qty = Math.max(5, Math.round(base / 5) * 5);
      const pay = Math.round(GOODS[good].price * this.k.price * qty * (1.22 + this.rnd() * 0.25 + this.reputation * 0.03) / 100) * 100;
      const o = { id: this.nextId++, who: Math.floor(this.rnd() * L.customers.length), good, qty, pay, left: CROPS[good] ? 14 + Math.floor(this.rnd() * 10) : 9 + Math.floor(this.rnd() * 6) };
      this.orders.push(o);
      this.toast(L.msg.orderNew(L.customers[o.who], qty, good), 'hir');
      this.emit('orders');
    }
  }
  fulfil(id) {
    const o = this.orders.find(x => x.id === id);
    if (!o || (this.stock[o.good] || 0) < o.qty) return false;
    this.stock[o.good] = Math.round((this.stock[o.good] - o.qty) * 10) / 10;
    this.orders.splice(this.orders.indexOf(o), 1);
    this.stats.orders++; this.stats.sales += o.pay;
    this.reputation = Math.min(5, this.reputation + 0.25);
    this.earn(o.pay, 'Megrendelés');
    this.emit('sale', { good: o.good, qty: o.qty, total: o.pay, order: true });
    this.emit('orders');
    return true;
  }

  // --- bank ---------------------------------------------------------------
  borrow() {
    if (this.loan >= LOAN.max) return;
    this.loan += LOAN.step; this.money += LOAN.step; this.emit('money');
  }
  repay() {
    const n = Math.min(LOAN.step, this.loan, Math.max(0, this.money));
    if (n > 0) { this.loan -= n; this.money -= n; this.emit('money'); }
  }
  rescue() {                               // egyszeri átütemezés csőd helyett
    this.rescued = true; this.over = false; this.negDays = 0;
    this.loan += Math.abs(this.money) + 60000; this.money = 60000; this.emit('money');
  }

  // --- táblák -------------------------------------------------------------
  cell(i, j) { return inMap(i, j) ? this.grid[idx(i, j)] : 'szel'; }
  isFree(i, j) { return this.cell(i, j) === null; }
  // fát útban lévőnek nem veszünk, de a kivágása pénzbe kerül
  open(i, j) { return this.isFree(i, j) || (this.cell(i, j)?.type === 'fa' && this.flat[idx(i, j)] === null); }
  fell(list) { let n = 0; for (const [i, j] of list) { const b = this.cell(i, j); if (b?.type === 'fa') { this.drop(b); n++; } } return n; }
  trees(list) { return list.filter(([i, j]) => this.cell(i, j)?.type === 'fa').length; }
  checkField(i, j, w, d) {
    if (w < FIELD_MIN || d < FIELD_MIN) return { ok: false, why: L.msg.fieldMin(FIELD_MIN) };
    const area = []; for (let b = 0; b < d; b++) for (let a = 0; a < w; a++) area.push([i + a, j + b]);
    if (area.some(([a, b]) => !this.open(a, b))) return { ok: false, why: L.msg.blocked };
    return { ok: true, cost: w * d * this.fieldTile + this.trees(area) * COST.clearTree, area };
  }
  buildField(i, j, w, d) {
    const c = this.checkField(i, j, w, d);
    if (!c.ok) { this.toast(c.why, 'baj'); return null; }
    if (!this.afford(c.cost)) return null;
    this.spend(c.cost, 'Beruházás'); this.stats.fieldsMade++; this.fell(c.area);
    return this.putField(i, j, w, d);
  }
  putField(i, j, w, d) {
    const f = { id: this.nextId++, i, j, w, d, crop: null, stage: 'ures', growth: 0, moist: 50, health: 100, irrig: false, pumpOn: true, auto: false, job: null, ripeDays: 0, soil: SOIL.start + this.taj.soil, last: null, run: 0, rot: 1, tiles: new Uint8Array(w * d) };
    this.fields.push(f); this.markField(f); this.emit('fieldNew', f);
    return f;
  }
  markField(f) { for (let b = 0; b < f.d; b++) for (let a = 0; a < f.w; a++) this.grid[idx(f.i + a, f.j + b)] = f; }
  removeField(f) {
    if (f.busy) return this.toast(L.msg.busy, 'baj');
    for (let b = 0; b < f.d; b++) for (let a = 0; a < f.w; a++) this.grid[idx(f.i + a, f.j + b)] = null;
    this.fields.splice(this.fields.indexOf(f), 1);
    this.emit('fieldGone', f);
  }
  fieldAt(i, j) { const c = this.cell(i, j); return c && c.tiles ? c : null; }
  clearCrop(f) { Object.assign(f, { crop: null, stage: 'ures', growth: 0, health: 100, job: f.busy ? f.job : null }); f.tiles.fill(T_RAW); this.emit('field', f); }

  // beérik-e a fagyok előtt, ha most vetjük el (3 nap jut a traktorra, átlagos nedvességgel)
  makesIt(k) {
    const c = CROPS[k]; if (c.hardy) return true; let g = 0;
    for (let d = this.day + 3; Math.floor(d / SEASON_DAYS) % 4 !== 3; d++) if ((g += c.grow[Math.floor(d / SEASON_DAYS) % 4] / c.days * 0.93) >= 1) return true;
    return false;
  }
  canSow(f, k) { return CROPS[k].sow.includes(this.season); }
  sowCost(f, k) { return f.w * f.d * CROPS[k].seed; }
  orderSow(f, k) {
    if (f.job || !['ures', 'tarlo'].includes(f.stage)) return false;
    if (!this.canSow(f, k)) { this.toast(L.msg.cantSow(CROPS[k].name), 'baj'); return false; }
    if (!this.afford(this.sowCost(f, k))) return false;
    this.spend(this.sowCost(f, k), 'Vetés');
    Object.assign(f, { rot: this.rotation(f, k), crop: k, growth: 0, health: 100, stage: 'vetes', early: 1, cuts: 0, hand: 0, byHand: 0 });
    f.tiles.fill(T_RAW);
    this.queue(f, 'sow');
    this.emit('field', f);
    return true;
  }
  canEarly(f) { return f.stage === 'no' && f.growth >= 0.7 && !f.job; }      // vihar előtt a félérett termést is be lehet hozni
  orderHarvest(f, early) { if (f.job || !(f.stage === 'erett' || (early && this.canEarly(f)))) return false; f.early = f.stage === 'erett' ? 1 : Math.round(f.growth ** 2 * 100) / 100; this.queue(f, 'harvest'); return true; }
  queue(f, kind) {
    if (f.job) return;
    f.job = kind;
    if (kind === 'harvest') { f.stage = 'aratas'; f.reaped = 0; }
    this.emit('field', f);
  }
  jobTiles(f) { return f.job === 'sow' ? T_RAW : T_SOWN; }      // amit a gépnek még el kell végeznie

  // a gép átment egy csempén; false = várnia kell (tele a magtár)
  workTile(f, t, hand) {                   // hand: a gazda maga vezeti a gépet
    if (f.job === 'sow') {
      if (hand && f.tiles[t] === T_RAW) { f.byHand = (f.byHand || 0) + 1; this.hand('hajt'); }
      f.tiles[t] = T_SOWN;
    } else {
      if (f.tiles[t] !== T_SOWN) return true;
      const c = CROPS[f.crop], q = Math.round(c.yield * this.yieldK(f) * (hand ? HAND.care : 1) * 10) / 10;
      if (this.capacity - this.used < q) {
        if (!f.full) { f.full = true; this.toast(L.msg.full, 'baj', f); }
        return false;
      }
      f.full = false;
      if (hand) this.hand('hajt'); this.addStock(f.crop, q); f.reaped += q;
      f.tiles[t] = T_CUT;
    }
    this.emit('tile', { f, t });
    return true;
  }
  jobDone(f) {
    const c = CROPS[f.crop];
    if (f.job === 'sow') {
      f.stage = 'no'; f.growth = 0; this.stats.sown++; f.hand = Math.round((f.byHand || 0) / (f.w * f.d) * 100) / 100; f.byHand = 0;
    } else {
      this.stats.harvests++;
      if (!this.stats.kinds.includes(f.crop)) this.stats.kinds.push(f.crop);
      this.emit('reaped', { f, crop: f.crop, qty: Math.round(f.reaped) });
      this.toast(L.msg.harvested(Math.round(f.reaped), f.crop), 'jo', f);
      const same = f.last === c.fam; if (f.last && !same) this.stats.turns++; f.run = same && !c.regrow ? f.run + 1 : 1; f.last = c.fam; f.soil = clamp(f.soil - c.drain, 5, 100); f.early = 1; f.rot = 1;
      f.cuts = (f.cuts || 0) + 1;
      if (c.regrow && f.cuts < c.cuts) { f.stage = 'no'; f.growth = c.regrow; f.health = Math.max(70, f.health); f.tiles.fill(T_SOWN); }
      else { f.stage = 'tarlo'; f.lastCrop = f.crop; }
    }
    f.job = null; f.busy = false;
    this.emit('field', f);
  }
  beeBonus(f) {
    if (!CROPS[f.crop].bee) return 1;
    const cx = f.i + f.w / 2, cz = f.j + f.d / 2;
    return this.buildings.some(b => b.type === 'mehes' && !b.left && Math.hypot(b.i + 1 - cx, b.j + 0.5 - cz) <= BUILDINGS.mehes.range + Math.max(f.w, f.d) / 2) ? 1.2 : 1;
  }
  expected(f, early) { return Math.round(f.w * f.d * CROPS[f.crop].yield * this.yieldK(f) * (early ? f.growth ** 2 : 1)); }
  installIrrig(f) {
    const cost = f.w * f.d * COST.irrigTile;
    if (f.irrig || !this.afford(cost)) return;
    this.spend(cost, 'Beruházás'); f.irrig = true; f.pumpOn = true; this.emit('field', f); this.emit('irrig', f);
  }

  // --- épületek, gépek ----------------------------------------------------
  checkBuilding(type, i, j) {
    const B = BUILDINGS[type];
    for (let b = 0; b < B.d; b++) for (let a = 0; a < B.w; a++) if (!this.isFree(i + a, j + b)) return false;
    return true;
  }
  build(type, i, j) {
    if ((BUILDINGS[type].ch || 0) > this.chapter) return null;
    if (!this.checkBuilding(type, i, j)) { this.toast(L.msg.noFit, 'baj'); return null; }
    if (!this.afford(BUILDINGS[type].cost)) return null;
    this.spend(BUILDINGS[type].cost, 'Beruházás');
    return this.putBuilding(type, i, j, false, BUILDINGS[type].days);
  }
  putBuilding(type, i, j, quiet, days) {
    const B = BUILDINGS[type], b = { id: this.nextId++, type, i, j, w: B.w, d: B.d, happy: 0 }; if (days) b.left = days;
    return this.place(b, quiet);
  }
  putFixed(type, i, j) { const B = FIXED[type]; return this.place({ id: this.nextId++, type, i, j, w: B.w, d: B.d, fixed: true, happy: 0 }, true); }
  place(b, quiet) {
    for (let y = 0; y < b.d; y++) for (let x = 0; x < b.w; x++) this.grid[idx(b.i + x, b.j + y)] = b;
    this.buildings.push(b); this.emit('buildingNew', { b, quiet });
    return b;
  }
  removeBuilding(b) {
    if (b.fixed) return false;
    const B = BUILDINGS[b.type];
    if (b.type === 'fa') { if (!this.afford(COST.clearTree)) return false; this.spend(COST.clearTree, 'Beruházás'); }
    else this.earn(this.salvage(b), 'Visszabontás');
    this.drop(b); return true;
  }
  drop(b) {
    for (let y = 0; y < b.d; y++) for (let x = 0; x < b.w; x++) { const k = idx(b.i + x, b.j + y); this.grid[k] = this.flat[k]; }
    this.buildings.splice(this.buildings.indexOf(b), 1); this.emit('buildingGone', b);
  }
  salvage(b) { return BUILDINGS[b.type].cost * (b.left ? 0.8 : 0.5); }

  // --- utak ---------------------------------------------------------------
  // egyenes vagy L alakú nyomvonal; ami már út, az nem kerül pénzbe
  roadPath([ai, aj], [bi, bj]) {
    const out = [], flat = Math.abs(bi - ai) >= Math.abs(bj - aj), si = Math.sign(bi - ai), sj = Math.sign(bj - aj);
    const row = j => { for (let i = ai; ; i += si) { out.push([i, j]); if (i === bi) break; } }, col = i => { for (let j = aj; ; j += sj) { out.push([i, j]); if (j === bj) break; } };
    if (flat) { row(aj); if (sj) { out.pop(); col(bi); } } else { col(ai); if (si) { out.pop(); row(bj); } }
    return out;
  }
  checkRoad(path) {
    const fresh = path.filter(([i, j]) => !['ut', 'utalap'].includes(this.cell(i, j)));
    if (fresh.some(([i, j]) => !this.open(i, j))) return { ok: false, why: L.msg.blocked };
    return { ok: fresh.length > 0, why: L.msg.roadThere, cost: fresh.length * COST.roadTile + this.trees(fresh) * COST.clearTree, fresh };
  }
  buildRoad(path) {
    const c = this.checkRoad(path); if (!c.ok) { this.toast(c.why, 'baj'); return false; }
    if (!this.afford(c.cost)) return false;
    this.spend(c.cost, 'Beruházás'); this.fell(c.fresh); for (const [i, j] of c.fresh) { this.grid[idx(i, j)] = 'utalap'; this.roadJobs.push(idx(i, j)); }
    this.emit('roadNew'); return true;
  }
  removeRoad(i, j) {
    const k = idx(i, j); if (!this.roads.has(k) && !this.roadJobs.includes(k)) return false;
    this.roads.delete(k); this.roadJobs = this.roadJobs.filter(q => q !== k); this.grid[k] = null; this.earn(COST.roadTile * 0.4, 'Visszabontás'); this.emit('road', k); return true;
  }

  // --- gépek állapota -------------------------------------------------------
  // hol jár a gép: ettől függ a tempó, a fogyasztás és a kopás
  ground(m) { return m.state === 'munka' || (m.state === 'kezi' && m.work) ? 'work' : this.cell(Math.floor(m.x + N / 2), Math.floor(m.z + N / 2)) === 'ut' ? 'road' : 'off'; }
  pace(m) { const g = this.ground(m); return g === 'work' ? GROUND.work : g === 'road' ? 1 : GROUND.off * UPGRADE.off ** (m.lvl - 1) * (['eso', 'vihar', 'ho', 'jeg'].includes(this.weather) ? GROUND.mud : 1); }
  drove(m, tiles) {
    const M = MACHINES[m.type], r = RUN[this.ground(m)]; this.fuel += tiles * r.fuel * M.thirst * UPGRADE.fuel ** (m.lvl - 1); m.wear = Math.min(100, m.wear + tiles * r.wear * UPGRADE.wear ** (m.lvl - 1));
    if (this.day >= BREAK.grace && this.rnd() < tiles * BREAK.base * this.k.brk * (1 + (m.wear / 38) ** 2)) this.breakDown(m);
  }
  breakDown(m) {
    const [a, b] = BREAK.cost; m.broken = Math.round(MACHINES[m.type].cost * (a + this.rnd() * (b - a)) * this.k.cost / 100) * 100; m.fix = 0; m.wear = Math.max(m.wear, 45);
    this.toast(L.msg.broke(MACHINES[m.type].name), 'baj', m); this.emit('broken', m);
  }
  repairCost(m, fast) { return Math.round(m.broken * (fast ? BREAK.fast : 1) * (this.friend('pista') ? 0.6 : 1) / 100) * 100; }
  repair(m, fast) {                        // hitelre is megcsinálják, különben a gép örökre ott maradna
    if (!m.broken || m.fix) return false;
    this.spend(this.repairCost(m, fast), 'Javítás'); m.fix = fast ? 1 : BREAK.days; this.emit('machine', m); return true;
  }
  serviceCost(m) { return Math.round(MACHINES[m.type].service * this.k.cost / 100) * 100; }
  service(m) {
    const c = this.serviceCost(m); if (m.broken || m.fix || m.state !== 'all' || !this.afford(c)) return false;
    this.spend(c, 'Javítás'); m.fix = 0.5; this.emit('machine', m); return true;
  }

  upgradeCost(m) { return m.lvl >= UPGRADE.max ? 0 : Math.round(MACHINES[m.type].cost * UPGRADE.cost[m.lvl - 1] / 1000) * 1000; }
  upgrade(m) { const c = this.upgradeCost(m); if (!c || m.broken || m.fix || m.state !== 'all' || !this.afford(c)) return false; this.spend(c, 'Beruházás'); m.lvl++; m.wear = 0; this.emit('machineUp', m); return true; }

  buildingAt(i, j) { const c = this.cell(i, j); return c && c.type ? c : null; }
  buyMachine(type) {
    const M = MACHINES[type];
    if (this.machines.filter(m => m.type === type).length >= M.max || !this.afford(M.cost)) return false;
    this.spend(M.cost, 'Beruházás'); this.addMachine(type); return true;
  }
  addMachine(type) {
    const taken = new Set(this.machines.map(m => m.slot));
    let slot = type === 'traktor' ? 0 : 4;
    while (taken.has(slot)) slot += type === 'traktor' ? 1 : -1;
    const x = tileX(PARK_I + slot), z = tileX(PARK_J);
    const m = { id: this.nextId++, type, slot, home: [x, z], x, z, h: Math.PI / 2, state: 'all', v: 0, work: false, lvl: 1, wear: 0, broken: null, fix: 0 };
    this.machines.push(m); this.emit('machineNew', m);
    return m;
  }
  pet(b) { if (b) b.happy = 2; else this.dogHappy = 3; this.stats.pets++; this.hand('simogat'); }

  // --- kézi munka séta közben -------------------------------------------------
  hand(k) { this.stats.hand[k] = (this.stats.hand[k] || 0) + 1; for (const id in this.folk) { const q = this.folk[id], a = this.ask(id); if (q.on && a?.act === k && this.stats.hand[k] - q.base === a.n) this.toast(L.msg.askReady(L.folk[id].name), 'jo'); } }
  collectEgg(b) { if (!(this.nests[b.id] > 0)) return 0; this.nests[b.id]--; const got = this.addStock('tojas', HAND.egg); this.hand('tojas'); return got; }
  water(f) { f.moist = Math.min(92, f.moist + HAND.water / (f.w * f.d)); this.hand('locsol'); this.emit('field', f); }
  hook() { if (this.bites <= 0) return 0; this.bites--; this.hand('horgasz'); return this.make('hal', Math.round((0.3 + this.rnd() * 0.5) * 10) / 10); }

  // --- falu: tojás a fészekben, róka, szomszédok, vásár -----------------------
  village() {
    this.bites = HAND.bites + this.taj.bites;
    const yards = this.buildings.filter(b => b.type === 'tyuk' && !b.left);
    for (const b of yards) { if (this.scare[b.id]) { this.nests[b.id] = 0; continue; } if (this.friend('bence') && this.nests[b.id] > 0) this.addStock('tojas', this.nests[b.id] * HAND.egg); this.nests[b.id] = HAND.nest; }      // Bence összeszedi, ami ott maradt
    if (this.fox) { if (--this.fox.left <= 0) this.foxArrives(); }
    else if (yards.length && this.day > 16 && --this.nextFox <= 0) { this.nextFox = Math.round(((this.season === 3 ? 9 : 14) + this.rnd() * 9) / this.taj.fox); this.fox = { b: yards[Math.floor(this.rnd() * yards.length)].id, left: 3 }; this.emit('fox'); this.toast(L.msg.fox, 'baj'); }
    if (this.visit && --this.visit.left <= 0) { this.visit = null; this.emit('visit'); }
    if (!this.visit && --this.nextVisit <= 0) {
      const who = Object.keys(FOLK).filter(k => { const a = this.ask(k); return a && !this.folk[k]?.on && a.ch <= this.chapter; });
      if (!who.length) this.nextVisit = 3; else this.come(who[Math.floor(this.rnd() * who.length)]);
    }
    const d = this.dayOfSeason; if (this.season === 2 && d === FAIR.from) { this.fair = { left: FAIR.days, rank: null }; this.emit('fair'); this.toast(L.msg.fair, 'jo'); } else if (this.fair && --this.fair.left <= 0) { this.fair = null; this.emit('fair'); }
  }
  foxArrives() { this.foxDone(this.rnd() < (this.dogHappy > 0 ? 0.85 : 0.5)); }      // ha senki sem kergeti el, a puli megpróbálja
  foxDone(saved, mine) {                   // mine: a gazda maga kergette el
    const f = this.fox; if (!f) return; this.fox = null; const b = this.buildings.find(q => q.id === f.b); if (mine) this.hand('roka');
    if (saved) this.toast(mine ? L.msg.foxChased : L.msg.foxDog, 'jo'); else if (b) { this.scare[b.id] = 3; this.nests[b.id] = 0; this.toast(L.msg.foxWon, 'baj'); }
    this.emit('foxGone', { saved, mine });
  }

  // --- szomszédok ---------------------------------------------------------
  friend(id) { return (this.folk[id]?.n || 0) >= FRIEND; }
  get helped() { let n = 0; for (const k in this.folk) n += this.folk[k].n; return n; }
  ask(id) { return FOLK[id].asks[this.folk[id]?.n || 0] || null; }
  come(id) { const a = this.ask(id), q = this.folk[id] ||= { n: 0, on: false, base: 0 }; q.on = true; q.base = a.act ? this.stats.hand[a.act] || 0 : 0; this.visit = { who: id, left: 4 }; this.nextVisit = 4 + Math.floor(this.rnd() * 3); this.toast(L.msg.visit(L.folk[id].name), 'hir'); this.emit('visit'); }
  promised(k) { let n = 0; for (const id in this.folk) { const a = this.folk[id].on && this.ask(id); if (a?.good === k) n += a.n; } return n; }      // az üzemek félreteszik, amit egy szomszéd kért
  askDone(id) { const a = this.ask(id), q = this.folk[id]; return !a || !q?.on ? 0 : Math.min(a.n, a.act ? (this.stats.hand[a.act] || 0) - q.base : this.stock[a.good] || 0); }
  askPay(id) { const a = this.ask(id); return a.good ? Math.round(GOODS[a.good].price * a.n * 1.5 / 500) * 500 + 1500 : 3000 + 2500 * (this.folk[id]?.n || 0); }
  help(id) {
    const a = this.ask(id), q = this.folk[id]; if (!a || !q?.on || this.askDone(id) < a.n) return false;
    const pay = this.askPay(id); if (a.good) this.stock[a.good] = Math.round((this.stock[a.good] - a.n) * 10) / 10;
    q.on = false; q.n++; this.earn(pay, 'Szomszédok'); if (q.n === FOLK[id].asks.length) this.earn(30000, 'Szomszédok');
    this.emit('helped', { id, n: q.n }); return true;
  }

  // --- vásár --------------------------------------------------------------
  showNeeds(k) { return FAIR.show[k] || 5; }
  enterFair(list) {                        // legfeljebb három áruval lehet nevezni; a feldolgozott áru és a jó hírnév számít a legtöbbet
    list = [...new Set(list)].slice(0, 3); if (!this.fair || this.fair.rank || !list.length || list.some(k => (this.stock[k] || 0) < this.showNeeds(k))) return null;
    for (const k of list) this.stock[k] = Math.round((this.stock[k] - this.showNeeds(k)) * 10) / 10;
    const mine = Math.round(list.reduce((s, k) => s + (FAIR.points[k] || 14), 0) + this.reputation * 2 + this.rnd() * 12), table = [{ who: -1, p: mine }, ...[0, 1, 2].map(i => ({ who: i, p: Math.round(44 + Math.min(this.year, 9) * 5 + this.rnd() * 26) }))].sort((a, b) => b.p - a.p || a.who - b.who);
    const rank = table.findIndex(q => q.who < 0) + 1; this.fair.rank = rank; this.fair.table = table; this.stats.fairBest = this.stats.fairBest ? Math.min(this.stats.fairBest, rank) : rank;
    if (rank === 1) this.stats.fairWins++; if (FAIR.prize[rank - 1]) this.earn(FAIR.prize[rank - 1], 'Jutalom'); this.reputation = Math.min(5, this.reputation + [0.5, 0.25, 0.25, 0][rank - 1]); this.emit('fairDone', rank); return rank;
  }

  // --- fejezetek és célok ---------------------------------------------------
  herds() { return new Set(this.buildings.filter(b => !b.left && BUILDINGS[b.type]?.animal).map(b => b.type)).size; }
  get goal() { return this.done.length; }
  get chapter() { for (const g of GOALS) if (!this.done.includes(g.id)) return g.ch; return CHAPTERS + 1; }      // az utolsó után szabad játék
  goalsNow() { const c = this.chapter; return GOALS.filter(g => g.ch === c); }
  checkGoal() {
    const ch = this.chapter, g = this.goalsNow().find(g => !this.done.includes(g.id) && g.check(this)); if (!g) return null;
    this.done.push(g.id); this.earn(g.reward, 'Jutalom'); this.emit('goal', g);
    if (this.chapter !== ch) this.emit('chapter', this.chapter);
    return g;
  }
}
