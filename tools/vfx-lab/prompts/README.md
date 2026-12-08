# Three.js AAA VFX Champion Brief Directory

**Author:** Duke Nguyen (`duc.nguyen@onethesis.com`)  
**Master Spec:** [`docs/superpowers/specs/2026-12-07-threejs-aaa-vfx-rework.md`](../../../docs/superpowers/specs/2026-12-07-threejs-aaa-vfx-rework.md)  
**Topology & Palette Lock:** [`MASTER_TOPOLOGY_MATRIX.md`](./MASTER_TOPOLOGY_MATRIX.md)  
**Art Quality Reference:** [`.claude/context/tasks/ART_QUALITY_PASS.md`](../../../.claude/context/tasks/ART_QUALITY_PASS.md)

---

## How to Use These Briefs

These briefs are the single source of visual choreography for upgrading every champion and summoner spell in Bug Smash's opt-in Three.js renderer (`src/three/fx/skills/`).

1. **Read the Architecture & Spec First:** Pair each champion brief with the Master Spec ([`2026-12-07-threejs-aaa-vfx-rework.md`](../../../docs/superpowers/specs/2026-12-07-threejs-aaa-vfx-rework.md)) and the `threejs-aaa-vfx-builder` architecture rules (2-pass HDR `DepthTexture` pre-pass, selective bloom at `threshold: 1.06`, `DEPTH_FADE_GLSL` contact seams, curl-flowmap erosion, optical `ImpactPostPass`, and deterministic `evaluate(t)` timelines).
2. **Respect the Uniqueness Lock:** Every silhouette and 3-value HDR palette (`Dark / Mid / Hot Core > 1.05`) is globally locked in [`MASTER_TOPOLOGY_MATRIX.md`](./MASTER_TOPOLOGY_MATRIX.md). Never substitute a locked 3D silhouette with a generic glowing circle, sphere cloud, or fantasy fireball.
3. **Preserve Authoritative Simulation & Theme:** All hitboxes, ranges, radii, delays, angles, recast windows, and stance rules originate in `shared/moba/champions.js` and `shared/moba/spells.js`. All visual motifs must preserve Bug Smash's programmer-office theme.
4. **Verify in the Three.js VFX Practice Ground:** Every effect must expose scrubbable `evaluate(t)` playback, deterministic `seed(n)`, `setPausedForScreenshot(true)`, and `setReducedMotion(true)` hooks, and degrade cleanly across Desktop/High, Mobile/Mid, and Low-End quality tiers.

---

## Roster & Batch Execution Index (36 Champions + 6 Summoner Spells)

Rig types reflect `LOOK` and `ChampView` in [`src/three/units/champions.js`](../../../src/three/units/champions.js):
- **`GLB`** = Shared KayKit Adventurer/Skeleton GLB or dedicated `mop.glb` with bone-socket anchors.
- **`ProcRig`** = Procedural rig (`src/three/units/proc.js`: `P:robot`, `P:robot:dome`, `P:block`, `P:round`, `P:tall`, `P:tall:hood`).

### Batch 1 — Core Original Roster

| # | Brief | Champion | Role | Attack Type (Range) | 3D Rig Type |
| :---: | --- | --- | --- | --- | --- |
| 1 | [`pixel.md`](./pixel.md) | Pixel (`pixel`) | Mage | Ranged (460 px) | `GLB` (`Mage`, `1H_Wand`, `Spellbook`) |
| 2 | [`stack.md`](./stack.md) | Stack (`stack`) | Tank | Melee (125 px) | `GLB` (`Knight`, `1H_Sword`, `Rectangle_Shield`) |
| 3 | [`ops.md`](./ops.md) | Ops (`ops`) | Support | Ranged (450 px) | `ProcRig` (`P:robot`) |
| 4 | [`tester.md`](./tester.md) | Tester (`tester`) | Marksman | Ranged (500 px) | `ProcRig` (`P:block`) |
| 5 | [`zero.md`](./zero.md) | Zero (`zero`) | Assassin | Melee (125 px) | `GLB` (`Skeleton_Rogue`) |
| 6 | [`model.md`](./model.md) | Model (`model`) | Controller | Ranged (480 px) | `GLB` (`Skeleton_Mage`) |

### Batch 2 — Stances, Turrets & Multi-Kit Champions

