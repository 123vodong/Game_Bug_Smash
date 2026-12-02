# New Champions, Batch 1 of 3: Lex, Closer, Growth, Wire, Indie, Mod

**Author:** Duke Nguyen (duc.nguyen@onethesis.com)
**Date:** 2026-12-01 · **Status:** design, not implemented · **Extends:** `docs/02_CHAMPIONS_AND_SKILLS.md` (v6.1) · `shared/moba/champions.js`
**Scope:** 6 champions (roster 18 to 24). No new Colyseus schema field, no new message type. Everything rides `TeamChamp.buffs` tags and the existing `fx` channel.
**Cross-batch decisions:** see section 10 below (reserved names, CC rules, ground deny list, implementation order). They override this file where they differ.
"Cost" below means implementation cost (low = mostly reuse, medium = new engine primitive with its own tests).

## 1. Goal

The roster has no bleed-and-execute bruiser, no chained dash, no permanent farm scaling, no polymorph, no tumble marksman and no way to stop a global shot or forbid an escape.
Batch 1 adds one such hook per champion, each readable on a phone screen and each with a visible counter. All amounts use the `{ base, perLevel, ad|ap|hp }` units of `champions.js` and live in data, never in logic.
Pillars: one-thumb (every extra step has an auto-aim fallback), bugs stay killable (Growth only scales from killing them), no one is unsolvable (Wire poly is cleansable and dodgeable, Mod wall breaks, Mod zone has a counter).

### 1.1 Roster summary

| ID | Champion | Role | Lane | Diff | Core mechanic | New CC and shape | Cost |
| :--- | :--- | :--- | :---: | :---: | :--- | :--- | :---: |
| `lex` | Lex (the Lawyer) | Juggernaut | top | 2 | stacking Bleed (5), R true-damage execute by stacks | slow on `dash toTarget` | low |
| `closer` | Closer (the Sales Rep) | Skirmisher | top | 3 | 3-step chain dash on Q, last step knock-up, all-damage lifesteal | airborne on `dash` step 3, slow on self `circle` | low |
| `growth` | Growth (the Growth Hacker) | Jungler | jungle | 3 | Q kills grow permanent damage; R dashes to an enemy YOU marked | none | medium |
| `wire` | Wire (the UX Designer) | Mage | mid | 2 | polymorph `poly` (wireframe) | poly on delayed `circle`, slow on `projectile` | medium |
| `indie` | Indie (the Game Developer) | Marksman | bot | 2 | tumble; every 3rd attack true damage by % max HP | none | low |
| `mod` | Mod (the Community Moderator) | Support (Warden) | support | 2 | projectile-blocking wall; anti-dash zone | silence on `target`, `ground` on `zone` | medium |

CC uniqueness check inside the batch (CC plus shape must not repeat): slow appears on dash-toTarget (Lex E), self circle (Closer E) and projectile (Wire Q), all different shapes; airborne only Closer Q3; poly only Wire (E and R are both delayed circles of the same champion); silence only Mod E; ground only Mod R. Growth and Indie carry no CC on purpose.

## 2. New primitives (normative, same style as doc sections 2.5 and 3)

### 2.1 Bleed (Lex)
Spec keys: `bleed { stacks }` on any spec or basic-attack hook; champion `kit.bleed { max, ms, tickMs, perHit, tick (amount spec per stack per tick), dmgType }`.
- Server state per target: `u._bleed[srcId] = { n, until, next }`. Applying adds `stacks` (cap `kit.bleed.max`) and refreshes `until = now + ms`. Targets: champions, minions, non-epic monsters. Structures, objs, pets, Epic monsters: ignored.
- Every `tickMs` each live bleed deals `n x amount(tick)` as physical damage through `_dealDamage` (mitigated by armor, credited to the source, so kills and assists count). It never applies on-hit effects, never procs marks or passives. Lifesteal rules still apply.
- Basic attacks of the owner apply `perHit` stacks (passive); `buff.bleedPerHit` overrides `perHit` while active.
- Not CC: not cleansable, no DR, ignores spell shield. Counterplay: kill Lex, heal, armor, outlast 4s without being hit, fight where Lex cannot reach.
- Spec `type:'target'` + `trueBleed { perStack (amount spec), missingHpPctPerStack }` + `consumeBleed:true` + `needBleed:true` (cast fails, nothing spent, toast `kit.needBleed`, when target has 0 stacks from the caster): damage = spec `dmg` (physical) + `n x amount(perStack)` TRUE + `n x missingHpPctPerStack x target missing HP` TRUE; then stacks removed.
- `killRefund { pct, slot? }` (generalises `killReset`, `pct:1` equals reset; `slot` defaults to the slot being cast and may name another slot, for example Recruiter R refunds E): on a kill by that cast, `cd[slot] -= pct x remaining`.
- Sync: tag `kit:bleed:<1-5>` appended to the TARGET champion's buffs (after the caster-side kit tags, same grammar). Minions and monsters: fx only.
- Bot: see 5.

### 2.2 Chain dash and all-damage lifesteal (Closer)
Spec: `recast { ms, mode:'dashChain' }` plus `dashChain { steps:[spec,...], gapMs }` on a `type:'dash'` skill. `steps[0]` is the normal cast; presses 2 and 3 are plain `cast` messages of the same slot (no new message).
- Step 1 pays mana and validates as a normal cast. Steps 2 to N are free, allowed only inside the `recast.ms` window (2500 ms, renewed on each step) and at least `gapMs` (180) after the previous step. Each step is an independent dash spec (own `range`, `hitRadius`, `dmg`, CC, `stopAtFirst`). A target is hit at most once per step, but can be hit by several steps.
- Cooldown starts when the last step lands or the window expires or the chain is cancelled, with the full `cd`. Cancelled (no refund, cooldown starts) by stun, airborne, suppress, charm, fear, taunt, poly or death. Casting other slots between steps is allowed.
- Steps 2 and later auto-aim: with no aim input the dash goes to the nearest visible enemy champion within `range + 150` of the caster, else along the stick or facing. Step 1 keeps the dash policy (never auto-aims at enemies).
- Mod `ground` zone denies the whole chain (step 1 check; a chain already started can finish).
- Lifesteal: `kit.lifesteal { pct, unitPct }`. After any damage instance the caster deals (basic, skill, zone, bleed tick, true), heal `pct` of the damage actually removed from hp (shield absorption excluded) vs champions, `unitPct` vs minions and monsters, 0 vs structures and objs. `buff.lifestealPct` is additive. Reuse the Hotfix Fury (Patch) lifesteal code path and extend it from basic attacks to all channels (verify in `_dealDamage`).
- Sync: tag `kit:dashchain:<1-2>` (steps already used, only while the window is open). Counterplay: the first step is a readable lunge; spell shield blocks the knock-up; DR applies to airborne; kite, cleanse does not remove airborne.

