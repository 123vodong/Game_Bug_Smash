# Technical Specification: Draft Ban/Pick Mode, Persistent Match History, Champion Mastery & In-Match Emotes

**Author:** Duke Nguyen (`duc.nguyen@onethesis.com`)  
**Date:** 2026-12-08  
**Status:** Approved for Implementation  
**Scope:** Team Mode (5v5 Office Siege) -- Colyseus Server, Shared MOBA Rules/Progression, Offline Simulation, 3D Renderer/HUD/Menu, and 2D Classic Client  

---

## 1. Executive Summary & Goals

This specification defines three cohesive competitive and progression pillars for Bug Smash Team Mode while maintaining strict static-hosting compatibility (plain ES modules, zero build step), full server/offline/3D/2D parity, zero Colyseus wire breakage, and the core programmer-office theme:

1. **Pillar 1 -- Draft / Ban-Pick Mode, Role Preference Tags & 1-Click Invite Quick-Join (`?join=<CODE>`):**
   - Host-configurable Custom Room toggle (`blind` vs `draft`) with a 20-second simultaneous Ban Phase (`phase === 'ban'`) preceding Champion Select (`phase === 'select'`), up to 3 bans per team (6 unique banned IDs max), cross-team duplicate ban tolerance, server-enforced ban rejection, and global no-mirror pick uniqueness in Draft mode.
   - Selectable role preference tags (`TOP`, `JG`, `MID`, `BOT`, `SUP`) in Custom Room and Champion Select, synced to teams and loading screens, rendered as crisp Cyber-IDE SVG emblems, and respected by `MobaBots` when filling remaining lanes.
   - Standardized 1-click `?join=<CODE>` invite links (backward-compatible with legacy `?room=<CODE>`) that auto-populate and auto-join in both 3D and 2D clients.
2. **Pillar 2 -- Persistent Match History (Last 20 Matches), Performance Grading (`D` -> `S+`) & Champion Mastery (`Lv 1..7`):**
   - Zero-dependency shared module `shared/moba/progression.js` running identically in browser and Node tests, scoring each match (`0..100` -> `D..S+`) with role-weighted formulas, awarding Champion Mastery XP across 7 programmer-office career ranks (`Intern` through `Distinguished Architect`), and deduplicating recorded matches by deterministic `matchId`.
   - Automatic match-end recording in both 3D (`endscreen.js`) and 2D (`TeamModeScene.js`), plus an upgraded tabbed Career/Profile modal (`OVERVIEW`, `MATCH HISTORY`, `MASTERY`, retaining `HATS` and `TODAY`).
3. **Pillar 3 -- In-Match Mastery Flash Emote (`Ctrl+6` & HUD Trigger):**
   - Rate-limited (`1 / 4000 ms`) server-validated and fog-of-war-filtered `emote` broadcast (`kind: 'mastery'`) mirrored in `OfflineSim`.
   - Procedural inline SVG crest generator `masteryCrestSvg(level, size)` (zero raw Unicode emojis), pooled 3D holographic head-socket billboard + tier-scaled particle burst (`router.js`), 2D rising crest tween (`MobaFx.js`), and synthesized WebAudio celebratory fanfare (`AudioManager.js`).

---

## 2. Programmer-Office Theme Preservation Checklist

All new features strictly preserve the Bug Smash office-engineering identity:

- **Mastery Ladder Titles (Lv 1..7):** `Intern` -> `Junior Dev` -> `Mid-Level` -> `Senior Dev` -> `Staff Eng` -> `Principal` -> `Distinguished Architect`.
- **Copy & Telemetry Labels:** Startup vs MegaCorp/Enterprise teams, Production Server, CCTV Wards, Office Supply Store, Sprint Telemetry, Code-Bracket Crest emblems, and Incident/Commit flavor in End Screen grade badges.
- **3D UI Vector Rule:** Zero raw Unicode emoji characters in any 3D DOM/SVG/Canvas markup, CSS, or code snippets. All icons use inline SVG helpers in `select-icons.js` and `shop.js`, or pure Canvas 2D vector primitives in `router.js`.
- **Unchanged Core Visuals:** Camera perspective, 3D turntable stage, 36 sculpted champion models, bestiary bugs, and dev props remain untouched.

---

## 3. Pillar 1 -- Draft / Ban-Pick Mode, Role Tags & Invite Quick-Join

### 3.1 Constants & Shared Normalization (`shared/moba/rules.js`)

Append the following pure constants and helpers to `shared/moba/rules.js` (zero external imports):

```js
// -- Draft / Ban-Pick & Role Preferences --
export const DRAFT_MODES = ['blind', 'draft'];
export const DEFAULT_DRAFT_MODE = 'blind';
export const BAN_MS = 20000;                  // 20 s simultaneous ban phase
export const BAN_SLOTS_PER_TEAM = 3;          // up to 3 bans per team (max 6 unique)
export const BAN_BOT_ACT_MS = [1200, 3800];   // bot ban lock stagger window
export const BAN_ALL_LOCKED_MS = 1500;        // fast advance once all ban slots lock
export const ROLE_TAGS = ['top', 'jg', 'mid', 'bot', 'sup'];

// High-threat popular champion pool used by bots during Ban Phase (all verified in shared/moba/champions.js).
export const DRAFT_HIGH_THREAT_BANS = [
  'zero', 'pixel', 'oncall', 'tester', 'dev', 'ops',
  'sprint', 'cache', 'lex', 'closer', 'router', 'viral',
];

// Mastery emote rate limit (shared by TeamRoom, OfflineSim, and clients).
export const EMOTE_COOLDOWN_MS = 4000;

export function isDraftMode(m) { return m === 'blind' || m === 'draft'; }
export function normalizeDraftMode(m) { return m === 'draft' ? 'draft' : DEFAULT_DRAFT_MODE; }

/** Normalize short or long lane/role inputs into canonical wire tag: 'top'|'jg'|'mid'|'bot'|'sup'|''. */
export function normalizeRoleTag(raw) {
  const s = String(raw || '').trim().toLowerCase();
  if (s === 'top') return 'top';
  if (s === 'jg' || s === 'jgl' || s === 'jungle') return 'jg';
  if (s === 'mid' || s === 'middle') return 'mid';
  if (s === 'bot' || s === 'adc' || s === 'bottom') return 'bot';
  if (s === 'sup' || s === 'supp' || s === 'support') return 'sup';
  return '';
}

/** Map wire tag -> champions.js / MobaBots lane key ('top'|'jungle'|'mid'|'bot'|'support'|''). */
export function roleTagToLane(tag) {
  const n = normalizeRoleTag(tag);
  if (n === 'jg') return 'jungle';
  if (n === 'sup') return 'support';
  return n;
}

/** Map champions.js / MobaBots lane key -> wire tag ('top'|'jg'|'mid'|'bot'|'sup'|''). */
export function laneToRoleTag(lane) {
  return normalizeRoleTag(lane);
}
```

### 3.2 Zero-Breakage Schema Encoding (`server/game/moba/schema.js`)

Colyseus `@colyseus/schema` assigns wire indices strictly by field declaration order, and `TeamState.champions` / `TeamState.units` carry `view()` filters (where `ArraySchema` mutations inside filtered maps trigger a known `@colyseus/schema` 3.0.76 `refId` bug).

**Cleanest Zero-Breakage Encoding:**
Append **two low-frequency primitive `string` fields** strictly at the **END** of `TeamState` (immediately after `spectatorsJson`, lines 270 and 297). Do **not** modify `TeamChamp`, `TeamUnit`, `TeamStructure`, or `TeamScore` field order:

```js
// Inside TeamState constructor (after this.spectatorsJson = '[]';):
this.draftMode = 'blind';   // 'blind' | 'draft' (custom room toggle; quick play always 'blind')
this.draftJson = '';        // low-freq JSON snapshot: { banEndsAt, banSeats, banned, roles }

// Schema type decorators (appended after spectatorsJson):
type('string')(TeamState.prototype, 'draftMode');
type('string')(TeamState.prototype, 'draftJson');
```

**`draftJson` Wire Shape (written only on discrete draft/role events, never per 20 Hz tick):**

```json
{
  "banEndsAt": 1733664020000,
  "banSeats": {
    "blue": [
      { "sid": "s1", "name": "Alice", "isBot": false, "champ": "zero", "locked": true },
      { "sid": "bot_1", "name": "Intern Ivy", "isBot": true, "champ": "pixel", "locked": true },
      { "sid": "bot_2", "name": "QA Quinn", "isBot": true, "champ": "oncall", "locked": true }
    ],
    "red": [
      { "sid": "s2", "name": "Bob", "isBot": false, "champ": "zero", "locked": true },
      { "sid": "bot_3", "name": "Sr. Sam", "isBot": true, "champ": "tester", "locked": true },
      { "sid": "bot_4", "name": "PM Pat", "isBot": true, "champ": "dev", "locked": true }
    ]
  },
  "banned": ["zero", "pixel", "oncall", "tester", "dev"],
  "roles": {
    "s1": "mid",
    "s2": "jg",
    "bot_1": "top"
  }
}
```

**Backward-Compatibility Guarantees:**
- Clients connect via Colyseus Reflection and automatically decode appended `TeamState` fields.
- Clients connecting to an older server lacking `draftMode`/`draftJson` fall back cleanly via `normalizeDraftMode(st.draftMode)` (`'blind'`) and `parseDraftJson(st.draftJson)` (`{ banEndsAt: 0, banSeats: { blue: [], red: [] }, banned: [], roles: {} }`).
- Because `draftJson` lives on `TeamState` (not view-filtered), it never interacts with `StateView`, incurs zero per-tick bandwidth during `playing`, and survives reconnects losslessly.
- **Anti-Sniping Masking during `phase === 'ban'`:** The UI renders opponent `banSeats` entries as hidden `"Banning..."` mystery slots while `entry.locked === false`, revealing the banned champion crest immediately once `entry.locked === true` or upon transition to `select`. Teammate ban hovers remain visible to the same team to prevent accidental duplicate bans.

### 3.3 Server Lifecycle & Draft Logic (`server/rooms/TeamRoom.js`)

