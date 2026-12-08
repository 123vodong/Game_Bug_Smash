# Three.js AAA VFX Summoner Spells Brief — Shared D / F Spells (`spells`)

- **Author:** Duke Nguyen (`duc.nguyen@onethesis.com`)
- **Master Spec:** [`docs/superpowers/specs/2026-12-07-threejs-aaa-vfx-rework.md`](../../../docs/superpowers/specs/2026-12-07-threejs-aaa-vfx-rework.md)
- **Topology & Palette Lock:** [`MASTER_TOPOLOGY_MATRIX.md`](./MASTER_TOPOLOGY_MATRIX.md) (Section 2, Entries S1-S6)
- **Target Implementation Module:** [`src/three/fx/skills/spells.js`](../../../src/three/fx/skills/spells.js)

---

## 1. Header & Cross-Roster Rig Contract

### 1.1 Shared Scope & Authoritative Data (`shared/moba/spells.js`)

Summoner spells (`D` and `F` slots) are castable by all **36 champions** across both `GLB` (`16` KayKit rigs + `1` `mop.glb`) and `ProcRig` (`19` procedural rigs). Every spell handler in `src/three/fx/skills/spells.js` sets `upgraded: true` and returns `true` from `cast(k, m)` to replace the generic fallback in `router.js` (`case 'spell'`) while suppressing legacy `sprites.cast` and `signature-layers.js` clutter.

| Spell ID | Name (`kind`) | Authoritative Stats (`shared/moba/spells.js`) | Base Hex (`color`) |
| --- | --- | --- | --- |
| `flash` | **Alt+Tab** (`blink`) | `range: 420 px` instant blink over walls; CD `120 s` (`-2.5 s/lvl`, min `80 s`) | `#FFE166` (`16769126`) |
| `heal` | **Coffee Break** (`heal`) | `radius: 750 px` (self + most-injured ally); heal `80 + 18/lvl`; `+30% MS` `1000 ms`; CD `90 s` (`-2 s/lvl`, min `60 s`) | `#7ED957` (`8313175`) |
| `ghost` | **Overtime** (`haste`) | Self `6000 ms`; `+35% MS` + unit collision ghosting; CD `85 s` (`-2 s/lvl`, min `55 s`) | `#39C2FF` (`3785471`) |
| `barrier` | **Ctrl+Z** (`shield`) | Self `2500 ms`; shield `100 + 22/lvl`; CD `80 s` (`-2 s/lvl`, min `50 s`) | `#BFE6FF` (`12576511`) |
| `ignite` | **Escalate** (`dot`) | `range: 600 px` `enemyChamp`; `5000 ms` true DoT (`60 + 20/lvl`) + `-50%` healing (`healCut: 0.5`); CD `95 s` (`-2 s/lvl`, min `65 s`) | `#FF7A1A` (`16742938`) |
| `smite` | **kill -9** (`smite`) | `range: 500 px` monster/enemy minion; `2` charges (`castCd: 10 s`, CD `40 s - 1.2 s/lvl`, min `24 s`); true dmg `450 + 35/lvl` + `8%` self heal | `#FF3B8A` (`16726922`) |

### 1.2 Unified Cross-Roster Socket Anchor Map

Because any champion rig (`GLB` or `ProcRig`) can cast any spell, all 6 spells resolve strictly through the unified zero-allocation socket API (`k.socketPos(id, socketName, outVec3)` / `k.socketBasis`) with deterministic facing-offset fallback:

| Logical Socket | Cross-Roster Meaning (`GLB` + `ProcRig` + Non-Champ Units) | Spell Attachment Role |
| --- | --- | --- |
| `chest` (`Chest`) | Torso center (`chest`) | `flash` window-stack center, `heal` dual-target steam ribbon bridge, `barrier` geodesic shield center, `ghost` shoulder ribbons, `ignite` target flame-slip core |
| `feet` (`Ground`) | Ground root (`y = 0.04`) | `flash` origin/destination corner brackets, `heal` saucer crest seam, `ghost` heel neon streaks, `barrier` `DEPTH_FADE_GLSL` floor seam, `smite` `killed` scorch crater |
| `head` | Visor/head center (`head`) | `ignite` cracked anti-heal heart sigil, `smite` top vertical `SIGKILL` lightning strike entry |
| `hand_r` / `weapon_tip` | Primary hand socket | Subtle cast flick (`pulseRim` + `triggerCastRecoil`) for `ignite` and `smite` without interrupting champion ability animations |