### 2.3 Permanent stacks and own-mark dash (Growth)
- `kit.stacks { key:'growth', max, perStack:{ ad }, keepOnDeath:true }`: `ch._stk[key]` integer, NOT reset on death or respawn (reset only at match start). Effect: `+perStack.ad x n` flat bonus AD, folded into the champion's stat recompute. Spec key `stackOnKill { minion, small, medium, big, epic }` on a skill: if THAT skill's damage is the killing blow, add the listed count (epic is 0, so camps and minions only, Q cannot be used to steal an epic). Champions give 0 (jungle growth comes from bugs).
- `killRefund { pct, slot:'q' }` also applies on non-champion kills (Growth Loop loop).
- Own mark: marks gain an owner: `_marks[tag] = { src, until, stacks }`. A spec `requires { mark:'tracked', own:true }` on a `dash toTarget`: the cast fails (nothing spent, toast `kit.needMark`) unless an enemy champion within `range` carries that mark with `src == caster`; target = the nearest such champion to the aim; the mark is consumed on arrival. The dash homes on the target; it ends where the target was if the target dies, turns untargetable or becomes unreachable (wall run longer than `phase.maxWall`). Not castable while `ground`ed (see 2.8).
- Sync: caster tag `kit:growth:<0-99>`; target tag `kit:tracked:<ownerChampId>` (public on purpose so the victim sees the chevrons and can react).
- Counterplay: Tracked lasts 6 s and is visible; kill or out-heal; Flash or untarget before the dash lands; ground (Mod); the dash travels about 0.6 s at 2200 px/s and ends early if it cannot path.

### 2.4 Polymorph CC (Wire), full row (v6.1 CC table style)
Spec key `poly { ms }`; one `CC_HANDLERS.poly` entry, key appended to `CC_KEYS`, `CC_TUNING.MAX_MS.poly = 1500`, new constant `CC_TUNING.POLY_SLOW_PCT = 0.35`.

| Type | Class | Rule | Cleanse | Counterplay |
| :--- | :--- | :--- | :--- | :--- |
| poly | hard (DR chain 1, 0.5, 0.25, immune) | target becomes a wireframe: cannot cast skills, cannot basic attack, cannot recall or channel; can still move at `1 - POLY_SLOW_PCT` of its speed; summoner spells and items stay usable; damage does NOT break it; max 1500 | yes | dodge the 450 to 700 ms telegraph, spell shield (blocks), cleanse (Ctrl+Z, Rollback, items), Flash away, kill or stun Wire, DR |

- Priority tier: suppress > airborne > stun > (charm | fear | taunt | poly, the latest replaces the others, timers cleared) > root > normal. Hard CC cancels recall, hold, tether and channels (same as the other hard CC).
- Pipeline: `_applyCC` order unchanged; minions and non-epic monsters take it (no DR, they simply stop attacking); structures, Epic, `obj`, `pet`: immune. Stasis and untargetable targets ignore it.
- Server fields: `polyUntil`, `_ccSrc.poly`. Tag `cc:poly` placed after `cc:air` and before `cc:charm`. New `CC_TYPES.poly = { tag:'poly', icon:(ruler glyph), label:'Wireframed', hard:true, cleanse:true, prio:2, typMs:900, color:0x35e0c0 }`; the tag order becomes `cc:suppress cc:air cc:poly cc:charm cc:fear cc:taunt cc:ground cc:disarm cc:blind cc:untarget cc:revive`.
- fx: existing `cc` (type `poly`), `ccBlock`, `ccBreak` (cleanse, src_dead is NOT a break reason: Wire dying does not end it). Client look: victim redrawn as a cyan wireframe (outline, 15% fill, grid overlay), overhead icon, floating label `WIREFRAME`; on end the sprite "renders" back in with a pop.
- Interaction rows to add to doc 9: poly vs spell shield blocked; vs stasis or untarget ignored; vs cleanse yes; vs DR yes; vs Epic or structure immune.
- Bot behaviour of a polymorphed bot: input overridden (no casts or attacks), it walks to its base direction at the slowed speed.

### 2.5 Tumble and Crunch counter (Indie)
- `tumble { empowerMs, bonus (amount spec), resetAttack }` on a `type:'dash'` skill: after the dash ends, the next basic attack within `empowerMs` deals `bonus` extra physical damage and (when `resetAttack`) the attack timer is reset so it fires instantly if a target is in range. Tag `kit:tumble:1` while empowered. fx `dash` carries `tumble:1`.
- `kit.crunch { every, pctMaxHp, min (amount spec), capMonster, capEpic, idleResetMs, unitPct }`: counter `ch._crunch` increments on each basic attack (global per attacker, not per target; skill `crunchCount:true` hits add 1 once per cast). Reaching `every` triggers on that attack: bonus TRUE damage = `max(amount(min), pctMaxHp x target maxHp)`, vs minions `unitPct` of the champion value, capped `capMonster` (non-epic) and `capEpic`; counter resets to 0; also resets after `idleResetMs` without attacking. `buff.crunchEvery` (R) lowers `every` while active. Never crits, no on-hit chains. A Crunch trigger reduces Q cooldown by `qCdRefundMs`.
- Sync: tag `kit:crunch:<0-2>` on Indie. fx `crunchHit { sid, tid, dmg, x, y }`.
- Counterplay: true damage is capped on monsters and Epics (bosses cannot be melted), tanks take the biggest flat chunk but not the biggest relative one; Indie is fragile; kill it during the tumble recovery; blind or disarm stop the counter.

