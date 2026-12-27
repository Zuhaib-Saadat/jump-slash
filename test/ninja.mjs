// Each ninja attack must hurt a samurai who does nothing, and lose to the move its bubble shows.
import { Sim, STEP } from '../public/src/sim.js';
const right = { rush: 'slash', leap: 'dive', low: 'jump' }, name = { rush: 'ninjaRush', leap: 'ninjaLeap', low: 'ninjaLow' };
let bad = 0;
function play(move, act, speed, lead) {
  const s = new Sim(1, { only: name[move], speed }); const f = s.foes[0];
  for (let i = 0; i < 1200 && f.alive && !s.hurts && !f.passed; i++) {
    const go = act && f.mode === 'act' && Math.abs(f.at - (0.7 - lead)) < STEP * .51;
    s.step(STEP, { [act]: go, jumpHeld: true, diveHeld: true });
  }
  return s.hurts ? 'hurt' : !f.alive ? 'win ' + f.how : 'missed';
}
for (const speed of [150, 205, 261]) for (const move in right) {
  const idle = play(move, null, speed, 0); if (idle !== 'hurt') { bad++; console.log('harmless', move, speed, idle); }
  const wins = []; for (let l = 0; l <= .7; l += .02) if (play(move, right[move], speed, l).startsWith('win')) wins.push(l);
  const ms = Math.round(wins.length * 20); console.log(move, speed, right[move], `works over a ${ms} ms window`); if (ms < 180) bad++;
  for (const other of ['slash', 'jump', 'dive']) if (other !== right[move]) console.log('   ', other, [...new Set([.1, .2, .3, .4, .5].map(l => play(move, other, speed, l)))].join(', '));
}
console.log(bad ? 'FAILED ' + bad : 'ninja cues ok'); process.exitCode = bad ? 1 : 0;
