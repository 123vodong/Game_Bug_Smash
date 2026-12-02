# Kit rework contract: 13 champions get distinct systems

**Author:** Duke Nguyen (duc.nguyen@onethesis.com)
**Date:** 2026-12-02 · **Scope:** shared data + server only. Client 2D, OfflineSim, 3D VFX and Vietnamese text start from this file.
**Unchanged (already distinct):** ledger, arch, cloudy, recruiter, cabler.
**Wire contract:** no Colyseus schema change. Only `kit:<key>:<value>` buff tags and `fx` messages. Every spec key below lives in `shared/moba/champions.js`.

## 1. Per champion and slot

`type / input` are the new values. Slots not listed are unchanged. `fx` = the SKILL_FX style name (`SKILL_FX[id][slot]`).

| Champion / slot | Skill | type / input | SKILL_FX | fx kinds emitted | New tags |
| :--- | :--- | :--- | :--- | :--- | :--- |
| lex W | Exhibit A | `place` (obj `pin`, `pin:'exhibit'`) | `exhibitPin` | `obj`, `pinBoom`, `objEnd`, `bleed`, `hit` | none (`kit:pins:N` already exists) |
| lex R | Closing Argument | `target` (+ `exhibits`) | `closingArg` | `tgt`, `pinBoom` (one per exhibit), `bleed`, `hit`, `verdict`, `objEnd` | none |
| closer W | Quota Pressure | `self` + `spend` | `leadSpend` | `buff` | `kit:leads:N` (0..5) |
| closer R | Quota Season | `circle` + `spend` | `seasonClose` | `circle`, `hit`, `buff` (self block) | `kit:leads:N` |
| growth E | Viral Burst | `circle`, `input:'hold'` | `viralCharge` | `charge`, `chargeEnd`, `circle` (scaled `r`), `hit` | `kit:tracked:growth` (existing) on a full charge |
| wire W | Auto Layout | `place`, `input:'drag'` (obj `guide`) | `guideLine` | `obj` (kind `guide`), `objEnd`, `hit` | none |
| wire R | Final Mockup | `line`, `input:'drag'` | `artboardDrop` | `area` (shape `line`, `x,y` = point A) | none |
| indie E | Save Point | `place` (obj `beacon`) + `recast toObj` | `savePoint` | `obj`, `blink`, `objEnd`, `buff` | none |
| mod Q | Flag Post | `place` (obj `pin`, `pin:'flag'`) | `flagPin` | `obj`, `pinBoom`, `objEnd`, `hit` | none |
| roadmap W | Milestone | `place` (obj `beacon`) | `milestoneFlag` | `obj`, `objEnd` | none |
| roadmap E | Pivot | `dash` + `recast back / objFirst` | `pivotBack` (kept) | `dash`, then `blink` (+ `objEnd` when it runs to the Milestone) | none |
| router E | Port Forward | `place` (obj `portal`, pair) + `recast place2` | `networkPort` | `obj` (kind `portal`, `filter:'allies'`), `objUpd`, `tp`, `objEnd` | none |
| em E | Performance Review | `line`, `input:'hold'` | `reviewCharge` | `charge`, `chargeEnd`, `area` (scaled `len`, `w`), `hit` | none |
| viral Q | Hot Take | `projectile`, `input:'hold'` | `hotTakeCharge` | `charge`, `chargeEnd`, `proj` (scaled `range`), `hit`, `hop` (bounces) | none |
| clip W | Ring Light | `summon` | `ringLightPet` | `summon` (NEW), unit entry in `state.units` | none |
| clip E | Jump Cut | `blink` + `recast back` | `jumpCut` (kept) | `blink` (twice) | none |
| ticket W | Knowledge Base | `tether` (`targets:'ally'`) | `remoteSession` | `tether`, `tetherEnd` | `kit:tether:1` (existing) |
| aide R | Clear Your Schedule | `allies` + `reviveGuard` | `clearSchedule` (kept) | `buff`, `heal`, `revive` (when it triggers) | `cc:revive` (existing) |

## 2. Details per skill

