// The samurai and his sword trails, drawn from a look (see looks.js).
import { Grid, mix, LEG, FY, CX } from './sprites.js';
import { TRAILS } from './looks.js';
const dark = (c, t = .3) => mix(c, '#0c0820', t), light = (c, t = .28) => mix(c, '#ffffff', t);
const UNDER = '#f4efe6', UNDER_D = '#cfc6c8';

export function hero(o, L) {
  const g = new Grid(), bob = o.bob || 0, lean = o.lean ?? 3, crouch = o.crouch || 0;
  const skin = L.skin, skinD = dark(skin, .22), top = L.topC, sleeve = L.top === 'none' || L.top === 'vest' ? skin : light(top);
  const hip = [CX, FY - 11 + bob + crouch], sh = [CX + lean, hip[1] - 9 + (o.fold || 0)];

  const sword = () => {
    const h = [sh[0] + o.hand[0], sh[1] + o.hand[1]], a = o.sword, ux = Math.cos(a), uy = Math.sin(a);
    g.limb([sh[0], sh[1] + 1], h, 5, sleeve, 3, 1);
    if (L.top === 'armor') { g.rect(sh[0] - 2, sh[1] - 1, 5, 4, top); g.rect(sh[0] - 2, sh[1] + 2, 5, 1, '#f0c24e'); }
    g.line(h[0] - ux * 3, h[1] - uy * 3, h[0] + ux, h[1] + uy, '#7c2436', 2);
    g.line(h[0] + ux * 3, h[1] + uy * 3, h[0] + ux * 17, h[1] + uy * 17, '#eaf4ff', 1);
    g.line(h[0] + ux * 3 + uy, h[1] + uy * 3 - ux, h[0] + ux * 14 + uy, h[1] + uy * 14 - ux, '#9fb8d8', 1);
    g.set(h[0] + ux * 2 + uy, h[1] + uy * 2 - ux, '#f0c24e'); g.set(h[0] + ux * 2 - uy, h[1] + uy * 2 + ux, '#f0c24e');
    g.rect(h[0] - 1, h[1] - 1, 2, 2, skin);
  };
  const leg = (f, front) => {
    const p = [CX + f[0], FY - 1 - f[1]], c = front ? L.legsC : dark(L.legsC), s = front ? skin : skinD, w = front ? 5 : 4;
    if (L.legs === 'trousers') g.limb(hip, p, 6.5, c, w, -1);
    else if (L.legs === 'wide hakama') { const k = g.limb(hip, p, 6.5, c, w + 1, -1); g.line(...k, p[0], p[1] - 1, c, w + 2); if (front) g.line(k[0], k[1], p[0] + 1, p[1] - 1, light(L.legsC, .14), 1); }
    else {
      const k = g.limb(hip, p, 6.5, s, w - 1, -1), t = L.legs === 'shorts' ? .95 : .45; // bare legs: shorts, or just the underwear
      g.line(...hip, hip[0] + (k[0] - hip[0]) * t, hip[1] + (k[1] - hip[1]) * t, L.legs === 'shorts' ? c : front ? UNDER : UNDER_D, w);
    }
    const [x, y] = [p[0] - 1, p[1]], fw = front ? 5 : 4, fc = front ? L.feetC : dark(L.feetC);
    if (L.feet === 'none') g.rect(x, y, fw, 2, s);
    if (L.feet === 'shoes') g.rect(x, y, fw, 2, fc);
    if (L.feet === 'sandals') { g.rect(x, y, fw, 1, s); g.rect(x, y + 1, fw + 1, 1, fc); g.set(x + 2, y, fc); }
    if (L.feet === 'boots') { g.rect(x, y - 4, 4, 5, fc); g.rect(x, y, fw + 1, 2, fc); g.rect(x, y - 4, 4, 1, light(fc)); }
  };

  if (L.top === 'long coat') g.poly([[hip[0] - 3, hip[1] - 3], [hip[0] + 2, hip[1]], [hip[0] - 5, hip[1] + 8], [hip[0] - 11, hip[1] + 6]], dark(top));
  if (o.swordBack) sword();
  leg(o.legs[1], false); leg(o.legs[0], true);
  if (L.legs === 'none') g.rect(hip[0] - 3, hip[1] - 1, 7, 3, UNDER);

  // torso
  const body = L.top === 'none' || L.top === 'vest' ? skin : top;
  g.poly([[hip[0] - 4, hip[1] + 1], [hip[0] + 4, hip[1] + 1], [sh[0] + 4, sh[1]], [sh[0] - 4, sh[1]]], body);
  if (L.legs === 'none') g.line(hip[0] - 4, hip[1] + 1, hip[0] + 4, hip[1] + 1, UNDER, 2);
  if (L.top === 'none') { g.line(hip[0] - 4, hip[1] - 1, sh[0] - 4, sh[1] + 1, skinD, 1); g.line(sh[0] + 1, sh[1] + 4, sh[0] + 3, sh[1] + 4, skinD, 1); }
  else {
    g.line(hip[0] - 4, hip[1] - (L.legs === 'none' ? 1 : 0), sh[0] - 4, sh[1] + 1, dark(top), 2);
    if (L.top === 'vest') { g.line(hip[0] - 1, hip[1] - 1, sh[0] - 2, sh[1], top, 4); g.line(hip[0] + 1, hip[1] - 1, sh[0], sh[1], light(top), 1); }
    if (L.top === 'kimono') g.line(sh[0] + 3, sh[1], hip[0] + 1, hip[1] - 2, light(top), 1);
    if (L.top === 'long coat') { g.line(sh[0] + 2, sh[1], hip[0] + 2, hip[1], light(top), 1); g.line(sh[0] + 3, sh[1], hip[0] + 3, hip[1], '#f4efe6', 1); }
    if (L.top === 'armor') for (let i = 0; i < 3; i++) { const u = .15 + i * .3, x = hip[0] + (sh[0] - hip[0]) * u, y = hip[1] + (sh[1] - hip[1]) * u; g.line(x - 3, y, x + 4, y, i === 1 ? '#f0c24e' : dark(top, .45), 1); }
  }
  if (L.belt !== 'none') {
    g.line(hip[0] - 4, hip[1], hip[0] + 4, hip[1], L.beltC, L.belt === 'sash' ? 2 : 1);
    if (L.belt === 'rope') { for (let x = -4; x < 5; x += 2) g.set(hip[0] + x, hip[1], light(L.beltC, .5)); g.line(hip[0] + 2, hip[1] + 1, hip[0] + 1, hip[1] + 5, L.beltC, 1); g.line(hip[0] + 4, hip[1] + 1, hip[0] + 4, hip[1] + 4, L.beltC, 1); }
  }
  g.line(hip[0] - 2, hip[1] - 1, hip[0] - 13, hip[1] + 4, '#1c1830', 2); // scabbard

  // ---- head
  const hd = [sh[0] + 1 + (o.headX || 0), sh[1] - 5], [x, y] = hd, H = L.hairC, HL = light(H, .2), covered = L.hat === 'straw hat' || L.hat === 'helmet';
  if (L.hair === 'long') { g.line(x - 3, y, x - 5, y + 5, H, 4); g.line(x - 5, y + 5, x - 8, y + 9, H, 3); g.line(x - 4, y + 2, x - 7, y + 8, HL, 1); }
  if (L.neck === 'none') g.rect(x - 2, y + 3, 4, 3, skinD); else g.rect(x - 3, y + 3, 7, 3, L.neckC);
  g.ell(x, y, 3.6, 3.6, skin);
  if (L.hair === 'bald') g.set(x - 1, y + 1, skinD);
  else {
    g.rect(x - 4, y - 2, 4, 5, H);
    if (!covered) { g.rect(x - 3, y - 4, 6, 2, H); g.rect(x - 1, y - 4, 3, 1, HL); g.rect(x - 4, y - 3, 3, 2, H); }
    if (L.hair === 'topknot' && !covered) { g.rect(x - 4, y - 6, 3, 2, '#d8374a'); g.line(x - 4, y - 7, x - 8, y - 8, H, 3); g.set(x - 5, y - 8, HL); }
    if (L.hair === 'spiky') { for (const [a, b] of covered ? [[-8, 1], [-7, 4]] : [[-8, 2], [-9, -2], [-7, -6], [-3, -8], [2, -8], [5, -6]]) g.line(x - 1, y - 2, x + a, y + b, H, 2); if (!covered) g.line(x, y - 4, x + 2, y - 7, HL, 1); }
  }
  g.rect(x + 2, y, 1, 2, '#1b1420');
  if (L.beard === 'stubble') { const c = mix(skin, H, .45); for (const [a, b] of [[-1, 2], [1, 3], [3, 2], [0, 3], [2, 3]]) g.set(x + a, y + b, c); }
  if (L.beard === 'goatee') { g.rect(x + 1, y + 3, 3, 2, H); g.rect(x + 2, y + 5, 2, 1, H); }
  if (L.beard === 'full' || L.beard === 'long') { g.rect(x - 1, y + 2, 5, 3, H); g.rect(x - 1, y, 1, 3, H); g.rect(x, y + 5, 4, 1, H); g.set(x + 3, y + 2, dark(skin, .4)); }
  if (L.beard === 'long') { g.poly([[x, y + 5], [x + 4, y + 5], [x + 3, y + 11], [x + 2, y + 11]], H); g.line(x + 2, y + 4, x + 2, y + 9, HL, 1); }
  if (L.mustache !== 'none') {
    const m = L.beard === 'full' || L.beard === 'long' ? HL : H; g.rect(x + 1, y + 2, 4, 1, m);
    if (L.mustache === 'handlebar') { g.set(x + 5, y + 1, m); g.rect(x, y + 2, 1, 1, m); g.set(x, y + 1, m); }
    if (L.mustache === 'drooping') { g.rect(x + 4, y + 2, 1, 5, m); g.rect(x, y + 3, 1, 3, m); }
  }
  const A = L.hatC, AD = dark(A), AL = light(A, .45);
  if (L.hat === 'straw hat') {
    g.poly([[x - 9, y - 1], [x + 10, y - 1], [x + 1, y - 7]], A); g.line(x - 9, y - 1, x + 10, y - 1, AD, 1);
    g.line(x + 1, y - 7, x + 8, y - 2, AL, 1); g.line(x, y - 5, x - 3, y - 2, AD, 1);
  }
  if (L.hat === 'headband') { g.rect(x - 4, y - 2, 8, 2, A); g.set(x + 2, y - 2, AL); g.line(x - 4, y - 1, x - 10, y - 3, A, 2); g.line(x - 4, y, x - 9, y + 2, AD, 1); }
  if (L.hat === 'helmet') {
    g.ell(x, y - 3, 5, 3.6, A); g.rect(x - 5, y - 2, 11, 1, AD); g.poly([[x - 5, y - 1], [x - 2, y - 1], [x - 4, y + 4], [x - 8, y + 4]], AD); g.line(x - 6, y + 2, x - 3, y + 2, A, 1);
    g.line(x + 1, y - 6, x - 1, y - 3, AL, 1); g.line(x + 3, y - 4, x + 7, y - 10, '#f0c24e', 1); g.line(x + 2, y - 4, x + 1, y - 10, '#f0c24e', 1); g.rect(x + 2, y - 5, 2, 2, '#f0c24e');
  }
  if (L.hat === 'fox mask') { g.poly([[x, y - 3], [x + 4, y - 3], [x + 6, y + 2], [x + 2, y + 4], [x, y + 2]], '#f8f4f0'); g.rect(x - 1, y - 5, 3, 2, '#f8f4f0'); g.set(x - 1, y - 6, '#f8f4f0'); g.rect(x + 3, y - 5, 2, 2, '#f8f4f0'); g.set(x + 4, y - 6, '#f8f4f0'); g.set(x + 4, y - 5, A); g.set(x - 1, y - 5, A); g.rect(x + 2, y - 1, 2, 1, '#1b1420'); g.rect(x + 1, y + 1, 2, 1, A); g.set(x + 6, y + 2, '#1b1420'); g.line(x - 4, y - 1, x - 1, y - 1, A, 1); }
  if (!o.swordBack) sword();
  g.neck = [x - 3, y + 4];
  return g;
}

