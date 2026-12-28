import { Sim, STEP, P, FOES, GREEN, GEMS, HEATS, POWERS, METER, heatOf } from './sim.js';
import { buildSprites, mix, text, textW, burstShape, candyText, hue, GEM_COL, POWER } from './sprites.js';
import { buildHero, buildTrail } from './hero.js';
import { DEFAULT, TRAILS, clean, randomLook } from './looks.js';
import { MAPS, mapId } from './maps.js';
import { makeUI } from './ui.js';
import { net } from './net.js';
import { audio } from './audio.js';
import { World } from './world3d.js';

const $ = id => document.getElementById(id), qs = new URLSearchParams(location.search);
const showErr = m => { $('err').hidden = false; $('err').textContent = m; };
addEventListener('error', e => showErr('Something broke: ' + e.message));
addEventListener('unhandledrejection', e => showErr('Something broke: ' + (e.reason?.message || e.reason)));

const store = { get: (k, d) => { try { return JSON.parse(localStorage.getItem('jumpslash.' + k)) ?? d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem('jumpslash.' + k, JSON.stringify(v)); } catch {} } };
const fg = $('fg'), c = fg.getContext('2d');
let look = clean(store.get('look', null)), map = mapId(qs.get('map') || store.get('map', null));
const set = { music: .8, sfx: .8, swipe: 20, shake: 1, flash: true, vibrate: true, tips: true, shadows: true, ...store.get('set', {}) };
const S = buildHero(look, buildSprites()), world = new World($('bg'));
const touch = matchMedia('(pointer:coarse)').matches || qs.has('touch');

let W = 400, H = 210, scale = 3, portrait = false, BASE = 46;
let sim, state = 'title', best = store.get('best', { score: 0, dist: 0 }), newBest = false, seen = store.get('seen2', {});
let t = 0, acc = 0, freeze = 0, shake = 0, flash = 0, stateT = 0, camLift = 0, alpha = 0, deadT = 0, prevX = 0, prevY = 0, slow = 1;
let parts = [], pops = [], ghosts = [], scarf = [], petals = [], hint = null;

// ---------------------------------------------------------------- layout
function layout() {
  const dpr = devicePixelRatio || 1, vw = innerWidth, vh = innerHeight; portrait = vh > vw * 1.05;
  document.body.classList.toggle('portrait', portrait);
  scale = Math.max(1, Math.floor(portrait ? vw * dpr / 240 : vh * dpr / 200));
  W = Math.min(520, Math.ceil(vw * dpr / scale)); H = Math.min(640, Math.ceil(vh * dpr / scale));
  BASE = portrait ? Math.round(H * .36) : 66; // the wall below the path holds the score
  const cw = W * scale / dpr, ch = H * scale / dpr, st = $('stage').style;
  st.width = cw + 'px'; st.height = ch + 'px'; st.left = Math.round((vw - cw) / 2 * dpr) / dpr + 'px'; st.top = '0px';
  fg.width = W; fg.height = H; c.imageSmoothingEnabled = false; world.resize(W, H);
  const q = scale / dpr, k = W > 330 ? 7 : 5, ui = $('ui').style, top = { title: H * .15 + k * 5 + 24, pause: H * .4, over: H * .17 + 111 };
  for (const n in top) ui.setProperty('--' + n, Math.round(top[n] * q) + 'px');
  ui.setProperty('--u', Math.max(1, Math.round((vw > 1200 && vh > 800 ? 3 : 2) * dpr)) / dpr + 'px'); zoom();
}
// on the Design screen the running samurai is enlarged into the preview space
function zoom() {
  const st = $('stage'), v = document.querySelector('#ui .view'), see = document.querySelector('#ui .see');
  if (see) { const q = scale / (devicePixelRatio || 1); st.style.transform = `translateY(${Math.round(Math.min(0, see.getBoundingClientRect().bottom - (H - BASE + 14) * q))}px)`; return; } // keep the path above the map list
  if (!v) { st.style.transform = ''; return; }
  const r = v.getBoundingClientRect(), q = scale / (devicePixelRatio || 1), z = Math.max(1, Math.floor(r.height / (50 * q)));
  const x = W * (portrait ? .17 : .23) * q * z, y = (H - BASE - 17) * q * z;
  st.style.transform = `translate(${Math.round(r.left + r.width * .3 - x - st.offsetLeft)}px,${Math.round(r.top + r.height * .56 - y - st.offsetTop)}px) scale(${z})`;
}
addEventListener('resize', layout);

// ---------------------------------------------------------------- corner buttons
function icon(draw, n) { const k = document.createElement('canvas'); k.width = k.height = n; draw(k.getContext('2d'), n); return k; }
const glyph = (rects) => icon(x => { for (const [col, o] of [['#15101f', 1], ['#fff', 0]]) { x.fillStyle = col; for (const [a, b, w, h] of rects) x.fillRect(a - o, b - o, w + 2 * o, h + 2 * o); } }, 14);
const setTool = (id, r) => $(id).replaceChildren(glyph(r));
const SPK = [[2, 5, 2, 4], [4, 4, 1, 6], [5, 3, 1, 8], [6, 2, 1, 10]];
let muted = store.get('muted', false); audio.mute(muted); audio.volume(set);
const drawMute = () => setTool('tMute', muted ? [...SPK, [9, 5, 1, 1], [10, 6, 1, 1], [11, 7, 1, 1], [11, 5, 1, 1], [9, 7, 1, 1]] : [...SPK, [8, 5, 1, 4], [10, 3, 1, 8]]);
drawMute(); setTool('tPause', [[3, 2, 3, 10], [8, 2, 3, 10]]); setTool('tFull', [[2, 2, 4, 1], [2, 2, 1, 4], [8, 2, 4, 1], [11, 2, 1, 4], [2, 11, 4, 1], [2, 8, 1, 4], [8, 11, 4, 1], [11, 8, 1, 4]]);
const tool = (id, f) => { $(id).addEventListener('pointerdown', e => e.stopPropagation()); $(id).addEventListener('click', e => { f(); e.currentTarget.blur(); }); };
tool('tMute', () => setMuted(!muted));
function setMuted(m) { muted = m; store.set('muted', muted); audio.mute(muted); drawMute(); }
tool('tPause', () => pause(state === 'play'));
tool('tFull', async () => { try { if (document.fullscreenElement) await document.exitFullscreen(); else { await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); await screen.orientation?.lock?.('landscape'); } } catch { /* some browsers refuse; the game still works */ } });

// ---------------------------------------------------------------- input
const press = { jump: false, slash: false, dive: false }, taps = [], holds = { jump: new Set(), dive: new Set(), slash: new Set() };
function down(a, id) { press[a] = true; holds[a].add(id); }
function up(id) { for (const a in holds) holds[a].delete(id); }
// Gestures, anywhere on screen: flick up = jump, flick down = dive, tap = slash.
// A flick fires as soon as the finger has moved far enough, not when it lifts. The finger
// can turn round without lifting (up then down), and holding after a dive keeps rolling.
const fingers = new Map();
function finger(e) {
  const f = fingers.get(e.pointerId); if (!f) return;
  const x = e.clientX, y = e.clientY; f.trail.push({ x, y, t: 0 }); if (f.trail.length > 14) f.trail.shift();
  if (f.dir === 'jump') f.y = Math.min(f.y, y); else if (f.dir === 'dive') f.y = Math.max(f.y, y);
  const dy = y - f.y, dx = x - f.x, want = dy < 0 ? 'jump' : 'dive';
  if (Math.abs(dy) < set.swipe || want === f.dir || (!f.dir && Math.abs(dy) < Math.abs(dx) * .8)) return;
  f.dir = want; f.x = x; f.y = y; up(e.pointerId);
  if (want === 'jump') { press.jump = true; flick = .4; if (sim.p.power === 'wings') holds.jump.add(e.pointerId); } // with wings: hold to keep rising
   else { down('dive', e.pointerId); flick = 0; }
}
let flick = 0; // a flick is always a full-height jump
// decided on lift, so a slow swipe never slashes. Where the tap lands aims the cut: over his head, in front, or low.
function tapSlash(f) {
  if (f.dir) return; const r = $('stage').getBoundingClientRect(), x = (f.x - r.left) / r.width * W, y = (f.y - r.top) / r.height * H, feet = H - BASE;
  press.slash = y < feet - 46 ? 'up' : y > feet + 18 ? 'down' : 'front'; taps.push({ x, y, dir: press.slash, t: 0 });
}
document.addEventListener('pointerdown', e => {
  audio.start(); if (e.target.closest?.('#tools,#ui button,#ui .panel')) return; e.preventDefault();
  if (state !== 'play') { if (state === 'over') advance(); return; }
  if (e.pointerType === 'mouse' && e.button === 2) return down('dive', 'mouse');
  const f = { x: e.clientX, y: e.clientY, dir: '', trail: [] }; fingers.set(e.pointerId, f);
});
document.addEventListener('pointermove', e => { for (const q of e.getCoalescedEvents?.() || []) finger(q); finger(e); });
document.addEventListener('pointerup', e => { finger(e); const f = fingers.get(e.pointerId); if (f && state === 'play') tapSlash(f); });
for (const n of ['pointerup', 'pointercancel']) document.addEventListener(n, e => { fingers.delete(e.pointerId); up(e.pointerId); if (e.pointerType === 'mouse') up('mouse'); });
document.addEventListener('contextmenu', e => e.preventDefault());
const AIM = { KeyI: 'up', KeyE: 'up', KeyK: 'down', KeyZ: 'down', KeyQ: 'down' };
const KEYS = { Space: 'jump', ArrowUp: 'jump', KeyW: 'jump', KeyJ: 'slash', KeyX: 'slash', ArrowRight: 'slash', KeyD: 'slash', KeyK: 'slash', KeyI: 'slash', KeyE: 'slash', KeyQ: 'slash', KeyZ: 'slash', ArrowDown: 'dive', KeyS: 'dive', KeyC: 'dive', ShiftLeft: 'dive' };
addEventListener('keydown', e => {
  if (e.repeat) return; audio.start();
  if (ui.panel) { if (e.code === 'Escape') ui.close(); return; }
  if ((e.code === 'Enter' || e.code === 'Space') && document.activeElement?.closest?.('#ui')) return; // the focused button takes it
  if (e.code === 'KeyP' || e.code === 'Escape') return pause(state === 'play');
  if (e.code === 'KeyM') return $('tMute').click();
  const a = KEYS[e.code]; if (!a && e.code !== 'Enter') return; e.preventDefault();
  if (state !== 'play') advance(); else if (a) { down(a, e.code); if (AIM[e.code]) press.slash = AIM[e.code]; }
});
addEventListener('keyup', e => up(e.code));
function release() { for (const a in holds) { holds[a].clear(); press[a] = false; } fingers.clear(); flick = 0; }
document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(true); audio.suspend(); } });
addEventListener('blur', () => { release(); });

