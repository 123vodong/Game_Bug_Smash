# New Champions, Batch 2 of 3: Ledger, Roadmap, Recruiter, Arch, Cloudy, Router

**Author:** Duke Nguyen (duc.nguyen@onethesis.com)
**Date:** 2026-12-01
**Status:** design spec (🔵 planned). Nothing here is implemented. Normative companion to `docs/02_CHAMPIONS_AND_SKILLS.md` (sections 2, 3, 8, 10) and `shared/moba/champions.js`.
**Scope:** 6 champions. Batch 1 (Lex, Closer, Growth, Wire, Indie, Mod) owns polymorph CC and its own mechanics; batch 3 (EM, Cabler, Viral, Clip, Ticket, Aide) is written in parallel. Nothing below reuses their mechanics; shared names are listed in section 9 for a collision check.
**Language:** English only (all copy). No schema change anywhere: everything rides `TeamChamp.buffs` tags, existing `fx` messages and existing `TeamUnit`.
**Cross-batch decisions:** see section 10 of the batch 1 spec (reserved names, CC rules, ground deny list, implementation order). They override this file where they differ.

## 1. Roster summary

| ID | Name | Title | Role | Lane | Diff | Passive | Core mechanic (new) | Cost |
| :--- | :--- | :--- | :---: | :---: | :---: | :--- | :--- | :---: |
| `ledger` | **Ledger** | the Accountant | Juggernaut | `top` | 2/3 | Balance Sheet | Budget bar absorbs damage before HP; breaking it flips the form (Overdraft) | medium |
| `roadmap` | **Roadmap** | the Product Manager | Vanguard | `top` | 2/3 | Kickoff Meeting | Unstoppable charge that carries a group and knocks it up on arrival | medium |
| `recruiter` | **Recruiter** | the Headhunter | Assassin | `jungle` | 3/3 | Talent Pipeline | CV pickups on the ground: heal and cooldown reduction, deniable | medium |
| `arch` | **Arch** | the Software Architect | Artillery | `mid` | 3/3 | Pattern Reuse | R takes flight: slow, cannot basic attack, bombs from above, brought down by hard CC | medium |
| `cloudy` | **Cloudy** | the Cloud Engineer | Marksman | `bot` | 2/3 | Hot Migration | Two weapon forms (Edge rapid short range / Core slow long range) via the stance system | low |
| `router` | **Router** | the Network Engineer | Marksman | `bot` | 2/3 | Packet Routing | Basic attacks (and Q) bounce to a second and third target | medium |

Role labels `Juggernaut`, `Vanguard`, `Artillery` are new strings on `def.role` (display only). Balance benchmarks used: Juggernaut and Vanguard sit between Fighter and Tank (section 8.1), Artillery uses the Mage band with a longer range, Marksmen use the Marksman band.

CC matrix (no two new champions share a CC on the same shape; existing roster is not constrained):

| CC | Shape | Owner |
| :--- | :--- | :--- |
| slow | line (Q solvent) | Ledger |
| slow | zone (E) | Ledger |
| disarm | target (R solvent) | Ledger |
| knockback | circle (R overdraft) | Ledger |
| slow | projectile (Q) | Roadmap |
| airborne (plus carry displacement) | charge (R) | Roadmap |
| root | circle (W) | Recruiter |
| knockback | projectile (W base) | Arch |
| stun | circle (E flight) | Arch |
| slow | circle (R flight Land) | Arch |
| disarm | line (R core) | Cloudy |
| blind | circle (W) | Router |

Slow on circle appears only on Arch Land; slow on line only on Ledger Q; disarm on target (Ledger) differs from disarm on line (Cloudy). Everything else has no CC.

## 2. New and extended primitives (normative)

All amounts use `{ base, perLevel, ad?, ap?, hp? }` through the existing `scaledAmount`. Server (`server/game/moba/*`) and OfflineSim (`src/entities/moba/OfflineSim.js`) must implement each rule identically. Constants live in `KIT_TUNING` (champions.js) or the champion's `kit` block, never in logic.

### 2.1 Stance extensions: forced forms and stance mods (shared by Ledger, Arch, Cloudy)
- `kit.stance.forced: true`: the champion has no `type:'stance'` skill; the engine sets the stance through `setStance(ch, name, why)` (server, OfflineSim). Same side effects as a stance skill (fx `stance`, tag `kit:stance:<name>`, recast window cleared). Reset to default on respawn and `Kits.reset`.
- `kit.stance.mods = { <name>: { range?, as?, adPct?, msPct?, armorPct?, mrPct?, noAttack?, hideFrom? } }`: constant modifiers while the stance is active, recomputed by the existing buff recalc (a stance mod is a buff with no timer, tagged internally `stance:<name>`, not synced as a buff chip).
  - `range`: ABSOLUTE basic attack range in px (replaces `base.range`). Server auto-attack range checks, bot engage distance and the client range ring read `statRange(ch)`, which applies it.
  - `as` additive attack speed fraction; `adPct`, `msPct` fractions; `armorPct`, `mrPct` fractions of current armor and MR (negative = squishier); negative `msPct` clamps at the move speed floor.
  - `noAttack: true`: basic attacks are refused (same refusal path as disarm, no `cc:disarm` tag, no cleanse interaction).
  - `hideFrom: ['minion','monster','tower','melee']`: listed attacker classes cannot target or auto-attack the champion (used by flight only, see 2.5). Melee = attacker `base.range <= MELEE_MAX_RANGE` (200).
- `resolveSkill` already covers per-stance skill specs; every new stance variant below is a `stances[name]` entry. Cooldowns stay per SLOT.
- Counterplay: stance is public through `kit:stance:<name>` and the form tint; mods are not hidden information.

