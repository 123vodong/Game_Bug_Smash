// BUG SMASH multiplayer server — Colyseus + static client (single process).
//
// Local dev (current LAN flow stays unchanged):
//   - `npm start` from server/ → listens on :2567
//   - Python `http.server 8000` still serves the client from the project root
//     so you can keep using http://localhost:8000 / http://<lan-ip>:8000.
//
// Production (Render/Fly): same process serves both static files AND the
// Colyseus WebSocket on the single PORT assigned by the host. Client auto-
// detects `wss://<same-host>/` on production, `ws://localhost:2567` locally.
import { Server, matchMaker } from '@colyseus/core';
import { WebSocketTransport } from '@colyseus/ws-transport';
import { monitor } from '@colyseus/monitor';
import express from 'express';
import http from 'http';
import path from 'path';
import zlib from 'zlib';
import { fileURLToPath } from 'url';
import { ArenaRoom } from './rooms/ArenaRoom.js';
import { TeamRoom } from './rooms/TeamRoom.js';
import { publicIdOf } from './game/identity.js';
import { Presence } from './game/Presence.js';
import { Ranking } from './game/Ranking.js';
import { perfSnapshot } from './game/perf.js';
import { GAME_VERSION, GAME_VERSION_LABEL } from '../shared/version.js';
import { ROOM_MAX_SPECTATORS, DEFAULT_DRAFT_MODE } from '../shared/moba/rules.js';

const PORT = process.env.PORT || 2567;
const __dirname = path.dirname(fileURLToPath(import.meta.url));
// Project root is one level up from server/
const PROJECT_ROOT = path.resolve(__dirname, '..');

const app = express();
app.use(express.json());

// HTTP compression middleware (Node built-in zlib: brotli/gzip, zero extra dependencies).
// Compresses text/code/API assets >= 1024 bytes while preserving Vary, ETag, 304, and Range requests.
const MIN_COMPRESS_BYTES = 1024;
const COMPRESSIBLE_EXT = new Set(['.js', '.mjs', '.css', '.html', '.json', '.svg', '.map']);
const BINARY_EXT = new Set([
  '.png', '.jpg', '.jpeg', '.webp', '.avif', '.gif', '.ico',
  '.mp3', '.ogg', '.wav', '.mp4', '.webm', '.woff', '.woff2',
  '.wasm', '.zip', '.gz', '.br', '.glb', '.bin',
]);
const COMPRESSIBLE_CT = /^(?:text\/(?:html|css|javascript|plain|xml)|application\/(?:javascript|x-javascript|json|source-map)|image\/svg\+xml)(?:;|$)/i;

function pickEncoding(header) {
  if (!header || typeof header !== 'string') return '';
  let brQ = -1;
  let gzipQ = -1;
  let starQ = -1;
  const parts = header.split(',');
  for (let i = 0; i < parts.length; i++) {
    const seg = parts[i].trim();
    if (!seg) continue;
    const [rawName, ...params] = seg.split(';');
    const name = rawName.trim().toLowerCase();
    let q = 1;
    for (let j = 0; j < params.length; j++) {
      const kv = params[j].trim().toLowerCase();
      if (kv.startsWith('q=')) {
        const parsed = Number.parseFloat(kv.slice(2));
        if (Number.isFinite(parsed)) q = Math.max(0, Math.min(1, parsed));
      }
    }
    if (name === 'br') brQ = q;
    else if (name === 'gzip' || name === 'x-gzip') gzipQ = Math.max(gzipQ, q);
    else if (name === '*') starQ = q;
  }
  const effBr = brQ >= 0 ? brQ : (starQ > 0 ? starQ : 0);
  const effGzip = gzipQ >= 0 ? gzipQ : (starQ > 0 ? starQ : 0);
  if (effBr > 0 && effBr >= effGzip) return 'br';
  if (effGzip > 0) return 'gzip';
  return '';
}

function appendVary(res, token) {
  const prev = res.getHeader('Vary');
  if (!prev) { res.setHeader('Vary', token); return; }
  const existing = Array.isArray(prev) ? prev.join(', ') : String(prev);
  const lower = token.toLowerCase();
  if (existing.split(',').some((t) => t.trim().toLowerCase() === lower)) return;
  res.setHeader('Vary', `${existing}, ${token}`);
}