| # | Brief | Champion | Role | Attack Type (Range) | 3D Rig Type |
| :---: | --- | --- | --- | --- | --- |
| 7 | [`guard.md`](./guard.md) | Brick (`guard`) | Tank | Melee (125 px) | `GLB` (`Skeleton_Warrior`) |
| 8 | [`cleaner.md`](./cleaner.md) | Mop (`cleaner`) | Mage | Ranged (450 px) | `GLB` (`mop.glb`, fallback `ProcRig P:round`) |
| 9 | [`courier.md`](./courier.md) | Rush (`courier`) | Jungler | Melee (125 px) | `GLB` (`Rogue`, `Knife`) |
| 10 | [`embedded.md`](./embedded.md) | Volt (`embedded`) | Support | Ranged (470 px) | `ProcRig` (`P:robot:dome`) |
| 11 | [`dev.md`](./dev.md) | Patch (`dev`) | Fighter | Melee (150 px) | `GLB` (`Barbarian`, `2H_Axe`) |
| 12 | [`appdev.md`](./appdev.md) | Swipe (`appdev`) | Marksman | Ranged (500 px) | `ProcRig` (`P:block`) |

### Batch 3 — Systems, Pins & Mixology

| # | Brief | Champion | Role | Attack Type (Range) | 3D Rig Type |
| :---: | --- | --- | --- | --- | --- |
| 13 | [`sprint.md`](./sprint.md) | Sprint (`sprint`) | Jungler | Melee (125 px) | `GLB` (`Skeleton_Minion`) |
| 14 | [`cache.md`](./cache.md) | Cache (`cache`) | Marksman | Ranged (520 px) | `ProcRig` (`P:block`) |
| 15 | [`hr.md`](./hr.md) | Hira (`hr`) | Support | Ranged (460 px) | `GLB` (`Mage`, `2H_Staff`) |
| 16 | [`lint.md`](./lint.md) | Lint (`lint`) | Controller | Ranged (470 px) | `ProcRig` (`P:tall`) |
| 17 | [`barista.md`](./barista.md) | Brew (`barista`) | Support | Ranged (480 px) | `ProcRig` (`P:round`) |
| 18 | [`oncall.md`](./oncall.md) | Pager (`oncall`) | Jungler | Melee (140 px) | `ProcRig` (`P:tall:hood`) |

### Batch 4 — Corporate Expansion I

| # | Brief | Champion | Role | Attack Type (Range) | 3D Rig Type |
| :---: | --- | --- | --- | --- | --- |
| 19 | [`lex.md`](./lex.md) | Lex (`lex`) | Juggernaut | Melee (125 px) | `ProcRig` (`P:block`) |
| 20 | [`closer.md`](./closer.md) | Closer (`closer`) | Skirmisher | Melee (125 px) | `GLB` (`Rogue`, `Knife`) |
| 21 | [`growth.md`](./growth.md) | Growth (`growth`) | Jungler | Melee (125 px) | `ProcRig` (`P:tall:hood`) |
| 22 | [`wire.md`](./wire.md) | Wire (`wire`) | Mage | Ranged (470 px) | `GLB` (`Mage`, `1H_Wand`) |
| 23 | [`indie.md`](./indie.md) | Indie (`indie`) | Marksman | Ranged (500 px) | `ProcRig` (`P:round`) |
| 24 | [`mod.md`](./mod.md) | Mod (`mod`) | Warden | Ranged (460 px) | `ProcRig` (`P:robot`) |

### Batch 5 — Corporate Expansion II

| # | Brief | Champion | Role | Attack Type (Range) | 3D Rig Type |
| :---: | --- | --- | --- | --- | --- |
| 25 | [`ledger.md`](./ledger.md) | Ledger (`ledger`) | Juggernaut | Melee (125 px) | `GLB` (`Knight`, `1H_Sword`, `Badge_Shield`) |
| 26 | [`roadmap.md`](./roadmap.md) | Roadmap (`roadmap`) | Vanguard | Melee (125 px) | `GLB` (`Knight`, `2H_Sword`) |
| 27 | [`recruiter.md`](./recruiter.md) | Recruiter (`recruiter`) | Assassin | Melee (125 px) | `GLB` (`Skeleton_Rogue`) |
| 28 | [`arch.md`](./arch.md) | Arch (`arch`) | Artillery | Ranged (520 px) | `GLB` (`Mage`, `2H_Staff`) |
| 29 | [`cloudy.md`](./cloudy.md) | Cloudy (`cloudy`) | Marksman | Ranged (400 px) | `ProcRig` (`P:robot:dome`) |
| 30 | [`router.md`](./router.md) | Router (`router`) | Marksman | Ranged (500 px) | `ProcRig` (`P:block`) |

### Batch 6 — Corporate Expansion III

