// Level pieces. Horizontal numbers are authored for a run speed of 150 px/s and
// are stretched by `k` as the samurai gets faster, so timing stays the same.
// Ground is y=0. Ceilings sit at y=108, reachable only with a double jump.
export const CEIL_Y = 108;
export const GEM_TIER = 98;

export class Builder {
  constructor(sim, x, k) { this.s = sim; this.x0 = x; this.x = x; this.k = k; }
  at(dx) { return this.x0 + dx * this.k; }
  ground(len) { this.s.addGround(this.x, this.x + len * this.k); this.x += len * this.k; return this; }
  pit(len) { this.x += len * this.k; return this; }
  plat(dx, len, y) { this.s.solids.push({ x0: this.at(dx), x1: this.at(dx + len), y, kind: 'plat' }); return this; }
  ceil(dx, len) { this.s.ceils.push({ x0: this.at(dx), x1: this.at(dx + len), y: CEIL_Y }); return this; }
  // Spikes are not stretched as much: width is what makes them hard.
  spikes(dx, len, y = 0) { const c = this.at(dx + len / 2), w = len * Math.sqrt(this.k) / 2; this.s.spikes.push({ x0: c - w, x1: c + w, y, h: 10 }); return this; }
  spikesWide(dx, len, y = 0) { this.s.spikes.push({ x0: this.at(dx), x1: this.at(dx + len), y, h: 10 }); return this; }
  beam(dx) { const c = this.at(dx); this.s.beams.push({ x0: c - 9, x1: c + 9, y: 16, h: 15 }); return this; }
  foe(type, dx, y = 0, move) { this.s.addFoe(type, this.at(dx), y, move); return this; }
  ninja(move, dx) { return this.foe('ninja', dx, 0, move); } // move: rush | leap | low
  rocket(dx, y) { this.s.triggers.push({ x: this.at(dx), type: 'rocket', y }); return this; }
  shell(dx, lead = 150) { this.s.triggers.push({ x: this.at(dx - lead), type: 'shell', tx: this.at(dx) }); return this; }
  coins(dx, y, n, gap = 14, arc = 0) {
    for (let i = 0; i < n; i++) {
      const t = n > 1 ? i / (n - 1) : 0.5;
      this.s.coins.push({ x: this.at(dx) + i * gap * this.k, y: y + arc * 4 * t * (1 - t) });
    }
    return this;
  }
  gem(dx, y) { this.s.gems.push({ x: this.at(dx), y, kind: this.s.due.shift() || 'jade' }); return this; }
  heart(dx, y) { this.s.hearts.push({ x: this.at(dx), y }); return this; }
}

