# MOBA UX & Gameplay Systems Specification

**Author:** Duke Nguyen (`duc.nguyen@onethesis.com`)
**Date:** 2026-12-08
**Status:** Implementation-Ready Specification
**Scope:** 3D Three.js Renderer (`src/three/`), Authoritative Online Server (`server/rooms/TeamRoom.js`), Offline Simulator Parity (`src/entities/moba/OfflineSim.js`), Core Client Systems (`src/core/`), and Custom Room 2D/3D Entrypoints (`src/scenes/TeamCustomScene.js`, `src/three/screens/select.js`).

---

## 0. Architectural Principles & Non-Negotiable Constraints

1. **Programmer-Office & Bug-Smashing Theme Fidelity**: Every UI label, tactical ping, telemetry view, and icon maintains Bug Smash's office-engineering identity (Startup vs Enterprise, Pager/Prod Outage alerts, Cyber-IDE fatal stack traces, Bug Bounty / Sprint damage charts, CCTV Wards, Laptop/Code-Snippet combat).
2. **Zero Raw Emojis in UI & Code**: Every icon in the 3D HUD and new components MUST render via inline vector SVG helpers (`src/three/hud/shop.js` and `src/three/hud/select-icons.js`) or Canvas 2D vector geometry (`minimap.js`). Zero pictographic Unicode characters or `U+FE0F` variation selectors are permitted in DOM markup or toast payloads.
3. **Zero Per-Tick Colyseus Schema Bloat**: High-frequency or one-shot telemetry (pings, death recap ledgers, post-match damage/healing/CC statistics) MUST travel over targeted or throttled Colyseus messages (`cl.send` / `broadcast`), NOT per-tick `TeamChamp` schema fields. The single additive schema field permitted in this spec is `TeamState.spectatorsJson` (low-frequency string appended at the end of `TeamState`, matching existing `relicsJson` / `augmentOfferJson` conventions).
4. **Strict `TeamRoom` / `OfflineSim` Parity**: Every gameplay rule, order type, damage ledger, stat accumulator, and client-facing message implemented in `server/rooms/TeamRoom.js` MUST have a behavioral twin in `src/entities/moba/OfflineSim.js` with identical payload keys (except Spectator Mode, which is online Custom Room only and explicitly documented in Section 8).
5. **Static-Hosting & Zero-Build Compatibility**: Plain browser ES modules only; zero external dependencies, zero build step, zero bundler requirements.
6. **Touch & Mobile Isolation**: Desktop MOBA control extensions (Quick-Cast modes, `A`-Click Attack-Move, `Backquote` Target Champions Only, keybind remapping) MUST NOT regress existing mobile/touch drag-aim or touch button bindings in `src/three/hud/extras.js` and `src/three/core/Input.js`.

---

## 1. Shared Wire Protocol & Transport Allowlist

### 1.1 Transport Allowlists (Mandatory Sync)

Adding new server-to-client messages requires updating **all three** client message allowlists in lockstep:

| File | Symbol | Current Line | Action |
| :--- | :--- | :---: | :--- |
| `src/three/core/SimSource.js` | `types` array inside `RoomSource` | L41 | Append `'ping'`, `'deathRecap'`, `'matchStats'` |
| `src/three/net/room.js` | `TYPES` array | L15 | Append `'ping'`, `'deathRecap'`, `'matchStats'` |
| `src/scenes/TeamModeScene.js` | `MSG_TYPES` array | L77 | Append `'ping'`, `'deathRecap'`, `'matchStats'` |

`OfflineSim.js` emits messages directly through `this._emit(type, payload)` and dispatches client intents inside `receive(type, m)` (`L142`). `TeamRoom.js` registers new handlers in `onCreate` (`L290-315`) and ignores unknown types via `this.onMessage('*', () => {})` (`L314`).

### 1.2 Complete Message Schema Catalog

#### Client -> Server (and `OfflineSim.receive`)

| Message Type | Payload Schema | Rate Limit / Guard | Description |
| :--- | :--- | :--- | :--- |
| `ping` | `{ kind: 'default' \| 'danger' \| 'missing' \| 'omw' \| 'assist', x: number, y: number, targetId?: string }` | Token bucket: 4 tokens / 6000 ms refill + 1500 ms lockout on exhaustion; `phase === 'playing'`; sender in `this.champs` (spectators rejected) | Sends a team-scoped tactical ping |
| `order` (extended) | `{ type: 'move' \| 'attack' \| 'stop' \| 'attackMove', x?: number, y?: number, id?: string, cursorTarget?: boolean, champsOnly?: boolean }` | Existing order path (`_doOrder` L1146 / `OfflineSim.receive` L148) | Adds authoritative `attackMove` order with optional cursor-priority and champion-only target filtering |
| `statsReq` | `{}` (empty object) | 1 request per 5000 ms per session (`_lastStatsReqAt`); allowed for players and spectators during `'playing'` / `'ended'` | Requests on-demand `matchStats` snapshot when opening `TAB` scoreboard |
| `side` (extended) | `{ team: 'blue' \| 'red' \| 'spectate' }` | Existing `SIDE_RATE_MS` (500 ms); `custom === true && phase === 'room'` | Moves custom-room human between Blue, Red, and Spectator seats |

#### Server -> Client (and `OfflineSim._emit`)

| Message Type | Audience | Payload Schema | Description |
| :--- | :--- | :--- | :--- |
| `ping` | Sender's team (`_sendTeam(ch.team, ...)`) + spectators (`_sendTeam('all', ...)`) | `{ sid: string, name: string, champ: string, team: 'blue' \| 'red', kind: 'default' \| 'danger' \| 'missing' \| 'omw' \| 'assist', x: number, y: number, targetId?: string, targetName?: string, ts: number }` | Team-synced tactical ping; spectators receive both teams tagged with `team` |
| `ping` (mute notice) | Sender only (`_sendTo(sid, ...)`) | `{ denied: true, reason: 'rate_limit', retryMs: number }` | Local toast feedback when ping bucket is locked out |
| `deathRecap` | Slain human (`_sendTo(v.id, ...)`) | `{ ts: number, windowMs: number, killerId: string, killerName: string, killerChamp: string, totalDmg: number, totals: { phys: number, magic: number, trueDmg: number }, sources: Array<{ id: string, name: string, champ: string, entityKind: 'champ' \| 'tower' \| 'minion' \| 'epic' \| 'neutral', isKiller: boolean, total: number, phys: number, magic: number, trueDmg: number, breakdown: Array<{ label: string, slot: string, kind: string, dmg: number, dmgType: 'physical' \| 'magic' \| 'true' }> }> }` | Targeted post-death lethal burst stack trace (top 3 attackers, top 4 abilities per attacker) |
| `matchStats` | All clients on match end (`broadcast`); single requester on `statsReq` (`_sendTo`) | `{ final: boolean, ts: number, rows: Array<{ id: string, team: 'blue' \| 'red', dmgChamps: number, dmgStructs: number, dmgTaken: number, healShield: number, wardsPlaced: number, ccMs: number }> }` | Aggregate match statistics without per-tick schema patches |
| `welcome` (extended) | Joining client (`_sendWelcome`) | Existing fields `{ sid, team, champ, custom, ... }` + `spectator: boolean` | Signals spectator UI/camera/input initialization cleanly |

---

## 2. Feature 1 — Online Team-Synced Tactical Ping Wheel (`G` / `Alt + Drag`)

### 2.1 Programmer-Office Ping Taxonomy

| `kind` | Display Label | Office Meaning | Primary Color | Minimap Canvas Glyph | 3D Beacon VFX | Audio Synth Signature |
| :--- | :--- | :--- | :---: | :--- | :--- | :--- |
| `default` | `PING` | Quick attention marker | `#38bdf8` | Concentric cyan ping ring + center dot | Cyan holographic cursor spire + pulsing ring | Single clean sine/triangle chirp (880 Hz -> 1175 Hz, 90 ms) |
| `danger` | `PROD OUTAGE` | Retreat / enemy threat | `#ff5e5e` | Red warning triangle + `!` vector strokes | Crimson pulsing alert pillar + rotating hazard ring + vertical chevron | Urgent dual-tone pager buzz (988 Hz / 740 Hz x2, square-filtered, 220 ms) |
| `missing` | `404 MISSING` | Lane opponent MIA | `#f5b841` | Amber ring + `?` vector path | Amber holographic question prism + expanding scan ring | Rising inquisitive 2-note chime (587 Hz -> 784 Hz, triangle, 180 ms) |
| `omw` | `DEPLOYING` | On my way / gank incoming | `#22d3ee` | Teal ring + double downward chevron | Teal directional arrival beacon + ground target line from sender | Crisp 3-note ascending deploy arpeggio (523 -> 659 -> 1047 Hz, 210 ms) |
| `assist` | `CODE REVIEW` | Need backup / objective help | `#4ade80` | Emerald ring + cross/flag glyph | Green pulsing beacon + rising telemetry rings | Warm double bell chime (659 Hz -> 880 Hz, sine+harmonic, 190 ms) |

### 2.2 Gesture & Input State Machine (`src/three/core/Input.js`)

Replaces the current local-only `ping()` (`Input.js:373-379`, `PING_COOLDOWN_MS = 900`) with a full radial wheel gesture:

1. **Trigger Modes**:
   - **Hold & Drag (`Alt + Left-Mouse` OR configurable `ping` key default `KeyG` + Left-Mouse / Hold `KeyG`)**:
     - On `Alt + pointerdown` (button 0) or `KeyG` keydown: capture screen anchor `(sx0, sy0)` and ground world coordinate `(wx0, wy0)` via `camera.screenToWorld(sx0, sy0)` (if pointer is over the minimap canvas, resolve world `(wx0, wy0)` through `minimap.screenToWorld(sx0, sy0)`!). Also capture optional `targetId` under cursor (`pickUnit(wx0, wy0)` for champions, turrets, epic monsters).
     - Open radial wheel widget centered at `(sx0, sy0)`.
     - While held, compute drag vector `(dx, dy) = (sx - sx0, sy - sy0)` and distance `dist = Math.hypot(dx, dy)`.
     - **Deadzone**: `dist < 26 px` selects `kind = 'default'`.
     - **4 Cardinal Quadrants** (`dist >= 26 px`):
       - **North** (`-135 deg` to `-45 deg`, `dy < 0`, `|dy| >= |dx|`): `danger` (**Prod Outage**)
       - **West** (`135 deg` to `180 deg` or `-180 deg` to `-135 deg`, `dx < 0`, `|dx| > |dy|`): `missing` (**404 Missing**)
       - **East** (`-45 deg` to `45 deg`, `dx > 0`, `|dx| >= |dy|`): `omw` (**Deploying**)
       - **South** (`45 deg` to `135 deg`, `dy > 0`, `|dy| > |dx|`): `assist` (**Code Review**)
     - On pointer release / `KeyG` keyup: emit `source.send('ping', { kind, x: Math.round(wx0), y: Math.round(wy0), targetId })` and close wheel.
     - **Cancel**: Pressing Right-Click (`button === 2`) or `Escape` while the wheel is open cancels without sending.
   - **Quick-Click Tap**: Holding `Alt` + clicking ground/minimap with `< 26 px` drag, or tapping `KeyG` without dragging, dispatches `kind: 'default'`. If `targetId` resolves to an enemy champion, enemy turret, or epic monster on a quick-click tap, auto-promote `kind` to `'danger'` (preserving current `enemy` smart-ping ergonomics).
