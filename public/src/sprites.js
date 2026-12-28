// Pixel-art sprites, drawn in code from posed limbs so animation frames are cheap.
const OUT = '#15101f';
export class Grid {
  constructor(w = 56, h = 56) { this.w = w; this.h = h; this.d = new Array(w * h).fill(null); }
  set(x, y, c) { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.d[y * this.w + x] = c; }
  get(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h ? this.d[y * this.w + x] : null; }
  rect(x, y, w, h, c) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c); }
  line(x0, y0, x1, y1, c, w = 1) {
    const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1) * 1.5);
    for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n; if (w === 1) this.set(x, y, c); else this.rect(Math.round(x - (w - 1) / 2), Math.round(y - (w - 1) / 2), w, w, c); }
  }
  ell(cx, cy, rx, ry, c) { for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) this.set(x, y, c); }
  poly(pts, c) {
    const ys = pts.map(p => p[1]);
    for (let y = Math.floor(Math.min(...ys)); y <= Math.max(...ys); y++) for (let x = 0; x < this.w; x++) {
      let inside = false;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [xi, yi] = pts[i], [xj, yj] = pts[j]; if ((yi > y + .01) !== (yj > y + .01) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside; }
      if (inside) this.set(x, y, c);
    }
    for (let i = 0; i < pts.length; i++) this.line(...pts[i], ...pts[(i + 1) % pts.length], c);
  }
  limb(a, b, l, c, w, bend) { // two-bone limb
    let dx = b[0] - a[0], dy = b[1] - a[1]; const d = Math.min(Math.hypot(dx, dy), l * 2 - .01) || .01;
    const m = Math.sqrt(l * l - d * d / 4) * bend, k = [a[0] + dx / 2 - dy / d * m, a[1] + dy / 2 + dx / d * m];
    this.line(...a, ...k, c, w); this.line(...k, ...b, c, w); return k;
  }
  finish(rim = '#ffd9a0') { // rim light on the sun side, then a dark outline
    const src = this.d.slice(), g = (x, y) => x >= 0 && y >= 0 && x < this.w && y < this.h ? src[y * this.w + x] : null;
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      if (g(x, y)) { if (!g(x + 1, y) && g(x - 1, y)) this.set(x, y, mix(g(x, y), rim, .42)); }
      else if (g(x - 1, y) || g(x + 1, y) || g(x, y - 1) || g(x, y + 1)) this.set(x, y, OUT);
    }
    return this;
  }
  rotate(a) { const o = new Grid(this.w, this.h), c = Math.cos(a), s = Math.sin(a), cx = this.w / 2, cy = this.h - 24; for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) { const dx = x - cx, dy = y - cy, v = this.get(Math.round(cx + dx * c + dy * s), Math.round(cy - dx * s + dy * c)); if (v) o.set(x, y, v); } return o; }
  flip() { const o = new Grid(this.w, this.h); for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) o.d[y * this.w + this.w - 1 - x] = this.d[y * this.w + x]; return o; }
  canvas() {
    const c = document.createElement('canvas'); c.width = this.w; c.height = this.h; const x = c.getContext('2d');
    this.d.forEach((v, i) => { if (v) { x.fillStyle = v; x.fillRect(i % this.w, Math.floor(i / this.w), 1, 1); } }); return c;
  }
}
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
export function mix(a, b, t) { const A = hex(a), B = hex(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); }

// All sprites: 56x56, feet at y=50, centre x=28, drawn facing right. The samurai is in hero.js.
export const FY = 50, CX = 28;