// ---------------------------------------------------------------- states
function go(s) { state = s; $('tPause').style.visibility = s === 'play' || s === 'pause' ? '' : 'hidden'; stateT = 0; release(); taps.length = 0; ui.show(s === 'play' ? null : s); if (s === 'title') window.checkUpdate?.(); }
window.gameBusy = () => state !== 'title' || !!ui.panel; // no updating in the middle of something
function begin(title) {
  const only = title ? 'flat' : qs.get('chunk') || undefined;
  sim = new Sim(+qs.get('seed') || (Math.random() * 1e9) | 0, { only, speed: title ? 120 : +qs.get('speed') || undefined, favor: MAPS[map].favor });
  if (!title && POWERS[qs.get('power')]) sim.givePower(qs.get('power')); // practice
  world.reset(); parts = []; pops = []; ghosts = []; scarf = []; hint = null; resetScore(); prevX = sim.p.x; prevY = 0; camLift = 0; slow = 1; deadT = 0; freeze = 0; acc = 0; newBest = false;
}
function advance() {
  if (state === 'pause') return pause(false);
  if (state === 'title' && !net.name) return ui.askName(advance); // players sign their scores
  if (state === 'title' || (state === 'over' && stateT > .5)) { begin(false); go('play'); audio.play(true); }
}
function toMenu() { if (state === 'pause') bank(); begin(true); go('title'); }
function wearMap(id) { map = id; store.set('map', id); world.setMap(id); audio.tune = MAPS[id].tune || {}; petals = []; }
const ui = makeUI($('ui'), {
  map: () => map, setMap: wearMap,
  look: () => look, set, net, touch, art, start: () => advance(), resume: () => pause(false), menu: toMenu,
  setLook(k, v) { wear({ ...look, [k]: v }, k); }, random() { wear(randomLook()); }, reset() { wear({ ...DEFAULT }); },
  setSet(k, v) { set[k] = v; store.set('set', set); if (k === 'music' || k === 'sfx') { audio.volume(set); if (v && muted) setMuted(false); if (k === 'sfx') audio.sfx('kill', 2); } if (k === 'shadows') world.sun.castShadow = v; if (k === 'vibrate') buzz(40); },
  resetTips() { seen = {}; store.set('seen2', seen); }, resetBest() { best = { score: 0, dist: 0 }; store.set('best', best); },
  panel(p) {
    $('tools').hidden = !!p; zoom(); if (state === 'play') return;
    if (p === 'settings') audio.resume(); audio.play(p === 'settings'); // so the music slider can be heard
    if (state === 'title' && sim) { sim.foes = []; practice = .5; }
  },
});
function wear(l, k) {
  const fx = k === 'hit' || k === 'slash' || k === 'slashC'; look = l; store.set('look', look);
  if (k === 'slash' || k === 'slashC') buildTrail(look, S); else if (k !== 'hit') { buildHero(look, S); tints.clear(); ghosts = []; scarf = []; }
  if (fx || !k) { practice = Math.min(practice, .1); }
}
// pictures for the How to Play pages
function art(kind, i = 0) {
  const im = S.gem[kind] || S.food[kind] || S.treat[kind] || S[kind][i], big = im.width > 30, k = document.createElement('canvas'), x = k.getContext('2d'), col = CUE[{ ninja: 'rush', ninjaLeap: 'leap', ninjaLow: 'low' }[kind]]?.[2];
  k.width = big ? 46 : im.width; k.height = big ? 44 : im.height; if (col) { x.fillStyle = col; x.fillRect(4, 41, 38, 3); } x.drawImage(im, big ? -5 : 0, big ? -10 : 0); return k;
}
let practice = 0; // seconds until the next training enemy walks into the Design preview
function train(dt) {
  if (ui.panel !== 'design') return; practice -= dt; const f = sim.foes.find(q => q.alive), p = sim.p;
  if (!f && practice <= 0) { sim.addFoe('ronin', p.x + 105, 0); practice = 1.5; }
  if (f && f.x - p.x < 40) press.slash = ['front', 'up', 'down'][f.id % 3]; sim.chain = 0; sim.meter = 0;
}
function pause(on) {
  if (on && state === 'play') { go('pause'); audio.play(false); } else if (!on && state === 'pause') { go('play'); audio.resume(); audio.play(true); }
}

// ---------------------------------------------------------------- effects
const rnd = (a, b) => a + Math.random() * (b - a);
function burst(x, y, n, cols, sp = 120, o = {}) { for (let i = 0; i < n; i++) { const a = rnd(0, 6.28), v = rnd(.2, 1) * sp; parts.push({ x, y, vx: Math.cos(a) * v + (o.vx || 0), vy: Math.sin(a) * v + (o.vy || 0), g: o.g ?? 260, life: rnd(.25, .6) * (o.life || 1), t: 0, col: cols[i % cols.length], s: rnd(1, o.s || 3) }); } }
const dust = (x, y, n, vx = -30) => burst(x, y + 1, n, ['#e8dcc8', '#c8b8b0', '#a898a0'], 40, { g: -20, vx, vy: 18, life: .8 });
const pop = (x, y, s, col = '#fff') => pops.push({ x, y, s, col, t: 0 });
const buzz = ms => { if (touch) try { if (set.vibrate && state !== 'title') navigator.vibrate?.(ms); } catch {} };
const trailCols = () => TRAILS[look.slashC] || [0, 60, 130, 210, 280].map(h => hue(h, 100, 66));
function hitBurst(e) {
  const b = (n, cols, sp, o) => burst(e.x, e.y, n, cols, sp, o), BLOSSOM = ['#ffc2d4', '#ff8ab0', '#fff0f4', '#f06a98'];
  switch (look.hit) {
    case 'petals': b(46, BLOSSOM, 120, { g: 50, vx: 90, vy: 45, life: 2, s: 4 }); break;
    case 'ink': b(26, ['#15101f', '#2b2038', '#15101f', '#4a3a78'], 190, { vx: 90, s: 5, life: 1.2 }); break;
    case 'smoke': b(8, ['#fff', '#c8bcd8'], 90, { g: -30, vx: 60 }); break;
    case 'comic': b(16, ['#ffd21f', '#ff7a1a', '#fff', '#4fd0ff'], 210, { vx: 70 }); break;
    case 'shatter': b(16, ['#fff', '#c9f4ff', '#8ad0ff'], 200, { vx: 80, life: 1.2 }); break;
    default: b(20, ['#15101f', '#2b2038', '#d8374a', '#ffe8d0'], 170, { vx: 70 });
  }
}
const HOW = { slash: '', wave: 'BLADE WAVE', ambush: 'AMBUSH!', dive: 'DIVE KILL', slam: 'SLAM', deflect: 'RETURNED', boom: 'OWN GOAL', counter: 'COUNTER!' };
// what a ninja is about to do: [name, gesture, bubble colour, rim colour, key]
const CUE = { rush: ['RUSH!', 'TAP', '#ffd21f', '#ff7a1a'], leap: ['LEAP!', 'DOWN', '#59e87a', '#0f9a6a'], low: ['LOW DIVE!', 'UP', '#4fd0ff', '#2a6af0'] };
function onEvent(e) {
  const p = sim.p; if (state === 'play') audio.sfx(e.type === 'stick' || e.type === 'respawn' ? '' : e.type, e.type === 'kill' ? sim.chain - 1 : e.type === 'multUp' ? e.mult : e.dir || e.foe?.move);
  switch (e.type) {
    case 'jump': dust(e.x, e.y, 7); break;
    case 'jump2': burst(e.x, e.y, 9, ['#c9f4ff', '#fff'], 60, { g: 0, vy: -30, life: .6 }); break;
    case 'land': dust(e.x, e.y, 5); break;
    case 'roll': dust(e.x, e.y, 6); break;
    case 'slam': dust(e.x, e.y, 18, 0); shake = Math.max(shake, 3); buzz(12); break;
    case 'bounce': burst(e.x, e.y - 2, 14, ['#ffe08a', '#fff', '#ff9a5a'], 110, { vy: -40 }); shake = Math.max(shake, 2); pop(e.x, e.y - 30, 'ROOF KICK', '#ffe08a'); buzz(10); break;
    case 'pogo': burst(e.x, e.y, 8, ['#fff', '#ffe08a'], 90); break;
    case 'power': { const q = POWER[e.kind]; freeze = .08; glow = 1; board.mult = 1; board.power = 1; word = { s: q.word, sub: !touch && q.key || q.tip, t: 0, long: .9 }; burst(e.x, e.y, 40, [q.col, q.col2, '#fff'], 240, { g: 20, life: 1.5, s: 4 }); rays.push({ x: e.x, y: e.y, t: 0, col: q.col }); confetti(W / 2, boardY(), 30, 240); buzz(40); break; }
    case 'powerEnd': pop(e.x + 10, e.y + 26, POWER[e.kind].word.replace('!', '') + ' GONE', POWER[e.kind].col); burst(e.x, e.y, 14, [POWER[e.kind].col, '#fff'], 100, { g: 0 }); break;
    case 'powerReady': board.power = 1; break;
    case 'powerMissed': pop(p.x + 40, p.y + 50, 'POWER FOOD MISSED', '#b8a8d0'); break;
    case 'flap': burst(e.x - 8, e.y + 16, 8, ['#ffe08a', '#ff8ac8', '#fff'], 60, { g: 60, vx: -40, life: 1.2, s: 2 }); break;
    case 'cut': burst(e.x, e.y, 16, ['#fff', '#ffd24a', '#ff8a2a'], 150, { g: 60 }); if (e.shot === 'rocket') shake = Math.max(shake, 3); break;
    case 'slash': { if (p.power === 'waves') audio.sfx('wave'); const n = { flame: 9, lightning: 6, petals: 8 }[look.slash]; if (n) burst(e.x + (e.dir === 'up' ? 8 : 26), e.y + (e.dir === 'up' ? 40 : e.dir === 'down' ? 4 : 15), n, trailCols(), 90, look.slash === 'petals' ? { g: 60, vx: 60, life: 1.3, s: 2 } : { g: -60, vx: 90, life: .7 }); break; }
    case 'kill': freeze = .055; shake = Math.max(shake, state === 'play' ? 3 : 1); hitBurst(e); if (HOW[e.how]) pop(e.x, e.y + 20, HOW[e.how], '#ffe08a'); fly(e.x, e.y + 8, e.pts); if (e.foe.type === 'ninja') { burst(e.x, e.y, 18, ['#ff3d8b', '#59f0ff', '#ffe08a', '#fff'], 210); rays.push({ x: e.x, y: e.y, t: 0 }); } buzz(15); break;
    case 'cue': shake = Math.max(shake, 1.5); buzz(8); break;
    case 'strike': dust(e.x, e.y, 9, 30); burst(e.x, e.y + 38, 12, [CUE[e.foe.move][2], '#fff', CUE[e.foe.move][3]], 130, { g: 0, life: .6 }); break;
    case 'multUp': celebrate(e.mult); buzz(30); break;
    case 'streakLost': lost(e); break;
    case 'deflect': freeze = .03; burst(e.x, e.y, 10, ['#fff', '#ffe08a', '#c9f4ff'], 150, { g: 0, life: .5 }); pop(e.x, e.y + 12, 'DEFLECT', '#c9f4ff'); fly(e.x, e.y, e.pts); buzz(10); break;
    case 'clang': burst(e.x, e.y, 9, ['#ffe08a', '#fff'], 130); pop(e.x, e.y + 14, 'BLOCKED', '#ff9a8a'); break;
    case 'fire': burst(e.x, e.y, 9, ['#fff0b0', '#ffb040', '#b8a8a8'], 70, { g: -20, vx: -40 }); break;
    case 'boom': burst(e.x, e.y, 34, ['#fff0b0', '#ff9a3a', '#e0452a', '#4a3a48'], 170, { g: 120, vy: 50, s: 5 }); shake = Math.max(shake, 5); break;
    case 'coin': board.bump = Math.max(board.bump, .35); burst(e.x, e.y, 5, ['#ffe08a', '#fff'], 50, { g: 0, life: .5 }); break;
    case 'heart': if (e.pts) fly(e.x, e.y, e.pts); burst(e.x, e.y, 12, ['#ff6a7a', '#fff'], 80, { g: 0 }); break;
    case 'checkpoint': board.gem = 1; if (!word) pop(e.x + 40, e.y + 56, e.kind + ' AHEAD!', GEM_COL[e.kind]); break;
    case 'gem': freeze = .06; board.gem = 1; board.mult = 1; glow = 1; word = { s: e.kind.toUpperCase() + '!', sub: '+' + e.pts, t: 0 }; fly(e.x, e.y, e.pts); burst(e.x, e.y, 34, [GEM_COL[e.kind], '#fff', GEM_COL[e.kind]], 230, { g: 40, life: 1.4 }); rays.push({ x: e.x, y: e.y, t: 0 }); confetti(W / 2, boardY() + 10, 40, 260); buzz(35); break;
    case 'gemMissed': pop(sim.p.x + 40, sim.p.y + 50, 'GEM MISSED', '#b8a8d0'); break;
    case 'eat': burst(e.x, e.y, 18, ['#59e87a', '#fff', '#b8ffc8'], 110, { g: 0 }); pop(e.x, e.y + 22, '+1 GREEN HEART', '#8dffa0'); gained = 1; buzz(12); break;
    case 'fade': pop(e.x, e.y + 8, 'GREEN HEART FADED', '#9ac8a4'); break;
    case 'hurt': freeze = .09; shake = 6; flash = .28; burst(e.x, e.y, 16, e.green ? ['#59e87a', '#fff', '#1f8a4a'] : ['#d8374a', '#fff', '#8c2630'], 140); if (e.cost) fly(e.x, Math.max(e.y, 24), -e.cost); buzz(45); break;
    case 'respawn': burst(e.x, e.y + 12, 20, ['#c9f4ff', '#fff'], 90, { g: 0 }); break;
    case 'dead': slow = .45; audio.play(false); buzz(120); break;
  }
}