### 2.6 Firewall object and projectile absorption (Mod)
`type:'place'` + `obj { kind:'firewall', len, thick, ms, orient:'perp'|'drag', maxActive, integrity (amount spec) }`. fx-only object (no unit, no HP bar), not solid (units walk through), counts in `MAX_OBJECTS_PER_TEAM`.
- Projectile hook: after every projectile step (not at `OBJ_TICK_MS`, projectiles move up to 175 px per 100 ms), run a SWEPT test of the previous to the new position with the projectile width against each live enemy-team firewall segment. A hit absorbs the projectile: it is destroyed with no on-hit, no CC, no pull, no mark, no knockback, no `detonate`. Applies to every champion or pet projectile including `pierce`, `count` fans and `global` shots (`gping` warns the target team as usual). Does NOT affect allied projectiles, minion or tower shots, basic attacks (ranged auto attacks are not projectiles for this rule) or areas (circle, cone, line, arc, zone).
- Integrity: `integrity = amount(spec.obj.integrity)` snapshot at placement. Each absorbed projectile subtracts its pre-mitigation `dmg` at launch (flat 40 if it has none). At `<= 0` the wall breaks (`objEnd boom:true`); the breaking projectile is still absorbed, the excess is lost. A Tester R (about 540 at level 10) normally breaks a fresh wall, so it is a trade, not a free immunity.
- Passive hook `onAbsorb { refundSlot:'w', ms, capMs }`: each absorbed projectile refunds `ms` of the W cooldown, at most `capMs` per placement.
- fx: `obj` kind `firewall`, `objHit { oid, pct (0-100 integrity left), x, y }` (throttled to one per 100 ms per object), `objEnd`.
- Counterplay: area skills, melee, dashes, blinks and walking through ignore it; focus it with pierce; shots from outside the segment angle; it lasts 3.5 s.

### 2.7 Ground zone (Mod)
Spec `zone` + `ground { lingerMs }` (and `delay` telegraph). New soft status type `ground`.
- Every `tickMs` each enemy champion, minion and monster inside the radius gets `groundUntil = now + lingerMs` (`CC_TUNING.GROUND_LINGER_MS = 350`). While grounded: casts of skills whose resolved spec is `type:'dash'`, `'blink'`, `'swap'`, `'grapple'` or `'attach'`, `shadow.mode:'swap'`, `rewind` with `pos:true`, any spec with `phase`, `blink` or a leap, and the summoner spell Flash are DENIED: nothing spent, no cooldown, toast `kit.groundDenied` and fx `deny`. Already moving dashes finish. Forced movement (knockback, pull, charm, fear), walking, portals, recall are unaffected.
- Not DR, not cleansable (leave the zone: 350 ms), ignores spell shield and untargetable (a zone is terrain, but structures, Epic, objs, pets are immune). Does not stack with itself. Tag `cc:ground`. `CC_TYPES.ground = { tag:'ground', icon:(anchor glyph), label:'Grounded', hard:false, cleanse:false, prio:7, typMs:500, color:0x9aa7b8 }`. fx `cc` is sent once on entry; `deny` on each blocked cast.
- Counterplay: cast the dash BEFORE entering (a cast started outside is not interrupted), walk out, burst Mod (low HP), CC does not matter, allies are unaffected.
- Interaction rows for doc 9: ground vs spell shield ignored; stasis n/a; cleanse no; DR no; Epic or structure immune.

## 3. Contract (frozen)

### 3.1 Client to server
No change. `cast { slot, x, y, id?, ph? }` is reused for: Closer Q steps (press Q again, server decides by window), Growth R (client aims at the nearest enemy carrying `kit:tracked:growth`, server picks the tracked champion nearest the aim), Mod W (tap = perpendicular wall at the aim). New toast keys (i18n): `kit.needBleed`, `kit.needMark`, `kit.groundDenied`.

### 3.2 Buff tags (append-only, parse with `parseKitTags` and `parseCcTags`)
`kit:bleed:<1-5>` (on target) · `kit:dashchain:<1-2>` · `kit:growth:<0-99>` · `kit:tracked:<champId>` (on target) · `kit:tumble:1` · `kit:crunch:<0-2>` · `cc:poly` · `cc:ground`. Order rule unchanged (cc tags before kit tags). Generic buff chips ignore `kit:` and `cc:`.

### 3.3 Server to client fx (all new kinds; OfflineSim emits identical fields)
| k | fields | when |
| :--- | :--- | :--- |
| `bleed` | id, n, ms, sid | stacks changed on a target (units without tags use this too) |
| `verdict` | sid, tid, n, x, y, kill | Lex R resolved |
| `dashChain` / `dashChainEnd` | sid, step (1-3), ms left / sid, why ('done','expire','cancel') | Closer step landed / chain ended |
| `growth` | sid, n, d | stack gained (n total, d added) |
| `track` | id, sid, ms / id | Tracked mark applied / consumed |
| `crunchHit` | sid, tid, dmg, x, y | Indie passive trigger |
| `objHit` | oid, pct, x, y | firewall absorbed a projectile (also `obj kind:'firewall'`: oid, kind, sid, team, x, y, x2, y2, thick, ms, color) |
| `deny` | id, slot, x, y | ground denied a cast |
Existing kinds reused: `cc` (type `poly` or `ground`), `dash` (+ `tumble:1`, + `step`), `circle`, `area`, `zone` (+ `ground:1`), `proj`, `hit`, `heal`, `objEnd`.

### 3.4 Data keys added (shared/moba/champions.js, append-only)
Spec: `bleed`, `trueBleed`, `consumeBleed`, `needBleed`, `killRefund`, `dashChain`, `recast.mode:'dashChain'`, `stackOnKill`, `requires{mark,own}`, `poly`, `tumble`, `crunchCount`, `obj.kind:'firewall'` (+ `integrity`), `ground`, `buff.lifestealPct`, `buff.bleedPerHit`, `buff.crunchEvery`. Champion: `kit.bleed`, `kit.lifesteal`, `kit.stacks`, `kit.crunch`, `passive` config `onAbsorb`. Constants: `CC_TYPES.poly`, `CC_TYPES.ground`, `CC_TUNING.MAX_MS.poly`, `CC_TUNING.POLY_SLOW_PCT = 0.35`, `CC_TUNING.GROUND_LINGER_MS = 350`.

## 4. Champion sheets

Stats are `base` and `growth`; Lv18 = base + 17 x growth. Level 1 / Level 18 shown. Targets: section 8 role bands (Fighter/Jungler 2250 to 2300 HP, Marksman 2024 to 2090, Mage/Controller 1938 to 1992, Support 2036 to 2070, Tank 2554 to 2635).

