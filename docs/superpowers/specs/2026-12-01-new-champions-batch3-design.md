# New Champions, Batch 3 of 3: EM, Cabler, Viral, Clip, Ticket, Aide

**Author:** Duke Nguyen (duc.nguyen@onethesis.com)
**Date:** 2026-12-01 · **Status:** design only (nothing implemented) · **Scope:** the six highest-cost kits of the roster expansion. Batches 1 and 2 are specified elsewhere; this file does not reuse their mechanics and does not define polymorph (batch 1 owns it).
**Normative references:** `docs/02_CHAMPIONS_AND_SKILLS.md` sections 2, 3, 8 and `shared/moba/champions.js`. Amount specs are `{ base, perLevel, ad|ap|hp }` (value = base + perLevel x (level - 1) + ratio x stat, exactly `scaledAmount` in `shared/moba/rules.js`), cooldowns in seconds, ranges in px, durations in ms, exactly as in champions.js. All numbers below go into `shared/moba/champions.js` (and `KIT_TUNING`), never into logic.
**Cross-batch decisions:** see section 10 of the batch 1 spec (reserved names, CC rules, ground deny list, implementation order). They override this file where they differ.

Status legend: 🔵 proposed.

## 0. Roster summary and CC ownership

| id | Champion | Role / Lane | Diff | Core mechanic (nobody else has it) | Cost |
| :--- | :--- | :--- | :---: | :--- | :---: |
| `em` | **EM** (Engineering Manager) | Warden / top | 2 | R builds a solid duel ring around one enemy champion, EM gets bonus stats | medium |
| `cabler` | **Cabler** (Cable Technician) | Skirmisher / jungle | 3 | Hook onto terrain and swing across walls, chain up to 3 shots | high |
| `viral` | **Viral** (Social Media Manager) | Mage / mid | 2 | R bounces between enemy champions, caster untargetable while it runs | medium |
| `clip` | **Clip** (Content Creator) | Marksman / bot | 3 | Every basic attack hops the caster in the movement direction | medium |
| `ticket` | **Ticket** (IT Helpdesk) | Catcher (support) / support | 3 | Drops a ticket; an ally clicks it to be yanked to the drop point | high |
| `aide` | **Aide** (Executive Assistant) | Enchanter (support) / support | 3 | Attaches to an ally, untargetable while attached | high |

No two new champions share a CC on the same shape (existing roster overlaps are fine, see section 9):

| Champion | CC and shape |
| :--- | :--- |
| EM | `arena` confine on a ring object (R); `disarm` on `line` (E) |
| Cabler | `root` on `projectile` (W); `slow` on self `circle` (E); `stun` on `grapple` travel (R) |
| Viral | `slow` on `projectile` (Q); `charm` on `cone` (E); untarget on self during R |
| Clip | none (soft kit by design) |
| Ticket | `pull` + `silence` on `projectile` (Q); `root` on ring `circle` (R) |
| Aide | `blind` on `projectile` (Q) |

Why the table holds: the only repeated CC is `slow` (Viral projectile, Cabler circle), always on different shapes, and `slow` is exempt in all batches; `root` (Cabler projectile, Ticket ring) likewise.

## 1. New primitives (normative, same style as doc sections 2.5 and 3.5)

Server and OfflineSim must implement every rule identically and emit the same fx fields. All damage, heal, shield and CC go through the existing room helpers. No schema change: state rides `TeamChamp.buffs` tags, existing `fx` messages, and `state.units` only where stated.

### 1.1 `arena` (EM R): duel ring
- Spec: `type:'arena', targets:'enemyChamp', range, arena{ r, thick, delay, ms, pulse{tickMs,dmg}, selfBuff{adPct,armor,mr,msPct}, breakHpPct, whiffCdPct, pushPx }`.
- On cast (normal target rules, spell shield blocks and fizzles with mana spent): lock center `C` = midpoint of EM and target at cast time, `delay` ms telegraph (fx `arena` with `delay`). At `delay` the ring forms IF the target is still alive, targetable and within `r - 30` of `C` and EM is within `r - 30`; otherwise whiff: fx `arenaEnd why:'whiff'`, mana kept spent, cooldown set to `whiffCdPct x cd`.
- Formed ring is a solid circular wall of thickness `thick` centered on `C` (`ch._arena = { oid, cx, cy, r, until, tid }`, one per caster). Only EM and the target may be inside. At formation every other unit overlapping the ring or inside it is pushed out along the normal (reuse `_pushOutObjs` semantic); afterwards a per-tick clamp (`OBJ_TICK_MS`) keeps EM and the target inside and everyone else outside. Dashes, blinks, knockbacks, pulls, grapples and charges (batch 2) stop at the ring (circle variant of `_clipObjs`). Projectiles, areas, skills and basic attacks pass through (ranged allies can still shoot in).
- EM gets `selfBuff` for `ms` (applied via `_addBuff`, tagged so it ends with the ring). Every `pulse.tickMs` the target takes `pulse.dmg` (magic, through `_dealDamage`).
- Ends early (`arenaEnd why`): `time`, `em_dead`, `target_dead`, `low_hp` (EM below `breakHpPct` maxHp: "EM called in sick"), `teleport` (target or EM moved off the ring by `rewind pos`, swap or portal; clamp is skipped for those, so Pixel Ctrl+Z and Pager Rollback free the target by design), `untarget` (target turns untargetable or stasis).
- Immunity and DR: not a hard CC (no DR chain, no `_ccImmuneUntil`), but blocked by spell shield; cleanse does nothing; Epic, structure, pet and obj targets are invalid.
- Synced: fx `arena`/`arenaEnd`/`arenaPulse`; tags `kit:arena:<partner id>` on EM and on the target while formed. Counts as 1 object toward `MAX_OBJECTS_PER_TEAM` (fx-only, no HP).
- Bots: see EM. Counterplay: dodge the 400 ms telegraph, spell shield, teleport/rewind, kill EM (he is in melee range), burst below 15% HP, allies shoot in. Never solves a fight alone (outside champions are unaffected).
- Risks: perf is one clamp per tick for 2 units plus push-out once; sync is one fx per phase. Bug risk: unit stuck on the ring edge when the ring forms on a wall (use `nearestFree` for pushes and shrink `r` by up to 25% if the center is inside terrain, else whiff).