// Short hints the first two times each danger turns up.
const HINTS = [
  ['powers', 'EAT THE POWER FOOD!'], ['gems', 'CATCH THE GEM FOR BIG POINTS'], ['foods', 'EAT FOOD FOR A GREEN HEART'],   ['ninja', 'NINJA! DO WHAT THE BUBBLE SAYS'], ['spikes', touch ? 'SWIPE UP TO JUMP SPIKES' : 'JUMP THE SPIKES'], ['ronin', touch ? 'TAP TO SLASH' : 'SLASH THE RONIN'], ['gunner', 'JUMP THE BULLET - OR SLASH IT BACK'], ['shield', touch ? 'SWIPE UP THEN DOWN TO CRUSH SHIELDS' : 'DIVE ON SHIELDS FROM ABOVE'], ['kite', touch ? 'TAP HIGH TO CUT THE KITE' : 'CUT THE KITE: CLICK HIGH OR PRESS I'],
  ['cannon', 'JUMP CANNONBALLS'], ['beams', touch ? 'SWIPE DOWN TO ROLL UNDER' : 'DIVE TO ROLL UNDER'], ['ceils', touch ? 'SWIPE UP TWICE - KICK OFF THE ROOF' : 'DOUBLE JUMP - KICK OFF THE ROOF'], ['pit', touch ? 'SWIPE UP AGAIN IN THE AIR' : 'JUMP AGAIN IN THE AIR'], ['rocket', 'ROCKETS CANNOT BE SLASHED'], ['shell', 'DO NOT STAND IN THE RED RING'],
];
function findHint() {
  if (!set.tips) return;
  const x = sim.p.x, a = x + 90, b = x + sim.speed * 1.7, near = v => v > a && v < b;
  for (const [k, s] of HINTS) {
    if ((seen[k] || 0) >= 2) continue;
    const hit = k === 'pit' ? sim.solids.some(q => q.kind === 'ground' && near(q.x1) && q.x1 < sim.genX - 1) : k === 'rocket' || k === 'shell' ? sim.shots.some(q => q.type === k) : sim[k] ? sim[k].some(q => near(q.x0 ?? q.x)) : sim.foes.some(f => f.alive && f.type === k && near(f.x));
    if (hit) { seen[k] = (seen[k] || 0) + 1; store.set('seen2', seen); hint = { s, t: 0 }; return; }
  }
}

