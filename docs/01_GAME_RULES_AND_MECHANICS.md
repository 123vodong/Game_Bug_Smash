# Game Rules, Combat Formulas, Bot AI & Core Mechanics (Team Mode 5v5)

**Author:** Duke Nguyen (`duc.nguyen@onethesis.com`)
**Sources:** `shared/moba/rules.js`, `shared/moba/botLevels.js`, `server/game/moba/tuning.js`, `server/game/moba/SkillEngine.js`, `server/game/moba/MobaBots.js`, `server/rooms/TeamRoom.js`, `src/entities/moba/OfflineSim.js`

---

## 1. Quantitative Combat Formulas & Skill Engine

### 1.1. Raw Skill Scaling & Rank Curve
Every skill amount (`dmg`, `heal`, `shield`) uses `rules.scaledAmount(spec, level, ad, ap, maxHp)` multiplied by the active skill rank curve:

```text
Raw = (Base + PerLevel * (ChampionLevel - 1) + AD * adRatio + AP * apRatio + MaxHP * hpRatio)
      * (1 + 0.12 * (SkillRank - 1))
```

- **Skill Rank Multipliers:**
  - **Rank 0 (Unlearned):** Skill cannot be cast (`rank <= 0` rejected by server and `OfflineSim`).
  - **Rank 1:** `1.00x` power, `1.00x` cooldown.
  - **Rank 2:** `1.12x` power, `0.94x` cooldown (`-6%`).
  - **Rank 3 (Max R):** `1.24x` power, `0.88x` cooldown (`-12%`).
  - **Rank 4:** `1.36x` power, `0.82x` cooldown (`-18%`).
  - **Rank 5 (Max Q/W/E):** `1.48x` power, `0.76x` cooldown (`-24%`), floored at `0.65x` (`Math.max(0.65, 1 - (rank - 1) * 0.06)`).
- **Execute Bonus (`spec.execute`):** Applied before resistance checks on `target` skills (`Zero R` Zero-Day): `Bonus = missingHpPct * max(0, target.maxHp - target.hp)`.

### 1.2. Damage Channels (`physical` / `magic` / `true`)
- **Physical Damage:** Auto-attacks, tower/minion/monster attacks, and AD/HP-scaling skills (`!apRatio || adRatio > 0`). Mitigated by target `Armor` and attacker `ArmorPen`.
- **Magic Damage:** Pure AP-scaling skills (`apRatio > 0 && !adRatio`, classified by `skillDamageType()`), `Servo` companion basic attacks, and `Chain Reaction` AoE blasts. Mitigated by target `Magic Resistance (MR)` and attacker `MRPen`.
- **True Damage (`trueDmg = true`):** Bypasses Armor, MR, and the `2.0x` percentage Damage Amplification Cap. Sources:
  - `Escalate` (Ignite) DoT ticks (`60 + 20/lv` over `5s`).
  - `kill -9` (Smite) instant burst (`450 + 35/lv` on monsters/minions).
  - `Pixel` R (`Framework Rewrite`) detonating `Q` marks (`+25%` of R raw damage as True Damage).
  - `Zero` E (`Brute Force`) detonating `Q` Vulnerability (`+30%` of E raw damage as True Damage).
  - `Tester` R (`Regression Barrage`) detonating Bug Detection stacks (`+12% * stacks` up to `+48%` as True Damage).
  - `CI Runner Siege Bot` (`siege_bot`) tower ramming slam (`450 + 18%` target tower `maxHp`, bypassing Armor/MR and backdoor guard).
  - Enemy Fountain Laser (`1200 DPS`).

### 1.3. Resistance, Shred & Penetration Order (`R.damageAfterResist`)
When `trueDmg === false`, resistance mitigation executes strictly in three deterministic steps:
1. **Percentage Shred First:** `afterShred = max(0, Resist * (1 - min(0.60, ShredPct)))`
   - Examples: `Lint` Passive `Strict Audit` (`-15%` for `2s`), `Overfit Nova` Epic Augment (`-15%` for `2.5s`).
   - Note: `Stack` Passive `Failover Armor` adds flat bonus armor (`+3` per hit taken, up to `+15` for `4s`) before shred on physical hits.
2. **Percentage Penetration Second:** `afterPen = afterShred * (1 - min(0.60, PenPct))`
   - Examples: `Root Sudo` (`+30%` Armor Pen), `Midnight Oil` (`+25%` MR Pen).
3. **Hard Reduction Floor & Formula:**
   - `EffectiveResist = (Resist <= 0) ? 0 : max(Resist * 0.40, afterPen)` (maximum `60%` total resistance bypass).
   - `PostResist = Raw * 100 / (100 + EffectiveResist)` (e.g., `100` Resist halves incoming damage to `50%`).

### 1.4. Critical Strikes & `2.0x` Non-Crit Amplification Cap
- **Mutual-Exclusion Critical Strike:** On each non-pet basic attack, `Ultrawide Monitor` (`20%` chance for `1.60x`) and `JIT Compiler` (every 3rd attack `1.60x`) evaluate via logical OR (`didCrit = crit3Hit || crit20Proc`). Only **one** `1.60x` critical multiplier can apply per attack.
- **Non-Crit Amplification Cap (`2.0x` Post-Crit Base):** Combined percentage multipliers from Champion Passives (`Zero-Day Strike`, `Swipe Combo`, `Express Delivery`, `Cache Hit`, `Hotfix Fury`, `Incident Response`, `Regression Mark`), Item Passives (`Executioner`, `Overclock`), and Augments (`Execution Protocol`, `Crowd Control`, `Coordinated Strike`) cannot exceed `2.0x` of `(didCrit ? 1.60 * BaseAfterResist : BaseAfterResist)`. Expressed cleanly in code:
  ```text
  AmpCeiling = (didCrit ? BaseAfterResist * 1.60 : BaseAfterResist) * 2.0 + 40
  FinalDamage = min(ModifiedDamage, AmpCeiling)
  ```
  *(Note: On non-critical hits, the percentage cap is strictly `2.0x BaseAfterResist + 40`; on `1.60x` critical strikes, the `1.60x` crit factor multiplies outside the `2.0x` passive/augment cap, yielding `3.20x BaseAfterResist + 40` maximum.)*
- **Flat On-Hit Bonuses:** `Midnight Oil` (`+25` skill burn), `Volt` 4th-hit `Servo EMP` (`+40`), and `Red Buff` (`+18`) are covered by the `+40` flat buffer above the amplification ceiling.

### 1.5. Unified Cooldown Reduction (`R.skillCooldownMs`)
- **Single Source of Truth:** Supersedes any legacy `35%` cap references. Distinguishes **Item/Buff Haste (`MAX_HASTE_PCT = 0.40`)** from **Total Effective CDR (`54.4%` max on Rank 5 Q/W/E, `47.2%` max on Rank 3 R)**:
- **Step 1 — Haste Pool (`MAX_HASTE_PCT = 0.40`):**
  `TotalHaste = min(0.40, sum(Item Haste) + (Blue Buff ? 0.15 : 0) + (Sprint Stack >= 1 ? 0.04 : 0))`
  `HastedCdMs = round(BaseCdSec * 1000 * (1 - TotalHaste))`
- **Step 2 — Skill Rank Reduction:**
  `RankMul = max(0.65, 1 - 0.06 * (SkillRank - 1))` (`0.76x` at Rank 5 Q/W/E -> combined effective multiplier `0.60 * 0.76 = 0.456x`, i.e., **`54.4%` max effective CDR**; balance tracks per-skill uptime and target TTK rather than Haste alone).
  `FinalCdMs = round(HastedCdMs * RankMul)`
- **Non-Hasted Cooldowns:** Summoner Spells (`D`/`F`), Active Items (`[1]`), Ward Trinket (`[4]`), and Augment internal cooldowns are **never** reduced by Haste or Skill Rank.

### 1.6. Crowd Control, Diminishing Returns & Shield/Heal Rules
- **3-Stage Hard CC Diminishing Returns & Chain Immunity (`applyHardCcDuration` — `CC_DR_WINDOW_MS = 4000`, `CC_DR_MUL = [1.0, 0.50, 0.25]`, `CC_IMMUNE_AFTER = 3`, `CC_IMMUNE_MS = 2000`):**
  - Applies uniformly to **Stun**, **Root**, and **Wall-Stun** (`wallStun` on knockback wall collision) on champions in both Offline and Online simulation.
  - 1st Hard CC applies `1.00x` duration and starts a `4000 ms` chain window (`_ccChainUntil = t + 4000`).
  - 2nd Hard CC within the window applies `0.50x` duration and **resets** the `4000 ms` timer.
  - 3rd Hard CC within the window applies `0.25x` duration and immediately triggers **Hard CC Chain Immunity** (`_ccImmuneUntil = now + dur + 2000`, resetting `_ccChainCount = 0`).
  - For the next `2000 ms` after the 3rd Hard CC expires, further Hard CC applications (stun, root, wall-stun) deal **`0 ms` CC**. Cleanly resets to `1.00x` if `4000 ms` elapses between hits or after the `2000 ms` immunity ends.
- **Slows:** Non-stacking. Only the highest `slowPct` (capped at `90%`, `MIN_MOVE_SPEED = 90 px/s`) takes effect; weaker slows never extend stronger active slows.
- **Knockbacks (`KNOCKBACK_MS = 200`):** Displaces target straight away from caster/center along `nav.clipMove`; cannot move Epic monsters or Structures. Targets colliding with a wall early trigger `wallStun`, which **is** routed through `applyHardCcDuration` (subject to CC DR and Chain Immunity).
- **Shield Soak & Anti-Shield:** Shields absorb incoming damage before HP (soonest-expiring shield first on server). `CORS Bypass` deals `+50%` bonus damage against shields.
- **Healing, Lifesteal & Grievous Wounds:**
  - Lifesteal heals from basic attacks and skill hits (`kind === 'atk' || kind === 'skill'`), **not** from pet attacks, Summoner Spells, or fountain laser.
  - Healing multipliers take the strictest active anti-heal: `Ignite` (`0.50x`), `Strict Linter` (`0.60x`, `3s`).
  - Out-of-Combat Regen (`OUT_OF_COMBAT_MS = 6000`): `4x` base HP regen (`0.6%/s -> 2.4%/s`) and Mana regen (`1.2%/s -> 4.8%/s`), plus flat item `manaRegen`.

### 1.7. Skill Engine Spec Primitives (`SkillEngine.js`)
| Skill Type | Execution & Validation | Latency / Aim Rules |
| :--- | :--- | :--- |
| `projectile` | Linear or fan (`count <= 15`, `spread` deg) sharing **one** `hit` Set per cast | `pierce` passes through units; `champOnly` ignores minions/monsters |
| `circle` | Area at cursor within `range` (`0` = self, `at: 'pet'` = pet center) | Telegraph `delay` ms before damage/CC resolves |
| `target` | Point-and-click within `range + 30` (`TARGET_CAST_SLACK`) | Rejects hidden targets (`!canSee`) and `pet` units |
| `dash` | Moves caster along `clipMove` (stops at walls); optional `toTarget` homing | Blocked while `rooted` or `stunned`; `stopAtFirst` halts on first hit |
| `blink` | Instant teleport toward aim up to `range`, landing on `nav.nearestFree` | Crosses walls; blocked while `rooted`, `stunned`, or displaced |
| `self` | Immediate shield / heal / stat buff on caster for `duration` ms | Re-casting refreshes buff tag (`_addBuff`) |
| `allies` | AoE heal / shield / buff to all living allied champions within `radius` | Includes caster |
| `zone` | Persistent area for `duration` ms ticking every `tickMs` (`>= 100 ms`) | Emits `fx zone`; applies tick damage, slow, and/or ally heal |

- **Combat Caps (`tuning.js`):** `MAX_ATTACK_SPEED = 2.5` attacks/s · `ATK_PROJ_SPEED = 1500 px/s` · `RANGE_SLACK = 12 px` · `MIN_MOVE_SPEED = 90 px/s`.

---

## 2. Leveling, Skill Upgrades & Death System

- **Max Level:** `18` · **Ultimate (R) Unlock:** Level `6` (`ULT_UNLOCK_LEVEL = 6`).
- **Default Match Start (Lv 3):** Champions spawn at **Level 3** (`xp = 660`) with `Q:1, W:1, E:1, R:0` pre-learned and `0` unspent skill points so lane skirmishes and jungle clears start active from `0:00`; `+1` skill point is awarded per level-up (`18` total points across Lv 1–18 = `5 + 5 + 5 + 3`). Skill upgrades bind to `Shift + Q/W/E/R` (or clicking the gold `+` badge above a skill slot) with a `beforeunload` browser guard during active matches.
- **Auto-Aim Fallback (`OfflineSim` / `TeamRoom`):** Point-and-click skills search within `range + 30 px`; skillshots search within `range + 150 px` (`AUTO_AIM_SLACK`); directional dashes/blinks never auto-aim at enemies.

