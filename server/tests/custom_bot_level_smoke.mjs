// server/tests/custom_bot_level_smoke.mjs — regression test for custom room 5-tier bot difficulty.
// Verifies custom room creation, host authority, non-host rejection, all 5 tiers, legacy aliases,
// Colyseus Schema/StateView wire patches across blue/red views, host handoff, and _botSkillLevel().
// Run: node server/tests/custom_bot_level_smoke.mjs
// Author: Duke Nguyen (duc.nguyen@onethesis.com)
import assert from 'node:assert/strict';
import http from 'node:http';
import { createRequire } from 'node:module';
import {
  BOT_LEVEL_ORDER, BOT_LEVEL_META, DEFAULT_BOT_LEVEL, nextBotLevel,
} from '../../shared/moba/botLevels.js';
import { TeamRoom } from '../rooms/TeamRoom.js';

const req = createRequire(new URL('../package.json', import.meta.url));
const { Server, Protocol, getMessageBytes } = req('@colyseus/core');
const { WebSocketTransport } = req('@colyseus/ws-transport');
const { Reflection, decode } = req('@colyseus/schema');
const { unpack } = req('@colyseus/msgpackr');

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitFor(pred, timeoutMs = 2000, label = 'condition') {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (pred()) return;
    await wait(15);
  }
  throw new Error(`Timed out waiting for ${label}`);
}

let activeRoom = null;
class TestTeamRoom extends TeamRoom {
  onCreate(options) {
    activeRoom = this;
    return super.onCreate(options);
  }
}

const httpServer = http.createServer();
const gameServer = new Server({
  transport: new WebSocketTransport({ server: httpServer }),
});
gameServer.define('team_custom', TestTeamRoom, { custom: true });

await new Promise((resolve) => httpServer.listen(0, '127.0.0.1', resolve));
const port = httpServer.address().port;