### 2.2 Budget (Ledger)
- Champion-level `kit.budget = { max: amount, regenDelayMs, regenPctPerSec, overdraftMs, restorePct, forms: { ok:'solvent', broke:'overdraft' }, hpFloor: 1 }`. `ch._budget` (float), `ch._budgetMax` snapshot recomputed on level up and on respawn (starts full). Also `ch._budgetHitAt`.
- Damage order in `_dealDamage`: mitigation (armor / MR) then existing shields and spell shields, then budget, then HP. Budget absorbs physical and magic damage only; true damage skips it and goes to HP. It never absorbs self-inflicted HP costs (see `budget.hpCostPct` below). Absorbed amount does not count as HP loss for execute, lifesteal-on-damage or low-HP triggers (a budget-absorbed hit shows a grey number, fx `hit` gains optional `abs` field in px of floating text, client-only).
- Regen: no damage taken for `regenDelayMs` (5000) and form `solvent`: `+regenPctPerSec x max` per second (continuous, fractional kept server-side). Damage dealt BY Ledger does not delay regen.
- Break: the hit that takes `_budget` to 0 sets form `overdraft` through `setStance`, `_overdraftUntil = now + overdraftMs` (6000), emits fx `budget { ev:'break' }`. Overflow damage from that same hit goes to HP. While overdraft: budget stays 0, no regen, the overdraft `mods` apply.
- Exit: at `_overdraftUntil` (or earlier through Bailout) the form returns to `solvent` and `_budget = restorePct x max` (0.35). Fx `budget { ev:'restore' }`.
- Spec keys on any skill: `budget: { gainPct }` (adds `gainPct x max`, solvent only, ignored in overdraft, counts as a shield for passives and augments); `budget: { endOverdraft:true, restorePct, hpCostPct, nonLethal:true }` (Bailout: only valid in overdraft, else cast fails with nothing spent; costs `hpCostPct x maxHp` HP through `_dealDamage` flagged `selfCost` (bypasses budget, armor, shields), clamped to leave 1 HP).
- Sync: tag `kit:budget:<0-100>` = percent of max, multiple of 5 (changes at most a few times per second), plus `kit:stance:solvent|overdraft`. Visible to all.
- Offline: identical rules; no per-tick fx.
- Bots: no special logic besides the W hints in 3.1.
- Counterplay: burst through the bar (it is finite), or play around the 6 s Overdraft window: the form is faster but takes about 40% more damage from armor and MR loss. Ledger can end it early only at a HP price. Budget regen needs 5 s without damage, so poke is "free" only until sustained pressure.

### 2.3 Charge (Roadmap R) and Unstoppable
- `type:'charge'` + `charge = { windupMs, range, speed, grabRadius, maxCarry, maxCarryNonChampion, landRadius, emptyRefundPct, unstoppable:true }`; top-level `dmg`, `airborne {ms}` are the ARRIVAL effects. Aim is a direction (auto-aim: nearest enemy champion within `range + 150`, else facing).
- Windup (`windupMs` 300): Roadmap is locked in place with `moveSlow 0.5`, no other cast; fx `rush { phase:'wind' }` sent to both teams carries the lane as a line telegraph (`range` x `2 x grabRadius`). A stun, airborne, charm, fear, taunt or suppress in the windup cancels the cast (mana spent, no cooldown refund, cd 50%).
- Go: Roadmap moves along the locked direction at `speed` (px/s) until `range` is covered or the next step is blocked (wall, barricade, barrier, duel ring: `nav.clipMove` and `_clipObjs`). Fx `rush { phase:'go' }`.
- Unstoppable (`ch._unstoppableUntil`, set for the whole go phase): every CC application (`_applyCC`, knockback, pull, carry) against Roadmap is ignored, fx `ccBlock { why:'unstoppable' }` (extends the `why` enum: 'shield' | 'immune' | 'unstoppable'); CC already present is NOT cleansed (he cannot START the cast while stunned anyway). Damage, slows below the CC line, marks and untargetability by others still apply normally. He remains killable. Tag `kit:charge:1` while in windup or go.
- Grab: each `OBJ_TICK_MS` step (and every movement step, whichever is finer) any enemy champion, minion or non-epic monster within `grabRadius + unit radius` of Roadmap that is not yet carried is carried, nearest first, up to `maxCarry` (4) with champions before others. Spell shield blocks the grab for that unit (consumed, fx `ccBlock why:'shield'`); untargetable and stasis units are skipped; structures, objects, pets and Epic monsters are never carried. Carried units are displaced exactly like a knockback victim (cannot move, attack or cast; no DR; not a new CC type; cleanse and spell shield do not break it, only stasis/untarget windows that begin mid-carry release the unit at its current position). Carried position = Roadmap position plus a fixed lateral offset in a 160 px fan, wall-clipped.
- Land (go ends): every carried unit is released around Roadmap inside `landRadius` (230) via `nearestFree`, takes `dmg`, and gets `airborne` through the standard pipeline (hard CC, DR chain applies, spell shield was already consumed at grab, so a carried champion cannot be re-shielded). Non-carried enemies inside `landRadius` get `dmg x 0.5` and no CC. Fx `rush { phase:'land', ids:[...] }`.
- Empty charge (nobody carried): no landing effect, cooldown cut by `emptyRefundPct` (0.5).
- Sync: `kit:charge:1`, fx `rush` (both teams). Offline identical.
- Bots: cast when 2+ enemy champions are within `range` in the aim cone (width `2 x grabRadius`) or 1 enemy champion with HP < 40% within `range`, and at least one allied champion within 900 of the landing point or the landing point is inside an allied tower range. Never cast with no enemy champion in the lane. They aim at the enemy centroid.
- Counterplay: the windup is a public line; sidestep, flash or dash out before contact; block the lane with a barricade or barrier (the charge stops, the group is released with no airborne because it never "arrives": the Land step still applies to carried units, but at the barrier edge, so a barrier ahead of the group shortens the carry); kill him (he is not tanky mid-charge); untargetable windows dodge the grab; spell shield eats one unit's grab.

### 2.4 CV pickups (Recruiter)
- Champion-level `kit.cv = { r:50, ms:12000, max:6, deny:true, heal: amount, cdrMs:{ q:700, w:700, e:700, r:350 }, capMs:4000, capWindowMs:6000, onSkillHit:{ perVictim:1, victimGapMs:2000, atVictim:true }, onTakedown:2 }`.
- A CV is an fx-only object: not in `state.units`, no HP, does not count toward `MAX_OBJECTS_PER_TEAM`; instead capped per champion by `kit.cv.max` (oldest removed first, fx `objEnd by:'expire'`). Ground point = `nearestFree`. Lifetime `ms`. Created by:
  1. a champion skill hit by Recruiter drops 1 CV at the victim (per victim at most once per `victimGapMs`);
  2. a takedown (kill or assist) drops `onTakedown` CVs at the victim's death point;
  3. spec key `cvDrop: { n, at:'origin'|'target' }` on a skill (E drops at origin).
  Minion and monster hits drop nothing (no jungle sustain exploit).
- Collect (`OBJ_TICK_MS` scan): Recruiter within `r + unit radius` collects: heal `heal`, and each of Q, W, E, R cooldown reduced by `cdrMs[slot]` (not below now), subject to `capMs` of total reduction per rolling `capWindowMs`; past the cap the CV still heals but gives no CDR. Allies and bots never collect another champion's CV. An ENEMY champion (not minion, not pet) walking onto a CV destroys it (`deny`), no effect for them.
- Spec key `cvCollect: { radius }` (R): at cast, every live own CV within `radius` (900) is collected at once (staggered 60 ms apart for the fx; each applies heal and CDR with the same cap).
- Sync: fx `obj { oid, kind:'cv', sid, team, x, y, ms }` and `objEnd { oid, by:'take'|'deny'|'expire', id? }` (extends `objEnd` with optional `by`, `id`); tag `kit:cv:<0-6>` = live CV count (all viewers; enemies see the CVs themselves, so there is no hidden information). Offline identical.
- Bots: walk to a CV within 300 px when no enemy champion is within 500; never chase one into an enemy-held zone. R uses `cvCollect` as a free bonus.
- Counterplay: CVs are visible and deniable (step on them), last 12 s, cannot be hoarded (max 6) and the cap prevents infinite resets; CDR is on a sub-linear ladder (R gets half).