#### A. State & Message Registration (`onCreate`)
1. Initialize on `TeamState`:
   - `st0.draftMode = custom ? normalizeDraftMode(options?.draftMode) : DEFAULT_DRAFT_MODE;`
   - `st0.draftJson = '';`
2. Initialize room fields:
   - `this._banEndsAt = 0;`
   - `this._banSeats = { blue: [], red: [] };`
   - `this._banned = [];`
   - `this._bannedSet = new Set();`
   - `this._allBansLocked = false;`
   - `this._lastEmoteAt = new Map();`
3. Register new message handlers alongside existing handlers (lines 377-393):
   - `this.onMessage('draftMode', (client, msg) => this._doDraftMode(client.sessionId, msg));`
   - `this.onMessage('ban', (client, msg) => this._doBan(client.sessionId, msg));`
   - `this.onMessage('lockBan', (client) => this._doLockBan(client.sessionId));`
   - `this.onMessage('role', (client, msg) => this._doRole(client.sessionId, msg));`
   - `this.onMessage('emote', (client, msg) => this._doEmote(client.sessionId, msg));`
4. Clear `this._lastEmoteAt.delete(sid)` in `onLeave(client, consented)`.
5. Update `onAuth` / `onLeave` / `_onReconnectTimeout` phase sets wherever `select` is listed so `'ban'` is treated identically to `'select'`:
   - `onLeave` reconnect hold: `hold = !consented && (phase === 'ban' || phase === 'select' || phase === 'loading' || phase === 'playing')`.
   - If a human leaves during `phase === 'ban'`, a bot takes over their slot (`sl.isBot = true; sl.s.isBot = true`) and any unlocked ban seat belonging to `sid` receives `botBanAt = Date.now() + 800` so the ban phase never stalls.
6. Update `_updateMetadata()` for `team_custom` to include `draftMode: st.draftMode`, and pass `draftMode: typeof m.draftMode === 'string' ? m.draftMode : DEFAULT_DRAFT_MODE` in `server/index.js` `GET /api/team/rooms`.
7. Update `onJoin(client, options)`:
   - Accept optional `options?.role`: validate with `normalizeRoleTag(options.role)` -> if valid, set `sl.preferredRole = roleTagToLane(tag)` and `sl.role = sl.preferredRole`.
   - Call `this._syncDraftJson()` when a human joins or changes side (`_doSide`) or leaves in `room`/`lobby`.

#### B. Custom Room Draft Mode Toggle (`_doDraftMode(sid, msg)`)
Mirrors `_doBotLevel` (lines 848-862):
- If `!st.custom` -> `this._sendTo(sid, 'draftModeDeny', { reason: 'not_custom' }); return false;`
- If `st.phase !== 'room'` -> `this._sendTo(sid, 'draftModeDeny', { reason: 'phase' }); return false;`
- If `sid !== st.hostId` -> `this._sendTo(sid, 'draftModeDeny', { reason: 'not_host' }); return false;`
- Parse `raw = String(typeof msg === 'string' ? msg : (msg?.mode ?? '')).trim().toLowerCase()`.
- If `!isDraftMode(raw)` -> `this._sendTo(sid, 'draftModeDeny', { reason: 'invalid' }); return false;`
- If `st.draftMode === raw` -> `return true;`
- Set `st.draftMode = raw;`, emit feed line (`Draft mode set to Ban/Pick Draft` or `Draft mode set to Blind Pick`), call `this._syncDraftJson()` and `this._updateMetadata()`, return `true`.

#### C. Match Start Branching (`_doStartNow(sid)` & `_startBan()`)
- In `_doStartNow(sid)` (lines 753-761):
  - When `st.phase === 'room'` and host validation succeeds:
    - If `st.draftMode === 'draft'` -> call `this._startBan()`.
    - Else -> call `this._startSelect()` (unchanged blind flow).
- `_startBan()`:
  1. Guard: `if (this.state.phase !== 'room') return;`
  2. Set `now = Date.now()`, `st.phase = 'ban'`, `st.lobbyEndsAt = 0`, `st.selectEndsAt = 0`.
  3. Set `this._banEndsAt = now + BAN_MS`, `this._allBansLocked = false`, `this._banned = []`, `this._bannedSet.clear()`.
  4. Seat bots early via `this._fillBotSlots(now, { armPickTimer: false })` so every team has 5 seats (`TEAM_SIZE`) with roles honoring human `preferredRole` tags.
  5. Populate `this._banSeats` (up to `BAN_SLOTS_PER_TEAM = 3` entries per team):
     - Sort team seats with humans first (preserving join/slot order), then bots.
     - Slice first 3 seats for `blue` and first 3 seats for `red`.
     - Each ban seat object: `{ sid: sl.id, name: sl.name, isBot: sl.isBot, champ: '', locked: false, botBanAt: sl.isBot ? now + rand(BAN_BOT_ACT_MS) : 0, lastBanAt: 0 }`.
  6. Call `this._syncDraftJson()`, `this._announce({ title: 'BAN PHASE', sub: 'Ban up to 3 champions per team (20s)', color: '#ff5e5e' })`, and `this._updateMetadata()`.

#### D. Ban Intents (`_doBan`, `_doLockBan`) & `_tickBan(now)`
- `_findBanSeat(sid)`: locates the ban seat owned by `sid` in `this._banSeats.blue` or `this._banSeats.red`, returning `{ team, seat }` or `null`.
- `_isBannedByTeammateLocked(team, champ, exceptSid)`: returns `true` if another ban seat on `team` already has `locked === true && champ === champ`.
- `_doBan(sid, msg)`:
  - Guard: `st.phase === 'ban'`, `msg` object, `isChampionId(msg.champ)`.
  - Look up `{ team, seat } = this._findBanSeat(sid)`. Reject if missing, `seat.isBot`, or `seat.locked`.
  - Rate limit: `now - seat.lastBanAt < PICK_RATE_MS` -> `return false`.
  - Same-team locked duplicate check: if `_isBannedByTeammateLocked(team, msg.champ, sid)` -> `this._sendTo(sid, 'banDeny', { reason: 'team_duplicate', champ: msg.champ }); return false;`
  - Update `seat.champ = msg.champ; seat.lastBanAt = now;`, call `this._syncDraftJson()`, return `true`.
- `_doLockBan(sid)`:
  - Guard: `st.phase === 'ban'`.
  - Look up `{ team, seat } = this._findBanSeat(sid)`. Reject if missing, `seat.isBot`, `seat.locked`, or `!isChampionId(seat.champ)`.
  - Same-team locked duplicate check: if `_isBannedByTeammateLocked(team, seat.champ, sid)` -> `this._sendTo(sid, 'banDeny', { reason: 'team_duplicate', champ: seat.champ }); return false;`
  - Set `seat.locked = true;`.
  - If all ban seats across both teams have `locked === true` and `!this._allBansLocked`:
    - `this._allBansLocked = true;`
    - `this._banEndsAt = Math.min(this._banEndsAt, now + BAN_ALL_LOCKED_MS);`
  - Call `this._syncDraftJson()`, return `true`.
- `_botBan(team, seat)`:
  - Gather teammate-locked bans (`sameTeamUsed`) and human teammates' pre-hovered favorite champions (`allyFavs`) so bots avoid banning their own human teammates' hovered favorites when alternatives exist.
  - Pick first available champion from a shuffled copy of `DRAFT_HIGH_THREAT_BANS` (excluding `sameTeamUsed` and `allyFavs`), falling back to `DRAFT_HIGH_THREAT_BANS` excluding `sameTeamUsed`, then `CHAMPION_IDS` excluding `sameTeamUsed`.
  - Cross-team duplicates with the opposing team are explicitly allowed.
  - Set `seat.champ = choice; seat.locked = true; seat.botBanAt = 0;`.
- `_tickBan(now)` (invoked from `_tick(rawDt)` right after `if (st.phase === 'room') return;`):
  - Execute `_botBan` for any unlocked bot ban seat with `seat.botBanAt && now >= seat.botBanAt`.
  - Check all-locked early advance (`BAN_ALL_LOCKED_MS`).
  - When `now >= this._banEndsAt`: call `this._finishBan(now)`.
- `_finishBan(now)`:
  - For each team and seat: if `!seat.locked`:
    - If `seat.isBot`: call `this._botBan(team, seat)`.
    - Else (human): if `isChampionId(seat.champ)` and `!this._isBannedByTeammateLocked(team, seat.champ, seat.sid)`, set `seat.locked = true`; else clear `seat.champ = ''`, `seat.locked = true` (graceful skipped ban).
  - Build deduplicated finalized ban list:
    ```js
    const unique = [];
    const seen = new Set();
    for (const team of TEAMS) {
      for (const s of this._banSeats[team]) {
        if (s.locked && isChampionId(s.champ) && !seen.has(s.champ)) {
          seen.add(s.champ);
          unique.push(s.champ);
        }
      }
    }
    this._banned = unique;
    this._bannedSet = seen;
    this._banEndsAt = 0;
    ```
  - Sanitize existing human pre-hovers before entering `select`:
    - Any seat with `this._bannedSet.has(sl.s.champ)` has `sl.s.champ = ''; sl.s.locked = false;`.
    - In `draft` mode, if two human seats on opposite teams somehow entered with `autoLock: true` on the same champ, clear the later one's champ/lock.
  - Transition directly into `this._startSelect(now)` (where `_startSelect` accepts `phase === 'lobby' || phase === 'room' || phase === 'ban'`, only adds bots if `this.slots.size < TEAM_SIZE * 2`, arms `sl.botPickAt = now + rand(SELECT_BOT_PICK_MS)` for all unlocked bot seats, and calls `this._syncDraftJson()`).

#### E. Pick Phase Uniqueness & Ban Enforcement (`_canPickChamp`, `_doPick`, `_doLock`)
Replace `_freeForTeam(team, champ, exceptSid)` calls during pick/lock/auto-lock with `_canPickChamp(team, champ, exceptSid)`:

```js
/** Champion `champ` is valid, not banned, free on `team`, and (in draft mode) not locked by the opponent. */
_canPickChamp(team, champ, exceptSid) {
  if (!isChampionId(champ)) return false;
  if (this._bannedSet && this._bannedSet.has(champ)) return false;
  const draft = this.state.draftMode === 'draft';
  for (const sl of this.slots.values()) {
    if (sl.id === exceptSid) continue;
    if (sl.team === team && sl.s.champ === champ) return false;
    if (draft && sl.team !== team && sl.s.locked && sl.s.champ === champ) return false;
  }
  return true;
}
```