async function connectClient(endpoint, body) {
  const res = await fetch(`http://127.0.0.1:${port}${endpoint}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  assert.equal(res.status, 200, `matchmake ${endpoint} status`);
  const seat = await res.json();
  const wsUrl = `ws://127.0.0.1:${port}/${seat.room.processId}/${seat.room.roomId}?sessionId=${seat.sessionId}`;
  const ws = new WebSocket(wsUrl);
  ws.binaryType = 'arraybuffer';

  const cli = {
    seat,
    sessionId: seat.sessionId,
    roomId: seat.room.roomId,
    ws,
    dec: null,
    ready: false,
    patchCount: 0,
    messages: [],
    send(type, payload) {
      ws.send(getMessageBytes.raw(Protocol.ROOM_DATA, type, payload));
    },
    close() {
      try { ws.close(Protocol.WS_CLOSE_CONSENTED); } catch (_) { /* ignore */ }
    },
  };

  ws.addEventListener('message', (ev) => {
    const buf = new Uint8Array(ev.data);
    const code = buf[0];
    if (code === Protocol.JOIN_ROOM) {
      let off = 1;
      const tokLen = buf[off++]; off += tokLen;
      const serLen = buf[off++]; off += serLen;
      cli.dec = Reflection.decode(buf.subarray(off));
      ws.send(new Uint8Array([Protocol.JOIN_ROOM]));
    } else if (code === Protocol.ROOM_STATE) {
      cli.dec.decode(buf.subarray(1));
      cli.ready = true;
    } else if (code === Protocol.ROOM_STATE_PATCH) {
      cli.patchCount++;
      cli.dec.decode(buf.subarray(1));
    } else if (code === Protocol.ROOM_DATA) {
      const it = { offset: 1 };
      const type = decode.stringCheck(buf, it) ? decode.string(buf, it) : decode.number(buf, it);
      const payload = buf.byteLength > it.offset ? unpack(buf.subarray(it.offset)) : undefined;
      cli.messages.push({ type, payload });
    }
  });

  await waitFor(() => cli.ready, 2000, `client join ${endpoint}`);
  return cli;
}

const clients = [];
let failed = false;
try {
  // 1. Custom room creation & host join
  const host = await connectClient('/matchmake/create/team_custom', {
    name: 'HostDev',
    roomName: 'BotLevelTest',
    champ: 'oncall',
  });
  clients.push(host);

  assert.equal(host.dec.state.custom, true, 'custom flag must be true');
  assert.equal(host.dec.state.phase, 'room', 'initial custom phase must be room');
  assert.equal(host.dec.state.hostId, host.sessionId, 'creator must become host');
  assert.equal(host.dec.state.botLevel, DEFAULT_BOT_LEVEL, 'default custom botLevel must be beginner');

  // 2. Guest joins and moves to red team so host (blue view) and guest (red view) use separate StateViews
  const guest = await connectClient(`/matchmake/joinById/${host.roomId}`, {
    name: 'GuestDev',
    champ: 'pixel',
  });
  clients.push(guest);
  assert.equal(guest.dec.state.hostId, host.sessionId, 'guest must not steal host');

  guest.send('side', { team: 'red' });
  await waitFor(() => guest.dec.state.champions.get(guest.sessionId)?.team === 'red', 1500, 'guest side switch');

  // 3. Non-host rejection
  guest.messages.length = 0;
  guest.send('botLevel', { level: 'expert' });
  await waitFor(() => guest.messages.some((m) => m.type === 'botLevelDeny'), 1500, 'non-host botLevelDeny');
  const deny = guest.messages.find((m) => m.type === 'botLevelDeny');
  assert.equal(deny.payload?.reason, 'not_host', 'non-host denial reason');
  assert.equal(activeRoom.state.botLevel, 'beginner', 'non-host must not mutate botLevel');

  // 4. Host cycles through all 5 tiers via nextBotLevel + wire patch sync across both StateViews
  let cur = host.dec.state.botLevel;
  const seen = [cur];
  for (let i = 0; i < BOT_LEVEL_ORDER.length; i++) {
    const next = nextBotLevel(cur);
    const prevHostPatches = host.patchCount;
    const prevGuestPatches = guest.patchCount;
    host.send('botLevel', { level: next });
    await waitFor(
      () => host.dec.state.botLevel === next && guest.dec.state.botLevel === next,
      1500,
      `wire sync botLevel=${next}`
    );
    assert.ok(host.patchCount > prevHostPatches, `host received patch for ${next}`);
    assert.ok(guest.patchCount > prevGuestPatches, `guest received patch for ${next}`);
    cur = next;
    if (i < BOT_LEVEL_ORDER.length - 1) seen.push(cur);
  }
  assert.deepEqual(seen, BOT_LEVEL_ORDER, 'cycle must cover all 5 tiers in canonical order');
  assert.equal(cur, DEFAULT_BOT_LEVEL, 'cycle wraps back to beginner');

  // 5. Legacy aliases & invalid value rejection
  const aliases = [
    ['easy', 'standard'],
    ['normal', 'advanced'],
    ['hard', 'expert'],
  ];
  for (const [alias, expected] of aliases) {
    host.send('botLevel', { level: alias });
    await waitFor(
      () => host.dec.state.botLevel === expected && guest.dec.state.botLevel === expected,
      1500,
      `legacy alias ${alias} -> ${expected}`
    );
  }
  // Bare string payload also accepted
  host.send('botLevel', 'basic');
  await waitFor(() => host.dec.state.botLevel === 'basic' && guest.dec.state.botLevel === 'basic', 1500, 'string payload basic');

  host.messages.length = 0;
  host.send('botLevel', { level: 'nightmare_invalid' });
  await waitFor(() => host.messages.some((m) => m.type === 'botLevelDeny'), 1500, 'invalid level deny');
  assert.equal(host.messages.find((m) => m.type === 'botLevelDeny').payload?.reason, 'invalid');
  assert.equal(activeRoom.state.botLevel, 'basic', 'invalid level must not alter botLevel');

  // 6. Host handoff -> guest becomes host and sets 'expert'
  host.close();
  await waitFor(() => guest.dec.state.hostId === guest.sessionId, 1500, 'host handoff to guest');
  guest.send('botLevel', { level: 'expert' });
  await waitFor(() => guest.dec.state.botLevel === 'expert', 1500, 'new host sets expert');

  // 7. Match start -> _botSkillLevel() and MobaBots skill apply selected tier; post-room changes denied
  guest.send('startNow');
  await waitFor(() => activeRoom.state.phase === 'select', 1500, 'select phase');
  assert.equal(activeRoom._botSkillLevel(), 'expert', '_botSkillLevel in select');

  guest.messages.length = 0;
  guest.send('botLevel', { level: 'beginner' });
  await waitFor(() => guest.messages.some((m) => m.type === 'botLevelDeny'), 1500, 'phase deny');
  assert.equal(guest.messages.find((m) => m.type === 'botLevelDeny').payload?.reason, 'phase');

  activeRoom._startLoading();
  assert.equal(activeRoom.state.phase, 'loading');
  activeRoom._startPlaying();
  assert.equal(activeRoom.state.phase, 'playing');
  assert.equal(activeRoom.bots.skillLevel, 'expert', 'MobaBots skillLevel must match custom botLevel');
  assert.equal(activeRoom.bots.k.botDmgMul, BOT_LEVEL_META.expert.botDmgMul, 'botDmgMul matches tier');

  // Verify beginner tier botDmgMul (< 1) also applies when selected
  activeRoom.state.botLevel = 'beginner';
  assert.equal(activeRoom._botSkillLevel(), 'beginner');
  activeRoom.bots.setSkill(activeRoom._botSkillLevel());
  assert.equal(activeRoom.bots.k.botDmgMul, BOT_LEVEL_META.beginner.botDmgMul);

  console.log('custom_bot_level_smoke: PASS (all 5 tiers, aliases, StateView patches, handoff, match skill)');
} catch (err) {
  failed = true;
  console.error('custom_bot_level_smoke: FAIL', err);
} finally {
  for (const c of clients) c.close();
  if (activeRoom) {
    try { await activeRoom.disconnect(); } catch (_) { /* ignore */ }
  }
  await new Promise((resolve) => httpServer.close(() => resolve()));
  process.exit(failed ? 1 : 0);
}
