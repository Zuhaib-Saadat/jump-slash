// Proves every level piece can be finished without damage AND without missing an enemy or a gem,
// from the slowest to the fastest speed, so a perfect streak is always possible.
// Beam search over player inputs, one worker per CPU-friendly slice.
import { Worker, isMainThread, workerData, parentPort } from 'node:worker_threads';
import { Sim, STEP } from '../public/src/sim.js';
import { CHUNKS } from '../public/src/chunks.js';

// Level layout is generated up front and shared; only moving things are copied.
const copy = a => a.map(o => ({ ...o }));
function clone(s) {
  const c = Object.assign(Object.create(Sim.prototype), s);
  c.p = { ...s.p }; c.events = [];
  for (const k of ['foes', 'shots', 'triggers', 'coins', 'hearts', 'gems']) c[k] = copy(s[k]);
  c.generate = () => {};
  return c;
}
// the slowest, a hot, and the very fastest speed; or one given on the command line
const SPEEDS = process.argv[2] ? [+process.argv[2]] : [150, 210, 261];
const ACTS = [{}, { jump: 1 }, { slash: 1 }, { dive: 1 }, { jump: 1, short: 1 }, { slash: 1, jump: 1 }];
export function solve(name, speed, width = 70) {
  const s0 = new Sim(1, { only: name, speed, hp: 1, ahead: 3000 });
  const goal = 260 + (() => { const t = new Sim(1, { only: name, speed }); const l = t.chunkLog = []; t.genX = 260; t.generate(); return l[0].x1 - 260; })();

  let beam = [s0], far = 0;
  while (beam.length) {
    const next = [];
    for (const s of beam) for (const a of ACTS) {
      const c = clone(s);
      for (let i = 0; i < 10; i++) c.step(STEP, { jump: a.jump && !i, slash: a.slash && !i, dive: a.dive && !i, jumpHeld: !a.short, diveHeld: true });
      c.events.length = 0;
      if (c.p.dead || c.missed || c.gems.some(g => g.passed && g.x < goal)) continue;
      far = Math.max(far, c.p.x);
      if (c.p.x > goal) return { ok: true };
      next.push(c);
    }
    // keep a varied set of states
    const seen = new Map();
    for (const c of next.sort(() => Math.random() - 0.5)) { const k = [Math.round(c.p.x / 8), Math.round(c.p.y / 7), Math.sign(c.p.vy) * (Math.abs(c.p.vy) > 130 ? 2 : 1), c.p.air, c.kills, c.shots.filter(q => q.back).length, c.p.dive, c.p.roll > 0, c.gemCount].join(); if (!seen.has(k)) seen.set(k, c); }
    beam = [...seen.values()].slice(0, width);
  }
  return { ok: false, far: Math.round(far - 260), goal: Math.round(goal - 260) };
}
if (isMainThread) {
  const jobs = Object.keys(CHUNKS).flatMap(n => SPEEDS.map(v => [n, v]));
  let bad = 0, left = jobs.length;
  for (let i = 0; i < 2; i++) {
    const w = new Worker(new URL(import.meta.url), { workerData: jobs.filter((_, j) => j % 2 === i) });
    w.on('message', r => { left--; if (!r.ok) { bad++; console.log('IMPOSSIBLE?', r); } });
    w.on('error', e => { bad++; console.error(e); });
    w.on('exit', () => { if (i === 0) return; });
  }
  process.on('exit', () => { console.log(`${jobs.length - left}/${jobs.length} checked, ${bad} failed`); if (bad || left) process.exitCode = 1; });
} else for (const [n, v] of workerData) { // the search is partly random and can miss a route, so look wider before giving up
  let r = solve(n, v); if (!r.ok) r = solve(n, v, 250); parentPort.postMessage({ n, v, ...r });
}