// ---------------------------------------------------------------- score show
// Points fly from the kill into the counter, which only counts them once they land.
const board = { shown: 0, bump: 0, hue: 0, mult: 0, lost: 0, minus: 0, gem: 0, power: 0, fill: 0 };
let flyers = [], conf = [], rays = [], word = null, glow = 0, gained = 0;
const WORDS = ['', '', 'NICE!', 'GREAT!', 'AWESOME!', 'FANTASTIC!', 'UNREAL!', 'LEGENDARY!', 'GODLIKE!', 'IMMORTAL!', 'SUPREME!'];
const boardY = () => Math.round(H - BASE + (portrait ? BASE * .3 : 21));
function resetScore() { Object.assign(board, { shown: 0, bump: 0, mult: 0, lost: 0, minus: 0, gem: 0, power: 0, fill: 0 }); gained = 0; flyers = []; conf = []; rays = []; word = null; glow = 0; }
function fly(x, y, pts) { if (state === 'play') flyers.push({ x: x - camX, y: H - (y - camY), pts, t: 0, a: rnd(-40, 40) }); }
function confetti(x, y, n, sp) { for (let i = 0; i < n; i++) { const a = rnd(-3.14, 0), v = rnd(.3, 1) * sp; conf.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, life: rnd(.5, 1.1), h: rnd(0, 360), s: rnd(2, 4) | 0 }); } }
function celebrate(m) { const h = heatOf(m); word = { s: WORDS[m] || 'WOW!', sub: 'SCORE X' + m + (h > heatOf(m - 1) ? ' - ' + HEATS[h] : ''), t: 0 }; glow = 1; board.mult = 1; board.bump = 1; shake = Math.max(shake, 4); confetti(W / 2, boardY() + 10, 46, 260); confetti(0, H * .5, 16, 200); confetti(W, H * .5, 16, 200); }
function lost(e) { board.lost = 1; if (e.mult > 1 || e.chain > 1) pop(sim.p.x + 50, sim.p.y + 52, e.why === 'missed' ? 'MISSED ONE - BACK TO CALM' : 'STREAK LOST - BACK TO CALM', '#ff8a9a'); }
function updateScore(dt) {
  for (const q of flyers) { q.t += dt; if (q.t > .55 && !q.done) { q.done = true; if (q.pts < 0) { board.minus = 1; shake = Math.max(shake, 3); audio.sfx('penalty'); continue; } board.bump = 1; board.mult = Math.max(board.mult, .5); confetti(W / 2, boardY() + 8, q.pts >= 300 ? 16 : 7, 130); audio.sfx('coin'); } } flyers = flyers.filter(q => !q.done);
  for (const q of conf) { q.t += dt; q.vy += 420 * dt; q.x += q.vx * dt; q.y += q.vy * dt; } conf = conf.filter(q => q.t < q.life);
  for (const q of rays) q.t += dt; rays = rays.filter(q => q.t < .35);
  for (const f of fingers.values()) { for (const q of f.trail) q.t += dt; }
  if (word && (word.t += word.long && word.t > .7 && word.long > 0 ? (word.long -= dt, 0) : dt) > 1.15) word = null;
  for (const q of taps) q.t += dt; while (taps[0]?.t > .22) taps.shift(); board.power = Math.max(0, board.power - dt * .7); board.fill += (sim.meter / METER - board.fill) * Math.min(1, dt * 6);
  board.hue += dt * (50 + sim.mult * 45); board.bump = Math.max(0, board.bump - dt * 3.2); board.mult = Math.max(0, board.mult - dt * 2); board.lost = Math.max(0, board.lost - dt * 1.4); board.minus = Math.max(0, board.minus - dt * 1.3); board.gem = Math.max(0, board.gem - dt * .8); audio.heat = state === 'play' ? sim.heat : 0; gained = Math.max(0, gained - dt * 2); glow = Math.max(0, glow - dt * 1.1);
  const goal = sim.score - flyers.reduce((a, q) => a + q.pts, 0), gap = goal - board.shown; board.shown += Math.abs(gap) < 2 ? gap : gap * Math.min(1, dt * 11);
}
function drawBoard() {
  const s = String(Math.floor(board.shown + .01)), red = board.minus > 0 || board.shown < 0, cx = Math.round(W / 2 + Math.sin(board.minus * 40) * board.minus * 5), y = boardY(), m = sim.mult;
  let k = portrait ? 8 : 5; while (k > 3 && (s.length * 4 - 1) * k > W * (portrait ? .82 : .4)) k--;
  const w = (s.length * 4 - 1) * k, bw = Math.max(w + 22, portrait ? 130 : 110), bh = 5 * k + 21, x0 = cx - (bw >> 1), y0 = y - 7, B = board.bump;
  if (board.mult > 0) { c.globalAlpha = board.mult * .8; const r = bw * (.62 + (1 - board.mult) * .25); c.drawImage(burstShape(r, 18, board.hue * .004, hue(board.hue + 180, 95, 58), '#fff', bh * .95), cx - Math.round(r) - 2, y0 + (bh >> 1) - Math.round(bh * .95) - 2); c.globalAlpha = 1; }
  c.fillStyle = 'rgba(18,10,34,.82)'; c.fillRect(x0 + 2, y0, bw - 4, bh); c.fillRect(x0, y0 + 2, bw, bh - 4);
  // marching rainbow frame
  const L = 2 * (bw + bh); for (let i = 0; i < L; i += 4) { let x, yy; if (i < bw) { x = x0 + i; yy = y0 - 1; } else if (i < bw + bh) { x = x0 + bw - 1; yy = y0 + i - bw; } else if (i < 2 * bw + bh) { x = x0 + bw - (i - bw - bh) - 4; yy = y0 + bh - 1; } else { x = x0 - 1; yy = y0 + bh - (i - 2 * bw - bh) - 4; } c.fillStyle = B > .7 ? '#fff' : board.minus > 0 ? (i % 8 ? '#ff2a3a' : '#7a1020') : board.lost > 0 ? '#6a5a78' : hue(i / L * 720 - board.hue * 2.5, 95, 62); c.fillRect(Math.round(x), Math.round(yy), 4, i < bw || (i >= bw + bh && i < 2 * bw + bh) ? 2 : 4); }
  candyText(c, s, cx, y - 2 - B * 4, k, red ? 324 : board.hue, { step: red ? 1 : 24, white: B > .82 || board.minus > .9, wave: i => Math.sin(t * 5 + i * .8) * (.6 + m * .18) - B * 3 * Math.abs(Math.sin(i * 2 + t * 22)) });
  // three lamps fill towards the next multiplier
  const yb = y + 5 * k + 5, n = sim.chain % 3, st = sim.chain ? 'STREAK ' + sim.chain : 'NO MISSES = BONUS', full = m >= 10, tw = textW(st), sx = Math.round(cx - (tw + 28) / 2);
  text(c, st, sx, yb, board.lost > 0 ? '#ff8a9a' : sim.chain ? '#fff' : '#b8a8d0', 1, 0, null);
  for (let i = 0; i < 3; i++) { c.fillStyle = full || i < n ? hue(board.hue + i * 40, 100, 65) : '#4a3c60'; c.fillRect(sx + tw + 6 + i * 8, yb, 6, 5); }
  if (m > 1) { const r = 17 + Math.round(board.mult * 7 + Math.sin(t * 8)), bx = Math.min(W - r - 3, x0 + bw + 10), by = y0 + 4; c.drawImage(burstShape(r, 12, t * .8 % 6.28, hue(board.hue + 150, 95, 52), '#fff'), bx - r - 2, by - r - 2); candyText(c, 'X' + m, bx, by - 7, 3, 48, { step: 0, white: board.mult > .7 }); }
  powerBar(cx, y0 - (portrait ? 17 : 11), Math.max(bw, 118));
  if (portrait) { heatMeter(cx, y0 + bh + 12, .5); gemChip(cx, y0 + bh + 34, .5); }
  else { heatMeter(Math.max(8, Math.min(x0 - 78, W * .06)), y0 + 12, 0); gemChip(Math.min(W - 8, x0 + bw + 40 + 100), y0 + 6, 1); }
}
// how hard it is right now: a name and five flames
const HEAT_COL = ['#9ac8d8', '#ffe08a', '#ffb030', '#ff7a2a', '#ff3a3a', '#d84aff'];
function flame(x, y, col, i) { const f = Math.floor(t * 9 + i) % 2; for (const [o, k] of [[1, '#15101f'], [0, col]]) { c.fillStyle = k; c.fillRect(x + 1 - o, y + 4 - o, 5 + o * 2, 4 + o * 2); c.fillRect(x + 2 - o, y + 2 - o, 3 + o * 2, 3 + o); c.fillRect(x + 2 + f - o, y - o, 1 + o * 2, 3 + o); } if (col[1] !== '4') { c.fillStyle = '#fff6c0'; c.fillRect(x + 3, y + 5, 1, 3); } }
function heatMeter(x, y, align) {
  const h = sim.heat, s = HEATS[h], w = textW(s, 2) + 6 + 40; x = Math.round(x - w * align); y = Math.round(y);
  text(c, s, x, y, HEAT_COL[h], 2); const fx = x + textW(s, 2) + 6; for (let i = 0; i < 5; i++) flame(fx + i * 8, y + 1, i < h ? HEAT_COL[i + 1] : '#4a3c60', i);
}
// fills as enemies fall; a full bar puts a power food on the track, then it shows the time left
function powerBar(cx, y, w) {
  const k = sim.p.power, out = sim.powers.find(q => !q.got && !q.passed)?.kind, full = out || sim.meter >= METER, x = Math.round(cx - w / 2), blink = Math.floor(t * 8) % 2;
  const left = k ? Math.max(0, sim.p.powerT) : 0, u = k ? left / POWERS[k].secs : full ? 1 : board.fill, col = k ? POWER[k].col : full ? hue(t * 260, 100, 62) : '#a878ff';
  c.fillStyle = (k && left < 2 || full || board.power > .6) && blink ? '#fff' : col; c.fillRect(x - 1, y - 1, w + 2, 11); c.fillStyle = '#1c1430'; c.fillRect(x, y, w, 9);
  c.fillStyle = col; c.globalAlpha = .75; c.fillRect(x, y, Math.round(w * Math.min(1, u)), 9); c.globalAlpha = 1; c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(x, y, Math.round(w * Math.min(1, u)), 1);
  text(c, k ? POWER[k].word.replace('!', '') + ' ' + Math.ceil(left) : out ? POWER[out].name + ' AHEAD' : full ? 'POWER FOOD COMING' : 'POWER', cx, y + 2, '#fff', 1, .5);
  if (portrait && (k || out)) c.drawImage(S.treat[k || out], x - 14, y - 8 + Math.round(Math.sin(t * 6)));
}
// the coloured gem to aim for and what it pays right now, or how far off the next one is
function gemChip(x, y, align) {
  const k = sim.target, B = board.gem;
  if (!k) { const s = 'NEXT GEM IN ' + sim.toGem + (sim.toGem > 1 ? ' HITS' : ' HIT'); text(c, s, x, y + 8, '#b8a8d0', 1, align); return; }
  const a = 'CATCH THE ' + k, b = '+' + GEMS[k].pts * sim.mult, w = Math.max(textW(a), textW(b, 2)) + 30, on = sim.gems.some(g => g.kind === k && !g.got && !g.passed); x = Math.round(x - w * align); y = Math.round(y);
  c.fillStyle = on || B > 0 ? (Math.floor(t * 8) % 2 ? '#fff' : GEM_COL[k]) : GEM_COL[k]; c.fillRect(x - 1, y - 1, w + 2, 26); c.fillStyle = '#1c1430'; c.fillRect(x, y, w, 24);
  c.drawImage(S.gem[k], x + 2, y + 2 + Math.round(Math.sin(t * 6))); text(c, a, x + 25, y + 3, '#fff', 1, 0, null); text(c, b, x + 25, y + 11, GEM_COL[k], 2, 0, null);
}
function drawGems() {
  for (const q of sim.gems) if (!q.got) {
    const x = X(q.x), bob = Math.round(Math.sin(t * 5) * 2), y = Y(q.y) + bob, col = GEM_COL[q.kind]; if (x < -40 || x > W + 40) continue;
    c.globalAlpha = q.passed ? .1 : .16 + Math.sin(t * 8) * .05; c.fillStyle = col; const g = Y(0); c.fillRect(x - 6, 0, 12, g); c.fillRect(x - 3, 0, 6, g); c.globalAlpha = q.passed ? .4 : 1;
    if (!q.passed) { const r = 17 + Math.round(Math.sin(t * 7) * 2); c.globalAlpha = .6; c.drawImage(burstShape(r, 9, t * 1.2 % 6.28, col, '#fff'), x - r - 2, y - r - 2); c.globalAlpha = 1; }
    c.drawImage(S.gem[q.kind], x - 10, y - 10); if (!q.passed) text(c, '+' + GEMS[q.kind].pts * sim.mult, x, y - 27, '#fff', 1, .5); c.globalAlpha = 1;
  }
}
function drawParty() {
  for (const q of rays) { const r = 14 + q.t * 130; c.globalAlpha = 1 - q.t / .35; c.drawImage(burstShape(r, 14, q.t * 3, q.col || hue(board.hue + 90, 100, 70), '#fff'), X(q.x) - Math.round(r) - 2, Y(q.y) - Math.round(r) - 2); c.globalAlpha = 1; }
}
function drawFlyers() {
  for (const q of flyers) { const e = Math.min(1, q.t / .55), u = e * e * (3 - 2 * e), tx = W / 2, ty = boardY() + 8, x = q.x + (tx - q.x) * u + Math.sin(u * 3.14) * q.a, y = q.y + (ty - q.y) * u - Math.sin(u * 3.14) * 46, k = q.pts >= 300 ? 3 : 2; if (state === 'play') conf.push({ x, y, vx: rnd(-20, 20), vy: rnd(-20, 20), t: 0, life: .35, h: q.pts < 0 ? 0 : board.hue + q.pts, s: 2 }); candyText(c, q.pts < 0 ? q.pts : '+' + q.pts, x, y - 8, q.pts < 0 ? 4 : k, q.pts < 0 ? 324 : board.hue + q.pts, { step: q.pts < 0 ? 1 : 14, white: q.t < .06 }); }
  for (const q of conf) { c.fillStyle = hue(q.h, 100, 64); const s = q.t > q.life * .6 ? Math.max(1, q.s - 1) : q.s; c.fillRect(Math.round(q.x), Math.round(q.y), s, Math.floor(q.t * 14 + q.h) % 2 ? s : Math.max(1, s - 2)); }
  if (glow > 0) for (let i = 0; i < 5; i++) { c.globalAlpha = glow * (.6 - i * .11); c.fillStyle = hue(board.hue * 2 + i * 40, 100, 62); const d = i * 3; c.fillRect(d, d, W - d * 2, 3); c.fillRect(d, H - d - 3, W - d * 2, 3); c.fillRect(d, d, 3, H - d * 2); c.fillRect(W - d - 3, d, 3, H - d * 2); } c.globalAlpha = 1;
  if (word) { const z = word.t, big = z < .08 ? 2 : z < .16 ? 6 : 5, fit = Math.min(big, Math.floor(W * .92 / (word.s.length * 4))), y = Math.round(H * (portrait ? .2 : .17)) - Math.max(0, z - .8) * 60; c.globalAlpha = z > .9 ? Math.max(0, 1 - (z - .9) / .25) : 1; candyText(c, word.s, W / 2, y, fit, board.hue * 1.5, { step: 30, white: z < .1, wave: i => Math.sin(z * 16 + i) * 2 }); candyText(c, word.sub, W / 2, y + fit * 5 + 6, Math.min(2, Math.floor(W * .94 / (word.sub.length * 4))) || 1, 48, { step: 0 }); c.globalAlpha = 1; }
}
// a crescent cut, the picture for TAP
function slashMark(x, y, col) { c.fillStyle = col; for (let i = 0; i <= 18; i++) { const u = i / 18, w = Math.max(1, Math.round(Math.sin(u * 3.14) * 5)); c.fillRect(Math.round(x - 10 + i + 0), Math.round(y + 7 - Math.sin(u * 1.75) * 14), 2, w); } }
// Comic bubble over a ninja: what he is about to do, and the gesture that beats him.
function cueBubble(f) {
  if (!f.alive || f.passed || (f.mode !== 'wind' && !(f.mode === 'act' && f.at < .45))) return;
  const [name, g, col, rim] = CUE[f.move], age = f.mode === 'wind' ? .5 - f.wind : .5 + f.at, z = age < .06 ? .55 : age < .13 ? 1.2 : 1, r = Math.round(29 * z), ry = Math.round(25 * z);
  const wob = Math.round(Math.sin(t * 26)), x = Math.max(r + 4, Math.min(W - r - 5, X(f.x))) + (f.mode === 'act' ? wob : 0), y = Math.max(ry + 30, Y(portrait ? 74 : 66)) + wob;
  c.drawImage(burstShape(r, 13, Math.floor(t * 8) % 2 * .25, col, '#fff', ry), x - r - 2, y - ry - 2);
  if (X(f.x) < W - 6) for (let i = 0; i < 6; i++) { c.fillStyle = i ? col : '#15101f'; c.fillRect(x - 3 + (i >> 1), y + ry - 5 + i, 6 - i, 1); }
  if (z !== .55) {
    const D = (a, b, w, h) => { c.fillStyle = '#15101f'; c.fillRect(x + a, y + b, w, h); }, o = Math.floor(t * 9) % 3 - 1;
    if (g === 'UP') { for (let i = 0; i < 8; i++) D(-i - 1, -16 + i + o, 2 + i * 2, 1); D(-3, -8 + o, 6, 7); }
    if (g === 'DOWN') { for (let i = 0; i < 8; i++) D(-i - 1, 0 - i + o, 2 + i * 2, 1); D(-3, -14 + o, 6, 7); }
    if (g === 'TAP') slashMark(x, y - 7 + o, '#15101f');
    text(c, touch ? { UP: 'SWIPE', DOWN: 'SWIPE', TAP: 'TAP' }[g] : { UP: 'JUMP', DOWN: 'DIVE', TAP: 'SLASH' }[g], x + 1, y + 5, '#15101f', 1, .5, null);
  }
  text(c, name, x, y - ry - 9, rim === '#0f9a6a' ? '#b8ffc8' : col, 1, .5);
}