function isCompressibleResponse(reqPath, contentType) {
  const ext = path.extname(reqPath || '').toLowerCase();
  if (BINARY_EXT.has(ext)) return false;
  if (contentType) {
    const ct = String(contentType).trim();
    if (COMPRESSIBLE_CT.test(ct) || /\+(?:json|xml)(?:;|$)/i.test(ct)) return true;
    if (ext === '.map' || ext === '.mjs') return true;
    return false;
  }
  return COMPRESSIBLE_EXT.has(ext);
}

app.use((req, res, next) => {
  if (req.method === 'HEAD' || req.method === 'OPTIONS' || req.headers.range) {
    next();
    return;
  }
  const ext = path.extname(req.path || '').toLowerCase();
  if (BINARY_EXT.has(ext)) {
    next();
    return;
  }

  const encoding = pickEncoding(req.headers['accept-encoding']);
  const origWriteHead = res.writeHead;
  const origWrite = res.write;
  const origEnd = res.end;
  const origFlushHeaders = res.flushHeaders;

  let state = 'undecided'; // 'undecided' | 'pass' | 'compress'
  let zstream = null;
  let downstreamPaused = false;
  const pending = [];
  let pendingLen = 0;

  const flushPass = () => {
    state = 'pass';
    res.writeHead = origWriteHead;
    let ok = true;
    for (let i = 0; i < pending.length; i++) {
      ok = origWrite.call(res, pending[i]) && ok;
    }
    pending.length = 0;
    pendingLen = 0;
    return ok;
  };

  const beginCompress = () => {
    state = 'compress';
    res.writeHead = origWriteHead;
    res.removeHeader('Content-Length');
    res.setHeader('Content-Encoding', encoding);
    const etag = res.getHeader('ETag');
    if (typeof etag === 'string' && etag.startsWith('"')) {
      res.setHeader('ETag', `W/${etag}`);
    }
    zstream = encoding === 'br'
      ? zlib.createBrotliCompress({ params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 4 } })
      : zlib.createGzip({ level: 6 });
    zstream.on('data', (chunk) => {
      if (!origWrite.call(res, chunk)) {
        downstreamPaused = true;
        zstream.pause();
      }
    });
    zstream.on('drain', () => {
      if (!downstreamPaused) res.emit('drain');
    });
    res.on('drain', () => {
      if (downstreamPaused && zstream && !zstream.destroyed) {
        downstreamPaused = false;
        zstream.resume();
      }
    });
    zstream.on('end', () => {
      if (!res.writableEnded) origEnd.call(res);
    });
    zstream.on('error', () => {
      if (!res.writableEnded) origEnd.call(res);
    });
    res.on('close', () => {
      if (zstream && !zstream.destroyed) zstream.destroy();
    });
    let ok = true;
    for (let i = 0; i < pending.length; i++) {
      ok = zstream.write(pending[i]) && ok;
    }
    pending.length = 0;
    pendingLen = 0;
    return ok;
  };

  const decide = (isFinal) => {
    if (state !== 'undecided') return true;
    const sc = res.statusCode;
    if (sc < 200 || sc === 204 || sc === 206 || sc === 304) return flushPass();
    if (res.getHeader('Content-Encoding')) return flushPass();
    if (!isCompressibleResponse(req.path, res.getHeader('Content-Type'))) return flushPass();
    appendVary(res, 'Accept-Encoding');
    if (!encoding) return flushPass();

    const cl = res.getHeader('Content-Length');
    const knownLen = cl !== undefined && cl !== null ? Number(cl) : NaN;
    if (Number.isFinite(knownLen)) {
      return knownLen < MIN_COMPRESS_BYTES ? flushPass() : beginCompress();
    }
    if (pendingLen >= MIN_COMPRESS_BYTES) return beginCompress();
    if (isFinal) return flushPass();
    return true;
  };

  res.writeHead = function writeHeadWrapped(statusCode, reasonPhrase, headersObj) {
    if (state !== 'undecided') return origWriteHead.apply(this, arguments);
    res.statusCode = statusCode;
    let hdrs = headersObj;
    if (typeof reasonPhrase === 'string') {
      res.statusMessage = reasonPhrase;
    } else if (reasonPhrase && typeof reasonPhrase === 'object') {
      hdrs = reasonPhrase;
    }
    if (hdrs && typeof hdrs === 'object') {
      for (const [k, v] of Object.entries(hdrs)) {
        if (v !== undefined) res.setHeader(k, v);
      }
    }
    if (statusCode < 200 || statusCode === 204 || statusCode === 206 || statusCode === 304) {
      flushPass();
      return origWriteHead.call(this, statusCode);
    }
    return this;
  };

  res.flushHeaders = function flushHeadersWrapped() {
    if (state === 'undecided') decide(true);
    return origFlushHeaders.call(this);
  };

  res.write = function writeWrapped(chunk, enc, cb) {
    if (state === 'pass') return origWrite.call(this, chunk, enc, cb);
    if (state === 'compress') return zstream.write(chunk, enc, cb);
    let callback = cb;
    let encodingArg = enc;
    if (typeof encodingArg === 'function') { callback = encodingArg; encodingArg = undefined; }
    if (chunk !== undefined && chunk !== null) {
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk), encodingArg || 'utf8');
      pending.push(buf);
      pendingLen += buf.length;
    }
    const ok = decide(false);
    if (typeof callback === 'function') callback();
    return ok;
  };

  res.end = function endWrapped(chunk, enc, cb) {
    let callback = cb;
    let encodingArg = enc;
    let data = chunk;
    if (typeof data === 'function') { callback = data; data = undefined; encodingArg = undefined; }
    else if (typeof encodingArg === 'function') { callback = encodingArg; encodingArg = undefined; }

    if (state === 'pass') return origEnd.call(this, data, encodingArg, callback);
    if (state === 'compress') {
      if (typeof callback === 'function') zstream.once('end', callback);
      if (data !== undefined && data !== null) zstream.end(data, encodingArg);
      else zstream.end();
      return this;
    }
    if (data !== undefined && data !== null) {
      const buf = Buffer.isBuffer(data) ? data : Buffer.from(String(data), encodingArg || 'utf8');
      pending.push(buf);
      pendingLen += buf.length;
    }
    decide(true);
    if (state === 'compress') {
      if (typeof callback === 'function') zstream.once('end', callback);
      zstream.end();
      return this;
    }
    return origEnd.call(this, undefined, undefined, callback);
  };

  next();
});