2. **Spectator Guard**: When `isSpectator === true`, the ping wheel is disabled (`ping` messages are never sent).

### 2.3 Server & `OfflineSim` Validation, Token Bucket & Bot Reactions

#### Anti-Spam Token Bucket (Shared Constants in `shared/moba/rules.js`)
```js
export const PING_KINDS = ['default', 'danger', 'missing', 'omw', 'assist'];
export const PING_BUCKET_MAX = 4;          // burst capacity
export const PING_REFILL_MS = 1500;        // 1 token per 1.5 s (= 4 tokens per 6.0 s)
export const PING_LOCKOUT_MS = 1500;       // mute lockout after hitting 0
```
- Per-session state in `TeamRoom` (`this._pingBucket = new Map()` keyed by `sid`, cleaned in `onLeave` L405) and `OfflineSim` (`this._pingBucket` object for `localId`):
  - State: `{ tokens: PING_BUCKET_MAX, lastRefill: now, lockedUntil: 0 }`.
  - On `ping`:
    1. Reject if `this.state.phase !== 'playing'`, sender not in `this.champs`, `ch.isBot`, or `!PING_KINDS.includes(msg?.kind)`.
    2. If `now < b.lockedUntil`: reply `_sendTo(sid, 'ping', { denied: true, reason: 'rate_limit', retryMs: b.lockedUntil - now })` and return.
    3. Refill: `const gained = Math.floor((now - b.lastRefill) / PING_REFILL_MS); if (gained > 0) { b.tokens = Math.min(PING_BUCKET_MAX, b.tokens + gained); b.lastRefill += gained * PING_REFILL_MS; }`.
    4. If `b.tokens <= 0`: set `b.lockedUntil = now + PING_LOCKOUT_MS`, send `{ denied: true, reason: 'rate_limit', retryMs: PING_LOCKOUT_MS }`, and return.
    5. Consume `b.tokens -= 1`. Clamp coordinates `x = clamp(Math.round(msg.x), 0, MAP_SIZE)`, `y = clamp(Math.round(msg.y), 0, MAP_SIZE)`.
    6. **Fog-of-War Sanity on `targetId`**: If `msg.targetId` is supplied, resolve `ent = this._ent(msg.targetId)` and ONLY attach `targetId` / `targetName` if `ent && this.canSee(ch.team, ent, now)`. Never leak hidden bush targets through ping echo!
    7. Build payload `{ sid, name: ch.name, champ: ch.champ, team: ch.team, kind, x, y, targetId, targetName, ts: now }`.
    8. Broadcast strictly to allies + spectators:
       ```js
       this._sendTeam(ch.team, 'ping', payload);
       this._sendTeam('all', 'ping', payload);
       ```
       Enemy team NEVER receives the message.

#### Bot Reactions (Higher Tiers Only: `standard`, `advanced`, `expert`)
- **`TeamRoom` (`server/game/moba/MobaBots.js`)**: Add `bots.onTeamPing(team, payload, now)`.
  - Ignore if `botLevel === 'beginner' || botLevel === 'casual'`.
  - Enforce a 10 s per-team reaction cooldown (`plan.pingCdUntil`) so human players cannot bait bots repeatedly.
  - **`assist` (Code Review)** or **`omw` (Deploying)**: Find up to 1 (on `standard`) or 2 (on `advanced`/`expert`) nearest alive allied bots within `1800 px` (not recalling, `hp / maxHp > 0.45`, not currently fighting under an enemy tower) and set transient `bot._pingGoal = { kind, x, y, until: now + 6000 }`. Bot planner steers toward `(x, y)` while active.
  - **`danger` (Prod Outage)**: For allied bots within `900 px` of `(x, y)`, set `bot._pingDanger = { x, y, until: now + 4000 }` which biases retreat vector away from `(x, y)` toward allied fountain/tower.
- **`OfflineSim` (`src/entities/moba/OfflineSim.js`)**: Mirror identical logic inside `receive('ping', m)` and `_botThink(c)` (`L976`), reading `this._botLevel` (normalized via `normalizeBotLevel`).

### 2.4 Client Visuals, Minimap & Audio

1. **Radial Wheel DOM (`src/three/hud/pingwheel.js` — new lightweight module mounted by `hud.js`)**:
   - Fixed-position circular SVG/HTML overlay (192 px diameter) with 4 quadrant wedges, deadzone center node (`PING`), active wedge highlight glow, crisp vector SVG icons from `HUD_ICONS` (`pingDanger`, `pingMissing`, `pingOmw`, `pingAssist`, `pingDefault`), and uppercase office labels.
   - Zero raw emojis; `pointer-events: none` (input captured by `Input.js` window listeners).
2. **3D World Beacon VFX (`src/three/fx/router.js`)**:
   - Extend `pingWorld(x, y, kindOrEnemy)` (`router.js:1068-1075`) to accept `kind` (`'default' | 'danger' | 'missing' | 'omw' | 'assist'`, keeping boolean backward compatibility).
   - Spawn pooled vertical beacon pillar + expanding ground ring + floating tilted vector sprite/billboard mesh (pre-baked canvas texture drawn with crisp vector strokes — `!`, `?`, `>>`, `+`, circle — zero emojis) lasting `2200 ms`.
   - Cap concurrent world beacons at 8 (ring buffer reuse to prevent allocation spikes).
3. **Minimap Expanding Ring (`src/three/hud/minimap.js`)**:
   - Extend `source.on('ping', ...)` (`L83-86`) to handle all 5 `kind`s (ignore `m.denied === true`).
   - Expand ripple lifetime to `2400 ms`, cap at 12 active ripples, draw dual expanding rings + crisp vector Canvas 2D icon (`!`, `?`, chevron, cross, dot) colored by `PING_STYLE[kind].color`.
   - In spectator mode (`myTeam === 'all'`), draw a subtle outer team-tint ring (`blue` `#38bdf8` / `red` `#f87171`) around the ping ripple so casters know which team pinged.
4. **Chat / Feed Line (`src/three/hud/feed.js`)**:
   - On `ping` message: append compact tactical line in chat log (e.g., `[Deploy] <Name> (Deploying) -> Mid` or target name) with inline vector icon from `hudIconHtml`, and on `{ denied: true }` show local toast `Ping throttled -- wait 1.5s`.
5. **WebAudio Synth (`src/core/AudioManager.js` & `src/core/AudioSynth.js`)**:
   - Upgrade `AudioManager.ping(kind)` (`L611-620`) to accept `'default' | 'danger' | 'missing' | 'omw' | 'assist'` (mapping legacy boolean `true -> 'danger'`, `false -> 'default'`) and route through the **Announcer** bus (`announcerGain`) so volume follows Announcer slider.

---

## 3. Feature 2 — Death Recap ("FATAL EXCEPTION / STACK TRACE")

### 3.1 Server & `OfflineSim` 12-Second Circular Damage Ledger

Constants in `shared/moba/rules.js`:
```js
export const DEATH_RECAP_WINDOW_MS = 12000;
export const DEATH_RECAP_MAX_ENTRIES = 32;
export const DEATH_RECAP_TOP_SOURCES = 3;
export const DEATH_RECAP_TOP_ABILITIES = 4;
```

#### Ledger Data Structure (Memory-Only, Zero Colyseus Schema Fields)
- Attach `ch._dmgLedger = []` (circular buffer capped at `32` entries) on every champion in `TeamRoom._addChamp` / `_resetChampForMatch` (`L871`) and `OfflineSim._addChamp` (`L270`).
- Entry shape:
  ```js
  {
    ts: number,           // Date.now() (server) or this.now (OfflineSim)
    sourceId: string,     // attacker id (e.g. sessionId, 'blue_t1_mid', 'epic_deadline', 'minion_blue')
    sourceName: string,   // display name (champion name, 'Outer Tower', 'THE DEADLINE', 'Lane Minion')
    champ: string,        // champion id if attacker is champ or champ-owned pet, else ''
    entityKind: string,   // 'champ' | 'tower' | 'minion' | 'epic' | 'neutral'
    slot: string,         // 'aa' | 'q' | 'w' | 'e' | 'r' | 'p' | 'd' | 'f' | 'item' | 'tower' | 'minion' | 'epic'
    kind: string,         // 'atk' | 'skill' | 'burn' | 'bleed' | 'item' | 'tower' | 'minion' | 'epic'
    dmgType: string,      // 'physical' | 'magic' | 'true'
    amount: number,       // post-mitigation actual HP + shield damage dealt (integer >= 1)
  }
  ```

#### Damage Pipeline Instrumentation
1. **`TeamRoom._dealDamage` (`server/rooms/TeamRoom.js:2943`)**:
   - Extend options signature backwards-compatibly:
     ```js
     _dealDamage(src, t, raw, { kind = 'atk', trueDmg = false, dmgType = 'physical', slot = '', label = '' } = {})
     ```
   - **Call-site enrichment** (only where slot metadata is not already implied by `kind`):
     - `server/game/moba/SkillEngine.js:623` (`_applyHit`): already resolves `const slot = spec._slot || caster._lastCastSlot || 'q'` -> pass `slot` into all `_dealDamage` calls inside `SkillEngine.js`.
     - `server/rooms/TeamRoom.js`:
       - Auto-attacks (`kind: 'atk'`): default `slot = 'aa'`.
       - Ignite / Smite burns & casts: pass `slot: 'spell'`, `label: 'Hotfix' | 'Kill -9'`.
       - Item procs (e.g., `thorns`, `cleave`, `burn`): pass `slot: 'item'`, `label: itemName`.
       - Tower shots: `src.etype === 'struct'` -> `entityKind = 'tower'`, `slot = 'tower'`.
       - Minions / Neutrals / Epics: `src.etype === 'unit'` -> resolve `owner = src.ownerId ? this.champs.get(src.ownerId) : null`. **Pet attribution rule**: if `owner` exists, credit `sourceId = owner.id`, `sourceName = owner.name`, `champ = owner.champ`, `entityKind = 'champ'`, `slot = src.slot || 'pet'`. Otherwise group lane minions under `sourceId = 'minion_' + src.team`, `sourceName = 'Sprint Minions'`, `entityKind = 'minion'`.
     - `server/game/moba/Objects.js`, `Bleed.js`, `Batch2.js`, `Roster3.js`: pass `slot` (e.g. `'q' | 'w' | 'e' | 'r' | 'p'`) on their `_dealDamage` calls.
   - **Recording rule**: Whenever `t.etype === 'champ'` and post-mitigation `dealt > 0` (including shield absorption before HP loss, capped to `t.hp + shieldBefore` on lethal hit so overkill numbers do not distort recap %):
     - Resolve effective `dmgType = trueDmg ? 'true' : (dmgType === 'magic' ? 'magic' : 'physical')`.
     - Push entry to `t._dmgLedger`; if `t._dmgLedger.length > DEATH_RECAP_MAX_ENTRIES`, `shift()`.