// ---------------------------------------------------------------- update
function step() {
  if (state === 'title') train(STEP);
  const p = sim.p; prevX = p.x; prevY = p.y;
  sim.step(STEP, { ...press, jumpHeld: holds.jump.size > 0 || flick > 0, diveHeld: holds.dive.size > 0 });
  press.jump = press.slash = press.dive = false; flick = Math.max(0, flick - STEP);
  if (Math.abs(p.x - prevX) > 40) prevX = p.x; if (Math.abs(p.y - prevY) > 60) prevY = p.y;
  for (const e of sim.events) onEvent(e); sim.events.length = 0;
}
function update(dt) {
  t += dt; stateT += dt;
  if (state === 'pause') return;
  if (freeze > 0) freeze -= dt;
  else { acc += Math.min(dt, .05) * slow; while (acc >= STEP) { acc -= STEP; step(); if (freeze > 0) { acc = 0; break; } } }
  alpha = freeze > 0 ? 1 : acc / STEP;
  shake = Math.max(0, shake - dt * 16); flash = Math.max(0, flash - dt * 1.6);
  const p = sim.p; updateScore(dt);
  for (const q of parts) { q.t += dt; q.vy -= q.g * dt; q.x += q.vx * dt; q.y += q.vy * dt; } parts = parts.filter(q => q.t < q.life);
  for (const q of pops) { q.t += dt; q.y += 26 * dt; } pops = pops.filter(q => q.t < .8);
  for (const q of ghosts) q.t += dt; ghosts = ghosts.filter(q => q.t < .16);
  if (petals.length < 26) petals.push({ x: rnd(0, W + 120), y: rnd(0, H), v: rnd(14, 34), d: rnd(.7, 1.5), o: rnd(0, 9) });
  if (petals.length < 60 && MAPS[map].fall.kind !== 'petal' && MAPS[map].fall.kind !== 'leaf') petals.push({ x: rnd(0, W + 120), y: rnd(0, H), v: rnd(14, 34), d: rnd(.7, 1.5), o: rnd(0, 9) });
  if (state === 'play') {
    if (hint && (hint.t += dt) > 2.2) hint = null; if (!hint) findHint();
    if (p.dead && (deadT += dt) > 1.1) finish();
  }
  const lift = Math.max(0, Math.min(12, (p.y - 40) * .16)); camLift += ((p.dead ? 0 : lift) - camLift) * Math.min(1, dt * 7);
}
function finish() { bank(); go('over'); }
function bank() { // keep the score if it is a record, and send it to the shared table
  const s = Math.floor(sim.score);
  if (s > 0 && !['chunk', 'speed', 'debug', 'power'].some(q => qs.has(q))) net.submit({ score: s, dist: sim.dist, kills: sim.kills, streak: sim.bestChain, secs: Math.ceil(sim.t) }); newBest = s > best.score && !qs.has('chunk');
  if (newBest) { best = { score: s, dist: sim.dist }; store.set('best', best); }
}

