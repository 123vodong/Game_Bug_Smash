// server/tests/renderer_touch_smoke.mjs — automated smoke tests for Spec 4:
// RendererPref capability/fallback/crash-guard resolution, attackMove objectivePriority
// ('structure' / 'minion') parity on TeamRoom & OfflineSim, and client transport allowlist parity.
// Run: node server/tests/renderer_touch_smoke.mjs
// Author: Duke Nguyen (duc.nguyen@onethesis.com)
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { FOUNTAIN } from '../../shared/moba/map.js';
import {
  resolveRendererMode,
  getRendererPref,
  setRendererPref,
  markBootStart,
  markBootOk,
  consumeFallbackToastReason,
  buildRendererSwitchUrl,
} from '../../src/core/RendererPref.js';
import { TeamRoom } from '../rooms/TeamRoom.js';
import { OfflineSim } from '../../src/entities/moba/OfflineSim.js';
import { clampEmoteWheelPos, EMOTE_WHEEL_SIZE } from '../../src/three/hud/emotewheel.js';
import { clampPingWheelPos, PING_WHEEL_SIZE } from '../../src/three/hud/pingwheel.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

const REAL_DATE_NOW = Date.now;
let fakeNow = 1_760_400_000_000;
Date.now = () => fakeNow;
const advance = (ms) => { fakeNow += ms; return fakeNow; };

const origLog = console.log;
console.log = (...args) => {
  if (typeof args[0] === 'string' && args[0].startsWith('[TeamRoom]')) return;
  origLog(...args);
};

function makeMemStorage() {
  const m = new Map();
  return {
    getItem(k) { return m.has(k) ? m.get(k) : null; },
    setItem(k, v) { m.set(k, String(v)); },
    removeItem(k) { m.delete(k); },
    clear() { m.clear(); },
  };
}

function makeMockDocument({ webgl2 = true, maxTextureSize = 4096, renderer = 'ANGLE (NVIDIA GeForce RTX 3080 Direct3D11)', failMajorCaveat = false } = {}) {
  let lostCount = 0;
  const doc = {
    createElement(tag) {
      if (tag !== 'canvas') return {};
      return {
        width: 0,
        height: 0,
        getContext(kind, attrs) {
          if (kind !== 'webgl2' || !webgl2) return null;
          if (failMajorCaveat && attrs && attrs.failIfMajorPerformanceCaveat) return null;
          return {
            MAX_TEXTURE_SIZE: 0x0D33,
            getParameter(p) {
              if (p === 0x0D33) return maxTextureSize;
              if (p === 0x9246) return renderer;
              return null;
            },
            getExtension(name) {
              if (name === 'WEBGL_debug_renderer_info') return { UNMASKED_RENDERER_WEBGL: 0x9246 };
              if (name === 'WEBGL_lose_context') return { loseContext() { lostCount++; } };
              return null;
            },
          };
        },
      };
    },
    getLostCount: () => lostCount,
  };
  return doc;
}

function makeHeadlessRoom(options = {}) {
  const room = new TeamRoom();
  const handlers = {};
  room.roomId = `touch_${Math.floor(Math.random() * 1e6)}`;
  room.clients = [];
  room.broadcast = () => {};
  room.setSimulationInterval = () => {};
  room.lock = async () => {};
  room.unlock = async () => {};
  room.disconnect = async () => {};
  room.setMetadata = async () => {};
  room.onMessage = (type, cb) => { handlers[type] = cb; return () => {}; };
  room.allowReconnection = () => ({ then() { return this; }, catch() { return this; }, reject() {} });
  room.onCreate(options);

  function addClient(sessionId, joinOpts = {}) {
    const auth = room.onAuth(null, joinOpts);
    const client = { sessionId, auth, userData: {}, view: null, sent: [], send() {} };
    room.clients.push(client);
    room.onJoin(client, joinOpts);
    return client;
  }

  function startPlaying(now = fakeNow) {
    if (room.state.phase === 'room' || room.state.phase === 'lobby') room._startSelect(now);
    if (room.state.phase === 'select') room._startLoading(now);
    if (room.state.phase === 'loading') room._startPlaying();
    room.bots.paused = true;
  }

  return { room, handlers, addClient, startPlaying };
}