### 2.5 Flight (Arch R)
- `type:'flight'` + `flight = { ms, downOnStun:true, hideFrom:['minion','monster','tower','melee'] }`. Cast: `setStance(ch,'flight')`, `_flightUntil = now + ms`, applies the `flight` stance mods (`msPct -0.30` = about 231 MS, `noAttack:true`, `hideFrom`). Flight never leaves the map and still collides with walls (no terrain crossing); it ignores unit collision.
- While in flight: basic attacks refused; minions, monsters, towers and melee champions cannot target or attack him; ranged champions' basic attacks and ALL skills (including point-and-click, skillshots, areas, zones) work normally; he can be slowed and damaged.
- Ends at `_flightUntil`, on the R recast `Land` (R in flight resolves to the stance variant, free of mana, cooldown unaffected), or when any of stun, airborne, charm, fear, taunt, suppress lands on him (`ccBreak why:'cancel'`, fx `flight { on:0, why:'downed' }`); the CC itself still applies after he is brought down, and he takes no fall damage. Ending flight by natural expiry or Land sets `_landedAt` (no effect). R cooldown starts at the first cast.
- Death, respawn, recall and `Kits.reset` clear flight. Recall cannot start in flight (Land first).
- Sync: `kit:stance:flight`; fx `flight { sid, on:1|0, ms, why? }` to both teams. Offline identical.
- Bots: cast R when an enemy champion is within 700 and Arch is above 50% HP with no enemy melee champion within 300 (they cannot hit him anyway); while flying, treat flight Q, W, E as standard casts at the nearest enemy champion, and Land when `_flightUntil - now < 700` or HP < 30%.
- Counterplay: hard CC brings him down instantly (the designed answer); ranged auto-attackers and skillshots still hit; he is slow, so skillshot dodging by a team is hard but his own targets can walk out of 0.4 s to 0.65 s telegraphs. The telegraphs are public.

### 2.6 Bounce (Router)
- `kit.bounce = { count, range, mul:[...], fromChampion:'champions-first', fromMinion:'minions-only', excludeStructures:true }`; also usable as `bounce` on a `projectile` spec (bounce on first hit) and as `buff.bounce` (override while active, e.g. R). `mul[i]` multiplies the PRIMARY hit's resolved damage for bounce i; each bounce runs its own armor / MR calc and uses the primary damage type.
- Basic attack: on hit, Router's primary resolves exactly as today (on-hit effects, lifesteal, passives, marks stay primary-only). Then up to `count` instant bounces: next target = nearest valid enemy to the previously hit unit within `range`, not hit yet by this chain. Valid: living, visible to Router's team, targetable (no untarget or stasis), a champion, minion or non-epic monster (never structures, objects, pets or Epics). Preference: when the primary is a champion the chain prefers champions (then others); when the primary is a minion or monster the chain stays on minions and monsters (no poke through the wave). Marked `scanned` targets (Router W) win ties and are picked first inside the range.
- Blind: a MISSED (blinded) attack bounces nothing. Disarm and stun block the attack, so nothing bounces.
- Fx `hop { sid, x0, y0, x1, y1, n, color }` per bounce (n = bounce index, thin beam 120 ms). Max 4 hops per attack, 12 per second per champion (perf cap `KIT_TUNING.BOUNCE_FX_PER_SEC`).
- Sync: no tag (it is a passive); the R buff uses the normal buff chip with the new key `bounce` rendered as a "+3 hops" label. Offline identical.
- Bots: default basic attack logic; R when 2+ enemy champions are within 450 of each other and Router is within 520 of one, or when pushing a wave of 4+ minions near an enemy tower.
- Counterplay: spread out, stand away from minions and monsters, kill the target the chain starts on (no start, no bounce), blind and disarm him.

### 2.7 Summary of changes to existing contracts
| Item | Change |
| :--- | :--- |
| `kit.stance` | adds `forced`, `mods` |
| `kit` | adds `budget`, `cv`, `bounce` |
| spec types | adds `charge`, `flight` |
| spec keys | adds `budget{...}`, `cvDrop`, `cvCollect`, `bounce`, `charge{...}`, `flight{...}` |
| `ccBlock.why` | adds `'unstoppable'` |
| `obj.kind` | adds `'cv'` (fx only, own cap) |
| `objEnd` | adds optional `by`, `id` |
| `hit` | adds optional `abs` (client text only) |
| `KIT_TUNING` | adds `MELEE_MAX_RANGE: 200`, `MAX_CV_PER_CHAMP: 6`, `BOUNCE_FX_PER_SEC: 12` |
| `kit:` tags | adds `budget`, `cv`, `charge` (parse with existing `parseKitTags`) |
| `NO_ENEMY_AIM_TYPES` | adds `'flight'` (charge auto-aims like a line) |

## 3. Champion sheets

Flat part of an amount at level L is computed as `base + perLevel x (L - 1)` for the L3 / L10 / L18 columns (this is exactly `scaledAmount` in `shared/moba/rules.js`). Mana in mana points, cooldowns in seconds.

### 3.1 Ledger, the Accountant (`ledger`)
- Role Juggernaut, lane `top`, difficulty 2/3, melee 125, emoji 🧾, color `0x2e7d5b`, palette `[0x2e7d5b, 0xf4e04d]`, look: vest, visor, prop calculator.
- Blurb: "Every hit is an expense. Every kill is a write-off. Nobody has ever audited him and lived."
- Stats Lv1 / Lv18: HP 640 (+104) / 2408; Mana 280 (+30) / 790; AD 60 (+3.8) / 124.6; Armor 36 (+4.6) / 114.2; MR 34 (+2) / 68; AS 0.64 (+0.01) / 0.81; MS 335. (HP is below Stack and Brick because the budget bar adds about 17% effective HP.)
- Passive **Balance Sheet** (`balance_sheet`): see 2.2. Budget max `{ base 70, perLevel 16, hp 0.05 }` (about 144 / 282 / 462 at L3 / L10 / L18); regen after 5 s, +6% per second; break: Overdraft 6 s (MS +20%, AS +30%, AD +10%, armor and MR -30%); exit with budget 35%.
- Stance mods: `solvent: {}`; `overdraft: { msPct 0.2, as 0.3, adPct 0.1, armorPct -0.3, mrPct -0.3 }`.