- `_doPick(sid, msg)`: validates `this._canPickChamp(sl.team, msg.champ, sid)`. Rejects banned champs and globally locked champs in `draft` mode (also updates `sl.role = sl.preferredRole || CHAMPIONS[msg.champ].lane || sl.role` so explicit role preference is never overwritten by hovering a flex pick!).
- `_doLock(sid)`: validates `this._canPickChamp(sl.team, sl.s.champ, sid)`. Upon locking:
  1. Sets `sl.s.locked = true`.
  2. In `draft` mode, scans opposing team seats: if any **unlocked** enemy seat currently has `enemySl.s.champ === sl.s.champ`, clears `enemySl.s.champ = ''` and notifies that enemy client (`this._sendTo(enemySl.id, 'pickDeny', { reason: 'enemy_locked', champ: sl.s.champ })`) so no stale hover remains.
  3. Calls `this._rebalanceBots(sl.team)`.
- `_champForRole`, `_botPick`, and `_startLoading` fallback all query `_canPickChamp(team, c, sid)` so bots and timeout auto-locks strictly respect bans and no-mirror rules.

#### F. Role Preference Intent (`_doRole(sid, msg)`) & `MobaBots` Respect
- `_doRole(sid, msg)`:
  - Allowed phases: `'room' | 'ban' | 'select'`.
  - Requires active human slot (`sl && !sl.isBot`), rate-limited by `PICK_RATE_MS`.
  - Accepts `msg.role`: `''` (clears preference back to auto) or valid `normalizeRoleTag(msg.role)`. Invalid non-empty strings return `false`.
  - Sets `sl.preferredRole = tag ? roleTagToLane(tag) : ''`.
  - If `tag` is non-empty, updates `sl.role = sl.preferredRole`.
  - If `phase === 'ban' || phase === 'select'`, calls `this._rebalanceBots(sl.team)` (if a bot is unlocked or already picked a lane the human just claimed, the bot shifts to an open lane!).
  - Calls `this._syncDraftJson()` (recording `roles[sl.id] = laneToRoleTag(sl.preferredRole || sl.role)` for all seated players/bots).
- Bot Role Filling Parity (`TeamRoom.js` lines 970-1061 & `MobaBots.js`):
  - `_claimedRole(sl)`: returns `sl.preferredRole || (sl.s.champ ? CHAMPIONS[sl.s.champ].lane : '')` for human seats, and `sl.role` for bot seats.
  - `_fillBotSlots(now, { armPickTimer = true } = {})`: builds `taken` from `members.map((c) => this._claimedRole(c)).filter(Boolean)` so bots fill only the unclaimed roles in `ROLE_ORDER`.
  - `_openRole(sl)` and `_rerole(sl)`: use `_claimedRole(c)` for human seats.
  - `_addChamp(sl)` (line 932): `const role = sl.isBot ? sl.role : (sl.preferredRole || def.lane || sl.role);`
  - `MobaBots.add(sid, ch.role)` already maps `top`, `jungle`, `mid`, `bot`, `support` to `ROLE_LANE` and lane behavior, so passing the updated `ch.role` guarantees bots never collide with a human's declared role.
- Offline Parity (`src/entities/moba/LocalDraft.js`):
  - Accept optional `role` in `new LocalDraft({ name, champ, spells, hat, role })`.
  - Store `this.me.role = roleTagToLane(role) || CHAMPIONS[champ]?.lane || 'mid'` and `this.me.preferredRole = roleTagToLane(role) || ''`.
  - Add `setRole(tag)` method on `LocalDraft` that updates `this.me.preferredRole` / `this.me.role` and re-assigns unlocked ally bots if needed; `finalRoles()` prioritizes `this.me.preferredRole || CHAMPIONS[this.me.champ]?.lane`.

### 3.4 UI Specifications for Pillar 1

#### A. Custom Room Lobby (`src/three/screens/select.js` & `src/scenes/TeamCustomScene.js`)
1. **Host Draft Mode Toggle (`BLIND PICK` | `DRAFT BAN/PICK`):**
   - Rendered in the room footer next to the 5-tier Bot Difficulty segmented control (`#bot-lvl`).
   - Host clicks toggle pills (`data-draft-mode="blind|draft"` in 3D; `M` hotkey / segmented toggle button in 2D) -> sends `room.send('draftMode', { mode })` with optimistic pending highlight (matching `botLevel` pattern and listening to `draftModeDeny`).
   - Non-hosts see read-only pill showing current room mode (`BLIND PICK` or `DRAFT BAN/PICK (3v3 BANS)`).
   - Room list rows (`renderRooms` in `select.js` and `_renderList` in `TeamCustomScene.js`) show a compact `DRAFT` / `BLIND` badge per room.
2. **Role Preference Selector (`TOP` `JG` `MID` `BOT` `SUP`):**
   - Displayed inside the Custom Room player bar (and pre-selected from `SaveManager.getPreferredRole()` on join).
   - Clicking a role pill toggles preference (clicking active pill clears to Auto) and sends `room.send('role', { role })` + persists via `SaveManager.setPreferredRole(role)`.
   - Each occupied human seat row in both Blue and Red team columns renders the player's crisp SVG role badge (`roleBadgeHtml(roleTag, { size: 13 })`) beside their name.
3. **1-Click Invite Link (`?join=<CODE>`):**
   - **Canonical URL Format:**
     - 3D: `${location.origin}${location.pathname}?join=${encodeURIComponent(room.roomId)}&renderer=3d` (appending `&server=...` if present in current query string).
     - 2D: `${location.origin}${location.pathname}?join=${encodeURIComponent(room.roomId)}` (appending `&server=...` if present).
   - **Deep-Link Auto-Join (`src/main.js`, `src/three/menu/menu.js`, `src/three/screens/select.js`, `src/scenes/TeamCustomScene.js`):**
     - Read `const inviteCode = params.get('join') || params.get('room') || '';` (backward compatible with `?room=`).
     - Validate `/^[A-Za-z0-9_-]{3,40}$/`.
     - In `src/three/screens/select.js` (`start()`): if `inviteCode` is present even when `scene` is empty/menu, route directly to `showCustom(deps, { joinCode: inviteCode, autoJoin: true, name, champ })`.
     - Inside `showCustom`: when `preset.joinCode` is valid and `preset.autoJoin !== false`:
       1. Remove `join` and `room` from URL via `history.replaceState(null, '', cleanUrl)` so reloads do not re-trigger stale joins.
       2. Populate `#rcode` input with `preset.joinCode`.
       3. Immediately call `connectCustom('join', preset.joinCode)`. On failure, keep `#rcode` filled and surface clear inline error banner (`Invite expired, room is full, or match already started`).
     - In `TeamCustomScene.js`: delete both `join` and `room` query params via `history.replaceState`, keep `_joinInvite(code)` auto-join behavior, and update `inviteUrl()` to generate `?join=<CODE>`.
   - **Copy Feedback:** Clicking `#copy-link` in `select.js` copies `inviteUrl` (with fallback textarea copy if `navigator.clipboard` is unavailable), flashes button text to `COPIED` with check SVG for 1.8 s, and shows toast `Invite link copied -- share to auto-join`.

#### B. Ban Phase & Draft Pick UI (`src/three/hud/champselect.js`, `src/three/hud/hud.js`, `src/scenes/TeamSelectScene.js`)
1. **Phase Gate Updates:**
   - `src/three/hud/hud.js` (`updateSelect`, line 379): expand condition to `phase === 'ban' || phase === 'select' || phase === 'loading'`. Pass `draftMode: csCtx.st.draftMode || 'blind'` and parsed `draft` (`banEndsAt`, `banSeats`, `banned`, `roles`) in `snap()`, plus callbacks `onBan(champ)`, `onLockBan()`, `onRole(role)`.
   - `src/three/screens/select.js` (`enterCustomRoom`, line 1417) and `TeamCustomScene.js` (line 642, 1085): trigger handoff when `phase === 'ban'` as well as `'select' | 'loading' | 'playing' | 'ended'`.
   - `src/scenes/TeamSelectScene.js`: handle `phase === 'ban'` cleanly with ban banner, ban slot strip, crimson-crossed banned cards, and no-mirror enforcement when `draftMode === 'draft'`.
2. **3D `champselect.js` Ban Phase & Draft Enhancements (Zero Raw Emojis):**
   - **Top Ban Strip (visible in `draft` mode during `ban` and `select`):**
     - Left cluster: 3 Blue ban hexagons (`32px`), Right cluster: 3 Red ban hexagons (`32px`).
     - Empty/pending opponent ban shows dashed dark hex (`mysteryCrestSvg`); locked ban shows dimmed champion crest with diagonal crimson SVG slash (`UI_ICONS.banSlash`).
   - **During `phase === 'ban'`:**
     - Top pill turns crimson (`BAN PHASE`), countdown tracks `banEndsAt` over `BAN_MS` (20s).
     - Clicking a champion tile hovers it as the player's ban target (updates 3D stage with red spotlight tint and hero overlay).
     - Primary CTA button reads `BAN CHAMPION` (crimson-gold styling); clicking or pressing `Enter` sends `ban` + `lockBan`.
     - If a player is on a team with > 3 humans and is not assigned one of the 3 ban seats, dock shows status `Waiting for teammates to finalize bans...` while still allowing role selector & spell configuration.
   - **During `phase === 'select'`:**
     - **Banned Champions:** Remain visible in the 36-champion grid with `.bscs-card.banned` styling (desaturated 30% opacity, crimson border, diagonal slash SVG badge, non-interactive `disabled`). Clicking produces error status `"<Champion> was banned"`.
     - **Draft Mode Global Uniqueness:** When `s.draftMode === 'draft'`, `isUnavailable(s, id)` checks BOTH `takenByTeammate(s, id)` AND `lockedByEnemy(s, id)` (`r.team !== myTeam && r.locked && r.champ === id`). Enemy-locked cards receive `.taken.enemy-locked` styling with lock icon and tooltip `"Locked by enemy team (Draft mode)"`.
     - **Blind Mode Parity:** When `s.draftMode === 'blind'`, only `takenByTeammate(s, id)` blocks picks (exact existing behavior).
   - **Role Preference Strip in Champ Select:**
     - Compact 5-button Cyber-IDE pill bar (`TOP`, `JG`, `MID`, `BOT`, `SUP` with SVG lane icons from `LANE_ICONS`) positioned in the top action shelf beside Summoner Spells (disabled for spectators).
     - Selected role tag renders on each ally slot row in the left column and on all 10 matchup cards in the 5v5 Loading Screen (`renderMatchupCard`).