function soldier(o) { // shared body for the enemies
  const g = new Grid(), C = o.c, bob = o.bob || 0, hip = [CX, FY - 10 + bob], sh = [CX + (o.lean || 0), hip[1] - 9];
  o.behind?.(g, sh, hip);
  const b = [CX + o.legs[1][0], FY - 1 - o.legs[1][1]], f = [CX + o.legs[0][0], FY - 1 - o.legs[0][1]];
  g.limb(hip, b, 6, C.pantD, 4, -1); g.rect(b[0] - 1, b[1], 4, 2, '#1d1a2a');
  g.limb(hip, f, 6, C.pant, 4, -1); g.rect(f[0] - 1, f[1], 4, 2, '#2a2030');
  g.poly([[hip[0] - 4, hip[1] + 1], [hip[0] + 4, hip[1] + 1], [sh[0] + 4, sh[1]], [sh[0] - 4, sh[1]]], C.body);
  for (let i = 0; i < 3; i++) g.line(hip[0] - 3, hip[1] - 1 - i * 3, hip[0] + 4, hip[1] - 1 - i * 3, C.bodyD, 1);
  const hd = [sh[0] + 1, sh[1] - 5];
  g.ell(hd[0], hd[1], 3.5, 3.5, o.mask || '#dba27c'); g.rect(hd[0] - 4, hd[1] - 2, 3, 5, '#1b1420'); g.rect(hd[0] + 1, hd[1] - 1, 3, 1, o.eye || '#1b1420');
  o.hat(g, hd); o.front(g, sh, hip); return g;
}
export const LEG = (p, r = 6, l = 4) => { const a = p * Math.PI * 2; return [[Math.cos(a) * r, Math.max(0, -Math.sin(a)) * l], [-Math.cos(a) * r, Math.max(0, Math.sin(a)) * l]]; };

