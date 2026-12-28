// Everything is synthesised: no sound files to download.
let ac, master, music, fx, vol = { music: .8, sfx: .8 }, noiseBuf, muted = false, timer = 0, next = 0, beat = 0;
export const audio = {
  heat: 0, // the music speeds up with the streak
  tune: { shift: 0, lead: 'triangle', body: 'triangle' }, // every map plays the melody its own way
  start() {
    if (!ac) {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      master = ac.createGain(); master.gain.value = muted ? 0 : .55;
      const comp = ac.createDynamicsCompressor(); master.connect(comp).connect(ac.destination);
      music = ac.createGain(); music.connect(master); fx = ac.createGain(); fx.connect(master); this.volume(vol);
      noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ac.state !== 'running') ac.resume();
  },
  volume(v) { vol = v; if (fx) { music.gain.value = .62 * v.music; fx.gain.value = 1.25 * v.sfx; } }, // 80% is the original mix
  mute(m) { muted = m; if (master) master.gain.value = m ? 0 : .55; },
  suspend() { ac?.suspend(); }, resume() { ac?.resume(); },
  play(on) { clearInterval(timer); timer = 0; if (on && ac) { next = ac.currentTime + .05; beat = 0; timer = setInterval(sched, 60); } },
  sfx(n, v) { if (ac && SFX[n]) SFX[n](ac.currentTime, v); },
};
function tone(t, f0, f1, len, vol, type = 'square', out = fx) {
  const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + len);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len); o.connect(g).connect(out); o.start(t); o.stop(t + len + .02);
}
function noise(t, len, vol, f0, f1, q = 1, type = 'bandpass', out = fx) {
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noiseBuf; s.loop = true; f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + len); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len);
  s.connect(f).connect(g).connect(out); s.start(t, Math.random()); s.stop(t + len + .02);
}
const SFX = {
  jump: t => tone(t, 260, 520, .12, .13), jump2: t => { tone(t, 380, 860, .14, .13); noise(t, .12, .1, 900, 3000); },
  land: t => noise(t, .07, .16, 500, 150), roll: t => noise(t, .25, .2, 400, 1400),
  slash: (t, v) => v === 'up' ? noise(t, .16, .42, 1500, 6800, 1.4) : v === 'down' ? noise(t, .18, .46, 3200, 450, 1.4) : noise(t, .16, .42, 5200, 900, 1.4),
  power: t => { [392, 523, 659, 784, 1046, 1318, 1568].forEach((f, i) => tone(t + i * .045, f, f * 1.02, .28, .12, i % 2 ? 'square' : 'triangle')); tone(t, 90, 420, .5, .25, 'sawtooth'); noise(t, .5, .16, 700, 7000, .8); },
  powerReady: t => [659, 880, 1175].forEach((f, i) => tone(t + .25 + i * .1, f, f, .22, .1, 'triangle')), powerEnd: t => tone(t, 880, 220, .35, .12, 'triangle'), powerMissed: t => tone(t, 420, 210, .22, .07, 'triangle'),
  wave: t => { tone(t, 900, 260, .28, .12, 'sawtooth'); noise(t, .28, .3, 3800, 1200, 2); }, cut: t => { tone(t, 1300, 500, .12, .16); noise(t, .12, .3, 4000, 900); }, flap: t => noise(t, .16, .3, 500, 1300, .8), dive: t => { noise(t, .25, .25, 2600, 300); tone(t, 700, 180, .2, .08, 'sawtooth'); },
  slam: t => { tone(t, 150, 40, .25, .5, 'sine'); noise(t, .18, .3, 700, 120); },
  bounce: t => { tone(t, 180, 720, .16, .2, 'triangle'); noise(t, .08, .25, 1800, 500); }, pogo: t => tone(t, 300, 950, .16, .2, 'triangle'),
  // the kill chime climbs a scale as the streak grows
  kill: (t, v = 0) => { const f = 523 * 2 ** ([0, 2, 4, 7, 9][v % 5] / 12 + Math.min(2, Math.floor(v / 5))); tone(t + .03, f, f, .16, .13, 'triangle'); tone(t + .09, f * 1.5, f * 1.5, .18, .1, 'triangle'); noise(t, .2, .5, 3500, 250); tone(t, 420, 90, .2, .18, 'sawtooth'); },
  deflect: t => { tone(t, 2100, 2600, .22, .16, 'triangle'); tone(t, 3150, 3000, .28, .1, 'sine'); }, clang: t => { tone(t, 900, 700, .2, .2); tone(t, 1410, 1300, .25, .12, 'triangle'); },
  fire: t => { noise(t, .16, .45, 1600, 200); tone(t, 190, 50, .14, .3, 'sine'); }, boom: t => { noise(t, .5, .6, 800, 60, .6, 'lowpass'); tone(t, 110, 28, .4, .5, 'sine'); },
  launch: t => noise(t, .5, .25, 500, 2600), rocketWarn: t => { tone(t, 880, 880, .08, .12); tone(t + .16, 880, 880, .08, .12); }, shellWarn: t => tone(t, 1700, 500, .95, .07, 'sine'),
  multUp: (t, v = 2) => { [0, 4, 7, 12, 16].forEach((n, i) => { const f = 392 * 2 ** ((n + v) / 12); tone(t + i * .055, f, f, .22, .13, 'square'); tone(t + i * .055, f * 2, f * 2, .26, .1, 'triangle'); }); noise(t + .2, .5, .12, 5000, 9000, .7); },
  streakLost: t => [392, 330, 262].forEach((f, i) => tone(t + i * .09, f, f * .94, .15, .13, 'triangle')),
  cue: (t, v) => { noise(t, .05, .3, 2400, 900); const f = { rush: [660, 660], leap: [880, 440], low: [440, 880] }[v] || [660, 660]; tone(t, f[0], f[1], .2, .2); }, strike: t => noise(t, .2, .28, 700, 3200),
  checkpoint: t => [784, 988, 1175].forEach((f, i) => tone(t + .3 + i * .09, f, f, .2, .1, 'sine')), gemMissed: t => tone(t, 420, 210, .22, .07, 'triangle'),
  gem: t => { [523, 659, 784, 1046, 1318, 1568].forEach((f, i) => { tone(t + i * .05, f, f, .3, .13, 'triangle'); tone(t + i * .05, f * 2, f * 2, .2, .05, 'square'); }); noise(t, .6, .1, 6000, 9500, .7); },
  coin: t => { tone(t, 990, 990, .05, .07); tone(t + .05, 1480, 1480, .1, .07); }, heart: t => [523, 659, 784, 1046].forEach((f, i) => tone(t + i * .06, f, f, .16, .12, 'triangle')),
  eat: t => { noise(t, .05, .3, 2600, 900); noise(t + .1, .05, .25, 2200, 800); [659, 784, 988, 1319].forEach((f, i) => tone(t + .12 + i * .055, f, f, .18, .11, 'triangle')); },
  fade: t => tone(t, 700, 350, .25, .08, 'triangle'), penalty: t => { tone(t, 233, 220, .14, .16); tone(t + .13, 175, 150, .28, .18); },
  hurt: t => { tone(t, 320, 70, .3, .3, 'sawtooth'); noise(t, .15, .3, 900, 200); }, dead: t => { tone(t, 440, 55, .9, .25, 'sawtooth'); tone(t + .1, 80, 30, .8, .5, 'sine'); },
};
// Koto over taiko in a Japanese pentatonic mode (D in-scale), 8 bars that vary each pass.
const SC = [146.8, 155.6, 196, 220, 233.1, 293.7, 311.1, 392, 440, 466.2, 587.3];
const MEL = [5, -1, 6, 5, 4, -1, 3, -1, 5, -1, 7, 8, 7, -1, 6, 5, 8, -1, 9, 8, 7, -1, 6, -1, 5, 6, 5, 4, 3, -1, 2, -1, 3, -1, 4, 3, 2, -1, 1, 0, 2, -1, 3, 4, 5, -1, 4, 3, 8, -1, 7, 6, 5, -1, 6, 7, 5, 4, 3, 1, 0, -1, -1, -1];
function sched() {
  while (next < ac.currentTime + .18) {
    const b = beat % 64, bar = b % 16, pass = Math.floor(beat / 64), t = next;
    if ([0, 6, 8, 14].includes(bar)) tone(t, bar ? 105 : 125, 42, .28, bar ? .3 : .5, 'sine', music);
    if ([3, 11].includes(bar) || (pass % 2 && bar === 15)) noise(t, .06, .16, 1500, 500, 2, 'bandpass', music);
    if (bar % 2 === 0) noise(t, .025, .05, 7000, 6000, 1, 'highpass', music);
    const n = MEL[(b + (pass % 3 === 2 ? 16 : 0)) % 64], T = audio.tune, key = 2 ** ((T.shift || 0) / 12), soft = T.lead === 'sawtooth' || T.lead === 'square' ? .45 : 1;
    if (n >= 0 && pass > 0) { tone(t, SC[n] * key * 1.006, SC[n] * key, .5, .16 * soft, T.lead || 'triangle', music); tone(t, SC[n] * key * 2, SC[n] * key * 2, .18, .035 * soft, T.body === 'triangle' ? 'square' : T.body || 'square', music); }
    if (bar % 4 === 0) { const f = SC[[0, 0, 2, 1][Math.floor(b / 16)]] / 2 * key; tone(t, f, f, .24, .17, 'sawtooth', music); }
    next += 60 / (132 + 7 * audio.heat) / 2; beat++;
  }
}