// Static client (additive: doesn't affect the Python LAN server flow).
// Lets http://<host>:<PORT>/ load index.html on production hosts like Render.
app.use(express.static(PROJECT_ROOT, {
  setHeaders: (res, filePath) => {
    const norm = filePath.replace(/\\/g, '/');
    if (norm.includes('/src/three/vendor/')) {
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    } else if (norm.endsWith('.html') || norm.endsWith('.js') || norm.endsWith('.mjs')) {
      res.setHeader('Cache-Control', 'no-cache');
    }
  },
}));

// Live player count for the main menu ("● 3 devs online"). CORS-open because
// in local dev the client is served from :8000 and the API from :2567.
app.get('/api/stats', async (_req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cache-Control', 'no-cache');
  try {
    const rooms = await matchMaker.query({ name: 'arena' });
    const online = rooms.reduce((s, r) => s + (r.clients || 0), 0);
    const bots = rooms.reduce((s, r) => s + (r.metadata?.bots || 0), 0);
    // Team Mode (additive fields — `online` stays the arena count).
    // v4: custom rooms (team_custom) count as Team Mode too.
    const teamRooms = [...await matchMaker.query({ name: 'team' }), ...await matchMaker.query({ name: 'team_custom' })];
    const teamOnline = teamRooms.reduce((s, r) => s + (r.clients || 0), 0);
    res.json({ version: GAME_VERSION, online, bots, rooms: rooms.length, teamOnline, teamRooms: teamRooms.length });
  } catch (err) {
    res.json({ version: GAME_VERSION, online: 0, bots: 0, rooms: 0, teamOnline: 0, teamRooms: 0 });
  }
});

// Server load (readable with a plain browser, no dashboard needed): cpu = % of one core used by this
// process over the last ~3 s, tickAvg/tickMax = ms per game tick, el = event-loop delay p95 in ms.
// A throttled host shows up as cpu near its cap and a growing tickMax / el (= players see ping spikes).
app.get('/api/perf', (_req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cache-Control', 'no-cache');
  const m = process.memoryUsage();
  res.json({ version: GAME_VERSION, ...perfSnapshot(), uptimeS: Math.round(process.uptime()), rssMb: Math.round(m.rss / 1048576), heapMb: Math.round(m.heapUsed / 1048576) });
});