### 1.3 Gameplay & Sim Event Contract (`src/three/fx/skills/spells.js`)

| Wire Event (`m.k`) | Real Payload Fields | Notes |
| --- | --- | --- |
| `spell` | `{ k: 'spell', sid, spell: 'flash'\|'heal'\|'ghost'\|'barrier'\|'ignite'\|'smite', x0, y0, x1?, y1?, color }` | Primary trigger routed via `resolveSpell(m.spell)` in `router.js` line 277. `x0, y0` = caster origin; `x1, y1` = blink destination (`flash`), paired ally (`heal`, when distinct from `x0, y0`), or target enemy/monster (`ignite`, `smite`). |
| Companion State / Buffs | Target HP/shield delta, `heal` / `buff` feedback, `smite` `8%` self-heal pulse, `ignite` `5000 ms` DoT ticks | `ignite` and `ghost` and `barrier` sustain visuals track live entity positions via `k.pos(id)` across full authoritative lifetimes (`5000 ms`, `6000 ms`, `2500 ms`). |

---

## 2. Locked Topology & 3-Value HDR Palette Table

Mirrored verbatim from [`MASTER_TOPOLOGY_MATRIX.md`](./MASTER_TOPOLOGY_MATRIX.md) (Section 2). Only `Hot Core (> 1.05)` crosses `UnrealBloomPass` (`threshold: 1.06`).

| Spell ID | Spell Name (`kind`) | Topology Family | Unique 3D Silhouette & Programmer Motif | 3-Value HDR Palette (Dark / Mid / Hot Core >1.05) | Sim Timing & Hitbox Anchor | 5-Beat Hook (Hold ms + Climax + Aftermath) |
| --- | --- | --- | --- | --- | --- | --- |
| `flash` | Alt+Tab (`blink`) | `Orthogonal Cage` | Crisp golden window-switcher thumbnail stack snapping out at origin and materializing cleanly at destination across walls | `#382B08` / `#FFE166` / `#FFFFFF (3.0x)` | Range 420 px instant blink over walls; CD 120->80s | 35ms task-switch shutter; instantaneous 1-frame golden window-swap flash + corner brackets at both points; fading Alt+Tab window ghosts |
| `heal` | Coffee Break (`heal`) | `Cresting Wave` | Warm verdant-steam espresso saucer wave sweeping between caster and most-injured ally within 750 px, leaving brief haste vapor wakes | `#123016` / `#7ED957` / `#F2FFE0 (2.6x)` | Radius 750 px (self + most-injured ally); heal 80+18/lvl; +30% MS 1000 ms; CD 90->60s | 50ms ceramic clink; smooth dual-target emerald-cream steam crest + linked heal ribbon; rising warm mist motes |
| `ghost` | Overtime (`haste`) | `Spline Tendrils` | Translucent cyan-blue after-hours neon motion-blur ribbon trails streaming off shoulders and heels for 6s while phasing through units | `#0A2438` / `#39C2FF` / `#E0FAFF (2.6x)` | Self 6000 ms; +35% MS + unit collision ghosting; CD 85->55s | 45ms clock-in hum; sleek translucent blue ribbon wakes + slight ghostly Fresnel silhouette; tapering cyan streaks |
| `barrier` | Ctrl+Z (`shield`) | `Curved Refractive Dome/Wall` | Faceted ice-blue undo-arrow geodesic refraction shield snapping tightly around the champion with a depth-faded floor seam | `#14263D` / `#BFE6FF` / `#FFFFFF (2.7x)` | Self 2500 ms; shield 100+22/lvl; CD 80->50s | 45ms undo-snap; crisp faceted Fresnel shell + curved reverse-arrow emblem on front; shattering pale-blue hex tiles |
| `ignite` | Escalate (`dot`) | `Flocking Swarm` | Swarm of 45 fiery crimson-orange "URGENT CC: VP" escalation flame-slips orbiting and searing the enemy champion for 5s with anti-heal embers | `#3B1008` / `#FF6E2A` / `#FFF0B8 (2.9x)` | Range 600 px enemyChamp; 5000 ms true DoT (60+20/lvl) + -50% healing; CD 95->65s | 55ms escalation chime; orbiting orange-red flame-slip tornado + cracked anti-heal heart sigil; rising charred ash |
| `smite` | kill -9 (`smite`) | `Stepped Fractal Arcs` | Colossal vertical crimson `SIGKILL` stepped lightning bolt dropping straight from sky onto monster/minion with an instant blood-red terminal prompt crater | `#3D0810` / `#FF3E5A` / `#FFFFFF (3.3x)` | Range 500 px monster/minion; 2 charges (10s castCd, 40->24s); true dmg 450+35/lvl + 8% self heal | 60ms terminal-beep silence; 2-frame blazing crimson vertical fractal bolt + floor shockwave; smoking `killed` scorch mark |

