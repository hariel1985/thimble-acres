// Kezelőfelület. A panelek szerkezete csak változáskor épül újra, az élő értékek helyben frissülnek.
import { CROPS, GOODS, BUILDINGS, MACHINES, FIXED, SEASON_DAYS, COST, LOAN, GOALS, BREAK, PIECES, CHAPTERS, FOLK, FRIEND, FAIR, DIFF } from './data.js';
import { drawMap } from './minimap.js';
import { cleanName, dailyOpt, isDay, blocks } from './share.js';
import { PLOT } from './map.js';
import { L, LANGS, ft, setLang } from './i18n.js';
import { MODES } from './camera.js';

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const ICON = {
  szant: '<path d="M3 20h18M5 20c0-5 3-8 7-8s7 3 7 8M9 20c0-3 1-5 3-5s3 2 3 5M12 9V3M12 5c2-2 4-2 5-1-1 2-3 3-5 2M12 6C10 4 8 4 7 5c1 2 3 3 5 2"/>',
  epit: '<path d="M3 11 12 4l9 7M5 10v10h14V10M10 20v-6h4v6"/>', gep: '<circle cx="7" cy="16" r="4.5"/><circle cx="18" cy="18" r="2.5"/><path d="M11.500 16H15M4 11V5h7l2 6h6v4M8 5v6"/>',
  piac: '<path d="M4 9h16l-1.500 11h-13zM4 9l2-5h12l2 5M9 13v3M15 13v3"/>', rendel: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6"/>', bank: '<circle cx="12" cy="12" r="9"/><path d="M9 8v8M9 12l5-4M10.500 11 14 16M16 9v7M14.500 11.500h3"/>',
  bont: '<path d="M4 20 14 10M12 4l8 8-3 3-8-8zM9 7 7 5"/>', szabad: '<path d="M12 3v18M3 12h18M12 3 9 6M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3"/>',
  film: '<path d="M3 8h18v12H3zM3 8l2-4h16l-2 4M8 4 6 8M13 4l-2 4M18 4l-2 4"/>', seta: '<circle cx="13" cy="4.500" r="2"/><path d="M9 21l3-6-2-3 1-4 4 2 3 1M12 15l3 2 1 4M11 8 7 10v3"/>',
  hang: '<path d="M4 9v6h4l5 4V5L8 9zM16.500 9a4 4 0 0 1 0 6M19 6.500a8 8 0 0 1 0 11"/>', nema: '<path d="M4 9v6h4l5 4V5L8 9zM17 9l5 6M22 9l-5 6"/>', menu: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10M4 12h4M12 12h8"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/><circle cx="10" cy="12" r="2"/>',
  pipa: '<path d="M4 12.500 10 18 20 6"/>', zar: '<path d="M6 6l12 12M18 6 6 18"/>', sarlo: '<path d="M5 21l5-7M10 14c-1-2 0-3 2-3 5 0 7-3 6-8 4 6 2 13-5 13-1 0-2-1-3-2z"/>', csepp: '<path d="M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z"/>', mag: '<path d="M12 21v-9M12 12c0-5 3-7 8-7 0 5-3 7-8 7zM12 15c0-4-3-6-7-6 0 4 3 6 7 6z"/>', tele: '<path d="M4 20V9l8-5 8 5v11zM8 13h8M8 17h8"/>',
  epul: '<path d="M4 20 13 11M10 5.500l3-2.500 8 7-2.500 3zM10 5.500l4 4"/>', csavar: '<path d="M14.500 6.500a4 4 0 0 1 5-3.500l-2.500 3 1 2 2.300.3 1.500-1.800a4 4 0 0 1-6 3.700L8 18a2.300 2.300 0 0 1-3.300-3.300l8-7.700"/>',
  sziv: '<path d="M12 20C5 15 3 11.500 3 8.500A4.500 4.500 0 0 1 12 7a4.500 4.500 0 0 1 9 1.500c0 3-2 6.500-9 11.500z"/>', beszed: '<path d="M4 5h16v11h-8l-5 4v-4H4zM8.500 10.500v.1M12 10.500v.1M15.500 10.500v.1"/>', roka: '<path d="M4 4l4 4h8l4-4v8l-8 8-8-8zM9 12v.1M15 12v.1M11 16.500h2"/>', zaszlo: '<path d="M5 21V4M5 5c4-3 7 3 14 0v9c-7 3-10-3-14 0"/>', jeg: '<path d="M7 14a4 4 0 0 1 0-8 5 5 0 0 1 9.500 1A3.500 3.500 0 0 1 17 14z"/><circle cx="8" cy="18.500" r="1.200"/><circle cx="12.500" cy="20.500" r="1.200"/><circle cx="16.500" cy="17.800" r="1.200"/>',
  foto: '<path d="M4 8h4l1.500-3h5L16 8h4v11H4z"/><circle cx="12" cy="13" r="3.500"/>',
  ollo: '<circle cx="6" cy="18" r="2.500"/><circle cx="18" cy="18" r="2.500"/><path d="M7.500 16 17 4M16.500 16 7 4"/>', hal: '<path d="M3 12c4-6 10-6 14 0-4 6-10 6-14 0zM17 12l4-4v8zM7.500 11v.1"/>',
  cel: '<path d="M6 21V4M6 5h12l-3 4 3 4H6"/>', all: '<path d="M8 5v14M16 5v14"/>', x1: '<path d="M8 5l10 7-10 7z"/>', x2: '<path d="M4 6l8 6-8 6zM12 6l8 6-8 6z"/>', x4: '<path d="M3 7l5 5-5 5zM9 7l5 5-5 5zM15 7l5 5-5 5z"/>',
  napos: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.600 5.600 7 7M17 17l1.400 1.400M5.600 18.400 7 17M17 7l1.400-1.400"/>', hoseg: '<circle cx="12" cy="9" r="4"/><path d="M12 1.500V3M4.500 9H6M18 9h1.500M6.700 3.700l1 1M17.300 3.700l-1 1M4 17c2-2 3 2 5 0s3 2 5 0 3 2 6 0M4 21c2-2 3 2 5 0s3 2 5 0 3 2 6 0"/>',
  felhos: '<path d="M7 18a4 4 0 0 1 0-8 5.500 5.500 0 0 1 10.500 1.500A3.300 3.300 0 0 1 17 18z"/>', eso: '<path d="M7 14a4 4 0 0 1 0-8 5.500 5.500 0 0 1 10.500 1.500A3.300 3.300 0 0 1 17 14zM8 17l-1 4M13 17l-1 4M18 17l-1 4"/>', vihar: '<path d="M7 13a4 4 0 0 1 0-8 5.500 5.500 0 0 1 10.500 1.500A3.300 3.300 0 0 1 17 13M13 11l-3 5h4l-3 6"/>', ho: '<path d="M12 3v18M4.200 7.500l15.600 9M19.800 7.500l-15.600 9M9.500 4.500 12 7l2.500-2.500M9.500 19.500 12 17l2.500 2.500"/>',
};
export const ico = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${ICON[n]}</svg>`;

const TOOLS = ['szant', 'epit', 'gep', 'piac', 'rendel', 'bank', 'bont'], SPEEDS = { all: 0, x1: 1, x2: 2, x4: 4 };
const meter = (id, name) => `<div class="meter">${name}<i><u id="m-${id}"></u></i><span id="t-${id}"></span></div>`;

export class UI {
  constructor(game) {
    this.g = game; this.sim = game.sim; this.panel = null; this.floats = [];
    $('menu').innerHTML = ico('menu'); $('fotoz').innerHTML = ico('foto'); $('pzar').innerHTML = ico('zar'); this.sound();
    $('eszk').onclick = e => { const b = e.target.closest('button'); if (b) game.tap(b.dataset.tool); };
    $('kamerak').onclick = e => { const b = e.target.closest('button'); if (b) game.camera(b.dataset.mode); };
    $('seb').onclick = e => { const b = e.target.closest('button'); if (b) game.setSpeed(+b.dataset.speed); };
    $('menu').onclick = () => this.open(this.panel?.k === 'menu' ? null : 'menu'); $('pzar').onclick = () => this.open(null); $('hang').onclick = () => { game.toggleSound(); this.sound(); };
    $('cel').onclick = () => this.open(this.panel?.k === 'naplo' ? null : 'naplo');
    $('ptest').onclick = e => { const b = e.target.closest('[data-a]:not(select, input)'); if (b && !b.disabled) { game.sound.play('click'); this.act(b.dataset.a, b.dataset.v); } };
    // lenyomott gombnál nem rajzoljuk újra a panelt, különben elveszne a kattintás
    $('ptest').onpointerdown = () => { this.press = true; }; for (const k of ['pointerup', 'pointercancel']) addEventListener(k, () => { if (this.press) setTimeout(() => { this.press = false; }, 0); });
    $('ptest').onchange = e => { const t = e.target; if (t.dataset.a) this.act(t.dataset.a, t.value); };
    this.show = new Set(); this.sim.on('toast', t => this.toast(t)).on('orders', () => this.badge()).on('money', () => this.moneyDirty = true);
    this.labels();
  }
  // minden állandó felirat; nyelvváltáskor újra lefut
  labels() {
    const g = this.g, U = L.ui;
    $('eszk').innerHTML = TOOLS.map(k => `<button id="e-${k}" data-tool="${k}">${ico(k)}${U.tools[k]}${k === 'rendel' ? '<em hidden></em>' : ''}</button>`).join('');
    $('kamerak').innerHTML = MODES.map(k => { const n = U.modes[k], t = U.cameraOf(n); return `<button id="k-${k}" data-mode="${k}" title="${t}" aria-label="${t}">${ico(k)}<span>${n}</span></button>`; }).join('');
    $('seb').innerHTML = Object.entries(SPEEDS).map(([k, v]) => `<button id="s-${v}" data-speed="${v}" title="${U.speeds[k]}" aria-label="${U.speeds[k]}">${ico(k)}</button>`).join('');
    this.badge(); this.goal(); this.mode(g.rig.mode); this.speed(g.speed); this.tools(null);
    $('penz').textContent = ft(this.shown ?? this.sim.money); this.hk = null; this.lt = 0; for (const m of this.mk?.values() || []) m.e.remove(); this.mk = null;
  }
  relabel() {
    const p = this.panel, id = document.activeElement?.id; if (this.g.tool) this.g.setTool(null); $('uzenetek').innerHTML = ''; this.labels();
    if (p) { document.activeElement?.blur?.(); this.open(p.k, p.o); $(id)?.focus({ preventScroll: true }); }
  }
  get thumbs() { return this.g.thumbs || {}; }
  img(id, alt = '') { return `<img src="${this.thumbs[id] || 'data:image/gif;base64,R0lGODlhAQABAAAAACw='}" alt="${alt}" draggable="false">`; }
  sound() { $('hang').innerHTML = ico(this.g.sound.on ? 'hang' : 'nema'); }
  mode(m) { for (const k of MODES) $('k-' + k).setAttribute('aria-pressed', k === m); }
  speed(v) { for (const k of [0, 1, 2, 4]) $('s-' + k).setAttribute('aria-pressed', k === v); }
  badge() { const n = this.sim.orders.filter(o => (this.sim.stock[o.good] || 0) >= o.qty).length, e = $('e-rendel').querySelector('em'); e.hidden = !n; e.textContent = n; }
  goal() { const s = this.sim, l = s.goalsNow(), g = l.find(g => !s.done.includes(g.id)); $('cel').hidden = !g; if (g) $('cel').innerHTML = `${ico('cel')}<b>${g.text}</b><small>${g.hint}</small><em>${l.length - l.filter(q => s.done.includes(q.id)).length}</em>`; }
  tools(active) { for (const k of TOOLS) $('e-' + k).setAttribute('aria-pressed', active === k); }

  toast({ text, kind }) {
    const box = $('uzenetek'); if ([...box.children].some(c => c.textContent === text)) return;
    const d = document.createElement('div'); d.className = kind; d.textContent = text; box.append(d); while (box.children.length > 3) box.firstChild.remove(); setTimeout(() => d.remove(), kind === 'baj' ? 5200 : 3800); if (kind === 'baj') this.g.sound.play('bad');
  }

  // --- fejléc -------------------------------------------------------------
  tick(dt) {
    const s = this.sim; $('napsav').firstChild.style.width = `${(s.dayOfSeason - 1 + s.time) / SEASON_DAYS * 100}%`;
    if (this.shown === undefined) this.shown = s.money; const d = s.money - this.shown; if (Math.abs(d) > 0.5) { this.shown += Math.abs(d) < 30 ? d : d * Math.min(1, dt * 7); $('penz').textContent = ft(this.shown); $('penz').className = s.money < 0 ? 'minusz' : ''; } else if (!$('penz').dataset.ok) { $('penz').textContent = ft(s.money); $('penz').dataset.ok = 1; }
    this.lt = (this.lt || 0) - dt; if (this.lt > 0) return; this.lt = 0.25;
    const key = `${s.day}${s.weather}`; if (key !== this.hk) { this.hk = key; $('datum').textContent = L.ui.date(s.year, s.seasonName, s.dayOfSeason); $('ido').innerHTML = [s.weather, ...s.forecast].map((w, i) => `<span title="${L.weather[w]}">${ico(w)}${i ? '+' + i : L.weather[w]}</span>`).join(''); this.badge(); }
    this.refresh();
  }
  moneyPop(n) { const e = $('valtozas'); e.textContent = `${n > 0 ? '+' : '−'}${ft(Math.abs(n))}`; e.style.color = n > 0 ? '#bfe8b0' : '#ffc3b8'; e.style.opacity = 1; clearTimeout(this.vt); this.vt = setTimeout(() => e.style.opacity = 0, 1800); }

  // --- panelek ------------------------------------------------------------
  open(k, o) {
    this.press = false;     this.panel = k ? { k, o } : null; this.html = null; $('panel').hidden = !k; this.g.onPanel(this.panel);
    this.tools(k && ['epit', 'gep', 'piac', 'rendel', 'bank'].includes(k) ? k : this.g.tool?.kind === 'field' ? 'szant' : this.g.tool?.kind === 'bont' ? 'bont' : null);
    if (k) { this.refresh(); $('ptest').scrollTop = 0; }
  }
  refresh() {
    if (!this.panel) return; const { k, o } = this.panel, r = this['p_' + k](o); if (!r) return this.open(null);
    if ($('pcim').textContent !== r.t) $('pcim').textContent = r.t;
    if (r.h !== this.html && !this.press && !$('ptest').contains(document.activeElement?.closest?.('textarea,select,input'))) { this.html = r.h; const y = $('ptest').scrollTop, f = document.activeElement?.id; $('ptest').innerHTML = r.h; $('ptest').scrollTop = y; if (f && $('ptest').querySelector('#' + CSS.escape(f))) $(f).focus({ preventScroll: true }); }
    for (const id in r.m || {}) { const [v, bad] = r.m[id], e = $('m-' + id); if (e) { e.style.width = `${v}%`; e.className = bad ? 'rossz' : ''; $('t-' + id).textContent = `${Math.round(v)}%`; } }
    for (const id in r.x || {}) { const e = $(id); if (e && e.textContent !== r.x[id]) e.textContent = r.x[id]; }
  }

  p_tabla(f) {
    const s = this.sim, U = L.ui; if (!s.fields.includes(f)) return null; const c = CROPS[f.crop], n = f.w * f.d, m = { viz: [f.moist, f.moist < 25], fold: [f.soil, f.soil < 50] }, x = {}, busy = !!f.job; let h = '';
    if (['ures', 'tarlo'].includes(f.stage) && !f.job) {
      h += `<p class="halk">${f.stage === 'tarlo' ? U.stubble : U.empty} ${U.pickCrop}</p>${meter('fold', U.soil)}${meter('viz', U.moisture)}${f.soil < 50 ? `<p class="baj-t">${U.lowSoil}</p>` : ''}${this.dungBtn(f)}<div class="racs">` + Object.entries(CROPS).sort((a, b) => s.canSow(f, b[0]) - s.canSow(f, a[0])).map(([k, q]) => {
        const can = s.canSow(f, k), rot = s.rotation(f, k); return `<button class="kartya" id="v-${k}" data-a="vet" data-v="${k}" ${can ? '' : 'disabled'}>${this.img(k)}<b>${q.name}</b><span class="ar">${can ? ft(s.sowCost(f, k)) : U.sowIn(q.sow.map(i => L.seasons[i]))}</span><small>${U.cropLine(q.days, Math.round(n * q.yield * s.soilK(f) * rot), k)}</small>${!can ? '' : rot < 1 ? `<small class="baj-t">${U.same(Math.round((1 - rot) * 100))}</small>` : f.last ? `<small class="jo-t">${U.change}</small>` : ''}${can && !s.makesIt(k) ? `<small class="baj-t">${U.tooLate}</small>` : ''}<small>${q.note}</small></button>`;
      }).join('') + '</div>';
    } else {
      const st = U.stages[f.stage === 'aratas' && f.full ? 'tele' : f.stage];
      h += `<div class="aru" style="grid-template-columns:72px minmax(0,1fr)">${this.img(f.crop).replace('<img', '<img style="width:72px;height:60px"')}<div><b>${c.name}</b><small>${st}</small><small id="varhato"></small></div></div>${meter('no', U.growth)}${meter('viz', U.moisture)}${meter('eg', U.health)}${meter('fold', U.soil)}`;
      m.no = [f.growth * 100]; m.eg = [f.health, f.health < 50]; x.varhato = f.stage === 'aratas' ? U.soFar(f.reaped || 0, f.crop) : U.expected(s.expected(f), f.crop, s.beeBonus(f) > 1);
      if (f.stage === 'erett') h += `<button class="gomb" id="arat" data-a="arat">${ico('sarlo')}${U.startHarvest}</button>`;
      if (s.canEarly(f)) h += `<button class="gomb m" id="felerve" data-a="felerve">${ico('sarlo')}${U.earlyHarvest(Math.round(s.expected(f, true) / 5) * 5, f.crop)}</button>`;
      if (f.stage === 'no' && !busy) h += this.dungBtn(f);
      if (f.stage === 'no' && !c.hardy && s.season === 2) h += `<p class="halk">${U.frost}</p>`;
      h += `<button class="kapcs" id="auto" role="switch" aria-checked="${f.auto}" data-a="auto">${U.autoHarvest}</button>`;
    }
    h += f.irrig ? `<button class="kapcs" id="pumpa" role="switch" aria-checked="${f.pumpOn}" data-a="pumpa"><span>${U.irrigation(ft(s.pumpCost(f)))}</span></button>` : `<button class="gomb m" id="ontoz" data-a="ontoz">${ico('csepp')}${U.installIrrig(ft(n * COST.irrigTile))}</button>`;
    if (!f.busy) h += `<button class="gomb m" id="szunt" data-a="szunt">${U.removeField}</button>`;
    return { t: U.fieldTitle(f.w, f.d), h, m, x };
  }
  dungBtn(f) { const U = L.ui, p = this.sim.dungPlan(f); return `<button class="gomb m" id="tragya" data-a="tragya" ${f.soil >= 97 || p.cost > this.sim.money ? 'disabled' : ''}>${p.cost ? U.dung(ft(p.cost)) : U.dungOwn}</button><p class="halk">${U.dungHint(this.sim.dung)}</p>`; }
  p_epulet(b) {
    const s = this.sim, U = L.ui; if (!s.buildings.includes(b)) return null; const B = BUILDINGS[b.type];
    if (b.fixed) return { t: FIXED[b.type].name, h: `<p>${FIXED[b.type].info}</p>${b.type === 'gepszin' ? `<button class="gomb" id="ujgep" data-a="lap" data-v="gep">${U.openMachines}</button>` : ''}` };
    let h = `<div class="kartya" style="border:0;padding:0">${this.img('b_' + b.type).replace('<img', '<img style="height:130px"')}<p>${B.info}</p></div>`;
    if (b.left) return { t: B.name, h: h + `<p class="halk" id="hatra"></p>${meter('ep', U.progress)}<button class="gomb m" id="bont" data-a="bont">${U.cancelBuild(ft(s.salvage(b)))}</button>`, m: { ep: [(1 - b.left / B.days) * 100] }, x: { hatra: U.buildLeft(Math.max(0.1, b.left)) } };
    if (B.animal) h += `<div class="adat"><span>${U.animals}</span><b>${B.count}</b></div><div class="adat"><span>${U.mood}</span><b>${b.happy > 0 ? U.moodGreat : U.moodGood}</b></div>`;
    if (B.proc) { const r = s.recipe(b), keys = Object.keys(B.proc); if (keys.length > 1) h += `<h3>${U.product}</h3><div class="valaszt" role="radiogroup" aria-label="${U.product}">${keys.map(k => this.radio('rec-' + k, 'recept', k, k === r.good, GOODS[k].name, this.recipe(B.proc[k], k))).join('')}</div>`; else h += `<p>${this.recipe(r, r.good)}</p>`; h += `<button class="kapcs" id="uzem" role="switch" aria-checked="${!b.off}" data-a="uzem">${U.running}</button>${b.idle && !b.off ? `<p class="baj-t">${U.idle}</p>` : ''}`; }
    if (B.upkeep) h += `<div class="adat"><span>${U.upkeep}</span><b>${ft(B.upkeep)}</b></div>`;
    h += `<button class="gomb m" id="bont" data-a="bont">${U.demolish(ft(s.salvage(b)))}</button>`; return { t: B.name, h };
  }
  radio(id, a, v, on, name, note) { return `<button role="radio" id="${id}" data-a="${a}" data-v="${v}" aria-checked="${on}"><b>${name}</b><small>${note}</small></button>`; }
  recipe(r, k) { return L.ui.recipe(Object.entries(r.in).map(([g, q]) => L.qty(q, g)).join(' + '), L.qty(r.out, k)); }
  // szőlőhegy, erdő, halastó
  p_darab(id) {
    const s = this.sim, P = PIECES[id], p = s.pieces[id], U = L.ui; if (!p) return null; const m = {}, x = {};
    let h = `<div class="kartya" style="border:0;padding:0">${this.img('d_' + id).replace('<img', '<img style="height:130px"')}<p>${P.info}</p></div>`;
    if (p.left) { m.ep = [(1 - p.left / P.days) * 100]; x.hatra = U.buildLeft(Math.max(0.1, p.left)); return { t: P.name, h: h + `<p class="halk" id="hatra"></p>${meter('ep', U.progress)}`, m, x }; }
    if (id === 'szolo') {
      const pick = s.season === 2 && s.dayOfSeason > P.from && s.dayOfSeason <= P.to; m.all = [p.health, p.health < 60];
      h += meter('all', U.vines) + `<p class="halk">${pick ? U.picking : s.season === 3 ? U.vinesRest : p.care ? U.pruned : s.season < 2 ? U.pruneHint : U.unpruned}</p>`; if (!p.care && s.season < 2) h += `<button class="gomb" id="metsz" data-a="metsz" ${s.money < P.care ? 'disabled' : ''}>${ico('ollo')}${U.prune(ft(P.care))}</button>`;
      if (p.must) h += `<p>${U.must(p.must)}</p>`; h += `<button class="kapcs" id="borkap" role="switch" aria-checked="${p.wine}" data-a="borkap">${U.makeWine}</button>`;
    } else if (id === 'erdo') { m.all = [p.health, p.health < 40]; h += `${meter('all', U.forest)}<h3>${U.logging}</h3><div class="valaszt" role="radiogroup" aria-label="${U.logging}">${U.forestModes.map(([n, t], i) => this.radio('em-' + i, 'erdomod', i, p.mode === i, n, t)).join('')}</div>`; }
    else { m.all = [p.fish / P.max * 100]; h += `${meter('all', U.fish)}<p class="halk">${p.fish ? U.fishHint : s.season === 3 ? U.noFish : U.fishHint}</p>` + (p.fish ? `<button class="gomb" id="halasz" data-a="halasz" ${p.fish < 20 ? 'disabled' : ''}>${ico('hal')}${U.catchFish(p.fish)}</button>` : `<button class="gomb" id="telepit" data-a="telepit" ${s.season === 3 || s.money < P.fry ? 'disabled' : ''}>${U.stockFish(ft(P.fry))}</button>`); }
    return { t: P.name, h: h + `<div class="adat"><span>${U.upkeep}</span><b>${ft(P.upkeep * s.k.cost)}</b></div>`, m, x };
  }
  // napló: Nagyapa levele és a fejezet céljai
  p_naplo() {
    const s = this.sim, U = L.ui, c = s.chapter, S = L.story[c - 1], l = s.goalsNow();
    return { t: U.journal, m: { tort: [s.done.length / GOALS.length * 100] }, h: `<div class="level"><h3>${c > CHAPTERS ? S.title : U.chapter(c, S.title)}</h3><p>${S.text}</p><p class="alairas">${U.sign}</p></div>${c > CHAPTERS ? `<p>${U.freePlay}</p>` : `<ul class="celok">${l.map(g => { const ok = s.done.includes(g.id); return `<li class="${ok ? 'megvan' : ''}">${ico(ok ? 'pipa' : 'cel')}<b>${g.text}</b><small>${g.hint} ${U.reward(ft(g.reward))}</small></li>`; }).join('')}</ul>`}${meter('tort', U.storyDone)}${s.fair ? `<button class="gomb" id="vasarba" data-a="lap" data-v="vasar">${ico('zaszlo')}${U.openFair}</button>` : ''}<h3>${U.folkTitle}</h3>${Object.keys(s.folk).length ? Object.keys(FOLK).filter(k => s.folk[k]).map(k => { const q = s.folk[k], a = s.ask(k); return `<button class="szomszed" id="sz-${k}" data-a="szomszed" data-v="${k}">${this.img('f_' + k)}<b>${L.folk[k].name}</b>${this.hearts(k)}<small>${!a ? U.folkDone : q.on ? `${this.need(a)}, ${L.num(Math.floor(s.askDone(k)))} / ${a.n}` : U.folkIdle}</small></button>`; }).join('') : `<p class="halk">${U.folkNone}</p>`}` };
  }
  hearts(id) { const n = this.sim.folk[id]?.n || 0, max = FOLK[id].asks.length; return `<span class="szivek" role="img" aria-label="${L.ui.hearts(n, max)}">${Array.from({ length: max }, (_, i) => `<i class="${i < n ? 'tele' : ''}">${ico('sziv')}</i>`).join('')}</span>`; }
  need(a) { return a.act ? L.deeds[a.act](a.n) : L.qty(a.n, a.good); }
  p_szomszed(id) {
    const s = this.sim, U = L.ui, F = L.folk[id], q = s.folk[id]; if (!q) return null; const a = s.ask(id), n = q.n, d = s.askDone(id), ok = a && q.on && d >= a.n;
    let h = `<div class="arc">${this.img('f_' + id)}<div><small>${F.role}</small>${this.hearts(id)}</div></div><p class="idezet">${!a ? F.last : q.on ? F.asks[n] : U.folkIdle}</p>`;
    if (a && q.on) h += `<div class="adat"><span>${this.need(a)}</span><b id="szamlal"></b></div>${meter('ker', U.progress)}<button class="gomb" id="segit" data-a="segit" data-v="${id}" ${ok ? '' : 'disabled'}>${ico('sziv')}${a.good ? U.giveIt : U.tellIt}, ${ft(s.askPay(id))}</button>`;
    if (a?.good && q.on && !ok) h += `<p class="halk">${U.setAside}</p>`;
    return { t: F.name, h: h + `<p class="${n >= FRIEND ? 'jo-t' : 'halk'}">${n >= FRIEND ? U.perkOn(F.perk) : U.perkAt(FRIEND, F.perk)}</p>`, m: a && q.on ? { ker: [d / a.n * 100] } : {}, x: a && q.on ? { szamlal: `${L.num(Math.floor(d * 10) / 10)} / ${a.n}` } : {} };
  }
  p_vasar() {
    const s = this.sim, U = L.ui, f = s.fair; if (!f) return null;
    if (f.rank) return { t: U.fairTitle, h: `<h3>${U.fairRank(f.rank)}</h3><ol class="rang">${f.table.map(q => `<li class="${q.who < 0 ? 'en' : ''}"><b>${q.who < 0 ? U.fairYou : L.rivals[q.who]}</b><span>${U.fairPts(q.p)}</span></li>`).join('')}</ol><p class="halk">${U.fairInfo(Math.max(1, f.left))}</p>` };
    const have = Object.keys(GOODS).filter(k => (s.stock[k] || 0) >= s.showNeeds(k)).sort((a, b) => (FAIR.points[b] || 14) - (FAIR.points[a] || 14)); for (const k of this.show) if (!have.includes(k)) this.show.delete(k);
    return { t: U.fairTitle, h: `<p>${U.fairInfo(Math.max(1, f.left))}</p><p class="halk">${U.fairPick} ${U.fairPrize}</p>${have.length ? `<div class="racs">${have.map(k => `<button class="kartya pipas" id="n-${k}" role="checkbox" aria-checked="${this.show.has(k)}" data-a="nevez" data-v="${k}" ${!this.show.has(k) && this.show.size >= 3 ? 'disabled' : ''}>${this.img(k)}<b>${GOODS[k].name}</b><small>${L.amount(s.showNeeds(k), k)}, ${U.fairPts(FAIR.points[k] || 14)}</small></button>`).join('')}</div><button class="gomb ragad" id="nevezes" data-a="nevezes" ${this.show.size ? '' : 'disabled'}>${ico('zaszlo')}${U.fairEnter(this.show.size)}</button>` : `<p>${U.fairNothing}</p>`}` };
  }
  letter(n, then) { const S = L.story[n - 1], U = L.ui; this.ask(S.title, `${S.text}</p><p class="alairas">${U.sign}`, U.gotIt, () => { this.sim.letter = n; then?.(); }, '', null, true); }
  p_epit() {
    const s = this.sim, ch = s.chapter, lock = B => (B.ch || 0) > ch, card = ([k, B]) => `<button class="kartya" id="b-${k}" data-a="epit" data-v="${k}" ${s.money < B.cost || lock(B) ? 'disabled' : ''}>${this.img('b_' + k)}<b>${B.name}</b><span class="ar">${lock(B) ? U.fromChapter(B.ch) : ft(B.cost)}</span><small>${B.info}</small>${B.days ? `<small>${U.buildDays(B.days)}</small>` : ''}</button>`, E = Object.entries(BUILDINGS), U = L.ui;
    return { t: L.ui.build, h: `<div class="racs"><button class="kartya" id="b-ut" data-a="ut">${this.img('b_ut')}<b>${U.road}</b><span class="ar">${U.perTile(ft(COST.roadTile))}</span><small>${U.roadInfo}</small></button>${E.filter(e => !e[1].deco).map(card).join('')}</div><h3>${L.ui.decor}</h3><div class="racs">${E.filter(e => e[1].deco).map(card).join('')}</div><h3>${U.pieces}</h3><div class="racs">${Object.entries(PIECES).map(([k, P]) => { const own = s.pieces[k]; return `<button class="kartya" id="d-${k}" data-a="${own ? 'darabnez' : 'darabvesz'}" data-v="${k}" ${!own && (lock(P) || s.money < P.cost) ? 'disabled' : ''}>${this.img('d_' + k)}<b>${P.name}</b><span class="ar">${own ? U.owned1 : lock(P) ? U.fromChapter(P.ch) : ft(P.cost)}</span><small>${P.info}</small>${own ? '' : `<small>${U.pieceBuy(P.days)}</small>`}</button>`; }).join('')}</div>` };
  }
  p_gep() {
    const s = this.sim, U = L.ui, st = U.machineStates;
    const mm = {}, xx = {}, row = (m, i) => {
      const M = MACHINES[m.type]; mm['g' + i] = [100 - m.wear, m.wear > 60]; if (m.fix) xx['gf' + i] = U.readyIn(Math.max(0.1, m.fix));
      const act = m.fix ? `<p class="halk" id="gf${i}"></p>` : m.broken ? `<div class="ket"><button class="gomb m" id="jav-${i}" data-a="javit" data-v="${i}">${U.repair(BREAK.days, ft(s.repairCost(m)))}</button><button class="gomb" id="gyors-${i}" data-a="gyors" data-v="${i}">${U.repairFast(1, ft(s.repairCost(m, true)))}</button></div>` : m.wear > 12 ? `<button class="gomb m" id="szerv-${i}" data-a="szerviz" data-v="${i}" ${m.state === 'all' && s.money >= s.serviceCost(m) ? '' : 'disabled'}>${U.service(ft(s.serviceCost(m)))}</button>` : '';
      return `<div class="gepsor ${m.broken && !m.fix ? 'baj' : ''}"><button class="adat" id="g-${i}" data-a="kovet" data-v="${i}"><span>${M.name}${m.lvl > 1 ? `, ${U.level(m.lvl)}` : ''}</span><b class="${m.broken && !m.fix ? 'baj-t' : ''}">${st[m.fix ? (m.broken ? 'javit' : 'szerviz') : m.broken ? 'rossz' : m.waiting ? 'var' : m.state]}</b></button>${meter('g' + i, U.condition)}${act}${!m.broken && !m.fix && s.upgradeCost(m) ? `<button class="gomb m" id="fejl-${i}" data-a="fejleszt" data-v="${i}" ${m.state === 'all' && s.money >= s.upgradeCost(m) ? '' : 'disabled'}>${U.upgrade(m.lvl + 1, ft(s.upgradeCost(m)))}</button>` : ''}</div>`;
    };
    return { m: mm, x: xx, t: U.machines, h: `${s.machines.map(row).join('')}<p class="halk">${U.wearHint}</p><p class="halk">${U.upgradeHint}</p><p class="halk">${U.tapMachine}</p><div class="racs">${Object.entries(MACHINES).map(([k, M]) => { const n = s.machines.filter(m => m.type === k).length, full = n >= M.max; return `<button class="kartya" id="vm-${k}" data-a="gepvesz" data-v="${k}" ${full || s.money < M.cost ? 'disabled' : ''}>${this.img('m_' + k)}<b>${M.name}</b><span class="ar">${full ? U.noRoom : ft(M.cost)}</span><small>${M.info}</small><small>${U.owned(n, M.max)}</small></button>`; }).join('')}</div>` };
  }
  p_piac() {
    const s = this.sim, U = L.ui, keys = Object.keys(GOODS).sort((a, b) => (s.stock[b] || 0) * s.price(b) - (s.stock[a] || 0) * s.price(a)), have = keys.filter(k => (s.stock[k] || 0) > 0), rest = keys.filter(k => !have.includes(k));
    const line = k => { const h = s.prices[k].hist, lo = Math.min(...h) * 0.98, hi = Math.max(...h) * 1.02, up = h[h.length - 1] >= h[Math.max(0, h.length - 4)]; return `<svg class="gorbe" viewBox="0 0 78 34" preserveAspectRatio="none" role="img" aria-label="${U.spark(h.length, up)}"><polyline points="${h.map((v, i) => `${(i / (h.length - 1) * 78).toFixed(1)},${(34 - (v - lo) / (hi - lo) * 34).toFixed(1)}`).join(' ')}" fill="none" stroke="${up ? '#3049a6' : '#d0331f'}" stroke-width="2.500" stroke-linejoin="round"/></svg>`; };
    const row = (k, sell) => { const G = GOODS[k], q = s.stock[k] || 0, half = Math.max(1, Math.floor(q / 2)), p = s.price(k), d = Math.round((p / G.price - 1) * 100), gl = Math.round((1 - s.glut(k)) * 100); return `<div class="aru">${this.img(k)}<div><b>${G.name}${sell ? `, ${L.amount(q, k)}` : ''}</b><small>${L.per(p, k)}, ${d > 4 ? U.dearer(d) : d < -4 ? U.cheaper(-d) : U.average}${gl > 7 ? `<span class="baj-t">${U.glut(gl)}</span>` : ''}</small></div>${line(k)}${sell ? `<div class="ket"><button class="gomb m" id="f-${k}" data-a="elad" data-v="${k}:${half}">${U.sellHalf(ft(s.quote(k, half).total))}</button><button class="gomb" id="o-${k}" data-a="elad" data-v="${k}:${q}">${U.sellAll(ft(s.quote(k, q).total))}</button></div>` : ''}</div>`; };
    return { t: U.market, h: `${s.fair ? `<button class="gomb" id="vasarba" data-a="lap" data-v="vasar">${ico('zaszlo')}${U.openFair}</button>` : ''}${meter('rak', U.granary)}<p class="halk" id="hely"></p>${have.length ? have.map(k => row(k, true)).join('') : `<p>${U.nothing}</p>`}<h3>${U.otherPrices}</h3>${rest.map(k => row(k)).join('')}`, m: { rak: [Math.min(100, s.used / s.capacity * 100), s.used / s.capacity > 0.9] }, x: { hely: U.storage(s.used, s.capacity) } };
  }
  p_rendel() {
    const s = this.sim, U = L.ui; return { t: U.orders, h: (s.orders.length ? s.orders.map(o => { const q = s.stock[o.good] || 0, ok = q >= o.qty; return `<div class="aru" style="grid-template-columns:46px minmax(0,1fr) auto">${this.img(o.good)}<div><b>${L.qty(o.qty, o.good)}</b><small>${esc(U.daysLeft(L.customers[o.who], o.left))}</small><small>${U.inStock(q, o.good)}</small></div><b>${ft(o.pay)}</b><div class="ket" style="grid-template-columns:1fr"><button class="gomb ${ok ? '' : 'm'}" id="r-${o.id}" data-a="teljesit" data-v="${o.id}" ${ok ? '' : 'disabled'}>${ok ? U.deliver : U.missing(o.qty - q, o.good)}</button></div></div>`; }).join('') : `<p>${U.noOrders}</p>`) + `<div class="adat"><span>${U.reputation}</span><b>${L.num(s.reputation)} / 5</b></div><p class="halk">${U.repHint}</p>` };
  }
  p_bank() {
    const s = this.sim, U = L.ui, e = Object.entries(s.ledger).sort((a, b) => b[1] - a[1]), mx = Math.max(1, ...e.map(x => Math.abs(x[1]))), sum = e.reduce((a, x) => a + x[1], 0);
    return { t: U.bank, h: `<div class="adat" style="border:0;padding:0"><span>${U.loan}</span><b>${ft(s.loan)} / ${ft(LOAN.max)}</b></div><div class="adat"><span>${U.interest}</span><b>${ft(s.loan * LOAN.daily)}</b></div><div class="adat"><span>${U.fixedCost}</span><b>${ft(s.dailyCost())}</b></div><p class="halk">${U.fixedCostHint}</p><button class="kapcs" id="biztos" role="switch" aria-checked="${s.insured}" data-a="biztos"><span>${U.insurance(ft(s.premium()))}</span></button><p class="halk">${U.insuranceHint}</p><div class="adat"><span>${U.difficulty}</span><b>${U.diff[s.diff][0]}</b></div><div class="ket"><button class="gomb m" id="felvesz" data-a="felvesz" ${s.loan >= LOAN.max ? 'disabled' : ''}>${U.borrow(ft(LOAN.step))}</button><button class="gomb" id="torleszt" data-a="torleszt" ${!s.loan || s.money <= 0 ? 'disabled' : ''}>${U.repay(ft(Math.min(LOAN.step, s.loan, Math.max(0, s.money))))}</button></div><h3>${U.thisSeason((sum >= 0 ? '+' : '−') + ft(Math.abs(sum)))}</h3><div class="oszlop">${e.map(([k, v]) => `<div class="${v < 0 ? 'ki' : ''}">${L.ledger[k] ?? esc(k)}<i style="width:${Math.max(3, Math.abs(v) / mx * 100)}%"></i><b>${v > 0 ? '+' : '−'}${ft(Math.abs(v))}</b></div>`).join('') || '<p class="halk">${U.noMoves}</p>'}</div>` };
  }
  p_menu() {
    const s = this.sim, visit = this.g.visit, o = { ...this.g.opt, nyelv: L.code }, U = L.ui, sw = (id, n) => `<button class="kapcs" id="o-${id}" role="switch" aria-checked="${!!o[id]}" data-a="opt" data-v="${id}">${n}</button>`, sel = (id, n, l) => `<label for="o-${id}">${n}<select id="o-${id}" data-a="sel-${id}">${Object.entries(l).map(([v, t]) => `<option value="${v}" ${o[id] === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>`;
    return { t: U.settings, h: `${sel('nyelv', U.language, Object.fromEntries(Object.values(LANGS).map(l => [l.code, l.label])))}${sw('zene', U.music)}${sw('dof', U.dof)}${sw('vagas', U.cuts)}${sw('fps', U.fps)}${sel('napszak', U.daytime, U.daytimes)}${sel('grafika', U.graphics, U.levels)}
      <p class="halk">${U.grassNote}</p>${visit ? '' : `<h3>${U.myFarm}</h3><label for="tanyanev2">${U.farmName}<input id="tanyanev2" data-a="nev" maxlength="24" autocomplete="off" value="${esc(s.name || '')}" placeholder="${U.title}"></label><div class="adat"><span>${U.landscape}</span><b>${U.lands[s.map[1]][0]}${s.map[0] ? `, ${s.map[0]}` : ''}</b></div><p>${U.shareText}</p><button class="gomb" id="meghiv" data-a="meghiv">${U.shareFarm}</button>`}<h3>${U.controls}</h3><p>${U.controlsMouse}</p><p>${U.controlsKeys}</p>${visit ? '' : `<button class="gomb m" id="lepesek" data-a="lepesek">${U.stepsAgain}</button>`}${visit || s.daily ? '' : `
      <h3>${U.saving}</h3><p>${U.savingText}</p><label for="kod">${U.code}<textarea id="kod" rows="3" spellcheck="false" placeholder="${U.codeHint}"></textarea></label><div class="ket"><button class="gomb m" id="kodki" data-a="kodki">${U.codeCopy}</button><button class="gomb m" id="kodbe" data-a="kodbe">${U.codeLoad}</button></div><button class="gomb m" id="ujra" data-a="ujra">${U.restart}</button>`}${s.daily ? `<button class="gomb m" id="feladom" data-a="feladom">${U.ownFarm}</button>` : ''}` };
  }

  act(a, v) {
    const g = this.g, s = this.sim, o = this.panel?.o, U = L.ui;
    ({
      vet: () => { if (s.orderSow(o, v)) this.toast({ text: U.sowStart(CROPS[v].name), kind: 'jo' }); }, arat: () => s.orderHarvest(o), auto: () => { o.auto = !o.auto; if (o.auto) s.orderHarvest(o); }, pumpa: () => o.pumpOn = !o.pumpOn, ontoz: () => s.installIrrig(o),
      szunt: () => this.ask(U.removeFieldQ, U.removeFieldText, U.removeFieldYes, () => s.removeField(o)),
      ut: () => g.setTool({ kind: 'ut' }), javit: () => { if (s.repair(s.machines[+v])) g.sound.play('build'); }, gyors: () => { if (s.repair(s.machines[+v], true)) g.sound.play('build'); }, szerviz: () => { if (s.service(s.machines[+v])) g.sound.play('build'); },
      bont: () => this.ask(U.demolishQ(BUILDINGS[o.type].name), o.left ? U.cancelBuildText(ft(s.salvage(o))) : U.demolishText(ft(s.salvage(o))), U.demolishYes, () => { s.removeBuilding(o); this.open(null); }),
      epit: () => g.setTool({ kind: 'build', type: v }), kovet: () => g.follow(s.machines[+v]), gepvesz: () => { if (s.buyMachine(v)) g.sound.play('build'); }, lap: () => this.open(v),
      elad: () => { const [k, q] = v.split(':'); s.sell(k, +q); }, teljesit: () => s.fulfil(+v), felvesz: () => s.borrow(), torleszt: () => s.repay(), opt: () => g.setOpt(v, !g.opt[v]), 'sel-nyelv': () => setLang(v), 'sel-napszak': () => g.setOpt('napszak', v), 'sel-grafika': () => g.setOpt('grafika', v),
      kodki: () => { const c = g.saveCode(); $('kod').value = c; $('kod').select(); navigator.clipboard?.writeText(c).then(() => this.toast({ text: U.codeCopied, kind: 'jo' }), () => this.toast({ text: U.codeSelected, kind: 'hir' })); },
      nev: () => { s.name = cleanName(v); g.world.nameplate(); g.save(); }, meghiv: async () => { const u = await g.shareLink(); this.copy(u, U.linkCopied, true); }, lepesek: () => { this.open(null); g.guide.start(); }, feladom: () => { g.save(); g.leaveDaily(); },
      kodbe: () => g.loadCode($('kod').value), ujra: () => g.restart(), szomszed: () => this.open('szomszed', v), segit: () => { const pay = s.askPay(v); if (s.help(v)) this.toast({ text: U.thanks(L.folk[v].name, ft(pay)), kind: 'jo' }); }, nevez: () => { this.show.has(v) ? this.show.delete(v) : this.show.add(v); }, nevezes: () => { const r = s.enterFair([...this.show]); if (r) { this.show.clear(); g.sound.play(r <= 3 ? 'vasar' : 'bad'); } },
      recept: () => { o.rec = v; o.idle = false; }, uzem: () => { o.off = !o.off; }, fejleszt: () => { if (s.upgrade(s.machines[+v])) g.sound.play('goal'); }, darabvesz: () => g.buyPiece(v), darabnez: () => g.selectPiece(v), metsz: () => { if (s.careVines()) g.sound.play('build'); }, borkap: () => { s.pieces.szolo.wine = !s.pieces.szolo.wine; }, erdomod: () => { s.pieces.erdo.mode = +v; }, telepit: () => { if (s.stockPond()) g.sound.play('coin'); }, halasz: () => { if (s.fishPond()) g.sound.play('goal'); },
      tragya: () => { if (s.spreadDung(o)) g.sound.play('build'); }, felerve: () => { if (s.orderHarvest(o, true)) g.sound.play('ripe'); }, biztos: () => { s.insured = !s.insured; },
    })[a]?.();
    this.badge(); this.refresh();
  }
  ask(t, p, yes, fn, no = L.ui.cancel, noFn, must) {            // must: Esc-pel sem kerülhető meg, és a folytatás kapja a fókuszt
    const d = $('ablak'); d.innerHTML = `<div class="fej"><h2>${t}</h2></div><div class="test"><p>${p}</p><div class="ket" ${no ? '' : 'style="grid-template-columns:1fr"'}>${no ? `<button class="gomb m" id="nem">${no}</button>` : ''}<button class="gomb" id="igen">${yes}</button></div></div>`;
    let done = false; $('igen').onclick = () => { done = true; d.close(); fn(); }; if (no) $('nem').onclick = () => { done = true; d.close(); noFn?.(); };
    d.onclose = () => { if (must && !done && !d.open) d.showModal(); }; d.showModal(); if (must) $('igen').focus();
  }

  // új játék: nehézség, táj és térkép választása
  newGame(go, { warn, must } = {}) {
    const d = $('ablak'), U = L.ui, roll = () => 1 + Math.floor(Math.random() * 99999); let diff = 'kozepes', land = '', seed = roll(), done = false;
    d.innerHTML = `<div class="fej"><h2>${U.newGame}</h2></div><div class="test gorgo">${warn ? `<p class="baj-t">${U.newGameText}</p>` : ''}<div class="terkep"><canvas id="kisterkep" width="168" height="168" role="img" aria-label="${U.mapPicture}"></canvas><div><h3 id="tajnev"></h3><p class="halk" id="tajleiras"></p><button class="gomb m" id="masik">${U.otherMap}</button></div></div>
      <label for="taj">${U.landscape}<select id="taj"><option value="">${U.anyLand}</option>${Object.entries(U.lands).map(([k, [n]]) => `<option value="${k}">${n}</option>`).join('')}</select></label><div class="ket"><label for="tanyanev">${U.farmName}<input id="tanyanev" maxlength="24" autocomplete="off" placeholder="${U.title}"></label><label for="kodszam">${U.mapCode}<input id="kodszam" inputmode="numeric" maxlength="5"></label></div>
      <h3>${U.difficulty}</h3><div class="valaszt" role="radiogroup" aria-label="${U.difficulty}">${Object.entries(U.diff).map(([k, [n, t]]) => `<button role="radio" id="d-${k}" data-d="${k}" aria-checked="${k === diff}"><b>${n}</b><small>${t}</small></button>`).join('')}</div><p class="halk" id="indulo" aria-live="polite"></p><div class="ket ragad" ${must ? 'style="grid-template-columns:1fr"' : ''}>${must ? '' : `<button class="gomb m" id="nem">${U.cancel}</button>`}<button class="gomb" id="indul">${U.begin}</button></div></div>`;
    const show = () => { const [q, l] = drawMap($('kisterkep'), seed, land || undefined, diff); seed = q; $('indulo').textContent = U.startWith(DIFF[diff].start.map(k => BUILDINGS[k].name.toLowerCase()).join(', ')); $('tajnev').textContent = U.lands[l][0]; $('tajleiras').textContent = U.lands[l][1]; if (document.activeElement !== $('kodszam')) $('kodszam').value = seed; }; show();
    $('masik').onclick = () => { this.g.sound.play('click'); seed = roll(); show(); }; $('taj').onchange = e => { land = e.target.value; show(); }; $('kodszam').oninput = e => { const n = parseInt(e.target.value.replace(/\D/g, ''), 10); if (n > 0) { seed = n; show(); } };
    d.querySelector('.valaszt').onclick = e => { const b = e.target.closest('button'); if (!b) return; diff = b.dataset.d; for (const q of d.querySelectorAll('[data-d]')) q.setAttribute('aria-checked', q === b); this.g.sound.play('click'); show(); };
    $('indul').onclick = () => { done = true; const name = cleanName($('tanyanev').value); d.close(); go({ diff, map: seed, land: land || undefined, name }); }; if (!must) $('nem').onclick = () => { done = true; d.close(); };
    d.onclose = () => { if (must && !done && !d.open) d.showModal(); }; d.showModal(); d.querySelector('.gorgo').scrollTop = 0; $('indul').focus({ preventScroll: true });
  }
  // napi kihívás: indítás és eredmény
  daily(day) {
    const d = $('ablak'), U = L.ui, best = this.g.dailyBest(), o = dailyOpt(day), days = Object.keys(best).filter(isDay).sort().reverse().slice(0, 5);
    d.innerHTML = `<div class="fej"><h2>${U.daily}</h2></div><div class="test"><div class="terkep"><canvas id="kisterkep" width="168" height="168" role="img" aria-label="${U.mapPicture}"></canvas><div><h3>${U.calendar(day)}</h3><p class="halk" id="tajnev"></p></div></div><p>${U.dailyText}</p>${days.length ? `<h3>${U.dailyBest}</h3><ol class="rang napok">${days.map(k => `<li class="${k === day ? 'en' : ''}"><b>${U.calendar(k)}</b><span>${ft(+best[k] || 0)}</span></li>`).join('')}</ol>` : ''}<div class="ket"><button class="gomb m" id="nem">${U.cancel}</button><button class="gomb" id="indul">${U.begin}</button></div></div>`;
    const [, l] = drawMap($('kisterkep'), o.map); $('tajnev').textContent = U.lands[l][0]; $('nem').onclick = () => d.close(); $('indul').onclick = () => { d.close(); this.g.startDaily(day); }; d.onclose = null; d.showModal(); $('indul').focus();
  }
  dailyEnd(s, old) {
    const d = $('ablak'), U = L.ui, url = `${location.origin}${location.pathname}?nap=${s.daily}`, text = `${U.title}, ${U.daily.toLowerCase()}, ${U.calendar(s.daily)}\n${blocks(s.seasons)} ${s.result < 0 ? '−' : ''}${ft(Math.abs(s.result))}\n${url}`; let done = false;
    d.innerHTML = `<div class="fej"><h2>${U.dailyOver}</h2></div><div class="test"><p class="eredmeny">${s.result < 0 ? '−' : ''}${ft(Math.abs(s.result))}</p><p class="halk">${old === undefined ? U.dailyFirst : s.result > old ? U.dailyRecord(ft(old)) : U.dailyOld(ft(old))}</p><div class="evszakok">${s.seasons.map((v, i) => `<div class="${v < 0 ? 'ki' : ''}"><small>${L.seasons[i]}</small><b>${v < 0 ? '−' : '+'}${ft(Math.abs(v))}</b></div>`).join('')}</div><button class="gomb" id="oszt">${U.shareResult}</button><div class="ket"><button class="gomb m" id="megint">${U.again}</button><button class="gomb m" id="sajat">${U.ownFarm}</button></div></div>`;
    $('oszt').onclick = () => this.copy(text, U.resultCopied, true); $('megint').onclick = () => { done = true; d.close(); this.g.startDaily(s.daily); }; $('sajat').onclick = () => { done = true; d.close(); this.g.leaveDaily(); }; d.onclose = () => { if (!done && !d.open) d.showModal(); }; d.showModal(); $('oszt').focus();
  }
  async copy(text, ok, share) {            // telefonon a rendszer megosztója, gépen a vágólap
    if (share && matchMedia('(pointer:coarse)').matches && navigator.share) try { await navigator.share({ text }); return true; } catch (e) { if (e.name === 'AbortError') return false; }
    try { await navigator.clipboard.writeText(text); this.toast({ text: ok, kind: 'jo' }); return true; } catch { this.toast({ text: L.ui.copyFail, kind: 'hir' }); return false; }
  }
  visitBar() { const s = this.sim, U = L.ui; $('vendeg').querySelector('span').textContent = U.visiting(s.name || U.noName); $('haza').textContent = U.goHome; }

  // --- pálya fölötti jelölők -----------------------------------------------
  float(text, x, y, z) { const e = document.createElement('span'); e.textContent = text; $('jelek').append(e); this.floats.push({ e, x, y, z, t: 0 }); }
  marks(proj, dt) {
    if (this.g.visit) return; const s = this.sim, want = new Map(), at = o => [o.i - 14 + o.w / 2, o.j - 14 + o.d / 2]; this.mk ||= new Map();
    if (this.g.rig.mode === 'szabad' || this.g.rig.mode === 'gep') {
      for (const f of s.fields) { const kind = f.full ? 'tele' : f.stage === 'erett' ? 'sarlo' : f.stage === 'no' && f.moist < 14 && s.season !== 3 ? 'csepp' : ['ures', 'tarlo'].includes(f.stage) && !f.job && s.season !== 3 ? 'mag' : null; if (kind) want.set(f, { kind, y: 0.75, at: at(f), go: () => this.g.select(f) }); }
      for (const b of s.buildings) if (b.left) want.set(b, { kind: 'epul', y: 1.5, at: at(b), go: () => this.g.select(b), p: (1 - b.left / BUILDINGS[b.type].days) * 100 });
      for (const id in s.pieces) { const p = s.pieces[id], q = PLOT[id], kind = p.left ? 'epul' : id === 'szolo' && !p.care && s.season < 2 ? 'ollo' : id === 'to' && p.fish >= PIECES.to.max * 0.9 ? 'hal' : id === 'to' && !p.fish && s.season < 2 ? 'mag' : null; if (kind) want.set(p, { kind, y: id === 'szolo' ? 2.6 : 1.4, at: [(q.x0 + q.x1) / 2 + (this.g.world.plots.at[id]?.g.position.x || 0), (q.z0 + q.z1) / 2], go: () => this.g.selectPiece(id), p: p.left ? (1 - p.left / PIECES[id].days) * 100 : undefined }); }
      const F = this.g.life.folk; if (F.guest && !F.guest.away) want.set(F.guest, { kind: 'beszed', y: 0.85, at: [F.guest.x, F.guest.z], go: () => this.g.interact({ kind: 'beszel', id: F.guest.id }) }); if (F.fox && !F.fox.flee) want.set(F.fox, { kind: 'roka', y: 0.5, at: [F.fox.x, F.fox.z], go: () => this.g.interact({ kind: 'uz' }) });
      if (s.fair && !s.fair.rank) want.set(s.fair, { kind: 'zaszlo', y: 1.75, at: [-1.5, -2], go: () => this.open('vasar') });
      for (const m of s.machines) if (m.broken && !m.fix) want.set(m, { kind: 'csavar', y: 0.8, at: [m.x, m.z], go: () => this.open('gep') });
    }
    for (const [o, q] of want) {
      let m = this.mk.get(o); if (!m || m.kind !== q.kind) { m?.e.remove(); const e = document.createElement('button'); e.innerHTML = ico(q.kind); e.className = { csepp: 'baj', tele: 'baj', csavar: 'baj', roka: 'baj', mag: 'ures', epul: 'epul' }[q.kind] || ''; e.tabIndex = -1; e.title = L.ui.marks[q.kind]; e.onclick = q.go; $('jelek').append(e); this.mk.set(o, m = { e, kind: q.kind }); }
      if (q.p !== undefined && Math.round(q.p) !== m.p) { m.p = Math.round(q.p); m.e.style.setProperty('--p', `${m.p}%`); }
      const p = proj(q.at[0], q.y, q.at[1]); m.e.style.display = p ? '' : 'none'; if (p) m.e.style.transform = `translate(${p[0].toFixed(1)}px,${p[1].toFixed(1)}px)`;
    }
    for (const [o, m] of this.mk) if (!want.has(o)) { m.e.remove(); this.mk.delete(o); }
    this.floats = this.floats.filter(q => { q.t += dt; if (q.t > 1.9) { q.e.remove(); return false; } const p = proj(q.x, q.y + q.t * 0.5, q.z); q.e.style.opacity = p ? Math.min(1, (1.9 - q.t) * 2) : 0; if (p) q.e.style.transform = `translate(calc(${p[0]}px - 50%),${p[1]}px)`; return true; });
  }
}