2. **`OfflineSim._damage` (`src/entities/moba/OfflineSim.js:1066`)**:
   - Extend signature backwards-compatibly: `_damage(target, raw, src, byPet = false, trueDmg = false, dmgType = 'physical', meta = null)`.
   - Populate `target._dmgLedger` using the exact same helper logic (shared pure aggregator in `shared/moba/recap.js`!).

#### Shared Pure Aggregator (`shared/moba/recap.js` — new shared module)
Keeping aggregation in `shared/moba/recap.js` guarantees 100% identical payload formatting between `TeamRoom` and `OfflineSim`:
- `recordDamageLedger(ledger, entry, maxEntries = DEATH_RECAP_MAX_ENTRIES)`
- `buildDeathRecap(ledger, killer, now)`:
  1. Filter entries where `now - e.ts <= DEATH_RECAP_WINDOW_MS`.
  2. Compute `windowMs = entries.length ? Math.max(100, now - entries[0].ts) : 0`.
  3. Group by `sourceId`. Within each source, group damage lines by `(slot, label || kind, dmgType)`, summing `dmg`.
  4. Resolve human-readable ability labels from `CHAMPIONS[champ].skills[slot]?.name` (or fallback `'Basic Attack'`, `'Turret Fire'`, `'Ignite / Hotfix'`, `'Item Proc'`, `'Passive'`).
  5. Sort attackers descending by `total` damage, keeping top `DEATH_RECAP_TOP_SOURCES` (3). If `killer` is not in the top 3 (e.g. a 10 HP last-hit), replace index 2 with `killer` so the killer is ALWAYS visible with `isKiller: true`.
  6. Within each attacker, sort breakdown descending by `dmg` and keep top `DEATH_RECAP_TOP_ABILITIES` (4).
  7. Compute overall `totals: { phys, magic, trueDmg }` and `totalDmg = phys + magic + trueDmg` across ALL filtered entries (not just top 3, so percentages match total HP+shield lost).

#### Emission & Cleanup Hooks
- **Emit on death**:
  - `TeamRoom._onChampDeath(v, src, now)` (`L3381`): Immediately after `killer = this._resolveKiller(v, src, now)` and BEFORE clearing `v.damagers`, if `!v.isBot`, call `this._sendTo(v.id, 'deathRecap', buildDeathRecap(v._dmgLedger, killer, now))`.
  - `OfflineSim._kill(target, src)` (`L1254`): If `target.id === this.localId`, call `this._emit('deathRecap', buildDeathRecap(target._dmgLedger, killer, this.now))`.
- **Clear on respawn & match reset**:
  - `TeamRoom._respawn(ch, now)` (`L2161`) and `_resetChampForMatch(ch, now)` (`L871`): `ch._dmgLedger.length = 0`.
  - `OfflineSim._respawn(c)` (`L1543`): `c._dmgLedger.length = 0`.

### 3.2 Collapsible Cyber-IDE Stack Trace Card (`src/three/hud/hud.js` & `hud.css`)

- Mounted inside `.bsh-death` (`hud.js:97-105`), positioned directly below `.dh` ("You can shop while dead").
- **Pointer-Events Rule**: `.bsh-death` inherits `pointer-events: none` from `#bsh-root`; the recap container `.bsh-recap` MUST carry `.bsh-pop` (`pointer-events: auto`) so the collapse button and hover tooltips are clickable without blocking camera drags outside the card.
- **Visual Design (Cyber-IDE Theme, Zero Emojis)**:
  - **Header bar**: Vector terminal/bug icon (`hudIconHtml('stackTrace')`), monospace title `FATAL EXCEPTION // STACK TRACE`, burst summary pill (`<totalDmg> DMG in <(windowMs/1000).toFixed(1)>s`), and collapse toggle button (`[ - ]` / `[ + ]` vector chevron). Collapse state persists for the session (default: expanded on desktop, collapsed on compact viewports `< 768 px` so mobile view stays unobstructed).
  - **Damage Composition Bar**: 3-segment horizontal bar + compact numeric legend:
    - Physical: `#fb923c` (`PHYS <p>%`)
    - Magic: `#38bdf8` (`MAGIC <m>%`)
    - True: `#f8fafc` (`TRUE <t>%`)
  - **Top 3 Attacker Stack Frames** (max 3 rows, styled like monospace stack trace frames `at <Source> (<Champ>)`):
    - Left: `champCrestSvg(src.champ, 24)` (or turret/minion/epic vector SVG from `HUD_ICONS`).
    - Middle: Source name + `KILLING BLOW` crimson pill badge when `src.isKiller === true` + per-ability breakdown chips (`[Q] Null Pointer 412`, `[AA] Basic Attack 220`, `[R] Stack Overflow 580`) colored by `dmgType`.
    - Right: Total attacker damage + `%` of lethal total + mini proportional progress bar.
- **Lifecycle**: Automatically clears cached recap when `me.dead` transitions `true -> false` so stale stack traces never flash on subsequent deaths.

---

## 4. Feature 3 — MOBA Controls: Quick-Cast Modes, Attack-Move (`A`-Click) & Target Champions Only

### 4.1 Quick-Cast Modes (`quick` / `quick_indicator` / `normal`)

#### Data Model (`SaveManager.js`)
- Global setting: `castMode: 'quick' | 'quick_indicator' | 'normal'` (default: `'quick'`, preserving current behavior).
- Optional per-slot override map: `slotCastModes: { q?: Mode, w?: Mode, e?: Mode, r?: Mode, d?: Mode, f?: Mode }`. Effective mode for any slot `s` is `slotCastModes[s] || castMode`.

#### Input State Machine (`src/three/core/Input.js` & `src/three/core/aim.js`)
Maintain `let armed = null;` (`{ slot, kind: 'skill' | 'spell', mode: 'quick_indicator' | 'normal', keyCode }`) alongside existing `held` (`hold`/`drag` skills):

| Mode | On Keydown (`Q/W/E/R/D/F`) | While Active | On Keyup | On Left-Click | On Right-Click or `Escape` |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `quick` | Immediately calls `tryCast(slot)` / `castSpell(slot)` toward live cursor world pos (current behavior) | -- | Releases `hold`/`drag` skills as today | Standard | Standard |
| `quick_indicator` | Sets `armed = { slot, kind, mode: 'quick_indicator' }`; `aim.js` renders live targeting preview following cursor; no cast sent yet | Preview tracks cursor & target highlight every frame (`updatePreview`) | Fires `tryCast(slot)` / `castSpell(slot)` at current cursor world pos and clears `armed` | Ignored (or optional confirm; keyup handles fire) | Cancels `armed = null` (does NOT issue move order on the cancelling right-click) |
| `normal` | Sets `armed = { slot, kind, mode: 'normal' }`; `aim.js` renders live targeting preview; pressing another slot switches `armed` to the new slot | Preview stays locked on screen until click or cancel | Keeps `armed` active | Fires `tryCast(slot)` / `castSpell(slot)` at clicked world pos, consumes click (no move/attack order), clears `armed` | Cancels `armed = null` (and suppresses move order on that single click) |

#### Skill-Type Exceptions & Invariants
1. **Self / Instant / Toggle / Recast skills** (`sk.type === 'self' || sk.type === 'toggle'` or active recast window where no aim vector is needed): in `quick` and `quick_indicator`, fire immediately on keydown (or show self-radius ring in `quick_indicator` if `sk.radius > 0` and fire on keyup). In `normal`, arming shows the self-radius ring (`aim.drawSelf`) and Left-Click confirms.
2. **Hold / Charge & Drag-Vector skills** (`sk.input === 'hold' || sk.input === 'drag'`): Because these kits ALREADY use keydown-to-start and keyup-to-release (`Input.js:260-306`), `quick_indicator` behaves identically to their native hold flow; in `normal` mode, keydown arms preview and Left-Mouse press+drag+release commits the hold/vector cleanly.
3. **Cooldown / Mana / CC Pre-Check**: Do NOT arm an indicator if the skill is unlearned (`lvl <= 0`), on cooldown (`cd > 0`), insufficient mana, or blocked by hard CC (`cantCast`) -- surface the existing deny feedback immediately instead of showing a misleading reticle.
4. **`aim.js` Compatibility**: `updatePreview(t, m)` (`Input.js:564-614`) already resolves any `slot` (`q/w/e/r/d/f`) into `aim.draw*` zero-allocation mesh pools. Extending `previewKey = armed ? armed.slot : (hover || ...)` requires zero new 3D geometry allocations.

### 4.2 Attack-Move (`A` + Left-Click or `Shift + Right-Click`)

#### Authoritative Order Semantics (Server & `OfflineSim` Parity)
Extend order type `'attackMove'` in both `TeamRoom._doOrder` (`L1146`) + `_champAct` (`L2092`) and `OfflineSim.receive('order')` (`L148`) + `_champTick` (`L868`):

- **Order Payload**: `{ type: 'attackMove', x: number, y: number, cursorTarget?: boolean, champsOnly?: boolean }`
  - `cursorTarget` defaults to `true` (Attack-Move on Cursor, configurable in Settings).
  - `champsOnly` reflects the player's active Target Champions Only state at issue time.