---

## 4. Pillar 2 -- Persistent Match History & Performance Grading (`D` -> `S+`)

### 4.1 Shared Progression Module (`shared/moba/progression.js`)

Create `shared/moba/progression.js` with **zero external imports** (pure ES module so both browser bundles and Node smoke tests import it directly without polyfills).

#### A. Exports & Constants

```js
export const MAX_MATCH_HISTORY = 20;

export const GRADE_TIERS = ['S+', 'S', 'A+', 'A', 'B', 'C', 'D'];

export const GRADE_RANK = Object.freeze({
  'S+': 7, 'S': 6, 'A+': 5, 'A': 4, 'B': 3, 'C': 2, 'D': 1,
});

export const GRADE_STYLE = Object.freeze({
  'S+': { css: '#ffe394', bg: 'rgba(240,213,138,0.22)', border: '#ff3ef2' },
  'S':  { css: '#f5b841', bg: 'rgba(245,184,65,0.20)',  border: '#f5b841' },
  'A+': { css: '#5ef2e6', bg: 'rgba(10,200,185,0.20)',  border: '#5ef2e6' },
  'A':  { css: '#38bdf8', bg: 'rgba(56,189,248,0.18)',  border: '#38bdf8' },
  'B':  { css: '#52e07a', bg: 'rgba(82,224,122,0.16)',  border: '#52e07a' },
  'C':  { css: '#94a3b8', bg: 'rgba(148,163,184,0.16)', border: '#64748b' },
  'D':  { css: '#ff7b7b', bg: 'rgba(255,94,94,0.18)',   border: '#ff5e5e' },
});

export const MASTERY_LEVELS = Object.freeze([
  { level: 1, title: 'Intern',                  min: 0,     next: 1800  },
  { level: 2, title: 'Junior Dev',              min: 1800,  next: 6000  },
  { level: 3, title: 'Mid-Level',               min: 6000,  next: 12600 },
  { level: 4, title: 'Senior Dev',              min: 12600, next: 21600 },
  { level: 5, title: 'Staff Eng',               min: 21600, next: 36000 },
  { level: 6, title: 'Principal',               min: 36000, next: 56000 },
  { level: 7, title: 'Distinguished Architect', min: 56000, next: null  },
]);
```

#### B. Performance Grading Formula (`computeMatchGrade`)

**Signature:**
```js
export function computeMatchGrade({
  kills = 0,
  deaths = 0,
  assists = 0,
  cs = 0,
  durationMs = 0,
  dmgChamps = 0,
  teamDmgChamps = 0,
  dmgStructs = 0,
  wardsPlaced = 0,
  role = 'mid',
  win = false,
  practice = false,
} = {})
```

**Deterministic Algorithm:**
1. Sanitize inputs to non-negative finite numbers: `k`, `d`, `a`, `c`, `dc`, `tdc`, `ds`, `w`.
2. Compute duration in minutes with a safe floor: `mins = Math.max(3, (Number(durationMs) || 0) / 60000)`.
3. Normalize `roleTag` into `'top' | 'jg' | 'mid' | 'bot' | 'sup'` (default `'mid'`).
4. Compute five bounded `[0, 1]` component sub-scores:
   - **KDA (`sKda`):**
     - `assistW = roleTag === 'sup' ? 0.90 : 0.75;`
     - `effKda = (k + a * assistW) / Math.max(1, d);`
     - `deathlessBonus = (d === 0 && (k + a) >= 3) ? 0.12 : 0;`
     - `sKda = clamp01(effKda / 5.0 + deathlessBonus);`
   - **CS / min (`sCs`):**
     - Benchmarks `CS_TARGET = { top: 6.5, jg: 5.5, mid: 6.5, bot: 7.0, sup: 1.5 }`.
     - `sCs = clamp01((c / mins) / CS_TARGET[roleTag]);`
   - **Champion Damage (`sDmg`):**
     - Share targets `DMG_SHARE_TARGET = { top: 0.22, jg: 0.22, mid: 0.28, bot: 0.28, sup: 0.12 }`.
     - DPM targets `DPM_TARGET = { top: 900, jg: 850, mid: 1100, bot: 1150, sup: 450 }`.
     - `shareSub = tdc > 0 ? clamp01((dc / tdc) / DMG_SHARE_TARGET[roleTag]) : 0;`
     - `dpmSub = clamp01((dc / mins) / DPM_TARGET[roleTag]);`
     - `sDmg = tdc > 0 ? (0.55 * shareSub + 0.45 * dpmSub) : dpmSub;`
   - **Structure / Objective Pressure (`sStruct`):**
     - `structTargetPerMin = roleTag === 'sup' ? 90 : 220;`
     - `sStruct = clamp01((ds / mins) / structTargetPerMin);`
   - **Vision / CCTV Wards (`sVision`):**
     - `wardTarget = Math.max(1, (mins / 3.0) * (roleTag === 'sup' ? 1.4 : 0.85));`
     - `sVision = clamp01(w / wardTarget);`
5. Combine via Role Weight Table (weights sum to `94`; victory adds `+6` -> range `[0, 100]`):

| Role | `sKda` | `sCs` | `sDmg` | `sStruct` | `sVision` | Win Bonus | Max |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `top` | 30 | 22 | 22 | 14 | 6 | +6 | 100 |
| `jg` | 32 | 18 | 22 | 12 | 10 | +6 | 100 |
| `mid` | 30 | 22 | 28 | 8 | 6 | +6 | 100 |
| `bot` | 28 | 24 | 28 | 10 | 4 | +6 | 100 |
| `sup` | 38 | 6 | 14 | 8 | 28 | +6 | 100 |

6. `score = Math.round(clamp(weightedSum + (win ? 6 : 0), 0, 100))`.
7. Map `score` to `grade`:
   - `>= 92`: `'S+'`
   - `>= 84`: `'S'`
   - `>= 76`: `'A+'`
   - `>= 68`: `'A'`
   - `>= 54`: `'B'`
   - `>= 40`: `'C'`
   - `< 40`:  `'D'`
8. Compute `masteryXp`:
   - `GRADE_XP_MUL = { 'S+': 1.55, 'S': 1.40, 'A+': 1.25, 'A': 1.12, 'B': 1.00, 'C': 0.85, 'D': 0.70 }`.
   - `durBase = Math.min(550, Math.max(150, Math.round(mins * 28)))`.
   - `winBase = win ? 350 : 120`.
   - `rawXp = (durBase + winBase) * GRADE_XP_MUL[grade]`.
   - `modeMul = practice ? 0.5 : 1.0`.
   - `masteryXp = Math.max(100, Math.round(rawXp * modeMul))`.
9. Return `{ grade, score, masteryXp }`.

#### C. Mastery Level Helper (`masteryLevelForPoints`)

```js
export function masteryLevelForPoints(points) {
  const current = Math.max(0, Math.floor(Number(points) || 0));
  let tier = MASTERY_LEVELS[0];
  for (let i = MASTERY_LEVELS.length - 1; i >= 0; i--) {
    if (current >= MASTERY_LEVELS[i].min) { tier = MASTERY_LEVELS[i]; break; }
  }
  const progress = tier.next == null
    ? 1
    : Math.max(0, Math.min(1, (current - tier.min) / Math.max(1, tier.next - tier.min)));
  return {
    level: tier.level,
    title: tier.title,
    current,
    next: tier.next,
    progress,
  };
}
```

#### D. Persistent Recording & Deduplication (`recordMatchResult`)

**Signature:** `recordMatchResult(profile, matchRecord)`

- Ensures `profile.matchHistory` (Array) and `profile.champMastery` (Object) exist without mutating unrelated keys on `profile`.
- **Match ID Deduplication:**
  - Every `matchRecord` must supply a non-empty `matchId` string (fallback synthesized from `${ts}:${champ}:${kills}:${deaths}:${assists}:${durationMs}`).
  - Checks `profile.matchHistory.some((r) => r && r.matchId === matchId)`. If found, returns `{ added: false, duplicate: true, record: existing, grade: { grade: existing.grade, score: existing.score, masteryXp: existing.masteryXp }, mastery: existingMastery }` immediately with zero state mutation.
- Computes grade via `computeMatchGrade(matchRecord)` if not precomputed.
- Sanitizes `record` into a compact fixed-shape object:
  ```js
  {
    matchId: String(matchId).slice(0, 64),
    ts: Number.isFinite(matchRecord.ts) ? Math.floor(matchRecord.ts) : Date.now(),
    mode: matchRecord.practice ? 'practice' : (matchRecord.custom ? 'custom' : 'quick'),
    draftMode: matchRecord.draftMode === 'draft' ? 'draft' : 'blind',
    practice: !!matchRecord.practice,
    win: !!matchRecord.win,
    winReason: String(matchRecord.winReason || 'core').slice(0, 16),
    champ: String(matchRecord.champ || '').slice(0, 32),
    role: normalizeRoleTag(matchRecord.role) || 'mid',
    level: Math.max(1, Math.min(18, Math.floor(Number(matchRecord.level) || 1))),
    kills: Math.max(0, Math.floor(Number(matchRecord.kills) || 0)),
    deaths: Math.max(0, Math.floor(Number(matchRecord.deaths) || 0)),
    assists: Math.max(0, Math.floor(Number(matchRecord.assists) || 0)),
    cs: Math.max(0, Math.floor(Number(matchRecord.cs) || 0)),
    gold: Math.max(0, Math.floor(Number(matchRecord.gold) || 0)),
    durationMs: Math.max(0, Math.floor(Number(matchRecord.durationMs) || 0)),
    dmgChamps: Math.max(0, Math.round(Number(matchRecord.dmgChamps) || 0)),
    teamDmgChamps: Math.max(0, Math.round(Number(matchRecord.teamDmgChamps) || 0)),
    dmgStructs: Math.max(0, Math.round(Number(matchRecord.dmgStructs) || 0)),
    wardsPlaced: Math.max(0, Math.floor(Number(matchRecord.wardsPlaced) || 0)),
    items: Array.from({ length: 6 }, (_, i) => String(matchRecord.items?.[i] || '').slice(0, 32)),
    spells: [String(matchRecord.spells?.[0] || '').slice(0, 16), String(matchRecord.spells?.[1] || '').slice(0, 16)],
    blueKills: Math.max(0, Math.floor(Number(matchRecord.blueKills) || 0)),
    redKills: Math.max(0, Math.floor(Number(matchRecord.redKills) || 0)),
    grade: gradeRes.grade,
    score: gradeRes.score,
    masteryXp: gradeRes.masteryXp,
  }
  ```
