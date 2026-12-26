// Összefogja a szimulációt, a látványt, a kamerát és a kezelőfelületet.
import * as THREE from 'three';
import { Sim } from './sim.js';
import { Fleet } from './fleet.js';
import { HALF, PLOT, POND, edge, height, ground, plotAt, clamp, toTile, tileX, idx, bridgeHeight, waterField } from './map.js';
import { BUILDINGS, MACHINES, PIECES, COST, FIELD_MAX } from './data.js';

const WALK_TIME = 0.35;                    // séta közben ennyivel lassabban telik a nap, hogy legyen idő a kézi munkára
import { L, ft, say, onLang } from './i18n.js';
import { matGhostOk, matGhostBad, U as U3 } from './kit.js';
import { building } from './models.js';
import { World } from './world.js';
import { Life } from './life.js';
import { Fx } from './fx.js';
import { Post } from './post.js';
import { Rig, MODES } from './camera.js';
import { Sound } from './audio.js';
import { makeThumbs } from './thumbs.js';
import { UI } from './ui.js';
import { LEVEL } from './makett/pool.js';
import { Photo } from './photo.js';
import { Guide } from './guide.js';
import { clean, pack, unpack, dailyOpt, isDay, today } from './share.js';

const $ = id => document.getElementById(id), KEY = 'tenyernyi-tanya-1', KEY_DAY = 'tenyernyi-tanya-nap', OPT = 'tenyernyi-tanya-opt';
const store = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }, del(k) { try { localStorage.removeItem(k); } catch {} } };
const touch = matchMedia('(pointer:coarse)').matches, calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const obj_ = v => v && typeof v === 'object' ? { ...v } : {};
const breathe = () => new Promise(r => setTimeout(r, 0)), progress = p => { $('toltes').firstChild.style.width = `${p * 100}%`; };

// mp: legfeljebb ennyi millió képpont készül, akármekkora is a kijelző; sh: hány képkockánként frissül az árnyék
const QUALITY = {
  magas: { lod: 'opt', shadow: 4096, rain: 1200, msaa: 4, taps: 56, aoN: 10, pr: 2, mp: 3.2, sh: 1 },
  kozepes: { lod: 'opt', shadow: 4096, rain: 800, msaa: 4, taps: 40, aoN: 8, pr: 1.75, mp: 2.2, sh: 1 },
  alacsony: { lod: 'phone', shadow: 2048, rain: 400, msaa: 2, taps: 26, aoN: 6, pr: 1.5, mp: 1.5, sh: 1 },
};

// automatikus módban ezeken a lépcsőkön halad lefelé, ha a gép nem bírja (más programok miatt sem)
const STEPS = [{ mp: 3.2, msaa: 4, sh: 1, cap: 60, dof: 1, ao: 1 }, { mp: 2.2, msaa: 4, sh: 1, cap: 60, dof: 1, ao: 1 }, { mp: 1.5, msaa: 2, sh: 1, cap: 60, dof: 1, ao: 1 }, { mp: 1.0, msaa: 2, sh: 2, cap: 60, dof: 1, ao: 1 }, { mp: 0.75, msaa: 0, sh: 3, cap: 30, dof: 1, ao: 0 }, { mp: 0.55, msaa: 0, sh: 4, cap: 30, dof: 0, ao: 0 }];
const TOUCH_STEP = 2;
// a tükröződő műterem: puha ablakfény balról, hűvös derítés jobbról
function studio(r) { const s = new THREE.Scene(), add = (c, i, w, h, x, y, z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); }; s.add(new THREE.Mesh(new THREE.SphereGeometry(20, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { a: { value: new THREE.Color('#c3d0dc') }, b: { value: new THREE.Color('#8a7a5e') } }, vertexShader: 'varying float y; void main(){ y=normalize(position).y; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying float y; uniform vec3 a,b; void main(){ gl_FragColor=vec4(mix(b,a,smoothstep(-.25,.35,y)),1.); }' }))); add('#fff3e0', 6, 7, 6, -11, 7, 7); add('#dfeaff', 2.2, 12, 5, 9, 11, -5); const p = new THREE.PMREMGenerator(r), t = p.fromScene(s, 0.02).texture; p.dispose(); return t; }

class Game {
  constructor() {
    this.opt = { zene: true, hang: true, dof: true, vagas: !calm, fps: false, napszak: 'auto', grafika: 'auto', ...store.get(OPT) };
    this.speed = 1; this.tool = null; this.auto = this.opt.grafika === 'auto'; const level = this.auto ? (touch ? 'alacsony' : 'magas') : this.opt.grafika;
    this.q = { ...QUALITY[level], cap: 60, dof: this.opt.dof };
    // az előző alkalommal bevált lépcső fölött eggyel próbálkozik újra
    this.step = Math.max(touch ? TOUCH_STEP : 0, (this.opt.lepcso2 || 0) - 1); if (this.auto) this.applyStep(true);
    this.sound = new Sound(); this.sound.on = this.opt.hang; this.sound.music = this.opt.zene;
  }
  async init(hot) {
    onLang(() => { this.ui?.relabel(); this.world?.nameplate(); this.title(); if (this.photo?.on) this.photo.draw(); this.guide?.show(); });
    const r = this.r = new THREE.WebGLRenderer({ canvas: $('c'), antialias: false, powerPreference: 'high-performance' });
    r.localClippingEnabled = true; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.shadowMap.autoUpdate = false; r.toneMapping = THREE.AgXToneMapping; r.toneMappingExposure = 1.0; r.info.autoReset = true;
    progress(0.1); await breathe();
    this.thumbs = await makeThumbs(r, p => progress(0.1 + p * 0.4));
    try { await Promise.race([document.fonts.load('74px "Paytone One"', 'Tenyérnyi Thimble'), new Promise(f => setTimeout(f, 1500))]); } catch {}
    const q = new URLSearchParams(location.search), link = location.hash.startsWith('#t=') && location.hash.slice(3); this.nap = isDay(q.get('nap')) ? q.get('nap') : null;
    this.photo = new Photo(this); this.guide = new Guide(this);
    const save = hot?.sim || store.get(KEY); this.hasSave = !!save && !save.over; let guest = null; if (link) try { guest = await unpack(link); } catch (e) { console.warn('A meghívó nem olvasható.', e); this.badLink = true; }
    this.visit = !!guest; this.build(guest || (this.hasSave ? save : null)); progress(0.9); await breathe();
    for (const o of [this.world.rain, this.world.snow]) o.visible = true; this.r.shadowMap.needsUpdate = true; this.r.compile(this.scene, this.cam); this.post.render(this.scene, this.cam);
    this.frame(performance.now()); progress(1);
    setTimeout(() => $('toltes').hidden = true, 350); this.title();
    $('folytat').onclick = () => { this.start(); const n = this.opt.lepes; if (!this.visit && n > 0 && n < 90) this.guide.start(n); }; $('ujjatek').onclick = () => this.visit ? this.goHome() : this.ui.newGame(o => this.fresh(o), { warn: this.hasSave });
    $('napi').onclick = () => this.ui.daily(this.nap || today()); $('haza').onclick = () => this.goHome(); $('fotoz').onclick = () => this.photo.on ? this.photo.close() : this.photo.open(); if (this.badLink) this.ui.ask(L.ui.badLinkQ, L.ui.badLink, L.ui.done, () => {}, '');
    this.meter(); this.bind(); requestAnimationFrame(t => this.loop(t)); if (hot?.playing) this.start(true);
  }