### Complete XP & Respawn Table (Levels 1–18)
| Level | Cumulative XP | XP to Next Lv | Respawn Time | Max Skill Ranks Available |
| :---: | :---: | :---: | :---: | :--- |
| **1** | 0 | 280 | 6.6s | 1 pt (`Q/W/E` max 1) |
| **2** | 280 | 380 | 8.2s | 2 pts (`Q/W/E` max 1–2) |
| **3** | 660 | 480 | 9.8s | 3 pts |
| **4** | 1,140 | 580 | 11.4s | 4 pts |
| **5** | 1,720 | 680 | 13.0s | 5 pts · **Code Augment #1** |
| **6** | 2,400 | 780 | 14.6s | 6 pts · **Ultimate (R) Rank 1** |
| **7** | 3,180 | 880 | 16.2s | 7 pts |
| **8** | 4,060 | 980 | 17.8s | 8 pts |
| **9** | 5,040 | 1,080 | 19.4s | 9 pts (First basic skill can hit Rank 5) |
| **10** | 6,120 | 1,180 | 21.0s | 10 pts · **Code Augment #2** |
| **11** | 7,300 | 1,280 | 22.6s | 11 pts · **Ultimate (R) Rank 2** |
| **12** | 8,580 | 1,380 | 24.2s | 12 pts |
| **13** | 9,960 | 1,480 | 25.8s | 13 pts |
| **14** | 11,440 | 1,580 | 27.4s | 14 pts |
| **15** | 13,020 | 1,680 | 29.0s | 15 pts · **Code Augment #3** |
| **16** | 14,700 | 1,780 | 30.6s | 16 pts · **Ultimate (R) Rank 3** |
| **17** | 16,480 | 1,880 | 32.2s | 17 pts |
| **18** | 18,360 | MAX | 33.8s | 18 pts (`5+5+5+3` full) |

---

## 3. Economy, Minions, Jungle, Epics & Shutdown Bounties

- **Starting Gold:** `500g` · **Passive Gold:** `2.4g/s` starting at `0:30` (`144g/min`).
- **Champion Takedowns:** Kill `300g` · Assist pool `150g` (split among assisters who dealt damage within `ASSIST_WINDOW_MS = 10s`) · First Blood `+100g`.
- **Champion Kill XP:** `140 + 30 * victimLevel` shared equally among living enemy champions within `XP_SHARE_RADIUS = 1300 px`.
- **Tower & Deploy Gate Destruction:** Towers award `+120g` to every living/dead teammate (`18` towers + `6` Deploy Gate Inhibitors + `2` Production Server Cores = `26` structures; `9` towers + `3` Deploy Gates + `1` Core per team across `3` lanes). Destroying an enemy Deploy Gate Inhibitor awards `+50g` to the killer (`INHIBITOR.goldKiller`) plus `+50g` team-wide (`INHIBITOR.goldTeam`).
- **Shop, Sell & Undo Rules:** `SHOP_ONLY_IN_FOUNTAIN = true` (`FOUNTAIN_RADIUS = 520 px`, or while dead). Selling refunds `75%` of item cost (`SELL_UNDO_MS = 0` legacy time-window); non-consumable buys, combines, smart-buys, and accidental sells remain `100%` reversible via the authoritative `undo` / `shopUndo` stack while inside the fountain. Fountain heals `12% max HP/s` and `15% max Mana/s`.

### 3.1. Minion Waves, Production Super Minions & Anti-Pileup Caps
- **Spawn Cadence:** First wave at `0:20` (`WAVE_FIRST_MS = 20000`), subsequent waves every `30s` (`WAVE_EVERY_MS = 30000`), growing **linearly** `+2.5%` HP/DMG per wave (`1 + 0.025 * (wave - 1)`, **capped at `MINION_GROWTH_MAX = 1.85x`** around wave 35 / `17:30` so late-game waves remain clearable).
- **Support Ambient Lane Gold (`NEARBY_MINION_GOLD_PCT = 0.25`):** When a champion last-hits a lane minion, the single lowest-gold nearby ally within `XP_SHARE_RADIUS = 1300 px` (excluding the killer) receives `25%` ambient gold (`~32g/wave = +64g/min`) without reducing the killer's `100%` gold, allowing Supports to stay on item pace without stealing CS.
- **Composition & Production Super Minions (`buildWaveKinds()`):** Standard waves spawn `3 Melee + 3 Ranged`, plus `+1 Siege` every `3` waves. While a lane's enemy **Deploy Gate Inhibitor** (`top_inhib`, `mid_inhib`, or `bot_inhib`) is down, every allied wave in that lane spawns **`1` Production Mech (`kind: 'super'`)** (`1650 HP`, `80 Armor`, `0 MR`, `190` melee DMG, ally rally aura `+25% DMG` & `+20 Armor` within `500 px`, `8%` tower/Core max-HP shot cap). When **all `3`** enemy Deploy Gate Inhibitors are down simultaneously, **`2` Production Mechs** spawn per wave in **every** lane! Production Mech spawns halt automatically in a lane once its enemy Deploy Gate reboots.
- **Wave Caps & Spacing (`tuning.js`):** `MINION_SPACING = 48 px`, `MINION_LANE_CAP = 16` per team per lane, `MINION_TOTAL_CAP = 60` server-wide, `MINION_CORE_STOP = 160 px`, `UNIT_REMOVE_MS = 600 ms` death linger.
- **Minion Aggro:** `MINION_AGGRO_RANGE = 520 px`, `MINION_RETARGET_MS = 250 ms`, `MINION_CHAMP_AGGRO_MS = 2500 ms` (switches onto enemy champions attacking allied champions), `MINION_CHASE_RANGE = 700 px`.

| Kind | Name | Base HP | Armor / MR | Base DMG | Range | Atk Cadence | Speed | Gold | XP | Size |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `melee` | Robo-Vacuum | 460 | 0 / 0 | 14 | 70 px | 1250 ms | 170 | 21g | 60 XP | 46 |
| `ranged` | Project Bot | 300 | 0 / 0 | 24 | 330 px | 1550 ms | 170 | 15g | 30 XP | 42 |
| `siege` | Printer Tank | 950 | 0 / 0 | 42 | 320 px | 2000 ms | 170 | 60g | 92 XP | 60 |
| `super` | Production Mech | 1650 | 80 / 0 | 190 | 85 px | 1200 ms | 190 | 90g | 97 XP | 72 |

### 3.2. Jungle Camps (12 Camps Total: 4 Quadrants x 3 Camps Each)
- **Spawn & Leash:** Initial spawn at `0:15` (`CAMP_SPAWN_MS = 15000`); `CAMP_LEASH_RADIUS = 620 px` (`MONSTER_SPEED = 300`, `MONSTER_RETURN_SPEED = 600`, `MONSTER_REACH = 70 px`; leashed monsters regenerate `50% max HP/s` on return).
- **Time-Based Camp & Epic Scaling (`campScaleAt(matchMs, epic)` in `shared/moba/rules.js`):**
  - **Jungle Camps (`epic = false`):** Start gentler at `0:00` (`0.68x HP`, `0.58x DMG`) so Lv 3 junglers clear their opening route cleanly, then scale linearly per match minute: `hpMul = min(2.1, 0.68 + mins * 0.08)`, `dmgMul = min(1.85, 0.58 + mins * 0.075)`, and `rewardMul = min(1.5, 1 + mins * 0.03)` applied to both Gold and XP.
  - **River Epics (`epic = true`):** Spawn at `1.0x` on first appearance (`3:00`), then scale after minute 3: `hpMul = min(1.8, 1 + max(0, mins - 3) * 0.06)` and `dmgMul = min(1.5, 1 + max(0, mins - 3) * 0.04)`.
- **Symmetry:** Blue Top-Jungle (`tj_*`, Robot variants) and Blue Bot-Jungle (`bj_*`, Bug variants) mirror identically to Red side (`6` Blue + `6` Red = `12` camps).
- **Buff Camps:** Each quadrant's `big` camp (`tj_big` top-side = Blue Buff; `bj_big` bot-side = Red Buff) spawns `1` Legacy Mainframe.

| Camp Type | Variants (Top / Bot) | Mobs/Camp | Camps on Map | HP | DMG | Gold/Mob | XP/Mob | Respawn |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `small` | Coffee Drones / Loose Bugs | 3 | 4 (12 mobs) | 320 | 16 | 15g | 40 XP | 60s |
| `medium` | Shredder Bots / Legacy Beetles | 2 | 4 (8 mobs) | 720 | 28 | 40g | 90 XP | 75s |
| `big` | Legacy Mainframe | 1 | 4 (4 mobs) | 1500 | 48 | 110g | 200 XP | 90s |

### 3.3. River Epic Objectives (Sprint Stacks / Release Soul, CI Runner & THE DEADLINE)
- **Three-Stage Objective Cadence (`EPIC_SPOTS`):**
  1. **Lower River Pit `(4005, 4355)` — `THE CEO'S GOLDEN BUG` (`3:00` first spawn, `3:00` respawn):** Awards `+200g` per teammate, `300 XP`, and **+1 Sprint Stack (`1..4`)** tracked via `TeamState.objectivesJson` (`{ b, r, heraldAt, heraldUp, heraldDone }`, parsed via `parseObjectivesState`). Each stack grants a permanent cumulative team tier (`sprintBonusesFor(stacks)`):
     - **Stack 1 — Build Speed:** `+4%` Attack Speed & `+4%` Haste (within `MAX_HASTE_PCT = 0.40`).
     - **Stack 2 — Cloud Scale:** `+5%` AD & `+5%` AP.
     - **Stack 3 — Firewall Harden:** `+6%` Armor & `+6%` MR.
     - **Stack 4 — Hotfix Regen & Release Soul:** `+1.2%` Max HP / `5s` out-of-combat regen (`>= 6s` since taking damage) **plus** permanent **Release Soul** (`'releaseSoul'` buff tag in `TeamChamp.buffs`, `announce: 'release_soul'`). Every `4.0s` (`RELEASE_SOUL.cdMs = 4000`), damaging an enemy champion with a basic attack or skill triggers a non-reentrant adaptive burst (`65 + 8 * (Lv - 1) + 18% AD` physical or `+ 22% AP` magic, `fx: 'soulProc'`) and `+15%` Move Speed for `1.5s`.
  2. **Upper River Pit `(1995, 1645)` Early/Mid Window (`6:00–13:00`) — `CI RUNNER` (`herald`):** Single-spawn push boss (`3600 HP`, `78 DMG`, `1550 ms` atk). If still alive at `13:00` (`EPICS.herald.despawnMs = 780000`), it recalls cleanly for scheduled maintenance (with up to `15s` active-combat grace until `13:15`) to hand the upper pit over to `THE DEADLINE`. Slaying `CI Runner` grants `+150g` per teammate, `350 XP`, and immediately deploys an allied **CI Runner Siege Bot (`siege_bot`)** down the nearest lane with a standing enemy tower (`_deploySiegeBot`, excluded from `MINION_LANE_CAP` / `MINION_TOTAL_CAP`, grants `650 px` team vision, satisfies `BACKDOOR_RADIUS`):
     - **Siege Bot Stats (`CI_BOT`):** `2600 HP` scaled by `campScaleAt(matchMs, true).hpMul`, `25` Armor, `95` melee DMG (`1600 ms`, `100 px` range), `195 px/s` move speed, `100g` / `150 XP` kill bounty if finished by an enemy champion (no bounty on self-recoil destruction).
     - **Tower Ramming Slam:** Within `420 px` (`chargeRange`) of a vulnerable enemy tower (never rams the Production Core), winds up `700 ms` (`fx: 'heraldCharge'`, cancellable by hard CC), dashes at `780 px/s`, slams for `450 + 18% tower maxHp` **True Damage** (`bypassBackdoor: true`, `4.5s` charge CD), splashes `120` physical damage + `220 px` knockback to enemy champions within `220 px` (`fx: 'heraldSlam'`), and suffers `40%` self-maxHP recoil per slam (capping at 2 slams).
     - **Tower Shot Cap (`dmgSiegeBotPctMaxHp = 0.10`):** Towers and Production Cores deal strictly `10%` max HP per shot to `siege_bot` (rather than the `28%`/`32%` minion cap).
  3. **Upper River Pit `(1995, 1645)` Late Window (`13:00+`) — `THE DEADLINE` (`deadline`, `4:00` respawn):** Replaces `CI Runner` in the upper pit from `13:00` onward (`+100g` per teammate, `400 XP`, `90s` Pure Siege buff: `+20%` structure damage + `+40%` minion HP/DMG; `0%` champion-vs-champion damage amp). `EPIC_LEASH_RADIUS = 900 px`; `The Deadline` slam cleaves within `DEADLINE_CLEAVE_RADIUS = 150 px`.