- Prepends `record` to `profile.matchHistory` and caps length to `MAX_MATCH_HISTORY` (20 newest entries).
- Updates `profile.champMastery[record.champ]`:
  - `prev = profile.champMastery[champ] || { points: 0, games: 0, wins: 0, bestGrade: '', sCount: 0, lastPlayedAt: 0 }`.
  - `prevLevel = masteryLevelForPoints(prev.points).level`.
  - `nextPoints = prev.points + gradeRes.masteryXp`.
  - `bestGrade = (GRADE_RANK[gradeRes.grade] || 0) >= (GRADE_RANK[prev.bestGrade] || 0) ? gradeRes.grade : prev.bestGrade`.
  - `sCount = prev.sCount + (gradeRes.grade === 'S' || gradeRes.grade === 'S+' ? 1 : 0)`.
  - Stores `{ points: nextPoints, games: prev.games + 1, wins: prev.wins + (record.win ? 1 : 0), bestGrade, sCount, lastPlayedAt: record.ts }`.
  - Computes `lvlInfo = masteryLevelForPoints(nextPoints)` and `leveledUp = lvlInfo.level > prevLevel`.
- Returns `{ added: true, duplicate: false, record, grade: gradeRes, mastery: { ...entry, ...lvlInfo, prevLevel, leveledUp } }`.

### 4.2 Persistence Layer (`src/core/SaveManager.js`)

Following `SaveManager.js`'s additive migration rule, store three new optional root keys inside `bugSmashHunter.save.v1`:
- `matchHistory`: `Array<MatchRecord>` (default `[]`, capped at 20).
- `champMastery`: `Record<champId, MasteryEntry>` (default `{}`).
- `preferredRole`: `'top' | 'jg' | 'mid' | 'bot' | 'sup' | ''` (default `''`).

**New `SaveManager` API:**
- `getMatchHistory()`: returns defensive copy of `read().matchHistory` (max 20 entries).
- `getAllChampMastery()`: returns sanitized map `{ [champId]: { points, games, wins, bestGrade, sCount, lastPlayedAt } }`.
- `getChampMastery(champId)`: returns `{ ...entry, ...masteryLevelForPoints(entry.points) }` for `champId` (defaults to Lv 1 `Intern`, 0 pts if never played).
- `recordMatch(matchRecord)`: loads save object `d`, invokes `recordMatchResult(d, matchRecord)`, persists `write(d)` only if `res.added === true`, and returns `res`.
- `getPreferredRole()` / `setPreferredRole(role)`: reads/writes normalized role tag (`normalizeRoleTag(role)`).

### 4.3 Match-End Telemetry & Automatic Recording Hooks

#### A. Enriched `matchStats` Payload (`TeamRoom.js` & `OfflineSim.js`)
Extend `_buildMatchStats(final, now)` in **both** `server/rooms/TeamRoom.js` (line 1488) and `src/entities/moba/OfflineSim.js` (line 798) with additive fields:

```js
// Top-level matchStats payload:
{
  final: !!final,
  ts: now,
  matchId: `${this.roomId}:${this.state.startedAt || now}`, // OfflineSim: `offline:${this.state.startedAt || this.t}:${this.localId}`
  draftMode: this.state.draftMode || 'blind',
  custom: !!this.state.custom,
  rows: [
    {
      id: ch.id,
      team: ch.team,
      role: laneToRoleTag(ch.role || ch.def?.lane || 'mid'),
      dmgChamps: Math.round(st.dmgChamps || 0),
      dmgStructs: Math.round(st.dmgStructs || 0),
      dmgTaken: Math.round(st.dmgTaken || 0),
      healShield: Math.round(st.healShield || 0),
      wardsPlaced: Math.round(st.wardsPlaced || 0),
      ccMs: Math.round(st.ccMs || 0),
    },
    ...
  ],
}
```

#### B. Automatic Recording in 3D (`src/three/hud/endscreen.js`)
- Maintain `matchRecorded = false` and `recordedResult = null` per match lifecycle (reset when `phase !== 'ended'`).
- Skip recording when `cached.spectator === true` or `source.sim?.sandbox === true` or `!cached.winner` or `!me`.
- Build `matchId`: prefer `statsPayload?.matchId`, else deterministic fallback `${source.room?.roomId || source.kind}:${st.startedAt || 0}:${source.localId}`.
- **Wait-for-Telemetry Guard:**
  - When `statsPayload?.final === true` arrives while `phase === 'ended'`, or inside `openWith(st, srvNow)` if `statsPayload?.final` is already cached, immediately compute `teamDmgChamps` (sum of `dmgChamps` for `r.team === me.team`), extract `meStats`, and call `recordedResult = SaveManager.recordMatch(...)`.
  - If `openWith()` runs before `statsPayload` arrives (high-latency online), request `source.send('statsReq', {})` and schedule a 1200 ms fallback timer that records with zero-default telemetry if `statsPayload` never arrives. Because `SaveManager.recordMatch` deduplicates on `matchId`, a late `matchStats` or UI re-render can never double-count.
- **End Screen Grade & Mastery Strip:** Inside `buildShiftHtml(p)` (line 388 of `endscreen.js`), render the earned Grade Pill (`S+`..`D` with score), `masteryCrestSvg(level, 28)`, Champion Mastery XP delta (`+N XP`), office title, progress bar, and a highlighted `PROMOTED TO <TITLE>` badge when `recordedResult.mastery.leveledUp === true`.

#### C. Automatic Recording in 2D (`src/scenes/TeamModeScene.js` & `src/ui/moba/EndScreen.js`)
- In `TeamModeScene._onMsg`: handle `case 'matchStats': this._lastMatchStats = m; break;`.
- In `TeamModeScene._onEnded(st)` (line 3110): unless spectator or `this._sim?.sandbox`, build the identical `matchRecord` using `this._lastMatchStats` (fallback `matchId = ${this.room?.roomId || 'offline'}:${st.startedAt || 0}:${this.localId}`), call `SaveManager.recordMatch(...)`, and attach `progression: rec` to `payload` passed to `EndScreen.show(payload)`.
- In `src/ui/moba/EndScreen.js`: render the Grade badge (`S+`..`D`) and Mastery XP delta inside the `YOUR SHIFT` strip.

### 4.4 Upgraded Profile / Career UI (`src/three/menu/panels.js` & `src/ui/ProfilePanel.js`)

Upgrade `openCareer` in `src/three/menu/panels.js` and `ProfilePanel.open` in `src/ui/ProfilePanel.js` with a cohesive tabbed career dashboard (widening the Career modal in 3D CSS to `max-width: 960px` so 20 match cards and the 36-champion grid breathe comfortably).

**Tabs:**
1. `OVERVIEW` (id `'overview'`; legacy `tab: 'stats'` aliases seamlessly to `'overview'`):
   - **Header Strip:** Player callsign, equipped cosmetic hat, live daily streak, and live Office Rank card (fetched async via `fetchMe()` with instant local fallback: rank tier emblem, LP bar, W/L record, overall winrate %, average recent match grade across last 20 matches).
   - **Top 3 Mastered Champions Podium:** Ranked by `champMastery[id].points` descending. Each card displays `champCrestSvg(id, 44)`, champion name, `masteryCrestSvg(level, 30)`, office title (`Intern`..`Distinguished Architect`), mastery points, games/winrate, and `bestGrade` pill. Empty state prompts playing a 5v5 match.
   - **Mode Summary Cards:** Compact 3-column summary preserving Personal, Team 5v5, and Campaign lifetime stats.
2. `MATCH HISTORY` (id `'history'`):
   - Displays the last 20 matches from `SaveManager.getMatchHistory()` (newest first), plus a top summary ribbon (`Last N Matches: XW - YL (Z%) | Avg KDA | Best Grade`).
   - Each match card contains:
     - **W/L Edge Accent & Tint:** Emerald/cyan (`#0ac8b9`) for Victory (`DEPLOYED`), crimson (`#ff5e5e`) for Defeat (`ROLLED BACK`).
     - **Identity Block:** `champCrestSvg(m.champ, 40)` (3D) / `drawChampionPortrait` (2D), champion name, `roleBadgeHtml(m.role, { size: 13 })`, mode badge (`DRAFT` / `BLIND` / `PRACTICE`), and relative time (`12m ago`, `2d ago`).
     - **Combat & Farm Block:** `K / D / A`, KDA ratio (`PERFECT` if 0 deaths), `CS (CS/m)`, duration (`mm:ss`), and team kill score (`blueKills - redKills`).
     - **Grade Pill:** Large Cyber-IDE pill (`S+`..`D`) styled with `GRADE_STYLE[m.grade]` plus `+masteryXp XP` sub-label.
     - **6 Full-Color SVG Item Slots:** In 3D, renders all 6 slots using `itemIconHtml(id, 22)` from `src/three/hud/shop.js` (with item title tooltips and recessed empty slots); in 2D, uses `applyItemIcon` from `src/ui/moba/itemIcons2d.js`.
     - **Damage Summary Footer:** `Champs: <dmgChamps> (<sharePct>%) | Structs: <dmgStructs> | Wards: <wardsPlaced>`.
   - Empty state: `"No Office Siege matches recorded yet. Complete a 5v5 match to log sprint telemetry."`