---

## 3. Shared Cast Posture, Rig Agnosticism & Non-Interference Rules

Because summoner spells frequently weave mid-combo alongside champion abilities (`Q/W/E/R`) and basic attacks:
- **Zero Animation Lockout:** Summoner spells MUST NEVER stall, override, or reset a champion's running, casting, or attack-swing clip. All Beat 1 anticipation cues use additive `units.pulseRim(...)` and micro-amplitude `units.triggerCastRecoil(sid, 'spell', 0.25)` so gameplay movement stays 100% responsive.
- **Instant-Cast Compression Rule:** All 6 spells execute with zero server delay (`delay === 0 ms`). Every spell therefore fires its core spatial visual signifier on frame 0 (`t = 0`) while compressing its `35-60 ms` Beat 1+3 shutter/chime accent cleanly onto the opening frames so competitive hit-registration and blink reads are instantaneous.
- **Height & Scale Normalization:** Scale 3D cages, shields, and swarms proportionally using each rig's resolved `chest` and `head` socket heights (`SIZE_K` aware), ensuring `embedded` (`0.86x`) and `sprint` (`1.25x`) frame cleanly inside `barrier`, `flash`, and `ignite` with zero clipping.
- **Ground-Pinned Stability:** Origin/destination decals (`flash` brackets, `heal` saucer seam, `barrier` floor contact rim, `smite` scorch crater) anchor rigidly at `y = 0.04` with `DEPTH_FADE_GLSL` (`uHasDepth = 1.0` desktop / radial fallback on mobile).

---

## 4. Per-Spell 5-Beat Choreography (All 6 Summoner Spells)

### 4.1 `flash` — Alt+Tab (`Orthogonal Cage`, Instant Wall-Crossing Blink)
- **Authoritative Anchor:** Instant blink `range: 420 px` (`(x0, y0) -> (x1, y1)`), crosses walls; CD `120 -> 80 s`.
- **Beat 1 — Anticipation (`0 -> 35 ms`, compressed):** Crisp `35 ms` task-switch shutter contracts 3 stacked beveled window thumbnails inward around caster `chest` at `(x0, y0)` with `pulseRim(sid, 0xffe166, 1.4, 0.16)`.
- **Beat 2 — Telegraph (Instant Spatial Read):** Directional golden window-carousel chevrons point strictly from `(x0, y0)` toward `(x1, y1)` so observers instantly read blink direction even across walls.
- **Beat 3 — Pre-Impact Hold + Climax (`35 ms` shutter -> 1-frame swap flash):** Instantaneous 1-frame `#FFFFFF (3.0x)` / `#FFE166` window-swap flash at both `(x0, y0)` and `(x1, y1)` (clamped under `reducedMotion`), `bloomPulse(0.50, 0.16)`, `impactPost` micro-shock at destination (`strength: 0.28`), and pooled `PointLight` (`#FFE166`, `peak: 13`, `dur: 0.20 s`).
- **Beat 4 — Sustained Payload (`0.03 -> 0.42 s`):** Orthogonal 3D beveled Alt+Tab window-switcher corner brackets (`#382B08` dark titlebar frame, `#FFE166` active highlight border, `#FFFFFF (3.0x)` focus corners) pop open at `(x1, y1)` while a collapsing cascade of 3 translucent golden thumbnail cards lingers briefly at `(x0, y0)` with `DEPTH_FADE_GLSL` floor projection.
- **Beat 5 — Cooling Aftermath (`0.42 -> 0.85 s`):** Origin window ghosts flip horizontally and erode via noise threshold into `10` seeded golden pixel flecks; destination brackets snap shut and fade cleanly as `PointLight` hits `0.0`.
- **Test Scene Setup:** Cast `flash` over a `260 px` code-wall obstacle (`x0, y0 -> x1, y1` `420 px` apart); inspect frame `t = 0` vs frame `t = 1/60 s` to verify instant teleport with zero running interpolation, clear directional chevrons across wall, and crisp brackets at both endpoints.