| ID | Boss | Pit | HP | DMG | Atk Cadence | Team Gold | XP | First / Respawn | Strategic Reward |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| `golden` | THE CEO'S GOLDEN BUG | Lower `(4005, 4355)` | 2600 | 40 | 1300 ms | +200g/teammate | 300 XP | 3:00 / 3:00 | Economy + 1 Sprint Stack (`1..4` -> permanent **Release Soul**) |
| `herald` | CI RUNNER | Upper `(1995, 1645)` | 3600 | 78 | 1550 ms | +150g/teammate | 350 XP | 6:00 / Once (despawns `13:00`) | Deploys allied **CI Runner Siege Bot** (`siege_bot`) lane tower rammer |
| `deadline` | THE DEADLINE | Upper `(1995, 1645)` | 4500 | 110 | 1700 ms | +100g/teammate | 400 XP | 13:00 / 4:00 | Pure Siege (`+20%` struct dmg + `+40%` minion HP/DMG for `90s`; `0%` PvP amp) |

### 3.4. Kill Streak & Visible Shutdown Bounty Table (`shutdownBountyGold(streak)`)
Canonical shutdown bonus gold is exported from `shared/moba/rules.js` (`shutdownBountyGold` / `bountyBonus`, `SHUTDOWN_BOUNTY_MIN_STREAK = 3`, `SHUTDOWN_BOUNTY_CAP = 700`), dual-synced with zero schema changes via `kit:bounty:<gold>` in `TeamChamp.buffs` (overhead nameplates/target frame/2D self-HUD) and `TeamState.objectivesJson.bounties` (FoW-safe TAB scoreboard), and surfaced as antique-gold `+Xg` pills and `SHUTDOWN +Xg` kill feed entries (`feed.bounty`):

| Victim Consecutive Streak | Shutdown Bonus Badge | Total Kill Gold (`300g` + Bonus) |
| :---: | :---: | :---: |
| 0 - 2 | +0g (hidden) | 300g |
| 3 | `+300g` | 600g |
| 4 | `+450g` | 750g |
| 5 | `+600g` | 900g |
| 6+ | `+700g` (cap) | 1,000g |

---

## 4. Structures, Tower AI, Ward Trinket & Heal Relics

- **Structure HP & Armor:** Tier-1 Tower `2100 HP` / `40 Armor`; Tier-2 Tower `2500 HP` / `40 Armor`; Tier-3 Core Firewall (`top_3`, `mid_3`, `bot_3`) `2900 HP` / `40 Armor`; **Deploy Gate Inhibitor (`kind: 'inhibitor'`, `tier: 4`, `top_inhib`/`mid_inhib`/`bot_inhib`)** `4000 HP` / `20 Armor` / `20 MR` (non-attacking, `750 px` sight radius); Production Server Core (`tier: 5`) `5000 HP` / `30 Armor`.
- **Outer Tier-1 Turret Plating ("Firewall Plating", `0:00-10:00`):**
  - Applies exclusively to all `6` outer Tier-1 lane towers (`top_1`, `mid_1`, `bot_1` per side; Tier-2, Tier-3 Core Firewalls, Deploy Gate Inhibitors, and Production Cores never receive plates).
  - **5 Destructible Plates (`TURRET_PLATES = 5`):** Each plate spans `20%` max HP (`420 HP` on a `2100 HP` T1 tower), computed deterministically from existing `TeamStructure` fields via `turretPlatesRemaining(struct, matchMs)` (zero Colyseus schema changes).
  - **Local Gold Split (`TURRET_PLATE_GOLD = 125g`):** Crossing each `20%` threshold splits `125g` equally among all alive enemy champions within `TURRET_PLATE_SHARE_RADIUS = 1200 px` (falling back to the attacking champion if out of range; `0g` if broken by unattended minions), emitting `fx: 'plateBreak'` + `AudioManager.plateBreak()`.
  - **Stacking Resistance (`TURRET_PLATE_RESIST_PER_LOST = +25`):** Each broken plate adds `+25` bonus Armor and MR (`40 -> 65 -> 90 -> 115 -> 140` resist across 0-4 broken plates) until `10:00`.
  - **10:00 Expiration (`TURRET_PLATE_END_MS = 600000`):** At `10:00`, all remaining Firewall Plates shed cleanly across surviving T1 towers (`announce: 'plates_fall'`), removing all bonus plate resistance.
- **Tower & Core Combat / Aggro:**
  - **Towers:** `range = 600 px`, `atkMs = 1000 ms`, `dmgChampByTier = { T1: 155, T2: 195, T3 Core Firewall: 260 }` (`+25%` per consecutive hit on the same champion, capped at `TOWER_MAX_RAMP_HITS = 6` -> `+150%` max, up to `650/shot` on Tier-3 Core Firewall on both server & `OfflineSim`), `dmgMinionPctMaxHp = 28%` max HP, `dmgSiegeBotPctMaxHp = 10%` max HP against `CI Runner Siege Bot` (`siege_bot`), and `dmgSuperPctMaxHp = 8%` max HP against `Production Mech` (`super`).
  - **Production Server Core (`CORE`):** Defends itself with `range = 640 px`, `atkMs = 950 ms`, `dmgChamp = 300` (`+25%` per consecutive hit, capped at `6` stacks -> up to `750/shot`), `dmgMinionPctMaxHp = 32%` max HP, `dmgSiegeBotPctMaxHp = 10%` max HP against `siege_bot`, `dmgSuperPctMaxHp = 8%` max HP against `super`, bush vision inside `640 px`, and live target laser + danger range ring.
  - **Targeting Priority:** Both Towers and Production Server switch immediately to any enemy champion damaging an ally within `TOWER_AGGRO_VICTIM_PAD = 200 px` over the last `TOWER_AGGRO_MS = 2000 ms` with a red Warning Laser, else enemy minions first, else nearest enemy champion.
- **Deploy Gate Inhibitor Lifecycle (`INHIBITOR`, `TOWER.tier3RespawnMs = 0`):**
  - Tier-3 Core Firewalls no longer respawn (`TOWER.tier3RespawnMs = 0`). Each lane's **Deploy Gate Inhibitor** (`top_inhib`, `mid_inhib`, `bot_inhib`) sits directly behind its Tier-3 tower and unlocks strictly when that lane's Tier-3 tower falls.
  - **Out-of-Combat Self-Repair:** Living damaged Deploy Gates regenerate `15 HP/s` (`regenPerSec`) after `5s` without taking damage (`regenDelayMs = 5000`).
  - **5-Minute Respawn (`respawnMs = 300,000 ms`) & Core Lock:** Destroying any Deploy Gate unlocks the enemy Production Server Core, starts a `300s` respawn timer synced in `TeamState.objectivesJson.inhibs` (`parseInhibitorRespawns`), emits `announce: 'inhib_down'`, and triggers allied `Production Mech` waves in that lane (`2` per lane across all 3 lanes if all 3 enemy Deploy Gates are down). At `15s` remaining (`warnBeforeMs = 15000`), emits `announce: 'inhib_soon'` once; at `300s`, restores the Deploy Gate at full `4000 HP`, emits `announce: 'inhib_respawn'`, halts Super Minions in that lane, and re-locks the Production Server's invulnerability shield if all 3 Deploy Gates are standing again.
  - **`CI_BOT` Siege Bot Parity:** If all 9 enemy towers are down, `_deploySiegeBot` selects a lane with a standing Deploy Gate Inhibitor; `heraldCharge` tower ram-charges remain restricted to `kind === 'tower'` while standard Siege Bot melee attacks damage exposed Inhibitors and the Core cleanly.
- **Backdoor Protection & Crunch Time:** Structures take `0.40x` damage (`BACKDOOR_DAMAGE_MUL = 0.4`) without allied minions within `BACKDOOR_RADIUS = 700 px`. After `30:00` (`CRUNCH_MS`), backdoor guard disables and structures take `2.0x` damage (`CRUNCH_STRUCT_MUL = 2`) in both `TeamRoom` and `OfflineSim`.
- **Tower Heal Relics:** `6` orbs behind Tier-1 towers restore `18% max HP + 15% max Mana` (`60s` respawn).
- **Jungle Buffs (75s):** Top-side big camp -> **Blue Buff** (`+3%` max mana/s regen, `+15%` Haste in the capped `40%` Haste pool); Bot-side big camp -> **Red Buff** (`+18` burn dmg, `20%` slow for `1.5s`).
- **Ward Trinket (Key `[4]`):** Free stealth ward (`750 px` sight radius, `550 px` cast range, `45s` duration, `90s` cooldown, max `2` active wards per player; wards placed inside bushes reveal enemies hiding in that bush).

---

## 5. Bot AI Architecture & Decision Mechanics

### 5.1. Online Server Bots (`server/game/moba/MobaBots.js`)
- **Authoritative Parity & Zero-Cheat Vision:** Every bot acts strictly through the room's public intent handlers (`_doOrder`, `_doCast`, `_doBuy`, `_doRecall`, `_doWard`), obeying identical cast range, mana, cooldown, stun/root, wall-collision, ward cooldown, and fountain-shop rules. Enemy sensing filters through `room.canSee(team, e, now)` so bots never see enemies or hidden-origin projectiles concealed in Fog of War or unwarded bushes.
- **Role-Based Pick, Role-Tag Respect & Spell Assignment:** Bots fill open seats per `ROLE_ORDER` (`top`, `jungle`, `mid`, `bot`, `support`) using `ROLE_PICKS`, respect human `TOP`/`JG`/`MID`/`BOT`/`SUP` role preferences (`draftJson.roles` via `_claimedRole` and `_rebalanceBots`), and equip role Summoner Spells (`ROLE_SPELLS`).
- **Static Skill Classification (`SkillEngine.classifySkill`):** On spawn, each bot statically tags its `Q/W/E/R` skills (`damage`, `cc`, `hardCC`, `heal`, `shield`, `defensive`, `steroid`, `speed`, `mobility`, `selfCentered`, `allies`, `zone`, `fan`, `knockback`, `wallStun`, `atPet`, `petBuff`) so all 36 champions use generic tactical rules without hardcoded per-champion scripts.

#### Adaptive MMR & Custom Room 5-Tier Bot Difficulty Ladder (`shared/moba/botLevels.js` & `MobaBots.js`)
In Quick Play, the server selects difficulty from the match's average human MMR (`botSkillFor(avgMmr)`). In **Custom Rooms**, rooms default to **`beginner`** (`DEFAULT_BOT_LEVEL`) and only the **host** (`hostId`) can switch `beginner` / `basic` / `standard` / `advanced` / `expert` via `botLevel` (legacy aliases `easy` -> `standard`, `normal` -> `advanced`, `hard` -> `expert`). Per-tier tactical AI capabilities (`useJungle`, `useWards`, `wardIntervalMs`, `dodgeSkillshots`, `dodgeProb`, `dodgeHoldMs`, `dodgeCdMs`) govern jungling, CCTV warding, and perpendicular skillshot dodging:

| Tier | Quick Play MMR / Custom | Think Cadence | Aim / Aggro | Cast Prob | Spells | Jungle / CCTV Wards | 100ms Skillshot Dodge | Retreat (Solo / Out) | Danger | Grace / Mercy |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Beginner** | `< 920` (Custom default) | `950–1350 ms` | `0.08–0.22` / `0.12–0.28` | `16%` | Off | Off / Off | Off | `45%` / `65%` | `1.0x` | `8:00` / `1` in `240s` |
| **Basic** | `920–1009` | `680–960 ms` | `0.16–0.36` / `0.22–0.45` | `30%` | Off | Off / Off | Off | `36%` / `56%` | `1.2x` | `6:00` / `2` in `210s` |
| **Standard** | `1010–1099` (`easy` alias) | `480–680 ms` | `0.25–0.50` / `0.35–0.65` | `45%` | Off | On / On (`15s` CD) | Off | `28%` / `48%` | `1.4x` | `4:00` / `2` in `180s` |
| **Advanced** | `1100–1219` (`normal` alias) | `300–440 ms` | `0.50–0.75` / `0.50–0.80` | `68%` | On | On / On (`8s` CD) | On (`62%`, `240 ms` hold, `1.4s` CD) | `22%` / `42%` | `1.65x` | `2:00` / `3` in `120s` |
| **Expert** | `>= 1220` (`hard` alias) | `170–250 ms` | `0.80–0.96` / `0.70–0.95` | `90%` | On | On / On (`4s` CD) | On (`90%`, `300 ms` hold, `0.9s` CD) | `16%` / `35%` | `2.0x` | `0:00` / Disabled |