### lex
- **W `Exhibit A`**: `range 600`, `obj { kind:'pin', pin:'exhibit', r:80, ms:30000, group:'exhibit', maxActive:3, armMs:400, trigger:'enemy', hideAfterMs:2000 }`, `bleed { stacks:2 }`, `slow { pct:0.3, ms:1200 }`, `bot:'skip'`. No damage. The first enemy champion or unit inside `r` (after the arm delay) is slowed and gets 2 Bleed stacks (`bleed` fx `{id,sid,n,ms}`); then `pinBoom { oid, r }` and `objEnd { oid, boom:true }`. The `obj` fx carries `pin:'exhibit'`, `hidden` / `hiddenAfterMs: 2000` (hidden to enemies).
- **R `Closing Argument`**: new spec key `exhibits { group:'exhibit', radiusMul:1.4, dmg, perStack:0.25, bleed { stacks:1 } }`. Before the verdict hit, every live exhibit of Lex emits `pinBoom { oid, r: 112 }` + `objEnd { oid, boom:true }`; each enemy inside takes `dmg * (1 + 0.25 * Lex Bleed stacks on it)` (physical, kind skill) and 1 Bleed stack. Existing: `needBleed`, `trueBleed`, `consumeBleed`, `killRefund`, `verdict` fx.
- Removed: the old `Objection!` shield / `bleedPerHit` buff. `kit.bleed.perHit` stays 1 (basic attacks).

### closer
- `kit.res = { key:'leads', max:5, start:0, gainPerSec:0, show:'leads', gainOnHit:1 }`. New res key `gainOnHit`: +1 unit per damage event (basic attack or skill, kind `atk` / `skill`) on an enemy champion. Tag `kit:leads:<0..5>` (standard `kit.res.show`).
- **W** `type:'self'`, `spend { res:'leads', min:1, max:5, per { buff { msPct:0.06, lifestealPct:0.03 }, shield { base:12, perLevel:2, hp:0.01 } } }`, `buff { msPct:0, lifestealPct:0 }`, `duration 3000`, `cd 12`. NEW `spend.per.buff`: additive buff stats per unit spent. Cast is refused with 0 leads.
- **R** `type:'circle'`, `range 0`, `radius 300`, `delay 250`, `spend { ... per { dmg:0.3, radius:0.04, shield {...} } }`, `self { duration:3000, heal {...} }` (the heal scales with `per.dmg`), `killRefund { pct:1, slot:'q' }`. `circle` fx `r` is the scaled radius (300 * (1 + 0.04 * leads)).

### growth E (hold)
- `input:'hold'`, `hold { minMs:200, maxMs:1200, moveSlow:0.4, quick:0.3, scale { radius [0.7,1.3], dmg [0.7,1.6] }, fullMark { at:0.8, mark { tag:'tracked', ms:6000, max:1, own:true } } }`. NEW hold key `fullMark`: at charge >= `at` the cast also applies that mark to every champion hit. `circle` fx `r` = scaled radius. Tap = quick cast at 0.3 (no mark).

### wire
- **W** `place`, `input:'drag'`, `range 600`, `obj { kind:'guide', len:500, thick:40, ms:5000, maxActive:1, rehitMs:500, allyHaste { msPct:0.3, ms:1000 } }`, `slow { pct:0.35, ms:800 }`, `bot:'skip'`. NEW obj kind `guide`: same geometry and fx fields as `wall` (`obj` fx `{ oid, kind:'guide', sid, team, x, y, x2, y2, thick, ms, color }`), no damage. Enemies crossing take the slow (`hit` fx). Allied champions crossing get a hidden `guide` buff (`msPct +0.3`, 1s, refreshed every 100 ms): no tag and no fx, the client may draw a haste trail when an ally is within `thick/2` of the segment.
- **R** `type:'line'`, `input:'drag'`, `range 700` (max line length), `reach 850` (point A may be this far from the caster), `width 300`, `delay 700`. Cast carries `x,y` = A and `x2,y2` = B. The server emits `area { shape:'line', sid, slot, x, y (point A), a (angle A to B), len (min(700, |AB|)), w:300, delay:700 }`; the hit happens at `delay`. A tap (no second point) behaves like the old line from the caster toward the aim with length 700. NEW spec key `reach`.