### 4.2 `heal` — Coffee Break (`Cresting Wave`, Dual-Target Heal + Haste)
- **Authoritative Anchor:** Self + most-injured ally within `750 px` (`x0, y0` caster; `x1, y1` ally when distinct); heals `80 + 18/lvl`, grants `+30% MS` for `1000 ms`.
- **Beat 1 — Anticipation (`0 -> 50 ms`):** Warm `50 ms` ceramic-clink compression draws `8` verdant-cream steam curls into caster `chest` (`pulseRim(sid, 0x7ed957, 1.2, 0.25)`).
- **Beat 2 — Telegraph (`0 -> 60 ms`):** Crisp soft-emerald saucer-rim footprint pulses at `feet` on caster (and paired ally if present), linked by a brief curved aroma arc showing the `<= 750 px` pairing.
- **Beat 3 — Pre-Impact Hold + Climax (`50 ms` clink -> steam crest pop):** 2-frame `#F2FFE0 (2.6x)` emerald-cream steam burst at caster and paired ally, `bloomPulse(0.42, 0.18)`, and pooled `PointLight` (`#7ED957`, `peak: 10`, `dur: 0.24 s`).
- **Beat 4 — Sustained Payload (`0.05 -> 1.00 s`):**
  - *Espresso Saucer Crest:* Curved 3D rising steam-wave bowl (`createPolarRingGeometry` with upturned saucer rim + 2-phase curl-flowmap vapor, `#123016` roasted-leaf shadow, `#7ED957` vibrant mint-emerald, `#F2FFE0 (2.6x)` frothy crest) grounded with `DEPTH_FADE_GLSL`.
  - *Dual-Target Ribbon & Haste:* When a distinct ally is healed (`x1 !== x0 || y1 !== y0`), a braided emerald-cream steam ribbon bridges caster `chest` to ally `chest` (`420 ms`), and both champions trail brisk cream-green haste vapor ribbons from `feet` for the exact `1000 ms` `+30% MS` window.
- **Beat 5 — Cooling Aftermath (`1.00 -> 1.45 s`):** Steam crest dissolves upward via curl erosion into `12` seeded warm mist motes while `PointLight` decays to `0.0`.
- **Test Scene Setup:** Run 2 passes: (1) Solo cast (`x1 === x0, y1 === y0`) verifying clean single saucer crest + `1000 ms` haste wake; (2) Two allies in range (Ally A at `80% HP` at `300 px`, Ally B at `35% HP` at `620 px`) verifying dual-target steam ribbon links strictly to most-injured Ally B.

### 4.3 `ghost` — Overtime (`Spline Tendrils`, 6s Haste + Unit Ghosting)
- **Authoritative Anchor:** Self `6000 ms`; `+35% MS` + pass through units (`unit collision ghosting`).
- **Beat 1 — Anticipation (`0 -> 45 ms`):** Crisp `45 ms` after-hours timeclock punch-in hum compresses cyan light into caster's `feet` and shoulders (`pulseRim(sid, 0x39c2ff, 1.3, 0.30)`).
- **Beat 2 — Telegraph (`0 -> 60 ms`):** Sleek forward cyan velocity chevrons flare along caster's movement heading, communicating imminent high-speed ghosting.
- **Beat 3 — Pre-Impact Hold + Climax (`45 ms` hum -> neon wake ignition):** 2-frame `#E0FAFF (2.6x)` cool-cyan ignition flash along shoulders/heels, `bloomPulse(0.40, 0.18)`, and pooled `PointLight` (`#39C2FF`, `peak: 9`, `dur: 0.22 s`).
- **Beat 4 — Sustained Payload (`0.05 -> 6.00 s`):**
  - *After-Hours Neon Ribbons:* Four continuous pooled `createRibbonTrail` splines anchored to `hand_l`, `hand_r`, and twin `feet` offsets (`#0A2438` deep midnight shadow edge, `#39C2FF` neon-blue mid, `#E0FAFF (2.6x)` core filament) with velocity-responsive length and curl-flowmap taper.
  - *Ghosting Silhouette:* Continuous subtle translucent cyan Fresnel rim (`units.pulseRim` sustained at low amplitude `0.65`) and intermittent trailing afterimage contours visually confirming unit-collision phasing for the full `6000 ms`.
