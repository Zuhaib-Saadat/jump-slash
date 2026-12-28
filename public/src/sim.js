// Pure game rules: no drawing, no browser APIs. Runs in Node for the bot test.
import { Builder, CHUNKS, CEIL_Y, GEM_TIER } from './chunks.js';

export const STEP = 1 / 120;
export const P = {
  G: 950, JUMP: 312, JUMP2: 282, H: 24, HW: 5, ROLL_H: 11,
  SPEED0: 150, SPEED1: 190, HOT: 0.074, HP: 3, // each heat level runs 7.4% faster, 260 at most
  SLASH: 0.24, SLASH_CD: 0.30, ROLL: 0.46, ROLL_MAX: 0.8,
};

export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
// Food gives a green heart on top of the red ones; it is lost first and fades by itself.
export const FOODS = ['apple', 'peach', 'melon', 'onigiri', 'dango', 'sushi'];
export const GREEN = { TIME: 15, MAX: 3 };
// Points lost for running into the level itself. Enemies and what they fire cost a heart only.
export const COST = { spikes: 150, beam: 150, pit: 200, rocket: 150, shell: 150 };
// Bonus gems. A gem is worth its points times the multiplier at the moment it is caught.
export const GEMS = {
  jade: { pts: 300 }, sapphire: { pts: 400 }, amethyst: { pts: 500 }, ruby: { pts: 600 }, diamond: { pts: 1000 }, // one per heat level
  star: { pts: 500 }, // every 10 enemies in a row
};
export const HEATS = ['CALM', 'WARM', 'HOT', 'FIERCE', 'INFERNO', 'DEMON'];
export const heatOf = mult => Math.floor(mult / 2);
// Power foods. Beating enemies fills a meter, faster on a high multiplier; a full meter puts one on the track.
// While a power lasts, enemies you leave alone do not end the streak. Getting hit still does.
export const POWERS = { wings: { secs: 7 }, cloud: { secs: 10 }, waves: { secs: 10 }, smoke: { secs: 6 } };
export const METER = 16, FLY = { LO: 12, HI: 84, H: 16 };
// What each slice reaches, from the samurai's feet: [back, front, down, up]. All three cut a standing enemy.
export const CUT = { front: [-4, 36, -8, 36], up: [-24, 32, 8, 64], down: [-14, 40, -34, 24] };
const over = (a0, a1, b0, b1) => a0 < b1 && b0 < a1;

export const FOES = {
  gunner: { hw: 7, h: 24, pts: 100 }, ronin: { hw: 7, h: 25, pts: 100 },
  kite: { hw: 11, h: 18, pts: 150 }, cannon: { hw: 12, h: 18, pts: 200 }, shield: { hw: 8, h: 25, pts: 200 },
  ninja: { hw: 7, h: 24, pts: 300 },
};