  title() {
    const b = $('ujjatek'), v = this.visit; if (!this.world) return; b.disabled = false; say(b, v ? 'goHome' : this.hasSave ? 'newGame' : 'letsGo'); $('folytat').hidden = !v && !this.hasSave; say($('folytat'), v ? 'lookAround' : 'continue'); $('napi').hidden = v; if (this.nap) $('napi').classList.add('hivo');
    const p = document.querySelector('#cimlap p'); if (v) p.textContent = L.ui.visitText(this.sim.name || L.ui.noName, this.sim.year); else say(p, 'tagline');
  }
  goHome() { location.href = location.pathname + (new URLSearchParams(location.search).get('lang') ? `?lang=${L.code}` : ''); }
  fresh(o) { this.day = null; this.build(null, o); this.start(); if ((this.opt.lepes ?? 0) < 90) this.guide.start(); }
  // a napi kihívás külön mentésbe kerül, a saját tanyát nem érinti
  startDaily(day) { if (this.playing) this.save(); this.guide.pause(); const d = store.get(KEY_DAY) || {}; this.day = day; const run = d.run?.daily === day && !d.run.over ? d.run : null; this.build(run, run ? undefined : dailyOpt(day)); this.start(); }
  dailyBest() { return obj_(store.get(KEY_DAY)?.best); }
  finish(net) {
    const s = this.sim, d = store.get(KEY_DAY) || {}, best = obj_(d.best), old = best[s.daily]; best[s.daily] = Math.max(net, old ?? -1e12); for (const k of Object.keys(best).sort().slice(0, -60)) delete best[k];
    store.set(KEY_DAY, { best, run: null }); this.sound.play(net > (old ?? -1e12) ? 'vasar' : 'goal'); this.ui.open(null); this.ui.dailyEnd(s, old);
  }
  leaveDaily() { this.day = null; const save = store.get(KEY); this.hasSave = !!save && !save.over; if (this.hasSave) { this.build(save); this.start(); } else this.goHome(); }

  // új vagy betöltött tanya felépítése
  build(save, opt) {
    try { this.sim = new Sim(save || undefined, opt); } catch (e) { console.warn('A mentés nem olvasható, új játék indul.', e); this.sim = new Sim(); }
    const s = this.sim; this.fleet = new Fleet(s); this.tool = null; this.sel = null;
    this.scene?.traverse(o => { if (o.isInstancedMesh) o.dispose(); }); this.scene = new THREE.Scene();
    this.env ||= studio(this.r); this.scene.environment = this.env;
    this.cam ||= new THREE.PerspectiveCamera(26, innerWidth / innerHeight, 1, 400); this.fx = new Fx(this.scene); this.world = new World(this.scene, s, this.q); this.world.todMode = this.opt.napszak;
    this.life = new Life(this.scene, s, this.fx, this.q); this.life.trees = () => this.world.treeAt; this.cursor(); this.life.folk.onBite = () => this.sound.play('csobban'); this.life.folk.onMiss = () => this.ui.toast({ text: L.ui.missed, kind: 'hir' });
    this.post ||= new Post(this.r, this.q);
    if (!this.rig) this.rig = new Rig(this.cam, $('c'), this.hooks()); this.rig.intro = { t: 0, yaw: 0.35 }; this.rig.mode = 'szabad';
    $('jelek').innerHTML = ''; this.ui = new UI(this); this.resize(); this.rig.update(0.001, {}); this.rig.snap();

    s.on('sale', ({ total }) => { this.sound.play('coin'); this.ui.moneyPop(total); this.fx.burst('erme', 0.4, 0.4, 1.5, 12, 1.1); })
      .on('ripe', () => this.sound.play('ripe'))
      .on('reaped', ({ f, qty }) => { this.sound.play('aratas'); this.ui.float(`+${L.amount(qty, f.crop)}`, tileX(f.i + f.w / 2 - 0.5), 0.9, tileX(f.j + f.d / 2 - 0.5)); })
      .on('product', ({ b, good, qty }) => { if (this.rig.mode !== 'film' && !this.rig.intro) this.ui.float(`+${L.qty(qty, good)}`, b.i - HALF + b.w / 2, 1.1, b.j - HALF + b.d / 2); })
      .on('buildingNew', ({ b, quiet }) => { if (!quiet) { this.sound.play('build'); this.fx.burst('por', b.i - HALF + b.w / 2, 0.1, b.j - HALF + b.d / 2, 18, 1.2); } })
      .on('buildingDone', b => { this.sound.play('goal'); this.fx.burst('por', b.i - HALF + b.w / 2, 0.2, b.j - HALF + b.d / 2, 26, 1.8); })
      .on('broken', m => { this.sound.play('broken'); this.fx.burst('korom', m.x, 0.5, m.z, 14, 0.5); if (this.life.driving === m) this.getOff(); })
      .on('visit', () => { if (s.visit) this.sound.play('beszel'); })
      .on('helped', ({ id }) => { this.sound.play('goal'); const g = this.life.folk.guest; if (g?.id === id) this.fx.burst('sziv', g.x, 0.6, g.z, 12, 0.8); s.visit = s.visit?.who === id ? null : s.visit; this.life.folk.greet(); })
      .on('fair', () => { if (s.fair) this.sound.play('vasar'); })
      .on('fox', () => { this.sound.play('roka'); if (this.speed > 1) { this.foxSpeed = this.speed; this.setSpeed(1); } })      // a gyorsítás kivár, hogy legyen idő közbelépni
      .on('foxGone', () => { this.sound.play(this.life.dog.hunt > 0 ? 'puli' : 'tyuk'); if (this.foxSpeed) { if (this.speed === 1) this.setSpeed(this.foxSpeed); this.foxSpeed = 0; } })
      .on('goal', g => { this.sound.play('goal'); this.ui.toast({ text: L.ui.goalDone(g.text, ft(g.reward)), kind: 'jo' }); this.ui.goal(); this.mail = 2.5; })
      .on('machineUp', m => this.fx.burst('erme', m.x, 0.5, m.z, 16, 1))
      .on('pieceDone', id => { const q = PLOT[id]; this.sound.play('goal'); for (let i = 0; i < 5; i++) this.fx.burst('por', q.side > 0 ? 15 : -15, -0.4, q.z0 + (i + 0.5) * (q.z1 - q.z0) / 5, 8, 1.5); this.rig.shake = 0.35; })
      .on('pieceGoods', ({ id, good, qty }) => { if (this.rig.mode !== 'film') this.ui.float(`+${L.qty(qty, good)}`, (PLOT[id].x0 + PLOT[id].x1) / 2, 1.8, (PLOT[id].z0 + PLOT[id].z1) / 2); })
      .on('weather', w => { if (w === 'vihar') this.cut({ x: 0, y: 1, z: 1, pitch: 0.3, dist: 30, yaw: this.rig.goal.yaw + 0.5, fov: 30 }); })
      .on('season', k => { if (k === 3 || k === 0) this.cut({ x: -0.8, y: 0.6, z: -1, pitch: 0.24, dist: 11, yaw: 0.5, fov: 30 }); })
      .on('day', () => this.save())
      .on('finish', net => this.finish(net))
      .on('broke', () => this.broke());
  }
  start(instant) {
    document.body.classList.toggle('vendegseg', this.visit); $('vendeg').hidden = !this.visit; if (this.visit) this.ui.visitBar();
    this.sound.start(); this.playing = true; document.body.classList.remove('cim'); $('cimlap').hidden = true; this.rig.intro = null; this.rig.idle = 0;
    Object.assign(this.rig.goal, { x: 0.8, y: 0, z: 2.6, yaw: 0.45, pitch: 0.7, dist: Math.min(this.rig.far, this.cam.aspect < 1 ? 34 : 27), fov: 26 }); this.rig.stiff = instant || calm ? 30 : 1.5; this.sound.play('rooster');
  }
  buyPiece(id) { if (!this.sim.buyPiece(id)) return; this.sound.play('build'); this.ui.open(null); if (this.rig.mode !== 'szabad') this.rig.setMode('szabad'); const q = PLOT[id]; Object.assign(this.rig.goal, { x: q.side * 12, z: (q.z0 + q.z1) / 2, dist: Math.min(this.rig.far, 52), pitch: 0.62, yaw: q.side * 0.35 }); this.rig.stiff = 1.8; }
  selectPiece(id) { this.sound.play('click'); this.ui.open('darab', id); const q = PLOT[id]; if (this.rig.mode === 'szabad' && !this.sim.pieces[id].left) this.rig.focusOn((q.x0 + q.x1) / 2 + (innerWidth > 820 ? 1.6 : 0), (q.z0 + q.z1) / 2 + (innerWidth > 820 ? 0 : 4), 30); }
  // Nagyapa levele akkor jön, amikor épp nem csinálsz mást
  post_() { const s = this.sim; if (s.chapter > s.letter && !this.tool && !this.ui.panel && this.rig.mode !== 'film' && !$('ablak').open) { if ((this.mail = (this.mail ?? 1) - 0.5) <= 0) { this.sound.play('letter'); this.ui.letter(s.chapter, () => this.ui.goal()); } } }
  broke() {
    const s = this.sim, U = L.ui; if (!s.rescued) this.ui.ask(U.brokeQ, U.brokeText, U.accept, () => s.rescue(), U.newGame, () => this.restart(true), true);
    else this.ui.ask(U.overQ, U.overText(s.year, s.seasonName, s.stats.harvests), U.newGame, () => this.restart(true), '', null, true);
  }
  restart(must) { this.ui.newGame(o => { store.del(KEY); this.fresh(o); }, { must, warn: !must }); }