3. `MASTERY` (id `'mastery'`):
   - Controls bar: Sort pills (`POINTS`, `LEVEL`, `WINRATE`, `GAMES`, `NAME`) + Lane filter pills (`ALL`, `TOP`, `JG`, `MID`, `BOT`, `SUP`) + total Mastery Score counter (`Total Level: sum(levels) / 252`).
   - Scrollable 36-champion grid covering every champion in `CHAMPION_IDS` (unplayed champions default cleanly to `Lv 1 Intern`, `0 pts`, `0 games` dimmed slightly).
   - Each champion card renders: `champCrestSvg(id, 42)`, `masteryCrestSvg(lv.level, 28)`, champion name, `Lv <N> <Title>`, horizontal progress bar (`lv.progress`), `points / next` (or `MAX TIER`), `games · WR%`, `bestGrade` pill, and `S-Rank count` badge.
4. `HATS` (`'hats'`) & `TODAY` (`'today'`):
   - Preserved intact so existing hat equipping and daily-mission card navigation (`openCareer({ tab: 'today' })` in `menu.js` line 73) continue functioning with zero regressions.
   - All 3D `panels.js` Career tab markup uses inline SVG icons (zero raw Unicode emojis).

---

## 5. Pillar 3 -- In-Match Mastery Flash Emote (`Ctrl+6` & HUD Trigger)

### 5.1 Wire Protocol & Parity (`TeamRoom.js`, `OfflineSim.js`, Transport Allowlists)

#### A. Client -> Server / `OfflineSim`
- **Message type:** `'emote'`
- **Payload:** `{ kind: 'mastery', level?: number }`
- **Validation & Rate Limit (`TeamRoom._doEmote(sid, msg)` & `OfflineSim._handleEmote(me, msg)`):**
  1. `if (this.state.phase !== 'playing' || !msg || typeof msg !== 'object') return false;`
  2. `if (msg.kind !== 'mastery') return false;`
  3. Look up champion `ch = this.champs.get(sid)` (or `me` in `OfflineSim`).
  4. Reject spectators, bots, and dead champions: `if (!ch || ch.isBot || ch.dead) return false;`
  5. Rate limit (`EMOTE_COOLDOWN_MS = 4000`):
     - `const last = this._lastEmoteAt.get(sid) || 0;`
     - `if (now - last < EMOTE_COOLDOWN_MS)`:
       - Send sender-only denial `{ denied: true, reason: 'cooldown', retryMs: EMOTE_COOLDOWN_MS - (now - last) }`.
       - Return `false`.
     - `this._lastEmoteAt.set(sid, now);`
  6. Sanitize level: `const level = Math.max(1, Math.min(7, Math.floor(Number(msg.level) || 1)));`

#### B. Server / `OfflineSim` -> Visible Clients Broadcast
- **Message type:** `'emote'`
- **Payload:**
  ```js
  {
    sid: ch.id,
    champ: ch.champ,
    team: ch.team,
    kind: 'mastery',
    level,              // integer 1..7
    x: Math.round(ch.x),
    y: Math.round(ch.y),
    ts: now,
  }
  ```
- **Fog-of-War Visibility Enforcement (Zero Vision Leak):**
  - Always deliver to `ch.team` (`this._sendTeam(ch.team, 'emote', payload)`).
  - Always deliver to spectators (`this._sendTeam('all', 'emote', payload)`).
  - Deliver to `enemyTeam = otherTeam(ch.team)` **ONLY IF** `this.canSee(enemyTeam, ch, now)` returns `true`.
  - In `OfflineSim`: emit `'emote'` directly for local player (`me`), and guard any future bot emote with `if (!this._hidId(ch.id))`.

#### C. Client Transport Allowlists (Mandatory Parity Across All 3 Files)
Add `'emote'` to all three message registration arrays:
1. `src/three/core/SimSource.js` (`RoomSource` constructor `types`, line 44)
2. `src/three/net/room.js` (`TYPES`, line 15)
3. `src/scenes/TeamModeScene.js` (`MSG_TYPES`, line 77)

Also add `'draftModeDeny'`, `'banDeny'`, and `'pickDeny'` where appropriate (Custom Room / Select screens bind them directly on `room.onMessage`, while `SimSource.js` / `room.js` also forward `'banDeny'` and `'pickDeny'` so 3D Champ Select mounted inside `hud.js` displays server denial feedback).

### 5.2 Mastery Crest SVG Generator (`src/three/hud/select-icons.js`)

Export two new zero-emoji vector helpers from `src/three/hud/select-icons.js`:

1. `UI_ICONS.banSlash`: crisp diagonal crimson-ready ban slash SVG (20x20 viewBox).
2. `roleBadgeHtml(roleTag, { size = 14, compact = false } = {})`: maps `'top'|'jg'|'mid'|'bot'|'sup'` to `LANE_ICONS` + short label (`TOP`, `JG`, `MID`, `BOT`, `SUP`) styled with lane accent color (`#f59e0b`, `#22c55e`, `#a855f7`, `#38bdf8`, `#f472b6`).
3. `masteryCrestSvg(level, size = 32)`:
   - Clamps `lv = Math.max(1, Math.min(7, Math.floor(Number(level) || 1)))`.
   - Uses explicit layered polygons/paths (zero shared `<defs>` IDs so unlimited instances never collide in DOM).
   - **Visual Tier Specification:**
     - **Lv 1–3 (`bronze` / `iron` / `silver`):** Hexagonal circuit shield with dark obsidian inlay, subtle bottom level pips (1–3), central code diamond, Roman numeral (`I`, `II`, `III`), muted metallic rim (`#b07d4f`, `#c99c6b`, `#cbd5e1`).
     - **Lv 4–5 (`cyan-gold` / `forged-gold`):** Adds twin angled cyber wing-fins flanking the hex crest, cyan energy core (`#0ac8b9`) inside gold bezel (`#d4aa4f` / `#f5b841`), 4–5 glowing bottom pips, numeral (`IV`, `V`).
     - **Lv 6–7 (`amethyst-gold` / `prismatic-architect`):** Adds upper crown spire + layered dual wing blades, radiant magenta-gold rim (`#d946ef` -> `#ff3ef2` + `#ffe394`), cyan core star-diamond at Lv 7, 6–7 luminous pips, numeral (`VI`, `VII`).

### 5.3 Input & HUD Triggers (`Input.js`, `hud.js`, `extras.js`, `TeamModeScene.js`)

- **3D Keyboard (`src/three/core/Input.js`):**
  - Inside `onKeyDown` (right next to `ev.ctrlKey && (action === 'q'|'w'|'e'|'r')`, line 1016):
    ```js
    if (ev.ctrlKey && (code === 'Digit6' || code === 'Numpad6')) {
      ev.preventDefault();
      ev.stopPropagation();
      if (!ev.repeat) triggerEmote();
      return;
    }
    ```
  - `triggerEmote()`: guards `canAct()`, checks local `lastEmoteAt` (`EMOTE_COOLDOWN_MS`), reads `const lv = SaveManager.getChampMastery(me().champ).level;`, sends `send('emote', { kind: 'mastery', level: lv })`, and notifies optional `hooks.onEmoteSent?.(EMOTE_COOLDOWN_MS)` so the HUD button animates its 4s cooldown sweep.
  - Expose `input.triggerEmote = triggerEmote`.
- **3D HUD Button (`src/three/hud/hud.js` & `src/three/hud/extras.js`):**
  - Desktop: Compact square cyber-steel button (`28x28`, `.bsh-emote-btn`) mounted beside the portrait / scale controls in `panel`. Displays `masteryCrestSvg(myLevel, 18)`, title `Flash Mastery Crest (Ctrl+6)`, and a 4s cooldown dim overlay after triggering. Hidden for spectators.
  - Touch (`extras.js` touch overlay): Compact floating button beside `chatBtn` / `menuBtn` invoking `input.triggerEmote()`.
  - Document `Ctrl+6 mastery emote` in the Champion Info (`C`) key summary string (`extras.js` line 957) and `CONTROLS.team` in `panels.js`.
- **2D Client (`src/scenes/TeamModeScene.js`):**
  - In `_onKeyDown`: intercept `ev.ctrlKey && (code === 'Digit6' || code === 'Numpad6')` -> `ev.preventDefault(); this._triggerEmote();`.
  - `_triggerEmote()`: guards `this._canAct()`, local 4000 ms throttle, queries `SaveManager.getChampMastery(this.myChamp).level`, and calls `this._send('emote', { kind: 'mastery', level })`.

### 5.4 3D Visuals & Audio (`src/three/fx/router.js`, `Renderer.js`, `AudioManager.js`)

#### A. Pooled Holographic Mastery Crest Billboard (`src/three/fx/router.js`)
Mirror the exact zero-leak pooling architecture used by `pingBeacons` (lines 1998-2241 of `router.js`):
- **Pool:** `MAX_MASTERY_EMOTES = 10`, array `masteryEmotes = []`, ring cursor `masteryCursor = 0`, lifetime `MASTERY_LIFETIME = 1.8` seconds.
- **Texture Cache:** `masteryTexMap = new Map()` (`level 1..7 -> THREE.CanvasTexture`, 256x256 offscreen Canvas 2D).
  - Pure Canvas 2D vector drawing matching `masteryCrestSvg(level)` (shield hex, side wings for Lv 4+, crown spire for Lv 6+, metallic diagonal sheen gradient, glowing core diamond, bold Roman numeral `I..VII`).
  - Tier metallic palettes:
    - `Lv 1-3`: bronze `#b07d4f` / iron `#c99c6b` / silver `#cbd5e1` + cool specular band.
    - `Lv 4-5`: cyber cyan `#0ac8b9` + forged gold `#f5b841` sheen.
    - `Lv 6-7`: prismatic magenta `#ff3ef2` + cyan `#5ef2e6` + bright gold `#ffe394` tri-tone halo.
