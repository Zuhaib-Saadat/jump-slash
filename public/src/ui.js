// Menus: real buttons and sliders on top of the canvas, lettered in the game's pixel font.
import { glyphPath, textW, POWER } from './sprites.js';
import { TABS, DYES, TRAILS, choices } from './looks.js';
import { GEMS, POWERS } from './sim.js';
import { MAPS } from './maps.js';
import { NAME_MAX, cleanName } from './net.js';

const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids.filter(Boolean)); return e; };
function px(s, k = 1) { // pixel lettering that takes its colour from CSS
  const b = document.createElement('i'), w = textW(String(s)); b.className = 'px'; b.style.setProperty('--w', w); b.style.setProperty('--k', k); b.ariaHidden = 'true';
  b.innerHTML = `<svg viewBox="0 0 ${w} 5" shape-rendering="crispEdges"><path fill="currentColor" d="${glyphPath(s)}"/></svg>`; return b;
}
// running text: one lettered word after another, so lines can wrap
const para = (s, cls = '') => { const p = el('p', cls, ...s.split(' ').map(w => px(w))); p.role = 'text'; p.ariaLabel = s.toLowerCase(); return p; };
const button = (cls, s, f, k = 1) => { const b = el('button', cls, px(s, k)); b.type = 'button'; b.ariaLabel = String(s).toLowerCase(); b.addEventListener('click', f); return b; };

