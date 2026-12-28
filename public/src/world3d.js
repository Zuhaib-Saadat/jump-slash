// The 3D half of the 2.5D look. Rendered at sprite resolution, then dithered to a
// small palette. The plane z=0 lines up pixel for pixel with the 2D sprite layer.
import * as THREE from 'three';
import { GLTFLoader } from '../vendor/loaders/GLTFLoader.js';
import { mergeGeometries } from '../vendor/utils/BufferGeometryUtils.js';
import { rng, CEIL_Y } from './sim.js';
import { MAPS } from './maps.js';

const D = 290, EYE = 92; // camera distance and height above ground
const C = h => new THREE.Color(h);
const hash = (n, s = 0) => rng((n * 73856093) ^ (s * 19349663) ^ 0x5bd1e995);

const COLS = ['top', 'mid', 'hor', 'sun', 'fog', 'light', 'sky', 'gnd'];

// ---- helpers: build props out of primitives, merged into one vertex-coloured mesh
function part(geo, color, x = 0, y = 0, z = 0, o = {}) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  if (o.s) g.scale(...(Array.isArray(o.s) ? o.s : [o.s, o.s, o.s]));
  if (o.rx) g.rotateX(o.rx); if (o.ry) g.rotateY(o.ry); if (o.rz) g.rotateZ(o.rz);
  g.translate(x, y, z); g.deleteAttribute('uv');
  const c = Array.isArray(color) ? C(color[0]).multiplyScalar(color[1]) : C(color), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
}
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d), cyl = (a, b, h, n = 6) => new THREE.CylinderGeometry(a, b, h, n), blob = r => new THREE.IcosahedronGeometry(r, 0);
const merge = l => { const g = mergeGeometries(l); g.computeVertexNormals(); return g; };
let RED, REDD, ROOF, ROOFL, WALL, WOOD, STONE, LIT, PAL; // the colours of the map being built
const PLAIN = {
  RED: '#c23a34', REDD: '#8c2630', ROOF: '#3a4560', ROOFL: '#5b6a88', WALL: '#efe2c8', WOOD: '#6e4a34', STONE: '#8d90a0', LIT: '#ffcf6a', castle: '#f4ecdc', gold: '#d8b050',
  pine: ['#2f6a55', '#3a7c5c', '#458a62', '#58a070'], cedar: ['#1f4f4a', '#28604f', '#317056', '#3f8360'], blossom: ['#f59ab8', '#ffc2d4', '#f8a8c4', '#ffb4cc', '#ffd6e2', '#ee86aa'], leaf: ['#6ba554', '#92c266'],
};
const cap = l => PAL.cap ? l.map(([geo, x, y, z, o]) => part(geo, PAL.cap, x, y, z, o)) : []; // snow on top of things