- **Socket Tracking & Animation (`stepMasteryEmotes(dt)` called inside `fx.update(dtSec)`):**
  - Each active slot stores `{ active, age, dur: 1.8, sid, level, wx, wy, wz, sprite, ring }`.
  - Every frame while active:
    1. If `units?.getSocketWorldPos?.(slot.sid, 'head', _emotePos)` returns truthy, update `(slot.wx, slot.wy, slot.wz)` from `_emotePos`; otherwise keep last known world coordinates.
    2. Compute normalized time `u = slot.age / slot.dur` (`0..1`).
    3. Vertical rise: `rise = 0.52 + 0.78 * (1 - (1 - u) ** 2)` above head socket (`reducedMotion`: constant `0.78`).
    4. Scale envelope: spring pop-in over `0..0.22s` (`0.2 -> 1.18 -> 1.0`), steady hold with gentle holographic pulse (`1.0 + 0.04 * sin(age * 9)`), crisp exit expansion + fade over `1.35..1.80s`.
    5. Base world size scales slightly with prestige: `baseScale = level >= 6 ? 1.38 : (level >= 4 ? 1.24 : 1.12)`.
    6. Set `sprite.renderOrder = 62`, `depthTest = false`, `toneMapped = false` so the holographic crest stays crisp over health bars and bright skills without z-fighting.
- **Burst VFX on Trigger (`playMasteryEmote(m)`):**
  - Skip if `!m || m.denied || !fin(m.x, m.y)`. Cull if off-camera (`m.sid !== source.localId && !isNearCamSim(m.x, m.y)`).
  - Reuse existing slot if `slot.active && slot.sid === m.sid` (prevents stacked overlapping crests on the same champion).
  - Particle & ring burst (skipped when `reducedMotion === true`):
    - `Lv 1-3`: 8 bronze/silver `parts.burst` sparks + 1 `SH.RING`.
    - `Lv 4-5`: 14 cyan/gold `parts.burst` sparks + `SH.RING` + `SH.RAYS` glint.
    - `Lv 6-7`: 22 prismatic magenta/gold/cyan sparks + dual staggered `SH.RING` + `SH.RAYS` starburst.
- **Cleanup (`disposeMasteryEmotes()` called in `fx.dispose()`):**
  - Remove all pooled sprites from `root`, dispose every `SpriteMaterial`, dispose every cached `CanvasTexture` in `masteryTexMap`, clear arrays/maps. Zero GPU memory leak.
- **Subscription:** Subscribe `source.on('emote', onEmote)` in `router.js` (`offs` array) and in `src/three/core/Renderer.js` (`wire()`, right beside `sub('ping', ...)` at line 1082) to trigger spatial audio `AudioManager.masteryEmote?.(m.level, spatialAt(m.x, m.y, m.sid === source.localId))`.

#### B. 2D Visual (`src/scenes/TeamModeScene.js` & `src/entities/moba/MobaFx.js`)
- `TeamModeScene._onMsg`: handles `case 'emote':` -> ignores `m.denied`, invokes `this.fx.masteryEmote(m.sid, m.x, m.y, m.level)` and `AudioManager.masteryEmote?.(m.level)` (if on-screen or local).
- `MobaFx.masteryEmote(sid, x, y, level)`:
  - Renders a rising Phaser Container (`depth: D.numbers`) holding a crisp vector-drawn hexagon crest (`Phaser.GameObjects.Graphics`) colored by tier (bronze/silver, cyan/gold, prismatic magenta-gold) plus Roman numeral text (`I..VII`).
  - Emits 8–16 pooled `moba-spark` particles via `this.part(...)`.
  - Tweens upward `52 px` above `posOf(sid)` over `1800 ms` with Back-out pop-in and smooth fade-out; tracked in an active set cleaned up on completion and inside `destroyAll()`.

#### C. Celebratory Audio Chime (`src/core/AudioManager.js`)
Add `masteryEmote(level = 1, spatial = null)` after `ping()` (line 1188 of `AudioManager.js`):
- Guard: `if (!isAudible(spatial) || throttled('emote', 150)) return;`
- Routed through `'sfx'` bus (`B = 'sfx'`), gentle celebratory gain (`0.045..0.068`) so it never clips combat or announcer cues:
  - `lv <= 3`: metallic 2-note chime (`659.3 Hz -> 987.8 Hz`, triangle + subtle sine harmonic, ~220 ms).
  - `lv === 4 || lv === 5`: bright 3-note Hextech-IDE arpeggio (`587.3 -> 880 -> 1174.7 Hz`) + soft high bandpass shimmer whoosh (~320 ms).
  - `lv >= 6`: triumphant 4-note prismatic fanfare (`523.3 -> 784 -> 1046.5 -> 1568 Hz`, sine + triangle octave shimmer + crystalline chime tail, ~440 ms).

---

## 6. Wire Protocol & Message Contract Reference

### 6.1 Client -> Server Messages

| Message | Allowed Phases | Payload | Rate Limit / Guard | Denial Message (Sender Only) |
| :--- | :--- | :--- | :--- | :--- |
| `draftMode` | `room` (custom only) | `{ mode: 'blind' \| 'draft' }` | Host only | `draftModeDeny { reason: 'not_custom' \| 'phase' \| 'not_host' \| 'invalid' }` |
| `role` | `room`, `ban`, `select` | `{ role: 'top' \| 'jg' \| 'mid' \| 'bot' \| 'sup' \| '' }` | `PICK_RATE_MS` (150 ms), human seated only | Silent reject (`false`) |
| `ban` | `ban` | `{ champ: string }` | `PICK_RATE_MS` (150 ms), unlocked ban-seat owner | `banDeny { reason: 'team_duplicate', champ }` |
| `lockBan` | `ban` | `{}` | Unlocked ban-seat owner with valid hover | `banDeny { reason: 'team_duplicate', champ }` |
| `pick` *(updated)* | `select` | `{ champ: string }` | `PICK_RATE_MS` (150 ms), not banned, free on team, and (in `draft`) not enemy-locked | `pickDeny { reason: 'banned' \| 'taken' \| 'enemy_locked', champ }` |
| `lock` *(updated)* | `select` | `{}` | Valid hovered champ passing `_canPickChamp` | Clears conflicting enemy unlocked hovers in `draft` |
| `emote` | `playing` | `{ kind: 'mastery', level?: 1..7 }` | `EMOTE_COOLDOWN_MS` (4000 ms), live human champion only (no spectators/dead) | `emote { denied: true, reason: 'cooldown', retryMs }` |

### 6.2 Server -> Client Messages

| Message | Recipients | Payload |
| :--- | :--- | :--- |
| `emote` | Own team + spectators + enemy team **only if** `canSee(enemyTeam, ch, now)` | `{ sid, champ, team, kind: 'mastery', level, x, y, ts }` |
| `matchStats` *(extended)* | All clients at match end + on `statsReq` | `{ final, ts, matchId, draftMode, custom, rows: [{ id, team, role, dmgChamps, dmgStructs, dmgTaken, healShield, wardsPlaced, ccMs }] }` |
| `draftModeDeny` | Sender | `{ reason }` |
| `banDeny` | Sender | `{ reason, champ }` |
| `pickDeny` | Affected client | `{ reason, champ }` |

### 6.3 Synced `TeamState` Additive Fields

| Field | Colyseus Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `draftMode` | `string` | `'blind'` | `'blind' \| 'draft'`, appended after `spectatorsJson`. |
| `draftJson` | `string` | `''` | Low-frequency JSON `{ banEndsAt, banSeats, banned, roles }`, appended after `draftMode`. |

---

## 7. Server / Offline / 3D / 2D Parity Matrix

| Capability | `TeamRoom.js` (Server) | `OfflineSim.js` / `LocalDraft.js` | 3D Client (`src/three/`) | 2D Client (`src/scenes/`, `src/ui/`) |
| :--- | :--- | :--- | :--- | :--- |
| Draft Mode Toggle (`blind`/`draft`) | `_doDraftMode`, `state.draftMode`, metadata | N/A (Practice uses Blind `LocalDraft`) | Custom Room toggle pills (`screens/select.js`) | Custom Room toggle button (`TeamCustomScene.js`) |
| 20s Simultaneous Ban Phase (`ban`) | `_startBan`, `_doBan`, `_doLockBan`, `_tickBan`, `_finishBan` | N/A | Ban strip + `BAN CHAMPION` CTA (`hud/champselect.js`) | Ban strip + ban CTA (`TeamSelectScene.js`) |
| Banned & No-Mirror Enforcement | `_canPickChamp` in `_doPick`/`_doLock`/bots | Same-team check (`LocalDraft`) | Crimson slash banned cards + enemy-locked cards (`champselect.js`) | Crimson slash banned cards + enemy-locked cards (`TeamSelectScene.js`) |
| Role Preference (`TOP..SUP`) | `_doRole`, `draftJson.roles`, `_fillBotSlots`, `_rebalanceBots` | `LocalDraft.setRole()`, `finalRoles()` | SVG role bar in Custom Room, Champ Select & Loading Screen | Role selector in Custom Room, Champ Select & Loading Screen |
| Invite Link (`?join=<CODE>`) | Existing `joinById` + `/api/team/rooms` | N/A | Generates `?join=`, accepts `?join=` & `?room=`, auto-joins (`select.js`, `menu.js`) | Generates `?join=`, accepts `?join=` & `?room=`, auto-joins (`main.js`, `TeamCustomScene.js`) |
| Grading (`D..S+`) & Mastery (`Lv 1..7`) | `matchStats` carries `matchId` + `role` | `matchStats` carries `matchId` + `role` | `SaveManager.recordMatch` in `endscreen.js` + End Screen shift badge | `SaveManager.recordMatch` in `TeamModeScene.js` + `EndScreen.js` badge |
| Career Profile (3 Tabs) | `/api/me` rank data | Local save only | `OVERVIEW`, `MATCH HISTORY` (20 cards, 6 SVG items), `MASTERY` (36 champs) in `panels.js` | `OVERVIEW`, `MATCH HISTORY`, `MASTERY` tabs in `ProfilePanel.js` |
| Mastery Emote (`Ctrl+6` & HUD) | `_doEmote` (4s CD, alive/human, fog-of-war filtered) | `receive('emote')` (4s CD, alive check, same payload) | `Ctrl+6` (`Input.js`), HUD button (`hud.js`/`extras.js`), 3D head-socket crest (`router.js`), chime (`AudioManager.js`) | `Ctrl+6` (`TeamModeScene.js`), rising crest tween (`MobaFx.js`), chime (`AudioManager.js`) |

