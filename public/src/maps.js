// The maps to choose from: colours, scenery, weather, music and favourite dangers. No drawing here.
// themes: the light changes every 300 m. A colour written as [colour, n] glows n times as bright.
// favor: level pieces (chunks.js) that turn up more often on this map.
export const MAPS = {
  isles: {
    name: 'SAKURA ISLES', note: 'A BIT OF EVERYTHING', col: '#ff8ab0', favor: [],
    themes: [
      { top: '#3b2a6b', mid: '#d3577a', hor: '#ffb46a', sun: '#fff0b8', fog: '#e58a72', light: '#ffc890', li: 3.0, sky: '#8f7fd0', gnd: '#6a3a50', amb: 1.7 },
      { top: '#070b26', mid: '#1b2a63', hor: '#4a6fa8', sun: '#e8f2ff', fog: '#33528c', light: '#a9c8ff', li: 2.3, sky: '#5a78c8', gnd: '#232a52', amb: 1.6, stars: 1 },
      { top: '#4f8fc4', mid: '#f0b2b8', hor: '#ffe6c0', sun: '#fffbe8', fog: '#f2bfb8', light: '#fff0d8', li: 3.0, sky: '#b8d4f0', gnd: '#a07a80', amb: 1.9 },
      { top: '#1a0614', mid: '#6e1428', hor: '#d8402e', sun: '#ff7a52', fog: '#8e2430', light: '#ff9a78', li: 2.7, sky: '#8a4868', gnd: '#401828', amb: 1.6, stars: .6 },
    ],
    pal: { castleRoof: '#33505c' },
    near: [['sakura', 'pine', 'bamboo', 'sakura', 'torii'], ['lantern', 'pine', 'bamboo', 'cedar']], mid: [['pagoda', 'shrine', 'torii', 'shrine'], ['cedar', 'sakura', 'pine']], far: [['castle', 'pagoda', 'castle', 'shrine'], ['cedar', 'cedar', 'sakura']],
    fall: { kind: 'petal', cols: ['#ffc2d4', '#f08aa8'] },
  },
  snow: {
    name: 'FROST PEAKS', note: 'WIDE PITS AND HIGH PLATFORMS', col: '#9adcff', favor: ['smallPit', 'step', 'widePit', 'ceilingPit', 'spikeBridge', 'islands', 'highRoad', 'ceilingKites', 'ninjaPit', 'ceilingRun', 'skyFight'],
    themes: [
      { top: '#2f6fb8', mid: '#8cc4ea', hor: '#f4e4e0', sun: '#ffffff', fog: '#c4dcf2', light: '#fff4e4', li: 2.7, sky: '#b0d0f8', gnd: '#7088b0', amb: 1.6 },
      { top: '#04102e', mid: '#0e3058', hor: '#2f7a90', sun: '#e4fff4', fog: '#28587c', light: '#a0e4e8', li: 2.2, sky: '#4a88b8', gnd: '#1c3458', amb: 1.6, stars: 1, aur: 1 },
      { top: '#4a4a92', mid: '#b48ac8', hor: '#ffc4b4', sun: '#fff2d8', fog: '#c8a8d4', light: '#ffd4c4', li: 2.7, sky: '#a8a0e0', gnd: '#6a5a90', amb: 1.6 },
      { top: '#0a0a34', mid: '#322a70', hor: '#7a5ab0', sun: '#f4e8ff', fog: '#4a4088', light: '#c4b8ff', li: 2.2, sky: '#6a60b8', gnd: '#2c2858', amb: 1.6, stars: 1, aur: .7 },
    ],
    pal: { ROOF: '#44608a', ROOFL: '#e8f2ff', STONE: '#a8b8cc', WALL: '#dcd2c4', cedar: ['#1f4a58', '#28585f', '#306a6c', '#3c7a78'], pine: ['#2c5c60', '#36706c', '#408078', '#4c9084'], cap: '#f2f8ff' },
    top: [['#dce8f6', '#cbdcf0', '#e8f0fa', '#bfd2ea'], '#a4bcdc'], wall: [['#6884a8', '#5a749a', '#7892b4', '#50698e'], '#33486c'], lip: ['#b4cdea', '#f6fbff', 5, 8], rock: '#b8d4fa', peak: ['#7890c0', '#ffffff'], plank: '#c8d4e8', roofT: '#a8d0ff',
    near: [['cedar', 'pine', 'ice', 'cedar', 'torii'], ['lantern', 'ice', 'pine', 'cedar']], mid: [['shrine', 'pagoda', 'torii', 'ice'], ['cedar', 'pine', 'cedar']], far: [['castle', 'shrine', 'pagoda', 'castle'], ['cedar', 'cedar', 'pine']],
    fall: { kind: 'snow', cols: ['#ffffff', '#d4e8ff'] }, tune: { shift: 5, lead: 'sine', body: 'triangle' },
  },
  neon: {
    name: 'NEON EDO', note: 'MORE GUNS AND ROCKETS', col: '#ff4ad0', favor: ['firstGunner', 'step', 'rocketLow', 'cannon', 'gunLine', 'shieldGun', 'rocketPair', 'ninjaGun', 'warzone', 'skyFight', 'crossfire', 'shellRush'],
    themes: [
      { top: '#0c0630', mid: '#4a1880', hor: '#ff4aa0', sun: '#ffe060', fog: '#7a2a9a', light: '#d8a8ff', li: 2.3, sky: '#7a5ae0', gnd: '#4a1860', amb: 1.7, stars: .5 },
      { top: '#03101e', mid: '#083a58', hor: '#20c0c8', sun: '#d0fff4', fog: '#125a78', light: '#a0f0ff', li: 2.2, sky: '#3a90c0', gnd: '#102a50', amb: 1.7, stars: .4 },
      { top: '#1c0428', mid: '#8a1060', hor: '#ff8a3a', sun: '#fff0a0', fog: '#a02a70', light: '#ffc0b0', li: 2.4, sky: '#a04ac0', gnd: '#501048', amb: 1.7, stars: .2 },
    ],
    pal: { RED: ['#ff2a80', 1.7], REDD: '#8a1a60', ROOF: '#2a2a58', ROOFL: ['#28d8f0', 1.3], STONE: '#4a4878', WALL: '#34305c', WOOD: '#2c2848', LIT: ['#5ae8ff', 2.2], blossom: ['#ff4ac0', '#ff7ad8', '#e83ab0', '#ff62cc', '#ff98e4', '#d02aa0'] },
    top: [['#5a5888', '#504e7c', '#646294', '#4a4874'], '#2c2850', 24, 24], wall: [['#38345e', '#302c54', '#403c6a', '#2a264a'], '#1a1634', 32, 16], lip: ['#1c98b8', '#5af0ff', 3, 3], rock: '#6a5a9a', peak: ['#2c2060', '#5a30a0'], plank: '#a89ae8', roofT: '#a888ff',
    near: [['sign', 'tower', 'sakura', 'sign', 'torii'], ['sign', 'lantern', 'tower']], mid: [['tower', 'tower', 'pagoda', 'billboard'], ['tower', 'sign', 'tower']], far: [['tower', 'castle', 'tower', 'pagoda'], ['tower', 'tower', 'tower']], city: true,
    fall: { kind: 'rain', cols: ['#8ae0ff', '#c090ff'] }, tune: { shift: -2, lead: 'sawtooth', body: 'square' },
  },
  fire: {
    name: 'DEMON FORGE', note: 'SPIKES, BEAMS AND FALLING SHELLS', col: '#ff6a2a', favor: ['hopSpikes', 'twoSpikes', 'rollBeam', 'shellOne', 'spikeBridge', 'beamSpike', 'cannonSpikes', 'barrage', 'ninjaSpikes', 'gauntlet', 'spikeRoof', 'shellRush', 'demonGate'],
    themes: [
      { top: '#1c0a18', mid: '#6a1c1c', hor: '#ff7a28', sun: '#ffd860', fog: '#b03c1c', light: '#ffb080', li: 2.7, sky: '#8a4a58', gnd: '#702414', amb: 1.7 },
      { top: '#0c0a10', mid: '#38283a', hor: '#a04a34', sun: '#ff9a5a', fog: '#6a3830', light: '#ffa888', li: 2.5, sky: '#6a5a70', gnd: '#582418', amb: 1.8 },
      { top: '#280410', mid: '#a01418', hor: '#ffb030', sun: '#fff0a0', fog: '#d04a18', light: '#ffc490', li: 2.8, sky: '#a04a48', gnd: '#802814', amb: 1.7 },
    ],
    pal: { RED: '#38242e', REDD: '#241820', ROOF: '#2c222e', ROOFL: '#7a2c20', STONE: '#54464e', WALL: '#4a3a40', WOOD: '#2e2024', LIT: ['#ff8a28', 2.4], castle: '#4c3c44', gold: ['#ff8a28', 1.6] },
    top: [['#5c4a50', '#524248', '#665258', '#483a42'], '#c8481c'], wall: [['#4c3c44', '#42343c', '#56444a', '#3a2c34'], '#8c2c14'], lip: ['#e85a1c', '#ffd050', 2, 7], rock: '#8a6464', peak: ['#40262e', ['#ff7a20', 2]], plank: '#a88078', roofT: '#c08078',
    near: [['dead', 'obsidian', 'dead', 'torii'], ['obsidian', 'brazier', 'dead']], mid: [['shrine', 'obsidian', 'pagoda', 'torii'], ['dead', 'obsidian', 'dead']], far: [['castle', 'castle', 'pagoda'], ['obsidian', 'dead', 'obsidian']],
    fall: { kind: 'ember', cols: ['#ffb040', '#ff6a20'] }, tune: { shift: -5, lead: 'square', body: 'sawtooth' },
  },
  maple: {
    name: 'MAPLE VALLEY', note: 'NINJA COUNTRY', col: '#ffb030', favor: ['ninjaRush', 'ninjaLeap', 'ninjaLow', 'ninjaPair', 'ninjaPairB', 'ninjaGun', 'ninjaSpikes', 'ninjaTrio', 'ninjaPit', 'ninjaSquad'],
    themes: [
      { top: '#4a78a8', mid: '#e8c08a', hor: '#fff0c0', sun: '#fffce8', fog: '#ecc890', light: '#fff0c8', li: 3.0, sky: '#c0d0e0', gnd: '#a07840', amb: 1.7 },
      { top: '#5a3060', mid: '#d86838', hor: '#ffc850', sun: '#fff4c0', fog: '#e09048', light: '#ffd088', li: 3.0, sky: '#b08a90', gnd: '#80482c', amb: 1.7 },
      { top: '#0c1434', mid: '#2c4068', hor: '#c89a60', sun: '#fff0b0', fog: '#5a6078', light: '#ffe0a8', li: 2.3, sky: '#6a80b0', gnd: '#4a3a38', amb: 1.6, stars: 1 },
    ],
    pal: { ROOF: '#5a4038', ROOFL: '#a07848', WALL: '#f4e4c0', blossom: ['#e85a28', '#ff8a38', '#d8401c', '#f87028', '#ffa848', '#c03418'], pine: ['#7a7c38', '#94903c', '#b09c40', '#ccb04c'], cedar: ['#a8781c', '#c89428', '#e0b038', '#f4cc50'], leaf: ['#8a9c40', '#b4b450'] },
    top: [['#c8a878', '#b89a6c', '#d4b688', '#a88c60'], '#7a5c3c'], wall: [['#94785c', '#846a50', '#a48668', '#745c46'], '#4a3628'], lip: ['#c8501c', '#ffa838', 3, 9], rock: '#e8c898', peak: ['#80607c', '#f8dcb0'], plank: '#ffe0b0', roofT: '#e0b890',
    near: [['sakura', 'bamboo', 'sakura', 'cedar', 'torii'], ['lantern', 'sakura', 'pine', 'bamboo']], mid: [['shrine', 'pagoda', 'shrine', 'torii'], ['sakura', 'cedar', 'sakura']], far: [['pagoda', 'castle', 'shrine'], ['sakura', 'cedar', 'sakura']],
    fall: { kind: 'leaf', cols: ['#ff9a38', '#d8481c'] }, tune: { shift: 2, lead: 'triangle', body: 'triangle' },
  },
};
export const mapId = id => Object.hasOwn(MAPS, id ?? '') ? id : 'isles';