  // --- mentés, beállítások ------------------------------------------------
  save() { if (!this.playing || this.sim.over || this.visit) return; if (this.sim.daily) store.set(KEY_DAY, { ...store.get(KEY_DAY), run: this.sim.save() }); else store.set(KEY, this.sim.save()); }
  saveCode() { return btoa(unescape(encodeURIComponent(JSON.stringify(this.sim.save())))); }
  loadCode(c) { try { const o = clean(JSON.parse(decodeURIComponent(escape(atob(c.trim()))))); new Sim(o); store.set(KEY, o); this.build(o); this.start(); this.ui.toast({ text: L.ui.loaded, kind: 'jo' }); } catch { this.ui.toast({ text: L.ui.badCode, kind: 'baj' }); } }
  async shareLink() { return `${location.origin}${location.pathname}#t=${await pack(this.sim.save())}`; }
  setOpt(k, v) {
    this.opt[k] = v; store.set(OPT, this.opt);
    if (k === 'zene') this.sound.music = v; if (k === 'dof') this.post.setDof(v && (!this.auto || !!STEPS[this.step].dof)); if (k === 'napszak') this.world.todMode = v; if (k === 'fps') this.meter();
    if (k === 'grafika') { this.auto = v === 'auto'; const n = QUALITY[this.auto ? (touch ? 'alacsony' : 'magas') : v]; Object.assign(this.q, { lod: n.lod, taps: n.taps, aoN: n.aoN, msaa: n.msaa, pr: n.pr, mp: n.mp, sh: n.sh, cap: 60, ao: 1 }); this.world.lod = LEVEL[n.lod]; if (this.auto) this.step = touch ? TOUCH_STEP : 0; const on = this.opt.dof; if (on !== this.q.dof) this.post.setDof(on); this.world.sun.shadow.mapSize.setScalar(n.shadow); this.world.sun.shadow.map?.dispose(); this.world.sun.shadow.map = null; if (this.auto) this.applyStep(); else this.resize(); }
  }
  toggleSound() { this.sound.start(); this.opt.hang = !this.sound.on; this.sound.setOn(this.opt.hang); store.set(OPT, this.opt); }
  setSpeed(v) { this.speed = v; if (v) this.lastSpeed = v; this.ui.speed(v); this.sound.play('click'); }

  applyStep(quiet) { const { dof, ...n } = STEPS[this.step]; Object.assign(this.q, n); this.q.pr = touch ? 1.5 : 2; const on = !!(dof && this.opt.dof); if (quiet) this.q.dof = on; else { if (on !== this.q.dof) this.post.setDof(on); this.resize(); } }

