// The 3D half of the 2.5D look. Rendered at sprite resolution, then dithered to a
// small palette. The plane z=0 lines up pixel for pixel with the 2D sprite layer.
import * as THREE from 'three';
import { GLTFLoader } from '../vendor/loaders/GLTFLoader.js';
import { mergeGeometries } from '../vendor/utils/BufferGeometryUtils.js';
import { rng, CEIL_Y } from './sim.js';

const D = 290, EYE = 92; // camera distance and height above ground
const C = h => new THREE.Color(h);
const hash = (n, s = 0) => rng((n * 73856093) ^ (s * 19349663) ^ 0x5bd1e995);

export const THEMES = [
  { name: 'Dusk', top: '#3b2a6b', mid: '#d3577a', hor: '#ffb46a', sun: '#fff0b8', fog: '#e58a72', light: '#ffc890', li: 3.0, sky: '#8f7fd0', gnd: '#6a3a50', amb: 1.7, stars: 0 },
  { name: 'Night', top: '#070b26', mid: '#1b2a63', hor: '#4a6fa8', sun: '#e8f2ff', fog: '#33528c', light: '#a9c8ff', li: 2.3, sky: '#5a78c8', gnd: '#232a52', amb: 1.6, stars: 1 },
  { name: 'Dawn', top: '#4f8fc4', mid: '#f0b2b8', hor: '#ffe6c0', sun: '#fffbe8', fog: '#f2bfb8', light: '#fff0d8', li: 3.0, sky: '#b8d4f0', gnd: '#a07a80', amb: 1.9, stars: 0 },
  { name: 'Blood moon', top: '#1a0614', mid: '#6e1428', hor: '#d8402e', sun: '#ff7a52', fog: '#8e2430', light: '#ff9a78', li: 2.7, sky: '#8a4868', gnd: '#401828', amb: 1.6, stars: .6 },
];
const COLS = ['top', 'mid', 'hor', 'sun', 'fog', 'light', 'sky', 'gnd'];

// ---- helpers: build props out of primitives, merged into one vertex-coloured mesh
function part(geo, color, x = 0, y = 0, z = 0, o = {}) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  if (o.s) g.scale(...(Array.isArray(o.s) ? o.s : [o.s, o.s, o.s]));
  if (o.rx) g.rotateX(o.rx); if (o.ry) g.rotateY(o.ry); if (o.rz) g.rotateZ(o.rz);
  g.translate(x, y, z); g.deleteAttribute('uv');
  const c = C(color), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
}
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d), cyl = (a, b, h, n = 6) => new THREE.CylinderGeometry(a, b, h, n), blob = r => new THREE.IcosahedronGeometry(r, 0);
const merge = l => { const g = mergeGeometries(l); g.computeVertexNormals(); return g; };
const RED = '#c23a34', REDD = '#8c2630', ROOF = '#3a4560', ROOFL = '#5b6a88', WALL = '#efe2c8', WOOD = '#6e4a34', STONE = '#8d90a0', LIT = '#ffcf6a';