// api: { look, set, start, resume, menu, setLook(k, v), setAll(look), random(), reset(), setSet(k, v), resetTips(), resetBest(), panel(name) }
export function makeUI(root, api) {
  let base = null, panel = null, tab = 'FACE', page = 'MOVES', after = null;
  const panels = { settings, design, howto, scores, name, maps };
  function draw() {
    root.replaceChildren(); root.className = panel || base || '';
    if (panel) root.append(panels[panel]()); else if (base) root.append(menus[base]());
    api.panel(panel);
  }
  // the phone's back button closes a panel instead of leaving the game
  const open = p => { history.pushState({ panel: p }, ''); panel = p; draw(); }, close = () => history.back();
  addEventListener('popstate', () => { if (!panel) return; panel = null; draw(); const f = after; after = null; f?.(); });
  if (history.state?.panel) history.replaceState(null, '');

  const menus = {
    title: () => el('div', 'menu', button('big go', 'START', api.start, 2), el('div', 'more', ...[['MAP: ' + MAPS[api.map()].name, 'maps'], ['HOW TO PLAY', 'howto'], ['HIGH SCORES', 'scores'], ['DESIGN', 'design'], ['SETTINGS', 'settings']].map(([s, p]) => button('mid ' + p, s, () => open(p), 1.5)))),
    pause: () => el('div', 'menu', button('big go', 'RESUME', api.resume, 2), button('big', 'SETTINGS', () => open('settings'), 2), button('big', 'MENU', api.menu, 2)),
    over: () => el('div', 'menu late', button('big go', 'RUN AGAIN', api.start, 2), button('big', 'HIGH SCORES', () => open('scores'), 2), button('big', 'MENU', api.menu, 2)),
  };
  const head = (title, ...extra) => el('header', '', button('small', '< BACK', close), px(title, 2), el('div', 'side', ...extra));
  // a row of buttons where one is picked
  function picks(label, list, get, set, make) {
    const r = el('div', 'picks'); r.role = 'radiogroup'; r.ariaLabel = label.toLowerCase();
    const mark = () => [...r.children].forEach((b, i) => b.ariaChecked = String(list[i] === get()));
    list.forEach(v => { const b = make(v); b.role = 'radio'; b.addEventListener('click', () => { set(v); mark(); }); r.append(b); }); mark(); if (make !== chip) r.classList.add('swatches'); return r;
  }
  const chip = v => button('chip', v, () => {});
  const swatch = (bg, name) => { const b = el('button', 'swatch'); b.type = 'button'; b.style.background = bg; b.ariaLabel = name; return b; };
  const row = (label, ...kids) => el('div', 'row', px(label), ...kids);

  function settings() {
    const S = api.set, slider = (label, k) => {
      const i = el('input'), out = el('span', 'val', px(Math.round(S[k] * 100) + '%')); i.type = 'range'; i.min = 0; i.max = 100; i.step = 5; i.value = S[k] * 100; i.ariaLabel = label.toLowerCase();
      const fill = () => i.style.setProperty('--v', i.value + '%'); fill();
      i.addEventListener('input', () => { api.setSet(k, i.value / 100); fill(); out.replaceChildren(px(i.value + '%')); }); return row(label, el('div', 'slide', i, out));
    };
    const pick = (label, k, opts) => { const names = Object.keys(opts); return row(label, picks(label, names, () => names.find(n => opts[n] === S[k]), n => api.setSet(k, opts[n]), chip)); };
    const onoff = { ON: true, OFF: false };
    const once = (label, ask, f) => { const b = button('chip', label, () => { if (b.dataset.sure) { f(); b.replaceChildren(px('DONE')); b.disabled = true; } else { b.dataset.sure = 1; b.replaceChildren(px(ask)); } }); return b; };
    return el('div', 'panel', head('SETTINGS'), el('div', 'scroll',
      slider('MUSIC', 'music'), slider('SOUND EFFECTS', 'sfx'),
      pick('SWIPE LENGTH', 'swipe', { SHORT: 12, NORMAL: 20, LONG: 34 }),
      pick('SCREEN SHAKE', 'shake', { OFF: 0, SOFT: .5, FULL: 1 }), pick('HIT FLASH', 'flash', onoff),
      pick('VIBRATION', 'vibrate', onoff), pick('TIPS', 'tips', onoff), pick('SHADOWS', 'shadows', onoff),
      row('RESET', el('div', 'picks', once('SHOW TIPS AGAIN', 'SURE?', api.resetTips), once('ERASE BEST SCORE', 'SURE? TAP AGAIN', api.resetBest)))));
  }
  // ---- where to run: the world behind the list changes at once
  function maps() {
    const list = el('div', 'scroll maps'); list.role = 'radiogroup'; list.ariaLabel = 'map';
    const mark = () => [...list.children].forEach((b, i) => b.ariaChecked = String(Object.keys(MAPS)[i] === api.map()));
    for (const [id, m] of Object.entries(MAPS)) { const b = button('chip map', m.name, () => { api.setMap(id); mark(); }, 1.5); b.append(px(m.note)); b.role = 'radio'; b.style.setProperty('--c', m.col); list.append(b); } mark();
    return el('div', 'panel', head('MAPS'), el('div', 'see'), el('div', 'box', list));
  }
  // ---- who is playing
  function name() {
    const i = el('input', 'name'), go = button('big go', 'OK', () => {}, 2), msg = el('div', 'msg'), f = el('form', 'signup', para('ENTER YOUR NAME'), i, go, msg, para('YOUR NAME AND BEST SCORE ARE SHOWN TO EVERYONE WHO PLAYS.', 'dim'));
    i.type = 'text'; i.maxLength = NAME_MAX; i.autocomplete = 'off'; i.autocapitalize = 'characters'; i.spellcheck = false; i.enterKeyHint = 'go'; i.ariaLabel = 'your name'; i.value = api.net.name; go.type = 'submit';
    i.addEventListener('input', () => { const v = cleanName(i.value); if (v !== i.value) i.value = v; });
    let done = false;
    f.addEventListener('submit', async e => {
      e.preventDefault(); if (done) return close(); const want = cleanName(i.value).trim();
      if (!/[A-Z0-9]/.test(want)) { msg.replaceChildren(para('USE AT LEAST ONE LETTER OR NUMBER.')); return i.focus(); }
      go.disabled = i.disabled = true; go.replaceChildren(px('...', 2)); await api.net.setName(want); go.disabled = false; done = true; if (!f.isConnected) return;
      if (api.net.name === want) return close(); // someone else has that name
      go.replaceChildren(px('OK', 2)); i.value = api.net.name; msg.replaceChildren(para(`THAT NAME IS TAKEN, SO YOU ARE ${api.net.name}.`));
    });
    setTimeout(() => i.focus(), 50); return el('div', 'panel', head('YOUR NAME'), el('div', 'scroll', f));
  }
  // ---- the shared top five
  function scores() {
    const box = el('div', 'table', para('LOADING...', 'dim')), num = n => String(n).replace(/\B(?=(\d{3})+$)/g, ',');
    const line = (rank, p, me) => { const r = el('div', 'score' + (me ? ' me' : ''), px('#' + rank, 2), el('div', 'who', px(p.name, 2), px(`${p.dist}M  STREAK ${p.streak}`)), px(num(p.score), 2)); r.ariaLabel = `${rank}, ${p.name}, ${p.score}`; return r; };
    api.net.top().then(({ top, players }) => {
      const n = api.net, rows = top.map((p, i) => line(i + 1, p, p.name === n.name)); for (let i = top.length; i < 5; i++) rows.push(el('div', 'score empty', px('#' + (i + 1), 2), el('div', 'who', px('- - -', 2))));
      box.replaceChildren(...rows, para(`${players} ${players === 1 ? 'PLAYER' : 'PLAYERS'} SO FAR.` + (n.rank > 5 ? ` YOU ARE #${n.rank} WITH ${num(n.best)}.` : ''), 'dim'));
    }).catch(() => box.replaceChildren(para('THE SCORE SERVER CANNOT BE REACHED RIGHT NOW. YOUR BEST SCORE IS KEPT ON THIS DEVICE AND SENT NEXT TIME.')));
    const who = api.net.name && el('div', 'row', px('PLAYING AS ' + api.net.name), el('div', 'picks', button('chip', 'CHANGE NAME', () => { after = () => open('name'); close(); })));
    return el('div', 'panel', head('HIGH SCORES'), el('div', 'scroll', box, who));
  }
  // ---- how to play
  function howto() {
    const T = api.touch, UP = T ? 'SWIPE UP' : 'SPACE', TAP = T ? 'TAP' : 'X OR CLICK', DOWN = T ? 'SWIPE DOWN' : 'DOWN KEY';
    const card = (pic, title, ...lines) => { let a = null; if (pic) { a = api.art(...[pic].flat()); a.style.setProperty('--cw', a.width); a.style.setProperty('--ch', a.height); a = el('div', 'art', a); } return el('div', 'card', a, el('div', 'about', para(title, 'gold'), ...lines.map(l => para(l)))); };
    const gem = (k, when) => card(k, `${k.toUpperCase()}: ${GEMS[k].pts} X MULTIPLIER`, when);
    const pages = {
      MOVES: () => [card(['up', 0], `${UP} = JUMP`, 'DO IT AGAIN IN THE AIR TO DOUBLE JUMP.'), card(['slashA', 1], `${TAP} = SLASH`, 'CUTS ENEMIES. ALSO HITS BULLETS AND THROWN KNIVES BACK.'),
        card(['cutUp', 1], T ? 'TAP HIGH = CUT ABOVE' : 'CLICK HIGH OR I = CUT ABOVE', 'REACHES KITES WITHOUT A JUMP.'), card(['cutDown', 2], T ? 'TAP LOW = LOW SWEEP' : 'CLICK LOW OR K = LOW SWEEP', 'IN THE AIR IT CUTS THE ENEMY BELOW YOU, EVEN A SHIELD.'), card(['dive', 0], `${DOWN} IN THE AIR = DIVE`, 'CRUSHES ENEMIES FROM ABOVE.'), card(['roll', 0], `${DOWN} ON THE GROUND = ROLL`, 'GO UNDER BEAMS. HOLD TO KEEP ROLLING. YOU CAN SLASH AND STAY DOWN.'), card(['spin', 1], 'KICK OFF ROOFS', 'DOUBLE JUMP INTO A ROOF TO SHOOT FORWARD OVER WIDE PITS.'), card('melon', 'EAT FOOD', 'GIVES A GREEN HEART FOR 15 SECONDS. IT IS LOST BEFORE A RED ONE.')],
      ENEMIES: () => [card(['ronin', 1], 'RONIN', `${TAP} WHEN CLOSE.`), card(['gunner', 2], 'GUNNER', 'JUMP THE BULLET, OR SLASH IT BACK.'), card(['shield', 0], 'SHIELD', 'SWORDS BOUNCE OFF. JUMP, THEN DIVE ON TOP OR CUT DOWN.'), card(['kite', 0], 'KITE', T ? 'TAP HIGH, OR JUMP AND SLASH.' : 'CUT ABOVE, OR JUMP AND SLASH.'), card(['cannon', 0], 'CANNON', 'JUMP THE BALL, THEN SLASH.'),
        card(['ninja', 1], 'NINJA: YELLOW BUBBLE', `RUSHING AT YOU. ${TAP}.`), card(['ninjaLeap', 0], 'NINJA: GREEN BUBBLE', `LEAPING AT YOU. ${DOWN} TO ROLL UNDER.`), card(['ninjaLow', 0], 'NINJA: BLUE BUBBLE', `DIVING LOW. ${UP} TO JUMP OVER.`)],
      SCORING: () => [card(null, 'POINTS', 'RONIN AND GUNNER 100. KITE 150. CANNON AND SHIELD 200. NINJA 300, OR 500 WHEN YOU DODGE HIM. RUNNING ALONE SCORES NOTHING.'), card(null, 'STREAK', 'BEAT ENEMIES WITHOUT MISSING ONE OR GETTING HIT. EVERY 3 IN A ROW RAISE YOUR MULTIPLIER, UP TO X10.'), card(null, 'HEAT', 'THE LONGER THE STREAK, THE FASTER AND HARDER THE RUN: CALM, WARM, HOT, FIERCE, INFERNO, DEMON. THE FLAMES NEAR YOUR SCORE SHOW IT.'), card(null, 'LOSING IT', 'A MISS OR A HIT ENDS THE STREAK. THE MULTIPLIER GOES BACK TO X1 AND THE RUN CALMS DOWN.'), card(null, 'PENALTIES', 'SPIKES, BEAMS, ROCKETS AND SHELLS COST 150 POINTS. FALLING IN A PIT COSTS 200.')],
      POWERS: () => [card(null, 'POWER FOOD', 'BEATING ENEMIES FILLS THE POWER BAR OVER YOUR SCORE. A HIGHER MULTIPLIER FILLS IT UP TO TWICE AS FAST. WHEN IT IS FULL, A POWER FOOD APPEARS AHEAD. MISS IT AND THE BAR DROPS TO HALF.'), card(null, 'YOUR STREAK IS SAFE', 'WHILE A POWER LASTS, ENEMIES YOU LET PASS DO NOT END YOUR STREAK. GETTING HIT STILL DOES.'),
        ...[['wings', `FLY. ${T ? 'SWIPE UP OR DOWN AND HOLD' : 'HOLD THE UP OR DOWN KEY'} TO STEER. PITS AND SPIKES CANNOT TOUCH YOU.`], ['cloud', 'JUMP IN THE AIR AS OFTEN AS YOU LIKE.'], ['waves', 'EVERY SLASH SENDS A WAVE THE WAY YOU CUT. IT GOES THROUGH SHIELDS, ROCKETS AND CANNONBALLS.'], ['smoke', 'NOBODY SEES YOU AND NOTHING HITS YOU, BUT YOU CAN STRIKE, EVEN SHIELDS. ONLY PITS ARE STILL DANGEROUS.']].map(([k, s]) => card(k, `${POWER[k].name}: ${POWERS[k].secs} SECONDS`, s))],
      GEMS: () => [card(null, 'AIM FOR THE GEMS', 'PASS A CHECKPOINT AND A COLORED GEM APPEARS AHEAD, ON A SHORT STRETCH WITHOUT ENEMIES. IT IS IN A TRICKY SPOT: YOU MAY NEED A DOUBLE JUMP, A PLATFORM OR A ROLL.'), card(null, 'WATCH THE BOTTOM', 'NEXT TO YOUR SCORE YOU SEE WHICH GEM TO CATCH AND WHAT IT PAYS. EACH IS WORTH ITS POINTS TIMES YOUR MULTIPLIER. MISSING ONE COSTS NOTHING.'),
        gem('jade', 'STREAK OF 3: WARM.'), gem('sapphire', 'STREAK OF 9: HOT.'), gem('amethyst', 'STREAK OF 15: FIERCE.'), gem('ruby', 'STREAK OF 21: INFERNO.'), gem('diamond', 'STREAK OF 27: DEMON.'), gem('star', 'EVERY 10 ENEMIES IN A ROW.')],
    };
    const list = el('div', 'scroll'), tabs = el('nav', ''), show = () => { list.replaceChildren(...pages[page]()); list.scrollTop = 0; [...tabs.children].forEach(b => b.ariaPressed = String(b.ariaLabel === page.toLowerCase())); };
    Object.keys(pages).forEach(n => tabs.append(button('tab', n, () => { page = n; show(); }))); show();
    return el('div', 'panel', head('HOW TO PLAY'), el('div', 'box', tabs, list));
  }
  function design() {
    const L = api.look(), again = f => () => { f(); const y = list.scrollTop; fill(); list.scrollTop = y; };
    const list = el('div', 'scroll');
    const rainbow = 'linear-gradient(90deg,#ff5a5a,#ffd24a,#59e87a,#4fb0ff,#b06aff)';
    const dyes = (r, key, colors) => picks(r.label + ' color', colors, () => api.look()[key], v => api.setLook(key, v), v => swatch(TRAILS[v] ? TRAILS[v][2] : v === 'rainbow' ? rainbow : v, v));
    function fill() {
      list.replaceChildren(...TABS[tab].map(r => {
        if (!r.opts) return row(r.label, dyes(r, r.key, choices(r)));
        const d = r.dye && dyes(r, r.dye, DYES), show = () => d && (d.hidden = api.look()[r.key] === 'none'); show();
        return row(r.label, picks(r.label, r.opts, () => api.look()[r.key], v => { api.setLook(r.key, v); show(); }, chip), d);
      }));
    }
    const tabs = el('nav', ''); Object.keys(TABS).forEach(n => { const b = button('tab', n, () => { tab = n; [...tabs.children].forEach(q => q.ariaPressed = String(q === b)); fill(); list.scrollTop = 0; }); b.ariaPressed = String(n === tab); tabs.append(b); });
    fill();
    return el('div', 'panel', head('DESIGN', button('small', 'RANDOM', again(api.random)), button('small', 'RESET', again(api.reset))), el('div', 'view'), el('div', 'box', tabs, list));
  }
  return { askName(f) { open('name'); after = () => api.net.name && f(); }, show(b) { base = b; panel = null; draw(); }, close, redraw: draw, get panel() { return panel; } };
}