- **Beat 5 — Cooling Aftermath (`6.00 -> 6.50 s`):** Ribbon width tapers smoothly to `0.0` from emitter to tail; `10` seeded cyan clock-out motes drift behind as Fresnel rim returns cleanly to `0.0`.
- **Test Scene Setup:** Activate `ghost` and walk a figure-8 path directly through 3 allied/enemy minion dummies for `6000 ms`; verify continuous zero-gap shoulder/heel spline ribbons, crisp unit-overlap readability, and clean taper-off at `t = 6.0 s`.

### 4.4 `barrier` — Ctrl+Z (`Curved Refractive Dome/Wall`, 2.5s Geodesic Undo Shield)
- **Authoritative Anchor:** Self `2500 ms`; absorbs `100 + 22/lvl` damage.
- **Beat 1 — Anticipation (`0 -> 45 ms`):** Rapid `45 ms` undo-snap pulls translucent hexagonal facets radially around caster `chest` (`pulseRim(sid, 0xbfe6ff, 1.3, 0.22)`).
- **Beat 2 — Telegraph (`0 -> 45 ms`):** Instant crisp ice-blue floor perimeter ring at `feet` signals active damage absorption.
- **Beat 3 — Pre-Impact Hold + Climax (`45 ms` snap -> geodesic lock):** Faceted dome snaps shut with a 2-frame `#FFFFFF (2.7x)` Fresnel flash and a glowing curved counter-clockwise `Ctrl+Z` undo arrow embossed on the forward face, triggering `bloomPulse(0.46, 0.18)`, `impactPost` micro-shock (`strength: 0.22`), and pooled `PointLight` (`#BFE6FF`, `peak: 11`, `dur: 0.24 s`).
- **Beat 4 — Sustained Payload (`0.05 -> 2.50 s`):**
  - *Geodesic Refraction Shield:* Faceted icosahedral cupola (`createEnergyDomeMaterial`, `#14263D` dark recessed seams, `#BFE6FF` frosted ice-blue refraction mid, `#FFFFFF (2.7x)` Fresnel rim and undo-arrow glyph) tightly tracking caster `chest` with mandatory `DEPTH_FADE_GLSL` floor seam (`uHasDepth = 1.0` desktop / smooth radial ramp fallback on mobile).
  - *Hit Reaction:* Incoming hits ripple a bright localized white-blue hex flash across the dome without breaking geometry.
- **Beat 5 — Cooling Aftermath (`2.50 -> 2.95 s` or early shield break):** Dome shatters cleanly into `14` seeded pale-blue hexagonal tile shards (`createShardGeometry` instanced) drifting outward and dissolving via alpha erosion; `PointLight` returns to `0.0`.
- **Test Scene Setup:** Activate `barrier` on moving champion while taking incoming dummy projectiles -> verify dome tracks smoothly with clean `DEPTH_FADE_GLSL` floor seam, ripples on damage, and shatters cleanly on early break vs full `2500 ms` expiry.

### 4.5 `ignite` — Escalate (`Flocking Swarm`, 5s True-Damage DoT + Anti-Heal)
- **Authoritative Anchor:** Target `enemyChamp` within `600 px`; `5000 ms` true DoT (`60 + 20/lvl`) and `-50%` healing (`healCut: 0.5`).
- **Beat 1 — Anticipation (`0 -> 55 ms`):** Caster fires a sharp `55 ms` escalation ping (`hand_r` flick -> target `chest`) with `pulseRim(sid, 0xff6e2a, 1.1, 0.18)`.
- **Beat 2 — Telegraph (`0 -> 55 ms`):** Brief blazing orange-red target-lock bracket frames the enemy champion at `(x1, y1)`.
- **Beat 3 — Pre-Impact Hold + Climax (`55 ms` chime -> flame-slip ignition):** 2-frame `#FFF0B8 (2.9x)` crimson-orange escalation burst wraps the target's `chest`, triggering `bloomPulse(0.48, 0.20)`, `impactPost` subtle heat-haze shimmer (`strength: 0.24`), and pooled `PointLight` (`#FF6E2A`, `peak: 12`, `dur: 0.26 s`).
- **Beat 4 — Sustained Payload (`0.05 -> 5.00 s`):**
  - *45-Slip Flame Tornado:* Single zero-alloc `InstancedMesh` swarm of `45` curling fiery crimson-orange "URGENT CC: VP" escalation memo-slips (`#3B1008` charred paper edges, `#FF6E2A` searing orange mid, `#FFF0B8 (2.9x)` burning tips) spiraling upward around the moving target for exact `5000 ms`, pulsing brighter every `1000 ms` DoT tick.
  - *Anti-Heal Signifier (`healCut: 0.5`):* A crisp cracked dark-crimson/amber anti-heal heart sigil hovers cleanly beside the target's `head` for the full `5000 ms` so both teams instantly read Grievous Wounds.
