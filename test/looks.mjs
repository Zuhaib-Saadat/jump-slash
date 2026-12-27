// Every outfit choice changes the samurai, and with everything off he still wears underwear.
import assert from 'node:assert/strict';
import { hero } from '../public/src/hero.js';
import { TABS, DYES, DEFAULT, clean, randomLook } from '../public/src/looks.js';
const pose = { hand: [-3, 7], sword: 2.75, lean: 4, legs: [[6, 0], [-5, 2]] }, pic = l => hero(pose, l).d.join();
assert.deepEqual(clean(null), DEFAULT); assert.deepEqual(clean({ skin: 'x', hat: 7, junk: 1 }), DEFAULT);
const bare = { ...DEFAULT, hat: 'none', neck: 'none', top: 'none', belt: 'none', legs: 'none', feet: 'none' };
for (const r of [...TABS.FACE, ...TABS.CLOTHES]) for (const base of [DEFAULT, bare]) {
  const list = r.opts || r.colors, seen = new Set(list.map(v => pic({ ...base, [r.key]: v })));
  if (r.key === 'neck') assert.equal(seen.size, 2); // the cloth itself is drawn live, in main.js
  else if (base === bare || r.key !== 'hair') assert.equal(seen.size, list.length, `${r.key}: two options look the same`);
  if (r.dye) for (const v of r.opts.slice(1)) assert.equal(new Set(DYES.map(d => pic({ ...bare, [r.key]: v, [r.dye]: d }))).size, DYES.length, `${v} ignores its colour`);
}
for (const legs of [[[6, 0], [-5, 2]], [[8, 0], [-8, 0]], [[0, 4], [0, 0]], [[11, 1], [-6, 0]], [[-6, 9], [-10, 7]]]) for (const lean of [-4, 3, 9])
  assert.ok(hero({ ...pose, legs, lean }, bare).d.filter(c => c === '#f4efe6').length >= 14, 'underwear is always there');
for (let i = 0; i < 200; i++) { const l = randomLook(); assert.deepEqual(clean(l), l); hero(pose, l); }
console.log('looks ok');