### indie E `Save Point`
- `place`, `range 0` (at the caster), `obj { kind:'beacon', r:60, ms:6000, maxActive:1, noRecall:true, saveHp:true }`, `recast { ms:6000, mode:'toObj' }`, `bot:'skip'`. First press: `obj` fx `{ kind:'beacon', oid, x, y, r:60, ms:6000 }` and the HP at that moment is stored. Second press within 6s (free): `blink { sid, slot, x0,y0,x1,y1 }` and `objEnd { oid }`; HP becomes `max(current, stored)` capped at max (state hp only, no extra fx). NEW obj keys `noRecall` (a beacon with it is ignored by the allied recall, so it never becomes a recall point) and `saveHp`.

### mod Q `Flag Post`
- `place`, `range 650`, `obj { kind:'pin', pin:'flag', r:90, ms:25000, maxActive:3, armMs:300, trigger:'enemy', champOnly:true, hideAfterMs:0 }`, `dmg`, `mark { tag:'spotted', ms:3000, max:1 }`. Visible to everyone (`hidden:0`). Only an enemy champion triggers it: `pinBoom`, `objEnd { boom:true }`, `hit`, then damage + `spotted` mark. NEW obj key `champOnly`.

### roadmap
- **W `Milestone`**: `place`, `range 600`, `obj { kind:'beacon', r:60, ms:8000, maxActive:1, noRecall:true }`, `bot:'skip'`. Plain flag (`obj` fx kind `beacon`).
- **E `Pivot`**: `recast { ms:3000, mode:'back', objFirst:'beacon' }`. NEW recast key `objFirst`: on the free second press, if Roadmap owns a live object of that kind the champion teleports to it (`blink` + `objEnd`, object consumed); otherwise it blinks back to the cast origin (`blink`) as before.

### router E `Port Forward`
- `place`, `range 600`, `obj { kind:'portal', r:70, ms:6000, gapMs:1500, pair:true, range2:900, alliesOnly:true }`, `recast { ms:6000, mode:'place2' }`, `bot:'skip'`, `cd 18`. Same engine and fx as Stack's Portal Pair; the `obj` fx has `filter:'allies'` from the start (NEW obj key `alliesOnly`, enemies never teleport). A is placed first, E again within 6s places B; the pair then lives 6s. `tp` fx on use.

### em E `Performance Review` (hold)
- `input:'hold'`, `hold { minMs:200, maxMs:1200, moveSlow:0.5, quick:0.3, scale { range [0.7,1.3], width [0.8,1.4], dmg [0.8,1.4], disarm [0.5,1.4] } }`. NEW hold scale key `disarm` (factor on `disarm.ms`). The `area` line fx carries the scaled `len` and `w`; disarm ms is server-side only.

### viral Q `Hot Take` (hold)
- `input:'hold'`, `hold { minMs:200, maxMs:1300, moveSlow:0.5, quick:0.3, scale { dmg [0.7,1.6], range [0.7,1.3], bounce [0,2] } }`, `bounce { count:2, range:380, mul:[0.5,0.35] }`. NEW hold scale key `bounce`: `[count at charge 0, count at charge 1]`, rounded; 0 removes the bounce. The projectile spec bounce uses the existing Router engine: extra hits emit `hop { sid, x0,y0,x1,y1, n, color }` (existing kind). `proj` fx `range` is the scaled range.

### clip
- **W `Ring Light`**: `type:'summon'`, `range 600`, `summon { kind:'light', ms:6000, speed:1400, vision:0, maxActive:1, aura { radius:400, allyAs:0.25, mark { tag:'spotted', ms:1000, max:1 } } }`, `bot:'skip'`. Reuses the Tester drone engine: a pet unit (`TeamUnit.kind 'pet'`, `owner 'clip'`, invulnerable, untargetable) flies to the aim point (range 600) and stays 6s. Every 0.5s: allied champions within 400 px get a hidden `as +0.25` buff (0.7s), enemy champions within 400 px get the `spotted` mark. NEW fx kind **`summon`**: `{ k:'summon', sid, id (unit id), kind:'light', x, y (target point), ms, r:400, color }`, emitted once at cast. Vision radius is 0 (no sight granted). NEW spec keys `summon.aura`, `summon.kind:'light'`.
- **E `Jump Cut`**: adds `recast { ms:3000, mode:'back' }`: the second press (free) blinks back to the cast origin (`blink` fx).