### 4.1 Lex (`lex`), the Lawyer, Juggernaut, top, difficulty 2/3, melee
Blurb: "Bills by the hour. Collects by the stack." Look: suit, no hat, briefcase, palette navy and gold. Lines: pick "I will see you in court.", kill "Case closed.", death "Objection overruled."
- Stats: HP 640 (+105) = 640 / 2425 · Mana 260 (+28) = 260 / 736 · AD 64 (+4) = 64 / 132 · Armor 33 (+4.4) = 33 / 107.8 · MR 32 (+1.6) = 32 / 59.2 · AS 0.65 (+0.01) = 0.65 / 0.82 · range 125 · MS 335. Slightly above Fighter band on HP on purpose (slow, no escape).
- Passive **Billable Hours**: basic attacks apply 1 Bleed stack (max 5, 4 s, refreshed). `kit.bleed { max:5, ms:4000, tickMs:500, perHit:1, tick:{ base:1.5, perLevel:0.45, ad:0.025 }, dmgType:'physical' }` (about 320 raw over 4 s at 5 stacks, level 10: 8.05 per stack per tick).

| Slot | Name | Type and input | Mana | CD | Range / shape | Damage / effect by level | CC |
| :---: | :--- | :--- | :---: | :---: | :--- | :--- | :--- |
| Q | Cross-Examination | `cone`, tap | 30 | 7 | 330, 100 deg, delay 150 | `dmg { base:55, perLevel:12, ad:0.7 }`, `bleed { stacks:2 }` | none |
| W | Objection! | `self`, tap | 40 | 12 | self | `shield { base:80, perLevel:12, hp:0.08 }`, `buff { dmgReduction:0.2, bleedPerHit:2 }`, `duration:3000` | none |
| E | Subpoena | `dash`, `toTarget`, `targets:'enemy'`, tap | 40 | 11 | 520, hitRadius 70, stopAtFirst | `dmg { base:45, perLevel:10, ad:0.5 }`, `bleed { stacks:1 }` | `slow { pct:0.35, ms:1500 }` |
| R | Closing Argument | `target`, `targets:'enemyChamp'`, `needBleed`, tap | 80 | 75 | 450, delay 250 | `dmg { base:80, perLevel:14, ad:0.5 }` + TRUE `trueBleed { perStack:{ base:18, perLevel:5, ad:0.15 }, missingHpPctPerStack:0.03 }`, `consumeBleed`, `killRefund { pct:0.5 }` | none |
R at level 10, AD 100, 5 stacks: 256 physical + 390 true + 15% missing HP true. Auto-aim: Q and R auto-aim at enemies; E never leaves the target rule.
- VFX (`SKILL_FX.lex`): `q:'crossExam'`, `w:'objection'`, `e:'subpoena'`, `r:'closingArg'`. Recipes: crossExam = cone of 3 paper-slash strokes (`slash_01`, `scratch_01`, flying `window_03` pages), red drips on hit; objection = gavel stamp (`window_04`) with `ringGold` shock and `circle_02` plate; subpoena = rolled-scroll dash trail (`trace_04`) ending in a seal stamp (`star_06`); closingArg = gavel slam crosshair on target, `vfBlood` plus `bloodSlash`, stack drips converge into the hit (one drop per stack), `verdict` text GUILTY or SETTLED.
- Interactions: Armor reduces bleed ticks; Brick W taunt forces Lex onto Brick and feeds his stacks onto a tank. Counterplay above in 2.1. Hira link shares damage including bleed ticks (already mitigated).
- Bot: cast Q when a target is in the cone; E when a champion is within 520 and not already at 3+ stacks; W when HP below 70% and an enemy within 300; R only on a champion with 3+ stacks and (HP below 60% or stacks == 5); never uses R on minions.
- Balance risks: R snowball (refund 0.5), sustain-shred Bleed vs Hira link. Levers: `killRefund.pct`, `tick.perLevel`, `missingHpPctPerStack`.

### 4.2 Closer (`closer`), the Sales Rep, Skirmisher, top, difficulty 3/3, melee
Blurb: "Never takes no for an answer. Takes your health instead." Look: shirt and tie, lanyard, palette teal and white. Lines: pick "Let's circle back.", kill "Deal closed.", death "Fine, a discount then."
- Stats: HP 600 (+98) = 600 / 2266 · Mana 300 (+34) = 300 / 878 · AD 64 (+4.2) = 64 / 135.4 · Armor 30 (+4.2) = 30 / 101.4 · MR 32 (+1.6) = 32 / 59.2 · AS 0.68 (+0.014) = 0.68 / 0.918 · range 125 · MS 350.
- Passive **Commission**: heals for 10% of all damage dealt to champions (basic, skill, zone, bleed, true) and 3% vs minions and monsters. `kit.lifesteal { pct:0.10, unitPct:0.03, cap:0.30 }` (passive plus `buff.lifestealPct` is capped at `cap`).

| Slot | Name | Type and input | Mana | CD | Range / shape | Damage / effect | CC |
| :---: | :--- | :--- | :---: | :---: | :--- | :--- | :--- |
| Q | Pitch, Follow-up, Close | `dash` dashChain, tap x3 | 35 | 9 | steps 280 / 280 / 340, hitRadius 90 / 90 / 110, `stopAtFirst` | step1 and 2 `dmg { base:15, perLevel:4, ad:0.25 }`; step3 `dmg { base:35, perLevel:8, ad:0.45 }`; `recast { ms:2500, mode:'dashChain' }`, `dashChain.gapMs:180` | step 3 `airborne { ms:650 }` |
| W | Quota Pressure | `self`, tap | 30 | 14 | self | `buff { msPct:0.3, lifestealPct:0.05 }`, `duration:3000` | none |
| E | Counteroffer | `circle`, self, tap | 40 | 10 | radius 250, delay 200 | `dmg { base:50, perLevel:12, ad:0.6 }`, `self { shield:{ base:50, perLevel:9, hp:0.04 } }` | `slow { pct:0.25, ms:1500 }` |
| R | Quota Season | `self`, tap | 60 | 80 | self | `buff { adPct:0.2, msPct:0.15, lifestealPct:0.15 }`, `duration:6000`, `killRefund { pct:1, slot:'q' }` (a champion kill resets Q) | none |
- VFX: `q:'lungeChain'` (three numbered lunges: step 1 tie-flap trail `trace_04`, step 2 speed lines `vfHyperspeed`, step 3 slam with `impactAir` and `star_04` spin stars; each step shows a pip over Closer), `w:'quotaRush'` (coin `star_06` stream and orange afterimage), `e:'counteroffer'` (paper `window_01` burst ring with `ringOrange`), `r:'hardClose'` (golden handshake sigil `window_04`, `vfAnima` aura, red vamp wisps `smoke_10` flowing into Closer on every heal).
- Interactions and counterplay: stun or knock-up during the chain cancels it; Mod ground zone denies Q and the combo; heals are visible as wisps; spell shield blocks only the knock-up; Hira damage link shares his lifesteal sources.
- Bot: Q step 1 when a champion is within 360 and fight HP above 40%; presses steps 2 and 3 as soon as `gapMs` allows while a target is within range; W when an enemy within 500; E when a champion within 250; R when 2 or more champions within 450 or a fight is going.
- Balance risks: lifesteal plus Skill-damage scaling in 5v5 brawls; Q chain stacks with Stack/Hira CC. Levers: `kit.lifesteal.pct`, step damage, `recast.ms`, R lifesteal.