export class Sim {
  // opts.only: repeat one chunk (used by tests and practice)
  constructor(seed = 1, opts = {}) {
    this.rand = rng(seed); this.opts = opts;
    this.solids = []; this.ceils = []; this.spikes = []; this.beams = [];
    this.foes = []; this.shots = []; this.triggers = []; this.coins = []; this.hearts = []; this.foods = []; this.gems = []; this.due = []; this.gemCount = 0;
    this.powers = []; this.waves = []; this.meter = 0; this.powerOut = false; this.lastPower = '';
    this.zones = [{ x: -1e9, len: 1, v: P.SPEED0 }]; this.gap = 100;
    this.events = []; this.t = 0; this.id = 0; this.lastChunk = '';
    this.p = {
      x: 0, y: 0, vy: 0, ground: true, air: 1, coyote: 0, buf: 0, slash: 0, slashCd: 0, combo: 0,
      dive: false, roll: 0, rollT: 0, burst: 0, inv: 0, hp: opts.hp || P.HP, green: [], dead: false, spin: 0, swing: 0, held: false,
      dir: 'front', power: '', powerT: 0, fly: 0, grace: 0,
    };
    this.score = 0; this.kills = 0; this.coinCount = 0; this.chain = 0; this.bestChain = 0; this.missed = 0;
    this.genX = -300;
    this.addGround(-300, 260); this.genX = 260;
    this.sinceHeart = 0; this.sinceFood = 2;
    this.generate();
  }
  get dist() { return Math.max(0, Math.floor(this.p.x / 16)); }
  // Every piece is laid out for one speed, so speed belongs to the place on the track: it eases
  // to the next piece's speed on the plain ground in front of it.
  get speed() {
    if (this.opts.speed) return this.opts.speed;
    let i = this.zones.length - 1; while (i > 0 && this.zones[i].x > this.p.x) i--;
    const z = this.zones[i], a = this.zones[i - 1]?.v ?? z.v; return a + (z.v - a) * Math.min(1, (this.p.x - z.x) / z.len);
  }
  // chain = enemies beaten in a row without letting one get past or being hit
  get mult() { return Math.min(10, 1 + Math.floor(this.chain / 3)); }
  // heat = difficulty, 0 to 5: it climbs with the streak and drops back to 0 when the streak breaks
  get heat() { return heatOf(this.mult); }
  emit(type, x, y, data) { this.events.push({ type, x, y, ...data }); }

  addGround(x0, x1) {
    const l = this.solids.findLast(s => s.kind === 'ground');
    if (l && Math.abs(l.x1 - x0) < 0.01) l.x1 = x1; else this.solids.push({ x0, x1, y: 0, kind: 'ground' });
  }
  addFoe(type, x, y, move) { this.foes.push({ id: ++this.id, type, x, y, base: y, x0: x, cd: 0, wind: 0, t: 0, alive: true, vx: 0, vy: 0, clang: 0, move, mode: 'run', passed: false }); }

  generate() {
    while (this.genX < this.p.x + (this.opts.ahead || 620)) {
      let name = this.opts.only;
      const heat = this.heat, far = this.genX / 16;
      if (!name && this.due.length) { // a checkpoint was passed: an easy stretch with a gem on it
        const pool = Object.keys(CHUNKS).filter(n => CHUNKS[n][0] === GEM_TIER && n !== this.lastGem && (heat > 1 || n !== 'gemRoof'));
        name = this.lastGem = pool[Math.floor(this.rand() * pool.length)];
      }
      if (!name) {
        const top = Math.min(4, (far < 60 ? 0 : far < 260 ? 1 : 2) + Math.ceil(heat / 2));
        const pool = Object.keys(CHUNKS).filter(n => {
          const tier = CHUNKS[n][0];
          return n !== this.lastChunk && tier <= top && (top < 2 || tier >= top - 2 && (tier > 0 || this.rand() < 0.4));
        });
        for (const n of pool.filter(n => this.opts.favor?.includes(n))) pool.push(n); // every map has its favourite dangers
        name = pool[Math.floor(this.rand() * pool.length)];
      }
      this.lastChunk = name;
      const v = this.opts.speed || (P.SPEED0 + (P.SPEED1 - P.SPEED0) * (1 - Math.exp(-this.genX / 16000))) * (1 + P.HOT * heat);
      this.zones.push({ x: this.genX - this.gap, len: this.gap, v });
      const b = new Builder(this, this.genX, v / 150);
      const cx = this.genX;
      CHUNKS[name][1](b);
      this.genX = b.x;
      const rest = this.opts.only ? 120 : heat ? 60 - heat * 3 + this.rand() * (50 - heat * 5) : 75 + this.rand() * 50; // more room to breathe when calm
      const k = v / 150; this.gap = rest * k;
      if (this.meter >= METER && !this.powerOut && !this.p.power) {
        const kinds = Object.keys(POWERS).filter(n => n !== this.lastPower), kind = this.lastPower = kinds[Math.floor(this.rand() * kinds.length)];
        this.powerOut = true; this.powers.push({ x: this.genX + rest * k * 0.5, y: [18, 44, 62][Math.floor(this.rand() * 3)], kind });
      } else if (++this.sinceHeart > 7 && this.rand() < 0.4) { this.sinceHeart = 0; this.hearts.push({ x: this.genX + rest * k * 0.5, y: 34 }); }
      else if (++this.sinceFood > 6 && !this.opts.only && this.rand() < 0.4) { // low ones are on the way, high ones need a jump
        this.sinceFood = 0;
        this.foods.push({ x: this.genX + rest * k * 0.5, y: [18, 44, 66][Math.floor(this.rand() * 3)], kind: FOODS[Math.floor(this.rand() * FOODS.length)] });
      }
      this.addGround(this.genX, this.genX + rest * k);
      this.genX += rest * k;
      this.chunkLog?.push({ name, x0: cx, x1: this.genX });
    }
    const cut = this.p.x - 500;
    while (this.zones.length > 2 && this.zones[1].x < cut) this.zones.shift();
    for (const k of ['solids', 'ceils', 'spikes', 'beams']) if (this[k].length && this[k][0].x1 < cut) this[k] = this[k].filter(o => o.x1 > cut);
    for (const k of ['foes', 'coins', 'hearts', 'foods', 'gems', 'powers']) if (this[k].length && this[k][0].x < cut) this[k] = this[k].filter(o => o.x > cut);
  }

