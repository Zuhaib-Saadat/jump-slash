// Scoring, penalties and green hearts.
import assert from 'node:assert/strict';
import { Sim, STEP, P, COST, GREEN } from '../public/src/sim.js';
const run = (s, secs, each) => { for (let i = 0; i < secs / STEP && !s.p.dead; i++) { each?.(s); s.step(STEP, {}); } return s; };
const flat = () => new Sim(1, { only: 'flat' });

assert.equal(run(flat(), 20).score, 0, 'running alone scores nothing');

// what each danger costs: play one piece with no input until the first hit
const firstHit = only => { const s = new Sim(1, { only }); s.coins = []; for (let i = 0; i < 2400 && !s.hurts; i++) { s.coins = []; s.step(STEP, {}); } return [s.events.find(e => e.type === 'hurt').why, s.score]; };
for (const [piece, why, cost] of [['hopSpikes', 'spikes', 150], ['rollBeam', 'beam', 150], ['smallPit', 'pit', 200], ['rocketLow', 'rocket', 150], ['firstRonin', 'ronin', 0], ['firstGunner', 'bullet', 0], ['cannon', 'ball', 0], ['kite', 'kunai', 0], ['ninjaRush', 'ninja', 0]])
  assert.deepEqual(firstHit(piece), [why, 0 - cost], piece);
{ const s = flat(); s.hurt('shell'); assert.equal(s.score, -COST.shell); }

// eating, the cap, losing green before red, and fading
const eat = s => { s.foods.push({ x: s.p.x, y: 12, kind: 'apple' }); s.step(STEP, {}); };
{ const s = flat(); eat(s); assert.equal(s.p.green.length, 1); s.hurt('ronin'); assert.deepEqual([s.p.green.length, s.p.hp], [0, P.HP]); s.p.inv = 0; s.hurt('ronin'); assert.equal(s.p.hp, P.HP - 1); }
{ const s = flat(); for (let i = 0; i < 5; i++) eat(s); assert.equal(s.p.green.length, GREEN.MAX); run(s, GREEN.TIME - 1); assert.equal(s.p.green.length, GREEN.MAX); run(s, 1.1); assert.equal(s.p.green.length, 0); assert.equal(s.p.hp, P.HP); }

// food is occasional, over ground, and within reach
let n = 0, metres = 0;
for (let seed = 1; seed <= 40; seed++) {
  const s = new Sim(seed, { ahead: 16000 }); metres += s.genX / 16; n += s.foods.length;
  for (const f of s.foods) assert.ok(f.y <= 70 && s.solids.some(g => g.kind === 'ground' && f.x > g.x0 && f.x < g.x1) && !s.spikes.some(q => Math.abs(q.x0 - f.x) < 20), 'food placement');
}
console.log(`food every ${Math.round(metres / n)} m`); assert.ok(metres / n > 100 && metres / n < 400);
console.log('rules ok');

// ---- streak, heat and gems
{
  const { GEMS } = await import('../public/src/sim.js');
  const s = flat(), top = [], due = []; s.p.inv = 0;
  const beat = () => { s.addFoe('ronin', s.p.x + 200, 0); s.kill(s.foes.at(-1), 'slash'); };
  for (let i = 1; i <= 40; i++) { beat(); top.push(s.heat); for (const e of s.events) if (e.type === 'checkpoint') due.push([i, e.kind]); s.events.length = 0; }
  assert.deepEqual(due, [[3, 'jade'], [9, 'sapphire'], [10, 'star'], [15, 'amethyst'], [20, 'star'], [21, 'ruby'], [27, 'diamond'], [30, 'star'], [40, 'star']]);
  assert.equal(s.mult, 10); assert.equal(s.heat, 5); assert.ok(top.every((h, i) => !i || h >= top[i - 1]), 'heat only climbs on a streak');
  const was = s.score; s.gems = [{ x: s.p.x, y: 12, kind: 'ruby' }]; s.step(STEP, {}); assert.equal(s.score - was, GEMS.ruby.pts * 10);
  s.p.inv = 0; s.hurt('ronin'); assert.deepEqual([s.mult, s.heat], [1, 0], 'a hit cools everything down');
}
// a real track: speed follows heat up and back down, never jumps, and gems appear only when due
{
  const s = new Sim(3), hold = h => { s.chain = h ? 27 : 0; }, avg = () => { let v = 0, n = 0; for (let i = 0; i < 8 / STEP; i++) { const a = s.speed; s.p.hp = 3; s.p.inv = 1; s.breakChain = () => {}; s.step(STEP, {}); assert.ok(Math.abs(s.speed - a) < 6, 'speed eases'); if (i > 5 / STEP) { v += s.speed; n++; } } return v / n; };
  hold(false); const calm = avg(); assert.equal(s.gems.length, 0); hold(true); const hot = avg(); hold(false); const again = avg();
  console.log(`speed: calm ${calm.toFixed(0)}, top streak ${hot.toFixed(0)}, after losing it ${again.toFixed(0)}`); assert.ok(hot > calm * 1.3 && again < calm * 1.1);
}
console.log('streak rules ok');