const jingasa = (g, h) => { g.poly([[h[0] - 7, h[1] - 1], [h[0] + 8, h[1] - 1], [h[0], h[1] - 6]], '#4b5266'); g.line(h[0], h[1] - 6, h[0] + 6, h[1] - 2, '#8792ad'); g.set(h[0], h[1] - 3, '#e84a4a'); };
function gunner(aim, i) {
  return soldier({
    c: { body: '#8a3038', bodyD: '#5c1f2c', pant: '#4a4038', pantD: '#332b28' }, bob: i, legs: [[5, 0], [-4, 0]], hat: jingasa,
    front: (g, s) => { const y = s[1] + (aim ? 2 : 5), t = aim ? 0 : 4; g.line(s[0] - 3, y, s[0] + 6, y + t * .4, '#7a4a26', 3); g.line(s[0] + 4, y - 1 + t * .4, s[0] + 17, y - 1 + t, '#59627a', 2); g.limb([s[0], s[1] + 2], [s[0] + 7, y + 1], 5, '#a8434b', 2, 1); if (aim) { g.set(s[0] + 18, y - 1, '#ffef9a'); g.set(s[0] + 18, y - 2, '#ff9a3a'); } },
  });
}
function ronin(p, up) {
  return soldier({
    c: { body: '#57386e', bodyD: '#3d2650', pant: '#2d2a3a', pantD: '#201d2b' }, bob: Math.round(Math.abs(Math.sin(p * 12.56))) * -1, lean: 3, legs: LEG(p, 7, 5), mask: '#c8322e', eye: '#ffe07a',
    hat: (g, h) => { g.rect(h[0] - 4, h[1] - 5, 7, 3, '#1b1420'); g.line(h[0] - 3, h[1] - 6, h[0] - 7, h[1] - 9, '#1b1420', 2); g.line(h[0] + 3, h[1] - 3, h[0] + 6, h[1] - 7, '#f1ead8'); g.set(h[0] + 3, h[1] + 2, '#fff'); },
    front: (g, s) => { const a = up ? -1.9 : -.75, h = [s[0] + 5, s[1] - (up ? 2 : -2)]; g.limb([s[0], s[1] + 1], h, 5, '#7a529a', 3, 1); g.line(h[0], h[1], h[0] + Math.cos(a) * 17, h[1] + Math.sin(a) * 17, '#f3e3ea'); g.line(h[0] + 1, h[1], h[0] + 1 + Math.cos(a) * 13, h[1] + Math.sin(a) * 13, '#b78ca8'); g.rect(h[0] - 1, h[1] - 1, 3, 2, '#d9a94e'); },
  });
}
function shield(i) {
  return soldier({
    c: { body: '#3e6a55', bodyD: '#294a3e', pant: '#3a3a44', pantD: '#292932' }, bob: i, legs: [[3, 0], [-6, 0]], hat: jingasa,
    behind: (g, s) => { g.line(s[0] - 8, s[1] + 14, s[0] + 6, s[1] - 20, '#8a5a30', 1); g.line(s[0] + 6, s[1] - 20, s[0] + 8, s[1] - 25, '#e6eef8', 2); },
    front: (g, s) => { const x = s[0] + 5, y = s[1] - 5; g.rect(x, y, 6, 26, '#9a6a38'); g.rect(x, y, 1, 26, '#6e4824'); g.rect(x + 5, y, 1, 26, '#c8934f'); g.rect(x, y + 4, 6, 2, '#4b5266'); g.rect(x, y + 20, 6, 2, '#4b5266'); g.ell(x + 2.5, y + 12.5, 2.5, 3.5, '#d8374a'); g.set(x + 2, y + 12, '#fff'); },
  });
}
function cannon(k) {
  const g = new Grid(), r = k * 3;
  g.poly([[CX - 13, FY - 5], [CX + 6, FY - 9], [CX + 6, FY - 5], [CX - 13, FY - 1]], '#7a4a26');
  g.line(CX - 9 - r, FY - 13, CX + 15 - r, FY - 9, '#3b4256', 7); g.line(CX - 8 - r, FY - 15, CX + 14 - r, FY - 11, '#76829e', 2);
  for (const d of [-7, 3, 14]) g.line(CX + d - r, FY - 16 + (d + 7) * .18, CX + d - r - 1, FY - 9 + (d + 7) * .18, '#c79a3e', 2);
  g.line(CX - 12 - r, FY - 16, CX - 14 - r, FY - 20, '#e8d9b0'); if (k > .5) g.rect(CX - 15 - r, FY - 22, 2, 2, '#ffb03a');
  g.ell(CX, FY - 5, 6, 6, '#8a5a30'); g.ell(CX, FY - 5, 4, 4, '#4a2e1c'); g.line(CX - 5, FY - 5, CX + 5, FY - 5, '#b07a42'); g.line(CX, FY - 10, CX, FY, '#b07a42'); g.rect(CX - 1, FY - 6, 2, 2, '#e0b050');
  return g;
}
function kite(i, wind) {
  const g = new Grid(), y = FY - 14;
  g.poly([[CX, y - 20], [CX + 17, y - 6 + i], [CX, y + 9], [CX - 17, y - 6 - i]], '#e9e0cc');
  g.poly([[CX, y - 20], [CX + 17, y - 6 + i], [CX, y - 6]], '#d8374a'); g.poly([[CX, y + 9], [CX - 17, y - 6 - i], [CX, y - 6]], '#b92b40');
  g.line(CX, y - 20, CX, y + 9, '#6e4824'); g.line(CX - 17, y - 6 - i, CX + 17, y - 6 + i, '#6e4824');
  g.line(CX - 4, y + 8, CX - 9 - i, y + 16, '#d8374a', 2); g.line(CX - 9 - i, y + 16, CX - 6 + i, y + 21, '#e9e0cc', 2);
  g.limb([CX, y + 4], [CX - 4, y + 12], 5, '#2b2838', 3, -1); g.limb([CX, y + 4], [CX + 4, y + 11], 5, '#2b2838', 3, -1);
  g.rect(CX - 3, y - 5, 7, 10, '#343048'); g.ell(CX + 1, y - 8, 3.6, 3.6, '#2b2838'); g.rect(CX, y - 9, 4, 2, '#e9b48a'); g.set(CX + 3, y - 9, '#1b1420');
  g.line(CX - 2, y - 3, CX - 11, y - 6, '#343048', 2); g.line(CX + 2, y - 3, CX + (wind ? 9 : 11), y - (wind ? 12 : 6), '#343048', 2);
  if (wind) { g.line(CX + 9, y - 13, CX + 12, y - 17, '#eaf4ff', 2); }
  return g;
}