// ---- sword trails, 80x80, four frames. [start angle, end angle, how flat the swing looks]
// The second swing of a pair goes the other way: front cuts are mirrored, the others run backwards.
const SWEEP = { front: [-1.9, 1.25, 1.12], up: [.4, -2.75, 1.12], down: [2.75, -.1, 1.12], floor: [2.7, -.35, 2.7], duck: [-1.9, 1.1, 1.8] };
const hash = n => { const s = Math.sin(n * 127.1) * 43758.5; return s - Math.floor(s); };
function trail(L, i, flip, dir) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 80; const x = cv.getContext('2d'), ramp = TRAILS[L.slashC];
  let [a0, a1, flat] = SWEEP[dir]; if (flip) [a0, a1] = dir === 'front' || dir === 'duck' ? [-a0, -a1] : [a1, a0];
  const head = Math.min(1, (i + 1) / 3), tail = Math.max(0, (i - 1) / 3), lift = flat > 2 ? 2.1 : 1; // a flat swing is drawn thinner
  const col = (n, a) => ramp ? ramp[n] : n ? `hsl(${Math.round((a - a0) * 110 / 12) * 12} 100% ${n === 1 ? 74 : 58}%)` : '#ffffff';
  const dot = (px, py, n, a) => { x.fillStyle = typeof n === 'string' ? n : col(n, a); x.fillRect(px, py, 1, 1); };
  for (let py = 0; py < 80; py++) for (let px = 0; px < 80; px++) {
    const dx = px - 34, dy = py - 40, r = Math.hypot(dx, dy * flat), a = Math.atan2(dy * (flat > 2 ? flat : 1), dx), at = (a - a0) / (a1 - a0);
    if (at < tail || at > head || (i === 3 && (px + py) % 2)) continue;
    const t = (at - tail) / (head - tail), taper = t * Math.sqrt(1 - t * .55) * lift;
    const band = (R, w) => { if (r <= R && r >= R - w) dot(px, py, r > R - 1.5 ? 0 : r > R - 1 - w * .55 ? 1 : 2, a); };
    if (L.slash === 'crescent') band(37, 13 * taper);
    if (L.slash === 'twin') { band(38, 7 * taper); band(26, 6 * taper); }
    if (L.slash === 'flame') { const R = 35 + Math.sin(a * 13 + i * 2) * 2 + Math.sin(a * 31 - i) * 2, w = (17 + Math.sin(a * 23 + i * 3) * 4) * taper; if (r <= R && r >= R - w) dot(px, py, r > R - w * .3 ? 2 : r > R - w * .65 ? 1 : 0, a); }
    if (L.slash === 'lightning') for (const [R, amp, f, s] of [[33, 5, 5.2, 1], [25, 4, 7.1, .6]]) { const u = ((a * f / 3 + i * .37 + s) % 1 + 1) % 1, d = Math.abs(r - R - (Math.abs(u - .5) * 4 - 1) * amp) / s; if (t < .12) continue; if (d < 1.4) dot(px, py, 0, a); else if (d < 2.7) dot(px, py, 1, a); else if (d < 4.2) dot(px, py, 2, a); }
    if (L.slash === 'ink') { const w = 16 * taper; if (r <= 37 && r >= 37 - w && hash(Math.floor(r)) > (1 - t) * .75) dot(px, py, r > 35.4 ? 1 : r < 38.6 - w ? 2 : '#15101f', a); }
    if (L.slash === 'petals' && r < 37.5 && r > 36.2) dot(px, py, 1, a);
  }
  if (L.slash === 'petals') for (let k = 0; k < 22; k++) {
    const at = k / 21, a = a0 + (a1 - a0) * at; if (at < tail || at > head) continue;
    const r = 24 + hash(k + 3) * 13, px = Math.round(34 + Math.cos(a) * r), py = Math.round(40 + Math.sin(a) * r / flat), s = i === 3 ? 1 : 0;
    x.fillStyle = col(2, a); x.fillRect(px - 2, py - 1, 5 - s, 3 - s); x.fillRect(px - 1, py - 2, 3 - s, 5 - s); x.fillStyle = col(1, a); x.fillRect(px - 1, py - 1, 3 - s, 2); x.fillStyle = col(0, a); x.fillRect(px, py - 1, 1, 1);
  }
  return cv;
}