- **Server / `OfflineSim` Execution State**:
  - Store `ch.attackMove = { x: clampPos(x), y: clampPos(y), cursorTarget: !!msg.cursorTarget, champsOnly: !!msg.champsOnly }` on the champion, clear `ch.targetId = null`, and compute path/waypoint `ch.moveGoal = { x, y }`.
  - Any subsequent `'move'`, `'attack'`, `'stop'`, recall, or non-auto cast that sets a new order clears `ch.attackMove = null`.
  - Inside `_champAct` / `_champTick` when `ch.attackMove` is set:
    1. **Acquire Enemy Target**: Search visible (`canSee(ch.team, e, now)`) enemy entities within `ch.range + e.radius + ATTACK_MOVE_LEASH_PAD` (`80 px`, or if `cursorTarget`, also scan within `260 px` of `(am.x, am.y)` when champion is within `ch.range + 260 px` of destination):
       - Eligible entities: enemy champions; and if `!am.champsOnly`, also enemy lane minions, enemy turrets/inhibitors/core (if not invulnerable), enemy wards, and aggroed/in-range neutrals/epics.
       - **Priority Sorting**:
         - If `am.cursorTarget === true`: pick eligible enemy within `ch.range + e.radius` minimizing `dist(e, am.x, am.y)`; if none in auto-attack range, check if any eligible enemy is within `260 px` of `(am.x, am.y)` and walk toward that target; otherwise continue walking toward `(am.x, am.y)`.
         - If `am.cursorTarget === false`: pick eligible enemy within `ch.range + e.radius` minimizing `dist(e, ch.x, ch.y)`; otherwise walk toward `(am.x, am.y)`.
       - Tie-breaker at equal distance: Champions > Structures > Epics > Minions.
    2. **Engage or March**:
       - If an in-range target `e` is acquired: stop walking and execute standard auto-attack cadence against `e` (re-evaluating each tick so kiting / stepping between attacks remains responsive).
       - If no target is in range: walk toward `(am.x, am.y)`. Upon arriving within `18 px`, clear `ch.attackMove = null`.

#### Client UX (`src/three/core/Input.js` & `src/three/core/aim.js`)
1. **Arming (`KeyA` default, remappable)**:
   - Pressing `attackMove` key sets `attackMoveArmed = true`, cancels any armed skill, renders player's live auto-attack range ring (`aim.drawSelf(pos, m.range, 0xff5e5e, 0.9)`) and switches canvas cursor class to `.bsh-cur-amove` (crisp crimson SVG reticle via CSS data-URI SVG).
   - Left-Click at `(wx, wy)`:
     - Sends `{ type: 'attackMove', x: Math.round(wx), y: Math.round(wy), cursorTarget: settings.attackMoveCursor, champsOnly: targetChampsActive }`.
     - Spawns crimson ground chevron click-marker (`fx.clickMark(wx, wy, 0xff5e5e)`) instead of standard green move-marker.
     - Clears `attackMoveArmed = false`.
   - Right-Click or `Escape`: cancels `attackMoveArmed = false` without issuing a conflicting order.
2. **Instant `Shift + Right-Click`**:
   - Bypasses arming; immediately issues `{ type: 'attackMove', x, y, cursorTarget, champsOnly }` with crimson ground marker.
3. **Client Movement Prediction**:
   - Feed `attackMove` destination into `predictMove(wx, wy)` ONLY while no enemy is currently inside `m.range`, preventing rubber-banding when immediately stopping to fire.

### 4.3 Target Champions Only (`Backquote` / `~`)

- **Trigger Modes** (configurable in Settings: `targetChampsMode: 'hold' | 'toggle'`, default `'hold'`):
  - **Hold**: Active while `keybinds.targetChamps` (default `Backquote`) is depressed; resets to `false` on `blur` / `visibilitychange`.
  - **Toggle**: Pressing `keybinds.targetChamps` flips `targetChampsActive = !targetChampsActive`.
- **Filtering Contract in `src/three/core/Input.js`**:
  - `pickUnit(wx, wy)`: when `targetChampsActive` is true, ignore minions, neutrals, wards, and structures; return only enemy champions.
  - Right-click enemy target acquisition, `Space` (`attackNearest`), and `aimFor` unit-targeted skills (`sk.type === 'target'`): strictly filter candidate list to enemy champions.
  - `attackMove` order: forwards `champsOnly: targetChampsActive` so authoritative auto-acquisition matches client intent.
- **Visual Cue**:
  - Adds `.bsh-cur-champonly` class to renderer container (renders crimson-ringed target cursor SVG).
  - Lights up a compact vector crosshair pill `[CHAMP ONLY]` in the bottom HUD status cluster (`hud.js`, zero emojis) while active.

### 4.4 Touch Controls Non-Regression Contract
- All touch handlers (`beginAim`, `moveAim`, `endAim`, touch cast buttons, virtual joystick in `extras.js:320-372` and `Input.js:339-363`) continue to pass `viaButton = true` and ignore `castMode`, `attackMoveArmed`, and `targetChampsActive`.

---

## 5. Feature 4 — Post-Match Damage Charts & Extended Scoreboard

### 5.1 Lightweight Match-Stat Accumulators (Zero Schema Bloat)

Attach `ch._stats` on every champion record (humans and bots alike) at creation and reset in `TeamRoom._addChamp` / `_resetChampForMatch` (`L871`) and `OfflineSim._addChamp` (`L270`):

```js
ch._stats = {
  dmgChamps: 0,    // post-mitigation damage dealt to enemy champions
  dmgStructs: 0,   // post-mitigation damage dealt to enemy towers / inhibitors / core
  dmgTaken: 0,     // post-mitigation damage received (HP loss + absorbed shield)
  healShield: 0,   // effective HP healed (capped to missing HP) + shields granted to self & allies
  wardsPlaced: 0,  // total CCTV wards deployed
  ccMs: 0,         // total crowd-control duration (ms) applied to enemy champions
};
```

#### Exact Instrumentation Hook Points

| Metric | `TeamRoom.js` Hook | `OfflineSim.js` Hook | Attribution Rules |
| :--- | :--- | :--- | :--- |
| `dmgChamps` | `_dealDamage` (`L2943`) | `_damage` (`L1066`) | Resolve `attacker = src.ownerId ? champs.get(src.ownerId) : src`. If `attacker.etype === 'champ' && t.etype === 'champ' && attacker.team !== t.team`, add `Math.round(dealt)` |
| `dmgStructs` | `_dealDamage` (`L2943`) | `_damage` (`L1066`) | Same `attacker` resolution; if `t.etype === 'struct' && attacker.team !== t.team`, add `Math.round(dealt)` |
| `dmgTaken` | `_dealDamage` (`L2943`) | `_damage` (`L1066`) | If `t.etype === 'champ'` and `dealt > 0`, add `Math.round(dealt)` (includes damage absorbed by shields so tanks/enchanters get fair credit) |
| `healShield` | `_heal(ch, amount, caster = null)` (`L3149`) & `_addShield(ch, amount, until, caster = null)` (`L3154`) | `_heal` / shield grant sites | Credit `caster || ch`: for `_heal`, add `Math.round(actualHpRestored)` (excluding fountain regen ticks to prevent stat inflation!); for `_addShield`, add `Math.round(amount)` |
| `wardsPlaced` | `_doWard` (`L3309`) after successful spawn | `_placeWard` (`L1496`) after successful spawn | Increment `ch._stats.wardsPlaced += 1` |
| `ccMs` | `server/game/moba/Cc.js` (`apply` method) | `_ccApply` (`L1681`) | If `src` resolves to a champion and target `e` is an enemy champion (`src.team !== e.team`), add `Math.round(effectiveDurationMs)` (post-tenacity, excluding immune/spellshielded blocks) |

### 5.2 Delivery Protocol (`matchStats` & `statsReq`)

1. **Match End Push**:
   - In `TeamRoom._endMatch` (`L1023`): construct `this._finalStats = { final: true, ts: now, rows: [...] }` from `this.champs.values()` and call `this.broadcast('matchStats', this._finalStats)`. Also send `this._finalStats` inside `hello` / reconnect if `phase === 'ended'`.
   - In `OfflineSim._kill` (core death `L1305`) and `debug('end')`: emit `this._emit('matchStats', { final: true, ts: this.now, rows })`.
2. **Mid-Match On-Demand Pull (`statsReq`)**:
   - When the user opens the `TAB` scoreboard (`scoreboard.js`), if `now - lastReqAt >= 5000`, send `source.send('statsReq', {})`.
   - `TeamRoom` enforces per-session rate limit (`STATS_REQ_COOLDOWN_MS = 5000`), builds the lightweight array (10 rows x 6 integers ~= 600 bytes JSON) and replies `_sendTo(sid, 'matchStats', { final: false, ts: now, rows })`.
   - `OfflineSim.receive('statsReq')` responds immediately with the same payload.
   - **No Fog-of-War Leak**: `matchStats` only exposes cumulative match counters (same visibility tier as KDA/CS already visible on `TAB`).

### 5.3 Post-Match Horizontal Bar Charts (`src/three/hud/endscreen.js`)

Upgrade the existing end-screen modal (`endscreen.js:1-205`) with a clean two-tab view selector (using vector icons only):
- **Tab 1: `SUMMARY`** (existing MVP card, rank delta, K/D/A/CS/Gold/Items scoreboard — stripped of all emojis per Section 6).
- **Tab 2: `TELEMETRY CHARTS`** (Programmer-Office label: `SPRINT TELEMETRY // DAMAGE & UTILITY`):
  - **Metric Selector Pills**:
    1. `Damage to Champions` (`dmgChamps`, default active)
    2. `Damage to Structures` (`dmgStructs`)
    3. `Damage Taken` (`dmgTaken`)
    4. `Healing & Shielding` (`healShield`)
    5. `CC Applied (s)` (`ccMs / 1000`)
    6. `CCTV Wards` (`wardsPlaced`)
  - **Chart Layout**: Two side-by-side or stacked team columns (`Startup` Blue `#38bdf8` bars vs `Enterprise` Red `#f87171` bars), sorted descending by active metric within each team.
  - Each row shows: `champCrestSvg`, player name (bold + `YOU` badge for local player), horizontal bar scaled to `max(1, globalMaxForMetric)` with crisp CSS transition, and right-aligned formatted integer (`14,820` or `18.4s`).
  - **Team Total Footer**: Displays combined Blue vs Red total bar (`62% vs 38%`) for instant post-match readability.
- **Data Cache**: `endscreen.js` subscribes to `source.on('matchStats', ...)` at mount time and caches the latest payload so charts are ready immediately when the 1.8 s end-screen delay finishes.

### 5.4 Extended Live Scoreboard (`src/three/hud/scoreboard.js`)

- Add two compact right-aligned columns to each team row when `matchStats` cache is populated:
  - `DMG`: formatted compact integer (`12.4k` or `840`) from `dmgChamps`, header icon `statIconHtml('ad')`.
  - `WARDS`: integer from `wardsPlaced`, header icon `hudIconHtml('ward')`.
