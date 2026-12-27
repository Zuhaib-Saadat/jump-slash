// Everything the Design screen can change. No drawing here, so Node can test it.
export const DYES = ['#2f4a8a', '#4a9ad0', '#2f7a56', '#8fb04a', '#d9a94e', '#d8662e', '#d8374a', '#e8709a', '#6a4298', '#7a5232', '#3a3550', '#e8e4ee'];
const SKINS = ['#fbe0c8', '#e9b48a', '#cf9464', '#a86e44', '#7c4a2c', '#53301f'];
const HAIRS = ['#241c2c', '#4e3020', '#8a5230', '#c8803a', '#e8c868', '#b8b4c0', '#f4f0f4', '#c8323e', '#4a7ae0', '#e868b0'];
// [bright edge, middle, deep]
export const TRAILS = {
  ice: ['#ffffff', '#c9f4ff', '#58b8f0'], gold: ['#ffffff', '#fff0a0', '#f0b030'], fire: ['#fff6c0', '#ffb030', '#e8402a'], pink: ['#ffffff', '#ffc0e0', '#f0589c'],
  jade: ['#ffffff', '#b8ffc8', '#30c078'], violet: ['#ffffff', '#dcb8ff', '#8a48e0'], steel: ['#ffffff', '#e0e4f0', '#98a0b8'], rainbow: null,
};
export const TABS = {
  FACE: [
    { key: 'skin', label: 'SKIN', colors: SKINS },
    { key: 'hair', label: 'HAIR', opts: ['bald', 'short', 'topknot', 'long', 'spiky'] },
    { key: 'hairC', label: 'HAIR COLOR', colors: HAIRS },
    { key: 'beard', label: 'BEARD', opts: ['none', 'stubble', 'goatee', 'full', 'long'] },
    { key: 'mustache', label: 'MUSTACHE', opts: ['none', 'short', 'handlebar', 'drooping'] },
  ],
  CLOTHES: [
    { key: 'hat', label: 'HEAD', opts: ['none', 'straw hat', 'headband', 'helmet', 'fox mask'], dye: 'hatC' },
    { key: 'neck', label: 'NECK', opts: ['none', 'scarf', 'long scarf', 'twin scarf', 'cape'], dye: 'neckC' },
    { key: 'top', label: 'TOP', opts: ['none', 'kimono', 'vest', 'armor', 'long coat'], dye: 'topC' },
    { key: 'belt', label: 'BELT', opts: ['none', 'sash', 'rope'], dye: 'beltC' },
    { key: 'legs', label: 'LEGS', opts: ['none', 'trousers', 'shorts', 'wide hakama'], dye: 'legsC' },
    { key: 'feet', label: 'FEET', opts: ['none', 'sandals', 'shoes', 'boots'], dye: 'feetC' },
  ],
  EFFECTS: [
    { key: 'slash', label: 'SLASH', opts: ['crescent', 'twin', 'flame', 'lightning', 'ink', 'petals'] },
    { key: 'slashC', label: 'SLASH COLOR', trails: Object.keys(TRAILS) },
    { key: 'hit', label: 'ENEMY HIT', opts: ['cut in two', 'shatter', 'comic', 'petals', 'ink', 'smoke'] },
  ],
};
export const DEFAULT = {
  skin: '#e9b48a', hair: 'short', hairC: '#241c2c', beard: 'none', mustache: 'none',
  hat: 'straw hat', hatC: '#d9a94e', neck: 'scarf', neckC: '#d8374a', top: 'kimono', topC: '#2f4a8a', belt: 'sash', beltC: '#d8374a', legs: 'trousers', legsC: '#3a3550', feet: 'shoes', feetC: '#7a5232',
  slash: 'crescent', slashC: 'ice', hit: 'cut in two',
};
export const choices = r => r.opts || r.colors || r.trails;
const FIELDS = Object.values(TABS).flat().flatMap(r => r.dye ? [[r.key, choices(r)], [r.dye, DYES]] : [[r.key, choices(r)]]);
// saved looks may be old or damaged: anything unknown falls back to the default
export function clean(l) { const o = {}; for (const [k, list] of FIELDS) o[k] = list.includes(l?.[k]) ? l[k] : DEFAULT[k]; return o; }
export function randomLook(r = Math.random) { const o = {}; for (const [k, list] of FIELDS) o[k] = list[Math.floor(r() * list.length)]; return o; }