*Note: Newcomer Grace & Mercy Rules immediately lift for `4s` (`PROVOKED_MS = 4000 ms`) whenever a human damages the bot. Beginner (`0.62x`) and Basic (`0.78x`) apply `botDmgMul` against human champions.*

#### Role-Based Jungling, Proactive CCTV Warding & 100ms Skillshot Dodging
1. **Role-Based Jungling (`ensureTeamJunglers`, `standard+`):**
   - At match start, guarantees each team has a dedicated jungler without overwriting any human's claimed `TOP`/`JG`/`MID`/`BOT`/`SUP` role preference.
   - Executes a deterministic 6-camp own-side circuit (`JUNGLE_CIRCUIT`: `tj_small -> tj_big -> tj_medium -> bj_medium -> bj_big -> bj_small`), clearing nearby alive camps (`< 900 px`) before crossing mid, ganking low-HP / overextended laners (`> 52%` lane progress) via river/jungle flanks, and staging at epic pits `15s` before spawn (`EPIC_STAGE_BEFORE_MS = 15000`).
2. **Proactive CCTV Warding (`_maybePlaceWard`, `standard+`):**
   - Evaluates `16` verified tactical `WARD_SPOTS` exported from `server/game/moba/MobaBots.js` (mid-river pixel bushes `b5`/`b8`/`b22`/`b25`, upper/lower epic pits & approach bushes, and defensive jungle chokes) within `WARD.castRange = 550 px` via `_doWard`.
   - Skips spots already covered by an allied ward within `650 px`, boosts priority for active or `< 45s` upcoming epic pits, and respects per-tier `wardIntervalMs` spacing alongside standard `90s` ward cooldowns and `2` active wards/player limits.
3. **100ms Perpendicular Skillshot Dodging (`_checkDodge`, `advanced` & `expert`):**
   - Runs every `100 ms` inside `MobaBots.tick()` (independent of slower `_think()` intervals) scanning visible incoming enemy projectiles in `room.skills.projectiles` within `340 px` along the ray.
   - Rolls once per projectile ID against `dodgeProb`, selects a perpendicular sidestep (`hitR + 68 px`) validated against `nav.clipMove` walls (`>= 55%` clearance) and enemy tower range, and locks movement for `dodgeHoldMs` (`240 ms` / `300 ms`) to eliminate jitter.

#### Power & Danger Formula
Each bot evaluates local fight odds using `_power(c)` and `_localPowers(team, x, y, r)`:
- `ChampionPower = (0.3 + hpPct) * (level + 3) * (1 + itemGold / 4000)`
- Allied towers within range contribute `TOWER_POWER = 18` (~a mid-game champion).
- If `enemyPower > allyPower * tier.danger` (and the bot cannot guarantee an immediate burst kill on a low-HP target within `range + 60 px`), the bot enters `backoff` mode toward its nearest allied tower.

#### 8-Priority Per-Tick Brain State Machine (`_think`)
1. **Dead / Fountain Shopping & Healing:** Purchases next affordable item along `CHAMPIONS[id].build` (utilizing Basic -> Core combine discounts) and waits in fountain until `>= 90%` HP (`BASE_HEAL_TO = 0.90`) and `>= 50%` Mana unless enemies threaten within `1000 px`.
2. **Recall Safety Check:** Holds position while recalling; aborts immediately if a visible enemy champion closes within `800 px`.
3. **Tower Aggro Step-Out & Dive Evaluation:** Steps outside enemy tower range (`TOWER.range + 160`) if focused unless committed to a valid tower dive (`Lv >= 3`, lone target `<= 35%` HP, no enemy ally within `900 px`).
4. **Low-HP Retreat & Escape Spells:** Flees toward fountain when below tier `retreatHp` (or `retreatOut` when outnumbered), casting `Alt+Tab` Flash (`<= 22%` HP), `Overtime` Ghost (`<= 45%` HP), `Ctrl+Z` Barrier (`<= 32%` HP), or mobility dashes.
5. **Rich Recall to Shop:** Recalls from a quiet lane once holding `>= 850g` (`RECALL_GOLD_MIN`) and able to afford the next build item.
6. **Danger Evaluation & Local Combat:** Engages optimal visible target using wall-aware dashes (skipping dashes that hit walls immediately), `wallStun` knockback priority (aiming targets toward nearby walls), `at: 'pet'` Shockwave triggers when enemies stand near Servo, `Coffee Break` Heal (`<= 28%` self / `<= 20%` ally), `Escalate` Ignite (`<= 45%` foe HP), and `kill -9` Smite (contests epics within `2600 px`).
7. **Team Macro Coordinator (`_plan` every `1000 ms`):**
   - **Defend:** Prioritizes highest-tier structure taking champion damage (`<= 2200 px` response radius in early game).
   - **River Epics:** Evaluates `['deadline', 'herald', 'golden']` — commits when alive allies and average HP (`> 50%`) meet objective thresholds (`Golden Bug >= Lv 3`, `CI Runner >= Lv 5` & `>= 2` allies, `THE DEADLINE >= Lv 6` & `>= 3` allies; immediately contests if an enemy is spotted within `650 px` of a live epic; drops attempt after `60s` timeout with `25s` cooldown).
   - **Late-Game Group Push:** Rallies all 5 bots to push the weakest lane after `10:00` (`GROUP_AFTER_MS`) or once `>= 3` enemy towers fall (re-evaluated every `45s`).
8. **Role Default Loop:**
   - **Laners (`top` / `mid` / `bot`):** Hold behind allied wave, prioritize last-hitting/pushing, and siege unlocked towers alongside minions (push-through mode engages after `3:30` to prevent lane stalemates).
   - **Jungler:** Clears quadrant camps sequentially; attempts first gank after initial camp (`0:40–1:00`, subsequent ganks every `12–20s`, `GANK_MIN_SCORE = 0.05`) and joins tanked tower sieges within `3000–5000 px` after `2:00`.
   - **Support:** Shadows bot-lane marksman, applies ally heals/shields/speed buffs, and peels melee divers.
- **Bot Rollback Voting:** When a human calls a `ROLLBACK` vote, bots cast their vote `800–3000 ms` later (`VOTE_BOT_DELAY_MS`) and vote **YES** if their team trails by `>= 10` kills (`VOTE_BOT_KILL_GAP`) or has lost more structures than the enemy.