try {
  // =========================================================================
  // 1. RendererPref.js with mocked global location / storage / document
  // =========================================================================
  {
    const savedDesc = {
      location: Object.getOwnPropertyDescriptor(globalThis, 'location'),
      localStorage: Object.getOwnPropertyDescriptor(globalThis, 'localStorage'),
      sessionStorage: Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage'),
      document: Object.getOwnPropertyDescriptor(globalThis, 'document'),
    };
    const setGlobal = (name, value) => {
      Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
    };
    const restoreGlobals = () => {
      for (const [k, d] of Object.entries(savedDesc)) {
        if (d) Object.defineProperty(globalThis, k, d);
        else delete globalThis[k];
      }
    };

    try {
      const ls = makeMemStorage();
      const ss = makeMemStorage();
      const loc = { origin: 'https://game.example', pathname: '/', search: '', hash: '' };
      setGlobal('localStorage', ls);
      setGlobal('sessionStorage', ss);
      setGlobal('location', loc);

      // 1a. URL overrides take highest precedence
      setGlobal('document', makeMockDocument({ webgl2: true }));
      setRendererPref('3d');
      loc.search = '?renderer=2d&scene=team';
      assert.deepEqual(
        { mode: resolveRendererMode().mode, reason: resolveRendererMode().reason },
        { mode: '2d', reason: 'url' },
        '?renderer=2d overrides saved 3d'
      );

      setGlobal('document', makeMockDocument({ webgl2: false }));
      setRendererPref('2d');
      loc.search = '?renderer=3d';
      assert.deepEqual(
        { mode: resolveRendererMode().mode, reason: resolveRendererMode().reason },
        { mode: '3d', reason: 'url' },
        '?renderer=3d overrides saved 2d and missing webgl2'
      );

      // 1b. Default 'auto' with capable WebGL2 -> '3d' ('auto_webgl2') and context disposed
      ls.clear(); ss.clear(); loc.search = '';
      const goodDoc = makeMockDocument({ webgl2: true, maxTextureSize: 4096, renderer: 'ANGLE (NVIDIA RTX 4070)' });
      setGlobal('document', goodDoc);
      assert.equal(getRendererPref(), 'auto');
      const rGood = resolveRendererMode();
      assert.equal(rGood.mode, '3d');
      assert.equal(rGood.reason, 'auto_webgl2');
      assert.equal(goodDoc.getLostCount(), 1, 'WebGL2 probe immediately loses throwaway context');

      // 1c. Default 'auto' with no WebGL2 -> '2d' ('fallback_no_webgl2')
      ls.clear(); ss.clear(); loc.search = '';
      setGlobal('document', makeMockDocument({ webgl2: false }));
      const rNoGl = resolveRendererMode();
      assert.equal(rNoGl.mode, '2d');
      assert.equal(rNoGl.reason, 'fallback_no_webgl2');

      // 1d. Default 'auto' with SwiftShader / llvmpipe software renderers -> '2d' ('fallback_software')
      for (const sw of ['Google SwiftShader', 'llvmpipe (LLVM 15.0.7, 256 bits)']) {
        ls.clear(); ss.clear(); loc.search = '';
        setGlobal('document', makeMockDocument({ webgl2: true, renderer: sw }));
        const rSw = resolveRendererMode();
        assert.equal(rSw.mode, '2d', `${sw} falls back to 2d`);
        assert.equal(rSw.reason, 'fallback_software', `${sw} reports fallback_software`);
      }

      // 1e. Crash-guard: markBootStart without markBootOk trips 'fallback_crashed'
      ls.clear(); ss.clear(); loc.search = '';
      setGlobal('document', makeMockDocument({ webgl2: true }));
      markBootStart();
      const rCrash = resolveRendererMode();
      assert.equal(rCrash.mode, '2d');
      assert.equal(rCrash.reason, 'fallback_crashed');
      assert.equal(consumeFallbackToastReason(rCrash.reason), 'fallback_crashed', 'fallback toast triggers once');
      assert.equal(consumeFallbackToastReason(rCrash.reason), null, 'fallback toast suppressed on repeat');

      // Healthy boot clears crash-guard
      markBootStart();
      markBootOk();
      const rRecovered = resolveRendererMode();
      assert.equal(rRecovered.mode, '3d');
      assert.equal(rRecovered.reason, 'auto_webgl2');

      // 1f. Saved '2d' and '3d' respected when no URL override
      ss.clear(); loc.search = '';
      setGlobal('document', makeMockDocument({ webgl2: true }));
      setRendererPref('2d');
      const rSaved2d = resolveRendererMode();
      assert.equal(rSaved2d.mode, '2d');
      assert.equal(rSaved2d.reason, 'saved');

      setGlobal('document', makeMockDocument({ webgl2: false }));
      setRendererPref('3d');
      const rSaved3d = resolveRendererMode();
      assert.equal(rSaved3d.mode, '3d');
      assert.equal(rSaved3d.reason, 'saved');

      // Clean switch URL strips stale renderer param while keeping other query params
      const cleanUrl = buildRendererSwitchUrl('2d', 'https://game.example/play?renderer=3d&scene=team&touch=1');
      assert.equal(cleanUrl, 'https://game.example/play?scene=team&touch=1');
    } finally {
      restoreGlobals();
    }
  }

  // =========================================================================
  // 2. attackMove objectivePriority ('structure' / 'minion') — TeamRoom + OfflineSim
  // =========================================================================
  {
    // 2a. TeamRoom
    const h = makeHeadlessRoom({ custom: true, name: 'TouchDev', roomName: 'ObjPrioRoom' });
    const { room } = h;
    h.addClient('b1', { name: 'TouchDev', champ: 'pixel', autoLock: true });
    h.startPlaying();

    for (const c of room.champs.values()) { const f = FOUNTAIN[c.team]; c.x = f.x; c.y = f.y; }
    const me = room.champs.get('b1');
    const redChamp = [...room.champs.values()].find((c) => c.team === 'red');
    const redTw = room.structs.get('red_mid_1');
    assert.ok(redTw && redTw.alive && !redTw.invulnerable);

    // Place me in range of red_mid_1 (radius 70), redChamp (closest to cursor), and enemy minion
    me.range = 480;
    me.x = redTw.x - 360;
    me.y = redTw.y;
    redChamp.x = me.x + 120; redChamp.y = me.y;
    const minId = 'u_prio_min';
    room.units.set(minId, {
      id: minId, etype: 'unit', utype: 'minion', team: 'red', kind: 'melee',
      x: me.x + 200, y: me.y, radius: 22, hp: 400, maxHp: 400, alive: true, resetting: false,
      armor: 0, hitSeq: 0, bush: '', s: { x: me.x + 200, y: me.y, hp: 400, maxHp: 400, alive: true, hit_seq: 0 },
    });
    room._updateBushes();

    // objectivePriority: 'structure' picks tower over closer champion & minion
    advance(100);
    me.atkReadyAt = 0;
    assert.equal(room._doOrder(me.id, {
      type: 'attackMove', x: redChamp.x, y: redChamp.y, cursorTarget: true, objectivePriority: 'structure',
    }), true);
    room._champAct(me, 50, fakeNow);
    assert.equal(me.atkTarget, redTw.id, 'TeamRoom: objectivePriority=structure targets tower over closer champ/minion');

    // objectivePriority: 'minion' picks minion over closer champion & tower
    advance(100);
    me.atkReadyAt = 0;
    assert.equal(room._doOrder(me.id, {
      type: 'attackMove', x: redChamp.x, y: redChamp.y, cursorTarget: true, objectivePriority: 'minion',
    }), true);
    room._champAct(me, 50, fakeNow);
    assert.equal(me.atkTarget, minId, 'TeamRoom: objectivePriority=minion targets minion over closer champ/tower');

    // Default (no objectivePriority) picks redChamp closest to cursor
    advance(100);
    me.atkReadyAt = 0;
    assert.equal(room._doOrder(me.id, {
      type: 'attackMove', x: redChamp.x, y: redChamp.y, cursorTarget: true,
    }), true);
    room._champAct(me, 50, fakeNow);
    assert.equal(me.atkTarget, redChamp.id, 'TeamRoom: default attackMove picks champion nearest cursor');
    room.onDispose();

    // 2b. OfflineSim
    const sim = new OfflineSim({
      champ: 'pixel',
      name: 'LocalTouch',
      emit: () => {},
      lobbyMs: 0,
      sandbox: false,
    });
    sim.receive('startNow');
    for (const c of sim.state.champions.values()) { const f = FOUNTAIN[c.team]; c.x = f.x; c.y = f.y; }
    const oMe = sim.state.champions.get(sim.localId);
    const oRed = [...sim.state.champions.values()].find((c) => c.team === 'red');
    const oTw = sim.state.structures.get('red_mid_1');

    oMe.range = 480;
    oMe.x = oTw.x - 360;
    oMe.y = oTw.y;
    oRed.x = oMe.x + 120; oRed.y = oMe.y;
    const oMinId = sim._addUnit({ team: 'red', kind: 'melee', x: oMe.x + 200, y: oMe.y, hp: 400 });
    sim._updateBushes();

    sim.receive('order', { type: 'attackMove', x: oRed.x, y: oRed.y, cursorTarget: true, objectivePriority: 'structure' });
    assert.equal(sim._acquireAttackMove(oMe, oMe.attackMove).inRange?.id, oTw.id, 'OfflineSim: objectivePriority=structure picks tower');

    sim.receive('order', { type: 'attackMove', x: oRed.x, y: oRed.y, cursorTarget: true, objectivePriority: 'minion' });
    assert.equal(sim._acquireAttackMove(oMe, oMe.attackMove).inRange?.id, oMinId, 'OfflineSim: objectivePriority=minion picks minion');

    sim.receive('order', { type: 'attackMove', x: oRed.x, y: oRed.y, cursorTarget: true });
    assert.equal(sim._acquireAttackMove(oMe, oMe.attackMove).inRange?.id, oRed.id, 'OfflineSim: default attackMove picks champion');
  }

  // =========================================================================
  // 3. Transport Allowlist Parity (SimSource.js, room.js, TeamModeScene.js)
  // =========================================================================
  {
    const REQUIRED_TYPES = [
      'emote',
      'draftModeDeny',
      'banDeny',
      'pickDeny',
      'shopUndo',
      'ping',
      'deathRecap',
      'matchStats',
    ];
    const targets = [
      { rel: 'src/three/core/SimSource.js', re: /const\s+types\s*=\s*\[([^\]]+)\]/ },
      { rel: 'src/three/net/room.js', re: /const\s+TYPES\s*=\s*\[([^\]]+)\]/ },
      { rel: 'src/scenes/TeamModeScene.js', re: /const\s+MSG_TYPES\s*=\s*\[([^\]]+)\]/ },
    ];

    for (const { rel, re } of targets) {
      const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
      const m = src.match(re);
      assert.ok(m, `${rel}: could not locate transport allowlist array`);
      const items = [...m[1].matchAll(/['"]([^'"]+)['"]/g)].map((x) => x[1]);
      const set = new Set(items);
      const missing = REQUIRED_TYPES.filter((t) => !set.has(t));
      assert.deepEqual(missing, [], `${rel}: transport allowlist missing required message types: ${missing.join(', ')}`);
    }
  }

  // =========================================================================
  // 4. Mobile Portrait (390x844) & Landscape (844x390) Radial Clamping, Breakpoints & Zero-Emoji
  // =========================================================================
  {
    const viewports = [
      { label: 'desktop',   w: 1280, h: 720, expectCompact: false },
      { label: 'portrait',  w: 390,  h: 844, expectCompact: true },
      { label: 'landscape', w: 844,  h: 390, expectCompact: true },
    ];
    for (const vp of viewports) {
      const corners = [
        [-40, -40], [0, 0], [vp.w, 0], [0, vp.h], [vp.w, vp.h], [vp.w + 50, vp.h + 50], [vp.w * 0.5, vp.h * 0.5],
      ];
      for (const [cx, cy] of corners) {
        const ew = clampEmoteWheelPos(cx, cy, vp.w, vp.h);
        assert.equal(ew.scale < 1, vp.expectCompact, `EmoteWheel ${vp.label} compact scale=${ew.scale}`);
        assert.ok(ew.x - ew.radius >= 0 && ew.x + ew.radius <= vp.w, `EmoteWheel ${vp.label} X inside [0,${vp.w}] for (${cx},${cy}): x=${ew.x}, r=${ew.radius}`);
        assert.ok(ew.y - ew.radius >= 0 && ew.y + ew.radius <= vp.h, `EmoteWheel ${vp.label} Y inside [0,${vp.h}] for (${cx},${cy}): y=${ew.y}, r=${ew.radius}`);
        assert.equal(ew.radius, Math.ceil((EMOTE_WHEEL_SIZE * ew.scale) * 0.5));

        const pw = clampPingWheelPos(cx, cy, vp.w, vp.h);
        assert.equal(pw.scale < 1, vp.expectCompact, `PingWheel ${vp.label} compact scale=${pw.scale}`);
        assert.ok(pw.x - pw.radius >= 0 && pw.x + pw.radius <= vp.w, `PingWheel ${vp.label} X inside [0,${vp.w}] for (${cx},${cy}): x=${pw.x}, r=${pw.radius}`);
        assert.ok(pw.y - pw.radius >= 0 && pw.y + pw.radius <= vp.h, `PingWheel ${vp.label} Y inside [0,${vp.h}] for (${cx},${cy}): y=${pw.y}, r=${pw.radius}`);
        assert.equal(pw.radius, Math.ceil((PING_WHEEL_SIZE * pw.scale) * 0.5));
      }
    }
    // Ultra-tiny viewport fallback centers safely without NaN
    const tinyEw = clampEmoteWheelPos(0, 0, 140, 140);
    assert.deepEqual({ x: tinyEw.x, y: tinyEw.y }, { x: 70, y: 70 }, 'EmoteWheel centers cleanly on tiny viewport');
    const tinyPw = clampPingWheelPos(140, 140, 140, 140);
    assert.deepEqual({ x: tinyPw.x, y: tinyPw.y }, { x: 70, y: 70 }, 'PingWheel centers cleanly on tiny viewport');

    // Scoreboard & EndScreen portrait (<=520px) + landscape (<=460px) responsive rules & tap targets
    const sbSrc = fs.readFileSync(path.join(ROOT, 'src/three/hud/scoreboard.js'), 'utf8');
    const endSrc = fs.readFileSync(path.join(ROOT, 'src/three/hud/endscreen.js'), 'utf8');
    for (const [name, src] of [['scoreboard.js', sbSrc], ['endscreen.js', endSrc]]) {
      assert.ok(/max-width:\s*520px/.test(src), `${name} defines <=520px portrait responsive breakpoint`);
      assert.ok(/max-height:\s*460px/.test(src), `${name} defines <=460px landscape responsive breakpoint`);
      assert.ok(/max-height:\s*calc\(100vh\s*-/.test(src), `${name} enforces viewport vertical scroll containment`);
      assert.ok(/min-height:\s*4[0-9]px/.test(src), `${name} enforces >=40px tap-friendly action controls`);
    }

    // Zero raw Unicode emojis across all Round 13 mobile HUD/wheel files
    const emojiRe = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]|\p{Extended_Pictographic}/u;
    const mobileFiles = [
      'src/three/hud/scoreboard.js',
      'src/three/hud/endscreen.js',
      'src/three/hud/emotewheel.js',
      'src/three/hud/pingwheel.js',
      'server/tests/renderer_touch_smoke.mjs',
    ];
    for (const rel of mobileFiles) {
      const txt = fs.readFileSync(path.join(ROOT, rel), 'utf8');
      assert.equal(emojiRe.test(txt), false, `${rel} must contain zero raw Unicode emojis`);
    }
  }

  // =========================================================================
  // 5. Round 19: Full-Stack Zero-Emoji Hygiene Gate & 5/5 WebGLRenderer Context-Loss Guard
  // =========================================================================
  {
    const walkJs = (dirRel) => {
      const out = [];
      const walk = (absDir) => {
        for (const ent of fs.readdirSync(absDir, { withFileTypes: true })) {
          const full = path.join(absDir, ent.name);
          if (ent.isDirectory()) walk(full);
          else if (/\.(js|mjs)$/.test(ent.name)) out.push(path.relative(ROOT, full).replace(/\\/g, '/'));
        }
      };
      walk(path.join(ROOT, dirRel));
      return out.sort();
    };

    // 5a. Zero raw Unicode emojis across src/three/, src/story2/, src/ui/moba/, server/game/, server/rooms/
    const fullStackEmojiRe = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu;
    const scanRoots = ['src/three', 'src/story2', 'src/ui/moba', 'server/game', 'server/rooms'];
    const violations = [];
    for (const dirRel of scanRoots) {
      for (const rel of walkJs(dirRel)) {
        let txt = fs.readFileSync(path.join(ROOT, rel), 'utf8');
        // Wire-frozen schema.js cannot be edited; scan its non-comment code only
        if (rel === 'server/game/moba/schema.js') {
          txt = txt.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
        }
        const hits = txt.match(fullStackEmojiRe);
        if (hits && hits.length) violations.push(`${rel} (${hits.length}: ${[...new Set(hits)].slice(0, 4).join(' ')})`);
      }
    }
    assert.deepEqual(violations, [], `Full-stack zero-emoji gate failed: ${violations.join('; ')}`);

    // 5b. Every WebGLRenderer module in src/three/ (5/5) must handle webglcontextlost,
    // webglcontextrestored, forceContextLoss(), and dispose()
    const glFiles = walkJs('src/three').filter((rel) => {
      const txt = fs.readFileSync(path.join(ROOT, rel), 'utf8');
      return /new\s+THREE\.WebGLRenderer\b/.test(txt);
    });
    assert.ok(glFiles.length >= 5, `expected >= 5 WebGLRenderer modules in src/three/, found ${glFiles.length}`);
    for (const rel of glFiles) {
      const txt = fs.readFileSync(path.join(ROOT, rel), 'utf8');
      assert.ok(/webglcontextlost/.test(txt), `${rel} must listen for webglcontextlost`);
      assert.ok(/webglcontextrestored/.test(txt), `${rel} must listen for webglcontextrestored`);
      assert.ok(/forceContextLoss\s*\(/.test(txt), `${rel} must call forceContextLoss() on teardown`);
      assert.ok(/\.dispose\s*\(/.test(txt), `${rel} must dispose WebGLRenderer`);
    }

    // 5c. Round 22: Zero raw emojis in tips.js & Progress.js + live Lobby telemetry & Story copy gate
    for (const rel of ['src/data/tips.js', 'src/core/Progress.js']) {
      const txt = fs.readFileSync(path.join(ROOT, rel), 'utf8');
      assert.equal(fullStackEmojiRe.test(txt), false, `${rel} must contain zero raw Unicode emojis`);
      fullStackEmojiRe.lastIndex = 0;
    }
    const menuSrc = fs.readFileSync(path.join(ROOT, 'src/three/menu/menu.js'), 'utf8');
    assert.equal(/Floors\s*2/.test(menuSrc), false, 'src/three/menu/menu.js must not contain stale "Floors 2" copy');
    assert.ok(menuSrc.includes('getTrophies'), 'src/three/menu/menu.js must surface SaveManager.getTrophies()');
    assert.ok(menuSrc.includes('bsm-daily-done'), 'src/three/menu/menu.js must toggle bsm-daily-done on 3/3 daily completion');
  }
} finally {
  Date.now = REAL_DATE_NOW;
  console.log = origLog;
}

console.log('renderer_touch_smoke: all checks passed');