- Keep total row width compatible with `1280x720` and smaller screens by tightening padding and omitting the `WARDS` column below `900 px` viewport width via responsive CSS.
- Trigger `source.send('statsReq', {})` on `setOpen(true)` (throttled client-side to 5 s to match server limit).

---

## 6. Feature 5 — In-Match Settings Panel & Complete Zero-Emoji HUD Audit Cleanup

### 6.1 Persisted Settings Schema (`src/core/SaveManager.js`)

Respecting the strict `SaveManager.js` migration rule (L4-5: **ONLY ADD keys**, never rename `muted`, every new key has a default on read), extend `SETTINGS_DEFAULTS` (`SaveManager.js:17`):

```js
export const DEFAULT_KEYBINDS = {
  q: 'KeyQ',
  w: 'KeyW',
  e: 'KeyE',
  r: 'KeyR',
  d: 'KeyD',
  f: 'KeyF',
  attackMove: 'KeyA',
  recall: 'KeyB',
  ping: 'KeyG',
  shop: 'KeyP',
  attackNearest: 'Space',
  camLock: 'KeyY',
  targetChamps: 'Backquote',
  stop: 'KeyS',
  info: 'KeyC',
  itemActive: 'Digit1',
  ward: 'Digit4',
};

const SETTINGS_DEFAULTS = {
  // Existing keys (preserved intact)
  volume: 0.8,
  shake: true,
  flashes: true,
  // Audio buses (0.0 .. 1.0)
  volSfx: 1.0,
  volMusic: 0.6,
  volAnnouncer: 1.0,
  // Camera
  camEdgeSpeed: 1.0,          // 0.4 .. 2.0 multiplier on EDGE_SPEED (1500)
  camLock: true,              // synced with legacy bs.3d.camLock on first load
  // MOBA Controls
  castMode: 'quick',          // 'quick' | 'quick_indicator' | 'normal'
  slotCastModes: {},          // optional overrides { q?, w?, e?, r?, d?, f? }
  attackMoveCursor: true,     // true = prioritize nearest enemy to cursor
  targetChampsMode: 'hold',   // 'hold' | 'toggle'
  keybinds: { ...DEFAULT_KEYBINDS },
  // Graphics & Accessibility
  quality: 'high',            // 'low' | 'med' | 'high'
  reducedMotion: false,       // disables camera shake + lowers flash/bloom burst intensity
};
```

- Add helper `SaveManager.getKeybinds()` returning `{ ...DEFAULT_KEYBINDS, ...(s.keybinds || {}) }` and `SaveManager.resetKeybinds()` so missing keys from older saves always populate cleanly.
- Add lightweight event subscriber `SaveManager.onSettingsChange(fn)` (returning unsubscribe fn) so live subsystems (`AudioManager`, `Camera`, `Input`, `Quality`, `Renderer`) react immediately when sliders or keybinds change mid-match without reloading.

### 6.2 Audio Bus Mixer (`src/core/AudioSynth.js` & `src/core/AudioManager.js`)

Currently `AudioSynth.js` routes all voices into a single `this.masterGain`. Upgrade to a 3-bus hierarchy feeding `masterGain`:
- `sfxGain` -> `masterGain`: auto-attacks, skill hits, footsteps, UI clicks, shop buys, recalls, deaths.
- `musicGain` -> `masterGain`: ambient office loops / future BGM tracks (wired and live-adjustable immediately).
- `announcerGain` -> `masterGain`: `paChime`, `alarm`, `victory`, `failure`, `combo`, `towerDown`, `teamDeath(true)`, `levelUp`, `ping`.
- Add `AudioManager.setBusVolume(bus, v)` (`'master' | 'sfx' | 'music' | 'announcer'`) and initialize all four gains from `SaveManager.getSettings()` on startup.

### 6.3 Upgraded In-Match Pause & Settings Modal (`src/three/hud/extras.js`)

Replace the minimal 4-button pause menu (`extras.js:138-156`) with a tabbed Cyber-IDE Pause & Settings modal (opened via `Escape` or top-right vector gear/pause button, with `Resume Match`, `Surrender Vote`, and `Leave Match` actions anchored in the modal footer):

| Tab | Controls Included | Live Wiring |
| :--- | :--- | :--- |
| **Audio** | Mute All toggle; 4 range sliders (0-100%) with numeric readouts: `Master`, `SFX`, `Music`, `Announcer` | `AudioManager.setMuted` / `setBusVolume` + `SaveManager.setSettings` |
| **Camera** | Camera Lock Mode (`Locked` / `Unlocked`); Edge-Pan Speed slider (`40%` - `200%`, step `10%`); Screen Shake toggle | `Camera.setLocked`, `Camera.setEdgeSpeedMul(v)` (multiplies `EDGE_SPEED` at `Camera.js:21`), `Camera.setShake(bool)` |
| **Controls** | Global Cast Mode segmented control (`Quick` / `Quick + Indicator` / `Normal`); collapsible per-slot cast mode matrix (`Q/W/E/R/D/F` inheriting Global or overridden); `Attack-Move on Cursor` checkbox; `Target Champions Only` mode (`Hold` / `Toggle`) | `Input.applySettings(s)` + `SaveManager.setSettings` |
| **Keybinds** | Interactive rebind grid for `Q, W, E, R, D, F, Attack-Move (A), Recall (B), Ping Wheel (G), Shop (P), Attack Nearest (Space), Camera Lock (Y), Target Champs (~), Stop (S), Info (C), Active Item (1), Ward (4)` + `Reset Defaults` button | Captures `e.code` on click; **Conflict Resolution**: if the newly pressed key is already bound to another action, swap the two bindings atomically (never leave an action unbound!) and show inline highlight; forbids binding `Escape`, `Tab`, `Enter`, or `F1-F12` |
| **Graphics** | Quality preset selector (`Low` / `Medium` / `High`); `Reduced Motion` toggle; `Screen Flashes` toggle | Calls `Quality.setPreset(q)` (`src/three/core/Quality.js`), `Camera.setReducedMotion(bool)`, and `Renderer.fxDebug.setReducedMotion(bool)` |

### 6.4 Complete Zero-Emoji HUD Audit & Migration Inventory

All files below were audited mechanically on disk (`[\U0001F000-\U0001FFFF\u2300-\u27BF\u2B00-\u2BFF\uFE0F]` plus `\u{...}` escapes). Files already verified at **0 emojis**: `hud.js`, `minimap.js`, `shop.js`, `champselect.js`, `nameplates.js`.

#### New Vector Icons to Add to `HUD_ICONS` (`src/three/hud/shop.js`)
Extend `HUD_ICONS` with 35 stroke-based 16x16/24x24 SVGs (`viewBox="0 0 24 24"`, `currentColor` stroke, zero emojis):
`pause`, `play`, `door`, `close`, `check`, `chat`, `menu`, `flag`, `trophy`, `chart`, `medal`, `rankUp`, `rankDown`, `star`, `starFilled`, `clipboard`, `sparkle`, `bot`, `bug`, `chair`, `tower`, `sliders`, `keyboard`, `camera`, `stackTrace`, `spectate`, `pingDefault`, `pingDanger`, `pingMissing`, `pingOmw`, `pingAssist`, `stun`, `silence`, `retreat`, `swap`.

#### Mandatory Scope — File-by-File Replacement Inventory (122 Total Occurrences Across 5 Core Files)

| File | Verified Count | Exact Lines & Legacy Codepoints | Target Replacement |
| :--- | :---: | :--- | :--- |
| `src/three/hud/extras.js` | **36 raw chars** across 30 lines (+ dynamic `.emoji` / `.icon`) | L64, L149 (`U+1F512`/`U+1F513`); L71, L150 (`U+1F507`/`U+1F50A`); L141 (`U+23F8`); L152 (`U+25B6`); L153 (`U+1F6AA`); L166 (`U+2728`); L203 (`U+2715`); L218, L219 (`U+1F6D2`); L246-255 (`U+2764+FE0F`, `U+1F4A7`, `U+2694`, `U+2726`, `U+1F6E1`, `U+26A1`, `U+23F1`, `U+1FA78`, `U+1F3AF`, `U+1F45F`); L262 (`U+1F512`); L266-268 (`U+2694`, `U+1F49A`, `U+1F6E1`); L298, L313 (`U+1F6D2`, `U+1FA99`); L344 (`U+1F4AC`); L350 (`U+2630`); L355 (`U+2694`); dynamic `d.emoji` (L228, L230), `s.icon` (L270, L389-400), `sp.icon` (L283, L409), `it.emoji` (L310, L313) | Replace lock/mute/pause/play/door/close/chat/menu/shop/sparkle with `hudIconHtml(...)`; replace info-modal stat icons (L246-255) with `statIconHtml('hp'|'mp'|'ad'|'ap'|'ar'|'as'|'cdr'|'ls'|'crit'|'ms')`; replace champion/spell/skill icons with `champCrestSvg`, `spellIconHtml`, `skillFallbackSvg`; **delete dead legacy `'shop'` branch (`L296-316`)** superseded by `shop.js` |
| `src/three/hud/endscreen.js` | **41 raw chars** across 28 lines (+ dynamic `.emoji`) | L54 (`U+1F3C6`, `U+1F480`), L60 (`U+1F41E`, `U+2694`) [clipboard share string]; L77, L79, L80 (`U+1F4CB`, `U+2713`); L108, L155 (`U+2B50`); L110, L111 (`U+2694`); L113, L173, L178 (`U+1F41E`); L114, L156 (`U+1F6E1`); L116 (`U+1F3AF`); L117 (`U+1FA91`); L122 (`U+1F916`); L125 (`U+1F4C8`); L127 (`U+2705`); L128 (`U+1F389`); L147-149 (`U+1F396`/`U+2B06`/`U+2B07` + `FE0F`); L152, L155, L156 (`U+2605`); L154 (`U+1F3C6`); L162 (`U+1F680+FE0F`); L164 (`U+1F3F3`); L173 (`U+1FA99`); L180 (`U+25B6`, `U+1F4CB`); dynamic `champ.emoji`, `TEAM_INFO.*.emoji`, `h.emoji`, `ITEMS[x].emoji` | `resultText(p)` plain-text clipboard string uses clean ASCII tags (`[VICTORY]` / `[DEFEAT]`, `[Startup]` / `[Enterprise]`, `Bug Smash 5v5`); replace all DOM icons with `hudIconHtml('trophy'|'skull'|'clipboard'|'check'|'star'|'shield'|'target'|'chair'|'bot'|'chart'|'medal'|'rankUp'|'rankDown'|'flag'|'bug'|'gold'|'play')`, `teamIconHtml`, `champCrestSvg`, and `itemIconHtml` |
| `src/three/hud/feed.js` | **18 raw chars** across 13 lines | L8-9, L114, L121-122, L156, L164 (`U+1F3F3` surrender flag); L37 (`U+1F916` bot tag); L110, L131, L134 (`U+2714`/`U+2716` vote pips); L161 (`U+1F519` rollback); L162 (`U+1F629` morale) | Strip emojis from `VOTE_DENY` strings (L8-9) and plain text; render vote button, vote card header, yes/no pips, rollback icon, and bot chat badge via `hudIconHtml('flag'|'bot'|'check'|'close'|'swap')`; upgrade `toast(msg, color, iconKey?)` to accept an optional vector `iconKey` rendered via `hudIconHtml` |
| `src/three/hud/scoreboard.js` | **12 raw chars** across 9 lines (+ dynamic `.icon` / `.emoji`) | L49 (`U+1F680`), L50 (`U+1F3E2`); L63 (`U+2605`); L74, L109 (`U+1F916`); L78, L88, L109 (`U+1F480`); L88 (`U+1F41E`); L97 (`U+1F3F0`, `U+1FA99`); L105 (`U+2694`); dynamic `SPELLS[sid].icon` (L76), `AUGMENTS[a].icon` (L77), `ITEMS[x].emoji` (L85), `d.emoji` (L88), `info.emoji` (L97/L104/L106) | Replace team emblems with `teamIconHtml(team)`, champion avatars with `champCrestSvg(champ, 22)`, summoner spells with `spellIconHtml(sid, 14)`, items with `itemIconHtml(id, 18)`, augments with `hudIconHtml('sparkle')` + tier badge, and header/row indicators with `hudIconHtml('star'|'bot'|'skull'|'bug'|'tower'|'gold')` + `statIconHtml('ad')` |
| `src/three/core/Input.js` | **6 raw chars + 9 `\u{...}` escapes** across 13 lines (+ dynamic `sk.icon` / `CC_TYPES[fc].icon`) | L123 (`U+1F4AB`); L142 (`U+1F6E1+FE0F`); L242 (`\u{1F480}`); L243 (`\u{1F512}`); L249 (`\u{1F4A7}`); L250 (`\u{1F4AB}`); L257 (`\u{1F3AF}`); L273 (`\u{1F3AF}`); L275 (`\u{1F4CF}`); L311 (`U+2754`); L312 (`\u{1F480}`); L315 (`\u{1F4AB}`); L473 (`U+1F507`/`U+1F50A`); dynamic `sk.icon` (L248), `CC_TYPES[fc].icon` (L251, L317) | Strip every raw emoji and `\u{...}` escape from deny/status strings; pass structured `{ icon, text }` (e.g. `icon: 'skull' | 'lock' | 'mp' | 'stun' | 'target' | 'mute' | 'unmute'`) to `hooks.toast(...)` so `feed.js` renders crisp vector SVGs beside plain English text |

