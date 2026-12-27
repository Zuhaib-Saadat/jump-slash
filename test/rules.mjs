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