  // inp: { jump, slash, dive } are presses this step; { jumpHeld, diveHeld } are holds
  step(dt, inp) {
    const p = this.p;
    this.t += dt;
    if (p.dead) { p.vy -= P.G * dt; p.y += p.vy * dt; p.inv = Math.max(0, p.inv - dt); for (const f of this.foes) f.clang = Math.max(0, f.clang - dt); return; }
    for (const k of ['buf', 'coyote', 'slash', 'slashCd', 'burst', 'inv', 'spin', 'grace']) p[k] = Math.max(0, p[k] - dt);

    if (p.green.length) {
      p.green = p.green.map(g => g - dt);
      if (p.green[0] <= 0) { p.green.shift(); this.emit('fade', p.x, p.y + 30); }
    }

    if (p.power && (p.powerT -= dt) <= 0 && (p.powerT < -3 || this.safe())) this.endPower();
    const wings = p.power === 'wings', cloud = p.power === 'cloud';

    // ---- input
    if (wings) this.fly(dt, inp);
    else if (inp.jump) p.buf = 0.12;
    if (p.buf > 0) {
      if (p.ground || p.coyote > 0) this.jump(P.JUMP);
      else if (p.air > 0 || cloud) { if (!cloud) p.air--; this.jump(P.JUMP2, true); }
    }
    if (!inp.jumpHeld && p.held && p.vy > 120 && !p.dive) { p.vy = 120; p.held = false; }
    if (inp.dive && !wings) {
      if (p.ground) { if (p.roll <= 0) { p.roll = P.ROLL; p.rollT = 0; this.emit('roll', p.x, p.y); } }
      else if (!p.dive) { p.dive = true; p.vy = -430; p.burst = 0.25; p.slash = 0; this.emit('dive', p.x, p.y); }
    }
    if (p.roll > 0) { p.rollT += dt; p.roll -= dt; if (inp.diveHeld && p.rollT < P.ROLL_MAX && p.roll < 0.05) p.roll = 0.05; }
    if (inp.slash && p.slashCd <= 0 && !p.dive) { // inp.slash: true, or the way to cut: front | up | down
      p.dir = CUT[inp.slash] ? inp.slash : 'front'; p.slash = P.SLASH; p.slashCd = P.SLASH_CD; p.swing ^= 1;
      if (p.roll > 0) p.roll = Math.max(p.roll, P.SLASH + 0.02); // a ducked samurai stays down for the whole cut
      this.emit('slash', p.x, p.y, { dir: p.dir });
      if (p.power === 'waves') this.waves.push({ x: p.x + 14, y: p.y + (p.roll > 0 ? 8 : p.dir === 'down' && p.ground ? 10 : 14), vx: this.speed + (p.dir === 'front' ? 330 : 260), vy: p.dir === 'up' ? 170 : p.dir === 'down' && !p.ground ? -190 : 0, dir: p.dir, t: 0 });
    }

    // ---- movement
    const py = p.y;
    const boost = p.burst > 0 ? 1.45 : 1;
    p.x += this.speed * boost * dt;
    if (!p.ground && !wings) { p.vy = Math.max(-520, p.vy - P.G * dt); p.y += p.vy * dt; }
    if (cloud && p.y > 96) { p.y = 96; p.vy = Math.min(p.vy, 0); }
    if (!p.ground && !wings && p.vy > 0) {
      for (const c of this.ceils) if (over(p.x - P.HW, p.x + P.HW, c.x0, c.x1) && p.y + P.H >= c.y && py + P.H <= c.y + 6) {
        p.y = c.y - P.H; p.vy = -70; p.air = 1; p.burst = 0.38; p.spin = 0.38; p.held = false;
        this.emit('bounce', p.x, c.y); break;
      }
    }
    let on = null;
    if (p.vy <= 0 && !wings) for (const s of this.solids) {
      if (!over(p.x - P.HW, p.x + P.HW, s.x0, s.x1)) continue;
      // forgiving ledges: ground catches feet that are slightly below the lip
      const slack = s.kind === 'ground' ? 9 : 3;
      if (py >= s.y - slack && p.y <= s.y + 0.01 && (!on || s.y > on.y)) on = s;
    }
    if (on) {
      if (!p.ground) {
        if (p.dive) { this.slam(on.y); p.roll = 0.22; p.rollT = 0; } else this.emit('land', p.x, on.y);
      }
      p.y = on.y; p.vy = 0; p.ground = true; p.air = 1; p.dive = false; p.held = false;
    } else if (p.ground) { p.ground = false; p.coyote = 0.09; p.roll = 0; }

    if (p.y < -60) { // fell into the mist
      this.hurt('pit', true);
      if (!p.dead) {
        const next = this.solids.filter(s => s.kind === 'ground' && s.x1 > p.x + 30).sort((a, b) => a.x0 - b.x0)[0];
        p.x = Math.max(p.x, next.x0 + 12); p.y = 80; p.vy = 0; p.inv = 1.8; p.air = 1; p.dive = false; p.burst = 0; p.ground = false;
        this.emit('respawn', p.x, p.y);
      }
    }

    // ---- world
    const h = p.roll > 0 ? P.ROLL_H : wings ? FLY.H : P.H, x0 = p.x - P.HW, x1 = p.x + P.HW;
    for (const s of this.spikes) if (over(x0 + 1, x1 - 1, s.x0 + 2, s.x1 - 2) && p.y < s.y + s.h - 3 && p.y > s.y - 6) this.hurt('spikes');
    for (const b of this.beams) if (over(x0, x1, b.x0 + 1, b.x1 - 1) && over(p.y, p.y + h, b.y, b.y + b.h - 2)) this.hurt('beam');
    for (const c of this.coins) if (!c.got && Math.abs(c.x - p.x) < 13 && Math.abs(c.y - p.y - h / 2) < 19) { c.got = true; this.coinCount++; this.score += 10 * this.mult; this.emit('coin', c.x, c.y); }
    for (const c of this.hearts) if (!c.got && Math.abs(c.x - p.x) < 14 && Math.abs(c.y - p.y - h / 2) < 22) { c.got = true; p.hp0 = p.hp; if (p.hp < P.HP) p.hp++; else this.score += 250 * this.mult; this.emit('heart', c.x, c.y, { pts: p.hp0 === P.HP ? 250 * this.mult : 0 }); }
    for (const c of this.foods) if (!c.got && Math.abs(c.x - p.x) < 15 && Math.abs(c.y - p.y - h / 2) < 22) {
      c.got = true; if (p.green.length >= GREEN.MAX) p.green.shift(); // full: swap the oldest for a fresh one
      p.green.push(GREEN.TIME); this.emit('eat', c.x, c.y, { kind: c.kind });
    }
    for (const c of this.gems) if (!c.got && !c.passed) {
      if (Math.abs(c.x - p.x) < 13 && Math.abs(c.y - p.y - h / 2) < 18) { c.got = true; this.gemCount++; const pts = GEMS[c.kind].pts * this.mult; this.score += pts; this.emit('gem', c.x, c.y, { kind: c.kind, pts }); }
      else if (c.x < p.x - 24) { c.passed = true; this.emit('gemMissed', c.x, c.y, { kind: c.kind }); }
    }
    for (const c of this.powers) if (!c.got && !c.passed) {
      if (Math.abs(c.x - p.x) < 16 && Math.abs(c.y - p.y - h / 2) < 23) { c.got = true; this.givePower(c.kind); }
      else if (c.x < p.x - 24) { c.passed = true; this.powerOut = false; this.meter = METER / 2; this.emit('powerMissed', c.x, c.y, { kind: c.kind }); }
    }
    for (const t of this.triggers) if (!t.done && p.x > t.x) {
      t.done = true;
      if (t.type === 'rocket') this.shots.push({ type: 'rocket', x: 0, y: t.y, vx: -95, vy: 0, r: 4, wait: 0.75, t: 0 });
      else { const T = 1.0, vx = -60; this.shots.push({ type: 'shell', x: t.tx - vx * T, y: 210, vx, vy: -(210 - 0.5 * 260 * T * T) / T, g: 260, r: 5, tx: t.tx, t: 0, T }); }
      this.emit(t.type + 'Warn', t.tx || p.x, t.y || 0);
    }
    if (this.triggers.length > 20) this.triggers = this.triggers.filter(t => !t.done);
    if (this.waves.length) this.stepWaves(dt);
    this.stepFoes(dt, x0, x1, h);
    this.stepShots(dt, x0, x1, h);
    this.generate();
  }