| Slot | Name | Type | Mana | CD | Range | Numbers (L3 / L10 / L18 flat) | CC | Input |
| :---: | :--- | :---: | :---: | :---: | :---: | :--- | :--- | :---: |
| Q solvent | **Audit Trail** | `line` 480 x 130, delay 250 | 35 | 7 | 480 | dmg `{60,13,ad .6,hp .03}`: 86 / 177 / 281 | slow 30% 1500 ms | tap, aim |
| Q overdraft | **Write-Off** | `dash` hitRadius 85 | 30 | 6 | 380 | dmg `{55,12,ad .75}`: 79 / 163 / 259 | none | tap, direction |
| W solvent | **Quarterly Close** | `self` | 40 | 14 | 0 | `budget.gainPct 0.30`, buff dmgReduction 0.2 for 2000 ms | none | tap |
| W overdraft | **Bailout** | `self` | 0 | 20 | 0 | ends Overdraft, budget to 50%, costs 12% max HP (non lethal) | none | tap |
| E | **Compound Interest** | `zone` self | 45 | 12 | 0 | radius 250, 3000 ms, tick 500, dmg `{18,4,ad .2,hp .015}`: 26 / 54 / 86 per tick | slow 30% 700 ms | tap |
| R solvent | **Foreclosure** | `target` enemyChamp | 100 | 72 | 420 | dmg `{150,22,ad .7,hp .06}`: 194 / 348 / 524; `budget.gainPct 0.30` | disarm 1800 ms, slow 30% 1500 ms | tap, click |
| R overdraft | **Liquidation** | `circle` self r340, delay 200 | 100 | 72 | 0 | dmg `{180,24,ad .8}`: 228 / 396 / 588; `healOnHit {40,8,hp .03}` per champion | knockback 220 | tap |

- VFX (`SKILL_FX`): `{ q: 'auditLine', w: 'ledgerClose', e: 'interestAura', r: 'foreclose' }`; Overdraft variants carry inline `fx`: Q `writeOffDash`, W `bailout`, R `liquidate`.
- Bots: Q line when target within 430; Q overdraft dash when target within 380; W solvent (`bot:'self'`) when budget < 40% and an enemy champion is within 600; W overdraft when HP < 45% and an enemy champion is within 700; E when 1+ enemy champion within 250; R solvent on enemy champion HP < 60% in range; R overdraft when 2+ enemy champions within 340 or HP < 40%. Retreat logic ignores the budget (HP only).
- Interactions: Overdraft hands the enemy a kill window, but the +20% MS lets Ledger disengage or chase. Foreclosure's disarm shuts down marksmen (not casters).
- Risks: Budget plus armor stacking can make him too tanky in solvent; knob: `max.hp 0.05`, `regenPctPerSec`, `restorePct`. Overdraft too weak means "just kite 6 s": knob `overdraftMs`, `mods`. HP cost on Bailout must never make a Ledger suicide-prone: it is non lethal and clamps at 1 HP.

### 3.2 Roadmap, the Product Manager (`roadmap`)
- Role Vanguard, lane `top`, difficulty 2/3, melee 125, emoji 🗺️, color `0x3f8cff`, palette `[0x3f8cff, 0xfff1a8]`, look: shirt, lanyard, prop sticky notes.
- Blurb: "Moves fast and breaks timelines. Has never once shipped on the original date."
- Stats Lv1 / Lv18: HP 630 (+105) / 2415; Mana 300 (+32) / 844; AD 62 (+3.8) / 126.6; Armor 34 (+4.4) / 108.8; MR 33 (+1.8) / 63.6; AS 0.65 (+0.01) / 0.82; MS 340.
- Passive **Kickoff Meeting** (`kickoff`): the first skill that hits each enemy champion (per 8 s per champion, up to 3 champions) shields Roadmap for 6% max HP for 3 s.

| Slot | Name | Type | Mana | CD | Range | Numbers (L3 / L10 / L18 flat) | CC | Input |
| :---: | :--- | :---: | :---: | :---: | :---: | :--- | :--- | :---: |
| Q | **Sticky Note** | `projectile`, speed 1600, width 70 | 40 | 7 | 620 | dmg `{60,13,ad .6,hp .03}`: 86 / 177 / 281 | slow 40% 1500 ms | tap, aim |
| W | **Stakeholder Shield** | `self` | 45 | 13 | 0 | shield `{80,16,hp .08}`: 112 / 224 / 352 (flat) for 2500 ms, buff msPct 0.2, dmgReduction 0.2 | none | tap |
| E | **Pivot** | `dash` hitRadius 90, `recast {ms:3000, mode:'back'}` | 45 | 11 | 420 | dmg `{55,12,ad .6}`: 79 / 163 / 259; recast returns to the start point for free | none | tap, direction |
| R | **Hard Deadline** | `charge` (2.3) | 100 | 80 | 760 | land dmg `{170,26,ad .6,hp .06}`: 222 / 404 / 612; non-carried 50%; `airborne` 900 ms; windup 300, speed 1500, grabRadius 75, maxCarry 4, maxCarryNonChampion 2, landRadius 230, emptyRefund 0.5 | airborne (hard) | tap, direction |

- VFX: `{ q: 'stickyNote', w: 'stakeholder', e: 'pivotBack', r: 'deadlineRush' }`.
- Bots: Q when target within 580; W when 2+ enemies within 350 or HP < 50% with an enemy within 450; E to close on an enemy champion within 420, recast back when HP < 35%; R per 2.3.
- Interactions: carrying a group into allied tower range or an ally's AoE is the win condition. Spell shield is the anti-Roadmap tool. Combos with Brick (barricade behind the landing) are denied by design: barriers stop the carry.
- Risks: unstoppable plus carry on a 760 px lane is strong on open ground; knobs: `range`, `maxCarry`, `windupMs`, `cd`. Carrying minions must not drag the wave out of the lane for free (champions first, minions only fill spare slots; knob `maxCarryNonChampion 2`).

### 3.3 Recruiter, the Headhunter (`recruiter`)
- Role Assassin, lane `jungle`, difficulty 3/3, melee 125, emoji 🧲, color `0xe0447c`, palette `[0xe0447c, 0x222b3a]`, look: suit, earpiece, prop briefcase.
- Blurb: "Your skills are a great fit for her pipeline. Her pipeline is your health bar."
- Stats Lv1 / Lv18: HP 575 (+94) / 2173; Mana 300 (+34) / 878; AD 65 (+4.1) / 134.7; Armor 27 (+4) / 95; MR 32 (+1.6) / 59.2; AS 0.67 (+0.012) / 0.874; MS 350.
- Passive **Talent Pipeline** (`talent_pipeline`): 2.4. CV: heal `{20,3.5,ad .08}` (27 / 52 / 80), CDR 0.7 s on Q, W and E and 0.35 s on R per CV, cap 4 s per 6 s, lifetime 12 s, max 6.