| # | Brief | Champion | Role | Attack Type (Range) | 3D Rig Type |
| :---: | --- | --- | --- | --- | --- |
| 31 | [`em.md`](./em.md) | EM (`em`) | Warden | Melee (125 px) | `ProcRig` (`P:tall`) |
| 32 | [`cabler.md`](./cabler.md) | Cabler (`cabler`) | Skirmisher | Melee (125 px) | `GLB` (`Rogue`, `1H_Crossbow`) |
| 33 | [`viral.md`](./viral.md) | Viral (`viral`) | Mage | Ranged (460 px) | `ProcRig` (`P:round`) |
| 34 | [`clip.md`](./clip.md) | Clip (`clip`) | Marksman | Ranged (500 px) | `ProcRig` (`P:block`) |
| 35 | [`ticket.md`](./ticket.md) | Ticket (`ticket`) | Catcher | Ranged (460 px) | `ProcRig` (`P:robot:dome`) |
| 36 | [`aide.md`](./aide.md) | Aide (`aide`) | Enchanter | Ranged (470 px) | `ProcRig` (`P:tall`) |

### Shared Summoner Spells

| # | Brief | Scope | Entries |
| :---: | --- | --- | --- |
| S1-S6 | [`spells.md`](./spells.md) | All 6 Summoner Spells (`shared/moba/spells.js`) | `flash` (Alt+Tab), `heal` (Coffee Break), `ghost` (Overtime), `barrier` (Ctrl+Z), `ignite` (Escalate), `smite` (kill -9) |

---

## Mandatory 6-Section Champion Brief Template Contract

Every champion brief (`<id>.md`) and [`spells.md`](./spells.md) MUST contain the following 6 standardized sections in strict English (zero emojis, author `Duke Nguyen <duc.nguyen@onethesis.com>`):

1. **Header & Rig Contract**
   - Champion metadata (`id`, `name`, `role`, `lane`, `attackType`, `atkRange`), 3D rig specification (`GLB` base + hand items or `ProcRig` body), bone/socket anchor map (`RightHand`, `LeftHand`, `Chest`, `Ground`), and authoritative `shared/moba/champions.js` palette reference.
2. **Locked Topology & 3-Value HDR Palette Table**
   - Exact row mirror from [`MASTER_TOPOLOGY_MATRIX.md`](./MASTER_TOPOLOGY_MATRIX.md) covering `AA`, `Q`, `W`, `E`, `R`, and every stance/outcome variant (`Dark / Mid / Hot Core > 1.05`).
3. **Idle Loop & Basic Attack (`AA`) Specification**
   - Ground-pinned idle cycle (period, squash/stretch, prop follow-through, zero foot drift) and basic attack cast-to-impact breakdown (wind-up, socket release, trail geometry, hit impact, miss path).
4. **Per-Skill 5-Beat Choreography (`Q`, `W`, `E`, `R` + Variants)**
   - Explicit 5-Beat breakdown for every slot and variant:
     - **Beat 1 (Anticipation):** Caster pose, socket charge, inward cue.
     - **Beat 2 (Telegraph):** Exact authoritative hitbox geometry (`range`, `radius`, `width`, `len`, `angle`, `delay`, `hold` scale).
     - **Beat 3 (Pre-Impact Hold + Climax):** `50-110ms` implosion hold followed by 1-3 frame HDR peak (`> 1.06` bloom), optical shockwave/lens pass, and hitstop alignment.
     - **Beat 4 (Sustained Payload):** Authored 3D mesh stack, 2-phase curl flowmap erosion, `DEPTH_FADE_GLSL` floor seam, and dynamic ribbons/arcs.
     - **Beat 5 (Cooling Aftermath):** Alpha erosion dissolve, scorch/decal decay, drifting embers, and smooth point-light fade to `0`.
   - Includes a concrete **Test Scene Setup** (dummy placement, moving target, ally/wall interaction, conditional hit/miss cases).
5. **Combo, Stance & State-Transition Verification Flow**
   - End-to-end combat script exercising resource spends (`orbs`, `ammo`, `leads`, `mix`, `budget`, `CVs`, `pins`), marks/detonations, recasts, tethers, or stance swaps across live targets and obstacles.
6. **Lab Controls, Determinism & QA Acceptance Gate**
   - Layer isolation toggles (pose, telegraph, core mesh, secondary trails/particles, optical post), scrubbable `evaluate(t)` timeline (`0.25x-2x`, single-frame `1/60s` step), seeded RNG (`seed(n)`), `setPausedForScreenshot(true)`, `setReducedMotion(true)` clamp rules, Mobile/Low-End tier fallback, and programmer-office theme check.