### 1.2 `grapple` (Cabler Q, R): terrain hook and swing
- Spec: `type:'grapple', grapple{ mode:'anchor'|'champ', range, hookSpeed, swingSpeed, overshoot, crossMax, hitRadius, chain{ max, windowMs, swingMul, manaMul } , missMana, missCdMs }`, optional `dmg`, `stun`.
- `anchor` mode: server raycasts from the caster toward the aim up to `range` (step `PHASE_STEP_PX`) for the first solid surface (nav wall cell, `barrier`, barricade, arena ring excluded). No hit: fizzle, refund `missMana`, set cooldown to `missCdMs`, fx `grappleMiss`. Hit: anchor point `A` = last free sample before the solid. After `dist/hookSpeed` the caster starts the swing (`ch._grapple = { ax, ay, lx, ly, until, n }`): moves along the line start -> `A` -> landing `L` = `A` + dir x (`overshoot` + thickness crossed, capped by `crossMax`) at `swingSpeed` x `swingMul^(n-1)`. Landing uses `nearestFree` within `PHASE_LAND_SEARCH_PX` on the far side; if no free cell within `crossMax`, the caster stops at `A` (no crossing, still counts as a swing, no refund). Enemies within `hitRadius` of the path take `dmg` once per swing. Casting any skill is allowed while swinging; basic attacks are not; stun/airborne/suppress ends the swing in place (`grappleEnd why:'cc'`).
- Chain: `recast{ ms:windowMs, mode:'grapple' }` extends the existing v5 recast: up to `chain.max` shots total, each recast costs `mana x chain.manaMul`, free of cooldown (cooldown starts at the first cast, as with other recasts). Tag `kit:grapple:<shots left>` while the window is open.
- `champ` mode (R): hook flies to the aimed visible enemy champion within `range` (`targets:'enemyChamp'`, first champion hit by a projectile of width `hitRadius`); on latch the caster travels straight to `95` px from it ignoring terrain up to `crossMax` (same sampling and landing), then applies `dmg` and `stun` (goes through `applyHardCcDuration`). Spell shield blocks the stun but the travel still happens. Target dies or turns untargetable mid-flight: the caster stops at the last free point.
- Enemy interplay: barricade and barrier are valid anchors (hooking the enemy's wall is allowed); the ring (1.1), Epics, structures and map bounds are not. Not blocked by units.
- fx: `grapple { sid, slot, mode, x0, y0, ax, ay, x1, y1, swingMs, n, tid?, color }`, `grappleMiss { sid, x, y }`, `grappleEnd { sid, why:'done'|'cc'|'cancel' }`. Reuses `dash`-style `phase:1` flag semantic for crossed terrain.
- Counterplay: the swing is slow-ish (1500 px/s vs a 1900 px/s dash), visible cable for the whole travel, Cabler is exposed while swinging, any stun stops it; walls near objectives get "scrapes" only. Bugs and structures are not anchors.
- Performance: a raycast and one landing search per shot, 3 shots per rotation. Risk: landing in unreachable pockets (jungle-island cheese). Mitigation: landing must be reachable on the nav graph within `crossMax` x 2 path length or the swing stops at `A`; write a regression test over all authored walls.

### 1.3 `ricochet` (Viral R): chain ult with untargetable caster
- Spec: `type:'target', targets:'enemyChamp', ricochet{ hops, range, hopMs, ramp, rehitMax, firstDelayMs, maxMs, postSlow{pct,ms} }` plus normal `dmg`. It extends the existing `chain` rule used by Pixel W (nearest in range, decay) with: champions only, ordered priority, re-hits, caster lock.
- Cast: normal target rules and spell shield. Spell shield on the FIRST target fizzles the ult (no lock, no untarget, cooldown x0.4). Otherwise the caster is locked (cannot move, attack, cast; summoner spells blocked) and untargetable for the whole bounce via `ch._untargetHold = until` (a channel flag, so it is NOT capped by `MAX_MS.untarget`; it is bounded by `maxMs`). Tag `cc:untarget` is emitted as usual so everyone sees the window.
- Each hop lands `hopMs` after the previous (first after `firstDelayMs`) and applies `dmg x (1 + ramp x (n-1))` to the current target. Next target = living, targetable enemy champion within `range` of the current one, priority: carries tag `trending` (Viral W) first, then lowest HP%, never hit more than `rehitMax` times in this cast. A hop that hits an untargetable or stasis target, or is blocked by spell shield, is consumed and the chain continues to the next champion. No valid next target = `ricochetEnd why:'no_target'`.
- Ends on hops exhausted, `maxMs`, no target, or Viral death (not possible while untargetable except by true-damage structures, treated as normal). On end: untarget removed, Viral takes `postSlow` (burnout) and the cooldown starts from the end of the chain (full cd) if at least 2 hops landed, else x0.4.
- fx: `ricochet { sid, ms }` at start, `ricochetHop { sid, n, x0, y0, x1, y1, tid, ms, color }` per hop, `ricochetEnd { sid, why:'done'|'no_target'|'blocked'|'dead' }`. Tag `kit:ricochet:1` during the chain.
- Counterplay: dodge nothing (point-and-click) but: spell shield on hop 1, hard CC is impossible during it, so the answers are positioning (spread out beyond `range` 520 so the chain ends), burst afterwards (1.2 s slow), and stasis/untarget windows soak hops. It never kills alone: 5 hops split across targets.
- Risks: untargetable for up to 2.2 s must stay clearly visible (client greys the caster and draws the chain line); forced re-targeting must use positions at hop time. Performance: one scan of at most 5 champions per hop.

### 1.4 `atkStep` (Clip passive): hop on every basic attack
- `kit.atkStep{ px, ms, needMoveMs, minGapMs }` on the champion, buff key `hopMul` (multiplier of `px`, stacked multiplicatively, cap 2.5).
- Hook: in the auto-attack resolve (server `_autoAttack`, OfflineSim equivalent) after the attack lands or is released (also on a blind miss), if the champion had a move input within `needMoveMs` (server keeps the last non-zero move vector; bots set it from their steering), start `ch._step = { dx, dy, until }`: move `px x hopMul` px in that direction over `ms` ms using `nav.clipMove` (stops at walls, ring, barricades). At most one hop per `minGapMs`. The hop is a movement, not a dash: it cancels no recall differently than walking, and is ignored while stunned, rooted, airborne, charmed, feared, taunted, suppressed or in a hold. Does not change attack timing.
- fx `step { sid, x0, y0, x1, y1, ms }` throttled to one per `minGapMs`; clients may also predict it locally (cosmetic only). No tag, except `kit:live:1` during R.
- Counterplay: the hop is short (50 px) and gated on movement input, so a standing Clip does not gain distance; root, CC and melee gap-closers beat it. Effective speed gain is about 10 to 15 percent while attacking; it is capped by design (`px` and `minGapMs`).
- Risks: attack speed buffs stack the effect (hopMul in R with 1.6 AS means about +25 percent chase speed); tune `px` first. Server tick must apply the hop on the server (authoritative) to avoid desync when client predicts.

### 1.5 `ticket` object and `useObj` (Ticket E): ally-click recall to a point
- Spec: `type:'place', obj{ kind:'ticket', r, ms, maxActive:1, armMs, useRange, windupMs, pullSpeed, maxUses, closeBy:'enemy' }`, placed at the caster's current position (`range:0`).
- Object is fx-only (no HP), visible to both teams, counts toward `MAX_OBJECTS_PER_TEAM`; new cast replaces the old one. Ticket owner tag `kit:ticket:1`.
- Use: a new client message `useObj { oid }` (section 2). Server validates: object live and armed, requester is an allied champion (owner allowed), alive, not under hard CC, within `useRange` of the object, not already winding up. Valid use starts `ch._tkUse = { oid, until }` for `windupMs` (the ally cannot move or cast, can be hit, and the wind-up is cancelled by any hard CC, death or `rewind pos`; fx `ticketUse stage:'wind'`). At the end the ally is dragged to the object position at `pullSpeed` via `nav.clipMove` (stops at walls, ring, barricades, `_clipObjs`), fx `ticketUse stage:'go'`. The use is consumed when the pull starts; with `maxUses > 1` the object stays until uses or time run out.
- An enemy champion entering `r` after `armMs` closes the ticket (`closeBy:'enemy'`, `objEnd`, fx `ticketUse stage:'closed'`).
- Teleports, suppress or airborne during the PULL phase end it at the current point (the ticket is already spent). Tower recall (B) and ticket cannot overlap; using the ticket cancels recall.
- Counterplay: visible ticket icon and visible wind-up (0.7 s), stun/hook the user during the wind-up, step on the ticket, walls clip the pull.
- Risks: `useObj` is the first new client message since v6.1 (trust boundary): validate oid format, rate-limit 5/s, ignore malformed. Mobile: ticket needs a HUD chip (C5). OfflineSim players can use it too.

### 1.6 `attach` (Aide E): ride an ally
- Spec: `type:'attach', targets:'ally', attach{ ms, offset, heal{...}, tickMs, allyMsPct, recastEnds, ejectOnHardCc, castFromHost, lockMs }` (re-uses `targets:'ally'` rules of doc 2.1: `id` validation, nearest ally fallback, range + 40).
- Cast: caster is moved onto the host and `ch._attach = { hostId, until }`. While attached: Aide is untargetable and invulnerable (flag `_untargetHold`, same non-capped channel flag as 1.3, tag `cc:untarget`), has no collision, is placed every tick at host position + `offset` px behind (no push), cannot move or basic attack; Aide's skills still cast, with the cast origin and range measured from the HOST. Every `tickMs` the host is healed `attach.heal` and gets `msPct = allyMsPct` (via `_addBuff`, refreshed, same cadence rule as Tether: client must not see a flicker). Counts as healing for passives and augments (`spec.attach` joins `spec.tether || spec.link` in `_doCast` checks).
- Ends: `ms`, second press of E (`recastEnds`, free), host death (`host_dead`), Aide stun (impossible while attached; kept for forced detach by hard CC on the host), host takes a hard CC (stun, airborne, charm, fear, taunt, suppress): Aide is ejected (`host_cc`) and E goes on a `lockMs` cooldown floor. On any end Aide is placed beside the host via `nearestFree` and keeps the remaining cooldown.
- Interactions: host that uses a hook or pull moves Aide with them; Ticket pulling the host also moves Aide; Aide attached to the host inside an arena ring is inside only if the host is EM or the target, otherwise the attach fails (nothing spent); hooks and arena never target the attached Aide (untargetable). Aide cannot attach to an ally inside an enemy ring.
- fx: `attach { sid, id, ms, color }`, `attachEnd { sid, id, why }`. Tags: `kit:attach:<host id>` on Aide and `kit:hosted:<aide id>` on the host. Heals use the existing `heal` fx (throttled to one per tick).
- Counterplay: Aide is only safe while her host is alive and un-CC'd. Kill the host, chain hard CC onto the host (ejects Aide into the open, slowed by the lock), or force out of the sight with fog. Heal is intentionally lower than Ops Tether per tick, in exchange for safety and mobility.
- `allies` spec gains optional `cleanse:true` (clears stun, root, slow, silence, knock and cc types where `CC_TYPES[t].cleanse` is true), reused by Aide R. Nothing else on `allies` changes.
- Risks: it must remain readable that Aide is "inside" the host (client draws her small, on the host's back, with a ring); the rubber-band when the host is hooked; a stale `_attach` after respawn (clear on death in `Kits.reset`).

## 2. Contract (frozen, client and server)

**Schema:** no changes. `server/game/schema.js` is not edited.

**Client to server (one new message, everything else is `cast` per doc 2.1):**
| type | payload | notes |
| :--- | :--- | :--- |
| `useObj` | `{ oid: string }` | an ally uses a live allied ticket object; server validates per 1.5, ignores on any failure with no error toast other than `kit.ticketFail` when requested by UI |
Rate limit 5 per second per client. Recast presses (Cabler Q chain, Aide E detach) are plain `cast` on the same slot.

**Server to client: new `fx` kinds (all through the existing `fx` channel, OfflineSim emits identical fields):**
| k | fields |
| :--- | :--- |
| `arena` | oid, sid, tid, x, y, r, thick, delay, ms, color |
| `arenaPulse` | oid, tid |
| `arenaEnd` | oid, why ('time','em_dead','target_dead','low_hp','teleport','untarget','whiff') |
| `grapple` | sid, slot, mode ('anchor','champ'), x0, y0, ax, ay, x1, y1, swingMs, n (1 to 3), tid?, color |
| `grappleMiss` | sid, x, y |
| `grappleEnd` | sid, why ('done','cc','cancel') |
| `ricochet` | sid, ms, color |
| `ricochetHop` | sid, n, x0, y0, x1, y1, tid, ms, color |
| `ricochetEnd` | sid, why ('done','no_target','blocked','dead') |
| `step` | sid, x0, y0, x1, y1, ms |
| `ticketUse` | oid, id, stage ('wind','go','closed','cancel'), x0, y0, x1, y1, ms |
| `attach` | sid, id, ms, color |
| `attachEnd` | sid, id, why ('time','recast','host_dead','host_cc','aide_dead','cc') |
Existing kinds reused: `obj` (new `kind:'ticket'`, fields oid, sid, team, x, y, r, ms, useRange, color), `objEnd`, `heal`, `cc`, `untarget`, `proj`, `circle`, `blink`, `dash`.

**Buff tags (appended after existing `kit:` tags, order as listed, grammar `kit:<key>:<value>`):**
`kit:arena:<partner id>` · `kit:grapple:<0-2>` (shots left, only while the chain window is open) · `kit:ricochet:1` · `kit:live:1` (Clip R) · `kit:ticket:1` · `kit:attach:<host id>` · `kit:hosted:<aide id>`. `cc:untarget` is also present on Viral during the chain and on Aide while attached. `parseKitTags` needs no change (generic); HUD icon renderers already ignore `kit:`.

**Ids:** champion ids `em, cabler, viral, clip, ticket, aide`; skill type ids `arena, grapple` (new); `attach` (new); Viral R uses `type:'target'` plus `ricochet{}`; Ticket E uses `type:'place'` with `obj.kind:'ticket'`; Clip adds `kit.atkStep` and buff key `hopMul`; `allies.cleanse` optional field; `KIT_TUNING` constants: `ARENA_PUSH_PX 40`, `GRAPPLE_STEP_PX 20`, `TICKET_USE_RATE_PER_S 5`, `ATTACH_TICK_MS 500`, `STEP_MIN_GAP_MS 150`.

**Messages and strings:** toast ids `kit.arenaWhiff`, `kit.grappleMiss`, `kit.ticketFail`, `kit.attachFail`.

## 3. Champion sheets

Stats follow section 8 benchmarks. Level-18 values are `base + 17 x growth`. Stats listed as `hp, mana, ad, armor, mr, as, range, ms`.

### 3.1 EM, the Engineering Manager (`em`)
- Role: Warden (between Tank and Fighter), `top`, difficulty 2/3. Emoji 🧑‍💼, color 0x4a7bd0. Look: outfit `blazer`, hat `none`, prop `laptop`, palette [0x4a7bd0, 0xe8e8e8]. Ranged: false.
- Lv1 base: HP 640, mana 290, AD 62, armor 35, MR 33, AS 0.65, range 125, MS 340. Growth: HP 106, mana 30, AD 3.9, armor 4.5, MR 1.8, AS 0.01. Lv18: HP 2442, mana 800, AD 128.3, armor 111.5, MR 63.6, AS 0.82 (lower end of the Tank armor band, above Fighter).
- Passive **Servant Leadership**: allied champions within 600 px (EM excluded) gain +8 +0.6/lv armor and magic resist. Cheap aura (buff refreshed each `OBJ_TICK_MS`).
- Build: `chair`, `sneakers`, `standing_desk`, `power_bank`, `server_rack`, `guardian_backup`.

| Slot | Name | Type / input | Mana | CD | Range | Numbers | CC / shape | Fx |
| :---: | :--- | :--- | :---: | :---: | :---: | :--- | :--- | :--- |
| Q | Action Item | `projectile`, tap | 45 | 7 | 760 (speed 1700, width 80) | dmg 60 +13/lv +70% AD; mark `actionitem` 6000 ms max 1 | N/A | `actionItem` |
| W | Pep Talk | `allies`, tap | 50 | 13 | radius 400 (incl. self), duration 2500 | shield 60 +11/lv +5% HP; buff msPct 0.10 | N/A | `pepTalk` |
| E | Performance Review | `line` 520 x 110, delay 250, tap | 45 | 11 | 520 | dmg 55 +12/lv +55% AD; `detonate{tag:'actionitem', pctPerStack:0.35}` | `disarm` 1600 ms on `line` | `perfReview` |
| R | Mandatory 1-on-1 | `arena`, tap (aim = target) | 100 | 80 | 520 | arena r 340, thick 40, delay 400, ms 4500; pulse every 1000 for 30 +7/lv +25% AD; selfBuff adPct 0.30, armor 40, mr 40, msPct 0.10; breakHpPct 0.15; whiffCdPct 0.5 | confine ring (1.1) | `oneOnOneRing` |
- Description of R: "Calls a 1-on-1. A ring forms around you and your target: nobody else gets in, nobody gets out. You gain +30% AD and +40 armor and MR while it lasts."
- Bots: Q at the nearest enemy champion in range; W when 2 or more allies are within 400 or any ally within 450 is below 50% HP; E on a marked champion (or any champion within 520); R only when exactly one enemy champion is within 600 of EM, it is the cast target, EM HP is above 50 percent and EM is not under a tower; never inside 2v1.
- Counterplay and notes: telegraph is dodgeable, ring ends when EM drops under 15 percent, outsiders can shoot in, teleports and rewinds free the target. Taunt (Brick) and charm (Hira) interplay: the ring does not block the CC source from outside, only movement.
- Balance risks: R on a squishy carry with no escape is near-lethal (ring pulse + AD buff 300 to 450 total damage over 4.5 s); mitigations: the whiff window, pulse damage kept small, and the 15 percent break. Interns: R is point-and-click and the ring shows its exact bounds.
- Implementation risk: **medium**. Ring clamp and push-out correctness against terrain and dashes.
- Simplified fallback (**leash**): no solid ring. `arena` becomes `leash{ r, ms }`: the target is clamped to `r` px of EM for the duration (using `nav.clipMove` toward EM), EM keeps the same `selfBuff`, no push-out of others, no `_clipObjs` circle. Same fx and tag; client draws a tether instead of a ring.

### 3.2 Cabler, the Cable Technician (`cabler`)
- Role: Skirmisher (Jungler band), `jungle`, difficulty 3/3. Emoji 🔌, color 0xf2a900. Look: outfit `vest`, hat `hardhat`, prop `cable`, palette [0xf2a900, 0x2b2d42]. Ranged: false.
- Lv1 base: HP 605, mana 300, AD 64, armor 28, MR 32, AS 0.68, range 125, MS 350. Growth: HP 97, mana 34, AD 4.1, armor 4, MR 1.6, AS 0.012. Lv18: HP 2254, mana 878, AD 133.7, armor 96, MR 59.2, AS 0.884.
- Passive **Cable Management**: after a swing lands, +20% MS for 2000 ms and the next basic attack within 3000 ms deals +30 +6/lv +40% AD bonus damage.
- Build: `red_pen`, `sneakers`, `gauntlet`, `kanban`, `rgb_keyboard`, `standing_desk`.

| Slot | Name | Type / input | Mana | CD | Range | Numbers | CC / shape | Fx |
| :---: | :--- | :--- | :---: | :---: | :---: | :--- | :--- | :--- |
| Q | Grapple Shot | `grapple` mode anchor, tap (recast x2) | 30 (recast 15) | 14 | 650 | hookSpeed 2400, swingSpeed 1500 (x1.1 per extra swing), overshoot 220, crossMax 380, hitRadius 60; dmg 40 +9/lv +50% AD on path; chain max 3, window 3000; missMana refund, miss cd 2000 | none | `grappleLine` |
| W | Zip Tie | `projectile`, tap | 45 | 10 | 700 (speed 1900, width 70) | dmg 50 +11/lv +55% AD | `root` 900 ms on `projectile` | `zipTie` |
| E | Static Shock | `circle` self, tap | 40 | 8 | 0, radius 260, delay 250 | dmg 55 +12/lv +50% AD; self shield 40 +8/lv | `slow` 40% 1500 ms on self `circle` | `staticShock` |
| R | Live Wire | `grapple` mode champ, tap | 90 | 70 | 750 | hitRadius 70, crossMax 380, swingSpeed 2200; dmg 130 +20/lv +80% AD | `stun` 900 ms on grapple arrival | `liveWire` |
- Bots: Q is `bot:'skip'` in the full version (bots use Zip Tie, Shock, Live Wire, the passive still helps). W at the nearest champion within 650; E when an enemy champion is within 230; R when a champion within 750 has HP below 50 percent or is the last enemy of a fight. Bots in jungle farm as Sprint/Rush do.
- Counterplay and notes: visible cable, stoppable by stun, anchors can be denied by placing own barricade (it is also an anchor, so no), the swing cannot cross thick terrain past `crossMax`. Cabler R is a single-target stun gap closer with a 70 s cooldown, so it never solves a team fight.
- Balance risks: map mobility in the jungle (shortcuts over thin walls, objective stealing); mitigation: 14 s cooldown, `crossMax` 380, no crossing the ring, no crossing around Epic pits (authored no-anchor flags on pit walls). Chain of 3 can chase over 1500 px: mana (30 + 15 + 15) and the 14 s cd gate it.
- Implementation risk: **high**. Raycast, landing and reachability on a navmesh and chain recast state, plus OfflineSim parity.
- Simplified fallback (**cheap hop**): Q is a plain `dash` with `phase{ maxWall:380 }` toward the aim (the existing Rush primitive), range 650, one recast allowed (second dash, 60% range), no hook raycast and no anchor. R becomes a normal `dash toTarget enemyChamp` onto the target with the same stun. No `grapple` fx; client plays a cable line along the dash.

### 3.3 Viral, the Social Media Manager (`viral`)
- Role: Mage, `mid`, difficulty 2/3. Emoji 📱, color 0xff4f8b. Look: outfit `hoodie`, hat `headset`, prop `phone`, palette [0xff4f8b, 0x1b1b3a]. Ranged: true.
- Lv1 base: HP 515, mana 430, AD 46, armor 20, MR 30, AS 0.64, range 460, MS 330. Growth: HP 86, mana 42, AD 3, armor 3.4, MR 1.2, AS 0.01. Lv18: HP 1977, mana 1144, AD 97, armor 77.8, MR 50.4, AS 0.81.
- Passive **Algorithm Boost**: after a skill damages an enemy champion, Viral's next basic attack within 3000 ms deals +20 +5/lv +25% AP bonus magic damage (once per 3000 ms).
- Build: `tech_book`, `sneakers`, `headphones`, `cloud_credits`, `stackoverflow`, `freeze_frame`.

| Slot | Name | Type / input | Mana | CD | Range | Numbers | CC / shape | Fx |
| :---: | :--- | :--- | :---: | :---: | :---: | :--- | :--- | :--- |
| Q | Hot Take | `projectile`, tap | 50 | 6 | 780 (speed 1650, width 70) | dmg 60 +13/lv +55% AP | `slow` 25% 1000 ms on `projectile` | `hotTake` |
| W | Hashtag | `target` enemyChamp, tap | 40 | 9 | 700 | dmg 45 +10/lv +40% AP; mark `trending` 6000 ms max 1 | N/A | `hashtag` |
| E | Clickbait | `cone` 70 deg, delay 200, tap | 50 | 13 | 560 | dmg 40 +9/lv +35% AP | `charm` 900 ms on `cone` | `clickbait` |
| R | Going Viral | `target` + `ricochet`, tap | 100 | 75 | 700 first target | per hop dmg 40 +7/lv +30% AP; hops 5, bounce range 520, hopMs 260, firstDelayMs 150, ramp 0.12 per hop, rehitMax 2, maxMs 2200; `detonate{tag:'trending', pctPerStack:0.20}` per hop; postSlow 30% 1200 ms | caster untargetable and locked for the chain | `goingViral` |
- Description of R: "Posts the take that ends careers. It jumps between enemy champions up to 5 times, hitting harder with every share. You are offline (untargetable) until it stops."
- Bots: Q at nearest champion; W on the champion with lowest HP% in range; E when an enemy champion is within 450 inside the cone and no other enemy champion is within 300 of Viral; R when 2 or more enemy champions are within 520 of each other and Viral is above 35 percent HP, or one champion is below 45 percent HP within 700.
- Counterplay and notes: first target may spell-shield or stasis it, spread out past 520, burst after it (1.2 s slow), do not stack. With 1 enemy champion alive the chain bounces back and forth, rehitMax 2 gives at most 2 hops on it (3 with a trending mark, since mark does not change rehit), then ends.
- Balance risks: lv18 chain on two champions is about 1000 total damage at 0 AP; ramp 0.12 and rehitMax 2 cap it. The caster is untargetable for up to 2.2 s: this is a strong disengage when mid is dove; mitigations: 75 s cd, the lock, postSlow, the first-hop spell shield fizzle. Interns: R is point-and-click, the chain is automatic.
- Implementation risk: **medium**. Channel lock plus untargetable flag plus scan ordering.
- Simplified fallback (**single bounce**): `ricochet{ hops: 3, rehitMax: 1 }`, no untargetable (the caster is only rooted), and no re-target priority beyond nearest. Same fx.

### 3.4 Clip, the Content Creator (`clip`)
- Role: Marksman, `bot`, difficulty 3/3. Emoji 🎬, color 0xff6b35. Look: outfit `tracksuit`, hat `headband`, prop `camera`, palette [0xff6b35, 0x1b1b1b]. Ranged: true.
- Lv1 base: HP 545, mana 300, AD 56, armor 22, MR 30, AS 0.67, range 500, MS 330. Growth: HP 90, mana 36, AD 3.6, armor 3.5, MR 1.2, AS 0.024. Lv18: HP 2075, mana 912, AD 117.2, armor 81.5, MR 50.4, AS 1.078.
- Passive **Smash Cut**: `kit.atkStep{ px:50, ms:110, needMoveMs:250, minGapMs:150 }`. Every basic attack, if you are moving, includes a 50 px hop in your movement direction (see 1.4). This replaces a damage passive: Clip has no bonus on-hit damage.
- Build: `rgb_keyboard`, `sneakers`, `red_pen`, `smartwatch`, `kanban`, `standing_desk` (final marksman ids per the item owner).

| Slot | Name | Type / input | Mana | CD | Range | Numbers | CC / shape | Fx |
| :---: | :--- | :--- | :---: | :---: | :---: | :--- | :--- | :--- |
| Q | Cold Open | `projectile`, tap | 40 | 6 | 700 (speed 1900, width 60) | dmg 55 +11/lv +85% AD | N/A | `coldOpen` |
| W | Ring Light | `self`, tap | 35 | 12 | duration 3000 | buff as 0.35, hopMul 1.6 | N/A | `ringLight` |
| E | Jump Cut | `blink`, tap | 45 | 14 | 340 | blink toward aim; buff as 0.20 for 2000 ms | N/A | `jumpCut` |
| R | Go Live | `self`, tap | 80 | 75 | duration 5000 | buff as 0.60, adPct 0.15, msPct 0.12, hopMul 2.0; tag `kit:live:1` | N/A | `goLive` |
- Bots: Q at the nearest champion within 700; W when an enemy champion is within 560; E as an escape when HP is below 40 percent and an enemy is within 300 (aim away); R when 2 or more enemy champions are within 600 or a champion within 500 is below 50 percent HP. Kiting: bots set a steering vector away from a melee enemy within 280 px while attacking, which drives the hop.
- Counterplay and notes: no CC means Clip is the easiest target when caught; any root, stun or silence beats the hop. Hop needs movement input, so stationary Clip is a normal marksman with 500 range.
- Balance risks: hopMul in R and W stacks with attack speed to create a very strong chase; cap at `hopMul 2.5` and tune `px` first; he has the lowest HP, no CC and no dash except a 14 s blink. Interns: hop is automatic and tap-friendly (it needs only the joystick).
- Implementation risk: **medium**. Authoritative hop timing versus client prediction.
- Simplified fallback (**free kite**): no hop. Passive becomes "+8% MS while basic attacking" (`buff msPct` on attack, 1000 ms), `hopMul` removed, W and R buffs lose `hopMul` and gain +6% MS. No `step` fx.

### 3.5 Ticket, the IT Helpdesk (`ticket`)
- Role: Catcher (Support band), `support`, difficulty 3/3. Emoji 🎧, color 0x4fc3f7. Look: outfit `polo`, hat `headset`, prop `lanyard`, palette [0x4fc3f7, 0x2d3436]. Ranged: true.
- Lv1 base: HP 545, mana 410, AD 45, armor 24, MR 30, AS 0.62, range 460, MS 330. Growth: HP 89, mana 44, AD 2.7, armor 3.5, MR 1.2, AS 0.01. Lv18: HP 2058, mana 1158, AD 90.9, armor 83.5, MR 50.4, AS 0.79.
- Passive **SLA Timer**: enemies hit by Q carry `open` for 4000 ms; Ticket's basic attack on an `open` champion lowers Q cooldown by 0.5 s (once per 2000 ms).
- Build: `power_bank`, `sneakers`, `rubber_duck`, `team_lunch`, `cloud_credits`, `vpn_hoodie`.

| Slot | Name | Type / input | Mana | CD | Range | Numbers | CC / shape | Fx |
| :---: | :--- | :--- | :---: | :---: | :---: | :--- | :--- | :--- |
| Q | Escalate | `projectile`, tap | 55 | 12 | 900 (speed 1750, width 70) | dmg 60 +12/lv +55% AP; pull true, pullDist 520 (toward Ticket, not all the way); mark `open` 4000 ms | `pull` + `silence` 700 ms on `projectile` | `escalateHook` |
| W | Knowledge Base | `allies`, tap | 50 | 13 | radius 450 (incl. self), duration 2500 | shield 50 +9/lv +35% AP; buff msPct 0.12 | N/A | `knowledgeBase` |
| E | Raise Ticket | `place` obj `ticket`, tap | 40 | 18 | 0 (at your feet) | obj r 70, ms 9000, armMs 300, useRange 1500, windupMs 700, pullSpeed 2200, maxUses 1, closeBy enemy; used ally gets shield 50 +8/lv on arrival | N/A | `raiseTicket` |
| R | Major Incident | `circle` ring (inner 110), tap | 100 | 80 | 800, radius 330, inner 110, delay 650 | dmg 130 +18/lv +60% AP; `resetOnCast:['e']` | `root` 1000 ms on ring `circle` | `majorIncident` |
- Description of E: "Opens a ticket right here. Any ally can click it from up to 1500 px away to be pulled back to this exact spot after a 0.7 s wind-up. Enemies can close it by stepping on it."
- Bots: Q at an enemy champion within 800 when an allied champion is within 700 of Ticket; W when an ally within 450 is below 60 percent HP or 2+ allies are in a fight; R when 2 or more enemy champions are within 330 of a point within 800; E is `bot:'skip'` (bots cannot click tickets); bot allies never use tickets.
- Counterplay and notes: wind-up is visible and interruptible, the ticket is visible to the enemy team, walls clip the pull, enemy champions can close it. A solo Ticket cannot solve a fight; the pull is a pick tool only when the hit ally is the target.
- Balance risks: ticket abuse as free map-wide recall (hence useRange 1500 and 18 s cd, a wind-up that cancels on hard CC and stops at walls, 1 use). Q pull plus root R chain is a strong 2-CC pick; DR still applies to the hard CC (R). Interns: Q is a hook (hard to hit); mobile gets an easy HUD chip for ticket use.
- Implementation risk: **high**. New client message, input path on both platforms, and ally dash pull with edge cases.
- Simplified fallback (**beckon**): no `useObj`, no object. E becomes `type:'self'` with `recast{ ms:9000, mode:'beckon' }`: first press drops the marker (fx only), a second press from Ticket pulls the nearest allied champion within 1500 px to the marker after the same wind-up. No new client message, the allies have no input. Bots may use the beckon recast on an ally below 40 percent HP.

### 3.6 Aide, the Executive Assistant (`aide`)
- Role: Enchanter (Support band), `support`, difficulty 3/3. Emoji 🗂️, color 0xb39ddb. Look: outfit `blazer`, hat `bun`, prop `planner`, palette [0xb39ddb, 0x37474f]. Ranged: true.
- Lv1 base: HP 540, mana 430, AD 44, armor 22, MR 30, AS 0.62, range 470, MS 330. Growth: HP 88, mana 44, AD 2.6, armor 3.4, MR 1.2, AS 0.01. Lv18: HP 2036, mana 1178, AD 88.2, armor 79.8, MR 50.4, AS 0.79.
- Passive **Inbox Zero**: heals and shields Aide gives an ally grant that ally +10% MS for 2000 ms.
- Build: `power_bank`, `sneakers`, `team_lunch`, `headphones`, `firewall`, `midnight_oil`.

| Slot | Name | Type / input | Mana | CD | Range | Numbers | CC / shape | Fx |
| :---: | :--- | :--- | :---: | :---: | :---: | :--- | :--- | :--- |
| Q | Out of Office Reply | `projectile`, tap | 40 | 7 | 800 (speed 1600, width 70) | dmg 50 +10/lv +45% AP | `blind` 1200 ms on `projectile` | `oooReply` |
| W | Coffee Run | `allies`, tap | 55 | 9 | radius 500 (incl. self), duration 2000 | heal 50 +10/lv +40% AP; buff msPct 0.15 | N/A | `coffeeRun` |
| E | Plus One | `attach`, targets ally, tap | 60 | 16 | 700 | ms 3500, offset 70, tickMs 500; heal per tick 14 +3/lv +12% AP; allyMsPct 0.20; recastEnds; ejectOnHardCc; castFromHost; lockMs 3000 | N/A (untargetable while attached) | `plusOne` |
| R | Clear Your Schedule | `allies`, tap | 100 | 85 | radius 650 | heal 90 +14/lv +50% AP; shield 80 +12/lv +35% AP; duration 2500; buff msPct 0.25; `cleanse:true`; attached host also gets `spellShieldMs` 1500 | N/A | `clearSchedule` |
- Bots: Q at an enemy champion within 800 and in line; W when 2 or more allies are below 70 percent HP within 500; E on the allied champion with the lowest HP% below 60 percent within 700 when an enemy champion is within 900, recast to detach when the host is above 90 percent HP for 1 s or `ms` ends; R when 2 or more allies in 650 are below 55 percent HP and an enemy champion is within 900. Bot Aide stays attached while the host is in a fight and never attaches to bot-controlled kamikaze hosts under towers.
- Counterplay and notes: ejects when the host gets hard CC; kill the host; target the host not Aide; AoE hits only the host. Aide's mana is her limiter (60 for 3.5 s of safety).
- Balance risks: a permanently safe support makes the host hard to burst (heal 15 to 30 per 0.5 s at mid levels plus 20 percent MS); `lockMs` and the weak heal keep it fair; Aide never contributes damage when attached (only Q and R casts from the host's position). Interns: E is a point-and-click ally cast, readable ring on the host, recast detaches.
- Implementation risk: **high**. Slaved position every tick, host and Aide state edge cases (death, respawn, recall, pulls) and Ticket and hook interplay.
- Simplified fallback (**buddy bubble**): Aide stays a free champion. E becomes a self-centered `tether`-style follow: Aide keeps a spell shield bubble link to the ally (reusing Ops Hotfix Tether code: heal tick, ally MS, caster slow 25%) with no untargetable and no attach. R and the rest unchanged.

## 4. VFX recipes (SKILL_FX style, one entry per champion, client only)

```js
em:      { q: 'actionItem', w: 'pepTalk', e: 'perfReview', r: 'oneOnOneRing' },
cabler:  { q: 'grappleLine', w: 'zipTie', e: 'staticShock', r: 'liveWire' },
viral:   { q: 'hotTake', w: 'hashtag', e: 'clickbait', r: 'goingViral' },
clip:    { q: 'coldOpen', w: 'ringLight', e: 'jumpCut', r: 'goLive' },
ticket:  { q: 'escalateHook', w: 'knowledgeBase', e: 'raiseTicket', r: 'majorIncident' },
aide:    { q: 'oooReply', w: 'coffeeRun', e: 'plusOne', r: 'clearSchedule' },
```

| Style | Recipe |
| :--- | :--- |
| `actionItem` | yellow sticky note flies and sticks; mark icon is a check box on the target |
| `pepTalk` | blue megaphone ring pulse, shields shown as thumbs up icons |
| `perfReview` | clipboard slams down, red "N/A" stamp; disarm icon on the target |
| `oneOnOneRing` | glass conference room walls rising in a ring (dashed outline for 400 ms telegraph), a small desk in the center, pulse = "?" bubble above the target |
| `grappleLine` | orange cable fired with an anchor claw; line stays taut and the swing shows a sparking arc |
| `zipTie` | white zip ties wrap the victim's feet |
| `staticShock` | yellow spark ring around Cabler |
| `liveWire` | cable whips to the target, blue lightning on arrival |
| `hotTake` | flame emoji projectile with a "hot take" label |
| `hashtag` | pink "#" stamped above the target (the trending mark) |
| `clickbait` | glowing thumbnail with a red arrow fans out in a cone; charmed targets walk toward Viral with heart eyes |
| `goingViral` | notification bubbles in a chain between targets, each hop adds a counter ("+1k"); caster is a faded ghost outline with a phone |
| `coldOpen` | clapperboard clap and a bright flash line |
| `ringLight` | white ring halo above Clip, camera flash on attacks |
| `jumpCut` | film strip frames at the origin and the landing point |
| `goLive` | red "LIVE" badge and a chat window of hearts flying; hop trail doubles |
| `escalateHook` | headset cable hook with "ESCALATED" tag |
| `knowledgeBase` | book pages orbit allies, shield shown as a document |
| `raiseTicket` | a tall ticket slip with an id number (#4821) and a pulsing "click me" ring for allies |
| `majorIncident` | red siren dome, "P1" label, roots as chained cables |
| `oooReply` | envelope with "Out of Office" stamp, blind icon is a sleeping mask |
| `coffeeRun` | paper cup trail between allies |
| `plusOne` | Aide shown as a tiny figure on the host's back with a lilac ring; detach plays a calendar page flip |
| `clearSchedule` | calendar squares clearing in a wave, a "Blocked" shield on the host |

## 5. Humor pass (copy)

| Champion | pick | kill | death | feed / PM lines |
| :--- | :--- | :--- | :--- | :--- |
| EM | "Let's take this offline." | "Aligned on next steps." | "I'm still in back-to-backs." | "EM called a 1-on-1. HR was not CC'd." / "{X} got a 1-on-1 with no agenda." |
| Cabler | "Who plugged this in?" | "Properly terminated." | "Tripped over my own cable." | "Cabler found a shortcut through the wall." / "{X} got tied up in cable management." |
| Viral | "Link in bio." | "Ratio." | "I got cancelled." | "{X} went viral for the wrong reason." / "Viral hit 5 shares in 2 seconds." |
| Clip | "Smash that like button." | "Clipped." | "The stream just crashed." | "Clip never stops walking while shooting. Cardio." |
| Ticket | "Have you tried turning it off and on again?" | "Ticket closed. Resolved." | "Marked as won't fix." | "{X} was escalated to Tier 3." / "{ally} used a ticket: 'it works on my machine, pull me there'." |
| Aide | "I've moved your meeting." | "Your calendar is clear." | "I was on mute." | "Aide is now plus one on {ally}." / "{X} cannot hit Aide: she is out of office." |

English-only copy: all feed, toast and chat strings in technical files are English.
Where to put them: `server/data/kitFeed.js` (feed lines) and each champion's `lines.pick/kill/death` in champions.js.

## 6. Tasks (parallel by file ownership)

**D (shared data and copy)**
- **D1** `shared/moba/champions.js`: add the 6 champions (stats from section 3), `kit` for Clip, `SKILL_FX` entries, `KIT_TUNING` constants, a `PASSIVES` entry each; append `em/cabler/viral/clip/ticket/aide` to role picks (`top, jungle, mid, bot, support x2`). Accept: `node -e "import('./shared/moba/champions.js')"` passes; lv1 and lv18 stats match section 3; select screen shows all six with no blank slot.
- **D2** `server/data/kitFeed.js` + champion `lines`: section 5 copy. Accept: no empty lines, no `{X}` left unresolved in the feed.

**S (server)**
- **S1** `arena` (1.1) in `server/game/` skill engine, `_clipObjs` circle variant, tags and fx. Accept: ring forms around exactly EM and target after 400 ms; third parties are pushed out; blinks stop at the ring; breaks at 15 percent HP, on EM death, on rewind; spell shield fizzles; whiff sets 50 percent cooldown.
- **S2** `grapple` (1.2): raycast, swing, landing, chain recast, `champ` mode with stun. Accept: Q anchors on thin walls and swings across at most 380 px, ends at the anchor if no free cell, fizzle refunds mana, three shots chain, stun ends it, R stuns on arrival and the shield blocks the stun but not the travel.
- **S3** `ricochet` (1.3): channel lock, untargetable hold flag, hop scheduler, priority, rewind of tags. Accept: Viral untargetable (towers, minions, skills miss) for the chain, lock is released on end, hop count and ramp match the spec, first-target spell shield fizzles, mark `trending` is prioritized.
- **S4** `atkStep` (1.4) in the auto-attack path. Accept: hop 50 px per attack only when moving, walls stop it, CC suppresses it, no hop without input, R and W multiply it, 150 ms gap enforced.
- **S5** `ticket` + `useObj` handler (1.5) with validation and rate limit. Accept: bad oid ignored, enemy contact closes, 0.7 s wind-up cancels on hard CC, pull stops at walls, ticket expires at 9 s, one use.
- **S6** `attach` (1.6) plus `allies.cleanse`. Accept: Aide untargetable while attached, heals and speeds the host each 500 ms, ejects on host hard CC, recast detaches, no state leaks after death or respawn.
- **S7** bots (`SkillEngine.classifySkill` flags `arena`, `grapple`, `ricochet`, `attach`, `ticket`) and `bot:'skip'` markers: rules in each champion block. Accept: bots of all six champions play a full match without stuck states and without using skipped slots.
- **S8** OfflineSim parity and tests for every rule above (shared helper functions for geometry). Accept: offline and online produce identical fx fields in a scripted scenario per primitive.

**C (client)**
- **C1** EM ring renderer, telegraph, kit tag `kit:arena:*` partner highlight, `arenaEnd` break anim. Accept: the ring is drawn to exact bounds, a dashed telegraph shows 400 ms, the HUD shows remaining ring time on EM and on the target.
- **C2** Cabler aim preview (cable ray to the first solid with a landing marker), `grapple`/`grappleMiss`/`grappleEnd` rendering, `kit:grapple` chain pips on the skill button. Accept: preview matches server anchor and landing within 10 px, three pips during the window.
- **C3** Viral `ricochet`/`hop` rendering, ghosted caster, hop counter, `cc:untarget` for the caster. Accept: each hop shows a bubble line and a counter, the caster is clearly greyed during the chain.
- **C4** Clip `step` fx (hop dust trail, local prediction capped to server), `kit:live` badge. Accept: a hop looks like a short hop, never rubber-bands more than 20 px.
- **C5** Ticket object icon, `useObj` click or tap input (world click, minimap click, HUD chip "Ticket ready" for allies when a live allied ticket exists), wind-up tether and pull animation. Accept: an ally can use it by click on desktop and by tap on touch; a failed use shows `kit.ticketFail`.
- **C6** Aide attach rendering (small figure on the host's back, ring, host icon `kit:hosted`), HUD detach button (E) while attached. Accept: attached Aide cannot be selected as a target; detaching plays an animation; the HUD of Aide shows remaining time.
- **C7** Select screen cards, looks (`src/entities/moba/looks.js` new outfits and props: `laptop`, `cable`, `phone`, `camera`, `lanyard`, `planner`), `SkillFx.js` recipes from section 4 (every `SKILL_FX` id resolves; unknown ids fall back to generic). Accept: all 24 skill ids render distinctly and no console error.

Dependency order: D1 first; S1 to S6 and C1 to C6 in parallel; S7 and S8 after their primitive; C7 last.

## 7. Risks (summary)

- Balance: EM ring on a carry, Viral chain plus disengage, Clip hop stacked with attack speed, Ticket pick chain (pull + root), Aide on carries. All guarded by cooldowns, telegraphs, break conditions and the DR chain; every ult has a visible and interruptible window. Numbers are hypotheses (section 8 caveat applies).
- Interns: each kit is tap-readable. Fallbacks reduce the skill floor: bots never use Cabler Q or the ticket.
- Performance: no schema change; new tags change at most a few times per second; per-tick work is O(1) per active primitive (ring clamp 2 units, bounce scan 5 champions, attach 1 slave); at most 1 ticket per team in the 14-object cap; fx per phase, not per tick (hop and step are throttled).
- Fairness: spell shield blocks arena and bounce start; untarget windows are shown by `cc:untarget`; none of the six make a unit unkillable; bugs remain killable.
- Implementation order of cost: Aide and Ticket and Cabler are high. Pick the fallback of any that slips; the fallbacks keep the contract's fx and tags where possible so client work is reusable.

## 8. Open questions

1. Resolved: `hopMul` is a plain buff key like `msPct`; add it beside `msPct` in the buff recalc in `shared/moba/rules.js`.
2. Decided: Cabler anchors exclude the objective pits through a no-anchor flag on the map data.
3. Decided in review: `useObj` is accepted and frozen in section 2. If it is rejected later, Ticket falls back to the beckon design in section 3.5.
4. Ids `lines` and `look` props require art from the client team.

## 9. Overlap with existing champions (for balance review)

Ticket Q pull overlaps Stack Q (pull + stun) and Hira Q (charm projectile); Ticket's version pulls less (520) and silences instead of stunning. Aide E overlaps Ops W (heal link); Aide trades heal for safety and cannot damage. EM E disarm overlaps Lint W (disarm on a pin); EM's is a line cast. Cabler R stun on a dash overlaps Brick Q (bash); Cabler's needs a champion latch. Viral R chain extends Pixel W's chain. Cabler Q reuses the Rush phase dash landing helper.

## 10. Self-check

- [x] Six champions, each with name, role, lane, difficulty, passive, full Q/W/E/R, stats at lv1 and lv18 within section 8 bands.
- [x] Each champion has one core mechanic that no existing champion has and a fallback plus an implementation risk.
- [x] New primitives (`arena`, `grapple`, `ricochet`, `atkStep`, `ticket`, `attach`) each have fields, server and offline behavior, fx, tags, bots, counterplay, performance and sync risk.
- [x] No new Colyseus schema fields; one new client message (`useObj`) is frozen in section 2.
- [x] No two new champions share a CC on the same shape (section 0 table).
- [x] No polymorph defined; no reuse of batch 1 or batch 2 mechanics (ids `lex, closer, growth, wire, indie, mod, ledger, roadmap, recruiter, arch, cloudy, router` are not used).
- [x] Numbers are data (champions.js and `KIT_TUNING`), none hard-coded in logic.
- [x] Task split by file ownership (D, S, C) with acceptance criteria.
- [x] Humor pass (English only).