| Slot | Name | Type | Mana | CD | Range | Numbers (L3 / L10 / L18 flat) | CC | Input |
| :---: | :--- | :---: | :---: | :---: | :---: | :--- | :--- | :---: |
| Q | **Cold Call** | `projectile`, speed 1900, width 56 | 30 | 6 | 720 | dmg `{55,12,ad .65}`: 79 / 163 / 259 | none | tap, aim |
| W | **Non-Compete Clause** | `circle` r170, delay 500 | 45 | 12 | 500 | dmg `{50,11,ad .45}`: 72 / 149 / 237 | root 1000 ms | tap, aim |
| E | **Poach** | `dash` toTarget, stopAtFirst, hitRadius 65 | 40 | 9 | 480 | dmg `{65,14,ad .8}`: 93 / 191 / 303; `cvDrop {n:2, at:'origin'}` | none | tap, enemy |
| R | **Headhunted** | `target` enemyChamp | 90 | 68 | 480 | dmg `{130,22,ad .9}`: 174 / 328 / 504; `execute {missingHpPct 0.4}`; `killRefund { pct:1, slot:'e' }` (batch 1 key); `cvCollect {radius 900}` | none | tap, click |

- VFX: `{ q: 'coldCall', w: 'nonCompete', e: 'poach', r: 'headhunted' }`; pickup fx style `cvDrop` for the `obj kind 'cv'`.
- Bots: Q poke at 600; W when target within 500 and Recruiter HP > 50%; E to engage an enemy champion with HP < 65%, then walks back over the dropped CVs; R on enemy champion HP < 50%; CV walk rule in 2.4.
- Interactions: E drops CVs where she jumped from, so a retreat path pays her back. An enemy stepping on them is a visible denial play. R reels in the whole trail for a mid-fight CDR burst.
- Risks: snowball (CDR on takedown loops). Knobs: `capMs`, `onTakedown`, CV heal. CV and the E origin drop must not stack past `max 6`.

### 3.4 Arch, the Software Architect (`arch`)
- Role Artillery, lane `mid`, difficulty 3/3, ranged 520, emoji 📐, color `0x8a6cff`, palette `[0x8a6cff, 0xe8e8ff]`, look: blazer, glasses, prop blueprint tube.
- Blurb: "Draws the system on a whiteboard. Then drops it on you from the cloud."
- Stats Lv1 / Lv18: HP 510 (+84) / 1938; Mana 440 (+44) / 1188; AD 47 (+2.9) / 96.3; Armor 20 (+3.3) / 76.1; MR 30 (+1.2) / 50.4; AS 0.63 (+0.01) / 0.80; range 520; MS 330.
- Passive **Pattern Reuse** (`pattern_reuse`): casting a skill reduces the cooldown of each OTHER non-R skill by 0.4 s (once per cast, not on recast).
- Stance `kit.stance = { names:['base','flight'], default:'base', forced:true, affectsSkills:true, mods:{ flight:{ msPct -0.30, noAttack:true, hideFrom:['minion','monster','tower','melee'] } } }`.

| Slot | Name | Type | Mana | CD | Range | Numbers (L3 / L10 / L18 flat) | CC | Input |
| :---: | :--- | :---: | :---: | :---: | :---: | :--- | :--- | :---: |
| Q base | **Monolith Drop** | `circle` r170, delay 650 | 55 | 7 | 720 | dmg `{65,15,ap .6}`: 95 / 200 / 320 | none | tap, aim |
| Q flight | **Bombard** | `circle` r160, delay 400 | 30 | 2.2 | 650 | dmg `{45,10,ap .4}`: 65 / 135 / 215 | none | tap, aim |
| W base | **Event Bus** | `projectile` pierce, speed 1500, width 90 | 50 | 9 | 760 | dmg `{55,12,ap .5}`: 79 / 163 / 259 | knockback 140 | tap, aim |
| W flight | **Carpet Run** | `line` 700 x 140, delay 350 | 40 | 6 | 700 | dmg `{50,11,ap .35}`: 72 / 149 / 237 | none | tap, aim |
| E base | **Circuit Breaker** | `self` | 40 | 12 | 0 | shield `{60,12,ap .3}`: 84 / 168 / 264 for 1500 ms; buff msPct 0.30 | none | tap |
| E flight | **Server Crash** | `circle` r150, delay 650 | 50 | 8 | 600 | dmg `{60,13,ap .45}`: 86 / 177 / 281 | stun 700 ms | tap, aim |
| R base | **Cloud Migration** | `flight` (2.5) | 100 | 85 | 0 | duration 5000 ms; stance `flight` | none | tap |
| R flight | **Land** | `circle` self r300, delay 0 | 0 | 0 (R cd unaffected) | 0 | dmg `{80,14,ap .4}`: 112 / 232 / 366; ends flight | slow 50% 1500 ms | tap |

- VFX: `{ q: 'monolith', w: 'eventBus', e: 'breaker', r: 'cloudMigrate' }`; flight variants inline: Q `bombard`, W `carpetRun`, E `serverCrash`, R `landSlam`.
- Bots: base-form Q/W at 600 on champions; E when enemy within 350 and HP < 70%; R per 2.5.
- Interactions: first pick against melee comps; lethal to bruisers who cannot touch him, weak to Wire-style or any hard CC (batch 1 CCs bring him down too). Combos with Ledger's slow on the same target are an intended duo-lane pairing only if both are on the same team.
- Risks: bombardment volume (a 5 s window of about 3 Q, 1 W, 1 E plus Land). Knobs: flight Q cd (2.2), `ms` (5000), flight dmg numbers, `msPct`. Ranged enemies must be able to answer: do not add `untarget` or reduce `hideFrom` classes.

### 3.5 Cloudy, the Cloud Engineer (`cloudy`)
- Role Marksman, lane `bot`, difficulty 2/3, emoji ☁️, color `0x3fc6ff`, palette `[0x3fc6ff, 0xffffff]`, look: hoodie, headset, prop tablet.
- Blurb: "Spins up a new weapon every ten seconds and sends you the invoice."
- Stats Lv1 / Lv18: HP 548 (+88) / 2044; Mana 300 (+36) / 912; AD 59 (+3.5) / 118.5; Armor 22 (+3.4) / 79.8; MR 30 (+1.2) / 50.4; AS 0.66 (+0.024) / 1.068; MS 330; base range 400 (Edge), 600 (Core).
- Stance `kit.stance = { names:['edge','core'], default:'edge', affectsSkills:true, mods:{ edge:{ range 400, as 0.25 }, core:{ range 600, as -0.20, adPct 0.15 } }, botPref:{ near:'edge', far:'core', dist:450 } }`. The stance skill W is a normal `type:'stance'` skill (cycle, free, short cd), exactly like Mop.
- Passive **Hot Migration** (`hot_migration`): switching form empowers the next basic attack within 3 s: +40% damage; Edge: also slows 20% for 1 s; Core: pierces to a second target in line (50% damage).