  // --- eszközök -----------------------------------------------------------
  tap(k) {
    this.sound.play('click');
    if (k === 'szant') this.setTool(this.tool?.kind === 'field' ? null : { kind: 'field' }); else if (k === 'bont') this.setTool(this.tool?.kind === 'bont' ? null : { kind: 'bont' });
    else { this.setTool(null); this.ui.open(this.ui.panel?.k === k ? null : k); }
  }
  setTool(t) {
    if (this.ghost) { this.scene.remove(this.ghost); this.ghost = null; } this.tool = t; this.tiles.count = 0; $('cimke').hidden = true; if (t) { if (this.rig.mode !== 'szabad') this.camera('szabad'); this.sel = null; this.ui.open(null); } else this.ui.open(this.ui.panel?.k || null, this.ui.panel?.o);
    if (t?.kind === 'build') { this.ghost = building(t.type === 'fa' ? 'viragos' : t.type); this.ghost.traverse(o => { if (o.isMesh) { o.castShadow = false; o.material = matGhostOk; } }); this.ghost.visible = false; this.scene.add(this.ghost); }
    const s = $('segito'); s.hidden = !t; if (!t) return;
    const U = L.ui, text = t.kind === 'field' ? U.fieldHelp(ft(this.sim.fieldTile)) : t.kind === 'ut' ? U.roadHelp(ft(COST.roadTile)) : t.kind === 'bont' ? U.removeHelp(ft(COST.clearTree)) : U[touch ? 'placeTouch' : 'placeMouse'](BUILDINGS[t.type].name);
    s.innerHTML = `<span>${text}</span>${t.kind === 'build' && touch ? `<button class="gomb" id="letesz">${U.place}</button>` : ''}<button class="gomb m" id="megse">${t.kind === 'build' ? U.cancel : U.done}</button>`; $('megse').onclick = () => this.setTool(null); if ($('letesz')) $('letesz').onclick = () => this.placeGhost(); this.ui.tools(t.kind === 'field' ? 'szant' : t.kind === 'bont' ? 'bont' : 'epit');
    if (t.kind === 'build' && touch) this.moveGhost(innerWidth / 2, innerHeight / 2);
  }
  cursor() {
    const g = new THREE.PlaneGeometry(0.94, 0.94); g.rotateX(-Math.PI / 2); this.tiles = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.55, depthWrite: false }), FIELD_MAX * FIELD_MAX); this.tiles.count = 0; this.tiles.frustumCulled = false; this.tiles.renderOrder = 3; this.tiles.setColorAt(0, new THREE.Color('#fff'));
    this.frameBox = new THREE.Group(); const m = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.95 }); for (let i = 0; i < 4; i++) this.frameBox.add(new THREE.Mesh(new THREE.BoxGeometry(1, 0.05, 0.06), m)); this.frameBox.visible = false; this.scene.add(this.tiles, this.frameBox);
  }
  outline(o) { const f = this.frameBox; f.visible = !!o; if (!o) return; const w = o.w + 0.08, d = o.d + 0.08; f.position.set(o.i - HALF + o.w / 2, (o.type === 'malom' || o.type === 'fa' ? Math.max(0, height(o.i - HALF + o.w / 2, o.j - HALF + o.d / 2)) : 0) + 0.06, o.j - HALF + o.d / 2); f.children.forEach((c, i) => { const a = i < 2; c.scale.x = a ? w + 0.06 : d + 0.06; c.rotation.y = a ? 0 : Math.PI / 2; c.position.set(a ? 0 : (i === 2 ? -w / 2 : w / 2), 0, a ? (i ? d / 2 : -d / 2) : 0); }); }
  showTiles(list) { const M = new THREE.Matrix4(), ok = new THREE.Color('#bfe0ff'), bad = new THREE.Color('#ff5a45'); list.forEach(([i, j, good], n) => { this.tiles.setMatrixAt(n, M.makeTranslation(tileX(i), 0.075, tileX(j))); this.tiles.setColorAt(n, good ? ok : bad); }); this.tiles.count = list.length; this.tiles.instanceMatrix.needsUpdate = true; this.tiles.instanceColor.needsUpdate = true; }
  label(t, x, y, bad) { const e = $('cimke'); e.hidden = !t; if (!t) return; e.textContent = t; e.className = bad ? 'baj' : ''; e.style.transform = `translate(${clamp(x + 16, 8, innerWidth - e.offsetWidth - 8)}px,${clamp(y - 46, 8, innerHeight - 50)}px)`; }
  rect() { const [a, b] = [this.tool.a, this.tool.b], cl = (p, q) => clamp(q, p - FIELD_MAX + 1, p + FIELD_MAX - 1), x = cl(a[0], b[0]), z = cl(a[1], b[1]); return [Math.min(a[0], x), Math.min(a[1], z), Math.abs(a[0] - x) + 1, Math.abs(a[1] - z) + 1]; }
  drawRect(x, y) { const [i, j, w, d] = this.rect(), l = []; for (let b = 0; b < d; b++) for (let a = 0; a < w; a++) l.push([i + a, j + b, this.sim.open(i + a, j + b)]); this.showTiles(l); const c = this.sim.checkField(i, j, w, d); this.label(c.ok ? `${w}×${d}, ${ft(c.cost)}` : c.why, x, y, !c.ok || c.cost > this.sim.money); }
  drawRoad(x, y) { const p = this.sim.roadPath(this.tool.a, this.tool.b), c = this.sim.checkRoad(p); this.showTiles(p.map(([i, j]) => [i, j, ['ut', 'utalap'].includes(this.sim.cell(i, j)) || this.sim.open(i, j)])); this.label(c.ok ? ft(c.cost) : c.why, x, y, !c.ok || c.cost > this.sim.money); return p; }
  moveGhost(x, y) {
    const p = this.ground(x, y), B = BUILDINGS[this.tool.type]; if (!p) return; const i = clamp(Math.round(p.x + HALF - B.w / 2), 0, 28 - B.w), j = clamp(Math.round(p.z + HALF - B.d / 2), 0, 28 - B.d), ok = this.sim.checkBuilding(this.tool.type, i, j), l = [];
    this.tool.at = [i, j]; this.ghost.visible = true; this.ghost.position.set(i - HALF + B.w / 2, 0.02, j - HALF + B.d / 2); this.ghost.traverse(o => { if (o.isMesh) o.material = ok ? matGhostOk : matGhostBad; }); for (let b = 0; b < B.d; b++) for (let a = 0; a < B.w; a++) l.push([i + a, j + b, this.sim.isFree(i + a, j + b)]); this.showTiles(l); if (!touch) this.label(ok ? ft(B.cost) : L.ui.noFit, x, y, !ok);
  }
  placeGhost() { const t = this.tool; if (!t?.at) return; const b = this.sim.build(t.type, ...t.at); if (b && !BUILDINGS[t.type].deco) { this.setTool(null); this.select(b); } }

  hooks() {
    return {
      clear: (c, d, dist) => { const r = this.ray2 ||= new THREE.Raycaster(); r.set(new THREE.Vector3(c.x, c.y, c.z), new THREE.Vector3(...d)); r.far = dist; let m = dist; for (const g of this.world.buildings.values()) { if (Math.hypot(g.position.x - c.x, g.position.z - c.z) > 7) continue; const h = r.intersectObject(g, true)[0]; if (h) m = Math.min(m, h.distance * 0.88); } return Math.max(0.55, m); },
      ground: (x, y) => this.ground(x, y), mode: m => this.onMode(m), shots: () => this.shots(), wake: () => { if (this.rig.mode === 'film') this.camera('szabad'); },
      toolDown: (x, y) => { const t = this.tool; if (t?.kind === 'field') { const p = this.ground(x, y); if (!p) return false; t.a = t.b = [toTile(p.x), toTile(p.z)]; this.drawRect(x, y); return true; } if (t?.kind === 'ut') { const p = this.ground(x, y); if (!p) return false; t.a = t.b = [toTile(p.x), toTile(p.z)]; this.drawRoad(x, y); return true; } if (t?.kind === 'build') { this.moveGhost(x, y); return true; } return false; },
      toolMove: (x, y) => { const t = this.tool; if (!t) return; if (t.kind === 'field') { const p = this.ground(x, y); if (p) { t.b = [toTile(p.x), toTile(p.z)]; this.drawRect(x, y); } } else if (t.kind === 'ut') { const p = this.ground(x, y); if (p && t.a) { t.b = [clamp(toTile(p.x), 0, 27), clamp(toTile(p.z), 0, 27)]; this.drawRoad(x, y); } } else this.moveGhost(x, y); },
      toolUp: () => { const t = this.tool; if (!t) return; if (t.kind === 'field') { const r = this.rect(); t.a = null; this.tiles.count = 0; this.label(); if (r[2] * r[3] > 1) { const f = this.sim.buildField(...r); if (f) { this.sound.play('build'); this.fx.burst('por', r[0] - HALF + r[2] / 2, 0.1, r[1] - HALF + r[3] / 2, 24, 1.6); this.setTool(null); this.select(f); } } else this.ui.toast({ text: L.ui.dragRect, kind: 'hir' }); } else if (t.kind === 'ut') { if (!t.a) return; const p = this.sim.roadPath(t.a, t.b); t.a = null; this.tiles.count = 0; this.label(); if (this.sim.buildRoad(p)) this.sound.play('build'); } else if (!touch) this.placeGhost(); },
      toolCancel: () => { if (['field', 'ut'].includes(this.tool?.kind)) { this.tool.a = null; this.tiles.count = 0; this.label(); } },
      hover: (x, y) => { if (touch) return; this.mouse = [x, y]; const t = this.tool; if (t?.kind === 'build') return this.moveGhost(x, y); if (t?.kind === 'field' || t?.kind === 'ut') { const p = this.ground(x, y); if (p) this.showTiles([[toTile(p.x), toTile(p.z), this.sim.open(toTile(p.x), toTile(p.z))]]); return; } this.hoverDirty = true; },
      click: (x, y) => this.click(x, y),
    };
  }
  ground(x, y) {
    const ray = this.ray ||= new THREE.Raycaster(); ray.setFromCamera(new THREE.Vector2(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2), this.cam); const o = ray.ray.origin, d = ray.ray.direction; if (d.y > -0.02) return null; let t = -o.y / d.y;
    for (let k = 0; k < 6; k++) { const X = o.x + d.x * t, Z = o.z + d.z * t, h = clamp(ground(X, Z) ?? height(clamp(X, -HALF, HALF), clamp(Z, -HALF, HALF)), -0.2, 4); t = (h - o.y) / d.y; } const px = o.x + d.x * t, pz = o.z + d.z * t; return px < edge.x0 - 3 || px > edge.x1 + 3 || Math.abs(pz) > HALF + 3 ? null : { x: px, z: pz };
  }
  pick(x, y) {
    const p = this.ground(x, y), r = this.ray.ray; for (const m of this.sim.machines) if (r.distanceToPoint(new THREE.Vector3(m.x, 0.35, m.z)) < 0.45) return { m };
    let best = null; for (const [b, g] of this.world.buildings) { const h = this.ray.intersectObject(g, true)[0]; if (h && (!best || h.distance < best.d)) best = { d: h.distance, b }; } if (best) return best; if (!p) return {}; const pc = plotAt(p.x, p.z); if (pc) return { pc };
    const i = toTile(p.x), j = toTile(p.z), f = this.sim.fieldAt(i, j), b = this.sim.buildingAt(i, j); return f ? { f } : b ? { b } : {};
  }
  // a kutya bármelyik nézetből megsimogatható, a többi állat séta közben
  pickAnimal(x, y) {
    this.ground(x, y); const r = this.ray.ray, far = d => Math.max(0.3, d * 0.011), at = (o, h) => { const v = new THREE.Vector3(o.x, (o.y || 0) + h, o.z); return r.distanceToPoint(v) < far(v.distanceTo(r.origin)); }, L = this.life, f = L.f, close = a => Math.hypot(a.x - f.x, a.z - f.z) < 2.4;
    if (at(L.dog, 0.14)) return { kind: 'pet', a: L.dog, species: 'puli' };
    if (this.rig.mode === 'seta') for (const k of ['tyuk', 'juh', 'tehen']) for (const a of L.herd[k].list) if (close(a) && at(a, k === 'tyuk' ? 0.12 : 0.3)) return { kind: 'pet', a, b: a.b, species: k };
    return null;
  }
  pickFolk(x, y) {                         // vendég és róka
    this.ground(x, y); const r = this.ray.ray, F = this.life.folk, at = (o, h, k) => { const v = new THREE.Vector3(o.x, (o.y || 0) + h, o.z); return r.distanceToPoint(v) < Math.max(k, v.distanceTo(r.origin) * 0.013); };
    if (F.fox && !F.fox.flee && at(F.fox, 0.2, 0.45)) return { kind: 'uz' }; if (F.guest && !F.guest.away && at(F.guest, 0.35, 0.35)) return { kind: 'beszel', id: F.guest.id }; return null;
  }
  click(x, y) {
    if (this.rig.intro || this.rig.mode === 'film' || this.photo.on) return; if (this.visit) { const pet = this.pickAnimal(x, y); if (pet) this.interact(pet); return; } const who = !this.tool && this.pickFolk(x, y); if (who) return this.interact(who); const pet = !this.tool && this.pickAnimal(x, y); if (pet) return this.interact(pet); const h = this.pick(x, y);
    if (this.tool?.kind === 'bont') { if (h.b?.type === 'fa') { if (this.sim.removeBuilding(h.b)) { this.sound.play('build'); this.fx.burst('por', tileX(h.b.i), 0.3, tileX(h.b.j), 10); } } else if (h.f || (h.b && !h.b.fixed)) { this.setTool(null); this.select(h.f || h.b); } else if (h.b) this.ui.toast({ text: L.ui.fixedThing, kind: 'hir' }); else { const p = this.ground(x, y); if (p && this.sim.removeRoad(toTile(p.x), toTile(p.z))) this.sound.play('build'); } return; }
    if (this.rig.mode === 'seta') return; if (h.m) return this.follow(h.m); if (h.pc) return this.selectPiece(h.pc); if (h.f || (h.b && h.b.type !== 'fa')) this.select(h.f || h.b); else if (this.ui.panel) this.ui.open(null);
  }
  select(o) { this.sound.play('click'); this.ui.open(o.tiles ? 'tabla' : 'epulet', o); if (this.rig.mode === 'szabad') this.rig.focusOn(o.i - HALF + o.w / 2 + (innerWidth > 820 ? 1.6 : 0), o.j - HALF + o.d / 2 + (innerWidth > 820 ? 0 : 3), 24); }
  onPanel(p) { this.sel = p?.o?.w ? p.o : null; this.outline(this.sel); }

  // --- kamera -------------------------------------------------------------
  camera(m) { if (this.rig.intro || this.photo.on) return; this.sound.play('click'); if (m !== 'szabad' && this.tool) this.setTool(null); if (m === 'gep') { const list = this.sim.machines; if (this.rig.mode === 'gep') this.target = list[(list.indexOf(this.target) + 1) % list.length]; else this.target = list.find(q => q.state !== 'all') || list[0]; } if (m === 'seta' || m === 'film') this.ui.open(null); this.rig.setMode(m); if (m === 'gep') this.ui.toast({ text: L.ui.followHint(MACHINES[this.target.type].name), kind: 'hir' }); }
  follow(m) { if (!m) return; if (this.tool) this.setTool(null); this.ui.open(null); this.target = m; this.rig.setMode('gep'); }
  onMode(m) {
    if (m !== 'seta' && this.life?.driving) this.getOff();
    this.ui?.mode(m); document.body.classList.toggle('filmes', m === 'film'); document.body.classList.toggle('setal', m === 'seta'); $('film').hidden = m !== 'film'; $('bot').hidden = $('futas').hidden = !(m === 'seta' && touch); this.life.walking = m === 'seta'; $('muveletek').hidden = true;
    if (m === 'seta') { this.rig.goal.yaw = this.life.f.h + Math.PI; this.ui.toast({ text: touch ? L.ui.walkTouch : L.ui.walkHint, kind: 'hir' }); }
  }
  cut(a) { if (!this.opt.vagas || !this.playing || this.ui.panel || this.tool || (this.lastCut && performance.now() - this.lastCut < 80000)) return; if (this.rig.playEvent({ a, dur: 6.5 })) this.lastCut = performance.now(); }
  shots() {
    const s = this.sim, L = [], add = (a, b, dur = 10, track) => L.push({ a: { y: 0.4, fov: 30, ...a }, b: { y: 0.4, fov: 30, ...a, ...b }, dur, track }), at = o => ({ x: o.i - HALF + o.w / 2, z: o.j - HALF + o.d / 2 }), y0 = Math.random() * 6;
    add({ x: 0, z: 0, yaw: y0, pitch: 0.42, dist: 38, fov: 26 }, { yaw: y0 + 0.9, pitch: 0.6 }, 12); add({ x: -1, z: -1.6, y: 0.6, yaw: 0.9, pitch: 0.16, dist: 7 }, { yaw: 0.1, dist: 5.2 }); const crop = s.fields.filter(f => f.crop && f.growth > 0.4).sort((a, b) => b.growth - a.growth)[0]; if (crop) add({ ...at(crop), y: 0.25, yaw: 1.2, pitch: 0.12, dist: 5 }, { yaw: 0.4, pitch: 0.2, dist: 6.5 }, 11);
    for (const m of s.machines) if (m.state !== 'all') add({ x: m.x, z: m.z, yaw: m.h + 2.2, pitch: 0.2, dist: 4.6 }, { yaw: m.h + 3.6, dist: 6 }, 11, () => m);
    for (const b of s.buildings.filter(b => BUILDINGS[b.type]?.animal).slice(0, 3)) add({ ...at(b), y: 0.3, yaw: 0.5, pitch: 0.18, dist: 4.4 }, { yaw: -0.4, pitch: 0.28 }, 9); add({ x: -10, z: -11, y: 3.2, yaw: 0.9, pitch: 0.12, dist: 8 }, { yaw: 0.2, dist: 9.5 }, 10); add({ x: POND.x, z: POND.z, y: -0.1, yaw: 0.9, pitch: 0.14, dist: 6 }, { yaw: 1.5, pitch: 0.24, dist: 8 }, 10); const g = s.buildings.find(b => b.type === 'golya'); if (g) add({ ...at(g), y: 1.8, yaw: 2, pitch: 0.05, dist: 4 }, { yaw: 1.1 }, 8);
    for (const id in s.pieces) if (!s.pieces[id].left) { const q = PLOT[id]; add({ x: (q.x0 + q.x1) / 2, z: (q.z0 + q.z1) / 2, yaw: q.side * -0.6, pitch: 0.3, dist: 15 }, { yaw: q.side * 0.5, pitch: 0.42 }, 11); }
    const gu = this.life.folk.guest; if (gu) add({ x: gu.x, z: gu.z, y: 0.35, yaw: 0.8, pitch: 0.12, dist: 3.2 }, { yaw: 0.1 }, 8, () => gu);
    add({ x: this.life.f.x, z: this.life.f.z, y: 0.35, yaw: 0.3, pitch: 0.14, dist: 3.4 }, { yaw: 1.1 }, 8, () => this.life.f); return L;
  }

  // --- billentyűk, botkormány ----------------------------------------------
  bind() {
    addEventListener('resize', () => this.resize()); addEventListener('hashchange', () => { if (location.hash.startsWith('#t=')) location.reload(); }); document.addEventListener('visibilitychange', () => { if (document.hidden) this.save(); this.last = 0; this.sound.pause(document.hidden); }); addEventListener('pagehide', () => this.save()); for (const n of ['pointermove', 'pointerdown', 'wheel']) addEventListener(n, () => this.seen = performance.now(), { passive: true, capture: true });
    addEventListener('keydown', e => {
      if (e.target.closest?.('input,textarea,select') || $('ablak').open || !this.playing || e.metaKey || e.ctrlKey) return; const k = e.code; if (k === 'KeyP') { this.photo.on ? this.photo.close() : this.photo.open(); return; } if (this.photo.on) { if (k === 'Escape') this.photo.close(); return; } if (this.rig.mode === 'film' && k !== 'KeyH') { this.camera('szabad'); return; }
      if (k === 'Space' && e.target.tagName !== 'BUTTON') { e.preventDefault(); this.setSpeed(this.speed ? 0 : this.lastSpeed || 1); } else if (k === 'Escape') { if (this.tool) this.setTool(null); else if (this.ui.panel) this.ui.open(null); else if (this.rig.mode !== 'szabad') this.camera('szabad'); }
      else if (k === 'KeyH') document.body.classList.toggle('rejt'); else if (['KeyF', 'KeyG', 'KeyR'].includes(k) && this.near) this.interact(this.near[['KeyF', 'KeyG', 'KeyR'].indexOf(k)]); else if (/^Digit[1-4]$/.test(k)) this.camera(MODES[+k[5] - 1]); if (k.startsWith('Arrow')) e.preventDefault();
    });
    const b = $('bot'), kn = b.firstChild, mv = e => { const r = b.getBoundingClientRect(), x = (e.clientX - r.left - 62) / 46, y = (e.clientY - r.top - 62) / 46, l = Math.max(1, Math.hypot(x, y)); this.rig.stick = [x / l, y / l]; kn.style.transform = `translate(${x / l * 38}px,${y / l * 38}px)`; }, end = () => { this.rig.stick = [0, 0]; kn.style.transform = ''; };
    b.onpointerdown = e => { b.setPointerCapture(e.pointerId); mv(e); }; b.onpointermove = e => { if (b.hasPointerCapture(e.pointerId)) mv(e); }; b.onpointerup = b.onpointercancel = end; $('futas').onclick = () => { this.run = !this.run; $('futas').setAttribute('aria-pressed', this.run); }; $('muveletek').onclick = e => { const b = e.target.closest('button'); if (b) this.interact(this.near?.[+b.dataset.n]); };
    window.claude?.hot?.snapshot(() => ({ sim: this.sim.save(), playing: this.playing }));
  }
  interact(n = this.near?.[0]) {
    if (!n) return; const s = this.sim, F = this.life.folk, U = L.ui, S = k => this.sound.play(k), f = this.life.f;
    ({
      pet: () => { this.life.doPet(n); s.pet(n.b); S(n.species); }, tabla: () => this.ui.open('tabla', n.f), haz: () => this.ui.open('bank'), gepek: () => this.ui.open('gep'), beszel: () => { S('beszel'); this.ui.open('szomszed', n.id); }, uz: () => { s.foxDone(true, true); },
      vezet: () => { if (this.fleet.take(n.m)) { this.life.mount(n.m); S('motor'); Object.assign(this.rig.goal, { dist: 4.8, pitch: 0.42 }); if (!this.drove) this.ui.toast({ text: touch ? U.driveTouch : U.driveHint, kind: 'hir' }); this.drove = true; } }, leszall: () => this.getOff(), arat: () => { if (s.orderHarvest(n.f)) S('ripe'); },
      tojas: () => { if (s.collectEgg(n.b)) { S('tojas'); this.ui.float(`+${L.qty(2, 'tojas')}`, n.x, 0.4, n.z); } }, kanna: () => { F.can = 10; S('csobban'); }, locsol: () => { F.water(n.f); S('locsol'); },
      horgasz: () => { const r = F.fish(); if (r === null || r === 'be') return S('click'); S('csobban'); if (typeof r === 'number' && r > 0) { this.ui.float(`+${L.qty(r, 'hal')}`, f.x, 1, f.z); S('ripe'); if (s.bites <= 0) this.ui.toast({ text: U.noBite, kind: 'hir' }); } },
    })[n.kind]?.();
  }
  getOff() { this.fleet.leave(); this.life.dismount(); Object.assign(this.rig.goal, { dist: 2.7, pitch: 0.3 }); }
  actionName(n, U) {
    return { pet: () => U.pet[n.species], tabla: () => U.manageField, haz: () => U.books, gepek: () => U.openMachines, beszel: () => U.talk(L.folk[n.id].name), uz: () => U.chase, vezet: () => U.drive(MACHINES[n.m.type].name), leszall: () => U.getOff, arat: () => U.reapHere, tojas: () => U.pickEggs, kanna: () => U.fillCan, locsol: () => U.waterField(this.life.folk.can), horgasz: () => n.up ? U.pull : n.on ? U.waitBite : U.goFish }[n.kind]();
  }
  walkInput() {
    const K = this.rig.keys, [sx, sy] = this.rig.stick, x = (K.has('KeyD') || K.has('ArrowRight') ? 1 : 0) - (K.has('KeyA') || K.has('ArrowLeft') ? 1 : 0) + sx, z = (K.has('KeyS') || K.has('ArrowDown') ? 1 : 0) - (K.has('KeyW') || K.has('ArrowUp') ? 1 : 0) + sy; this.life.input = [x, z, this.rig.goal.yaw, this.run || K.has('ShiftLeft') || K.has('ShiftRight')];
    const drv = this.life.driving; if (drv) { this.fleet.input = [clamp(x, -1, 1), clamp(-z, -1, 1)]; this.life.input = null; }
    const f = this.life.f; if (this.rig.idle > 1 && f.v > (drv ? 0.12 : 0.4) && z < 0.5) { const d = Math.atan2(Math.sin(f.h + Math.PI - this.rig.goal.yaw), Math.cos(f.h + Math.PI - this.rig.goal.yaw)); this.rig.goal.yaw += d * 0.016 * (drv ? 2 : x ? 0.6 : 1.2); }
    if (touch) { $('bot').hidden = !!this.ui.panel; $('futas').hidden = !!this.ui.panel || !!drv; }      // a botkormány ne takarja a megnyitott ablakot
    this.near = drv ? this.life.folk.driving() : this.life.nearby(); if (this.visit) this.near = this.near.filter(n => n.kind === 'pet'); const U = L.ui, box = $('muveletek'), h = this.ui.panel ? '' : this.near.map((n, i) => `<button data-n="${i}" ${i ? '' : 'id="muvelet"'}>${this.actionName(n, U)}${touch ? '' : `<kbd>${'FGR'[i]}</kbd>`}</button>`).join(''); box.hidden = !h; if (h !== this.nearH) box.innerHTML = this.nearH = h;
  }

  // --- képkockák ----------------------------------------------------------
  resize(top) { const w = innerWidth, h = innerHeight; const pr = Math.min(top || devicePixelRatio || 1, this.q.pr, Math.sqrt(this.q.mp * 1e6 / (w * h))); this.r.setPixelRatio(pr); this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); this.post.size(w, h, pr); }
  // 60 kép/mp a felső határ; ha máshol gépelsz vagy szünetel a játék, sokkal ritkábban rajzol
  loop(t) {
    requestAnimationFrame(q => this.loop(q)); if (document.hidden) { this.raf = 0; return; }
    this.adapt(t); if (this.opt.fps) this.meter(t);
    const seen = document.hasFocus() || t - (this.seen || 0) < 2500 || t < 12000, cap = !seen ? 8 : !this.playing || (!this.speed && this.rig.idle > 3) ? 30 : this.q.cap;
    if (this.last && t - this.last < 1000 / cap - 3) return; this.frame(t);
  }
  // képkocka-számláló: a ténylegesen kirajzolt képek fél másodpercenként
  meter(t) { const e = $('fps'); e.hidden = !this.opt.fps; if (!t) return; const m = this.fp ||= { t, n: 0 }; if (t - m.t < 500) return; e.textContent = `${Math.min(999, Math.round((this.fno - m.n) * 1000 / (t - m.t)))} FPS`; m.t = t; m.n = this.fno; }
  frame(t) {
    const dt = Math.min(0.15, this.last ? (t - this.last) / 1000 : 0.016); this.last = t; const s = this.sim, run = this.playing && !$('ablak').open && !document.hidden ? this.speed : this.playing ? 0 : 0.6;
    let left = dt * run; while (left > 1e-5) { const d = Math.min(0.05, left); if (this.playing && !this.visit) s.tick(this.rig.mode === 'seta' ? d * WALK_TIME : d); if (!this.visit) this.fleet.update(d); left -= d; }
    if (this.playing && !this.visit && (this.gt = (this.gt || 0) - dt) < 0) { this.gt = 0.5; s.checkGoal(); this.post_(); }
    if (this.rig.mode === 'seta') this.walkInput(); else this.near = null;
    if (this.rig.mode === 'gep' && !s.machines.includes(this.target)) this.target = s.machines[0];
    this.life.night = this.world.night; this.life.update(dt, dt * run, this.cam); if (this.life.step) { this.life.step = false; const f = this.life.f; this.sound.step(U3.uSnow.value > 0.5 ? 'ho' : bridgeHeight(f.x, f.z) !== null ? 'fa' : s.grid[idx(clamp(toTile(f.x), 0, 27), clamp(toTile(f.z), 0, 27))] === 'ut' ? 'ut' : 'fu'); } if (this.life.flew) { this.life.flew = false; this.sound.play('szarnyak', 0.7); } this.rig.update(dt, { machine: this.target, farmer: { x: this.life.f.x, y: this.life.f.y, z: this.life.f.z } }); this.cam.updateMatrixWorld();
    if (this.playing && this.opt.vagas && this.rig.mode === 'szabad' && this.rig.idle > 75 && !this.ui.panel && !this.tool && this.speed) { this.rig.setMode('film'); }
    this.world.aim = this.rig.cur; this.world.update(dt, dt * run, this.cam, this.fx); this.fx.light.value = 1.05 - this.world.night * 0.72 - this.world.dark * 0.25; this.fx.update(dt); if (this.hoverDirty && !this.tool && !this.sel && this.mouse && this.rig.mode === 'szabad') { this.hoverDirty = false; const pup = this.pickFolk(...this.mouse) || this.pickAnimal(...this.mouse), p = !pup && this.ground(...this.mouse), pc = p && plotAt(p.x, p.z), o = p && !pc && (s.fieldAt(toTile(p.x), toTile(p.z)) || s.buildingAt(toTile(p.x), toTile(p.z))); this.outline(o && o.type !== 'fa' ? o : null); $('c').style.cursor = pup || pc || (o && o.type !== 'fa') ? 'pointer' : ''; } else if (this.rig.mode !== 'szabad' && !this.sel) this.frameBox.visible = false;
    if (s.weather === 'jeg' && run && Math.random() < dt * 9) this.sound.play('jeg');
    if (s.weather === 'vihar' && run && Math.random() < dt * 0.22) { this.world.flash = 1; this.rig.shake = 0.6; this.sound.play('thunder'); }
    const u = this.post.u, m = this.rig.mode; u.uFocus.value = this.rig.focus; u.uAper.value += ((this.photo.on ? this.photo.aper : { szabad: 1.55, gep: 1.1, seta: 0.75, film: 1.5 }[m]) - u.uAper.value) * Math.min(1, dt * 3); u.uNight.value = this.world.night; u.uDusk.value = this.world.dusk || 0; u.uBars.value += ((m === 'film' || this.rig.event ? 1 : 0) - u.uBars.value) * Math.min(1, dt * 4); u.uFade.value = this.rig.fade || 0;
    this.fno = (this.fno || 0) + 1; if (this.fno % this.q.sh === 0 || this.fno < 4) this.r.shadowMap.needsUpdate = true;
    this.post.render(this.scene, this.cam);
    this.guide.tick(dt); this.ui.tick(dt); this.ui.marks((x, y, z) => this.project(x, y, z), dt); const near = s.machines.reduce((a, q) => q.state === 'all' ? a : Math.max(a, 1 / (1 + (Math.hypot(q.x - this.cam.position.x, q.z - this.cam.position.z, this.cam.position.y) / 6) ** 2)), 0); this.sound.update({ wind: this.world.cloudy, rain: this.world.rainAmt, engine: run ? near : 0, thresh: run && s.machines.some(q => q.type === 'kombajn' && q.work) ? near : 0, water: this.brook(dt), night: this.world.night, season: s.season, herd: s.buildings, close: clamp(1.3 - this.rig.goal.dist / 34, 0, 1) });
  }
  // a patak csobogása attól függ, milyen közel járunk a vízhez
  brook(dt) { if ((this.bt = (this.bt || 0) - dt) < 0) { this.bt = 0.4; const g = this.rig.goal, w = waterField(clamp(g.x, -HALF, HALF), clamp(g.z, -HALF, HALF)).w; this.bw = clamp(1 - w / 6, 0, 1) * clamp(1.2 - g.dist / 26, 0, 1) * (1 - U3.uSnow.value); } return this.bw; }
  project(x, y, z) { const v = (this.pv ||= new THREE.Vector3()).set(x, y, z).project(this.cam); return v.z > 1 || Math.abs(v.x) > 1.1 || Math.abs(v.y) > 1.1 ? null : [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; }
  adapt(t) {                               // a képernyőfrissítések valódi távolságát figyeli, így mások terhelését is érzi
    const d = this.raf ? t - this.raf : 0; this.raf = t; if (!this.auto || !this.playing || d <= 0 || d > 2000) return;
    // az utolsó másodperc középértéke számít: egy-egy megakadás nem rontja le a képet, a tartós lassúság viszont 1 mp alatt kiderül
    const L = this.rafs ||= []; L.push(d); let sum = 0; for (const x of L) sum += x; while (L.length > 5 && sum - L[0] > 1000) sum -= L.shift();
    if (sum < 900 || L.length < 5 || t < (this.calm || (this.calm = t + 1500))) return;
    const S = [...L].sort((x, y) => x - y), n = S.length, med = S[n >> 1], saver = med > 31 && med < 36 && S[Math.floor(n * 0.85)] - S[Math.floor(n * 0.15)] < 5;   // egyenletes 30 kép/mp: energiatakarékos mód, nem lassulás
    if (med > 22 && !saver && this.step < STEPS.length - 1) { this.step = Math.min(STEPS.length - 1, this.step + (med > 90 ? 3 : med > 45 ? 2 : 1)); this.opt.lepcso2 = this.step; store.set(OPT, this.opt); this.applyStep(); this.calm = t + 1000; L.length = 0; }
    else if (med < 18.5 && this.opt.lepcso2 !== this.step && t > this.calm + 20000) { this.opt.lepcso2 = this.step; store.set(OPT, this.opt); }
  }
}

const game = window.tanya = new Game(), boot = hot => game.init(hot && hot.sim ? hot : null).catch(e => { console.error(e); say($('ujjatek'), 'failed'); say(document.querySelector('#cimlap p'), 'needGl'); });
if (window.claude?.hot?.ready) window.claude.hot.ready(boot); else boot(window.claude?.hot?.data);