export function buildHero(L, S = {}) {
  const neck = {};
  const make = (name, list) => { S[name] = list.map(g => g.canvas()); neck[name] = list.map(g => g.neck); };
  const sam = o => { const g = hero(o, L), n = g.neck; g.finish(); g.neck = n; return g; };
  const run = { hand: [-3, 7], sword: 2.75 };
  make('run', [...Array(8)].map((_, i) => { const p = i / 8; return sam({ ...run, bob: [0, 1, 0, -1][i % 4], lean: 4, legs: LEG(p, 8, 6), hand: [-3 + Math.sin(p * 6.28) * 2, 7] }); }));
  make('up', [sam({ ...run, lean: 2, legs: [[4, 5], [-5, 1]], sword: 2.4 }), sam({ ...run, lean: 2, legs: [[5, 6], [-6, 2]], sword: 2.3 })]);
  make('fall', [sam({ hand: [-6, 0], sword: 3.6, lean: 2, legs: [[5, 3], [-5, 5]] }), sam({ hand: [-6, -1], sword: 3.7, lean: 2, legs: [[5, 2], [-6, 5]] })]);
  const tuck = sam({ hand: [2, 7], sword: .7, lean: 5, fold: 3, legs: [[5, 8], [0, 7]] });
  make('spin', [...Array(8)].map((_, i) => tuck.rotate(i / 8 * Math.PI * 2)));
  make('roll', [...Array(3)].map((_, i) => sam({ hand: [-5, 4], sword: 3.05, lean: 9, fold: 4, crouch: 6, legs: [[11, i % 2], [-6, 0]] })));
  make('dive', [0, 1].map(i => sam({ hand: [6, 5], sword: 1.0 + i * .04, lean: 7, fold: 2, crouch: -4, legs: [[-6, 9 + i], [-10, 7 - i]] })));
  const down = [[-6, -5, -2.3], [5, -3, -.7], [8, 3, .35], [5, 8, 1.2]], up = [[-4, 8, 2.4], [6, 7, .8], [8, 1, -.3], [3, -5, -1.4]];
  for (const [n, set] of [['slashA', down], ['slashB', up]]) {
    make(n, set.map((s, i) => sam({ hand: [s[0], s[1]], sword: s[2], lean: 5 + (i > 0 ? 2 : 0), legs: LEG((i * 2 + 1) / 8, 9, 5), swordBack: i === 0 })));
    make(n + 'Air', set.map((s, i) => sam({ hand: [s[0], s[1]], sword: s[2], lean: 4, legs: [[6, 5], [-6, 3]], swordBack: i === 0 })));
  }
  // high and low cuts, and every cut again from a crouch, which stays as low as a roll
  const high = [[7, 1, .3], [6, -5, -.75], [1, -8, -1.5], [-5, -5, -2.4]], low = [[-7, 7, 2.6], [-1, 10, 1.9], [6, 9, .8], [9, 5, .05]];
  const crouch = { lean: 8, fold: 4, crouch: 5 };
  for (const [n, set] of [['cutUp', high], ['cutDown', low]]) {
    const back = i => n === 'cutUp' ? i === 3 : i === 0;
    make(n, set.map((s, i) => sam({ hand: [s[0], s[1]], sword: s[2], ...(n === 'cutUp' ? { lean: 2 } : { lean: 7, crouch: 2 }), legs: n === 'cutUp' ? LEG((i * 2 + 1) / 8, 9, 5) : [[10, 0], [-9, i % 2]], swordBack: back(i) })));
    make(n + 'Air', set.map((s, i) => sam({ hand: [s[0], s[1]], sword: s[2], lean: n === 'cutUp' ? 2 : 6, legs: [[6, 6], [-6, 4]], swordBack: back(i) })));
  }
  for (const [n, set] of [['slashALow', down], ['slashBLow', up], ['cutUpLow', high], ['cutDownLow', low]]) make(n, set.map((s, i) => sam({ ...crouch, hand: [s[0], Math.min(s[1], 3)], sword: s[2], legs: [[11, i % 2], [-7, 0]], swordBack: i === (n === 'cutUpLow' ? 3 : 0) })));
  make('glide', [0, 1].map(i => sam({ hand: [-6, 1 + i], sword: 3.1, lean: 8, fold: 2, crouch: -3, legs: [[-6, 6 + i], [-11, 8 - i]] })));
  make('hurt', [sam({ hand: [-7, -3], sword: 4.2, lean: -4, legs: [[7, 4], [-1, 2]] })]);
  S.neck = neck; return buildTrail(L, S);
}
// trails are drawn the first time they are needed, except the front ones
export function buildTrail(L, S) {
  const kept = {}; S.arc = (dir, flip, i) => kept[dir + flip + i] ||= trail(L, i, flip, dir);
  for (const flip of [0, 1]) for (let i = 0; i < 4; i++) S.arc('front', flip, i); return S;
}