  jump(v, second) {
    const p = this.p;
    p.vy = v; p.ground = false; p.coyote = 0; p.buf = 0; p.held = true; p.dive = false; p.roll = 0;
    if (second) p.spin = 0.4;
    this.emit(second ? 'jump2' : 'jump', p.x, p.y);
  }
  // ---- power foods
  givePower(kind) {
    const p = this.p; p.power = kind; p.powerT = POWERS[kind].secs; this.meter = 0; this.powerOut = false;
    if (kind === 'wings') { p.fly = Math.max(p.y, 44); p.dive = false; p.roll = 0; p.burst = 0; }
    this.emit('power', p.x, p.y + 12, { kind });
  }
  endPower() {
    const p = this.p, kind = p.power; p.power = ''; p.powerT = 0; p.air = 1; p.grace = 1;
    if (kind === 'wings' || kind === 'smoke') p.inv = Math.max(p.inv, 0.8); // time to look around
    this.emit('powerEnd', p.x, p.y + 12, { kind });
  }
  // wings and smoke wait (3 s at most) for solid ground before they wear off
  safe() {
    const p = this.p, a = p.x - 8, b = p.x + 75; if (p.power !== 'wings' && p.power !== 'smoke') return true;
    return this.solids.some(s => s.kind === 'ground' && s.x0 < a && s.x1 > b) && ![...this.spikes, ...this.beams].some(s => over(a, b, s.x0, s.x1));
  }
  fly(dt, inp) {
    const p = this.p; let lo = FLY.LO; for (const s of this.solids) if (s.y > 0 && s.y <= p.y + 4 && over(p.x - P.HW, p.x + P.HW, s.x0, s.x1)) lo = Math.max(lo, s.y + 6);
    p.fly += ((inp.jumpHeld ? 1 : 0) - (inp.diveHeld ? 1 : 0)) * 130 * dt + (inp.jump ? 18 : 0) - (inp.dive ? 18 : 0); p.fly = Math.max(lo, Math.min(FLY.HI, p.fly));
    p.vy = Math.max(-300, Math.min(300, (p.fly - p.y) * 10)); p.y += p.vy * dt; p.ground = p.dive = p.held = false; p.roll = p.buf = p.coyote = p.spin = 0;
    if (inp.jump) this.emit('flap', p.x, p.y);
  }
  stepWaves(dt) { // the cutting waves go through shields and shots
    const p = this.p;
    for (const w of this.waves) {
      w.t += dt; w.x += w.vx * dt; w.y += w.vy * dt; if (w.y < 10 && w.vy < 0) { w.y = 10; w.vy = 0; }
      if (w.x > p.x + 230 || w.y > 140) { w.dead = true; continue; }
      for (const f of this.foes) if (f.alive && Math.abs(f.x - w.x) < FOES[f.type].hw + 10 && over(w.y - 15, w.y + 15, f.y, f.y + FOES[f.type].h)) this.kill(f, 'wave');
      for (const s of this.shots) if (!s.back && !s.dead && !(s.wait > 0) && Math.abs(s.x - w.x) < 14 && Math.abs(s.y - w.y) < 18 + s.r) { s.dead = true; this.emit('cut', s.x, s.y, { shot: s.type }); }
    }
    if (this.waves.some(w => w.dead)) this.waves = this.waves.filter(w => !w.dead);
  }
  slam(y) {
    this.emit('slam', this.p.x, y);
    for (const f of this.foes) if (f.alive && Math.abs(f.x - this.p.x) < 30 && Math.abs(f.y - y) < 12) this.kill(f, 'slam');
  }
  hurt(why, force) {
    const p = this.p;
    if (p.dead || ((p.inv > 0 || p.power === 'smoke') && !force)) return; // smoke only fears pits
    const green = p.green.length > 0, cost = COST[why] || 0;
    if (green) p.green.shift(); else p.hp--;
    this.score -= cost; p.inv = 1.4; this.breakChain('hit'); this.hurts = (this.hurts || 0) + 1;
    this.emit('hurt', p.x, p.y + 12, { why, cost, green });
    if (p.hp <= 0) { p.dead = true; p.vy = 220; p.ground = false; this.emit('dead', p.x, p.y); }
  }
  breakChain(why) { if (this.chain) this.emit('streakLost', this.p.x, this.p.y, { chain: this.chain, mult: this.mult, why }); this.chain = 0; }
  addChain() {
    const m = this.mult, heat = this.heat; this.chain++; this.bestChain = Math.max(this.bestChain, this.chain);
    if (this.mult > m) this.emit('multUp', this.p.x, this.p.y, { mult: this.mult });
    if (this.heat > heat) this.checkpoint(Object.keys(GEMS)[this.heat - 1]);
    if (this.chain % 10 === 0) this.checkpoint('star');
  }
  checkpoint(kind) { this.due.push(kind); this.emit('checkpoint', this.p.x, this.p.y, { kind }); }
  // enemies still to beat before the next gem
  get toGem() { let n = this.chain; do n++; while (n % 10 && heatOf(Math.min(10, 1 + Math.floor(n / 3))) <= heatOf(Math.min(10, 1 + Math.floor((n - 1) / 3)))); return n - this.chain; }
  // the gem to aim for now: one on the track, or the next one due
  get target() { return this.gems.find(g => !g.got && !g.passed)?.kind || this.due[0]; }
  kill(f, how) {
    f.alive = false; f.t = 0; f.how = how; this.kills++; this.addChain();
    if (!this.p.power && !this.powerOut && this.meter < METER) { this.meter = Math.min(METER, this.meter + 1 + 0.2 * this.heat); if (this.meter >= METER) this.emit('powerReady', this.p.x, this.p.y); }
    const pts = (FOES[f.type].pts + (how === 'counter' ? 200 : 0)) * this.mult; this.score += pts;
    this.emit('kill', f.x, f.y + FOES[f.type].h / 2, { foe: f, pts, how });
  }