// Team Mode custom rooms: newest first, ≤ 50.
// [{ roomId, roomName, host, humans, blue, red, spectators, maxSpectators, phase, draftMode, locked }] — cheap (matchMaker.query), no auth.
app.get('/api/team/rooms', async (_req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cache-Control', 'no-cache');
  try {
    const rooms = await matchMaker.query({ name: 'team_custom' });
    const ts = (r) => { const t = new Date(r.createdAt || 0).getTime(); return Number.isFinite(t) ? t : 0; };
    const list = rooms
      .filter((r) => !r.private)
      .sort((a, b) => ts(b) - ts(a))
      .slice(0, 50)
      .map((r) => {
        const m = r.metadata || {};
        return {
          roomId: r.roomId,
          roomName: typeof m.roomName === 'string' ? m.roomName : '',
          host: typeof m.host === 'string' ? m.host : '',
          humans: Number(m.humans) || 0,
          blue: Number(m.blue) || 0,
          red: Number(m.red) || 0,
          spectators: Number(m.spectators) || 0,
          maxSpectators: Number(m.maxSpectators) || ROOM_MAX_SPECTATORS,
          phase: typeof m.phase === 'string' ? m.phase : '',
          draftMode: typeof m.draftMode === 'string' ? m.draftMode : DEFAULT_DRAFT_MODE,
          locked: !!r.locked,
        };
      });
    res.json(list);
  } catch (err) {
    res.json([]);
  }
});

// ── Player status, ranking, and one-tab takeover ──
// The secret `pid` only travels in POST bodies (never in a URL / log); responses carry the
// public id. CORS-open like /api/stats (the :8000 dev client calls :2567).
const cors = (res) => { res.setHeader('Access-Control-Allow-Origin', '*'); res.setHeader('Access-Control-Allow-Headers', 'Content-Type'); res.setHeader('Cache-Control', 'no-cache'); };
app.options(['/api/me', '/api/session/takeover'], (_req, res) => { cors(res); res.setHeader('Access-Control-Allow-Methods', 'POST'); res.sendStatus(204); });

// POST /api/me {pid} → { id, rank (profile + place), match: { roomId, phase, connected } | null }
app.post('/api/me', (req, res) => {
  cors(res);
  const pub = publicIdOf(req.body?.pid);
  if (!pub) { res.status(400).json({ error: 'bad pid' }); return; }
  const rank = Ranking.profile(pub);
  res.json({ id: pub, rank: { ...rank, place: Ranking.place(pub) }, match: Presence.teamSeat(pub) });
});

// POST /api/session/takeover {pid} → closes this player's other live tab(s) (close 4010).
app.post('/api/session/takeover', (req, res) => {
  cors(res);
  const pub = publicIdOf(req.body?.pid);
  if (!pub) { res.status(400).json({ error: 'bad pid' }); return; }
  res.json({ closed: Presence.takeover(pub) });
});

// GET /api/rank/top → leaderboard (placed players, ≤ 50).
app.get('/api/rank/top', (_req, res) => {
  cors(res);
  try { res.json(Ranking.top(50)); } catch (_) { res.json([]); }
});

// Dev-only Colyseus monitor (lists active rooms + clients and can DISPOSE them),
// so it is OPT-IN: BUG_SMASH_MONITOR=1. Without it /colyseus is a plain 404.
const MONITOR = process.env.BUG_SMASH_MONITOR === '1';
if (MONITOR) app.use('/colyseus', monitor());

const httpServer = http.createServer(app);

const gameServer = new Server({
  transport: new WebSocketTransport({ server: httpServer }),
});

// Personal Mode = singleton: ONE shared arena room everyone joins, until full.
// `.filterBy([])` makes matchmaking ignore client-passed options when picking
// an existing room, so all players land in the same instance regardless of
// what name/options they sent. Falls through to a 2nd room only when the first
// hits maxClients (32, set inside ArenaRoom.onCreate).
gameServer.define('arena', ArenaRoom).filterBy([]);

// Team Mode ("Office Siege", 5v5 MOBA): rooms fill up to 10 humans during the
// 30–45 s lobby (or everyone READY), then lock; bots take every empty slot. joinOrCreate options:
// { champ, name, hat, pid } (Pass 2: pid = the browser player id → one tab per player + ranking).
// The define options win over client options, so a quick-play client can't turn itself custom.
gameServer.define('team', TeamRoom, { custom: false });

// v4 custom rooms ("Room mode"): client.create('team_custom', { name, roomName }) /
// client.joinById(roomId, { name }). Phase 'room' (pick a side, host starts) → select → …
gameServer.define('team_custom', TeamRoom, { custom: true });

gameServer.listen(PORT).then(() => {
  console.log(`[bug-smash-server] ${GAME_VERSION_LABEL} listening on ws://localhost:${PORT}`);
  if (MONITOR) console.log(`[bug-smash-server] monitor at http://localhost:${PORT}/colyseus`);
});
