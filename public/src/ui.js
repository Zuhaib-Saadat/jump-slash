// Menus: real buttons and sliders on top of the canvas, lettered in the game's pixel font.
import { glyphPath, textW } from './sprites.js';
import { TABS, DYES, TRAILS, choices } from './looks.js';

const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids.filter(Boolean)); return e; };
function px(s, k = 1) { // pixel lettering that takes its colour from CSS
  const b = document.createElement('i'), w = textW(String(s)); b.className = 'px'; b.style.setProperty('--w', w); b.style.setProperty('--k', k); b.ariaHidden = 'true';
  b.innerHTML = `<svg viewBox="0 0 ${w} 5" shape-rendering="crispEdges"><path fill="currentColor" d="${glyphPath(s)}"/></svg>`; return b;
}
const button = (cls, s, f, k = 1) => { const b = el('button', cls, px(s, k)); b.type = 'button'; b.ariaLabel = String(s).toLowerCase(); b.addEventListener('click', f); return b; };

// api: { look, set, start, resume, menu, setLook(k, v), setAll(look), random(), reset(), setSet(k, v), resetTips(), resetBest(), panel(name) }
export function makeUI(root, api) {
  let base = null, panel = null, tab = 'FACE';
  function draw() {
    root.replaceChildren(); root.className = panel || base || '';
    if (panel === 'settings') root.append(settings()); else if (panel === 'design') root.append(design()); else if (base) root.append(menus[base]());
    api.panel(panel);
  }
  // the phone's back button closes a panel instead of leaving the game
  const open = p => { history.pushState({ panel: p }, ''); panel = p; draw(); }, close = () => history.back();
  addEventListener('popstate', () => { if (panel) { panel = null; draw(); } });
  if (history.state?.panel) history.replaceState(null, '');

  const menus = {
    title: () => el('div', 'menu', button('big go', 'START', api.start, 2), button('big', 'SETTINGS', () => open('settings'), 2), button('big', 'DESIGN', () => open('design'), 2)),
    pause: () => el('div', 'menu', button('big go', 'RESUME', api.resume, 2), button('big', 'SETTINGS', () => open('settings'), 2), button('big', 'MENU', api.menu, 2)),
    over: () => el('div', 'menu late', button('big go', 'RUN AGAIN', api.start, 2), button('big', 'MENU', api.menu, 2)),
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
  return { show(b) { base = b; panel = null; draw(); }, close, redraw: draw, get panel() { return panel; } };
}