  stepFoes(dt, x0, x1, h) {
    const p = this.p;
    const slashing = p.slash > 0 && p.slash < P.SLASH - 0.015, hidden = p.power === 'smoke';
    const [bx0, bx1, by0, by1] = CUT[p.dir], low = p.roll > 0 ? 8 : 0; // a ducked cut sits lower
    for (const f of this.foes) {
      f.t += dt; f.clang = Math.max(0, f.clang - dt);
      if (!f.alive) continue;
      const d = f.x - p.x, F = FOES[f.type];
      if (d < -26 && !f.passed) { f.passed = true; if (!p.dead && !p.power && p.grace <= 0) { this.missed++; this.breakChain('missed'); } }
      if (d > 420 || d < -80) continue;
      if (f.type === 'ninja') { this.stepNinja(f, dt, d, hidden); if (!f.alive) continue; }
      // a leaping ninja guards his front and a low one hides behind the blade
      const guard = !hidden && ((f.type === 'shield' && !(p.dir === 'down' && p.y > f.y + 16)) || (f.mode === 'act' && f.move !== 'rush')), fh = f.mode === 'act' && f.move === 'low' ? 13 : F.h;
      if (f.type === 'ronin') { f.vx = d < 230 && d > -5 && !hidden ? -45 : 0; f.x += f.vx * dt; }
      if (f.type === 'kite') f.y = f.base + Math.sin(f.t * 3) * 5;
      if (f.type === 'gunner' || f.type === 'kite' || f.type === 'cannon') {
        f.cd -= dt; if (hidden) f.wind = 0; // nobody aims at what they cannot see
        const range = this.speed * (f.type === 'cannon' ? 2.0 : 1.75);
        if (f.wind > 0) {
          if ((f.wind -= dt) <= 0) {
            f.cd = 5;
            if (f.type === 'gunner') this.shots.push({ type: 'bullet', x: f.x - 14, y: f.y + 15, vx: -120, vy: 0, r: 2, t: 0 });
            if (f.type === 'cannon') this.shots.push({ type: 'ball', x: f.x - 16, y: f.y + 8, vx: -70, vy: 0, r: 6, t: 0 });
            if (f.type === 'kite') { const T = 0.75, tx = p.x + this.speed * T; this.shots.push({ type: 'kunai', x: f.x - 6, y: f.y + 4, vx: (tx - f.x) / T, vy: (14 - f.y) / T, r: 2, t: 0 }); }
            this.emit('fire', f.x - 14, f.y + 14, { foe: f });
          }
        } else if (f.cd <= 0 && d < range && d > 110 && !hidden) { f.wind = 0.4; }
      }
      // sword
      if (slashing && over(p.x + bx0, p.x + bx1, f.x - F.hw, f.x + F.hw) && over(p.y + by0 - low, p.y + by1 - low, f.y, f.y + fh)) {
        if (guard) { if (!f.clang) { f.clang = 0.4; this.emit('clang', f.x - 8, f.y + 14); } }
        else { this.kill(f, hidden ? 'ambush' : 'slash'); continue; }
      }
      if (over(x0, x1, f.x - F.hw + 2, f.x + F.hw - 2) && over(p.y, p.y + h, f.y, f.y + fh - 1)) {
        if (p.dive) { this.kill(f, 'dive'); p.dive = false; p.vy = 270; p.air = 1; p.held = false; p.inv = Math.max(p.inv, 0.15); this.emit('pogo', p.x, p.y); }
        else if (p.inv <= 0 && !hidden) { this.hurt(f.type); f.clang = 0.4; f.passed = true; }
      }
    }
  }
  // Ninja: run in, freeze with a cue bubble, then attack so that he arrives 0.7 s later.
  // rush -> slash him, leap -> roll underneath, low -> jump over. The right answer cuts him down.
  stepNinja(f, dt, d, hidden) {
    const p = this.p, v = this.speed, T = 0.7;
    if (hidden && f.mode !== 'act') { f.mode = 'run'; f.wind = f.vx = 0; return; }
    if (f.mode === 'run') {
      f.vx = d < v * 2.2 ? -60 : 0;
      if (d > 60 && d < v * 1.3 + 75) { f.mode = 'wind'; f.wind = 0.5; f.vx = 0; this.emit('cue', f.x, f.y, { foe: f }); }
    } else if (f.mode === 'wind') {
      if ((f.wind -= dt) <= 0) {
        f.mode = 'act'; f.wind = 0; f.at = 0; f.vx = Math.min(-60, (p.x + v * T - f.x) / T);
        if (f.move === 'leap') f.vy = (20 + 250 * T * T) / T;
        if (f.move === 'low') f.vy = 100;
        this.emit('strike', f.x, f.y, { foe: f });
      }
    } else if (f.mode === 'act') {
      f.at += dt;
      if (f.move !== 'rush') { f.vy -= 500 * dt; f.y = Math.max(0, f.y + f.vy * dt); }
      if (d < 3 && d > -14 && !f.passed && !p.dead && ((f.move === 'leap' && p.roll > 0) || (f.move === 'low' && p.y > f.y + 8 && !p.dive))) { this.kill(f, 'counter'); return; }
    }
    f.x += f.vx * dt;
  }
  stepShots(dt, x0, x1, h) {
    const p = this.p;
    const slashing = p.slash > 0.04, [bx0, bx1, by0, by1] = CUT[p.dir];
    for (const s of this.shots) {
      if (s.dead) continue; s.t += dt;
      if (s.wait > 0) { s.wait -= dt; if (s.wait <= 0) { s.x = p.x + this.speed * 1.25; this.emit('launch', s.x, s.y); } continue; }
      if (s.g) s.vy -= s.g * dt;
      s.x += s.vx * dt; s.y += s.vy * dt;
      if (s.type === 'ball') { const g = this.solids.some(q => s.x > q.x0 && s.x < q.x1 && s.y - s.r <= q.y + 3 && s.y > q.y); if (g) s.vy = 0; else s.vy -= 500 * dt; }
      if (s.type === 'shell' && s.t >= s.T) {
        s.dead = true; this.emit('boom', s.x, 2, { r: 20 });
        if (Math.abs(p.x - s.x) < 19 && p.y < 20) this.hurt('shell');
        for (const f of this.foes) if (f.alive && Math.abs(f.x - s.x) < 22 && f.y < 18) this.kill(f, 'boom');
        continue;
      }
      if (s.type === 'kunai' && s.y < 1) { s.dead = true; this.emit('stick', s.x, 1); continue; }
      if (s.y < -80 || s.x < p.x - 260 || s.x > p.x + 700) { s.dead = true; continue; }
      if (s.back) {
        for (const f of this.foes) if (f.alive && Math.abs(f.x - s.x) < FOES[f.type].hw + 4 && s.y > f.y - 4 && s.y < f.y + FOES[f.type].h + 4) { this.kill(f, 'deflect'); s.dead = true; break; }
        continue;
      }
      if (slashing && (s.type === 'bullet' || s.type === 'kunai') && s.x > p.x + bx0 - 2 && s.x < p.x + bx1 + 4 && s.y > p.y + by0 - 2 && s.y < p.y + by1 + 2) {
        s.back = true; s.vx = this.speed + 260; s.vy = s.type === 'kunai' ? 90 : 0; this.score += 50 * this.mult; this.emit('deflect', s.x, s.y, { pts: 50 * this.mult }); continue;
      }
      if (over(x0, x1, s.x - s.r, s.x + s.r) && over(p.y, p.y + h, s.y - s.r, s.y + s.r)) {
        if (p.inv <= 0 && p.power !== 'smoke') { this.hurt(s.type); s.dead = true; this.emit(s.type === 'rocket' || s.type === 'ball' ? 'boom' : 'stick', s.x, s.y, { r: 12 }); }
      }
    }
    if (this.shots.some(s => s.dead)) this.shots = this.shots.filter(s => !s.dead);
  }
}
export { CEIL_Y };