### 4.3 Growth (`growth`), the Growth Hacker, Jungler, jungle, difficulty 3/3, melee
Blurb: "Everything is a funnel. Including you." Look: hoodie, laptop sticker, palette green and orange. Lines: pick "Up and to the right.", kill "Conversion!", death "Churned."
- Stats: HP 605 (+98) = 605 / 2271 · Mana 320 (+36) = 320 / 932 · AD 62 (+4) = 62 / 130 · Armor 28 (+4) = 28 / 96 · MR 32 (+1.6) = 32 / 59.2 · AS 0.68 (+0.012) = 0.68 / 0.884 · range 125 · MS 350.
- Passive **Compounding Growth**: Q kills grant Growth: 1 on a minion, 1 on a small-camp monster, 2 on medium, 3 on big (0 on Epics and champions). Each Growth is +0.6 bonus AD, max 50 (+30 AD), KEPT on death. `kit.stacks { key:'growth', max:50, perStack:{ ad:0.6 }, keepOnDeath:true }`.

| Slot | Name | Type and input | Mana | CD | Range / shape | Damage / effect | CC |
| :---: | :--- | :--- | :---: | :---: | :--- | :--- | :--- |
| Q | Growth Loop | `target`, `targets:'enemy'` (any unit), tap | 35 | 5 | 575 | `dmg { base:60, perLevel:13, ad:0.65 }`, x1.35 vs minions and non-epic monsters, `stackOnKill { minion:1, small:1, medium:2, big:3, epic:0 }`, `killRefund { pct:0.5, slot:'q' }` on non-champion kills | none |
| W | Track & Tag | `projectile`, tap | 40 | 11 | range 800, speed 1800, width 70 | `dmg { base:45, perLevel:10, ad:0.4 }`, `mark { tag:'tracked', ms:6000, max:1, own:true }` and `spotted` 3 s | none |
| E | Viral Burst | `circle`, self, tap | 45 | 8 | radius 260, delay 0 | `dmg { base:55, perLevel:12, ad:0.55 }`, `healOnHit { base:20, perLevel:5, ad:0.2, units:true, max:3 }` | none |
| R | Hockey Stick | `dash`, `toTarget`, `requires { mark:'tracked', own:true }`, tap | 90 | 85 | 1400, speed 2200, hitRadius 70, `stopAtFirst`, `phase { maxWall:200 }` | `dmg { base:140, perLevel:24, ad:0.8 }`, `shield { base:100, perLevel:12, hp:0.05 }` on arrival, consumes Tracked | none |
- VFX: `q:'growthHack'` (green upward arrow burst `star_09`, rising `+1` pips, `symbol_01` chart line), `w:'trackTag'` (tag dart `muzzle_02`, sticks as chevron `crosshair.webp` over the victim), `e:'viralBurst'` (expanding pixel ripple `ringGreen` plus `vfPuffStars`), `r:'hockeyStick'` (curved chart line streak `trace_07`, `vfHyperspeed`, rocket `light_01`, flash cell at landing).
- Interactions and counterplay: Tracked is public (chevrons over the victim, `kit:tracked`); Tester drone or Mod Flag also spot it, no stacking issue. Flash, cleanse nothing, Mod ground blocks R; kill Growth early (permanent stacks are lost only at match end, so denying early camps is the counter).
- Bot: Q on the lowest-HP minion or monster in range (never on a champion unless HP < 30% and no unit near); W on a champion within 700 when R is ready; E when 2+ units or any champion within 260; R when a Tracked champion has HP below 55% and is within 1400 and ground is not active; bots hold Q for last hits on camps.
- Balance risks: permanent stacks and Q refund make early jungle snowball; Tracked R is a long-range assassination. Levers: `max`, `perStack.ad`, monster count, R range, requirement of Tracked (W cd 11 must hit).

### 4.4 Wire (`wire`), the UX Designer, Mage, mid, difficulty 2/3, ranged
Blurb: "Makes it look good, then makes you look like a placeholder." Look: turtleneck, round glasses, tablet prop, palette cyan and white. Lines: pick "Can we align this?", kill "Pixel-perfect.", death "Missing asset."
- Stats: HP 515 (+86) = 515 / 1977 · Mana 430 (+43) = 430 / 1161 · AD 46 (+2.9) = 46 / 95.3 · Armor 20 (+3.4) = 20 / 77.8 · MR 30 (+1.2) = 30 / 50.4 · AS 0.63 (+0.01) = 0.63 / 0.80 · range 470 · MS 330.
- Passive **Low-Fi First**: champions hit by Q are Sketched (4 s, mark `sketch`). Wire's skills deal +12% to Sketched targets and poly on them lasts +150 ms (before DR).

| Slot | Name | Type and input | Mana | CD | Range / shape | Damage / effect | CC |
| :---: | :--- | :--- | :---: | :---: | :--- | :--- | :--- |
| Q | Sketch | `projectile`, tap | 50 | 6 | range 850, speed 1800, width 70 | `dmg { base:60, perLevel:13, ap:0.55 }`, `mark { tag:'sketch', ms:4000, max:1 }` | `slow { pct:0.25, ms:1000 }` |
| W | Auto Layout | `self`, tap | 50 | 12 | self | `shield { base:60, perLevel:10, ap:0.4 }`, `buff { msPct:0.2 }`, `duration:2000` | none |
| E | Lo-Fi Filter | `circle`, tap | 75 | 15 | range 700, radius 160, delay 450 | `dmg { base:55, perLevel:12, ap:0.45 }` | `poly { ms:900 }` |
| R | Final Mockup | `circle`, tap | 120 | 80 | range 850, radius 300, delay 700 | `dmg { base:200, perLevel:28, ap:0.85 }` | `poly { ms:1300 }` |
- VFX: `q:'sketchLine'` (pencil stroke `trace_03` drawing toward the target, dotted anchor points `flare_01`), `w:'autoLayout'` (blue guideline grid `window_01` snapping around Wire with `vfElectricShield`), `e:'loFiFilter'` (circle with grid hatch `circle_01`, on hit the victim collapses to wireframe with a `smoke_10` desaturate puff), `r:'finalMockup'` (huge artboard rectangle frame drawn in 4 strokes then `window_04` stamp, `vfConstellation` nodes at the victims). Telegraph: enemies see the red circle for the full delay.
- Interactions and counterplay: see 2.4; Sketched also dodges the passive bonus by killing the tag (no). Poly on a recalling or channeling unit cancels it (hard CC).
- Bot: Q on any champion within 800; E on a champion within 650 who is not moving away fast (prediction-free: cast at current position when the target is within 400 or rooted/slowed); R when 2 or more champions within 300 of the aim point or one champion below 50% HP; W when HP below 60% and an enemy within 500.
- Balance risks: poly stacking with other hard CC bursts a squishy; two 900 ms and 1300 ms polys on short cooldown. Levers: poly ms, `POLY_SLOW_PCT`, E cd, passive +150 ms.

