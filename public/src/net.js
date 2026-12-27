// Shared high scores. GitHub Pages can only host files, so scores live on the game's own server.
const HOME = 'https://zohaib-tailscale-server1.tailc58b8f.ts.net:8443/api/';
const API = location.hostname.endsWith('github.io') ? HOME : new URL('api/', location.href).href;
const get = (k, d) => { try { return JSON.parse(localStorage.getItem('jumpslash.' + k)) ?? d; } catch { return d; } };
const put = (k, v) => { try { localStorage.setItem('jumpslash.' + k, JSON.stringify(v)); } catch {} };
export const NAME_MAX = 10;
export const cleanName = s => String(s ?? '').toUpperCase().replace(/[^A-Z0-9 !.-]/g, '').replace(/ +/g, ' ').slice(0, NAME_MAX);

// a random secret made on this device says who is who; no account, and no IP address is kept
let id = get('player', '');
if (!/^[\w-]{16,64}$/.test(id)) { id = [...crypto.getRandomValues(new Uint8Array(18))].map(b => b.toString(16).padStart(2, '0')).join(''); put('player', id); }

async function call(path, body, wait = 8000) {
  const r = await fetch(API + path, { signal: AbortSignal.timeout(wait), ...(body && { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, name: net.name, ...body }) }) });
  if (!r.ok) throw Object.assign(new Error('scores ' + r.status), { status: r.status }); return r.json();
}
export const net = {
  name: cleanName(get('name', '')).trim(), rank: 0, best: 0, state: '', // state: '' | 'sending' | 'sent' | 'waiting'
  took(r) { if (r.name && r.name !== net.name) { net.name = r.name; put('name', r.name); } net.rank = r.rank; net.best = r.best; },
  async setName(n) { // works offline too: the server hears the name with the next score
    net.name = cleanName(n).trim(); put('name', net.name);
    try { net.took(await call('name', {}, 5000)); return true; } catch { return false; }
  },
  // keeps the best unsent run until the server has it
  async submit(run) { const old = get('unsent', null); if (!old || run.score > old.score) put('unsent', run); return net.flush(); },
  async flush() {
    const run = get('unsent', null); if (!run || !net.name || net.state === 'sending') return; net.state = 'sending';
    try { net.took(await call('score', run)); net.state = 'sent'; if (get('unsent', null)?.score === run.score) put('unsent', null); }
    catch (e) { net.state = 'waiting'; if (e.status === 400) put('unsent', null); }
  },
  async top() { await net.flush(); return call('scores'); },
};