const NJ = { body: '#1f6f78', bodyD: '#164e58', pant: '#232a44', pantD: '#1a2036' };
const hood = (g, h) => { g.ell(h[0], h[1], 4, 4, '#1f2440'); g.rect(h[0], h[1] - 1, 5, 2, '#f0c09a'); g.rect(h[0] + 2, h[1] - 1, 2, 1, '#ff2a6a'); g.rect(h[0] - 4, h[1] - 3, 8, 2, '#ff3d8b'); g.line(h[0] - 4, h[1] - 2, h[0] - 11, h[1] - 4, '#ff3d8b', 2); g.line(h[0] - 4, h[1] - 1, h[0] - 9, h[1] + 2, '#c42468', 1); };
function ninja(o) {
  return soldier({ c: NJ, mask: '#1f2440', hat: hood, ...o, front: (g, s) => { for (const [hx, hy, a] of o.blades) { const h = [s[0] + hx, s[1] + hy]; g.limb([s[0], s[1] + 1], h, 5, '#2f94a0', 3, 1); g.line(h[0], h[1], h[0] + Math.cos(a) * 12, h[1] + Math.sin(a) * 12, '#f2fbff', 2); g.rect(h[0] - 1, h[1] - 1, 2, 2, '#ffd24a'); } } });
}
function ninjaLow(i) { // flat out along the ground, blade first
  const g = new Grid(), y = FY - 6;
  g.line(CX - 4, y, CX - 13, y + 1 - i, NJ.pant, 4); g.line(CX - 13, y + 1 - i, CX - 21, y - 1 + i, NJ.pantD, 3);
  g.line(CX - 4, y, CX + 5, y - 2, NJ.body, 7); g.line(CX - 3, y + 2, CX + 4, y + 1, NJ.bodyD, 2);
  g.line(CX + 6, y, CX + 13, y + 1, '#2f94a0', 3); hood(g, [CX + 8, y - 5]);
  g.line(CX + 13, y + 1, CX + 26, y + 2, '#f2fbff', 2); g.rect(CX + 12, y, 2, 3, '#ffd24a'); return g;
}

// ---- food, 24x24 and centred
const FOOD = {
  apple(g) { g.ell(9, 13, 5, 6, '#e0334a'); g.ell(14, 13, 5, 6, '#c92440'); g.rect(6, 9, 2, 4, '#ff9aa4'); g.line(11, 8, 13, 4, '#7a4a26', 2); g.ell(16, 5, 2.6, 1.6, '#5fd05a'); },
  peach(g) { g.ell(11.5, 13, 7, 6.4, '#ffb09a'); g.ell(14, 14, 4.5, 5, '#ff8a92'); g.line(12, 7, 11, 17, '#e0607a'); g.rect(6, 10, 2, 3, '#ffe2d0'); g.ell(8, 5, 3, 1.6, '#5fd05a'); g.ell(15, 5, 3, 1.6, '#3fa850'); },
  melon(g) { for (let y = 0; y < 11; y++) for (let x = -10; x <= 10; x++) { const r = Math.hypot(x, y); if (r <= 10.4) g.set(11.5 + x, 7 + y, r > 9 ? '#2f9a4a' : r > 7.8 ? '#d8f5b0' : '#f2465a'); } for (const [x, y] of [[6, 9], [11, 9], [16, 9], [8, 12], [14, 12], [11, 14]]) g.rect(x, y, 1, 2, '#2a1420'); },
  onigiri(g) { g.poly([[11, 4], [12, 4], [20, 18], [3, 18]], '#fffaf0'); g.line(4, 18, 19, 18, '#d8d4dc'); g.rect(8, 13, 8, 6, '#24402e'); g.rect(9, 13, 1, 6, '#3d6248'); },
  dango(g) { g.line(4, 20, 20, 4, '#c8934f', 2); for (const [x, y, a, b] of [[8, 16, '#8fd06a', '#c8f0a0'], [12, 12, '#fff6e4', '#ffffff'], [16, 8, '#ff9ab8', '#ffd0de']]) { g.ell(x, y, 3.4, 3.4, a); g.rect(x - 2, y - 2, 2, 1, b); } },
  sushi(g) { g.ell(11.5, 15, 8.5, 3.6, '#fffaf0'); g.ell(11.5, 10.5, 9.5, 3.6, '#ff8a4a'); for (const x of [6, 10, 14, 18]) g.line(x, 8, x - 2, 13, '#ffd0a8'); g.rect(10, 7, 4, 11, '#24402e'); },
};