function roof(w, d, y, h, col = ROOF) { // hipped roof with upturned corners
  const r = part(cyl(w * .18, w * .72, h, 4), col, 0, y + h / 2, 0, { ry: Math.PI / 4 }); r.scale(1, 1, d / w);
  const l = [r, part(box(w * 1.06, 2, d * 1.06), ROOFL, 0, y, 0)];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) l.push(part(box(5, 3, 5), ROOFL, sx * w * .52, y + 2.5, sz * d * .52, { rz: sx * .4 }));
  return l;
}
const PROPS = {
  torii: () => { const l = []; for (const s of [-1, 1]) l.push(part(cyl(3, 3.6, 62, 8), RED, s * 22, 31, 0), part(cyl(4.6, 5, 6, 8), '#2a2430', s * 22, 3, 0)); l.push(part(box(70, 5, 7), RED, 0, 60, 0), part(box(80, 4, 9), '#2a2430', 0, 65, 0), part(box(9, 4, 9), '#2a2430', -40, 67, 0, { rz: -.35 }), part(box(9, 4, 9), '#2a2430', 40, 67, 0, { rz: .35 }), part(box(54, 4, 5), RED, 0, 48, 0), part(box(8, 9, 3), '#e8c060', 0, 54.5, 1)); return merge(l); },
  pagoda: () => { const l = [part(box(54, 6, 54), STONE, 0, 3, 0)]; let y = 6; for (let i = 0; i < 5; i++) { const w = 38 - i * 5; l.push(part(box(w, 15, w), WALL, 0, y + 7.5, 0)); for (const s of [-1, 0, 1]) l.push(part(box(2.4, 15, 1), RED, s * w * .47, y + 7.5, w / 2)); l.push(part(box(w * .24, 8, 1), LIT, -w * .23, y + 7, w / 2 + .2), part(box(w * .24, 8, 1), LIT, w * .23, y + 7, w / 2 + .2)); l.push(...roof(w * 1.5, w * 1.5, y + 15, 9)); y += 22; } l.push(part(cyl(.8, 1.4, 26, 5), '#d8b050', 0, y + 10, 0)); return merge(l); },
  castle: () => { const l = [part(cyl(62, 84, 42, 4), '#777a8c', 0, 21, 0, { ry: Math.PI / 4 })]; let y = 42; for (let i = 0; i < 4; i++) { const w = 82 - i * 17; l.push(part(box(w, 22, w * .8), '#f4ecdc', 0, y + 11, 0)); for (let k = -1; k <= 1; k++) l.push(part(box(w * .13, 8, 1), i % 2 ? LIT : '#3a4058', k * w * .29, y + 12, w * .4 + .4)); l.push(...roof(w * 1.28, w * 1.05, y + 22, 13, '#33505c')); y += 32; } return merge(l); },
  shrine: () => merge([part(box(64, 7, 46), STONE, 0, 3.5, 0), part(box(48, 24, 32), WALL, 0, 19, 0), ...[-1, -.33, .33, 1].map(s => part(box(3, 24, 3), RED, s * 25, 19, 18)), part(box(13, 15, 1), LIT, -9, 17, 16.4), part(box(13, 15, 1), LIT, 9, 17, 16.4), ...roof(74, 54, 31, 19)]),
  lantern: () => merge([part(box(14, 4, 14), STONE, 0, 2, 0), part(cyl(2.6, 3.4, 17), STONE, 0, 12, 0), part(box(11, 3, 11), STONE, 0, 21, 0), part(box(7, 7, 7), LIT, 0, 26, 0), part(cyl(1.5, 11, 6, 4), '#6f7284', 0, 32.5, 0, { ry: Math.PI / 4 }), part(blob(2.4), STONE, 0, 37, 0)]),
  pine: () => merge([part(cyl(2, 4, 34), WOOD, 0, 17, 0, { rz: .08 }), ...[[-9, 30, 0, 13], [9, 37, 3, 14], [-4, 46, -3, 12], [3, 54, 2, 8]].map(([x, y, z, r], i) => part(blob(r), ['#2f6a55', '#3a7c5c', '#458a62', '#58a070'][i], x, y, z, { s: [1.25, .55, 1.1], ry: i }))]),
  cedar: () => merge([part(cyl(1.6, 3, 20), WOOD, 0, 10, 0), ...[0, 1, 2, 3].map(i => part(cyl(0, 17 - i * 3.6, 24, 7), ['#1f4f4a', '#28604f', '#317056', '#3f8360'][i], 0, 24 + i * 13, 0, { ry: i }))]),
  sakura: () => merge([part(cyl(2.4, 5, 28), '#5a3a42', 0, 14, 0, { rz: -.12 }), part(cyl(1.4, 2.4, 20), '#5a3a42', -8, 32, 0, { rz: .7 }), part(cyl(1.4, 2.4, 20), '#5a3a42', 9, 33, 2, { rz: -.7 }), ...[[-17, 41, 2, 12], [-4, 50, -3, 15], [13, 46, 4, 14], [22, 38, -2, 9], [2, 39, 8, 11], [-11, 33, 7, 8]].map(([x, y, z, r], i) => part(blob(r), ['#f59ab8', '#ffc2d4', '#f8a8c4', '#ffb4cc', '#ffd6e2', '#ee86aa'][i], x, y, z, { s: [1.15, .8, 1], ry: i * 1.3, rz: i }))]),
  bamboo: () => { const r = hash(9), l = []; for (let i = 0; i < 9; i++) { const x = (r() - .5) * 46, z = (r() - .5) * 20, h = 58 + r() * 36, t = (r() - .5) * .16; l.push(part(cyl(1.3, 1.6, h, 5), i % 2 ? '#7fae58' : '#5f9350', x, h / 2, z, { rz: t })); for (let k = 0; k < 4; k++) l.push(part(blob(6), i % 3 ? '#6ba554' : '#92c266', x - t * h * .5 + (r() - .5) * 13, h - k * 9, z, { s: [1.4, .35, .7], rz: r() - .5 })); } return merge(l); },
};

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
      top: std({ map: tex(48, 48, c => bricks(c, 48, 48, 24, 12, ['#b9b4b0', '#a8a4a8', '#c6bfb4', '#9d9aa2'], '#6d6876', 3)) }),
      wall: std({ map: tex(64, 64, c => { bricks(c, 64, 64, 16, 8, BRICK, '#3d3850', 5); const r = hash(4); for (let x = 0; x < 64; x++) { const h = 3 + r() * 6; c.fillStyle = '#4f8a52'; c.fillRect(x, 0, 1, h); c.fillStyle = '#8cc46a'; c.fillRect(x, 0, 1, 2); } }) }),
      wall2: std({ map: tex(64, 64, c => bricks(c, 64, 64, 16, 8, BRICK, '#3d3850', 5)) }),
      plank: std({ map: tex(32, 32, c => { const cs = ['#b07a48', '#9c6a3e', '#c08a54', '#a87244']; for (let i = 0; i < 4; i++) { c.fillStyle = cs[i]; c.fillRect(i * 8, 0, 8, 32); c.fillStyle = '#6a4228'; c.fillRect(i * 8, 0, 1, 32); c.fillStyle = 'rgba(60,30,20,.4)'; c.fillRect(i * 8 + 3, i * 7, 1, 9); } }) }),
      edge: std({ map: tex(16, 8, c => { c.fillStyle = '#7a4a2c'; c.fillRect(0, 0, 16, 8); c.fillStyle = '#e0a860'; c.fillRect(0, 0, 16, 2); c.fillStyle = '#4a2a1c'; c.fillRect(0, 7, 16, 1); c.fillRect(0, 2, 1, 6); }) }),
      beam: std({ map: tex(24, 12, c => { c.fillStyle = '#b8322f'; c.fillRect(0, 0, 24, 12); c.fillStyle = '#e0584a'; c.fillRect(0, 0, 24, 2); c.fillStyle = '#7a1c28'; c.fillRect(0, 10, 24, 2); c.fillStyle = '#e8c060'; c.fillRect(2, 4, 4, 4); }) }),
      tile: std({ map: tex(8, 16, c => { c.fillStyle = '#46546f'; c.fillRect(0, 0, 8, 16); c.fillStyle = '#7485a5'; c.fillRect(1, 0, 3, 16); c.fillStyle = '#28324a'; c.fillRect(7, 0, 1, 16); c.fillRect(0, 7, 8, 1); }) }),
      red: std({ color: '#c23a34', flatShading: true }), wood: std({ color: '#7a5034', flatShading: true }), steel: std({ color: '#dfe6f4', flatShading: true, emissive: '#38405a' }),
      glow: new THREE.MeshBasicMaterial({ color: '#ffd070' }), rope: std({ color: '#f0dca8', emissive: '#4a3c28' }),
    };
    this.g = Object.fromEntries(Object.entries(PROPS).map(([k, f]) => [k, f()]));
    this.g.spike = cyl(0, 3.4, 11, 4); this.g.lamp = new THREE.SphereGeometry(4, 7, 5);
    this.live = new Map(); this.cells = new Map();
    this.sky(); this.mist(); this.postfx();
  }
  async load() {
    const L = new GLTFLoader(), get = async n => { const s = (await L.loadAsync(`assets/${n}.glb`)).scene; let m; s.traverse(o => { if (o.isMesh) m = o; }); s.updateMatrixWorld(true); const g = m.geometry; g.applyMatrix4(m.matrixWorld); g.computeBoundingBox(); const b = g.boundingBox; g.translate(-(b.min.x + b.max.x) / 2, -b.max.y, -(b.min.z + b.max.z) / 2); g.scale(1 / (b.max.x - b.min.x), 1 / (b.max.y - b.min.y), 1 / (b.max.z - b.min.z)); const t = m.material.map; if (t) { t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true; } return { g, m: new THREE.MeshLambertMaterial({ map: t, color: '#e6dcf2', side: THREE.DoubleSide }) }; };
    [this.cliff, this.rock] = await Promise.all([get('mountainside'), get('boulder_01')]);
  }

  sky() {
    this.skyU = { top: { value: this.theme.top }, mid: { value: this.theme.mid }, hor: { value: this.theme.hor }, sun: { value: this.theme.sun }, res: { value: new THREE.Vector2() }, hy: { value: .5 }, stars: { value: 0 }, t: { value: 0 }, sc: { value: 0 } };
    const m = new THREE.ShaderMaterial({
      uniforms: this.skyU, depthWrite: false, depthTest: false, fog: false,
      vertexShader: 'void main(){gl_Position=vec4(position.xy,1.,1.);}',
      fragmentShader: `uniform vec3 top,mid,hor,sun;uniform vec2 res;uniform float hy,stars,t,sc;
      float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
      float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      void main(){vec2 p=gl_FragCoord.xy;float y=(p.y-hy)/(res.y-hy);
      vec3 c=mix(hor,mid,smoothstep(0.,.42,y));c=mix(c,top,smoothstep(.3,1.05,y));
      vec2 q=vec2(p.x+floor(sc*.03),p.y);float s=h(floor(q));c+=stars*step(.9965,s)*step(.12,y)*(.5+.5*sin(t*2.+s*900.));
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
    const f = dist / 300, i = Math.floor(f), t = Math.max(0, (f - i - .8) / .2), A = THEMES[i % 4], B = THEMES[(i + 1) % 4], T = this.theme, n = (k) => A[k] + (B[k] - A[k]) * t;
    for (const k of COLS) T[k].set(A[k]).lerp(C(B[k]), t);
    this.scene.fog.color.copy(T.fog); this.sun.color.copy(T.light); this.sun.intensity = n('li'); this.hemi.color.copy(T.sky); this.hemi.groundColor.copy(T.gnd); this.hemi.intensity = n('amb'); this.skyU.stars.value = n('stars');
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
      for (let x = 14 + r() * 40; x < w - 14; x += 60 + r() * 90) { if (r() < .55) G.add(this.mesh(this.g.lantern, this.vc, x, 0, -48, .85, true)); else G.add(this.mesh(this.rock.g, this.rock.m, x, 9 + r() * 6, -50, [24, 24, 20], true)); }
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
    const isle = (x, y, z, w, h, d) => { const m = this.mesh(this.cliff.g, this.cliff.m, x, y + 3, z, [w, h, d]); m.rotation.y = (r() - .5) * .5; G.add(m); G.add(this.mesh(this.rock.g, this.rock.m, x, y + 4, z - d * .1, [w * 1.05, 26, d * 1.3])); };
    const put = (n, x, y, z, s) => { const m = this.mesh(g[n], vc, x, y, z, s, false); m.rotation.y = (r() - .5) * .7; G.add(m); };
    const x = r() * size * .4;
    if (layer === 0) { const z = -95 - r() * 35, y = -16 - r() * 16; isle(x, y, z, 120, 130, 60); put(pick(['sakura', 'pine', 'bamboo', 'sakura', 'torii']), x - 18, y, z, 1 + r() * .3); if (r() < .75) put(pick(['lantern', 'pine', 'bamboo', 'cedar']), x + 34, y, z + 6, .9); }
    if (layer === 1) { const z = -230 - r() * 90, y = -20 + r() * 40; isle(x, y, z, 210, 240, 110); put(pick(['pagoda', 'shrine', 'torii', 'shrine']), x, y, z, 1.15 + r() * .3); for (let i = 0; i < 3; i++) put(pick(['cedar', 'sakura', 'pine']), x + (i < 2 ? -1 : 1) * (58 + i * 16), y - 3, z - 8 + r() * 24, 1.1 + r() * .5); }
    if (layer === 2) { const z = -520 - r() * 200, y = 10 + r() * 60; isle(x, y, z, 420, 460, 200); put(pick(['castle', 'pagoda', 'castle', 'shrine']), x, y, z, 1.5 + r() * .5); for (let i = 0; i < 5; i++) put(pick(['cedar', 'cedar', 'sakura']), x - 170 + i * 84, y - 4, z + 30, 1.6 + r() * .8); }
    if (layer === 3) for (let i = 0; i < 3; i++) { const h = 330 + r() * 330, X = x + i * 260, z = -1350 - r() * 250; const k = 1 + r() * .4; G.add(this.mesh(this.g.peak ||= merge([part(cyl(0, 1, 1, 7), '#5a5f8c', 0, .5, 0), part(cyl(0, .345, .34, 7), '#f4f0ff', 0, .835, 0)]), vc, X, -140, z, [h * k, h, h * .8])); }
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