function roof(w, d, y, h, col = ROOF) { // hipped roof with upturned corners
  const r = part(cyl(w * .18, w * .72, h, 4), col, 0, y + h / 2, 0, { ry: Math.PI / 4 }); r.scale(1, 1, d / w);
  const l = [r, part(box(w * 1.06, 2, d * 1.06), ROOFL, 0, y, 0)];
  if (PAL.cap) { const t = part(cyl(w * .2, w * .6, h * .86, 4), PAL.cap, 0, y + h * .62, 0, { ry: Math.PI / 4 }); t.scale(1, 1, d / w); l.push(t); }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) l.push(part(box(5, 3, 5), ROOFL, sx * w * .52, y + 2.5, sz * d * .52, { rz: sx * .4 }));
  return l;
}
const PROPS = {
  torii: () => { const l = []; for (const s of [-1, 1]) l.push(part(cyl(3, 3.6, 62, 8), RED, s * 22, 31, 0), part(cyl(4.6, 5, 6, 8), '#2a2430', s * 22, 3, 0)); l.push(part(box(70, 5, 7), RED, 0, 60, 0), part(box(80, 4, 9), '#2a2430', 0, 65, 0), part(box(9, 4, 9), '#2a2430', -40, 67, 0, { rz: -.35 }), part(box(9, 4, 9), '#2a2430', 40, 67, 0, { rz: .35 }), part(box(54, 4, 5), RED, 0, 48, 0), part(box(8, 9, 3), '#e8c060', 0, 54.5, 1)); return merge(l); },
  pagoda: () => { const l = [part(box(54, 6, 54), STONE, 0, 3, 0)]; let y = 6; for (let i = 0; i < 5; i++) { const w = 38 - i * 5; l.push(part(box(w, 15, w), WALL, 0, y + 7.5, 0)); for (const s of [-1, 0, 1]) l.push(part(box(2.4, 15, 1), RED, s * w * .47, y + 7.5, w / 2)); l.push(part(box(w * .24, 8, 1), LIT, -w * .23, y + 7, w / 2 + .2), part(box(w * .24, 8, 1), LIT, w * .23, y + 7, w / 2 + .2)); l.push(...roof(w * 1.5, w * 1.5, y + 15, 9)); y += 22; } l.push(part(cyl(.8, 1.4, 26, 5), PAL.gold, 0, y + 10, 0)); return merge(l); },
  castle: () => { const l = [part(cyl(62, 84, 42, 4), '#777a8c', 0, 21, 0, { ry: Math.PI / 4 })]; let y = 42; for (let i = 0; i < 4; i++) { const w = 82 - i * 17; l.push(part(box(w, 22, w * .8), PAL.castle, 0, y + 11, 0)); for (let k = -1; k <= 1; k++) l.push(part(box(w * .13, 8, 1), i % 2 ? LIT : '#3a4058', k * w * .29, y + 12, w * .4 + .4)); l.push(...roof(w * 1.28, w * 1.05, y + 22, 13, PAL.castleRoof || ROOF)); y += 32; } return merge(l); },
  shrine: () => merge([part(box(64, 7, 46), STONE, 0, 3.5, 0), part(box(48, 24, 32), WALL, 0, 19, 0), ...[-1, -.33, .33, 1].map(s => part(box(3, 24, 3), RED, s * 25, 19, 18)), part(box(13, 15, 1), LIT, -9, 17, 16.4), part(box(13, 15, 1), LIT, 9, 17, 16.4), ...roof(74, 54, 31, 19)]),
  lantern: () => merge([part(box(14, 4, 14), STONE, 0, 2, 0), part(cyl(2.6, 3.4, 17), STONE, 0, 12, 0), part(box(11, 3, 11), STONE, 0, 21, 0), part(box(7, 7, 7), LIT, 0, 26, 0), part(cyl(1.5, 11, 6, 4), '#6f7284', 0, 32.5, 0, { ry: Math.PI / 4 }), part(blob(2.4), STONE, 0, 37, 0)]),
  pine: () => merge([part(cyl(2, 4, 34), WOOD, 0, 17, 0, { rz: .08 }), ...cap([[blob(11), -9, 35, 0, { s: [1.2, .35, 1] }], [blob(12), 9, 42, 3, { s: [1.2, .35, 1] }], [blob(7), 3, 58, 2, { s: [1.2, .4, 1] }]]), ...[[-9, 30, 0, 13], [9, 37, 3, 14], [-4, 46, -3, 12], [3, 54, 2, 8]].map(([x, y, z, r], i) => part(blob(r), PAL.pine[i], x, y, z, { s: [1.25, .55, 1.1], ry: i }))]),
  cedar: () => merge([part(cyl(1.6, 3, 20), WOOD, 0, 10, 0), ...[0, 1, 2, 3].map(i => part(cyl(0, 17 - i * 3.6, 24, 7), PAL.cedar[i], 0, 24 + i * 13, 0, { ry: i })), ...cap([0, 1, 2, 3].map(i => [cyl(0, 11 - i * 2.4, 15, 7), 0, 30 + i * 13, 0, { ry: i }]))]),
  sakura: () => merge([part(cyl(2.4, 5, 28), '#5a3a42', 0, 14, 0, { rz: -.12 }), part(cyl(1.4, 2.4, 20), '#5a3a42', -8, 32, 0, { rz: .7 }), part(cyl(1.4, 2.4, 20), '#5a3a42', 9, 33, 2, { rz: -.7 }), ...[[-17, 41, 2, 12], [-4, 50, -3, 15], [13, 46, 4, 14], [22, 38, -2, 9], [2, 39, 8, 11], [-11, 33, 7, 8]].map(([x, y, z, r], i) => part(blob(r), PAL.blossom[i], x, y, z, { s: [1.15, .8, 1], ry: i * 1.3, rz: i }))]),
  bamboo: () => { const r = hash(9), l = []; for (let i = 0; i < 9; i++) { const x = (r() - .5) * 46, z = (r() - .5) * 20, h = 58 + r() * 36, t = (r() - .5) * .16; l.push(part(cyl(1.3, 1.6, h, 5), i % 2 ? '#7fae58' : '#5f9350', x, h / 2, z, { rz: t })); for (let k = 0; k < 4; k++) l.push(part(blob(6), PAL.leaf[i % 3 ? 0 : 1], x - t * h * .5 + (r() - .5) * 13, h - k * 9, z, { s: [1.4, .35, .7], rz: r() - .5 })); } return merge(l); },
  // frost
  ice: () => { const r = hash(21), l = []; for (let i = 0; i < 9; i++) { const h = 22 + r() * 44, x = (r() - .5) * 50; l.push(part(cyl(0, 4 + h * .09, h, 5), ['#bfe6ff', '#8cc8f4', '#e4f6ff'][i % 3], x, h / 2 - 2, (r() - .5) * 22, { rz: -x * .012, ry: r() * 3 })); } return merge(l); },
  // the neon city
  tower: () => { const r = hash(33), l = [part(box(56, 150, 40), WALL, 0, 75, 0), part(box(60, 5, 44), STONE, 0, 151, 0), part(box(30, 16, 24), WALL, -6, 160, 0), part(box(1.6, 40, 1.6), STONE, 14, 172, 0), part(box(3, 3, 3), ['#ff3060', 3], 14, 193, 0), part(box(2, 150, 1), ['#ff3aa8', 2], -28, 75, 20.5)]; for (let y = 0; y < 13; y++) for (let x = 0; x < 6; x++) if (r() < .56) l.push(part(box(5.4, 5, 1), [['#5ae8ff', 1.8], ['#ffd870', 1.9], ['#ff70c8', 1.6], ['#6a78d8', 1]][Math.floor(r() * 4)], -20.5 + x * 8.2, 12 + y * 10.6, 20.2)); return merge(l); },
  sign: () => { const l = [part(box(3, 84, 3), STONE, -11, 42, 0), part(box(20, 58, 4), '#1a1230', 2, 56, 0)], P = ['#ff3aa8', 2.4], B = ['#40e8ff', 2.2]; for (const [w, h, x, y] of [[20, 2, 2, 85], [20, 2, 2, 27], [2, 58, -7.5, 56], [2, 58, 11.5, 56]]) l.push(part(box(w, h, 2), P, x, y, 2)); for (const [w, h, x, y] of [[12, 2, 2, 78], [2, 13, 2, 73], [9, 2, 2, 72], [12, 2, 2, 62], [2, 9, -3, 58], [2, 9, 7, 58], [12, 2, 2, 54], [12, 2, 2, 45], [2, 14, 2, 40], [7, 2, 4, 39], [7, 2, 0, 33]]) l.push(part(box(w, h, 2), B, x, y, 2.4)); return merge(l); },
  billboard: () => { const l = [part(box(4, 70, 4), STONE, -26, 35, 0), part(box(4, 70, 4), STONE, 26, 35, 0), part(box(84, 50, 5), '#140c28', 0, 88, 0)]; for (let i = 0; i < 7; i++) { const w = 2 * Math.sqrt(Math.max(1, 20 * 20 - (17 - i * 5.6) ** 2)); l.push(part(box(w, 4, 1), [['#ffe060', '#ffb850', '#ff8a5a', '#ff5a88', '#ff40b0', '#d838d8', '#9a40f0'][i], 1.9], 0, 105 - i * 5.6, 3)); } for (const s of [-1, 1]) l.push(part(box(2, 50, 2), ['#40e8ff', 2], s * 42, 88, 2), part(box(84, 2, 2), ['#40e8ff', 2], 0, 88 + s * 25, 2)); return merge(l); },
  block: () => { const r = hash(44), l = [part(box(100, 200, 70), '#241e44', 0, -100, 0), part(box(106, 5, 76), STONE, 0, -1, 0), part(box(106, 1.4, 1), ['#ff3aa8', 1.8], 0, -3, 38.4)]; for (let y = 0; y < 12; y++) for (let x = 0; x < 9; x++) if (r() < .42) l.push(part(box(6, 6, 1), [['#5ae8ff', 1.4], ['#ffd870', 1.5], ['#7a68d8', 1]][Math.floor(r() * 3)], -42 + x * 10.5, -16 - y * 14, 35.2)); return merge(l); },
  // the forge
  dead: () => merge([part(cyl(2, 5, 34), '#2c1e24', 0, 17, 0, { rz: -.1 }), ...[[-8, 38, 20, .8], [9, 41, 24, -.65], [-13, 50, 14, .25], [15, 54, 14, -.15], [2, 46, 20, .1], [-16, 42, 10, 1.3]].map(([x, y, h, a]) => part(cyl(.5, 1.8, h), '#38262c', x, y, 0, { rz: a })), ...[[-15, 45], [17, 50], [3, 57], [-15, 57]].map(([x, y]) => part(blob(1.6), ['#ff8a28', 2.4], x, y, 1))]),
  obsidian: () => { const r = hash(27), l = []; for (let i = 0; i < 8; i++) { const h = 18 + r() * 44, x = (r() - .5) * 50; l.push(part(cyl(0, 5 + h * .1, h, 4), i % 2 ? '#2c2234' : '#3e3044', x, h / 2 - 2, (r() - .5) * 20, { rz: -x * .014, ry: r() * 3 })); } for (let i = 0; i < 6; i++) l.push(part(blob(3 + r() * 3), ['#ff6a18', 2], (r() - .5) * 54, 1, 8 + r() * 6, { s: [1.6, .5, 1] })); return merge(l); },
  brazier: () => merge([part(cyl(1.6, 5, 20), '#3a2c34', 0, 10, 0), part(cyl(8, 4, 7, 8), '#4e3c42', 0, 23, 0), part(cyl(0, 6, 16, 5), ['#ff7a1c', 2.2], 0, 34, 0), part(cyl(0, 3.4, 11, 5), ['#ffe070', 2.4], 1, 32, 3)]),
};
function props(id) { // every prop in this map's colours
  PAL = { ...PLAIN, ...MAPS[id].pal }; ({ RED, REDD, ROOF, ROOFL, WALL, WOOD, STONE, LIT } = { ...PLAIN, ...MAPS[id].pal });
  const M = MAPS[id], want = new Set([...M.near, ...M.mid, ...M.far].flat().concat('lantern', M.city ? 'block' : [], id === 'fire' ? 'brazier' : [])), g = {}; for (const k of want) g[k] = PROPS[k]();
  const [a, b] = M.peak || ['#5a5f8c', '#f4f0ff'], crater = id === 'fire';
  g.peak = merge([part(crater ? cyl(.13, 1, .87, 7) : cyl(0, 1, 1, 7), a, 0, crater ? .435 : .5, 0), crater ? part(cyl(.115, .135, .03, 7), b, 0, .87, 0) : part(cyl(0, .345, .34, 7), b, 0, .835, 0), ...(crater ? [[-.3, .55, .5], [.05, .5, .62], [.32, .42, .55]].map(([x, h, y]) => part(box(.022, h, .02), b, x * .5, y, .42, { rx: -.72, rz: -x * 1.2 })) : [])]);
  return g;
}