#### Recommended Phase 2 Follow-Up Audit (Not Blocking Core 5-File Scope, Flagged for Complete 3D HUD Hygiene)
- `src/three/hud/tooltip.js`: 59 raw chars across 55 lines (skill/CC/item hover tooltips).
- `src/three/hud/augments.js`: 9 raw chars across 7 lines (augment draft cards).
- `src/three/hud/target.js`: 6 raw chars across 3 lines (shield pips on selected target frame).

---

## 7. Feature 6 — Custom Room Spectator Mode

### 7.1 Server Architecture (`server/rooms/TeamRoom.js`, `server/game/moba/schema.js`, `server/index.js`)

`TeamRoom.js` ALREADY contains the core visibility infrastructure needed for zero-leak spectatorship:
- `this._views = { blue: new StateView(), red: new StateView(), all: new StateView() }` (`L201-207`)
- `_bindClient(client, team)` binds `client.view = this._views[team] || this._views.all` and `client.userData.team = team` (`L582-586`)
- `_applyVis` (`L4039`) registers every entity in `views.all`
- `_fx` (`L3875`, `L3905`) and `_flushAtk` (`L3937`) ALREADY transmit full unfiltered combat/FX batches to `_sendTeam('all', ...)`

#### Constants & Schema Changes
1. **`shared/moba/rules.js`**:
   ```js
   export const ROOM_MAX_SPECTATORS = 4;
   ```
2. **`server/game/moba/schema.js`**:
   - Append a single string field at the **END** of `TeamState` (wire-safe append, matching `relicsJson` / `augmentOfferJson`):
     ```js
     this.spectatorsJson = '[]'; // JSON array of { id: string, name: string }
     ```
   - Helper `_syncSpectators()` in `TeamRoom.js` serializes `[...this._spectators.values()].map(({ id, name }) => ({ id, name }))` into `this.state.spectatorsJson`.
3. **`server/rooms/TeamRoom.js`**:
   - **Room capacity (`onCreate` L188)**:
     ```js
     this.maxClients = custom ? (ROOM_MAX_HUMANS + ROOM_MAX_SPECTATORS) : MAX_HUMANS;
     ```
   - **Spectator registry**: `this._spectators = new Map()` (`sid -> { id, name, pub }`). Spectators NEVER enter `this.slots`, `this.champs`, `this.state.champions`, or `this.state.scores`. Therefore `humanCount()`, `_humansBySide()`, `_fillBotSlots()`, `_played`, and `_applyRanked()` stay automatically invariant with zero risk of altering 5v5 bot fill counts!
   - **Auth & Join (`onAuth` L344, `onJoin` L353)**:
     - Accept `options?.spectate === true` ONLY when `this.state.custom === true`.
     - **Phase Policy**: Spectators may join during `'room'` (and optionally `'select' | 'loading' | 'playing'` if `this.lock()` in `_startSelect` L913 is skipped for custom rooms and phase gating is enforced solely inside `onAuth` — **recommended** so friends can click `WATCH` on an in-progress custom scrim).
       - If `options?.spectate === true`: allow when `this.state.custom && ph !== 'ended' && this._spectators.size < ROOM_MAX_SPECTATORS`. Do NOT reject via `Presence.check` ranked lock unless already in another active room, and do NOT register as an `IN_MATCH` ranked seat.
       - If not spectating: enforce `ph === 'room' && this.humanCount() < ROOM_MAX_HUMANS` (for custom) or `ph === 'lobby'` (for quick play).
     - On spectator `onJoin`:
       - Insert into `this._spectators.set(sid, { id: sid, name, pub })`.
       - Call `this._bindClient(client, 'all')`.
       - If `ph === 'room' && !this.state.hostId`: assign `this.state.hostId = sid`.
       - Call `_syncSpectators()`, `_updateMetadata()`, and send `welcome` with `{ sid, team: 'all', champ: '', custom: true, spectator: true }`.
       - Emit feed line: `<name> joined as Spectator`.
   - **Seat Switching (`_doSide` L621)**:
     - Extend accepted `msg.team` values to `'blue' | 'red' | 'spectate'`.
     - **Player -> Spectator** (`sl` exists, `msg.team === 'spectate'`):
       - Reject if `this._spectators.size >= ROOM_MAX_SPECTATORS`.
       - Preserve `name` and `pub`, call `this._removeSlot(sid)`, insert into `this._spectators`, call `this._bindClient(client, 'all')`, send updated `welcome` (`{ spectator: true, team: 'all' }`), `_syncSpectators()`, `_updateMetadata()`.
     - **Spectator -> Player** (`this._spectators.has(sid)`, `msg.team === 'blue' || msg.team === 'red'`):
       - Reject if `this._humansBySide()[msg.team] >= TEAM_SIZE` or `this.humanCount() >= ROOM_MAX_HUMANS`.
       - Remove from `this._spectators`, create new draft slot via `this._newSlot(sid, { team: msg.team, name, isBot: false, role: 'mid', spells: DEFAULT_SPELLS })`, call `this._bindClient(client, msg.team)`, send updated `welcome` (`{ spectator: false, team: msg.team }`), `_syncSpectators()`, `_updateMetadata()`.
   - **Host-as-Spectator & Start Condition (`_doStartNow` L589, `_handOffHost` L663)**:
     - Allow a spectator who is `hostId` to launch the match:
       ```js
       if (st.phase !== 'room' || sid !== st.hostId) return false;
       if (!this.slots.has(sid) && !this._spectators.has(sid)) return false;
       if (this.humanCount() < 1 && this._spectators.size < 1) return false;
       ```
       This cleanly supports both human scrims with a caster host and 10-bot showcase matches watched by a host spectator!
     - `_handOffHost(sid)`: prefer next human in `this._members()`, falling back to first entry in `this._spectators` if no human players remain.
   - **Leave & Abandon Isolation (`onLeave` L405, `_tickAbandon`)**:
     - If `this._spectators.has(sid)` on `onLeave`: delete immediately from `this._spectators`, delete `_lastChatAt`/`_lastSideAt`/`_lastStatsReqAt`/`_pubs`, call `_syncSpectators()`, `_handOffHost(sid)` if `phase === 'room'`, `_updateMetadata()`, and `return` BEFORE `hold` / reconnect / bot-takeover logic.
     - In `_tickAbandon`: treat room as occupied whenever `this.clients.length > 0` (i.e. at least one connected human player OR spectator), preventing premature match shutdown while spectators are actively watching a bot match.
   - **Anti-Ghosting Chat Policy (`_onChat` L1788)**:
     - During `'room'` and `'ended'`: spectator chat broadcasts to everyone with `{ sid, name, text, spectator: true }`.
     - During `'select'`, `'loading'`, and `'playing'`: spectator chat is strictly routed via `this._sendTeam('all', 'chat', { sid, name, text, spectator: true })` (spectator-only channel) so spectators cannot leak fog-of-war intel to live players.
   - **Metadata & Room Browser (`_updateMetadata` L853, `server/index.js:86-96`)**:
     - Include `spectators: this._spectators.size` and `maxSpectators: ROOM_MAX_SPECTATORS` in `this.setMetadata(...)` and `/api/team/rooms` response payload.

### 7.2 Custom Room UI (`src/three/screens/select.js` & `src/scenes/TeamCustomScene.js`)

1. **3D Custom Room (`src/three/screens/select.js` `showCustom`)**:
   - Add a `SPECTATE (N/4)` button in the side-switch bar alongside `JOIN STARTUP` and `JOIN ENTERPRISE` (sending `room.send('side', { team: 'spectate' })`), disabled when `spectators.length >= ROOM_MAX_SPECTATORS` and highlighted active when `meIsSpectator`.
   - Render a compact **Spectator Strip** below the 5v5 roster grid listing connected spectators parsed from `state.spectatorsJson` with `hudIconHtml('spectate')` icon and host crown badge if a spectator is host.
   - In the Custom Room Browser list, show `WATCH (N/4)` button when `r.spectators < r.maxSpectators` (joins with `{ custom: true, spectate: true }`).