// ---- power foods, 24x24: wings, endless air jumps, cutting waves, smoke
export const POWER = {
  wings: { name: 'DRAGON FRUIT', word: 'WINGS!', tip: 'SWIPE UP OR DOWN TO FLY', key: 'UP AND DOWN KEYS FLY', col: '#ff5ab8', col2: '#ffe08a' },
  cloud: { name: 'CLOUD CANDY', word: 'CLOUD STEPS!', tip: 'JUMP IN THE AIR AGAIN AND AGAIN', col: '#6ad4ff', col2: '#ffffff' },
  waves: { name: 'FIRE RAMEN', word: 'BLADE WAVES!', tip: 'EVERY SLASH SHOOTS A WAVE', col: '#ff8a2a', col2: '#fff0a0' },
  smoke: { name: 'SMOKE DUMPLING', word: 'SMOKE!', tip: 'UNSEEN AND UNTOUCHABLE - STRIKE!', col: '#a878ff', col2: '#e8dcff' },
};
const TREAT = {
  wings(g) { for (const [a, b, c, d] of [[5, 9, 1, 5], [4, 14, 0, 14], [18, 9, 22, 5], [19, 14, 23, 14], [8, 5, 6, 0], [15, 5, 17, 0]]) g.line(a, b, c, d, '#8fe04a', 2); g.ell(11.5, 13, 8.5, 9, '#ff3f9a'); g.ell(12, 14, 6, 6.6, '#fff4fa'); for (const [x, y] of [[9, 11], [13, 10], [15, 14], [11, 14], [8, 16], [13, 18]]) g.rect(x, y, 1, 1, '#2a1420'); },
  cloud(g) { g.line(11, 14, 11, 23, '#e8c890', 2); for (const [x, y, r, c] of [[7, 11, 5, '#8adcff'], [16, 11, 5, '#ffb0dc'], [11.5, 7, 6, '#ffffff'], [11.5, 13, 5, '#d4f2ff']]) g.ell(x, y, r, r, c); g.rect(8, 4, 4, 1, '#ffffff'); },
  waves(g) { g.line(15, 1, 10, 11, '#e8c890', 1); g.line(19, 2, 13, 11, '#e8c890', 1); g.ell(11.5, 11, 10, 3.6, '#ffb020'); g.ell(11.5, 11, 8, 2.4, '#ff6a1a'); for (const x of [5, 9, 13]) g.line(x, 11, x + 4, 11, '#fff0a0'); g.poly([[1, 12], [22, 12], [17, 21], [6, 21]], '#e02a2a'); g.line(3, 14, 20, 14, '#ffd24a'); g.rect(8, 21, 8, 2, '#a01a20'); g.ell(6, 9, 2, 1.6, '#fffaf0'); },
  smoke(g) { g.ell(11.5, 15, 9.5, 7, '#8a5ae0'); g.ell(11.5, 14, 8, 5.6, '#b48aff'); for (const x of [6, 9, 12, 15, 17]) g.line(11.5, 7, x, 13, '#6a3ac0'); g.ell(11.5, 7, 2, 2, '#8a5ae0'); g.rect(8, 15, 2, 2, '#1b1030'); g.rect(14, 15, 2, 2, '#1b1030'); g.line(9, 3, 11, 0, '#e8dcff', 2); g.line(15, 4, 17, 1, '#e8dcff', 2); },
};

// ---- bonus gems, 20x20: every kind has its own shape as well as its own colour
export const GEM_COL = { jade: '#38d880', sapphire: '#3f8cff', amethyst: '#a85cff', ruby: '#ff3050', diamond: '#a8f0ff', star: '#ffc830' };
const ring = (n, r, turn = 0, r2 = r) => [...Array(n)].map((_, i) => { const a = turn + i / n * 6.28318, d = i % 2 ? r2 : r; return [9.5 + Math.cos(a) * d, 9.5 + Math.sin(a) * d]; });
const GEM = {
  jade(g, c) { g.ell(9.5, 9.5, 7, 7, c); g.ell(9.5, 9.5, 5, 5, mix(c, '#0a3020', .3)); g.ell(9.5, 9.5, 3, 3, mix(c, '#ffffff', .35)); },
  sapphire(g, c) { g.poly([[9.5, 1], [16, 9.5], [9.5, 18], [3, 9.5]], c); g.poly([[9.5, 1], [9.5, 18], [3, 9.5]], mix(c, '#ffffff', .3)); g.line(3, 9, 16, 9, mix(c, '#0a1040', .35)); },
  amethyst(g, c) { g.poly(ring(6, 8), c); g.poly(ring(6, 4.5), mix(c, '#ffffff', .35)); g.line(5, 14, 14, 14, mix(c, '#200840', .35)); },
  ruby(g, c) { g.poly(ring(8, 8, .3927), c); g.rect(6, 6, 8, 8, mix(c, '#ffffff', .3)); g.rect(8, 8, 6, 6, mix(c, '#400010', .25)); },
  diamond(g, c) { g.poly([[5, 3], [14, 3], [18, 8], [9.5, 18], [1, 8]], c); g.poly([[7, 8], [12, 8], [9.5, 17]], '#ffffff'); g.line(1, 8, 18, 8, mix(c, '#2060a0', .4)); g.line(6, 4, 8, 8, '#ffffff'); },
  star(g, c) { g.poly(ring(10, 9, -1.5708, 4), c); g.ell(9.5, 9.5, 2.5, 2.5, '#fff6c0'); },
};