// ---- small procedural textures
function tex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t; }
function bricks(c, w, h, bw, bh, cols, gap, seed) { const r = hash(seed); c.fillStyle = gap; c.fillRect(0, 0, w, h); for (let y = 0, j = 0; y < h; y += bh, j++) for (let x = -(j % 2) * bw / 2; x < w; x += bw) { const col = cols[Math.floor(r() * cols.length)]; c.fillStyle = col; c.fillRect(x + 1, y + 1, bw - 1, bh - 1); c.fillStyle = 'rgba(255,255,255,.22)'; c.fillRect(x + 1, y + 1, bw - 1, 1); if (r() < .4) { c.fillStyle = 'rgba(0,0,0,.16)'; c.fillRect(x + 2 + r() * (bw - 5), y + 3, 2, 1); } } }

const BRICK = ['#7c7688', '#6d687c', '#8a8292', '#625d72'];
export class World {
  constructor(canvas) {
    const R = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    R.setPixelRatio(1); R.shadowMap.enabled = true; R.shadowMap.type = THREE.BasicShadowMap; R.info.autoReset = false;
    this.scene = new THREE.Scene(); this.root = new THREE.Group(); this.scene.add(this.root);
    this.cam = new THREE.PerspectiveCamera(); this.cam.matrixAutoUpdate = true;
    this.scene.fog = new THREE.Fog(0xffffff, D + 80, D + 2300);
    this.sun = new THREE.DirectionalLight(0xffffff, 3); this.sun.castShadow = true; this.sun.shadow.mapSize.set(1024, 512); this.sun.shadow.bias = -.002; this.sun.shadow.normalBias = 1;
    this.scene.add(this.sun, this.sun.target); this.hemi = new THREE.HemisphereLight(0xffffff, 0x000000, 1); this.scene.add(this.hemi);
    this.theme = {}; for (const k of COLS) this.theme[k] = C('#fff');

    this.vc = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
    const std = o => new THREE.MeshLambertMaterial(o);
    this.m = {
      top: std({}), wall: std({}), wall2: std({}),
      plank: std({ map: tex(32, 32, c => { const cs = ['#b07a48', '#9c6a3e', '#c08a54', '#a87244']; for (let i = 0; i < 4; i++) { c.fillStyle = cs[i]; c.fillRect(i * 8, 0, 8, 32); c.fillStyle = '#6a4228'; c.fillRect(i * 8, 0, 1, 32); c.fillStyle = 'rgba(60,30,20,.4)'; c.fillRect(i * 8 + 3, i * 7, 1, 9); } }) }),
      edge: std({ map: tex(16, 8, c => { c.fillStyle = '#7a4a2c'; c.fillRect(0, 0, 16, 8); c.fillStyle = '#e0a860'; c.fillRect(0, 0, 16, 2); c.fillStyle = '#4a2a1c'; c.fillRect(0, 7, 16, 1); c.fillRect(0, 2, 1, 6); }) }),
      beam: std({ map: tex(24, 12, c => { c.fillStyle = '#b8322f'; c.fillRect(0, 0, 24, 12); c.fillStyle = '#e0584a'; c.fillRect(0, 0, 24, 2); c.fillStyle = '#7a1c28'; c.fillRect(0, 10, 24, 2); c.fillStyle = '#e8c060'; c.fillRect(2, 4, 4, 4); }) }),
      tile: std({ map: tex(8, 16, c => { c.fillStyle = '#46546f'; c.fillRect(0, 0, 8, 16); c.fillStyle = '#7485a5'; c.fillRect(1, 0, 3, 16); c.fillStyle = '#28324a'; c.fillRect(7, 0, 1, 16); c.fillRect(0, 7, 8, 1); }) }),
      red: std({ color: '#c23a34', flatShading: true }), wood: std({ color: '#7a5034', flatShading: true }), steel: std({ color: '#dfe6f4', flatShading: true, emissive: '#38405a' }),
      glow: new THREE.MeshBasicMaterial({ color: '#ffd070' }), rope: std({ color: '#f0dca8', emissive: '#4a3c28' }),
    };
    this.live = new Map(); this.cells = new Map(); this.kits = {}; this.own = { spike: cyl(0, 3.4, 11, 4), lamp: new THREE.SphereGeometry(4, 7, 5) };
    this.sky(); this.mist(); this.postfx(); this.setMap('isles');
  }
  // Swap the whole look. Each map's props and textures are made once and kept.
  setMap(id) {
    if (this.map === MAPS[id]) return; const m = this.map = MAPS[id], M = this.m; if (this.rock) this.reset();
    for (const o of this.cells.values()) this.root.remove(o); this.cells.clear();
    const [tc, tg, tw = 24, th = 12] = m.top || [['#b9b4b0', '#a8a4a8', '#c6bfb4', '#9d9aa2'], '#6d6876'], [wc, wg, ww = 16, wh = 8] = m.wall || [BRICK, '#3d3850'], [la, lb, l0, l1] = m.lip || ['#4f8a52', '#8cc46a', 3, 9];
    const kit = this.kits[id] ||= { g: { ...props(id), ...this.own }, top: tex(48, 48, c => bricks(c, 48, 48, tw, th, tc, tg, 3)), wall2: tex(64, 64, c => bricks(c, 64, 64, ww, wh, wc, wg, 5)),
      wall: tex(64, 64, c => { bricks(c, 64, 64, ww, wh, wc, wg, 5); const r = hash(4); for (let x = 0; x < 64; x++) { const h = l0 + r() * (l1 - l0); c.fillStyle = la; c.fillRect(x, 0, 1, h); c.fillStyle = lb; c.fillRect(x, 0, 1, 2); } }) };
    this.g = kit.g; for (const k of ['top', 'wall', 'wall2']) { M[k].map = kit[k]; M[k].needsUpdate = true; }
    for (const k of ['plank', 'edge']) M[k].color.set(m.plank || '#ffffff'); for (const k of ['beam', 'tile']) M[k].color.set(m.roofT || '#ffffff'); M.red.color.set({ neon: '#6a3a9a', fire: '#4a2c34' }[id] || '#c23a34');
    if (this.rock) this.tintRock();
  }
  tintRock() { for (const q of [this.rock, this.cliff]) q.m.color.set(this.map.rock || '#e6dcf2'); }
  async load() {
    const L = new GLTFLoader(), get = async n => { const s = (await L.loadAsync(`assets/${n}.glb`)).scene; let m; s.traverse(o => { if (o.isMesh) m = o; }); s.updateMatrixWorld(true); const g = m.geometry; g.applyMatrix4(m.matrixWorld); g.computeBoundingBox(); const b = g.boundingBox; g.translate(-(b.min.x + b.max.x) / 2, -b.max.y, -(b.min.z + b.max.z) / 2); g.scale(1 / (b.max.x - b.min.x), 1 / (b.max.y - b.min.y), 1 / (b.max.z - b.min.z)); const t = m.material.map; if (t) { t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true; } return { g, m: new THREE.MeshLambertMaterial({ map: t, color: '#e6dcf2', side: THREE.DoubleSide }) }; };
    [this.cliff, this.rock] = await Promise.all([get('mountainside'), get('boulder_01')]); this.tintRock();
  }