- **Beat 5 — Cooling Aftermath (`5.00 -> 5.55 s` or target death):** Flame-slips burn down through curl-flowmap alpha erosion into `14` seeded drifting charred ash embers (`#3B1008`); anti-heal sigil splits and fades cleanly as `PointLight` hits `0.0`.
- **Test Scene Setup:** Cast `ignite` on moving Enemy Dummy A at `500 px` -> verify `45` flame-slips track smoothly for `5000 ms`, pulse on each `1000 ms` tick, clearly display the cracked anti-heal heart sigil, and extinguish immediately if Dummy A dies early.

### 4.6 `smite` — kill -9 (`Stepped Fractal Arcs`, Sky-Drop SIGKILL Bolt + Self Heal)
- **Authoritative Anchor:** Target monster or enemy minion within `500 px`; `2` charges (`10 s` castCd, `40 -> 24 s` recharge); instant `450 + 35/lvl` true damage + `8%` caster self-heal.
- **Beat 1 — Anticipation (`0 -> 60 ms`, compressed):** Crisp `60 ms` terminal-beep silence snaps a glowing crimson `[kill -9]` reticle directly over the target monster's `head` while sky-column ionization gathers at `y = 14 u` (`pulseRim(sid, 0xff3e5a, 1.3, 0.20)`).
- **Beat 2 — Telegraph (`0 -> 60 ms`):** Razor crimson crosshair + `X`-bracket locks onto target `feet` (`r = 0.85 u`) at `(x1, y1)`.
- **Beat 3 — Pre-Impact Hold + Climax (`60 ms` beep -> 2-frame vertical SIGKILL bolt):** At `t = 60 ms` (with instant frame-0 hit flash), a colossal vertical `24 fps` quantized crimson lightning column (`#3D0810` dark outer scorch halo, `#FF3E5A` crimson-magenta discharge, `#FFFFFF (3.3x)` blinding jagged spine) slams straight from `y = 14 u` into `(x1, 0.04, y1)`, triggering a 2-frame impact climax (clamped under `reducedMotion`), `bloomPulse(0.55, 0.24)`, `impactPost` radial shockwave + brief crimson edge punch (`strength: 0.45`), `shake(0.14)`, and pooled `PointLight` (`#FF3E5A`, `peak: 16`, `dur: 0.30 s`).
- **Beat 4 — Sustained Payload (`0.06 -> 0.52 s`):**
  - *Fractal Bolt & Crater:* Primary vertical `createLightningStrip` + `2` branching secondary `24 fps` side forks strike into a bevel-cracked blood-red terminal prompt crater (`>_`) grounded with `DEPTH_FADE_GLSL`.
  - *`8%` Self-Heal Siphon:* A crisp crimson-emerald process-reclaim ribbon whips immediately from `(x1, y1)` back into caster `chest`, flashing a clean heal glint on the jungler.
- **Beat 5 — Cooling Aftermath (`0.52 -> 1.35 s`):** Smoking dark-red `killed` scorch decal erodes slowly from rim inward via noise threshold alongside `16` seeded rising crimson-white sparks and thin `createSoftSmokeMaterial` terminal smoke; `PointLight` and `ImpactPostPass` return strictly to `0.0`.
- **Test Scene Setup:** Place Jungle Monster Dummy (THE DEADLINE / Legacy Mainframe) and Enemy Minion Dummy within `500 px`; fire Charge 1 on minion and Charge 2 (`10 s` later or lab override) on monster -> verify full `14 u` sky-to-floor vertical fractal bolt, crisp `>_` scorch crater, `8%` self-heal return siphon to caster, and clean reset between charges.

---

## 5. Cross-Spell Combo & State-Transition Verification Flow