export function buildSprites() {
  const S = {};
  const foe = (name, list) => { S[name] = list.map(g => g.finish('#ffc48a').flip().canvas()); };
  foe('gunner', [gunner(0, 0), gunner(0, 1), gunner(1, 0)]);
  foe('ronin', [...Array(6)].map((_, i) => ronin(i / 6, i % 6 > 2)));
  foe('shield', [shield(0), shield(1)]);
  foe('cannon', [cannon(0), cannon(1)]);
  foe('kite', [kite(-1), kite(1), kite(0, 1)]);
  const foeN = (name, list) => { S[name] = list.map(g => g.finish('#ff9ad8').flip().canvas()); };
  foeN('ninja', [...Array(6)].map((_, i) => ninja({ bob: -Math.round(Math.abs(Math.sin(i / 6 * 12.56))), lean: 6, legs: LEG(i / 6, 9, 5), blades: [[-7, 2, 3.5], [-6, 5, 2.9]] })));
  foeN('ninjaWind', [0, 1].map(i => ninja({ bob: 4 + i, lean: 3, legs: [[7, 0], [-7, 0]], blades: [[6, 4, -.9], [-6, 3, 3.8]] })));
  foeN('ninjaLeap', [0, 1].map(i => ninja({ lean: 5, legs: [[6, 8 + i], [-7, 5]], blades: [[7, 0, .75], [6, 4, .95]] })));
  foeN('ninjaLow', [ninjaLow(0), ninjaLow(1)]);
  S.food = {}; for (const k in FOOD) { const g = new Grid(24, 24); FOOD[k](g); S.food[k] = g.finish('#ffffff').canvas(); }
  S.treat = {}; for (const k in TREAT) { const g = new Grid(24, 24); TREAT[k](g); S.treat[k] = g.finish('#ffffff').canvas(); }
  S.gem = {}; for (const k in GEM) { const g = new Grid(20, 20); GEM[k](g, GEM_COL[k]); g.set(6, 6, '#ffffff'); S.gem[k] = g.finish('#ffffff').canvas(); }
  return S;
}

// ---- 3x5 pixel font
const F = { A: '25755', B: '65656', C: '34443', D: '65556', E: '74647', F: '74644', G: '34553', H: '55755', I: '72227', J: '11152', K: '55655', L: '44447', M: '57755', N: '65555', O: '25552', P: '65644', Q: '25563', R: '65655', S: '34216', T: '72222', U: '55557', V: '55552', W: '55575', X: '55255', Y: '55222', Z: '71247', 0: '75557', 1: '26227', 2: '61247', 3: '61216', 4: '55711', 5: '74616', 6: '34757', 7: '71122', 8: '75757', 9: '75716', '!': '22202', '.': '00002', ',': '00024', ':': '02020', '-': '00700', '=': '07070', '+': '02720', '/': '11244', "'": '22000', '?': '61202', '%': '51245', '#': '57575', '<': '12421', '>': '42124' };
// the same font as an SVG path, for the menus
export function glyphPath(s) { let d = ''; [...String(s).toUpperCase()].forEach((ch, i) => { const g = F[ch]; if (g) for (let r = 0; r < 5; r++) for (let b = 0; b < 3; b++) if (+g[r] & (4 >> b)) d += `M${i * 4 + b} ${r}h1v1h-1z`; }); return d; }
export function textW(s, k = 1) { return (s.length * 4 - 1) * k; }
export function text(c, s, x, y, col = '#fff', k = 1, align = 0, out = OUT) {
  s = String(s).toUpperCase(); x = Math.round(x - textW(s, k) * align); y = Math.round(y);
  const pass = (ox, oy, color) => { c.fillStyle = color; for (let i = 0; i < s.length; i++) { const g = F[s[i]]; if (!g) continue; for (let r = 0; r < 5; r++) for (let b = 0; b < 3; b++) if (+g[r] & (4 >> b)) c.fillRect(x + (i * 4 + b) * k + ox, y + r * k + oy, k, k); } };
  if (out) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1]]) pass(a, b, out);
  pass(0, 0, col);
}