### ticket W `Knowledge Base`
- `type:'tether'`, `targets:'ally'`, `range 600`, `tether { breakRange:850, durationMs:5000, tickMs:500, heal {...}, shield {...}, shieldMs:1500, selfPct:0, casterSlow:0, allyMsPct:0.1, recastEnds:true }`. Same fx as Ops W (`tether { tid, sid, to, ms, color }`, `tetherEnd { tid }`) and tag `kit:tether:1` on the caster. NEW tether key `shield` + `shieldMs` (shield given to the ally each tick). No self slow (`casterSlow 0`).

### aide R `Clear Your Schedule`
- `reviveGuard { ms:3000, hpPct:0.25, untargetMs:1000 }` added to the existing allies spec (heal, shield, speed, cleanse, host spell shield all kept). Same revive engine as Ops R: every ally in range is armed once (`cc:revive` tag, `revive` fx when it fires).

## 3. New engine keys and kinds (summary)

| Kind | Name | Fields |
| :--- | :--- | :--- |
| fx kind | `summon` | `sid, id, kind, x, y, ms, r, color` |
| obj kind | `guide` | like `wall` (`x,y,x2,y2,thick,ms`) |
| obj pin names | `exhibit`, `flag` | `pin` field of the `obj` fx |
| obj keys | `alliesOnly`, `noRecall`, `saveHp`, `champOnly`, `allyHaste` | server-side |
| buff tags | `kit:leads:N` | closer only |
| spec keys | `exhibits`, `reach`, `recast.objFirst`, `hold.fullMark`, `hold.scale.disarm`, `hold.scale.bounce`, `spend.per.buff`, `tether.shield / shieldMs`, `summon.aura`, `kit.res.gainOnHit` | server-side |

No other new fx kinds and no new buff tags.

## 4. Vietnamese keys that change (`skill.<id>.<slot>`, name + desc)

`skill.lex.w`, `skill.lex.r`, `skill.closer.w`, `skill.closer.r`, `skill.growth.e`, `skill.wire.w`, `skill.wire.r`, `skill.indie.e`, `skill.mod.q`, `skill.roadmap.w`, `skill.roadmap.e`, `skill.router.e`, `skill.em.e`, `skill.viral.q`, `skill.clip.w`, `skill.clip.e`, `skill.ticket.w`, `skill.aide.r`.
Skill names that changed: lex W `Objection!` to `Exhibit A`; roadmap W `Stakeholder Shield` to `Milestone`; router E `Reroute` to `Port Forward`; indie E `Coffee Crunch` to `Save Point`. Passives are unchanged.

## 5. SKILL_FX renames (old to new)

lex W `objection` to `exhibitPin` · closer W `quotaRush` to `leadSpend`, R `hardClose` to `seasonClose` · growth E `viralBurst` to `viralCharge` · wire W `autoLayout` to `guideLine`, R `finalMockup` to `artboardDrop` · indie E `crunchTime` to `savePoint` · mod Q `flagPost` to `flagPin` · roadmap W `stakeholder` to `milestoneFlag` · router E `reroute` to `networkPort` · em E `perfReview` to `reviewCharge` · viral Q `hotTake` to `hotTakeCharge` · clip W `ringLight` to `ringLightPet` · ticket W `knowledgeBase` to `remoteSession`.
Kept: roadmap E `pivotBack`, clip E `jumpCut`, aide R `clearSchedule`.

## 6. Bots

Place, summon and portal skills carry `bot:'skip'` (lex W, wire W, indie E, roadmap W, router E, clip W). Mod Q (pin with damage) is cast by the existing place rule. Hold skills are tap quick-cast (`hold.quick`). Wire R drag degrades to a tap line from the caster. Closer W / R are cast by the `spend` rule (needs 1 lead).
