// The shared high scores: one best score per player, kept in a small JSON file outside public/.
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

export const NAME_MAX = 10, TOP = 5;
export const cleanName = s => String(s ?? '').toUpperCase().replace(/[^A-Z0-9 !.-]/g, '').replace(/ +/g, ' ').trim().slice(0, NAME_MAX).trim();
const whole = (v, max) => Number.isInteger(v) && v >= 0 && v <= max;
// Rough limits on what a real run can reach. This stops silly numbers, not a determined cheat.
export const plausible = r => whole(r.score, 1e8) && whole(r.dist, 1e6) && whole(r.kills, 1e5) && whole(r.streak, r.kills) && Number.isFinite(r.secs) && r.secs >= 0
  && r.dist <= r.secs * 25 + 30 && r.kills <= r.secs * 3 + 5 && r.score <= 3000 + r.kills * 9000 + r.secs * 600;

export class Scores {
  constructor(file, now = Date.now) { this.file = file; this.now = now; this.hits = new Map(); try { this.players = JSON.parse(readFileSync(file, 'utf8')); } catch (e) { if (e.code !== 'ENOENT') throw e; this.players = {}; } }
  save() { mkdirSync(dirname(this.file), { recursive: true }); writeFileSync(this.file + '.tmp', JSON.stringify(this.players, null, 1)); renameSync(this.file + '.tmp', this.file); }
  ranked() { return Object.values(this.players).filter(p => p.score > 0).sort((a, b) => b.score - a.score || a.at - b.at); }
  top() { return this.ranked().slice(0, TOP).map(({ name, score, dist, streak }) => ({ name, score, dist, streak })); }
  // only a fingerprint of the player's secret id is stored
  player(id, name) {
    if (typeof id !== 'string' || !/^[\w-]{16,64}$/.test(id)) return null;
    const key = createHash('sha256').update(id).digest('hex').slice(0, 32), old = Object.hasOwn(this.players, key) ? this.players[key] : null, want = cleanName(name);
    if (!/[A-Z0-9]/.test(want) || (!old && Object.keys(this.players).length >= 5000)) return null;
    const p = old || (this.players[key] = { name: '', score: 0, dist: 0, streak: 0, at: 0 });
    if (p.want !== want) { // names are unique: a second ALI becomes ALI2
      const used = new Set(Object.values(this.players).filter(q => q !== p).map(q => q.name)); let n = want;
      for (let i = 2; used.has(n); i++) n = want.slice(0, NAME_MAX - String(i).length) + i;
      p.name = n; p.want = want;
    }
    return p;
  }
  reply(p) { const r = this.ranked(); return { name: p.name, best: p.score, rank: p.score > 0 ? r.indexOf(p) + 1 : 0, players: r.length, top: this.top() }; }
  setName(b) { const p = this.player(b.id, b.name); if (!p) return null; this.save(); return this.reply(p); }
  submit(b) {
    if (!plausible(b)) return null; const p = this.player(b.id, b.name); if (!p) return null;
    if (b.score > p.score) Object.assign(p, { score: b.score, dist: b.dist, streak: b.streak, at: this.now() });
    this.save(); return this.reply(p);
  }
  // at most 40 changes a minute from one address; addresses are never written down
  allow(ip) { const m = Math.floor(this.now() / 60000); if (this.minute !== m) { this.minute = m; this.hits.clear(); } const n = (this.hits.get(ip) || 0) + 1; this.hits.set(ip, n); return n <= 40; }
}

// Handles /api/... and returns true, or returns false for anything else.
const ORIGINS = ['https://zuhaib-saadat.github.io'];
export function api(scores) {
  return async (req, res) => {
    const path = req.url.split('?')[0]; if (!path.startsWith('/api/')) return false;
    const head = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', Vary: 'Origin' };
    if (ORIGINS.includes(req.headers.origin)) Object.assign(head, { 'Access-Control-Allow-Origin': req.headers.origin, 'Access-Control-Allow-Methods': 'GET, POST', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '86400', 'Access-Control-Allow-Private-Network': 'true' });
    const send = (code, body) => { res.writeHead(code, head).end(body && JSON.stringify(body)); return true; };
    if (req.method === 'OPTIONS') return send(204);
    if (path === '/api/scores' && req.method === 'GET') return send(200, { top: scores.top(), players: scores.ranked().length });
    const act = { '/api/name': 'setName', '/api/score': 'submit' }[path];
    if (!act) return send(404, { error: 'not found' }); if (req.method !== 'POST') return send(405, { error: 'POST only' });
    if (!scores.allow(String(req.headers['x-forwarded-for'] || req.socket.remoteAddress).split(',').pop().trim())) return send(429, { error: 'slow down' });
    let text = ''; for await (const part of req) { text += part; if (text.length > 1000) return send(413, { error: 'too long' }); }
    let body; try { body = JSON.parse(text); } catch { return send(400, { error: 'not JSON' }); }
    const r = body && typeof body === 'object' ? scores[act](body) : null; return r ? send(200, r) : send(400, { error: 'not accepted' });
  };
}