  sky() {
    this.skyU = { top: { value: this.theme.top }, mid: { value: this.theme.mid }, hor: { value: this.theme.hor }, sun: { value: this.theme.sun }, res: { value: new THREE.Vector2() }, hy: { value: .5 }, stars: { value: 0 }, aur: { value: 0 }, t: { value: 0 }, sc: { value: 0 } };
    const m = new THREE.ShaderMaterial({
      uniforms: this.skyU, depthWrite: false, depthTest: false, fog: false,
      vertexShader: 'void main(){gl_Position=vec4(position.xy,1.,1.);}',
      fragmentShader: `uniform vec3 top,mid,hor,sun;uniform vec2 res;uniform float hy,stars,aur,t,sc;
      float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
      float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      void main(){vec2 p=gl_FragCoord.xy;float y=(p.y-hy)/(res.y-hy);
      vec3 c=mix(hor,mid,smoothstep(0.,.42,y));c=mix(c,top,smoothstep(.3,1.05,y));
      vec2 q=vec2(p.x+floor(sc*.03),p.y);float s=h(floor(q));c+=stars*step(.9965,s)*step(.12,y)*(.5+.5*sin(t*2.+s*900.));
      if(aur>0.)for(int i=0;i<2;i++){float k=float(i),w=q.x*.011+k*2.3,cy=.5+k*.2+.09*sin(w+t*.25)+.05*sin(w*2.7-t*.4),u=(y-cy)/.26;float s2=.55+.45*n(vec2(q.x*.12+k*9.,t*.6));
      c+=aur*mix(vec3(.12,.95,.55),vec3(.5,.3,1.),clamp(u,0.,1.))*s2*smoothstep(-.05,.02,u)*smoothstep(1.,.05,u)*.6;}
      vec2 d=p-vec2(res.x*.66,hy+38.);float r=length(d);float R=33.;
      float cut=step(d.y,4.)*step(mod(d.y+100.,7.),max(0.,(4.-d.y)*.12));
      c+=sun*.32*exp(-max(r-R,0.)*.028);if(r<R&&cut<.5)c=mix(sun,hor*1.1,clamp((8.-d.y)/60.,0.,.6))*1.15;
      float cl=n(vec2((p.x+sc*.05+t*1.5)*.012,p.y*.075))*.65+n(vec2((p.x+sc*.05)*.035,p.y*.19))*.35;
      float k=smoothstep(.57,.63,cl)*smoothstep(.05,.3,y)*smoothstep(1.1,.5,y);c=mix(c,mix(hor,vec3(1),.25)*(.75+.3*step(.64,cl)),k*.5);
      gl_FragColor=vec4(c,1.);}`,
    });
    const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); q.frustumCulled = false; q.renderOrder = -10; this.scene.add(q);
  }
  mist() { // glowing haze sheets between the layers hide where the islands end
    this.mistU = { col: { value: this.theme.fog }, t: { value: 0 }, sc: { value: 0 } };
    this.mists = [[-66, -112, 74, .85], [-190, -120, 105, .75], [-420, -140, 160, .7], [-900, -160, 230, .8]].map(([z, y, h, a]) => {
      const m = new THREE.ShaderMaterial({
        uniforms: { ...this.mistU, a: { value: a }, z: { value: z } }, transparent: true, depthWrite: false,
        vertexShader: 'varying vec2 u;varying float x;void main(){u=uv;x=position.x*2600.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader: `uniform vec3 col;uniform float t,sc,a,z;varying vec2 u;varying float x;void main(){float w=(x+sc)*.012;float e=.72+.12*sin(w+t*.3+z)+.08*sin(w*2.7-t*.5+z)+.05*sin(w*6.1+t);gl_FragColor=vec4(col*1.08,a*smoothstep(e,e*.35,u.y));}`,
      });
      const q = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), m); q.scale.set(2600, h, 1); q.position.set(0, y + h / 2, z); q.renderOrder = 2; this.scene.add(q); return q;
    });
  }
  postfx() {
    this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthTexture: new THREE.DepthTexture(4, 4) });
    this.post = new THREE.Scene(); this.postCam = new THREE.Camera();
    this.postU = { a: { value: this.rt.texture }, d: { value: this.rt.depthTexture }, flash: { value: 0 }, nf: { value: new THREE.Vector2(40, 2600) } };
    const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      uniforms: this.postU, depthTest: false, vertexShader: 'void main(){gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: `uniform sampler2D a,d;uniform float flash;uniform vec2 nf;
      float L(ivec2 p){float z=texelFetch(d,clamp(p,ivec2(0),textureSize(d,0)-1),0).r;return nf.x*nf.y/(nf.y-z*(nf.y-nf.x));}
      float B(ivec2 p){int x=p.x&3,y=p.y&3;int m[16]=int[16](0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5);return (float(m[y*4+x])+.5)/16.-.5;}
      void main(){ivec2 p=ivec2(gl_FragCoord.xy);vec3 c=texelFetch(a,p,0).rgb;float z=L(p);
      float e=max(max(L(p+ivec2(1,0)),L(p-ivec2(1,0))),max(L(p+ivec2(0,1)),L(p-ivec2(0,1))))-z;
      c*=1.-.5*step(9.+z*.02,e)*smoothstep(900.,350.,z);
      c=c/(1.+max(c-.8,0.)*.6);c=pow(clamp(c,0.,1.),vec3(1./2.2));c=mix(vec3(dot(c,vec3(.3,.59,.11))),c,1.14);
      c+=flash;const float N=17.;c=floor(c*N+.5+B(p)*.95)/N;gl_FragColor=vec4(clamp(c,0.,1.),1.);}`,
    })); q.frustumCulled = false; this.post.add(q);
  }
  resize(W, H) { this.W = W; this.H = H; this.r.setSize(W, H, false); this.rt.setSize(W, H); this.skyU.res.value.set(W, H); }

  setTheme(dist) { // blends over the last 60 m of every 300 m
    const f = dist / 300, i = Math.floor(f), t = Math.max(0, (f - i - .8) / .2), L = this.map.themes, A = L[i % L.length], B = L[(i + 1) % L.length], T = this.theme, n = k => (A[k] || 0) + ((B[k] || 0) - (A[k] || 0)) * t;
    for (const k of COLS) T[k].set(A[k]).lerp(C(B[k]), t);
    this.scene.fog.color.copy(T.fog); this.sun.color.copy(T.light); this.sun.intensity = n('li'); this.hemi.color.copy(T.sky); this.hemi.groundColor.copy(T.gnd); this.hemi.intensity = n('amb'); this.skyU.stars.value = n('stars'); this.skyU.aur.value = n('aur');
  }
  mesh(g, m, x, y, z, s = 1, cast = false) { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); if (Array.isArray(s)) o.scale.set(...s); else o.scale.setScalar(s); o.castShadow = cast; o.receiveShadow = true; return o; }
  slab(w, h, d, mats, u) { // box with per-face textures tiled in world pixels; mats=[front, top, bottom, side]
    const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv, dims = [[d, h, 3], [d, h, 3], [w, d, 1], [w, d, 2], [w, h, 0], [w, h, 0]];
    for (let f = 0; f < 6; f++) { const [a, b, i] = dims[f], [tw, th] = u[i]; for (let k = 0; k < 4; k++) { const n = f * 4 + k; uv.setXY(n, uv.getX(n) * a / tw, 1 - (1 - uv.getY(n)) * b / th); } }
    const o = new THREE.Mesh(g, [mats[3], mats[3], mats[1], mats[2], mats[0], mats[0]]); o.receiveShadow = true; o.castShadow = true; return o;
  }
  build(kind, a) {
    const G = new THREE.Group(), M = this.m;
    if (kind === 'ground') {
      const w = a.x1 - a.x0, s = this.slab(w, 64, 74, [M.wall, M.top, M.wall, M.wall], [[64, 64], [48, 48], [64, 64], [64, 64]]); s.position.set(w / 2, -32, -27); G.add(s);
      const b = this.slab(w, 256, 74, [M.wall2, M.wall2, M.wall2, M.wall2], [[64, 64], [64, 64], [64, 64], [64, 64]]); b.position.set(w / 2, -192, -27); G.add(b);
      G.position.x = a.x0; const r = hash(Math.round(a.x0));
      for (let x = 14 + r() * 40; x < w - 14; x += 60 + r() * 90) { if (r() < .55) G.add(this.mesh(this.g.brazier || this.g.lantern, this.vc, x, 0, -48, .85, true)); else G.add(this.mesh(this.rock.g, this.rock.m, x, 9 + r() * 6, -50, [24, 24, 20], true)); }
    } else if (kind === 'plat') {
      const w = a.x1 - a.x0, s = this.slab(w, 6, 40, [M.edge, M.plank, M.plank, M.edge], [[16, 8], [32, 32], [32, 32], [16, 8]]); s.position.set(w / 2, -3, -13); G.add(s);
      const n = Math.max(2, Math.round(w / 60)); for (let i = 0; i < n; i++) G.add(this.mesh(box(4, 360, 4), M.red, 6 + (w - 12) * i / (n - 1), -185, -28, 1, true));
      G.position.set(a.x0, a.y, 0);
    } else if (kind === 'ceils') {
      const w = a.x1 - a.x0, s = this.slab(w, 11, 62, [M.beam, M.beam, M.plank, M.beam], [[24, 12], [24, 12], [32, 32], [24, 12]]); s.position.set(w / 2, 5.5, -22); G.add(s);
      const t = this.slab(w + 14, 5, 40, [M.tile, M.tile, M.tile, M.tile], [[8, 16], [8, 16], [8, 16], [8, 16]]); t.position.set(w / 2, 19, 2); t.rotation.x = .5; G.add(t);
      for (const x of [8, w - 8]) G.add(this.mesh(cyl(4, 4, 420, 8), M.red, x, -210, -44, 1, true));
      for (let x = 40; x < w - 20; x += 62) G.add(this.mesh(this.g.lamp, M.glow, x, -11, -40, [1, 1.25, 1]), this.mesh(box(1, 8, 1), M.rope, x, -4, -40));
      G.position.set(a.x0, a.y, 0);
    } else if (kind === 'spikes') {
      const w = a.x1 - a.x0, n = Math.max(2, Math.round(w / 7)), l = []; for (let r = 0; r < 2; r++) for (let i = 0; i < n; i++) l.push(this.g.spike.clone().rotateY(.5).translate((i + .5) * w / n + r * 2 - 1, 5.5, -r * 8));
      const sp = this.mesh(mergeGeometries(l), M.steel, 0, 0, 0, 1, true); G.add(sp);
      G.add(this.mesh(box(w, 1.5, 18), M.wood, w / 2, .7, -4)); G.position.set(a.x0, a.y, 2);
    } else if (kind === 'beams') {
      const l = this.mesh(cyl(6, 6, 64, 9), M.red, 9, a.y + 8, -20, 1, true); l.rotation.x = Math.PI / 2; G.add(l);
      for (let i = 0; i < 7; i++) { const t = i / 7 * Math.PI * 2, s = this.mesh(this.g.spike, M.steel, 9 + Math.cos(t) * 8, a.y + 8 + Math.sin(t) * 8, 9, [.8, .8, .8]); s.rotation.z = t - Math.PI / 2; G.add(s); }
      for (const z of [8, -44]) G.add(this.mesh(box(1.6, 260, 1.6), M.rope, 9, a.y + 140, z)); G.position.x = a.x0;
    }
    return G;
  }
  drop(o) { // free everything made for this piece; props in this.g and the rocks are shared
    this.root.remove(o); const keep = new Set([...Object.values(this.g), this.rock.g, this.cliff.g]);
    o.traverse(m => { if (m.isMesh && !keep.has(m.geometry)) m.geometry.dispose(); });
  }

  cell(layer, c) { // one clump of scenery, always the same for the same cell number
    const r = hash(c, layer), G = new THREE.Group(), pick = a => a[Math.floor(r() * a.length)], [size] = LAYERS[layer], vc = this.vc, g = this.g;
    const { near, mid, far, city } = this.map;
    const isle = (x, y, z, w, h, d) => { // floating rock, or a tower block in the city
      if (city) { const m = this.mesh(g.block, vc, x, y, z, [w * .0105, h * .009, d * .013]); G.add(m); return; }
      const m = this.mesh(this.cliff.g, this.cliff.m, x, y + 3, z, [w, h, d]); m.rotation.y = (r() - .5) * .5; G.add(m); G.add(this.mesh(this.rock.g, this.rock.m, x, y + 4, z - d * .1, [w * 1.05, 26, d * 1.3]));
    };
    const put = (n, x, y, z, s) => { const m = this.mesh(g[n], vc, x, y, z, n === 'tower' ? s * [.5, .5 + r() * .3, .5 + r() * .45][layer] : s, false); m.rotation.y = (r() - .5) * (city ? .3 : .7); G.add(m); };
    const x = r() * size * .4;
    if (layer === 0) { const z = -95 - r() * 35, y = -16 - r() * 16; isle(x, y, z, 120, 130, 60); put(pick(near[0]), x - 18, y, z, 1 + r() * .3); if (r() < .75) put(pick(near[1]), x + 34, y, z + 6, .9); }
    if (layer === 1) { const z = -230 - r() * 90, y = -20 + r() * 40; isle(x, y, z, 210, 240, 110); put(pick(mid[0]), x, y, z, 1.15 + r() * .3); for (let i = 0; i < 3; i++) put(pick(mid[1]), x + (i < 2 ? -1 : 1) * (58 + i * 16), y - 3, z - 8 + r() * 24, 1.1 + r() * .5); }
    if (layer === 2) { const z = -520 - r() * 200, y = 10 + r() * 60; isle(x, y, z, 420, 460, 200); put(pick(far[0]), x, y, z, 1.5 + r() * .5); for (let i = 0; i < 5; i++) put(pick(far[1]), x - 170 + i * 84, y - 4, z + 30, 1.6 + r() * .8); }
    if (layer === 3) for (let i = 0; i < 3; i++) { const h = 330 + r() * 330, X = x + i * 260, z = -1350 - r() * 250; const k = 1 + r() * .4; G.add(this.mesh(g.peak, vc, X, -140, z, [h * k, h, h * .8])); }
    G.position.x = c * size; return G;
  }

  sync(sim, camX) {
    const lo = camX - 60, hi = camX + this.W + 130, seen = new Set();
    const need = (key, kind, a) => { seen.add(key); if (!this.live.has(key)) { const o = this.build(kind, a); this.live.set(key, o); this.root.add(o); } };
    for (const s of sim.solids) {
      if (s.x1 < lo || s.x0 > hi) continue;
      if (s.kind === 'plat') need('p' + s.x0 + '|' + s.y, 'plat', s);
      else for (let x = s.x0, i = 0; x < s.x1; x += 192, i++) if (x < hi && x + 192 > lo) need('g' + s.x0 + '|' + i, 'ground', { x0: x, x1: Math.min(x + 192.5, s.x1) });
    }
    for (const k of ['ceils', 'spikes', 'beams']) for (const a of sim[k]) if (a.x1 > lo && a.x0 < hi) need(k + a.x0, k, a);
    for (const [k, o] of this.live) if (!seen.has(k)) { this.drop(o); this.live.delete(k); }
    const mid = camX + this.W / 2; seen.clear();
    LAYERS.forEach(([size, z0], l) => {
      const half = this.W / 2 * (D - z0) / D + size * .9;
      for (let c = Math.floor((mid - half) / size); c <= Math.floor((mid + half) / size); c++) { const k = l + ':' + c; seen.add(k); if (!this.cells.has(k)) { const o = this.cell(l, c); this.cells.set(k, o); this.root.add(o); } }
    });
    for (const [k, o] of this.cells) if (!seen.has(k)) { this.root.remove(o); this.cells.delete(k); }
  }
  reset() { for (const o of this.live.values()) this.drop(o); this.live.clear(); }

  // camX/camY: world position of the bottom-left pixel of the view
  render(sim, camX, camY, t, flash) {
    const { W, H, cam } = this, n = 40, f = 2600;
    this.sync(sim, camX); this.setTheme(sim.dist);
    this.root.position.x = -camX - W / 2;
    const eye = EYE + camY * .4; cam.position.set(0, eye, D);
    cam.projectionMatrix.makePerspective(-W / 2 * n / D, W / 2 * n / D, (camY + H - eye) * n / D, (camY - eye) * n / D, n, f); cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    this.skyU.hy.value = eye - camY - 6; this.skyU.t.value = this.mistU.t.value = t; this.skyU.sc.value = this.mistU.sc.value = camX;
    const S = this.sun, sc = S.shadow.camera; S.position.set(-90, 260, 170); S.target.position.set(0, 0, -20); if (sc.right !== W / 2 + 60) { sc.left = -W / 2 - 60; sc.right = W / 2 + 60; sc.top = 170; sc.bottom = -110; sc.near = 20; sc.far = 620; sc.updateProjectionMatrix(); }
    this.postU.flash.value = flash;
    this.r.info.reset();
    this.r.setRenderTarget(this.rt); this.r.render(this.scene, cam); this.r.setRenderTarget(null); this.r.render(this.post, this.postCam);
  }
}
const LAYERS = [[190, -110], [330, -280], [560, -640], [900, -1450]];