2. **2D Phaser Custom Room (`src/scenes/TeamCustomScene.js`)**:
   - Mirror the `SPECTATE (N/4)` toggle button and spectator names row so 2D and 3D custom room lobbies stay at parity.
3. **Champion Select (`src/three/hud/champselect.js`)**:
   - When `meRow(s)` is null (spectator): hide the bottom champion picker dock, summoner spell bar, and `LOCK IN` button; render both teams' 5 draft rows symmetrically with a top `SPECTATOR VIEW // LIVE DRAFT` pill (`hudIconHtml('spectate')`).

### 7.3 Spectator HUD, Minimap & Camera Controls (`src/three/hud/spectator.js`, `hud.js`, `Camera.js`, `Input.js`, `minimap.js`, `endscreen.js`)

1. **HUD Switching (`src/three/hud/hud.js`)**:
   - `panel.hidden = !me` (`L838`) already hides the local player's skill/item deck when `me` is null.
   - When `source.isSpectator` (from `welcome.spectator` or `myTeam === 'all'`), mount `createSpectatorHud(root, source, { camera, minimap })` from new module `src/three/hud/spectator.js`.
   - Hide player-only UI: recall button, shop hotkey, ward/active tooltips, death overlay, surrender vote action buttons (still display vote progress banner read-only if a team votes).
2. **Dual-Team Spectator Overlay (`src/three/hud/spectator.js`)**:
   - **Enhanced Top Scoreboard Bar**: Team Gold totals (computed from synced champion gold + item value or live `score` kills/towers), Tower counts, Kill counts, Epic spawn timers (Golden Bug & THE DEADLINE), and active team buff badges for BOTH Blue and Red.
   - **Left Sidebar (Startup / Blue 1-5)** & **Right Sidebar (Enterprise / Red 6-0)**:
     - 5 compact champion cards per side ordered deterministically by `slot` index (`0..4`).
     - Each card displays: hotkey badge (`1..5` / `6..0`), `champCrestSvg`, Level badge, live HP bar + MP bar, K/D/A + CS, Ult-ready green pip (`cdR <= 0 && level >= 6`), active respawn countdown if dead, and highlight border when currently followed by camera.
     - Clicking any card calls `camera.setFollowId(c.id)`.
   - **Bottom-Center Compact Caster Bar**: Follow indicator (`FOLLOWING: <Name>` or `FREE CAMERA`), `[FREE CAM (SPACE)]` toggle button, `[SCOREBOARD (TAB)]` button, `[CHAT: SPEC ONLY]` badge, and `[SETTINGS (ESC)]` button — all SVG icons, zero emojis.
3. **Spectator Camera (`src/three/core/Camera.js`)**:
   - Add `setFollowId(id)` (`string | null`) and `getFollowId()`.
   - Update `followPoint()` (`Camera.js:116-123`): when `followId` is non-null, look up `st.champions.get(followId)` and return its live `(x, y)` (falling back gracefully to last known position if momentarily dead).
   - Edge-panning or middle-mouse drag automatically releases `followId = null` and enters free-cam seamlessly.
4. **Spectator Hotkeys (`src/three/core/Input.js`)**:
   - When `isSpectator === true`: disable all movement/attack/cast/shop/recall/ping-send inputs and bind:
     - `Digit1` - `Digit5`: Follow Blue champion 1..5 (re-pressing already-followed slot snaps camera cleanly).
     - `Digit6` - `Digit9`, `Digit0`: Follow Red champion 1..5.
     - `KeyQ`, `KeyW`, `KeyE`, `KeyR`, `KeyT`: Optional alternate quick-select for Red 1..5 (for ergonomic one-hand casting alongside `1-5`).
     - `Space`: Toggle Free-Cam (`followId = null`, `locked = false`) vs re-lock last followed champion.
     - `Tab`: Hold to view extended scoreboard (works identically to players via `statsReq`).
     - `Escape`: Open Pause/Settings modal.
     - Left-click / drag on Minimap: Pan free camera to world point (and release `followId`).
5. **Minimap Dual Vision (`src/three/hud/minimap.js`)**:
   - When `myTeam === 'all'`, draw CCTV ward sight circles for BOTH teams (`#38bdf8` translucent rings for Blue wards, `#f87171` translucent rings for Red wards) and render all 10 champions, all jungle camps, and both teams' pings with team-colored outer rings.