Execute the following scripted combat stress sequence (`seed(42)`) across both a `GLB` champion (`cabler`) and a `ProcRig` champion (`em`):
1. **Wall Escape + Shield (`t = 0.0 -> 2.5 s`):** Cast **Alt+Tab (`flash`)** across a `260 px` code-wall -> verify instant 1-frame golden window-swap at both endpoints, then immediately pop **Ctrl+Z (`barrier`)** -> verify faceted ice-blue undo dome snaps cleanly around the new position with `DEPTH_FADE_GLSL` floor seam.
2. **Chase + Escalate (`t = 3.0 -> 8.0 s`):** Trigger **Overtime (`ghost`)** and run through 3 unit dummies -> verify continuous cyan shoulder/heel spline ribbons for `6000 ms`, then cast **Escalate (`ignite`)** onto retreating Enemy Dummy A (`520 px`) -> verify 45 orbiting flame-slips + cracked anti-heal heart sigil tracking for `5000 ms`.
3. **Emergency Sustain (`t = 4.5 s`):** Cast **Coffee Break (`heal`)** near injured Ally B (`600 px`) -> verify dual-target emerald-cream saucer crests, connecting steam ribbon, and `1000 ms` haste wakes on both champions.
4. **Objective Secure (`t = 6.0 s`):** Cast **kill -9 (`smite`)** onto Jungle Boss Dummy (`450 px`) -> verify `60 ms` terminal beep, blazing vertical `SIGKILL` fractal bolt from sky, `>_` scorch crater, and `8%` self-heal siphon back to caster.

---

## 6. Lab Controls, Determinism & QA Acceptance Gate

- **Layer Isolation Toggles:** Independent switches for `pose`, `telegraph`, `coreMesh` (Alt+Tab brackets, saucer crest, ghost splines, geodesic barrier, 45-slip swarm, vertical `SIGKILL` bolt), `secondaryFX` (embers, mist motes, terminal smoke, self-heal siphon), and `opticalPost`, plus a **Rig Switcher** testing every spell on both `GLB` and `ProcRig` champions.
- **Timeline & Determinism Controls:**
  - `evaluateAt(t)` scrubbable across `0.25x - 2.0x` and `1/60 s` single-frame stepping; `smite` 24fps lightning and `ignite` 45-slip orbits derive deterministically from `createSeededRng(seed)` (**zero `Math.random()`**).
  - `setPausedForScreenshot(true)` freezes VFX timelines while preserving live `depthTarget` pre-pass and `EffectComposer` output for Beat 3a/3b inspection.
  - `setBloomEnabled(true/false)` verifies crisp dark-chassis (`#382B08`, `#123016`, `#0A2438`, `#14263D`, `#3B1008`, `#3D0810`) silhouettes before selective bloom (`threshold: 1.06`).
  - `setReducedMotion(true)` clamps `flash` 1-frame swap flash and `smite` 2-frame impact flash (`uImpactFrame = 0`), zeroes camera shake, and softens `ignite` heat-haze while preserving every 3D silhouette and status signifier.
- **Quality Tier Fallbacks & Budgets:**
  - **Desktop (`high`):** `uHasDepth = 1.0`, full `ImpactPostPass`, `<= 3` pooled `PointLight`s, peak draw-call delta `<= 45` even when 4+ summoner spells overlap in a 5v5 fight.
  - **Mobile (`med`):** `uHasDepth = 0.0` (analytical ground fade on `barrier`, `heal`, `smite` crater), `impactMode: 'lite'`, `<= 1` light, `24` instanced `ignite` slips, draw-call delta `<= 20`.
  - **Low-End (`low`):** Direct `gl.render`, bloom/post off, `0` lights, `16` `ignite` slips and clean unlit 3D silhouettes.
- **Hard Technical & Theme Gates:**
  - **Zero Allocations & Zero Leaks:** 100-cast stress test across all 6 spells confirms `delta === 0` on geometries/textures and `0.0` reset on all lights/post uniforms.
  - **NaN-Safe GLSL:** Guarded `pow(max(0.0001, x), p)`, `normalize(v + vec3(1e-5))`, and `precision highp float;` across all custom shaders.
  - **Programmer-Office Theme Check:** Golden Alt+Tab window-switcher stack, Coffee Break espresso saucer wave, Overtime neon timeclock trails, Ctrl+Z undo geodesic shield, Escalate "URGENT CC: VP" flame-slips with anti-heal sigil, and `kill -9` `SIGKILL` vertical terminal lightning bolt read unmistakably as software-office comedy with zero generic fantasy shapes.