// ---- colourful extras: comic bursts and the big candy digits
const cache = new Map();
const keep = (k, make) => { let v = cache.get(k); if (!v) { if (cache.size > 700) cache.clear(); cache.set(k, v = make()); } return v; };
export const hue = (h, s = 95, l = 60) => `hsl(${((Math.round(h / 12) * 12) % 360 + 360) % 360} ${s}% ${l}%)`;
// spiky comic burst, r in pixels
export function burstShape(r, spikes, turn, fill, rim, ry = r) {
  r = Math.round(r); ry = Math.round(ry); turn = Math.round(turn * 8) / 8;
  return keep(['b', r, ry, spikes, turn, fill, rim].join(), () => {
    const c = document.createElement('canvas'); c.width = r * 2 + 4; c.height = ry * 2 + 4; const x = c.getContext('2d');
    for (let j = 0; j < c.height; j++) for (let i = 0; i < c.width; i++) {
      const dx = (i - r - 1.5) / r, dy = (j - ry - 1.5) / ry, a = Math.atan2(dy, dx) + turn, d = Math.hypot(dx, dy), t = Math.abs(((a / 6.28318 * spikes) % 1 + 1) % 1 - .5) * 2, e = .74 + .26 * t;
      if (d > e) continue; const w = 1 / Math.min(r, ry); x.fillStyle = d > e - w * 1.6 ? '#15101f' : d > e - w * 3.6 ? rim : fill; x.fillRect(i, j, 1, 1);
    }
    return c;
  });
}
// one chunky glyph with a hue gradient, a glossy top and a dark rim
export function candy(ch, k, h, white) {
  h = Math.round(h / 12) * 12 % 360;
  return keep(['c', ch, k, h, white].join(), () => {
    const c = document.createElement('canvas'), g = F[ch]; c.width = 3 * k + 4; c.height = 5 * k + 5; const x = c.getContext('2d'); if (!g) return c;
    const on = (i, j) => i >= 0 && j >= 0 && i < 3 * k && j < 5 * k && +g[Math.floor(j / k)] & (4 >> Math.floor(i / k));
    x.fillStyle = '#15101f'; for (let j = 0; j < 5 * k; j++) for (let i = 0; i < 3 * k; i++) if (on(i, j)) x.fillRect(i, j, 5, 6);
    for (let j = 0; j < 5 * k; j++) for (let i = 0; i < 3 * k; i++) if (on(i, j)) {
      const top = !on(i, j - 1), left = !on(i - 1, j), low = !on(i, j + 1);
      x.fillStyle = white ? '#fff' : top || left ? hue(h, 100, 88) : low ? hue(h + 60, 90, 38) : `hsl(${(h + j / (5 * k) * 60) % 360} 96% ${66 - j / (5 * k) * 14}%)`; x.fillRect(i + 2, j + 2, 1, 1);
    }
    return c;
  });
}
export function candyText(c, s, cx, y, k, h, o = {}) {
  s = String(s); const w = (s.length * 3 + s.length - 1) * k, x = Math.round(cx - w / 2);
  [...s].forEach((ch, i) => c.drawImage(candy(ch, k, h + i * (o.step ?? 24), o.white), x + i * 4 * k - 2, Math.round(y + (o.wave ? o.wave(i) : 0)) - 2)); return w;
}