### 4.5 Indie (`indie`), the Game Developer, Marksman, bot, difficulty 2/3, ranged
Blurb: "Ships in early access. Crits in beta." Look: hoodie, headphones, joystick prop, palette purple and mint. Lines: pick "Playtest time.", kill "Achievement unlocked.", death "Game over, insert coin."
- Stats: HP 550 (+90) = 550 / 2080 · Mana 300 (+36) = 300 / 912 · AD 60 (+3.5) = 60 / 119.5 · Armor 23 (+3.5) = 23 / 82.5 · MR 30 (+1.2) = 30 / 50.4 · AS 0.67 (+0.022) = 0.67 / 1.044 · range 500 · MS 330.
- Passive **Crunch Counter**: every 3rd basic attack deals TRUE damage equal to 6% of the target's max HP (minimum `{ base:20, perLevel:3 }`, 30% of that vs minions, cap 150 vs non-epic monsters, 100 vs Epics). Counter is global, resets after 3 s idle. `kit.crunch { every:3, pctMaxHp:0.06, min:{ base:20, perLevel:3 }, unitPct:0.3, capMonster:150, capEpic:100, idleResetMs:3000, qCdRefundMs:1000 }`.

| Slot | Name | Type and input | Mana | CD | Range / shape | Damage / effect | CC |
| :---: | :--- | :--- | :---: | :---: | :--- | :--- | :--- |
| Q | Tumble | `dash`, tap | 30 | 5 | 300, no hit | `tumble { empowerMs:3000, bonus:{ base:25, perLevel:6, ad:0.45 }, resetAttack:true }` | none |
| W | Crash Report | `projectile`, tap | 45 | 8 | range 900, speed 1900, width 80, pierce | `dmg { base:50, perLevel:11, ad:0.6 }`, `crunchCount:true` | none |
| E | Coffee Crunch | `self`, tap | 40 | 14 | self | `shield { base:60, perLevel:11, ad:0.3 }`, `buff { as:0.35, msPct:0.15 }`, `duration:3000` | none |
| R | Gold Master | `self`, tap | 80 | 70 | self | `buff { as:0.25, crunchEvery:2 }`, `duration:7000`, refunds Q cooldown on cast | none |
- VFX: `q:'tumble'` (roll streak with controller-input ghost `trace_04`, dust `dirt_02`), `w:'crashReport'` (error-dialog sprite `window_04` flying, red X on hit `scratch_01`), `e:'crunchTime'` (energy-drink ring `ringGreen`, `spark_05` jitter), `r:'goldMaster'` (golden disc `ringGold`, `vfAnima` aura, 'GOLD' stamp). Crunch trigger: pixel-blocky burst `vfSmallHit` and number in white.
- Interactions and counterplay: Crunch true damage cannot kill Epics fast (cap), is mostly armor-agnostic so beats tanks per hit but is weak at 2400 HP relative to a 1500 HP squishy; Mod wall absorbs W; blind and disarm freeze the counter; the tumble is a short cast with no invulnerability.
- Bot: Q when a champion is within 330 (kiting, away from the nearest enemy) or to close to 450 when target HP below 40%; W on a champion within 800 and lined up; E when taking damage; R when fight with 2+ champions within 600; always auto-attacks.
- Balance risks: percent true damage vs tanks and bot-lane 2v2 burst; wave-clear is weak by design (unit 30%). Levers: `pctMaxHp`, `every`, caps, `qCdRefundMs`, R crunchEvery.

### 4.6 Mod (`mod`), the Community Moderator, Support (Warden), support, difficulty 2/3, ranged
Blurb: "Closes threads. Opens a very large cooldown." Look: headset, hoodie, banhammer prop, palette slate and red. Lines: pick "Please read the rules.", kill "Banned.", death "Appeal denied."
- Stats: HP 545 (+88) = 545 / 2041 · Mana 410 (+44) = 410 / 1158 · AD 45 (+2.6) = 45 / 89.2 · Armor 24 (+3.5) = 24 / 83.5 · MR 30 (+1.2) = 30 / 50.4 · AS 0.62 (+0.01) = 0.62 / 0.79 · range 460 · MS 330.
- Passive **Rules Are Rules**: every enemy projectile absorbed by Mod's Firewall refunds 1 s of W cooldown (max 3 s per placement). `passive.onAbsorb { refundSlot:'w', ms:1000, capMs:3000 }`.