// ---------------------------------------------------------------- draw
let camX = 0, camY = 0;
const X = x => Math.round(x - camX), Y = y => Math.round(H - (y - camY));
const spr = (im, x, y) => c.drawImage(im, X(x) - 28, Y(y) - 51);
const tints = new Map();
function tint(im, col) { const k = im; let m = tints.get(k); if (!m) tints.set(k, m = {}); if (!m[col]) { const n = m[col] = document.createElement('canvas'); n.width = im.width; n.height = im.height; const x = n.getContext('2d'); x.drawImage(im, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = col; x.fillRect(0, 0, n.width, n.height); } return m[col]; }
function shadow(x, y, w) { c.fillStyle = 'rgba(20,10,30,.42)'; c.fillRect(X(x) - w, Y(y), w * 2, 2); c.fillRect(X(x) - w + 2, Y(y) - 1, w * 2 - 4, 4); }
function floorAt(x, y) { let f = null; for (const s of sim.solids) if (x > s.x0 && x < s.x1 && s.y <= y + 3 && (f === null || s.y > f)) f = s.y; return f; }

function pose(p) {
  if (p.dead) return ['hurt', 0]; if (p.inv > 1.15 && p.inv < 1.41) return ['hurt', 0];
  if (p.slash > 0) {
    const i = Math.min(3, Math.floor((1 - p.slash / P.SLASH) * 4)), n = p.dir === 'up' ? 'cutUp' : p.dir === 'down' ? 'cutDown' : p.swing ? 'slashA' : 'slashB';
    return [n + (p.roll > 0 ? 'Low' : p.ground ? '' : 'Air'), p.dir !== 'front' && !p.swing ? 3 - i : i];
  }
  if (p.power === 'wings') return ['glide', Math.floor(t * 6) % 2];
  if (p.dive) return ['dive', Math.floor(t * 20) % 2]; if (p.roll > 0) return ['roll', Math.floor(t * 18) % 3];
  if (p.spin > 0) return ['spin', Math.floor((1 - p.spin / .4) * 8) & 7];
  if (!p.ground) return [p.vy > 0 ? 'up' : 'fall', Math.floor(t * 12) % 2];
  return ['run', Math.floor(p.x / 10.5) & 7];
}
function player(px, py) {
  const p = sim.p, [name, i] = pose(p), im = S[name][i];
  const f = floorAt(p.x, p.y); if (f !== null && !p.dead) shadow(px, f, Math.max(4, 9 - (p.y - f) * .05));
  if ((p.dive || p.burst > 0) && state === 'play' && freeze <= 0 && (!ghosts.length || ghosts.at(-1).t > .025)) ghosts.push({ im, x: px, y: py, t: 0 });
  for (const g of ghosts) { c.globalAlpha = .5 * (1 - g.t / .16); spr(tint(g.im, p.dive ? '#7ad8ff' : '#ffd070'), g.x, g.y); } c.globalAlpha = 1;
  // scarf or cape: a little rope that trails in the wind
  const n = S.neck[name][i], ax = px + (n ? n[0] - 28 : -2), ay = py + (n ? 51 - n[1] : 14);
  const N = { none: 0, scarf: 9, 'long scarf': 15, 'twin scarf': 9, cape: 8 }[look.neck], cape = look.neck === 'cape';
  if (scarf.length !== N || !N || Math.abs(scarf[0].x - ax) > 60) scarf = [...Array(N || 1)].map((_, k) => ({ x: ax - k * 3, y: ay }));
  if (state !== 'pause') { scarf[0].x = ax; scarf[0].y = ay; for (let k = 1; k < N; k++) { const a = scarf[k - 1], b = scarf[k]; b.y += Math.sin(t * 15 - k * 1.1) * (.35 + k * .16) - .1; b.x -= 1; let dx = b.x - a.x, dy = b.y - a.y; const d = Math.hypot(dx, dy) || 1; b.x = a.x + dx / d * 3; b.y = a.y + dy / d * 3; } }
  const blink = p.inv > 0 && !p.dead && Math.floor(t * 16) % 2;
  const sc = mix(look.neckC, '#ffffff', .1);
  if (!blink && N) for (const [o, col] of [[1, '#15101f'], [0, sc]]) {
    c.fillStyle = col;
    scarf.forEach((q, k) => { const s = k > N - 3 ? 1 : 2; if (cape) { c.fillStyle = o ? col : k % 3 === 2 ? mix(sc, '#0c0820', .28) : k % 3 ? sc : mix(sc, '#ffffff', .12); c.fillRect(X(q.x) - o, Y(q.y) - 1 - o + Math.round(k * .7), 4 + o * 2, 6 + Math.round(k * 1.5 + Math.sin(t * 9 - k) * 1.2) + o * 2); } else c.fillRect(X(q.x) - o, Y(q.y) - o, s + 1 + o * 2, s + o * 2); });
    if (look.neck === 'twin scarf') scarf.forEach((q, k) => { if (k) c.fillRect(X(q.x + k * .5) - o, Y(q.y - k * 1.1 + Math.sin(t * 13 - k) * 1.2) - o, 3 + o * 2, (k > 6 ? 1 : 2) + o * 2); });
  }
  if (p.power) aura(p, px, py);
  if (p.power === 'smoke') c.globalAlpha = p.powerT < 1.5 && Math.floor(t * 10) % 2 ? .95 : .68;
  if (!blink) spr(p.inv > 1.3 ? tint(im, '#ffffff') : im, px, py); c.globalAlpha = 1;
  if (p.slash > 0) {
    const low = p.dir === 'down' && p.ground, duck = p.roll > 0 && p.dir === 'front', a = S.arc(low ? 'floor' : duck ? 'duck' : p.dir, p.swing ? 0 : 1, Math.min(3, Math.floor((1 - p.slash / P.SLASH) * 4.4)));
    c.drawImage(a, X(px) - 30, Y(py) - 40 - (low ? 9 : duck ? 12 : p.roll > 0 ? 8 : p.dir === 'down' ? 9 : p.dir === 'up' ? 16 : 14));
  }
}
function foe(f) {
  const x = X(f.x); if (x < -60 || x > W + 60) return;
  const F = FOES[f.type]; let i = 0;
  if (f.type === 'gunner') i = f.wind > 0 ? 2 : Math.floor(f.t * 3) % 2; if (f.type === 'ronin') i = f.vx ? Math.floor(f.t * 11) % 6 : 0;
  if (f.type === 'shield') i = Math.floor(f.t * 3) % 2; if (f.type === 'cannon') i = f.wind > 0 && f.wind < .12 ? 1 : 0; if (f.type === 'kite') i = f.wind > 0 ? 2 : Math.floor(f.t * 5) % 2;
  let set = f.type; if (f.type === 'ninja') { set = f.mode === 'wind' ? 'ninjaWind' : f.mode === 'act' && f.move !== 'rush' && f.at < 1.1 ? (f.move === 'leap' ? 'ninjaLeap' : 'ninjaLow') : 'ninja'; i = set === 'ninja' ? (f.vx ? Math.floor(f.t * 14) % 6 : 0) : Math.floor(f.t * 14) % 2; }
  const im = S[set][i];
  if (f.alive) {
    if (f.type === 'ninja' && f.mode === 'act' && f.move !== 'rush' && f.at < .9) for (let k = 3; k; k--) { c.globalAlpha = .16 * (4 - k); spr(tint(im, CUE[f.move][2]), f.x + k * 9, Math.max(0, f.y - (f.move === 'leap' ? f.vy * k * .03 : 0))); } c.globalAlpha = 1;
    if (f.type !== 'kite') shadow(f.x, f.type === 'ninja' ? 0 : f.y, F.hw + 2); else { const g = floorAt(f.x, f.y); if (g !== null) shadow(f.x, g, 7); }
    spr(f.clang > .3 ? tint(im, '#fff') : im, f.x + (f.clang > 0 ? Math.sin(t * 90) : 0), f.y);
    if (f.wind > 0 && f.type !== 'ninja') { const s = Math.floor(t * 20) % 2; text(c, '!', x, Y(f.y + F.h) - 13 - s, '#ffe08a', 2, .5); }
  } else if (f.t < .7 && look.hit !== 'cut in two') death(f, im, x);
  else if (f.t < .55) { // cut in two along the blade's path
    const k = f.t, y = Y(f.y) - 51; if (k > .3 && Math.floor(k * 40) % 2) return;
    for (const top of [1, 0]) { c.save(); c.beginPath(); const ox = Math.round(k * (top ? 95 : 40)), oy = Math.round(top ? -k * 80 + k * k * 220 : k * k * 160), a = x - 28 + ox, b = y + oy; if (top) { c.moveTo(a, b); c.lineTo(a + 56, b); c.lineTo(a + 56, b + 28); c.lineTo(a, b + 44); } else { c.moveTo(a, b + 45); c.lineTo(a + 56, b + 29); c.lineTo(a + 56, b + 56); c.lineTo(a, b + 56); } c.clip(); c.drawImage(k < .06 ? tint(im, '#fff') : im, a, b); c.restore(); }
  }
}
// what a power looks like on him; blinks when it is about to end
function aura(p, px, py) {
  const x = X(px), y = Y(py), going = p.powerT < 1.5 && Math.floor(t * 10) % 2, q = POWER[p.power];
  if (p.power === 'wings') { // two feathered wings beating behind his back
    const beat = Math.sin(t * 13) * .75; for (const side of [1, 0]) for (const [o, cols] of [[1, ['#15101f', '#15101f', '#15101f']], [0, going ? ['#fff', '#fff', '#fff'] : ['#ffe08a', '#ff8ac8', '#ff5ab8']]]) for (let i = 0; i < 6; i++) {
      const a = -2.0 - i * .24 + beat * (.5 + i * .07) + side * .3, l = 25 - i * 2.4 - side * 4; for (let k = 3; k < l; k++) { c.fillStyle = cols[k > l * .72 ? 0 : k > l * .4 ? 1 : 2]; c.fillRect(Math.round(x - 1 + side * 4 + Math.cos(a) * k) - o, Math.round(y - 16 + Math.sin(a) * k) - o, 2 + o * 2, 2 + o * 2); } }
  }
  if (p.power === 'cloud') for (const [o, col] of [[1, '#15101f'], [0, going ? '#fff' : '#6ad4ff'], [-1, '#fff']]) for (let i = 0; i < 4; i++) disc(x - 11 + i * 7 + Math.sin(t * 5 + i) * 1.5, y + (p.ground ? -1 : 3) - (i % 3 ? 2 : 0), 4 + (i % 3 ? 1 : 0) + o, col);
  if (p.power === 'waves') { for (let i = 0; i < 7; i++) { const u = (t * 2.2 + i / 7) % 1, a = i * 2.4; c.fillStyle = going ? '#fff' : u < .4 ? '#fff0a0' : u < .7 ? '#ff9a2a' : '#e03a1a'; const s = u < .5 ? 3 : 2; c.fillRect(Math.round(x + Math.cos(a) * 11 - u * 9), Math.round(y - 4 - u * 28 + Math.sin(a) * 5), s, s); } }
  if (p.power === 'smoke') for (const [o, col] of [[1, '#2a1c48'], [0, going ? '#fff' : '#7a5ab8'], [-2, '#b49ae0']]) for (let i = 0; i < 8; i++) { const u = (t * .9 + i / 8) % 1, r = (7 - u * 6) + o; if (r > .5) { c.globalAlpha = .55; disc(x + 5 - u * 34, y - 10 + Math.sin(i * 2.6) * 11 - u * 8, r, col); } } c.globalAlpha = 1;
  if (Math.random() < .3 && state === 'play' && freeze <= 0) parts.push({ x: px - 6, y: py + rnd(2, 24), vx: -20, vy: rnd(-10, 25), g: 0, life: .5, t: 0, col: Math.random() < .5 ? q.col : q.col2, s: 2 });
}
// a flying cut from the fire ramen
function wave(w) {
  const x = X(w.x), y = Y(w.y), a = Math.atan2(-w.vy, w.vx - sim.speed), n = Math.floor(t * 20) % 2;
  for (const [R, cut, col] of [[18, 13, '#15101f'], [17, 12, TRAILS[look.slashC]?.[2] || hue(t * 400, 100, 58)], [16, 9, TRAILS[look.slashC]?.[1] || hue(t * 400 + 60, 100, 74)], [16, 5, '#ffffff']]) { c.fillStyle = col; for (let k = -10; k <= 10; k++) { const th = k / 10 * 1.35, thick = Math.max(1, cut * Math.cos(th) * .62), X0 = Math.cos(th) * R - 8, Y0 = Math.sin(th) * R; for (let d = 0; d < thick; d += 1.5) { const q = X0 - d; c.fillRect(Math.round(x + Math.cos(a) * q - Math.sin(a) * Y0) - 1, Math.round(y + Math.sin(a) * q + Math.cos(a) * Y0) - 1, 3, 3); } } }
  if (state === 'play' && freeze <= 0 && n) parts.push({ x: w.x - 8, y: w.y + rnd(-14, 14), vx: 20, vy: rnd(-10, 10), g: 0, life: .35, t: 0, col: trailCols()[1], s: 3 });
}
function drawTreats() {
  for (const q of sim.powers) if (!q.got) {
    const x = X(q.x), y = Y(q.y + Math.sin(t * 4) * 3), m = POWER[q.kind]; if (x < -40 || x > W + 40) continue; c.globalAlpha = q.passed ? .4 : 1;
    if (!q.passed) { const r = 23 + Math.round(Math.sin(t * 9) * 3); c.globalAlpha = .35; c.fillStyle = m.col; c.fillRect(x - 5, 0, 10, Y(0)); c.globalAlpha = .75; c.drawImage(burstShape(r, 12, t * 1.6 % 6.28, m.col, m.col2), x - r - 2, y - r - 2); c.globalAlpha = 1; text(c, m.name, x, y - 33, Math.floor(t * 8) % 2 ? '#fff' : m.col2, 1, .5); }
    c.drawImage(S.treat[q.kind], x - 12, y - 12); c.globalAlpha = 1;
  }
}
let late = []; // drawn after the samurai
const disc = (x, y, r, col) => { c.fillStyle = col; r = Math.round(r); for (let j = -r; j <= r; j++) { const w = Math.round(Math.sqrt(r * r - j * j + r * .6)); c.fillRect(Math.round(x) - w, Math.round(y) + j, w * 2 + 1, 1); } };
// the other ways a beaten enemy can go, chosen on the Design screen
function death(f, im, x) {
  const k = f.t, y = Y(f.y) - 51, mid = Y(f.y + FOES[f.type].h / 2), R = n => { const s = Math.sin((f.id * 7 + n) * 91.7) * 4375.5; return s - Math.floor(s); };
  if (look.hit === 'shatter') { // breaks like glass
    if (k > .5 && Math.floor(k * 40) % 2) return; const src = k < .07 ? tint(im, '#fff') : im;
    for (let j = 0; j < 7; j++) for (let i = 0; i < 7; i++) { const n = j * 7 + i, u = Math.max(0, k - .04), vx = 60 + (i - 3) * 34 + R(n) * 50, vy = -(3 - j) * -34 - 60 - R(n + 50) * 70; c.drawImage(src, i * 8, j * 8, 8, 8, Math.round(x - 28 + i * 8 + vx * u), Math.round(y + j * 8 + vy * u + 260 * u * u), 8, 8); }
  } else if (look.hit === 'comic') { // knocked flying behind a comic burst
    c.save(); c.translate(Math.round(x + k * 190), Math.round(mid - k * 170 + k * k * 260)); c.rotate(Math.floor(k * 18) * .7); c.drawImage(k < .06 ? tint(im, '#fff') : im, -28, -39); c.restore();
    if (k < .55) late.push(() => { const r = Math.round(k < .05 ? 13 : k < .11 ? 24 : 20), w = ['ZAN!', 'POW!', 'SLASH!', 'WHAM!'][f.id % 4], by = Math.max(r + 4, mid - 22); x += Math.round(k * sim.speed * .9); c.drawImage(burstShape(r + 6, 13, Math.floor(k * 14) % 2 * .3, ['#ffd21f', '#4fd0ff', '#ff7ab0', '#59e87a'][f.id % 4], '#fff', r), x - r - 8, by - r - 2); text(c, w, x + 1, by - (w.length > 4 ? 2 : 5), '#15101f', w.length > 4 ? 1 : 2, .5, null); });
  } else if (look.hit === 'ink') { // a brush blot that drips
    const g = Math.min(1, k / .1), fade = k > .5; if (k < .1) spr(tint(im, '#15101f'), f.x, f.y); if (fade && Math.floor(k * 40) % 2) return;
    for (const [o, col] of [[1, '#5a4a90'], [0, '#15101f']]) for (let n = 0; n < 12; n++) { const a = n / 12 * 6.28 + R(n), d = (6 + R(n + 20) * 17) * g, r = (2 + R(n + 40) * 5) * g; disc(x + 6 + Math.cos(a) * d, mid + Math.sin(a) * d * .8, r + o, col); if (n % 3 === 0) { c.fillStyle = col; c.fillRect(Math.round(x + 6 + Math.cos(a) * d) - o, Math.round(mid + Math.sin(a) * d * .8), 2 + o * 2, Math.round(k * 46 * R(n + 60)) + o); } if (!n) disc(x + 6, mid, 9 * g + o, col); }
  } else if (look.hit === 'smoke') { // gone in a puff
    if (k < .09) spr(tint(im, '#ffffff'), f.x, f.y);
    for (const [o, col] of [[1, '#4a3a5e'], [0, '#e8e0f0'], [-2, '#ffffff']]) for (let n = 0; n < 9; n++) { const a = n / 9 * 6.28, d = 4 + 22 * Math.sqrt(k), r = (5 + R(n) * 5) * Math.min(1, k / .06) * (1 - k / .72); if (r + o > .5) disc(x + Math.cos(a) * d, mid - k * 14 + Math.sin(a) * d * .7, r + o, col); }
  } else if (k < .3) { // petals: he turns into blossom from the top down
    const cut = Math.round(k / .3 * 40) + 10; c.save(); c.beginPath(); c.rect(x - 28, y + cut, 56, 56); c.clip(); spr(tint(im, k < .06 ? '#ffffff' : '#ff9ab8'), f.x, f.y); c.restore();
  }
}
function shot(s) {
  if (s.wait > 0) { if (Math.floor(t * 12) % 2) { const y = Y(s.y); c.fillStyle = '#e0452a'; c.fillRect(W - 15, y - 8, 11, 15); text(c, '!', W - 9, y - 6, '#fff', 2, .5, null); } return; }
  const x = X(s.x), y = Y(s.y), R = (a, b, w, h, col) => { c.fillStyle = col; c.fillRect(x + a, y + b, w, h); };
  if (s.type === 'shell') { const g = X(s.tx), r = 19, k = Math.floor(t * 14) % 2; c.fillStyle = k ? '#ff5a4a' : '#ffe08a'; for (let a = 0; a < 6.28; a += .16) c.fillRect(Math.round(g + Math.cos(a) * r), Math.round(Y(0) + Math.sin(a) * 4), 2, 1); c.fillRect(g - Math.round(r * s.t / s.T), Y(0), Math.round(r * s.t / s.T) * 2, 1); }
  if (x > W + 4 && !s.back) { if (Math.floor(t * 12) % 2) text(c, '!', W - 7, y - 5, '#ff8a6a', 2, .5); return; }
  if (s.type === 'bullet') { const d = s.back ? -1 : 1; R(d > 0 ? 3 : -15, -1, 12, 2, s.back ? '#8ae0ff' : '#ff9a4a'); R(-4, -3, 8, 5, '#15101f'); R(-3, -2, 6, 3, '#ffe8a0'); }
  if (s.type === 'kunai') { const a = Math.atan2(-s.vy, s.vx); for (let k = -5; k <= 5; k++) { c.fillStyle = '#15101f'; c.fillRect(Math.round(x + Math.cos(a) * k) - 1, Math.round(y + Math.sin(a) * k) - 1, 3, 3); } for (let k = -4; k <= 5; k++) { c.fillStyle = k < -1 ? '#d8374a' : '#eaf4ff'; c.fillRect(Math.round(x + Math.cos(a) * k), Math.round(y + Math.sin(a) * k), 1, 1); } }
  if (s.type === 'ball') { shadow(s.x, 0, 6); for (let j = -7; j <= 6; j++) for (let i = -7; i <= 6; i++) { const r = Math.hypot(i + .5, j + .5); if (r < 7.2) R(i, j, 1, 1, r > 6 ? '#15101f' : i + j < -5 ? '#9aa6c4' : i + j < 0 ? '#59627e' : '#3b4256'); } const a = s.t * -14; R(Math.round(Math.cos(a) * 3), Math.round(Math.sin(a) * 3), 2, 2, '#23283a'); }
  if (s.type === 'rocket') { R(-9, -4, 20, 7, '#15101f'); R(-8, -3, 18, 5, '#c23a34'); R(-8, -3, 5, 5, '#ffe08a'); R(-3, -3, 13, 1, '#ff8a72'); R(8, -6, 3, 11, '#8c2630'); const l = 6 + Math.floor(t * 40) % 3 * 4; R(11, -2, l, 3, '#ff9a3a'); R(11, -1, l - 4, 1, '#fff0b0'); if (state === 'play' && Math.random() < .5) parts.push({ x: s.x + 16, y: s.y, vx: 15, vy: rnd(2, 14), g: -10, life: .6, t: 0, col: '#d8c8c8', s: 3 }); }
  if (s.type === 'shell') { R(-5, -7, 10, 13, '#15101f'); R(-4, -6, 8, 11, '#3b4256'); R(-3, -5, 2, 9, '#8792ad'); R(-4, 1, 8, 2, '#d8374a'); R(-2, -12, 4, 5, '#ffb03a'); }
}
const HEART = ['0110110', '1111111', '1111111', '0111110', '0011100', '0001000'];
function heart(x, y, on, o = 1, col1 = '#ff4a5e', shine = '#ffc0c8') { for (const [d, col] of [[1, '#15101f'], [0, on ? col1 : '#4a3a4e']]) { c.fillStyle = col; HEART.forEach((r, j) => [...r].forEach((v, i) => { if (+v) c.fillRect(x + i * o - d, y + j * o - d, o + d * 2, o + d * 2); })); } if (on) { c.fillStyle = shine; c.fillRect(x + o, y + o, o, o); } }
// a green heart drains from the top as its time runs out, and blinks for the last 3 seconds
function greenHeart(x, y, left) {
  if (left < 3 && Math.floor(left * 6) % 2) return heart(x, y, false, 2);
  const cut = Math.round(12 * (1 - left / GREEN.TIME)); heart(x, y, false, 2);
  c.save(); c.beginPath(); c.rect(x - 1, y + cut, 16, 14); c.clip(); heart(x, y, true, 2, '#3fe06a', '#d8ffe0'); c.restore();
}

function draw(real) {
  const p = sim.p, px = prevX + (p.x - prevX) * alpha, py = prevY + (p.y - prevY) * alpha;
  const K = shake * set.shake, sx = K > .3 ? Math.round(rnd(-1, 1) * K * .6) : 0, sy = K > .3 ? Math.round(rnd(-1, 1) * K * .6) : 0;
  camX = Math.round(px - W * (portrait ? .17 : .23)) + sx; camY = Math.round(-BASE + camLift) + sy;
  world.render(sim, camX, camY, t, set.flash ? flash : 0);
  c.clearRect(0, 0, W, H);
  for (const q of sim.coins) if (!q.got) { const w = [6, 4, 2, 4][Math.floor(t * 8 + q.x * .02) & 3], x = X(q.x), y = Y(q.y); if (x < -9 || x > W + 9) continue; c.fillStyle = '#15101f'; c.fillRect(x - w / 2 - 1, y - 4, w + 2, 8); c.fillStyle = '#ffd24a'; c.fillRect(x - w / 2, y - 3, w, 6); if (w > 2) { c.fillStyle = '#fff4b8'; c.fillRect(x - w / 2, y - 3, 1, 5); c.fillStyle = '#a86a20'; c.fillRect(x - 1, y - 1, 2, 2); } }
  for (const q of sim.hearts) if (!q.got) heart(X(q.x) - 7, Y(q.y + Math.sin(t * 4) * 2) - 6, true, 2);
  for (const q of sim.foods) if (!q.got) {
    const x = X(q.x), y = Y(q.y + Math.sin(t * 4) * 2); if (x < -30 || x > W + 30) continue;
    c.globalAlpha = .55; c.drawImage(burstShape(18, 10, t * .8 % 6.28, '#59e87a', '#d8ffe0'), x - 20, y - 20); c.globalAlpha = 1;
    c.drawImage(S.food[q.kind], x - 12, y - 12); heart(x + 7, y - 15, true, 1, '#3fe06a', '#d8ffe0');
  }
  drawGems(); drawTreats(); drawParty(); for (const f of sim.foes) foe(f);
  player(px, py); for (const f of late) f(); late = [];
  for (const w of sim.waves) wave(w); for (const s of sim.shots) shot(s);
  for (const q of parts) { const s = Math.max(1, Math.round(q.s * (1 - q.t / q.life * .6))); c.fillStyle = q.col; c.fillRect(X(q.x), Y(q.y), s, s); }
  weather();
  for (const q of pops) { const w = textW(q.s) / 2 + 3; text(c, q.s, Math.max(w, Math.min(W - w, X(q.x))), Y(q.y), q.col, 1, .5); }
  for (const f of sim.foes) if (f.type === 'ninja') cueBubble(f);
  hud(real);
}
// petals, snow, rain, embers or leaves, depending on the map
function weather() {
  const { kind, cols } = MAPS[map].fall, w = W + 40, h = H + 10, fast = { snow: .9, rain: 11, ember: -1.1 }[kind] || .8;
  for (const q of petals) {
    const x = Math.round((((q.x - camX * q.d - t * q.v * (kind === 'rain' ? 3 : 1)) % w) + w) % w) - 20, y = Math.round((((q.y + t * q.v * fast + (kind === 'rain' ? 0 : Math.sin(t * 2 + q.o) * 6)) % h) + h) % h), near = q.d > 1.1;
    c.fillStyle = cols[Math.floor(t * 3 + q.o) % 3 ? 0 : 1];
    if (kind === 'rain') { c.globalAlpha = near ? .5 : .3; for (let i = 0; i < (near ? 3 : 2); i++) c.fillRect(x - i, y + i * 4, 1, 4); }
    else if (kind === 'ember') { if (Math.sin(t * 7 + q.o * 9) > -.5) { c.globalAlpha = .4 + .6 * y / H; c.fillRect(x, y, near ? 2 : 1, near ? 2 : 1); } }
    else if (kind === 'snow') c.fillRect(x, y, near ? 2 : 1, near ? 2 : 1);
    else c.fillRect(x, y, near ? 3 : 2, 2);
  }
  c.globalAlpha = 1;
}
function hud() {
  const m = 8, cx = Math.round(W / 2);
  if (state === 'play' || state === 'pause') {
    for (let i = 0; i < P.HP; i++) heart(m + i * 18, m, i < sim.p.hp, 2);
    sim.p.green.forEach((g, i, a) => greenHeart(m + i * 18, m + 18 - (i === a.length - 1 ? Math.round(Math.sin(gained * 3.14) * 4) : 0), g));
    text(c, sim.dist + 'M', cx, m, '#fff', 2, .5); drawBoard();
    if (hint && !word && state === 'play' && !(hint.t > 1.8 && Math.floor(t * 12) % 2)) { const w = textW(hint.s) + 10; c.fillStyle = 'rgba(21,16,31,.72)'; const hy = portrait ? 40 : 22; c.fillRect(cx - (w >> 1), hy, w, 11); text(c, hint.s, cx, hy + 3, '#fff', 1, .5, null); }
    drawFlyers();
    for (const q of taps) { c.globalAlpha = 1 - q.t / .24; const r = 9 + q.t * 50, [a, b] = { up: [-2.8, -.35], front: [-1.2, 1.2], down: [.35, 2.8] }[q.dir]; for (let i = 0; i <= 16; i++) { const h = a + (b - a) * i / 16, s = i > 3 && i < 13 ? 3 : 2; c.fillStyle = i % 5 ? '#fff' : hue(board.hue, 100, 78); c.fillRect(Math.round(q.x + Math.cos(h) * r) - 1, Math.round(q.y + Math.sin(h) * r) - 1, s, s); } } c.globalAlpha = 1;
    for (const f of fingers.values()) { const r = $('stage').getBoundingClientRect(), q = r.width / W; for (const d of f.trail) if (d.t < .18) { c.fillStyle = d.t < .07 ? '#fff' : hue(board.hue, 100, 78); c.fillRect(Math.round((d.x - r.left) / q) - 1, Math.round((d.y - r.top) / q) - 1, 3, 3); } }
  }
  const shade = a => { c.fillStyle = `rgba(21,16,31,${a})`; c.fillRect(0, 0, W, H); };
  if (state === 'title' && !ui.panel) {
    const k = W > 330 ? 7 : 5, y = Math.round(H * .15), w = textW('JUMP SLASH', k);
    text(c, 'JUMP SLASH', cx + 2, y + 2, '#8c2630', k, .5); text(c, 'JUMP SLASH', cx, y, '#fff4e0', k, .5);
    c.fillStyle = '#ff4a5e'; const n = Math.min(w + 24, Math.round(stateT * 1400)); for (let i = 0; i < n; i++) c.fillRect(cx - (w >> 1) - 12 + i, Math.round(y + k * 3.4 - i * .05), 1, i < 8 || i > w + 14 ? 1 : 2);
    if (best.score) text(c, 'BEST ' + best.score + ' - ' + best.dist + 'M', cx, y + k * 5 + 12, '#fff', 1, .5);
    // the three moves, acted out
    const mv = [['SWIPE UP', 'JUMP', '#4fd0ff', -1], ['TAP', 'SLASH', '#ffd21f', 0], ['SWIPE DOWN', 'DIVE', '#59e87a', 1]], yy = H - Math.round(BASE * .5) - 4;
    mv.forEach(([a, b, col, d], i) => { const x = Math.round(cx + (i - 1) * Math.min(120, W * .31)), q = t * 1.4 % 1, o = Math.round(d * (q * 12 - 6)); c.drawImage(burstShape(15, 12, 0, col, '#fff'), x - 17, yy - 22); c.fillStyle = '#15101f'; if (d) for (let j = 0; j < 6; j++) c.fillRect(x - j - 1, yy - 5 + o + (d < 0 ? j - 4 : 4 - j) , 2 + j * 2, 1); else slashMark(x, yy - 5 + (q < .5 ? 0 : 1), '#15101f'); text(c, touch ? a : ['SPACE', 'X OR CLICK', 'DOWN'][i], x, yy + 14, '#fff', 1, .5); text(c, b, x, yy + 21, col, 1, .5); });
    if (touch && portrait) text(c, 'TURN SIDEWAYS TO SEE FURTHER', cx, H - 10, '#ffe08a', 1, .5);
  }
  if (state === 'pause') { shade(.55); text(c, 'PAUSED', cx, H * .4 - 34, '#fff', 4, .5); }
  if (state === 'over' && !ui.panel) {
    shade(Math.min(.6, stateT * 2)); const y = Math.round(H * .17);
    text(c, newBest ? 'NEW BEST!' : 'FALLEN', cx, y, newBest ? '#ffe08a' : '#ff6a7a', 4, .5);
    [['SCORE', Math.floor(sim.score)], ['DISTANCE', sim.dist + 'M'], ['CUT DOWN', sim.kills], ['BEST STREAK', sim.bestChain], ['BEST SCORE', best.score], ['WORLD RANK', net.state === 'sending' ? '...' : net.rank && net.state === 'sent' ? '#' + net.rank : '-']].forEach(([a, b], i) => { if (stateT < i * .08) return; text(c, a, cx - 6, y + 34 + i * 11, '#c8b8d0', 1, 1); text(c, b, cx + 6, y + 34 + i * 11, '#fff', 1); });
  }
}

// ---------------------------------------------------------------- loop
let last = 0, slowT = 0, manual = false;
function frame(now) {
  requestAnimationFrame(frame); if (manual) return;
  const dt = Math.min(.1, (now - last) / 1000 || 0); last = now;
  // phones that cannot keep up lose shadows first
  if (state === 'play' && set.shadows && world.sun.castShadow) { slowT = dt > .024 ? slowT + dt : Math.max(0, slowT - dt * 2); if (slowT > 2) world.sun.castShadow = false; }
  update(dt); draw();
}
world.sun.castShadow = set.shadows; if (qs.has('map')) world.setMap(map); else wearMap(map); audio.tune = MAPS[map].tune || {}; layout(); begin(true); go('title'); await world.load(); requestAnimationFrame(frame); net.flush();
// test hook: lets the automated playtest step the game by hand
if (qs.has('debug')) window.game = { wearMap, ui, set, train, get look() { return look; }, get sim() { return sim; }, get state() { return state; }, world, S, hold(v) { manual = v; }, down, up, advance, tick(dt) { update(dt); }, draw, begin, go, get size() { return [W, H, scale]; } };
