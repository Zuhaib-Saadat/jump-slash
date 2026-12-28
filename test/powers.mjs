// Ducked cuts, aimed cuts and the power foods.
import assert from 'node:assert/strict';
import { Sim, STEP, P, POWERS, METER, FLY } from '../public/src/sim.js';
const run = (s, secs, inp = {}) => { for (let i = 0; i < secs / STEP && !s.p.dead; i++) s.step(STEP, inp); return s; };
const flat = () => { const s = new Sim(1, { only: 'flat' }); run(s, .05); return s; };
const has = (s, t) => s.events.some(e => e.type === t);

{ // a cut never stands a ducked samurai up, and he cannot stay down forever
  const s = flat(); s.step(STEP, { dive: true }); run(s, .4); assert.ok(s.p.roll > 0);
  for (const dir of ['front', 'up', 'down']) {
    const q = flat(); q.step(STEP, { dive: true }); run(q, .1); q.step(STEP, { slash: dir }); assert.equal(q.p.dir, dir);
    while (q.p.slash > 0) { assert.ok(q.p.roll > 0, 'stays ducked through the ' + dir + ' cut'); q.step(STEP, {}); }
    run(q, .5); assert.ok(q.p.roll <= 0, 'then stands up');
  }
  const m = flat(); m.step(STEP, { dive: true, diveHeld: true }); run(m, 2, { slash: true, diveHeld: true }); assert.ok(m.p.roll <= 0, 'mashing does not keep him down');
}
{ // a ducked cut goes on under a beam that would hit a standing man
  const s = flat(); s.beams.push({ x0: s.p.x + 40, x1: s.p.x + 58, y: 16, h: 15 }); s.step(STEP, { dive: true }); run(s, .15); s.step(STEP, { slash: true }); run(s, .25); assert.ok(!s.hurts);
}
// what each cut reaches: [enemy, how far ahead, enemy height, samurai height]
const cut = (dir, type, dx, y, py = 0) => { const s = flat(); s.p.y = py; if (py) { s.p.ground = false; s.p.vy = 0; } s.addFoe(type, s.p.x + dx, y); const f = s.foes.at(-1); f.cd = 9; s.step(STEP, { slash: dir }); for (let i = 0; i < 8; i++) s.step(STEP, {}); return !f.alive; };
for (const d of ['front', 'up', 'down', true]) assert.ok(cut(d, 'ronin', 24, 0), 'every cut beats a standing enemy');
assert.deepEqual(['up', 'front', 'down'].map(d => cut(d, 'kite', 15, 55)), [true, false, false], 'only a high cut reaches a kite from the ground');
assert.deepEqual(['up', 'front', 'down'].map(d => cut(d, 'ronin', 10, 0, 50)), [false, false, true], 'only a low cut reaches the man below');
assert.deepEqual([cut('front', 'shield', 24, 0), cut('down', 'shield', 10, 0, 40)], [false, true], 'shields are open from above');

// ---- powers
const give = k => { const s = flat(); s.givePower(k); return s; };
for (const k in POWERS) { // each wears off, and an enemy left alone during it does not end the streak
  const s = give(k); s.chain = 9; s.addFoe('kite', s.p.x + 60, 150); s.foes[0].cd = 99; run(s, 1); assert.deepEqual([s.chain, s.missed], [9, 0], k); assert.equal(s.mult, 4);
  run(s, POWERS[k].secs); assert.equal(s.p.power, '', k + ' ends'); assert.ok(has(s, 'powerEnd'));
}
{ const s = give('waves'); s.chain = 9; s.hurt('ronin'); assert.equal(s.chain, 0, 'a hit still ends the streak'); }
{ // wings: rise, sink, stay in bounds, cross a pit
  const s = give('wings'); run(s, 1, { jumpHeld: true }); assert.ok(Math.abs(s.p.y - FLY.HI) < 2); run(s, 1.5, { diveHeld: true }); assert.ok(Math.abs(s.p.y - FLY.LO) < 2);
  const q = new Sim(1, { only: 'widePit' }); q.givePower('wings'); while (q.p.power) q.step(STEP, {}); run(q, .3); assert.ok(!q.hurts, 'wings do not run out over a pit');
}
{ const s = give('cloud'); let jumps = 0; for (let i = 0; i < 20; i++) { s.step(STEP, { jump: true, jumpHeld: true }); run(s, .15, { jumpHeld: true }); assert.ok(s.p.y > 0 && s.p.y <= 96.01); } jumps = s.events.filter(e => e.type === 'jump2').length; assert.equal(jumps, 19, 'endless air jumps'); }
{ // waves: through a shield, and cannonballs too
  const s = give('waves'); s.addFoe('shield', s.p.x + 170, 0); s.addFoe('ronin', s.p.x + 200, 0); s.step(STEP, { slash: true }); run(s, .7); assert.deepEqual(s.foes.map(f => f.how), ['wave', 'wave']);
  s.shots.push({ type: 'ball', x: s.p.x + 120, y: 8, vx: -70, vy: 0, r: 6, t: 0 }); s.step(STEP, { slash: true }); run(s, .5); assert.ok(has(s, 'cut') && !s.hurts);
}
for (const n of ['hopSpikes', 'rollBeam', 'firstRonin', 'firstGunner', 'cannon', 'kite', 'ninjaRush', 'ninjaLeap', 'shellOne', 'rocketLow', 'shield']) { // smoke: nothing notices him, but he can strike
  const s = new Sim(1, { only: n }); s.givePower('smoke'); run(s, 3.5); assert.ok(!s.hurts && !has(s, 'fire') && !has(s, 'cue'), 'smoke past ' + n);
}
{ const s = give('smoke'); s.addFoe('shield', s.p.x + 24, 0); s.step(STEP, { slash: true }); run(s, .1); assert.equal(s.foes[0].how, 'ambush'); s.p.y = -61; s.p.ground = false; s.step(STEP, {}); assert.equal(s.hurts, 1, 'pits still count'); }

{ // the meter: faster when hot, puts one food on the track, a missed one leaves it half full
  const fill = chain => { const s = flat(); let n = 0; s.breakChain = () => {}; while (s.meter < METER) { s.chain = chain; s.addFoe('ronin', s.p.x + 200, 0); s.kill(s.foes.at(-1), 'slash'); n++; } return n; };
  const calm = fill(0), hot = fill(27); console.log(`power food after ${calm} enemies when calm, ${hot} at the top multiplier`); assert.ok(calm === 16 && hot === 8);
  const s = new Sim(7); s.meter = METER; s.p.hp = 99; const h = s.hurt; s.hurt = (w, f) => f && h.call(s, w, f); while (!s.powers.length) s.step(STEP, {}); const c = s.powers[0]; assert.ok(s.solids.some(g => g.kind === 'ground' && c.x > g.x0 && c.x < g.x1));
  c.y = 400; while (!c.passed) { s.p.hp = 99; s.p.dead = false; s.step(STEP, {}); } assert.equal(s.meter, METER / 2); assert.equal(s.powerOut, false);
  s.powers.push({ x: s.p.x + 2, y: s.p.y + 12, kind: 'cloud' }); s.step(STEP, {}); assert.deepEqual([s.p.power, s.meter], ['cloud', 0]);
}
console.log('powers ok');