export const CHUNKS = {
  flat: [99, b => b.ground(400)], // title screen only
  // ---- checkpoint breathers: no enemies, one gem that has to be aimed for
  gemSky: [98, b => b.ground(320).gem(190, 94)],
  gemStep: [98, b => b.ground(360).plat(100, 95, 38).gem(225, 104).coins(110, 50, 5)],
  gemPit: [98, b => b.ground(120).pit(110).ground(150).gem(172, 58)],
  gemBeam: [98, b => b.ground(320).beam(170).gem(170, 7).coins(130, 5, 3)],
  gemSpikes: [98, b => b.ground(340).spikes(160, 22).gem(160, 62)],
  gemRoof: [98, b => b.ground(130).pit(185).ground(170).ceil(95, 225).gem(235, 84)],
  // ---- tier 0: one idea at a time
  hopSpikes: [0, b => b.ground(260).spikes(130, 18).coins(100, 26, 5, 14, 26)],
  firstRonin: [0, b => b.ground(280).foe('ronin', 210)],
  firstGunner: [0, b => b.ground(320).foe('gunner', 250)],
  smallPit: [0, b => b.ground(100).pit(60).ground(120).coins(98, 24, 5, 14, 28)],
  step: [0, b => b.ground(340).plat(110, 130, 38).coins(130, 50, 6).foe('gunner', 220, 38)],
  ninjaRush: [0, b => b.ground(360).ninja('rush', 300)],
  // ---- tier 1
  ninjaLeap: [1, b => b.ground(380).ninja('leap', 320)],
  ninjaLow: [1, b => b.ground(380).ninja('low', 320)],
  twoSpikes: [1, b => b.ground(400).spikes(120, 20).spikes(275, 20).foe('ronin', 350)],
  spikeBridge: [1, b => b.ground(430).plat(85, 90, 36).plat(215, 90, 50).spikesWide(125, 170).coins(100, 48, 5).coins(228, 62, 5)],
  widePit: [1, b => b.ground(110).pit(125).ground(140).coins(120, 40, 7, 14, 45)],
  ceilingPit: [1, b => b.ground(130).pit(185).ground(170).ceil(95, 225).coins(160, 92, 3, 14).coins(230, 70, 6, 16, 18)],
  kite: [1, b => b.ground(340).foe('kite', 250, 58).coins(110, 20, 5)],
  cannon: [1, b => b.ground(380).foe('cannon', 320)],
  shield: [1, b => b.ground(330).foe('shield', 210).coins(180, 50, 5, 14, 18)],
  rollBeam: [1, b => b.ground(320).beam(160).coins(140, 5, 4)],
  rocketLow: [1, b => b.ground(340).rocket(60, 13).coins(170, 40, 4)],
  shellOne: [1, b => b.ground(360).shell(230).coins(110, 12, 5)],
  // ---- tier 2: mixes
  gunLine: [2, b => b.ground(480).foe('gunner', 210).foe('gunner', 330).foe('ronin', 420)],
  islands: [2, b => b.ground(100).pit(110).ground(60).pit(120).ground(150).plat(235, 60, 40).foe('kite', 330, 62).coins(110, 40, 6, 14, 30)],
  ceilingKites: [2, b => b.ground(130).pit(190).ground(180).ceil(90, 260).foe('kite', 270, 50).coins(160, 92, 3)],
  highRoad: [2, b => b.ground(520).plat(95, 110, 38).plat(235, 130, 66).spikesWide(130, 250).foe('gunner', 330, 66).coins(110, 50, 5).coins(250, 78, 5)],
  shieldGun: [2, b => b.ground(480).foe('shield', 200).foe('gunner', 390)],
  beamSpike: [2, b => b.ground(470).beam(140).spikes(300, 20).foe('ronin', 420)],
  cannonSpikes: [2, b => b.ground(500).foe('cannon', 430).spikes(190, 18)],
  barrage: [2, b => b.ground(560).shell(190).shell(330).shell(460).coins(120, 14, 8, 30)],
  rocketPair: [2, b => b.ground(470).rocket(40, 13).rocket(170, 34).coins(180, 40, 4)],
  ninjaPair: [2, b => b.ground(660).ninja('leap', 320).ninja('low', 590)],
  ninjaPairB: [2, b => b.ground(660).ninja('low', 320).ninja('rush', 590)],
  ninjaGun: [2, b => b.ground(600).foe('gunner', 220).ninja('leap', 540)],
  ninjaSpikes: [2, b => b.ground(560).spikes(120, 20).ninja('low', 480)],
  // ---- tier 3
  ninjaTrio: [3, b => b.ground(930).ninja('low', 320).ninja('leap', 590).ninja('rush', 860)],
  ninjaPit: [3, b => b.ground(100).pit(110).ground(520).ninja('leap', 560).coins(115, 40, 6, 14, 40)],
  ceilingRun: [3, b => b.ground(130).pit(190).ground(110).pit(190).ground(180).ceil(90, 230).ceil(400, 230).coins(160, 92, 3).coins(465, 92, 3)],
  warzone: [3, b => b.ground(640).foe('gunner', 230).shell(330).foe('ronin', 430).rocket(330, 13).foe('cannon', 590)],
  skyFight: [3, b => b.ground(100).pit(330).ground(170).plat(130, 80, 36).plat(260, 90, 58).foe('gunner', 330, 58).foe('kite', 450, 70).coins(140, 48, 4)],
  gauntlet: [3, b => b.ground(620).beam(130).foe('shield', 300).beam(440).foe('ronin', 560)],
  spikeRoof: [3, b => b.ground(560).spikesWide(130, 90).ceil(110, 240).spikes(330, 20).foe('kite', 450, 48).foe('gunner', 500)],
  // ---- tier 4: only on a long streak
  ninjaSquad: [4, b => b.ground(930).spikes(110, 18).ninja('leap', 370).ninja('rush', 620).ninja('low', 870)],
  crossfire: [4, b => b.ground(700).foe('gunner', 230).foe('kite', 340, 58).foe('ronin', 440).foe('cannon', 640)],
  demonGate: [4, b => b.ground(760).beam(130).ninja('low', 430).spikes(530, 20).foe('gunner', 700)],
  roofRaid: [4, b => b.ground(130).pit(190).ground(450).ceil(90, 230).coins(160, 92, 3).foe('gunner', 570).foe('shield', 710)],
  shellRush: [4, b => b.ground(760).shell(190).foe('ronin', 300).shell(400).rocket(330, 13).foe('shield', 560).foe('gunner', 710)],
};