---

## 8. File Touchpoint Inventory

### New Files (2)
1. `shared/moba/progression.js` -- Pure grading (`computeMatchGrade`), mastery ladder (`masteryLevelForPoints`), and deduplicated persistence reducer (`recordMatchResult`).
2. `server/tests/progression_draft_smoke.mjs` -- End-to-end automated verification suite (real Colyseus WebSocket + Schema Reflection + `OfflineSim` + `progression.js` + transport allowlist assertions).

### Modified Files (20)
1. `shared/moba/rules.js` -- Add Draft/Ban/Role/Emote constants and role normalization helpers (`DRAFT_MODES`, `BAN_MS`, `BAN_SLOTS_PER_TEAM`, `DRAFT_HIGH_THREAT_BANS`, `ROLE_TAGS`, `EMOTE_COOLDOWN_MS`, `normalizeRoleTag`, `roleTagToLane`, `laneToRoleTag`).
2. `server/game/moba/schema.js` -- Append `draftMode` and `draftJson` primitive strings to the end of `TeamState`.
3. `server/rooms/TeamRoom.js` -- Implement `_doDraftMode`, `_startBan`, `_doBan`, `_doLockBan`, `_tickBan`, `_finishBan`, `_canPickChamp`, `_doRole`, `_doEmote`, `_syncDraftJson`, role-aware `_fillBotSlots` / `_rebalanceBots` / `_addChamp`, `'ban'` phase in `onLeave` / `_tick`, and `matchId`/`role`/`draftMode` in `_buildMatchStats` & `_updateMetadata`.
4. `server/index.js` -- Expose `draftMode` in `GET /api/team/rooms` response objects.
5. `src/entities/moba/OfflineSim.js` -- Implement `_handleEmote` (4000 ms cooldown, alive check, identical `'emote'` payload) and add `matchId` + `role` to `_buildMatchStats`.
6. `src/entities/moba/LocalDraft.js` -- Support optional human `role` preference (`setRole`, `_assignRole`, `finalRoles`).
7. `src/core/SaveManager.js` -- Add `matchHistory`, `champMastery`, and `preferredRole` accessors + `recordMatch(matchRecord)` wrapping `shared/moba/progression.js`.
8. `src/core/AudioManager.js` -- Add tier-scaled synthesized `masteryEmote(level, spatial)` celebratory chime.
9. `src/three/core/SimSource.js` -- Add `'emote'`, `'banDeny'`, `'pickDeny'` to `RoomSource` message allowlist.
10. `src/three/net/room.js` -- Add `'emote'`, `'banDeny'`, `'pickDeny'` to `TYPES` allowlist.
11. `src/scenes/TeamModeScene.js` -- Add `'emote'` to `MSG_TYPES`, bind `Ctrl+6` (`_triggerEmote`), handle `'emote'` & `'matchStats'` in `_onMsg`, record match history/mastery in `_onEnded`.
12. `src/entities/moba/MobaFx.js` -- Add `masteryEmote(sid, x, y, level)` rising vector crest tween + pooled spark burst.
13. `src/three/hud/select-icons.js` -- Add `UI_ICONS.banSlash`, `roleBadgeHtml(roleTag, opts)`, and `masteryCrestSvg(level, size)`.
14. `src/three/hud/champselect.js` -- Add `phase === 'ban'` view, 3v3 ban header strip, crimson-slashed banned cards, Draft global no-mirror lock blocking, and Role Preference selector + slot/loading badges.
15. `src/three/hud/hud.js` -- Forward `phase === 'ban'`, `draftMode`, `draft`, `onBan`, `onLockBan`, `onRole` to `createChampSelect`; mount desktop Mastery Emote trigger button with 4s cooldown feedback.
16. `src/three/hud/extras.js` -- Add touch Mastery Emote trigger button and update `C` Champion Info key summary.
17. `src/three/hud/endscreen.js` -- Record match result (deduplicated by `matchId`, excluding spectators & sandbox) and render Grade Pill + Mastery XP / Promotion badge in `YOUR SHIFT`.
18. `src/three/core/Input.js` -- Bind `Ctrl+6` (`Digit6` / `Numpad6`) with `preventDefault()`, expose `input.triggerEmote()`.
19. `src/three/fx/router.js` & `src/three/core/Renderer.js` -- Add pooled 3D head-socket holographic Mastery Crest billboard (`MAX_MASTERY_EMOTES = 10`, `1.8s`, Canvas 2D tier-colored metallic sheen + particle burst, full disposal) and wire `emote` spatial audio in `Renderer.js`.
20. `src/three/screens/select.js`, `src/three/menu/menu.js`, `src/three/menu/panels.js`, `src/main.js`, `src/scenes/TeamCustomScene.js`, `src/scenes/TeamSelectScene.js`, `src/ui/ProfilePanel.js`, `src/ui/moba/EndScreen.js`, `tools/check.mjs` -- Custom Room Draft toggle, Role tags, `?join=<CODE>` auto-join & 1-click copy, upgraded 3-tab Career/Profile modals, 2D Select Ban/Draft UI, and registering `progression_draft_smoke.mjs` in `tools/check.mjs` `SMOKE`.

---

## 9. Verification Suite (`server/tests/progression_draft_smoke.mjs`)

Create `server/tests/progression_draft_smoke.mjs` following the zero-external-server pattern of `server/tests/custom_bot_level_smoke.mjs` (ephemeral `127.0.0.1:0` Colyseus server + real WebSocket clients with Schema Reflection decoding + direct unit tests for `progression.js` and `OfflineSim.js`), and register `'node server/tests/progression_draft_smoke.mjs'` in `tools/check.mjs`.

### Required Automated Test Assertions

1. **Draft Mode Toggle & Authority:**
   - Custom room initializes with `state.draftMode === 'blind'`.
   - Guest sending `draftMode { mode: 'draft' }` receives `draftModeDeny { reason: 'not_host' }`; `state.draftMode` remains `'blind'`.
   - Host sending `draftMode { mode: 'invalid' }` receives `draftModeDeny { reason: 'invalid' }`.
   - Host sending `draftMode { mode: 'draft' }` updates `state.draftMode === 'draft'` across both Blue and Red StateViews.
2. **Role Preference Sync & Bot Lane Respect:**
   - Host selects `role { role: 'sup' }`; guest selects `role { role: 'jg' }`. Verify `JSON.parse(state.draftJson).roles` reflects `{ [hostId]: 'sup', [guestId]: 'jg' }`.
   - When match advances into `ban` / `select`, verify zero Blue bot seats claim `'support'` and zero Red bot seats claim `'jungle'`.
3. **20s Ban Phase & Finalization:**
   - Host sends `startNow` -> room transitions `room -> ban` (NOT directly to `select`), `draftJson.banEndsAt > now`, 3 ban seats per team.
   - Host sends `ban { champ: 'zero' }` + `lockBan {}`; Guest on Red also sends `ban { champ: 'zero' }` + `lockBan {}` -> cross-team duplicate ban succeeds cleanly.
   - Fast-forward or wait for bot ban slots to lock (or force timer completion) -> room transitions `ban -> select` with `draftJson.banned` containing `'zero'` once (deduplicated, `length <= 6`).
4. **Pick Phase Ban Rejection & Draft No-Mirror Uniqueness:**
   - Host sending `pick { champ: 'zero' }` (banned) is rejected; `champ` does not become `'zero'`.
   - Host picks & locks an unbanned champion (e.g., `'pixel'`).
   - Guest on Red attempts `pick { champ: 'pixel' }` in `'draft'` mode -> rejected (`pixel` cannot be mirrored once locked by Blue).
   - Verify in a second `'blind'` custom room that Red CAN still pick & lock `'pixel'` while Blue already locked `'pixel'` (Blind Pick parity preserved), whereas a Blue teammate cannot.
5. **Progression Math, Grading & Deduplication (`shared/moba/progression.js`):**
   - Dominant carry (`14/1/9`, high CS, high dmg share, wards, win) grades `'S+'` (`score >= 92`).
   - Low-CS high-impact Support (`1/1/22`, `18 CS`, `12 wards`, win, `role: 'sup'`) achieves `'S'` or `'S+'` (validates role-specific weighting).
   - Poor game (`0/9/1`, low CS, loss) grades `'D'` (`score < 40`).
   - `masteryLevelForPoints` boundary verification at `0`, `1799`, `1800`, `6000`, `12600`, `21600`, `36000`, `56000`, `999999` asserting exact levels `1..7`, titles (`Intern` .. `Distinguished Architect`), and `progress` in `[0, 1]`.
   - `recordMatchResult`: inserting 25 distinct `matchId`s retains exactly the 20 newest in `matchHistory`, accumulates all 25 games' XP/wins/sCount in `champMastery`, and re-inserting an existing `matchId` returns `{ added: false, duplicate: true }` with zero double-counting.
6. **Mastery Emote Rate Limit, Fog-of-War, Spectator/Dead Rejection & Offline Parity:**
   - Enter `playing` phase. Alive human sends `emote { kind: 'mastery', level: 7 }` -> own team + spectator receive `{ sid, champ, team, kind: 'mastery', level: 7, x, y, ts }`.
   - Immediate second `emote` within 4000 ms is rejected (`denied: true, reason: 'cooldown'`); advancing/waiting past 4000 ms succeeds.
   - Move champion into an unwarded bush (hidden from enemy) and send `emote` -> own team receives it, opposing team does **NOT** receive it (zero vision leak).
   - Spectator sending `emote` is rejected; dead champion sending `emote` is rejected.
   - `OfflineSim` unit check: `sim.receive('emote', { kind: 'mastery', level: 5 })` emits identical `'emote'` payload, enforces 4000 ms cooldown, and rejects when `me.dead === true`.
   - Static source check: verify `'emote'` appears in `SimSource.js`, `room.js`, and `TeamModeScene.js`.

### Final Gate
Run `npm run check` (`node tools/check.mjs`) after implementation; all tracked files must pass syntax verification and all smoke suites (including `progression_draft_smoke.mjs`) must exit with status `0`.