| Slot | Name | Type and input | Mana | CD | Range / shape | Damage / effect | CC |
| :---: | :--- | :--- | :---: | :---: | :--- | :--- | :--- |
| Q | Flag Post | `target`, `targets:'enemyChamp'`, tap | 45 | 7 | 650 | `dmg { base:60, perLevel:13, ap:0.55 }`, `mark { tag:'spotted', ms:3000, max:1 }` | none |
| W | Rules of Engagement | `place`, `obj.kind:'firewall'`, tap or drag | 60 | 14 | range 450, `len:420`, `thick:28`, `ms:3500`, `orient:'perp'`, `maxActive:1`, `integrity { base:220, perLevel:45, ap:0.8 }` | blocks enemy projectiles (2.6) | none |
| E | Mute | `target`, `targets:'enemyChamp'`, tap | 55 | 13 | 600 | `dmg { base:40, perLevel:9, ap:0.4 }` | `silence { ms:1100 }` |
| R | Community Guidelines | `zone`, tap | 100 | 75 | range 700, radius 360, delay 300, duration 4500, `tickMs:250` | `ground { lingerMs:350 }` (2.7), no damage | `ground` |
- VFX: `q:'flagPost'` (red flag stake slammed into the ground, `window_04` bubble, `spotted` crosshair), `w:'ruleWall'` (translucent glass pane segment of `trace_03` text lines, ripples with `ringWhite` on each absorbed shot, cracks shown by `objHit.pct`, shatter `star_08` on break), `e:'muteHammer'` (gavel strike, `symbol_01` crossed speaker, grey `smoke_07`), `r:'noFlyZone'` (red dashed circle with `window_04` signs, `ringPurple` pulses, a faint dome that sparks `spark_07` when a cast is denied).
- Interactions and counterplay: see 2.6 and 2.7. Wire poly plus Mod ground traps a diver; Tester R trades against a wall; Stack hook is absorbed; Ops Hot Swap (a swap) is blocked by ground for the caster.
- Bot: Q on a champion within 650; E on a champion within 600 casting-capable (ranged or assassin) when an ally is within 400 of it; W when an enemy marksman or mage is within 700 and an ally is nearer than 500, aimed at the midpoint between Mod and the enemy, plus optionally the point on a `gping` line closest to the targeted ally; R when 2 or more champions within 600, or when an enemy with a known dash or blink champion (assassin, jungler) is within 700 of an ally below 60% HP.
- Balance risks: wall hard-counters pure skillshot lanes and the global shot; zone can lock escape-based champions. Levers: `integrity`, `ms`, `len`, zone radius and duration, passive refund cap.

## 5. Tasks (parallel, by file ownership)

| ID | Owner area | Files | Acceptance (playtester checks) |
| :--- | :--- | :--- | :--- |
| D1 | data | `shared/moba/champions.js` (6 champions, `SKILL_FX`, `CC_TYPES`, `CC_TUNING`, `CHAMPION_PASSIVES`, `ROLE_PICKS` additions: lex, closer top; growth jungle; wire mid; indie bot; mod support), `server/data/kitFeed.js`, i18n | `node -e "import('./shared/moba/champions.js')"` passes; 24 champions and 96 skills; every new spec key is in 3.4; every skill has a `fx` |
| D2 | data | `docs/02_CHAMPIONS_AND_SKILLS.md` (after ship), `server/game/rules.js` for any tuning constants | status legend updated; new CC rows added to doc 3.1 and 9 |
| S1 | server CC | `server/game/` CC handlers, cast gate | Wire E or R poly: target cannot cast or attack, moves slowed 35%, summoner and items work, cleanse removes it, spell shield blocks, DR 1 / 0.5 / 0.25 / immune, tag `cc:poly`. Mod R: Rush Q, Zero W swap, Pixel E, Flash denied inside the zone with `deny`, nothing spent, knockback and walking unaffected, tag `cc:ground` |
| S2 | server bleed | `server/game/moba/SkillEngine.js` and room helpers | Lex attacks add stacks to 5, ticks deal damage, R fails at 0 stacks with `kit.needBleed`, R deals true damage scaled by stacks, consumes them, refunds 50% cooldown on kill; tag `kit:bleed:<n>` on the target |
| S3 | server dash chain + lifesteal | same | Closer Q: three presses, step 3 airborne 650 ms, window 2500 ms, cd starts at end, cancelled by hard CC; lifesteal heals from all damage types incl. zones; tag `kit:dashchain` |
| S4 | server growth | same | Q kill on a minion adds 1, a small monster 1, medium 2, big 3, epic 0; stacks survive death and respawn; R fails without own Tracked (`kit.needMark`), homing dash ends if the target dies; `kit:growth` and `kit:tracked` tags |
| S5 | server crunch + tumble | same | Indie: 3 attacks trigger true damage of 6% max HP (caps on monsters), idle reset 3 s, W hit counts once, R changes to every 2nd, Q empowers the next attack and resets the attack timer; tags `kit:crunch`, `kit:tumble` |
| S6 | server firewall | projectile loop plus object code | wall absorbs enemy projectile (incl. pierce and global), allied shots pass, areas ignore it, integrity breaks the wall (`objEnd boom`), passive refunds W; swept test so a 2600 px/s shot cannot tunnel |
| S7 | server bots | SkillEngine bot code | each bot rule in section 4 holds; no bot casts into ground, no bot R without a Tracked or 3+ stacks; bots under poly or ground follow engine override |
| S8 | tests | `server` tests | one test per primitive (bleed ticks and consume, chain cancel, stack keep-on-death, poly DR and cleanse, crunch counter, firewall sweep and integrity, ground deny list) |
| C1 | client HUD | `src/entities/moba/ChampionView.js` and HUD | bleed pips (5) over the victim, chain pips (2) over Closer, `+N` Growth counter on the HUD, Tracked chevrons, crunch pips (3) over Indie, poly wireframe look, ground ring icon, all chips ignore `kit:` and `cc:` |
| C2 | client VFX | `src/entities/moba/SkillFx.js` | 24 recipe names in section 4 render with no missing-style fallback; `bleed`, `verdict`, `dashChain`, `growth`, `track`, `crunchHit`, `objHit`, `deny`, `cc poly` and `cc ground` fx handled |
| C3 | client aim + object | aim helpers, object renderer | Closer steps 2 and 3 auto-aim at the nearest enemy champion within `range + 150`; Growth R aims at the nearest `kit:tracked:growth` enemy; firewall segment renders with crack per `objHit.pct`; touch fallback works (tap = perpendicular wall, tap Q x3) |
| C4 | client OfflineSim | `src/entities/moba/OfflineSim.js` | emits the same fx and honours the same rules (2.1 to 2.7); practice swap offers all six |
| C5 | select screen | champion select, looks | blurbs, difficulty, passives, looks, picks lines present |

Dependency note: D1 first (freezes names), then S1 to S6 and C1 to C5 in parallel; S7 after S2 to S6.

## 6. Humor pass (feed and chat)

- Lex kill feed: "Lex billed {victim} for services rendered." / "Lex: your 5 stacks are non-refundable." Bot chat: "Objection, your Honor, my cooldown!"
- Closer: "Closer asked {victim} to sign here. {victim} did not read the fine print." Bot chat: "Let me loop in my manager."- Growth: "Growth hit +50 stacks. The board is thrilled." Bot chat: "We are pivoting to jungle."- Wire: "Wire reduced {victim} to a wireframe." Poly toast: "Placeholder." Bot chat: "Can we make it pop?"- Indie: "Indie shipped a patch to {victim}'s HP bar." Bot chat: "Early access, no refunds."- Mod: "Mod locked the thread. Nobody blinks out of this one." Zone toast on denied dash: "Please follow the guidelines." Wall block: "Rule 1: no projectiles."- Per-champion `lines` are written in section 4.