| Slot | Name | Type | Mana | CD | Range | Numbers (L3 / L10 / L18 flat) | CC | Input |
| :---: | :--- | :---: | :---: | :---: | :---: | :--- | :--- | :---: |
| Q edge | **Autoscale Burst** | `cone` 70 deg, delay 100 | 25 | 4 | 330 | dmg `{52,11,ad .65}`: 74 / 151 / 239 | none | tap, aim |
| Q core | **Cold Storage** | `projectile`, speed 2000, width 60 | 35 | 6 | 900 | dmg `{70,15,ad .8}`: 100 / 205 / 325 | none | tap, aim |
| W | **Switch Region** | `stance` | 0 | 4 | 0 | cycle `['edge','core']`, buff msPct 0.1 for 1000 ms | none | tap |
| E | **Spot Instance** | `dash` directional | 35 | 11 | 320 | buff msPct 0.2 for 1500 ms | none | tap, direction |
| R edge | **Load Spike** | `self` | 80 | 60 | 0 | buff as 0.35, msPct 0.15 for 5000 ms | none | tap |
| R core | **Orbital Strike** | `line` 1000 x 140, delay 650 | 100 | 70 | 1000 | dmg `{170,24,ad .85}`: 218 / 410 / 578 | disarm 1200 ms | tap, aim |

- VFX: `{ q: 'autoscale', w: 'regionSwitch', e: 'spotHop', r: 'loadSpike' }`; Core inline fx: Q `coldStorage`, R `orbital`.
- Bots: stance by `botPref` (at most one toggle per 2 s); Q by form; E when HP < 45% and an enemy is within 350; R edge when an enemy champion is within 400; R core on enemy HP < 55% in range.
- Interactions: Edge is a bruiser-killer, Core a siege and poke form. The switch is a public tint plus a ring.
- Risks: Edge AS plus R AS may burst too hard (knob: `mods.edge.as`, `R as`); Core 600 range outranging mages at 450. Keep per-form numbers visible in the tooltip; the engine reads `statRange`.

### 3.6 Router, the Network Engineer (`router`)
- Role Marksman, lane `bot`, difficulty 2/3, ranged 500, emoji 🛜, color `0x2ee6a6`, palette `[0x2ee6a6, 0x1f2937]`, look: polo, lanyard, prop patch cable.
- Blurb: "Every packet has a route. Yours leads straight to the respawn screen."
- Stats Lv1 / Lv18: HP 550 (+87) / 2029; Mana 300 (+34) / 878; AD 58 (+3.3) / 114.1; Armor 22 (+3.4) / 79.8; MR 30 (+1.2) / 50.4; AS 0.66 (+0.022) / 1.034; range 500; MS 330. (AD and AS sit slightly below the marksman band on purpose: bounces are free damage.)
- Passive **Packet Routing** (`packet_routing`): `kit.bounce = { count:2, range:350, mul:[0.55, 0.35], ... }` (2.6).

| Slot | Name | Type | Mana | CD | Range | Numbers (L3 / L10 / L18 flat) | CC | Input |
| :---: | :--- | :---: | :---: | :---: | :---: | :--- | :--- | :---: |
| Q | **Ping Burst** | `projectile`, speed 1900, width 56, `bounce {count 2, range 400, mul [0.6,0.4]}` | 35 | 6 | 700 | dmg `{55,12,ad .65}`: 79 / 163 / 259 | none | tap, aim |
| W | **Port Scan** | `circle` r220, delay 400 | 45 | 10 | 600 | dmg `{40,9,ad .4}`: 58 / 121 / 193; `mark {tag:'scanned', ms 3000}` | blind 1000 ms | tap, aim |
| E | **Reroute** | `dash` directional | 35 | 11 | 340 | buff msPct 0.2 for 2000 ms | none | tap, direction |
| R | **Broadcast Storm** | `self` | 100 | 70 | 0 | buff `bounce {count 4, range 450, mul [0.6,0.5,0.4,0.3]}`, as 0.25, for 5000 ms | none | tap |

- VFX: `{ q: 'pingBurst', w: 'portScan', e: 'reroute', r: 'broadcast' }`; passive fx `hop`.
- Bots: Q when 2+ enemy units are within 400 of the target; W on enemy champion within 560 (aim at its position); E when HP < 45% and an enemy within 350; R per 2.6.
- Interactions: wave clear and teamfight value, weak at 1v1 duels (bounces split). Marked `scanned` targets attract chains: a mark-then-burst combo is the learned skill.
- Risks: minion-wave pushing and tower dive (bounces ignore structures but hit minions). Knobs: `mul`, `count`, `range`, `R mul`. Perf: at most 4 hops per attack, fx throttled to 12 per second (2.6).

## 4. Visual recipes (SKILL_FX style names, assets from `assets/moba/vfx` and `assets/moba/fb` only)

Telegraph = what caster and enemies see before the hit. Style names are new; all recipes reuse existing Kenney particles and `SHAPES.*` helpers.

| Skill | Style | Recipe | Motion | Telegraph |
| :--- | :--- | :--- | :--- | :--- |
| ledger.q | auditLine | line; trace_03 strip with window_04 ledger icons, green tint | strip slams down, icons pop | red rectangle 250 ms |
| ledger.q (od) | writeOffDash | dash; scratch_01 red strikes, orange afterimage | afterimages trail | direction arrow |
| ledger.w | ledgerClose | ring circle_03 with coin star_06 spin; gold | ring contracts into the body, bar flashes | none |
| ledger.w (od) | bailout | red page flip symbol_01, smoke_04 burst | bar refills in a swipe, HP number drops | none |
| ledger.e | interestAura | zone; coin particles star_06 drifting up, green ring | rotates slowly | none (self) |
| ledger.r | foreclose | target; chain trace_04, padlock window_04, disarm icon | chain snaps tight | red outline on target |
| ledger.r (od) | liquidate | circle; sale tags symbol_01 burst, dirt_01 ring | ring expands, tags fly out | ring 200 ms |
| roadmap.q | stickyNote | projectile; yellow square flare_01, small tail | tumbles | thin lane |
| roadmap.w | stakeholder | shield; blue hexes circle_03 plus checkmarks | ring around the body | none |
| roadmap.e | pivotBack | dash; arrow trail trace_03 | recast pulls back with reverse ghost | none |
| roadmap.r | deadlineRush | charge; speed lines, calendar page flares, dirt_01 under, white wake | carried units in a tight fan, trail of red date stamps | red lane, width 150, 300 ms |
| recruiter.q | coldCall | projectile; magic_01 phone ring, pink | spinning | thin lane |
| recruiter.w | nonCompete | circle; contract sheet scratch_01 lines, root ropes | paper drops, ropes grow | ring 500 ms |
| recruiter.e | poach | dash; briefcase flare, ghost at origin | afterimage plus 2 CV sheets fall | none |
| recruiter.r | headhunted | target; trace_04 lines from every CV to her, flash | CVs fly in, hit flash | outline on target |
| cv (obj) | cvDrop | paper sprite (symbol_01) with soft glow, 12 s fade, pink ring `ringGold.webp` | bobbing; enemy step = crumple | visible to everyone |
| arch.q | monolith | circle; stone block from above, dirt_01 | block drops | red ring 650 ms |
| arch.q (flight) | bombard | circle; small packets, smoke_04 | rapid drops | ring 400 ms |
| arch.w | eventBus | projectile pierce; trace_03 bus, spark_05 | punching shove | thin lane |
| arch.w (flight) | carpetRun | line; row of blasts | blasts march | rectangle 350 ms |
| arch.e | breaker | shield; ring circle_03, switch icon | flick | none |
| arch.e (flight) | serverCrash | circle; static, glitch window_04 | collapse | ring 650 ms |
| arch.r | cloudMigrate | self; cloud puffs smoke_03 lift the body, shadow shrinks | body rises 80 px with a ground shadow | none |
| arch.r (flight) | landSlam | circle; shockwave, dirt_01 | body drops | ring 0 ms |
| cloudy.q (edge) | autoscale | cone; cluster of small bolts spark_05 | spread | wedge 100 ms |
| cloudy.q (core) | coldStorage | projectile; frost blue flare, trail | straight | thin lane |
| cloudy.w | regionSwitch | ring around the head, cloud icon changes color | spin | none |
| cloudy.e | spotHop | dash; cloud puffs | hop | direction arrow |
| cloudy.r (edge) | loadSpike | self; speed lines, server LEDs flicker | flicker | none |
| cloudy.r (core) | orbital | line; sky beam light_01, circle_03 at impact | beam from above | rectangle 650 ms |
| router.q | pingBurst | projectile; green packet; hop beams on bounce | straight then bend | thin lane |
| router.w | portScan | circle; radar sweep twirl_01 plus crosshair for `scanned` | sweep, marks pop | ring 400 ms |
| router.e | reroute | dash; cable trail trace_03 | hop | direction arrow |
| router.r | broadcast | self; antenna rings circle_03 radiate | pulses | none |
| router hop fx | routeHop | beam trace_03 between victims, 120 ms | n index staggers 40 ms | none |