### 5.2. Offline Practice Bots (`src/entities/moba/OfflineSim.js`)
- Mirrors the 5-tier bot difficulty ladder (`shared/moba/botLevels.js`) and server Bot AI behaviors so offline matches exercise identical macro, vision, and combat counterplay:
  - **Role-Based Jungling & Macro:** Runs `_ensureTeamJunglers()` (respecting the human player's chosen role from `LocalDraft`), follows the 6-camp `JUNGLE_CIRCUIT`, scores low-HP/pushed lane ganks, stages `15s` before epic spawns, and rallies for `['deadline', 'herald', 'golden']`.
  - **Proactive CCTV Warding:** Places wards across verified `WARD_SPOTS` via `_maybePlaceWard()` / `_placeWard()` on `standard+` difficulty tiers.
  - **100ms Skillshot Dodging & Active Projectiles:** Tracks live linear skillshots in `_activeProjs` with impact-time corridor verification (`distToSeg`), allowing `advanced`/`expert` bots to execute genuine perpendicular sidesteps via `_checkDodge()` every `100 ms`.
  - **Economy & Progression:** Retreats below tier `retreatHp`, auto-spends skill points (`R > Q > W > E`), auto-picks Code Augments at Levels `5 / 10 / 15`, and uses Summoner Spells (`heal` / `barrier` / `ignite` / `smite`).

---

## 6. Match Lifecycle, Reconnect & Rollback Surrender

- **Phases:** `lobby` (`30s` base, `+10s` per later join up to `45s` max, `3s` when all 10 human seats fill) or Custom `room` -> optional **`ban`** (`20s` simultaneous 3v3 Ban Phase when Custom Room `draftMode === 'draft'`, `1.5s` fast-forward once all ban slots lock) -> `select` (`30s` draft timer, bots lock in `1–3s`, `1.5s` all-locked fast-forward; Draft mode enforces ban rejection & global no-mirror picks) -> `loading` (`2.5s`) -> `playing` -> `ended` (`20s` victory linger).
- **Reconnect & Abandonment:** Human seats remain reserved for the entire match (`TEAM_RECONNECT_GRACE_S = 300s` client auto-retry). If zero humans remain connected for `5 min` (`ABANDON_MS`) or all seats explicitly leave (`10s`, `ABANDON_EMPTY_MS`), the room closes cleanly.
- **Rollback Surrender Vote:** Available from `12:00` (`ROLLBACK_FROM_MS = 720000 ms`). Vote remains open `20s`, requires `>= 4/5` YES votes with **zero human NO vetoes** (`ROLLBACK_NEED = 4`), and enforces a `180s` team cooldown after any failed vote.


---

## 7. Simulation Tick Execution Order (`TeamRoom` & `OfflineSim`)

Every `50 ms` (`20 Hz`), the authoritative simulation advances `dt = min(0.1, elapsedSec)` in a deterministic sequence:

1. **Scheduled Timers:**
   - Epic objective spawn timers (`golden` at `3:00` / `3:00` respawn, `herald` CI Runner at `6:00` with `13:00` handover despawn, `deadline` THE DEADLINE at `13:00` / `4:00` respawn) and `10:00` outer Firewall Plate expiry (`TURRET_PLATE_END_MS`).
   - Delayed ranged auto-attack / tower projectile resolution callbacks and `SkillEngine` delayed `circle` / `zone` ticks (plus `_activeProjs` advancement in `OfflineSim`).
2. **Minion Wave Spawner:**
   - Checks `now >= _nextWaveAt` (`20s` initial, `30s` cadence).
   - Enforces `MINION_LANE_CAP = 16` per team/lane and `MINION_TOTAL_CAP = 60` server-wide.
   - Applies `1 + 0.025 * (wave - 1)` scaling and `DEADLINE_MINION_HP_MUL = 1.4` (`+40%` HP/DMG) when `The Deadline` siege buff is active.
3. **Unit Tick (`_unitTick`):**
   - **Wards (`kind === 'ward'`):** Despawns when `t >= _expiresAt` (`45s`).
   - **Pets (`kind === 'pet'`):** Follows owner `110 px` behind at `1.15x` owner MS; teleports if distance `> PET_LEASH = 900 px`; attacks owner's target or last champion hit within `3.0s`.
   - **Minions:** Scans `MINION_AGGRO_RANGE = 520 px` (`MINION_RETARGET_MS = 250 ms`), prioritizes enemy champions who damaged an ally within `2.5s`, drops chase past `700 px`, and stops `160 px` from an invulnerable enemy core.
   - **Jungle Monsters & Epics:** Evaluates `CAMP_LEASH_RADIUS = 620 px` (`EPIC_LEASH_RADIUS = 900 px`); resets home at `600 px/s` while regenerating `50% max HP/s`.
4. **Tower Tick (`_towerTick`):**
   - Scans `TOWER.range = 600 px` (squared distance).
   - Priority 1: Enemy champion that damaged an allied champion within `2.0s–2.5s` inside `TOWER_AGGRO_VICTIM_PAD`.
   - Priority 2: Nearest visible enemy minion in range.
   - Priority 3: Nearest visible enemy champion in range.
   - Resets ramp counter (`_rampCount`) when switching off a champion.
5. **Champion Tick (`_champTick`):**
   - Dead check -> `_respawn(c)` at fountain when `t >= respawnAt`.
   - Heal Relic pickup check (`68 px` radius, `18% HP + 15% Mana`, `60s` CD).
   - Active buff & DoT resolution (`coffee`, `blueBuff`, `redBuff`, `deadline`, `ghost`, `ignited` `500 ms` True Damage ticks).
   - Bush entry/exit transitions (`Bush Hacker` `12s` CD reveal, `Shadow Ops` `+20%` MS).
   - Shield expiration (`t > _shieldUntil`), passive HP/Mana regen (`4x` OOC or `12%/15%` in fountain + flat `manaRegen`), passive gold (`2.4g/s` after `0:30`).
   - Recall channel completion (`4.0s`, or `2.6s` with `Recall Optimization`) -> teleports to fountain and snaps pet.
   - Displacement / Stun gate (`_dispUntil > t` or `stunnedUntil > t` blocks movement and orders).
   - Bot AI decision (`_think` / `_botThink`), followed by path-smoothed movement (`nav.findPath`) or basic attack execution (`1000 / as`).
6. **Visibility & Interest Pass (`_updateBushes` / `StateView`):**
   - Updates `inBush` tags for all units and champions and refreshes per-team `StateView` visibility at `20 Hz`.

---

## 8. Worked Combat & Economy Calculation Examples

### 8.1. Shred -> Penetration -> 60% Cap Example
- **Scenario:** Lv 18 `Stack` (`114.2` base Armor + `140` item Armor + `15` Failover Armor = `269.2` Armor) is marked by `Lint` (`Strict Audit`: `15%` shred) and hit by `Tester` with `Root Sudo` (`30%` Armor Pen) for `400` raw physical damage.
- **Step 1 (Shred):** `269.2 * (1 - 0.15) = 228.82` Armor.
- **Step 2 (Penetration):** `228.82 * (1 - 0.30) = 160.17` Armor.
- **Step 3 (Cap Check):** `269.2 * 0.40 = 107.68`. Since `160.17 >= 107.68`, `EffectiveArmor = 160.17`.
- **Step 4 (Mitigation):** `PostResist = 400 * 100 / (100 + 160.17) = 153.75` physical damage.

### 8.2. Critical Strike & `2.0x` Non-Crit Amplification Cap Example
- **Scenario:** `Tester` lands a 3rd basic attack (`JIT Compiler` `1.60x` crit + `Regression Mark` `1.35x`) against a stunned target below `25%` HP (`Git Blame Gauntlet` `1.15x` + `Execution Protocol` `1.14x` + `Crowd Control` `1.15x`), with `BaseAfterResist = 200`.
- **Crit Separation (`didCrit = true`):** `1.60x` critical base is `200 * 1.60 = 320`.
- **Uncapped Non-Crit Passive Product:** `1.35 * 1.15 * 1.14 * 1.15 = 2.0354x`, yielding `320 * 2.0354 = 651.34`.
- **Ceiling Check:** `AmpCeiling = (200 * 1.60) * 2.0 + 40 = 680` (`3.20x` effective crit multiplier + `40` flat buffer; non-crit hits cap at `200 * 2.0 + 40 = 440`). Since `651.34 <= 680`, the `+40` buffer absorbs the marginal overage, whereas stacking additional multipliers (e.g., `Hotfix Fury` + `Overclock`) clamps cleanly at `680`.

### 8.3. Unified Cooldown Reduction Example (`40%` Haste vs `54.4%` Total CDR)
- **Scenario:** `Ops` owns `Rubber Duck` (`20%`) + `Team Lunch` (`15%`) + `Headphones` (`10%`) = `45%` raw item haste, plus `Blue Buff` (`15%`). Casts Rank 5 `Auto-Heal` (`11s` base CD) and Rank 3 `Blue-Green Deploy` (`90s` base CD).
- **Haste Cap:** `min(0.40, 0.45 + 0.15) = 0.40`.
- **Rank 5 `Auto-Heal` (`54.4%` Effective CDR):** `11,000 * (1 - 0.40) * (1 - 4 * 0.06) = 6,600 * 0.76 = 5,016 ms` (`5.02s`).
- **Rank 3 `Blue-Green Deploy` (`47.2%` Effective CDR):** `90,000 * (1 - 0.40) * (1 - 2 * 0.06) = 54,000 * 0.88 = 47,520 ms` (`47.52s`).

### 8.4. 3-Stage Hard CC Diminishing Returns & Immunity Chain
- **Scenario:** Enemy hits `Stack E` (`0.60s` Stun) -> `1.0s` later `Hira R` (`1.00s` Stun) -> `1.0s` later `Lint W` (`1.05s` Root) -> `0.1s` later `Brick E` (`1.00s` Wall-Stun).
- **Hit 1 (`Stack E`):** `0.60s * 1.00 = 0.600s` Stun (`_ccChainCount = 1`, window expires at `t + 4.0s`).
- **Hit 2 (`Hira R`):** Within `4.0s` -> `1.00s * 0.50 = 0.500s` Stun (`_ccChainCount = 2`, window resets to `t + 4.0s`).
- **Hit 3 (`Lint W`):** Within `4.0s` -> `1.05s * 0.25 = 0.263s` Root (`_ccChainCount = 3`, triggers `2.0s` Hard CC Chain Immunity until `t_hit3 + 0.263s + 2.0s`, resetting `_ccChainCount = 0`).
- **Hit 4 (`Brick E` Wall-Stun):** Blocked by Chain Immunity (`0.000s` Stun).
- **Total Hard CC:** Capped at **`1.363s` (`1.36s`)** (down from `3.65s` raw / `2.175s` prior DR), eliminating `2+` second stun-locks before follow-up damage kills without counterplay.

---

## 9. Bot AI Sub-Systems Deep-Dive (`MobaBots.js`)

- **Target Scoring (`_pickFight`):** Filters visible enemy champions within engage range; skips protected humans during `graceMs` or after `mercyDeaths` unless `PROVOKED_MS` (`4s`) is active. Scores candidates by low HP %, isolation, and role priority (carries/mages prioritized over tanks).
- **Skill Geometry & Tactical Kit Casts (`_engage`, `_kitCasts`):**
  - **Wall-Pin Knockbacks:** For skills tagged `wallStun`, projects `clipMove` along the knockback vector from `caster -> target`; boosts cast priority when a wall lies within `knockback.dist`.
  - **Safe Dashes & Dynamic Barrier Glide:** For non-`toTarget` mobility dashes, checks `clipMove` clearance so bots never dash face-first into a blocking wall; dynamic barriers (e.g., `Guard` / `Arch`) are navigated via shared `moveSlide` wall-gliding.
  - **Explicit Tactical Kit Handlers (`_ready(..., allowSkip)`):** Kits normally skipped by generic targeting are cast via dedicated tactical checks inside `_kitCasts`: `summon` (`clip.w` Ring Light & `tester.w` Scout Drone, aiming through `clipMove` + `nearestFree` so summons never target inside walls), `zero.q` shadow clone, tower-safe `ticket.e` rescue kiosk (guarded by `!_enemyTowerAt(...)`), and upgraded `lint.r` `resolve` (triggers with `>= 1` live pin near a low/marked foe or `>= 2` pins along a chain segment).
  - **Pet Ult (`at: 'pet'`):** Evaluates enemy proximity to `Servo` rather than `Volt`'s own position.
- **Last-Hitting & Wave Control (`_lane`):** Laners position behind their allied minion frontline, prioritize minions below killable auto-attack HP for last-hit gold, and step back immediately if enemy minions aggro onto them (`MINION_CHAMP_AGGRO_MS`).
- **Jungle Clear & Gank Triggers (`_jungle`):** Clears `small -> medium -> big` quadrant camps; scores lane gank opportunities by enemy extension distance from tower and HP deficit (`>= GANK_MIN_SCORE = 0.05`).
- **Support Tethering (`_support`):** Follows the allied bot-lane carry within `350–500 px`, prioritizes `Coffee Break` / ally heals when carry drops below `65%` HP, and saves Hard CC skills to peel approaching melee champions.


---

## 10. Complete Tunables & Constants Reference (`rules.js` & `tuning.js`)

### 10.1. Core Simulation & Lobby Constants (`shared/moba/rules.js`)
| Constant | Value | Purpose |
| :--- | :---: | :--- |
| `TEAM_SIZE` | `5` | Players per side (`5v5`, bots fill open seats) |
| `TICK_MS` | `50 ms` | Authoritative `20 Hz` simulation step |
| `LOBBY_MS` / `LOBBY_JOIN_EXTEND_MS` | `30,000` / `10,000 ms` | Queue base wait and per-join extension |
| `LOBBY_MAX_MS` / `LOBBY_FULL_MS` | `45,000` / `3,000 ms` | Max lobby wait and full-10-human fast start |
| `SELECT_MS` / `LOADING_MS` | `30,000` / `2,500 ms` | Champion select timer and loading screen |
| `MAX_LEVEL` / `ULT_UNLOCK_LEVEL` | `18` / `6` | Level cap and R unlock level |
| `START_GOLD` / `PASSIVE_GOLD_PER_SEC` | `500g` / `2.4g/s` | Starting gold and passive income after `30s` |
| `KILL_GOLD` / `ASSIST_GOLD` / `FIRST_BLOOD_BONUS` | `300g` / `150g` / `+100g` | Champion takedown rewards |
| `TOWER_GOLD_TEAM` / `ASSIST_WINDOW_MS` | `120g` / `10,000 ms` | Global tower gold and assist credit window |
| `XP_SHARE_RADIUS` / `KILL_XP_BASE` | `1,300 px` / `140 + 30*Lv` | XP proximity sharing and kill XP formula |
| `RECALL_MS` / `FOUNTAIN_RADIUS` | `4,000 ms` / `520 px` | Base recall channel and shop/heal zone |
| `FOUNTAIN_HEAL_PER_SEC` / `FOUNTAIN_MANA_PER_SEC` | `12%` / `15%` | Fountain regeneration rates per second |
| `FOUNTAIN_LASER_DPS` | `1200` True DPS | Anti-spawn-camp laser inside enemy fountain |
| `INVENTORY_SLOTS` / `SELL_REFUND_PCT` / `SELL_UNDO_MS` | `6` / `75%` / `0 ms` | Inventory capacity and sell rules; no undo window |
| `MAX_HASTE_PCT` | `0.40` (`40%`) | Hard cap on combined Item + Blue Buff Haste |
| `CC_DR_WINDOW_MS` / `CC_DR_MUL` | `4,000 ms` / `[1, 0.5, 0.25]` | 3-stage Hard CC Diminishing Returns (`stun`, `root`, `wallStun`) |
| `CC_IMMUNE_AFTER` / `CC_IMMUNE_MS` | `3` hits / `2,000 ms` | Hard CC Chain Immunity window granted after 3rd Hard CC resolves |
| `WARD` | `45s / 90s CD / 750 px / max 2` | Free Vision Ward Trinket (`[4]`) |
| `OUT_OF_COMBAT_MS` | `6,000 ms` | Delay before `4x` OOC HP/Mana regen activates |
| `ATK_PROJ_SPEED` | `1,500 px/s` | Ranged auto-attack & tower projectile speed |
| `BACKDOOR_RADIUS` / `BACKDOOR_DAMAGE_MUL` | `700 px` / `0.40x` | Structure protection without nearby minions |
| `TURRET_PLATES` / `TURRET_PLATE_END_MS` | `5` / `600,000 ms` (`10:00`) | Outer T1 Firewall Plate count and expiry time |
| `TURRET_PLATE_GOLD` / `TURRET_PLATE_SHARE_RADIUS` | `125g` / `1,200 px` | Local split gold per cracked plate and eligibility radius |
| `TURRET_PLATE_RESIST_PER_LOST` | `+25` Armor & MR | Bonus T1 resistance per broken plate until `10:00` |
| `SPRINT_MAX_STACKS` / `RELEASE_SOUL` | `4` stacks / `4,000 ms` CD | Golden Bug Sprint tiers (`1..4`) and Release Soul combat proc |
| `CI_BOT` / `TOWER.dmgSiegeBotPctMaxHp` | `450 + 18% maxHp` / `10%` | CI Runner Siege Bot tower slam true dmg and tower shot cap |
| `INHIBITOR` / `TOWER.tier3RespawnMs` | `4000 HP`, `20 ARM/MR`, `300s` / `0 ms` | Deploy Gate Inhibitor stats, `15 HP/s` OOC repair, `15s` warning, `750 px` vision |
| `MINIONS.super` / `dmgSuperPctMaxHp` | `1650 HP`, `80 ARM`, `190 DMG` / `8%` | Production Mech stats, `500 px` ally rally aura (`+25% DMG`, `+20 ARM`), tower shot cap |
| `SHUTDOWN_BOUNTY_MIN_STREAK` / `CAP` | `3` streak / `+700g` cap | Visible Shutdown Bounty progression (`+300/+450/+600/+700g`) |
| `BAN_MS` / `BAN_SLOTS_PER_TEAM` / `EMOTE_COOLDOWN_MS` | `20,000 ms` / `3` / `4,000 ms` | Draft 3v3 Ban Phase timer/slots and 5-kind Emote Wheel rate limit |
| `CRUNCH_MS` / `CRUNCH_STRUCT_MUL` | `30 min` / `2.0x` | Late-game stalemate breaker |
| `KNOCKBACK_MS` / `BUSH_REVEAL_MS` | `200 ms` / `1,500 ms` | Displacement duration and bush attack reveal |
| `PET_SPEED_MUL` / `PET_LEASH` / `PET_OWNER_HIT_MEMORY_MS` | `1.15x` / `900 px` / `3,000 ms` | Companion pet follow, leash, and target memory |
| `ROLLBACK_FROM_MS` / `ROLLBACK_VOTE_MS` / `ROLLBACK_NEED` | `12:00` / `20s` / `4/5` | Surrender vote eligibility and quorum |
| `ABANDON_MS` / `ABANDON_EMPTY_MS` | `5 min` / `10s` | Room shutdown timers when humans disconnect |

### 10.2. Server-Only Simulation Constants (`server/game/moba/tuning.js`)
| Constant | Value | Purpose |
| :--- | :---: | :--- |
| `MAX_HUMANS` / `PATCH_MS` | `10` / `50 ms` | Max human players per room and patch cadence |
| `MAX_ATTACK_SPEED` / `MIN_MOVE_SPEED` | `2.5 /s` / `90 px/s` | Attack speed ceiling and minimum slowed MS |
| `RANGE_SLACK` / `TARGET_CAST_SLACK` | `12 px` / `30 px` | Latency tolerance on attack and targeted casts |
| `UNIT_REMOVE_MS` / `COFFEE_MAX_STACK` | `600 ms` / `3` | Corpse linger and Coffee regen stack limit |
| `TOWER_AGGRO_MS` / `TOWER_AGGRO_VICTIM_PAD` | `2,000 ms` / `200 px` | Tower champion-defense aggro window |
| `TOWER_MAX_RAMP_HITS` | `6` (`+150%` max) | Tower consecutive-hit damage ramp limit |
| `MINION_LANE_CAP` / `MINION_TOTAL_CAP` | `16` / `60` | Anti-pileup minion spawn caps |
| `CAMP_SPAWN_MS` / `EPIC_LEASH_RADIUS` | `15,000 ms` / `900 px` | Initial camp spawn and epic boss leash radius |
| `DEADLINE_CLEAVE_RADIUS` | `150 px` | Splash radius on `The Deadline` boss slams |
| `MAX_FAN_COUNT` / `MIN_ZONE_TICK_MS` | `15` / `100 ms` | Sanity caps on projectile fans and DoT zones |
| `INTEREST_RADIUS` / `VIEW_GC_MS` | `1,600 px` / `1,000 ms` | Event broadcast radius and `StateView` GC interval |
| `TEAM_RECONNECT_GRACE_S` | `300s` | Client auto-reconnect retry window |

---

## 11. Combat & Simulation Edge-Case Resolution Matrix

- **Simultaneous Kill / Projectile in Flight:** If a champion dies while their ranged auto-attack or skillshot is mid-flight, projectiles already spawned continue to travel and deal damage (`_damage` checks target aliveness, not projectile owner aliveness); lifesteal heals only if `!src.dead`.
- **Stasis (`Debugger Breakpoint`) Interactions:**
  - While `_stasisUntil > t`, target takes `0` damage from all sources (including True Damage, `Ignite` ticks, and Tower shots) and cannot move, attack, or cast skills.
  - Existing delayed telegraphs (`Pixel R`, `Model R`) still detonate on schedule; targets in Stasis ignore the hit.
- **Stealth (`Shadow Proxy`) Interactions:**
  - Grants `1.8s` stealth (`_stealthUntil`); enemy champions within `280 px` detect the stealthed unit normally.
  - Any basic attack, skill cast, or Summoner Spell cast calls `_reveal(c)`, immediately clearing `_stealthUntil = 0` and revealing the champion for `1500 ms` if inside a bush.
- **Recall Interruption:** Taking any post-shield/post-mitigation damage, receiving a `move`/`attack` order, casting a skill, or being stunned/displaced immediately cancels `recallUntil = 0`.
- **Shield Expiration vs. Damage:** Timed shields expire cleanly when `t > _shieldUntil`; `Stack`'s `Load Balancer` shockwave (`80 + 40% armor` in `190 px`) triggers only when enemy damage breaks an active shield (`hadShield && target.shield <= 0`), not on passive timer expiration.
- **Backdoor Transition:** Evaluated dynamically on every hit against a tower or core (`_hasMinionNear` within `700 px`); if the last allied minion dies mid-siege, subsequent hits immediately drop to `0.40x` until the next wave arrives or `30:00` Crunch Time activates.


---

## 12. Ranked Ladder, MMR & Match Scoring (`shared/moba/ranks.js`)

Team Mode uses a dual-rating system separating hidden skill matchmaking (`mmr`) from visible progression (`rating` / LP / Stars):

- **Hidden MMR (`MMR_START = 1000`):** Pure Elo computed on team averages (`BOT_RATING = 1000` per bot seat), ensuring balanced matches and feeding `botSkillFor(avgMmr)` (`Easy < 1050`, `Normal 1050–1199`, `Hard >= 1200`).
- **Visible Rank (`RATING_START = 700 = RANK_FLOOR`):** Starts at **Intern IV · 0 LP** and never drops below `RANK_FLOOR`.
- **Catch-Up Multiplier (`CATCH_UP_SPAN = 150`):** Every `150` points of `(mmr - rating)` grants `+100%` LP gain on wins (up to `3x`) and reduces losses down to `0.25x` so visible rank converges rapidly toward true MMR.
- **Placement Phase (`PLACEMENT_GAMES = 5`):** First 5 matches use `K_PLACEMENT = 48` (`2x` standard `K_RANKED = 24`).
- **Divisions & Stars:** Tiers **Intern** through **Principal** each span `4` divisions (`IV -> I`) of `DIV_SPAN = 50` rating (`100 LP`, `5` stars at `20 LP` per star). **CTO** (`1900+`) has no divisions and counts total stars (`Star x n`).

| Tier | Min Rating | Divisions | Badge Color |
| :--- | :---: | :---: | :---: |
| **Intern** (`intern`) | `700` | IV – I | `#9aa7b4` |
| **Junior** (`junior`) | `900` | IV – I | `#7ed957` |
| **Mid-level** (`mid`) | `1100` | IV – I | `#39c2ff` |
| **Senior** (`senior`) | `1300` | IV – I | `#b084ff` |
| **Staff** (`staff`) | `1500` | IV – I | `#ffd23f` |
| **Principal** (`principal`) | `1700` | IV – I | `#00e5ff` |
| **CTO** (`cto`) | `1900` | Uncapped Stars | `#ff4fa3` |

---

## 13. Buffs, Status Tags & Fountain Rules Reference

### 13.1. Synced Champion Status Tags (`ch.buffs`)
- `recall`: Active `4.0s` (`2.6s` with `Recall Optimization`) channel to fountain.
- `coffee`: Active Coffee consumable regen (`160 HP` + `70 Mana` over `6s`, max `3` stacks).
- `blueBuff`: `75s` top-side `big` camp buff (`+3%` max mana/s regen + `+15%` Haste in `40%` Haste pool).
- `redBuff`: `75s` bot-side `big` camp buff (`+18` bonus damage + `20%` slow for `1.5s` on hit).
- `deadline`: `90s` pure-siege team buff from `The Deadline` (`+20%` structure damage + `+40%` minion wave HP/DMG; `0%` champion PvP amp).
- `releaseSoul`: Permanent team buff unlocked at `4` Golden Bug Sprint Stacks (`Hotfix Regen` + `4s` CD adaptive combat burst + `+15%` MS for `1.5s` on champion damage).
- `ghost`: Active `Overtime` Summoner Spell (`+35%` MS + unit collision ignore for `6.0s`).
- `ignited`: Active `Escalate` DoT (`60 + 20/lv` True Damage over `5.0s` + `-50%` healing).
- `stasis`: Active `Debugger Breakpoint` (`[1]`) `2.0s` invulnerable stasis (golden crystalline shell + frozen 3D rig).
- `grievous`: Active `Strict Linter` (`-40%` healing cut for `3.0s`, overhead red-lint warning sigil).
- `lastStand`: Active `Last Stand` Augment (`-15%` damage taken for `3.0s`, amber defensive shell).
- `stealth`: Active `Shadow Proxy` (`[1]`) `1.8s` stealth veil (invisible beyond `280 px`, translucent `0.38` ally cloak).
- `kit:bounty:<gold>`: Active visible Shutdown Bounty (`300..700`), synced alongside `objectivesJson.bounties`.

### 13.2. Fountain Safe Zone & Anti-Spawn-Camp Rules
- **Radius & Healing (`FOUNTAIN_RADIUS = 520 px`):** Allied champions inside their fountain regenerate `12% max HP/s` and `15% max Mana/s` continuously and have full shop/sell access (`SHOP_ONLY_IN_FOUNTAIN = true`).
- **Enemy Fountain Laser (`FOUNTAIN_LASER_DPS = 1200`):** Any enemy champion entering the opposing team's fountain takes `1200` True Damage per second (`FOUNTAIN_FX_MS = 400 ms` hit FX cadence) in both `TeamRoom` and `OfflineSim`, bypassing Armor, MR, and shields to prevent spawn camping.
- **Respawn Reset:** Upon respawn, champion teleports to fountain spawn, resets HP/Mana to `100%`, clears `_nav`, and re-spawns any companion pet (`Servo`).

### 13.3. Complete Combat & Economy Flow Summary
1. **Early Game (`0:00 – 6:00`):** Start `500g`, buy 1 Basic Gear + Coffee, clear first camp (`0:15`) or lane wave (`0:20`), contest outer T1 **Firewall Plates** (`125g` split per plate, `+25` stacking Armor/MR), contest `3:00` **Golden Bug** (`+200g` team-wide + Sprint Stack #1 `Build Speed`), reach Lv 5 Augment #1 (~`2:45`) and Lv 6 Ult (~`4:00`).
2. **Mid Game (`6:00 – 13:00`):** Contest `6:00` **CI Runner** (`herald`) in the upper pit to deploy a tower-ramming **CI Runner Siege Bot** (`siege_bot`) before Firewall Plates drop at `10:00`, stack Golden Bug Sprint Tiers (`2..4` -> **Release Soul**), complete Core Boots + 2 Core items via Basic -> Core combine discounts, reach Lv 10 Augment #2 (~`8:30` with guaranteed Epic Skill Evolution), and transition to `10:00` group pushes.
3. **Late Game (`13:00 – 22:00+`):** `ROLLBACK` surrender opens at `12:00`; **THE DEADLINE** takes over the upper pit at `13:00` (`+20%` structure dmg + `+40%` empowered waves for `90s`), reach Lv 15 Augment #3 (~`14:00`), complete 5–6 Core items incl. Active `[1]` (`Stasis` / `Cleanse` / `Veil`), break Core Firewall (`tier 3`) -> Production Server Core, or trigger `30:00` Crunch Time (`2.0x` structure dmg).


---

## 14. Authoritative Bot AI & Simulation Decision Flow

### 14.1. `MobaBots._think(b, ch, now)` Execution Flow
```text
1. if ch.dead -> _shop(b, ch); return
2. if inFountain(ch) -> _shop(b, ch)
3. if ch.recallUntil > 0:
     if nearestEnemyChamp(ch, 800) -> abort recall & move away
     return
4. ctx = _sense(ch, now)   // strictly filtered by room.canSee(ch.team, e, now)
5. _supportCasts(b, ch, ctx, now)   // heal/shield low allies
6. _spellUtility(b, ch, ctx, now)   // Smite epic steal/secure, Heal, Barrier
7. if inFountain && (hp < 90% || mana < 50%) && no enemy < 1000px:
     stop & heal; return
8. if towerShootingMe(ch) && now >= b.diveUntil:
     stepOut(TOWER.range + 160); cast escape skills/spells; return
9. if _shouldRetreat(b, ch, ctx):
     retreat toward fountain + Flash(<=22% HP) / Ghost(<=45% HP); return
10. if _shouldRecallToShop(b, ch, ctx, now):  // >= 850g + next item affordable + safe
     _recall(b, ch, now); return
11. _snipe(b, ch, now)   // long-range finisher check
12. foe = _pickFight(b, ch, ctx, now)   // respects Human Grace & Mercy Rules
13. danger = _danger(ch, ctx)   // enemyPower > allyPower * tier.danger
14. if danger && !(burstKillPossible):
     _backOff(b, ch, ctx, danger, now); return
15. if foe:
     _engage(b, ch, foe, ctx, now); return
16. if _objective(b, ch, ctx, now): return   // Defend / Epic / Group Push
17. role loop: _jungle() | _support() | _lane()
```

### 14.2. `MobaBots._plan(team, now)` Macro Plan Priority
1. **Urgent Base & Structure Defense (`plan.defend`):** Scans all living friendly structures hit within the last `3000 ms` with `>= 1` visible enemy champion within `1200 px`, **plus** checks for enemy `Production Mech` (`super`) minions or champions threatening exposed **Tier-4 Deploy Gate Inhibitors** or the **Tier-5 Production Server Core**; selects the highest-tier threatened structure (`tier 5 Core > tier 4 Deploy Gate > tier 3 Firewall > tier 2 > tier 1`) and overrides standard lane farming when the base is under siege.
2. **River Epic & Smite Contest (`plan.epic`):**
   - Drops active epic call if alive allies `< 2` or elapsed `> 60,000 ms` (`25,000 ms` cooldown).
   - Evaluates `deadline` (`avgLevel >= 6`, `>= 3` allies), `herald` CI Runner (`avgLevel >= 5`, `>= 2` allies), and `golden` (`avgLevel >= 3`, `>= 3` allies or `>= 2` with jungler staged) when `alive >= enemiesAlive - 1` and `avgHp > 50%`, or contests immediately when an enemy is spotted within `650 px` of a live epic. Junglers actively save and time `kill -9` (Smite) for secure/steal bursts when an epic enters execute threshold.
3. **Group Push (`plan.group`) & Inhibitor Siege:**
   - Activates once `matchMs >= 10:00` (`600,000 ms`) or `enemyTowersDown >= 3`.
   - `_precomputeLaneTowers()` includes each lane's Deploy Gate Inhibitor; non-attacking Inhibitors are excluded from `_enemyTowerAt()` / `_towerShootingMe()`, `_pushLane(team)` scores exposed enemy Deploy Gate lanes highest, and `_farmTarget` / `_lastHitTarget` prioritize enemy `'super'` and `'siege_bot'` threats.

### 14.3. Complete Combat Damage Pipeline (`OfflineSim._damage` & `TeamRoom._dealDamage`)
```text
rawDamage
  ├─► if (trueDmg) -> bypass armor/MR & bypass 2.0x amp cap -> shieldSoak -> applyHP
  └─► else:
        1. Select Resist: Magic -> target.mr (or structure armor) | Physical -> target.armor (+Failover stacks)
        2. Shred: afterShred = Resist * (1 - min(0.60, shredPct))
        3. Pen:   afterPen   = afterShred * (1 - min(0.60, penPct))
        4. Cap:   effResist  = max(Resist * 0.40, afterPen)
        5. BaseAfterResist = rawDamage * 100 / (100 + effResist)
        6. Struct Backdoor: * 0.40 if no allied minions within 700px (or * 2.0 at 30:00 Crunch Time)
        7. Crit (non-pet AA): * 1.60 once if (crit3 || crit20)
        8. Multipliers: Deadline (+20% vs structures only), Champion Passives, Item Passives, Augments
        9. Amp Ceiling: min(dmg, (didCrit ? BaseAfterResist * 1.60 : BaseAfterResist) * 2.0 + 40)
       10. Defensive Mitigation: Fortress (0.90x), Last Stand (0.85x), Pair Shield (0.92x), Buff DR
       11. Shield Soak (CORS Bypass 1.50x vs shield) -> Subtract HP -> Lifesteal -> Kill Check
```


---

## 15. Offline vs. Online Simulation Parity Matrix

To ensure offline practice (`OfflineSim.js`) teaches identical combat timing, tower diving, and macro pacing as online multiplayer (`TeamRoom.js`), every shared gameplay rule below is imported directly from `shared/moba/rules.js`:

| Mechanic | Online (`TeamRoom.js`) | Offline (`OfflineSim.js`) | Parity Status |
| :--- | :---: | :---: | :---: |
| **Simulation Tick** | `50 ms` (`20 Hz`) | `50 ms` (`20 Hz`) | Exact Match |
| **Minion Wave Cadence** | `WAVE_EVERY_MS = 30,000 ms` | `R.WAVE_EVERY_MS = 30,000 ms` | Exact Match |
| **Minion Growth per Wave** | `+2.5%` (`MINION_GROWTH_PER_WAVE`) | `+2.5%` (`R.MINION_GROWTH_PER_WAVE`) | Exact Match |
| **Tower Ramp Cap** | `6` hits (`+150%` max) | `6` hits (`+150%` max) | Exact Match |
| **Backdoor Radius & Multiplier** | `700 px` / `0.40x` | `R.BACKDOOR_RADIUS` / `R.BACKDOOR_DAMAGE_MUL` | Exact Match |
| **Crunch Time (`30:00`)** | `2.0x` struct dmg, backdoor off | `R.CRUNCH_MS` / `R.CRUNCH_STRUCT_MUL` | Exact Match |
| **Damage Channels & Shred -> Pen** | `damageAfterResist` (`60%` cap) | `R.damageAfterResist` (`60%` cap) | Exact Match |
| **Unified Cooldown Formula** | `skillCooldownMs` (`40%` + rank) | `R.skillCooldownMs` (`40%` + rank) | Exact Match |
| **Basic -> Core Item Combine** | `recipePlan` + `applyBuy` | `recipePlan` + `applyBuy` | Exact Match |
| **Epic Spawn Timers** | Golden `3:00` / CI Runner `6:00–13:00` / Deadline `13:00` | Golden `3:00` / CI Runner `6:00–13:00` / Deadline `13:00` | Exact Match |
| **Outer T1 Firewall Plating (`0:00–10:00`)** | 5 plates, `125g` split (`1200 px`), `+25` Armor/MR, `10:00` drop | 5 plates, `125g` split (`1200 px`), `+25` Armor/MR, `10:00` drop | Exact Match |
| **Golden Bug Sprint Stacks & Release Soul** | `1..4` tiers (`objectivesJson`), `4s` CD burst + `15%` MS + `'releaseSoul'` | `1..4` tiers (`objectivesJson`), `4s` CD burst + `15%` MS + `'releaseSoul'` | Exact Match |
| **CI Runner -> Siege Bot (`siege_bot`)** | Nearest-lane deploy, `450 + 18%` true slam, `10%` tower shot cap | Nearest-lane deploy, `450 + 18%` true slam, `10%` tower shot cap | Exact Match |
| **Bot AI (Jungling, Warding, Dodging)** | `ensureTeamJunglers`, `WARD_SPOTS`, 100ms `_checkDodge` | `_ensureTeamJunglers`, `WARD_SPOTS`, `_activeProjs` + 100ms `_checkDodge` | Exact Match |
| **Ward Trinket (`[4]`)** | `750 px` / `45s` / `90s` CD | `750 px` / `45s` / `90s` CD | Exact Match |
| **CC Diminishing Returns** | `applyHardCcDuration` (`[1, 0.5, 0.25]`, `2.0s` immunity @ 3) | `applyHardCcDuration` (`[1, 0.5, 0.25]`, `2.0s` immunity @ 3) | Exact Match |
| **Basic-Attack Crit & Combat Passives** | `crit3`/`crit` (`1.6x`), Champion & Item Passives + `AmpCeiling` | `crit3`/`crit` (`1.6x`), Champion & Item Passives + `AmpCeiling` | Exact Match |
| **River Epics (Economy / Push / Siege)** | Golden (`200g` + Sprint) / CI Runner (`150g` + Siege Bot) / Deadline (`100g` + `90s` Siege) | Golden (`200g` + Sprint) / CI Runner (`150g` + Siege Bot) / Deadline (`100g` + `90s` Siege) | Exact Match |
| **Deploy Gate Inhibitors & Production Mechs** | 6 Inhibitors (`300s` respawn, `15 HP/s` OOC), `1`/`2` `super` per wave, `8%` tower shot cap | 6 Inhibitors (`300s` respawn, `15 HP/s` OOC), `1`/`2` `super` per wave, `8%` tower shot cap | Exact Match |
| **Shutdown Bounties (`+300g..+700g`)** | `shutdownBountyGold()`, `kit:bounty:<g>`, `objectivesJson.bounties`, `feed.bounty` | `shutdownBountyGold()`, `kit:bounty:<g>`, `objectivesJson.bounties`, `feed.bounty` | Exact Match |
| **13 Item/Augment Combat VFX Events** | `itemAct`, `itemProc`, `augProc`, `stasis`/`grievous`/`lastStand`/`stealth` buffs, FoW strip | `itemAct`, `itemProc`, `augProc`, `stasis`/`grievous`/`lastStand`/`stealth` buffs | Exact Match |
| **5-Sticker Office Emote Wheel** | `EMOTE_KINDS` (`mastery`, `lgtm`, `shipit`, `coffee`, `hotfix`), `4s` CD, FoW-safe | `EMOTE_KINDS` (`mastery`, `lgtm`, `shipit`, `coffee`, `hotfix`), `4s` CD | Exact Match |
| **Death Recap 2.0 (`recap.js`)** | Damage ledger + `recordCcLedger` + `killerItems` + `suggestCounterItem` | Damage ledger + `recordCcLedger` + `killerItems` + `suggestCounterItem` | Exact Match |
| **Batch 1–3 Kit Metadata & Sustain** | Skill/passive `meta`, `_heal`/`_addShield` `healShield` tracking, `ricochetEnd` | `OfflineBatch1/2/3` `meta`, `_healChamp`/`_grantShield` tracking, `ricochetEnd` | Exact Match |
| **Summon Wall-Clamp (`clip.w` / `tester.w`)** | `Rewind.js` `nearestFree` + `clipMove` + `resolveWalls` on spawn & tick | `OfflineSim.js` `_summon`/`_droneTick` `nearestFree` + `clipMove` + `pushOut` | Exact Match |

---

## 16. Immediate Gameplay Pacing & Balance Safeguards Applied
1. **Separated Neutral Objective Timers (`3:00` vs. `6:00`):** Moving `The Deadline` first spawn from `4:00` to `6:00` (and subsequently handing `6:00-13:00` to `CI Runner` and `13:00+` to `THE DEADLINE`) preserves a dedicated early laning window before mid-game siege fights.
2. **Delayed Bot Grouping (`10:00`):** Moving `GROUP_AFTER_MS` from `8:00` to `10:00` preserves side-lane duels, split-push pressure, and mid-game jungle rotations.
3. **Reduced Kit Overload Outliers:** Lowered `Zero W` damage reduction (`30% -> 20%`), shortened `Pager R` engage reach (`950 -> 820 px`) and stun (`1.2s -> 1.0s`), and removed free stat inflation on `Server Rack Armor`.
4. **Eliminated 2+ Second Hard CC Lockouts:** Trimmed base Hard CC & `wallStun` durations across `Stack`, `Hira`, `Lint`, `Brick`, `Patch`, `Volt`, and `Model`; tightened `CC_DR_MUL` to `[1, 0.5, 0.25]` + `2.0s` Hard CC Chain Immunity after 3 hits; and unified `wallStun`, `OfflineSim.js`, and `TeamRoom.js` on `applyHardCcDuration`.

---

## 17. Practice Tool 3.0, Death Recap 2.0, Career Progression & Solo/Arena Modes

### 17.1. Practice Tool 3.0 (`OfflineSim.js`, `src/three/practice.js`, `src/three/hud/extras.js`, `TeamModeScene.js`)
- Strictly sandbox-gated (`if (!this.sandbox) return;`, never enabled on online `TeamRoom.js`) across 5v5 Sandbox, Practice Ground (`2600x1900`), and 2D Phaser Practice Mode:
  - **On-Demand Objectives (`spawnEpic`):** Spawns or resets `golden`, `herald`, or `deadline` (respecting upper-pit mutual exclusion between `herald` and `deadline`, and arena clamping inside Practice Ground).
  - **Instant Wave (`spawnWave`):** Immediately spawns 3-lane waves (respecting live Deploy Gate Inhibitor state) in 5v5 Sandbox or a balanced 3v3 clash wave in Practice Ground.
  - **Structure Protection (`setTowerInvuln`):** Globally toggles invulnerability across all alive structures (`TOWERS: INVULN/LIVE`).
  - **Dummy Armor / MR Stepper (`setDummyResist`):** Cycles Practice Dummy resistances across `0 / 50 / 100 / 150 / 200` Armor & MR (`AR {ar} / MR {mr}` chip) so penetration, shred, and true-damage scaling can be tested directly on live DPS numbers.
  - **Live Enemy AI Sparring Champion (`spawnSpar` / `clearSpar`):** Spawns or clears an active red-team AI sparring champion inside Practice Ground (`+SPAR BOT` / `CLEAR SPAR`) that fights, casts skills, and resets cleanly for real combo/duel rehearsal.
  - **Cooldown & Telemetry Resets (`resetCd`, `resetDps`):** Instant zeroing of all Q/W/E/R/D/F, active item, and ward cooldowns + full HP/Mana restore; `resetDps` clears live dummy telemetry and restores dummy HP.
  - **Live Combat Telemetry / DPS Meter (`dummyDps`):** Streams rolling `dps`, `3s` `peakBurst`, `dmg` (last hit) + `dmgType`, cumulative `sessionTotal`, `hits`, and `physPct` / `magicPct` / `truePct` damage split into `#bs-dps-meter` (3D) and the 2D status readout (`TeamModeScene.js`).

### 17.2. Death Recap 2.0, Post-Match Awards & Career Trophy Wall
- **Death Recap 2.0 (`shared/moba/recap.js`, `TeamRoom.js`, `Cc.js`, `OfflineSim.js`, `src/three/hud/deathrecap.js`):**
  - Captures every damage instance over the rolling `12s` pre-death window (including Batch 1–3 bleed/passive/grapple/arena metadata) alongside a per-champion circular CC ledger (`recordCcLedger`) tracking total `ccMs` and `ccCount` suffered across stuns, roots, charms, fears, taunts, silences, and suppressions (cleared cleanly on respawn).
  - Attaches the killer's sanitized non-consumable `killerItems` loadout and runs `suggestCounterItem(recap, victimItems)` to recommend the highest-value defensive counter-item (skipping already-owned items and unique `active`/`boots` conflicts), paired with an `OPEN IN SHOP` 1-click button that jumps straight to that item's Build Tree (`shop.open(focusItemId)`).
- **6 Post-Match Office Awards (`shared/moba/progression.js` `AWARD_META`, `computeMatchAwards`):**
  - Awarded deterministically across all 10 scoreboard rows and persisted inside `SaveManager` Match History (`gpm`, `dmgTaken`, `healShield`, `ccMs`, `awards`):
    - `mvp` (`MVP`): Top performer on the winning squad.
    - `ace` (`ACE`): Top performer on the defeated squad.
    - `demolitionist` (`DEMOLITIONIST`): Highest structure damage in the match.
    - `tank` (`FIREWALL TANK`): Most damage absorbed in the match.
    - `unkillable` (`ZERO DOWNTIME`): Zero deaths with `>= 3` takedowns.
    - `carry` (`10X CARRY`): Highest champion damage in the match.
- **Career Trophy Wall (`TROPHY_DEFS`, `evaluateTrophies`, `SaveManager.getTrophies()`):**
  - Pure cross-mode evaluator driving **8 programmer-office milestones** surfaced in Lobby Career Overview and a dedicated `TROPHIES` tab (fully localized across 21 EN/VI `trophy.*` keys):
    1. `aurora_shipped` (Story Mode 2.0): Clear all 5 Story floors (`f1`–`f5`) and ship Project Aurora (`target: 5`).
    2. `p0_hotfix_slayer` (Bug Hunt 2.0): Clear Endless Wave 5 (`career.huntBestWave >= 5`) and defeat Boss Hotfix (`target: 5`).
    3. `overdrive_legend` (Arena 2.0): Reach a `x10` Overdrive combo streak (`career.bestCombo >= 10`, `target: 10`).
    4. `tenx_engineer` (5v5 Office Siege): Earn an `S`/`S+` grade (`sCount > 0`) or `10X CARRY` award (`target: 1`).
    5. `first_blood_hero` (5v5 Office Siege): Score `25` champion takedowns across matches (`target: 25`).
    6. `gate_breaker` (5v5 Office Siege): Win `3` Office Siege matches or claim the `DEMOLITIONIST` award (`target: 3`).
    7. `champ_master` (Champion Mastery): Reach Mastery Lv 5 (`Staff Eng`, `21,600+` points) on any champion (`target: 5`).
    8. `zero_downtime` (5v5 Office Siege): Finish a 5v5 match with `0` deaths and `3+` takedowns (`target: 1`).

### 17.3. 18 Stance-Variant Skill Icons & 5-Sticker Office Emote Wheel
- **Stance Icons (`src/three/hud/skill-icons-stances.js`):** Provides 18 bespoke `48x48` alternate skill SVGs for every multi-stance champion kit, hot-swapping cleanly on live `kit:stance:<id>` changes across 3D HUD/tooltips and 2D `MobaHud` / `InfoPanel`.
- **5-Sticker Office Emote Wheel (`EMOTE_KINDS`):** Expands the `4s`-CD FoW-safe emote system from Mastery-only to 5 stickers (`mastery`, `lgtm`, `shipit`, `coffee`, `hotfix`), triggered via hold-`T` radial wheel (`emotewheel.js`, disabled in Story Mode so `T` talks to NPCs), `Ctrl+6` Mastery quick-fire, or touch press-and-drag with a `128 px` cancel ring.

### 17.4. Complete 5-Floor Story Mode 2.0 Campaign (`src/story2/`, `src/three/story/`)
- The Story Mode 2.0 campaign spans **5 complete playable floors (`f1`–`f5`)** with **7 multi-phase Office Bosses** (`src/story2/bugs.js`, `StorySim.js`, `src/story2/floors/f1.js`..`f5.js`), playable with all 36 champions:
  - **Floor 1 (`f1` — Open Office):**
    - `boss_pm` (`Product Manager`, `1600 HP`): Phase 2 `SCOPE PIVOT` at `<= 50%` HP (`+18%` speed, twin staggered `circle` slams + ladybug add summon cap 4).
    - `boss_legacy` (`Legacy Boss`, `2200 HP`, holding `blue` keycard): Phase 2 `UNHANDLED EXCEPTION` at `<= 50%` HP (`Deprecated Slam` + delayed outer `donut` ring + `Tech Debt Line`).
    - `boss_deadline` (`THE DEADLINE`, `2600 HP`, guarding exit): Phase 2 `OVERTIME ENRAGE` at `<= 50%` HP (`+25%` speed, 3-ring expanding `Crunch Pulse` + `Countdown Beam` stun).
  - **Floor 2 (`f2` — Architecture Wing):** Guarded by **`boss_architect` (`THE ARCHITECT — Microservices Overlord`, `3200 HP`)**, shifting into Phase 2 `DISTRIBUTED OVERDRIVE` at `<= 50%` HP.
  - **Floor 3 (`f3` — Build & CI Lab):** Guarded by **`boss_ci` (`THE BROKEN PIPELINE — CI/CD Overload`, `3800 HP`)**, shifting into Phase 2 `DEPLOY ROLLBACK` at `<= 50%` HP.
  - **Floor 4 (`f4` — Security Vault):** Guarded by **`boss_zero_day` (`ZERO-DAY AUDITOR — SecOps Breach`, `4400 HP`)**, shifting into Phase 2 `KERNEL PANIC` at `<= 50%` HP.
  - **Floor 5 (`f5` — Production Roof Finale):** Culminates against the **3-phase final boss `boss_deadline_prime` (`THE DEADLINE PRIME — Production Cutover`, `5600 HP`)**, transitioning through Phase 2 `ZERO-HOUR MERGE` at `<= 65%` HP and Phase 3 `PROD MELTDOWN` at `<= 30%` HP. Clearing Floor 5 triggers the **`PRODUCTION SHIPPED`** campaign epilogue and sets `story2.campaignComplete = true` in `SaveManager`.
- All boss telegraphs grant fair dodge windows (`bossTelegraph` -> `bossSlam`), pickups magnetically pull toward the champion within `185 px` (`340 px/s`), and 3D Story renders pooled telegraphs/boss auras via `src/three/story/vfx.js` + a zero-emoji Cyber-IDE HUD with live Boss HP bar.

### 17.5. Bug Hunt 2.0: Special Enemies, Desk Power-Ups, Perks & Endless Waves (`src/three/hunt/`)
- **4-Tier Combo Multiplier (`sim.js`):** Scales score across `1.0x` (`1..2`), `1.5x` (`3..4` `HOT STREAK`), `2.0x` (`5..9` `FLOW STATE`), `3.0x` (`10..14` `10X ENGINEER`), and `4.0x` (`15+` `OVERCLOCK FRENZY`) with live decay progress bar and Hunter aura ring.
- **3 Special Enemy Archetypes (`HUNT_SPECIAL_BUGS`):**
  - `bug-heisen` (`Heisenbug`, `2 HP`, `65` pts): Blinks `170 px` away when approached or damaged (`1800 ms` CD).
  - `bug-overflow` (`Stack Overflow`, `3 HP + 2 Shield`, `90` pts): Armored shield ring that must be cracked before HP damage lands.
  - `boss-hotfix` (`HOTFIX EMERGENCY — P0 Production Outage`, `16 HP + 6 Shield`, `500` pts): Spawns every 5th Endless wave (`wave % 5 === 0`, scaling HP on waves 10+), launching `150 px` AoE outage slams every `4200 ms` (`1150 ms` telegraph).
- **4 Desk Power-Ups (`HUNT_DESK_POWERUPS`):**
  - `espresso` (`Espresso Shot`, `6s`): Rapid `90 ms` smash cooldown and `+25%` move speed.
  - `rubber_duck` (`Rubber Duck Turret`, `8s`): Deploys a pooled 3D Rubber Duck desk turret that auto-zaps nearby bugs every `650 ms` within `460 px`.
  - `firewall` (`Firewall Pulse`): Instant `260 px` AoE shockwave dealing `2` damage and clearing active debuffs.
  - `git_revert` (`Git Revert`, `4.5s`): Slows all bugs by `65%` (`0.35x` speed) and freezes the deadline timer.
- **5 Stackable Roguelike Office Perks (`HUNT_PERKS`, `maxStacks: 3`, drafted 1-of-3 every 3 waves):** `overclock_swing`, `caffeine_dash`, `debugger_nova`, `rubber_duck_shield`, and `turbo_coffee`.
- **Endless Waves (`endless: true`):** Infinite wave progression awarding `150 * wave` bonus score and `+22s` (`+5s` per `rubber_duck_shield` stack, capped at `65s`) deadline extension per cleared wave; `launch.js` persists `SaveManager.maxCareer('huntBestWave', wave)` on wave clear, boss kill, and run end.

### 17.6. Arena 2.0: Office Power-Ups & Overdrive Fever (`server/game/rules.js`, `server/rooms/ArenaRoom.js`, `src/three/arena/`)
- **Zero-Schema Office Power-Ups (`ARENA_POWERUPS`, `parseArenaPickupKind`, `rollArenaPickupKind`):** Encoded via pickup ID prefixes (`med_`, `coffee_`, `duck_`, `hotfix_`) without touching `server/game/schema.js`:
  - `med` (`HEALTH PACK`, `45%` weight): `+40 HP` and `+25 Energy`.
  - `coffee` (`ESPRESSO OVERCLOCK`, `22%` weight): Resets `Q/W/E/R` cooldowns, `+45 Energy`, `+15 HP` (`3.5s` chip).
  - `duck` (`RUBBER DUCK SHIELD`, `18%` weight): `4.0s` Shield, `1.5s` Guard, and `+35 Energy`.
  - `hotfix` (`EMERGENCY HOTFIX`, `15%` weight): `+65 HP`, Full Energy, and `+2.0s` Combo window extension.
- **Fever / Overdrive Gauge & Combo Persistence:** Every bug kill emits `{ gain, kind, combo, comboMs, feverTier }` (`tier 1` at `3+`, `FEVER` at `5+`, `OVERDRIVE` at `10+`), drives the Cyber-IDE Arena HUD gauge and KO streak ASCII badges, and persists `SaveManager.maxCareer('bestCombo', combo)` for the `Overdrive Legend` trophy.