## 7. Risks

- Balance (hypotheses, validate by TTK at Lv 3, 6, 10, 15): Lex R refund plus bleed vs low-HP squishies; Closer lifesteal in brawls; Growth permanent stacks and Tracked R; Wire double poly at low cooldown; Indie percent true damage vs tanks; Mod wall vs global shot and zone vs escapes. Every lever is a data number.
- Fairness to Interns: all six work with a tap. Chain steps auto-aim, Growth R auto-aims at the Tracked enemy, Mod W has a default perpendicular wall, poly and ground always show an icon, a label and a timer; ground and poly cannot hard-lock more than the DR chain allows (poly is hard CC under DR, ground lasts only inside the zone). Bugs stay killable: Growth has no CC, no kit makes a unit unkillable, Epics are immune to all new CC and Crunch caps vs Epics at 100.
- Performance: no schema field, at most 5 new tags changing a few times per second per champion; bleed tick uses the existing 500 ms tick (one pass over bleeding targets, at most about 20); firewall swept test is O(projectiles x walls) with at most 14 walls per team; zone check at `OBJ_TICK_MS`; stays within the 100 synced bugs budget (no new units).
- Implementation risks: `_dealDamage` must report dealt hp for lifesteal; mark ownership changes the mark model (backward compatible when `own` absent); projectile sweep must run per movement step; summoner Flash gating needs a hook in the summoner cast path; client `autoAimsAtEnemy` needs a chain-step special case (do not change the shared function for other dashes).

## 8. Open questions
1. Resolved: ranged basic attacks are delayed shots (`_shots` in `server/rooms/TeamRoom.js`), not projectile objects, so they pass the Firewall.
2. Resolved: `scaledAmount` is `base + perLevel x (level - 1) + ratios` (`shared/moba/rules.js`); every example in this file uses it.
3. Resolved: camps have sizes `small`, `medium`, `big` (`CAMPS` in `shared/moba/rules.js`), used by Growth `stackOnKill`.
4. Resolved: ground blocks only the grounded unit's own casts; it never blocks allied portals or swaps cast by others.

## 9. Self-check
- [x] Six champions with role, lane, difficulty, passive, Q/W/E/R (mana, cd, range, damage by level, CC, shape, input).
- [x] Level 1 and 18 stats within section 8 bands (Lex HP is intentionally between Fighter and Tank).
- [x] Each champion has a unique core mechanic: bleed execute, chain dash, permanent stacks plus own-mark dash, poly, tumble plus % true counter, firewall plus ground.
- [x] No two new champions share a CC on the same shape (table in 1.1).
- [x] Poly defined like the v6.1 CC row (class, DR, cleanse, counterplay, tag `cc:poly`, fx).
- [x] Firewall blocks projectiles including `global`; ground forbids dash and blink including Flash.
- [x] No new schema field; tags and fx only; contract frozen in section 3.
- [x] Server (S#) and client (C#) tasks split by file with acceptance criteria.
- [x] Bot rules, VFX names, counterplay and risks per champion.
- [x] No standalone dash placeholders in tables, no AI or other-game names, English only.

## 10. Cross-batch decisions (normative for batches 1 to 3)

Decided in the review of the three specs. Where a batch file says otherwise, this section wins.

| # | Topic | Decision |
| :---: | :--- | :--- |
| 1 | Implementation order | Batch 1, then batch 2, then batch 3, strictly in sequence: all three D1 tasks edit `shared/moba/champions.js`, and batch 2 Recruiter R needs `killRefund { slot }` from batch 1. |
| 2 | Reserved names | Closer chain = `dashChain` (spec key, tag `kit:dashchain`, fx `dashChain`/`dashChainEnd`, style `lungeChain`). Router passive = `bounce` (fx `hop`). Viral R = `ricochet` (tag `kit:ricochet`, fx `ricochet`/`ricochetHop`/`ricochetEnd`). Pixel W keeps `chain`. Arch stance names are `base` and `flight` (never `ground`, which is the CC `cc:ground`). |
| 3 | CC uniqueness rule | Among NEW champions, a pair (CC, delivery shape) is used once. `slow` is exempt (basic CC). Fixes: Viral E is `charm` on `cone`; EM E is `disarm` on `line`; Ticket R is `root` on a ring `circle` (inner 110). |
| 4 | Ground zone (Mod R) | Denies `dash`, `blink`, `swap`, `grapple`, `attach`, `rewind pos`, `phase` and Flash for the grounded unit's own casts. Does NOT deny `charge` (unstoppable), the Ticket pull (ally-initiated), forced movement, portals, recall or walking. |
| 5 | Budget (Ledger) | Absorbs physical and magic damage only. True damage (Lex R, Indie Crunch, executes) goes straight to HP. |
| 6 | Duel ring (EM R) | Charges, dashes, blinks, grapples, knockbacks and pulls stop at the ring. Only EM and the target may cross by teleport (`rewind pos`, swap, portal). |
| 7 | Firewall (Mod W) | Absorbs hook and skillshot projectiles from Ticket Q and Cabler W. The Cabler Q anchor raycast and the Cabler R latch are not projectiles and are not absorbed. |
| 8 | Scaling formula | `scaledAmount = base + perLevel x (level - 1) + ad/ap/hp ratios` (`shared/moba/rules.js`). Every number in all three files uses it. |
| 9 | Client message | `useObj { oid }` (Ticket E) is accepted and frozen. If it is rejected later, Ticket falls back to the beckon design in batch 3 section 3.5. |
| 10 | Roles | `Juggernaut`, `Vanguard`, `Artillery`, `Warden`, `Skirmisher`, `Catcher`, `Enchanter` are display strings only. Team composition and bots use the lane. |
| 11 | Copy | No two champions share a pick, kill or death line. Closer keeps "Let's circle back."; Ledger and Roadmap use their own lines. English only in all technical files. |
| 12 | Balance tuning applied in review | Closer lifesteal cap 30% (W 5%, R 15%); Lex R `killRefund` 0.5 and `trueBleed.perStack.base` 18; Router R `mul` [0.6, 0.5, 0.4, 0.3]; Aide attach 3.5 s. All numbers remain hypotheses until playtested at Lv 3, 6, 10, 15. |