Generic status visuals: Overdraft form tint red with a cracked bar (`kit:budget`); flight body lift `AIR_LIFT_PX` 70 and ground shadow; charge `kit:charge` plus the `rush` fx; unstoppable shows a white outline pulse (client uses `kit:charge`); Edge form cyan, Core form deep blue.

## 5. Contract (frozen before dev starts)

**No schema change.** No new client to server message. All casts use the existing `cast` message `{ slot, x, y, id?, x2?, y2?, ph?, mm? }`.

Server to client, new and extended `fx` kinds (OfflineSim emits identical kinds and fields):
| k | fields | meaning |
| :--- | :--- | :--- |
| `budget` | id, ev ('break'|'restore'|'gain'), pct (0-100), x, y | Ledger budget event (steady value is in the tag) |
| `rush` | sid, phase ('wind'|'go'|'land'), x0, y0, x1, y1, ms, w, ids? (carried, max 4 plus fillers), color | Roadmap R |
| `flight` | sid, on (1|0), ms, why? ('expire'|'land'|'downed'|'death') | Arch flight started or ended |
| `hop` | sid, x0, y0, x1, y1, n (1-4), color | Router bounce beam |
| `obj` (extended) | kind 'cv', oid, sid, team, x, y, ms | CV placed (fx only, no unit) |
| `objEnd` (extended) | oid, by? ('take'|'deny'|'expire'), id? | CV removed, `id` = collector or denier |
| `ccBlock` (extended) | why now includes 'unstoppable' | Roadmap ignores a CC |
| `hit` (extended) | abs? | optional absorbed amount for floating text |
| `stance` (existing) | sid, name | emitted for forced changes too (Ledger, Arch) |

Synced tags (appended after existing `kit:` tags, only when active; parse with `parseKitTags`):
`kit:stance:<solvent|overdraft|base|flight|edge|core>` · `kit:budget:<0-100, step 5>` · `kit:cv:<0-6>` · `kit:charge:1`.
Generic buff renderers already ignore `kit:`. Buff chip rendering for Router R reads the buff with key `bounce` (label "+N hops").

Data fields (frozen names): `kit.stance.forced`, `kit.stance.mods.{range,as,adPct,msPct,armorPct,mrPct,noAttack,hideFrom}`, `kit.budget.{max,regenDelayMs,regenPctPerSec,overdraftMs,restorePct,forms,hpFloor}`, `kit.cv.{r,ms,max,deny,heal,cdrMs,capMs,capWindowMs,onSkillHit,onTakedown}`, `kit.bounce.{count,range,mul,fromChampion,fromMinion,excludeStructures}`, spec keys `budget`, `cvDrop`, `cvCollect`, `bounce`, `charge` (+ `maxCarryNonChampion`), `flight`, `type:'charge'|'flight'`. Entry points: `championPassive`, `CHAMPION_PASSIVES`, `SKILL_FX`, `ROLE_PICKS`, `KIT_TUNING`, `parseKitTags`.

`ROLE_PICKS` additions (additive, coordinate with batches 1 and 3): `top: + ledger, roadmap`; `jungle: + recruiter`; `mid: + arch`; `bot: + cloudy, router`.

## 6. Tasks (parallel by file ownership)

Order: D1 first (shared data and constants), then S1 to S6 and C1 to C6 in parallel; S7 and C7 verify. Implement batch 1 before this batch (`killRefund { slot }`).