6. **Neutral End Screen (`src/three/hud/endscreen.js`)**:
   - When `!me` (spectator): display neutral banner `<WinnerTeam> DEPLOYED TO PRODUCTION` (blue/red accent), skip `recordProgress()` (never modifies spectator's local win/loss career stats or rank), and enable both `SUMMARY` and `TELEMETRY CHARTS` tabs.

---

## 8. `TeamRoom` / `OfflineSim` Parity Matrix

| Capability | Online (`server/rooms/TeamRoom.js`) | Offline (`src/entities/moba/OfflineSim.js`) | Shared Contract / Notes |
| :--- | :--- | :--- | :--- |
| Tactical Ping (`ping` C->S / S->C) | Validated, team-only + `'all'` broadcast, token bucket (4/6s + 1.5s lockout), bush target filter | Identical validation, token bucket, emits `'ping'` to local client | Constants in `shared/moba/rules.js` |
| Bot Ping Reactions | `MobaBots.onTeamPing` on `standard` / `advanced` / `expert` (10s team cooldown) | `_botThink` reads `_pingGoal` / `_pingDanger` on `standard` / `advanced` / `expert` | Same range thresholds (`1800 px` assist, `900 px` danger) and TTL (`6000 ms` / `4000 ms`) |
| Death Recap Ledger (`_dmgLedger`) | 12s / 32-entry circular buffer in `_dealDamage` (`L2943`), cleared in `_respawn` (`L2161`) & `_resetChampForMatch` (`L871`) | Identical buffer in `_damage` (`L1066`), cleared in `_respawn` (`L1543`) | Pure builder `buildDeathRecap` in `shared/moba/recap.js` |
| Death Recap Delivery (`deathRecap`) | Sent once via `_sendTo(v.id, 'deathRecap', ...)` in `_onChampDeath` (`L3381`) | Emitted via `_emit('deathRecap', ...)` in `_kill` (`L1254`) when `target.id === localId` | Identical JSON payload |
| Attack-Move Order (`order.type === 'attackMove'`) | `_doOrder` (`L1146`) + `_champAct` (`L2092`), supports `cursorTarget` & `champsOnly` | `receive('order')` (`L148`) + `_champTick` (`L868`), identical target priority & flags | Exact target priority: Champions > Structures > Epics > Minions |
| Target Champions Only (`champsOnly`) | Enforced on `attackMove` auto-acquisition; client filters unit clicks/casts | Identical enforcement in `OfflineSim` + client `Input.js` | Same flag name `champsOnly: boolean` |
| Match Stat Accumulators (`_stats`) | `dmgChamps`, `dmgStructs`, `dmgTaken`, `healShield`, `wardsPlaced`, `ccMs` tracked on `ch._stats` | Identical 6 fields tracked on `c._stats` | Fountain healing excluded from `healShield` on both |
| Match Stats Delivery (`matchStats` / `statsReq`) | Broadcast on `_endMatch` (`L1023`), cached in `_finalStats`; `statsReq` rate-limited to 5s | Emitted on core death (`L1305`) / debug end; `statsReq` answers immediately | Identical `{ final, ts, rows }` schema |
| Quick-Cast, Keybinds, Settings & Zero-Emoji HUD | Client-only (`SaveManager`, `Input`, `AudioManager`, `Camera`, `extras`, `endscreen`, `scoreboard`, `feed`) | Identical client pipeline | Works seamlessly in both online and offline matches |
| Custom Room Spectator Mode | Full implementation via `_spectators` + `_views.all` + `TeamState.spectatorsJson` | **Online Custom Room only (N/A offline)** | Intentional divergence: offline mode has no network lobby or remote players |

---

## 9. Complete File Touchpoint Inventory

### New Files (3)
| Path | Purpose |
| :--- | :--- |
| `shared/moba/recap.js` | Pure shared helpers: `recordDamageLedger` and `buildDeathRecap` used by both `TeamRoom` and `OfflineSim` |
| `src/three/hud/pingwheel.js` | Radial tactical ping wheel DOM/SVG overlay (zero emojis) |
| `src/three/hud/spectator.js` | Dual-team Spectator HUD sidebars, enhanced top bar, and caster control dock |

### Modified Files (32)
| Layer | Path | Summary of Changes |
| :--- | :--- | :--- |
| Shared | `shared/moba/rules.js` | Add `PING_KINDS`, `PING_BUCKET_MAX`, `PING_REFILL_MS`, `PING_LOCKOUT_MS`, `DEATH_RECAP_*`, `STATS_REQ_COOLDOWN_MS`, `ROOM_MAX_SPECTATORS` |
| Server | `server/game/moba/schema.js` | Append `spectatorsJson = '[]'` at end of `TeamState` |
| Server | `server/index.js` | Expose `spectators` and `maxSpectators` in `/api/team/rooms` |
| Server | `server/rooms/TeamRoom.js` | `ping` handler + token bucket; `_dealDamage`/`_heal`/`_addShield`/`_doWard` ledger + stat tracking; `deathRecap` on death; `matchStats` / `statsReq`; `attackMove` order; `_spectators` lifecycle, `_doSide('spectate')`, anti-ghosting chat, host-as-spectator, abandon check |
| Server | `server/game/moba/SkillEngine.js` | Pass resolved `slot` into `_dealDamage` calls |
| Server | `server/game/moba/Cc.js` | Credit `src._stats.ccMs` on applied enemy-champion CC |
| Server | `server/game/moba/MobaBots.js` | Add `onTeamPing` reaction on `standard`/`advanced`/`expert` tiers |
| Server | `server/game/moba/Objects.js`, `Bleed.js`, `Batch2.js`, `Roster3.js` | Pass `slot` metadata into `_dealDamage` calls |
| Offline Sim | `src/entities/moba/OfflineSim.js` | Parity for `ping` + token bucket + bot reactions, `_dmgLedger` + `deathRecap`, `attackMove` order + `champsOnly`, `_stats` accumulators + `matchStats`/`statsReq` |
| Core | `src/core/SaveManager.js` | Extend `SETTINGS_DEFAULTS` + `DEFAULT_KEYBINDS` + `getKeybinds` / `resetKeybinds` / `onSettingsChange` |
| Core | `src/core/AudioSynth.js` | Add `sfxGain`, `musicGain`, `announcerGain` bus nodes feeding `masterGain` |
| Core | `src/core/AudioManager.js` | Add `setBusVolume`, route voices to buses, add 5 distinct ping synth signatures |
| Transport | `src/three/core/SimSource.js`, `src/three/net/room.js`, `src/scenes/TeamModeScene.js` | Register `'ping'`, `'deathRecap'`, `'matchStats'` in all 3 allowlists; expose `isSpectator` on `SimSource` |
| 3D Core | `src/three/core/Camera.js` | Add `setFollowId(id)`, `setEdgeSpeedMul(v)`, `setShake(bool)` |
| 3D Core | `src/three/core/Input.js` | Ping wheel gesture, `quick`/`quick_indicator`/`normal` cast modes, `A`-click & `Shift+RMB` attack-move, `Backquote` target-champs-only, remappable keybinds, spectator hotkeys, zero-emoji toasts |
| 3D FX | `src/three/fx/router.js` | 5 distinct pooled 3D ping beacons with vector glyph billboards + red attack-move click marker |
| 3D HUD | `src/three/hud/shop.js` | Extend `HUD_ICONS` with 35 new vector SVGs |
| 3D HUD | `src/three/hud/hud.js`, `src/three/hud/hud.css` | Mount `pingwheel.js`, `spectator.js`, collapsible Cyber-IDE Death Recap card inside `.bsh-death`, `CHAMP ONLY` indicator pill, cursor classes |
| 3D HUD | `src/three/hud/extras.js` | Tabbed Pause/Settings modal (Audio, Camera, Controls, Keybinds, Graphics) + full zero-emoji migration (36 chars) + delete dead legacy shop branch |
| 3D HUD | `src/three/hud/endscreen.js` | Tabbed `SUMMARY` / `TELEMETRY CHARTS` horizontal bar charts, neutral spectator banner, full zero-emoji migration (41 chars) |
| 3D HUD | `src/three/hud/scoreboard.js` | Add `DMG` & `WARDS` columns fed by `statsReq`/`matchStats`, full zero-emoji migration (12 chars) |
| 3D HUD | `src/three/hud/feed.js` | Tactical ping chat log lines, structured toast icon support, spectator `[SPEC]` chat badge, full zero-emoji migration (18 chars) |
| 3D HUD | `src/three/hud/minimap.js` | 5-kind vector ping ripples + spectator dual-team ward vision + spectator free-cam minimap click |
| Screens | `src/three/screens/select.js`, `src/three/hud/champselect.js`, `src/scenes/TeamCustomScene.js` | Custom Room `SPECTATE (0/4)` button, spectator strip, `WATCH` room action, spectator draft layout |

---

## 10. Edge Cases & Failure Modes

1. **Reconnect Mid-Match & Post-Match**:
   - A reconnecting player receives `welcome` with `spectator: false` and can immediately request `statsReq` on `TAB`. If reconnecting during `END_LINGER_MS`, server immediately sends cached `this._finalStats` so `TELEMETRY CHARTS` are populated.
   - Spectators do NOT hold reconnect seats; if a spectator drops and rejoins a custom room in progress (when `< ROOM_MAX_SPECTATORS`), they cleanly enter as a fresh spectator on `_views.all`.
2. **Fog-of-War & Information Leakage**:
   - **Pings**: Server strips `targetId`/`targetName` if `!canSee(ch.team, ent, now)`. Enemy team never receives ally pings.
   - **Death Recap**: Only sent to the slain champion (`_sendTo(v.id, ...)`), never revealing uninvolved enemies hiding in nearby bushes.
   - **Spectator Chat**: Strictly isolated to `_sendTeam('all', 'chat', ...)` during `select`/`loading`/`playing` so spectators cannot feed enemy jungle/ward positions to active players.
3. **Dead-State Interactions**:
   - Dead players CAN still send team pings (`404 Missing`, `Prod Outage`, etc.) and toggle the Death Recap stack trace card, open the Shop, open Settings, and inspect the `TAB` scoreboard.
   - Dead players CANNOT arm skills (`quick_indicator`/`normal`), arm `attackMove`, or issue movement orders; any armed state clears immediately when `me.dead` flips `true`.
4. **Keybind Conflicts & Window Blur**:
   - Rebinding a key already assigned to another action atomically swaps the two bindings so no core command is orphaned.
   - Reserved system keys (`Escape`, `Tab`, `Enter`, `F1-F12`, `MetaLeft/Right`) are rejected during keybind capture with a clear inline message.
   - On `window.blur` or `document.visibilitychange`, immediately cancel open ping wheels, clear `armed` / `attackMoveArmed`, and release hold-mode `targetChampsActive` so stuck modifier keys never occur.
5. **Kill Attribution Edge Cases in Death Recap**:
   - **Execution by Tower / Epic / Minion** (no enemy champion damage within assist window): `killer` is the tower/epic/minion (`entityKind: 'tower' | 'epic' | 'minion'`), flagged `isKiller: true` with vector icon.
   - **DoT / Pet / Echo Kills**: Pet damage resolves to the owning champion (`ownerId`); Ignite/bleed ticks aggregate under a dedicated ability line (`Hotfix Burn` / `Bleed`) rather than creating duplicate entries.
   - **Overkill Clamping**: Lethal blow damage recorded into `_dmgLedger` is clamped to remaining `hp + shield` before death so a 5000 true-damage execution against a 200 HP champion does not skew percentages to 96%.
6. **Audio Bus Mute & Browser Autoplay**:
   - Setting `Master = 0` or toggling `Mute` zeros `masterGain` regardless of child bus gains; changing individual bus sliders before first user gesture stores values cleanly and applies them as soon as `AudioContext` resumes.
7. **Low-FX & Reduced Motion Degradation**:
   - When `reducedMotion` is enabled, ping beacons skip rapid flash/scale oscillation (steady fade instead), `Camera` disables impact shake, and `endscreen` bar charts render without slide animation.
8. **Host Spectator Edge Cases**:
   - If the sole human in a Custom Room switches to Spectator and clicks `START`, `_fillBotSlots()` fills all 10 seats (`5` Blue + `5` Red) and the match plays out normally without tripping `_tickAbandon()` while the spectator remains connected. If the spectator leaves leaving `0` connected clients, Colyseus disposes the room normally.

---

## 11. Verification Checklist

### Automated Static & Regression Gates
- [ ] `npm run check` passes with zero syntax errors across all tracked files and all `server/tests/*` suites pass.
- [ ] **Zero-Emoji Mechanical Gate**: Running regex `[\U0001F000-\U0001FFFF\u2300-\u27BF\u2B00-\u2BFF\uFE0F]` and `\u\{1F` against `src/three/hud/hud.js`, `extras.js`, `endscreen.js`, `scoreboard.js`, `feed.js`, `minimap.js`, `shop.js`, `pingwheel.js`, `spectator.js`, and `src/three/core/Input.js` returns **0 matches**.
- [ ] Server unit tests added/extended under `server/tests/` verifying:
  - Ping token bucket (4 rapid pings succeed, 5th returns `{ denied: true, reason: 'rate_limit' }`, recovers after `1500 ms` lockout; enemy client receives 0 pings; spectator receives pings with `team`).
  - `buildDeathRecap` (12 s window pruning, 32-entry cap, top-3 + killer guarantee, overkill clamp, physical/magic/true percentage sum).
  - `attackMove` order (acquires nearest enemy to cursor when `cursorTarget: true`, skips minions/towers when `champsOnly: true`).
  - `_stats` accumulators & `matchStats` delivery on `_endMatch` + `statsReq` 5 s rate limit.
  - Custom Room spectator lifecycle (`side: 'spectate'`, `ROOM_MAX_SPECTATORS = 4` cap, bot fill remains 10 seats, spectator chat isolated during `'playing'`, spectator disconnect never creates a reconnect hold).
- [ ] `OfflineSim` headless smoke test confirms parity for `ping`, `deathRecap`, `attackMove`, and `matchStats`.

### Functional & UX Smoke Checks
- [ ] **Ping Wheel**: Hold `Alt + Drag` and `G + Drag` in all 4 directions (`Prod Outage`, `404 Missing`, `Deploying`, `Code Review`) plus quick-click default ping on both 3D ground and minimap; verify SVG radial wheel, 3D beacon, minimap ring, chat log, and 5 distinct audio tones.
- [ ] **Death Recap**: Die to mixed physical/magic/true damage; verify Cyber-IDE Stack Trace card appears inside death overlay, toggles collapse smoothly, shows top 3 attackers + killer badge, and clears on respawn.
- [ ] **MOBA Controls**: Switch global and per-slot cast modes (`quick` / `quick_indicator` / `normal`), verify `aim.js` preview & right-click/`Esc` cancel; verify `A` + Left-Click and `Shift` + Right-Click attack-move range ring and target acquisition; verify `Backquote` hold/toggle skips minions/towers; verify mobile touch controls remain unbroken.
- [ ] **Charts & Scoreboard**: Hold `TAB` mid-match to confirm `DMG` & `WARDS` columns populate via `statsReq`; finish match to verify `TELEMETRY CHARTS` tab switches smoothly across all 6 metrics.
- [ ] **Settings Persistence**: Adjust all 4 audio sliders, camera speed/lock, cast modes, remapped keybinds (including conflict swap), quality, and reduced motion; reload page and confirm every setting persists via `SaveManager`.
- [ ] **Spectator Mode**: Create Custom Room, toggle `SPECTATE (1/4)`, start match (both with players and 10-bot scrim), verify dual-team sidebars, `1-5` / `6-0` / `Q-T` follow hotkeys, `Space` free-cam, dual-team minimap wards, isolated spectator chat, and neutral end screen.

### Bug Smash Theme Preservation Checklist (`.agents/rules/keep-bug-theme.md`)
- [ ] Bugs bestiary (Null, Memory Leak, Race Condition, Legacy, Heisenbug, Golden Bug, THE DEADLINE) remains intact in damage recaps, minimap timers, and telemetry charts.
- [ ] Programmer-office terminology preserved across all new UX (`Prod Outage`, `404 Missing`, `Deploying`, `Code Review`, `FATAL EXCEPTION // STACK TRACE`, `SPRINT TELEMETRY`, `CCTV Wards`, `Startup` vs `Enterprise`).
- [ ] All vector placeholders and icons read unmistakably as dev/bug-smashing metaphors with zero generic emojis.