- **D1 (shared/moba/champions.js, data only):** add the six champion entries per section 3 (ids `ledger roadmap recruiter arch cloudy router`), their `CHAMPION_PASSIVES`, `SKILL_FX` rows, `KIT_TUNING` additions, `ROLE_PICKS`, extend `NO_ENEMY_AIM_TYPES` with `flight`, and document each new key in the header comment. Acceptance: `node -e "import('./shared/moba/champions.js')"` prints no error; every champion has q/w/e/r; every stance variant resolves through `resolveSkill`; `CHAMPION_IDS.length === 24` (or the sum with batches 1 and 3).
- **S1 (server stance mods and forced forms, `server/game/moba/*`):** 2.1. Accept: Cloudy W toggles range 400/600 (auto-attack range checks match the ring); Ledger and Arch forms switch without a skill.
- **S2 (budget):** 2.2. Accept: a 144-point budget absorbs hits in order after shields; break triggers Overdraft 6 s and armor drop; Bailout costs HP and refuses outside overdraft.
- **S3 (charge and unstoppable):** 2.3. Accept: stun during windup cancels; charge ignores stun; barricade stops it; 4 units max carried; spell shield blocks one grab; airborne on arrival; empty charge refunds 50% cd.
- **S4 (CV pickups):** 2.4. Accept: skill hit drops 1 CV; enemy step denies; Q/W/E cooldowns drop 0.7 s per CV up to the cap; cvCollect pulls everything within 900.
- **S5 (flight):** 2.5. Accept: no basic attack, minions and towers ignore him, ranged auto-attack and skillshots hit, stun brings him down, Land ends flight.
- **S6 (bounce):** 2.6. Accept: 3 targets hit with 55% / 35% on bounces; minion primary never bounces onto a champion; blinded attack bounces nothing; R gives 4 bounces for 5 s.
- **S7 (bots and parity):** `SkillEngine.classifySkill` flags (`budget`, `charge`, `flight`, `bounce`, `cv`) and the bot hints per section 3; `MobaBots.js` CV walk. Accept: a bot match with each champion survives 10 minutes with no stuck stance.
- **C1 (OfflineSim parity, `src/entities/moba/OfflineSim.js`):** mirror S1 to S6 with the same constants and fx fields. Accept: TEST CHAMPS practice reproduces each acceptance list item.
- **C2 (ChampionView and HUD):** read `kit:budget` (bar above the HP bar, grey), Overdraft tint, flight lift with ground shadow, `kit:cv` count on the portrait for Recruiter, `kit:charge` outline. HUD slot icon and tooltip must use `resolveSkill`. Accept: bar and forms update live, tooltips show the current form.
- **C3 (SkillFx, recipes in section 4):** implement the new style names; fallbacks to the generic MobaFx look must not break. Accept: every new skill has a distinct signature (helper plus sheet plus motion).
- **C4 (objects):** render `obj kind 'cv'` (sprite with fade), `objEnd` by reason (take sparkle, deny crumple, expire fade). Accept: a CV pickup shows pink for the owner and the same sprite for enemies; deny plays an animation.
- **C5 (aim preview):** line and cone previews for Ledger Q, Cloudy Q and R, Roadmap R lane (width 150), Arch W flight; no preview for charge beyond the lane. Accept: preview matches hit area.
- **C6 (looks, strings):** `src/entities/moba/looks.js` costumes, i18n for names, titles, passive text, role labels and `cc:` toast `unstoppable`.
- **C7 (hop and charge fx):** `hop` beams (throttled), `rush` phase effects, `flight` toggles.
- **D2 (server/data/kitFeed.js copy):** feed lines from section 7. Accept: one per event, deduped.

## 7. Humor pass

Pick, kill, death lines (`lines` field):
- Ledger: pick "Let's reconcile the accounts.", kill "Written off.", death "Over budget... again."
- Roadmap: pick "Aligned on the plan.", kill "Deprioritized.", death "That was out of scope."
- Recruiter: pick "I have an exciting opportunity for you.", kill "Position filled.", death "You were never on the shortlist."
- Arch: pick "It is a pretty simple diagram.", kill "Decoupled.", death "Technical debt wins."
- Cloudy: pick "Scaling up.", kill "Terminated instance.", death "Quota exceeded."
- Router: pick "Pinging the backbone.", kill "Packet delivered.", death "Request timed out."

Feed lines (`kitFeed.js`):
- Budget break: "{name} blew the budget and is now in overdraft."
- Bailout: "{name} took a bailout and lost 12% HP in fees."
- Charge: "{name} moved the deadline into your face." / carried 3+: "{name} dragged {n} people into a surprise meeting."
- CV: "{name} collected the CV: great culture fit." / denied: "{name} reject the candidate."
- Flight: "{name} migrated to the cloud." / brought down: "{name}: connection lost."
- Router: "{name} routed the packet through everyone." / 3 hits: "{name} reached full network coverage."

PM and bot chat: Roadmap bot "Let's put it on the roadmap." Recruiter bot "Always hiring." Router bot "No route to host?" Ledger bot "Please see the attached invoice."

## 8. Risks and fairness

- **Interns (new players):** Ledger and Roadmap are 2/3 and need no aim beyond a direction; Cloudy and Router have a readable tooltip and one-button forms. Arch and Recruiter are 3/3 but nothing requires a drag, hold or perfect timing.
- **Balance:** unstoppable (Roadmap) is the biggest swing; it is dodgeable by telegraph, barrier and shield and does nothing on an empty lane. Flight volume (Arch) and CV CDR loops (Recruiter) are capped by design constants. Budget (Ledger) is capped by max, regen delay and the squishier form. Bounce (Router) is capped by hops, minion-only rule and the AD/AS trims. All hard CC go through the existing DR chain.
- **Performance:** no schema change; at most 6 CVs per champion (fx only), at most 4 hop fx per attack and 12 per second, one `rush` fx per phase, `kit:` tags change a few times per second per champion. Team object cap 14 untouched. Bugs always killable: no new mechanic makes a unit unkillable (unstoppable is not invulnerability).
- **Implementation:** every stat read of attack range must go through `statRange(ch)`; every `def.skills[slot]` read must go through `resolveSkill`; the `ccBlock why:'unstoppable'` branch must run before spell shield.
- **Out of scope:** no polymorph (batch 1), no new schema fields, no shop items, no production art approval (see the visual approval note in `02_CHAMPIONS_AND_SKILLS.md`).

## 9. Name and key collision check (coordinator, against batches 1 and 3)

New `kit:` keys: `budget`, `cv`, `charge`. New fx kinds: `budget`, `rush`, `flight`, `hop`. New spec types: `charge`, `flight`. New spec keys: `budget`, `cvDrop`, `cvCollect`, `bounce`. New stance extensions: `forced`, `mods`. New style names: auditLine, writeOffDash, ledgerClose, bailout, interestAura, foreclose, liquidate, stickyNote, stakeholder, pivotBack, deadlineRush, coldCall, nonCompete, poach, headhunted, cvDrop, monolith, bombard, eventBus, carpetRun, breaker, serverCrash, cloudMigrate, landSlam, autoscale, coldStorage, regionSwitch, spotHop, loadSpike, orbital, pingBurst, portScan, reroute, broadcast, routeHop.

## 10. Self-check

- [x] Six champions, each with passive and full Q/W/E/R spec, cost, cd, range, flat numbers at L3/L10/L18, CC, shape, input.
- [x] Lv1 and Lv18 stats follow section 8 benchmarks (Juggernaut and Vanguard between Fighter and Tank; Marksman AD/AS dips are intentional and noted).
- [x] Every champion has one core mechanic absent from the existing roster; each new primitive has fields, server/OfflineSim behaviour, fx, tag, bots and counterplay.
- [x] No two new champions share a CC on the same shape (CC matrix, section 1).
- [x] No polymorph; no batch 1 or batch 3 mechanic reused; no new Colyseus schema field; no new client to server message.
- [x] Cloudy reuses the stance system (plus the shared `mods` extension); Ledger and Arch use the forced-stance extension.
- [x] Bots, VFX recipe names, interaction notes, balance risks and a parallel server/client task split with a frozen contract are present.
- [x] Cosmetic-only, no pay-to-win; all counters are readable (telegraphs, tags, tints).
- [x] Resolved in review: names do not collide after the batch 1 section 10 renames; role strings are display only.
