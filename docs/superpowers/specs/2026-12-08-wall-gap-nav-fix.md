# Technical Specification: Narrow Wall Gap Passability & Navigation Fix

**Author:** Duke Nguyen (`duc.nguyen@onethesis.com`)
**Date:** 2026-12-08
**Status:** Implementation-Ready
**Target Systems:** Shared Navigation & Map Geometry (`shared/moba/nav.js`, `shared/moba/map.js`), Colyseus Server Movement (`server/game/moba/Mover.js`), Offline Simulation (`src/entities/moba/OfflineSim.js`), 3D/2D Visual Wall Parity (`src/three/world/walls.js`, `src/three/world/codewalls.js`, `src/entities/moba/MobaMap.js`), Automated Regression Tests (`server/tests/nav_passability_smoke.mjs`, `tools/playtest/nav_check.mjs`, `tools/check.mjs`)

---

## Executive Summary

Players reported that several visibly open narrow wall gaps and jungle passages prevent champions from walking through them, forcing champions to reverse direction, take massive detours, or snag against curved corners.

Exhaustive geometric and pathfinding instrumentation across all 50 walls of the 6000x6000 5v5 battlefield ("The Open Office") and Story Mode 2.0 (`f1.js`) identified **four compounding root causes**:

1. **Primary Root Cause — Coarse `NAV_CELL = 60` + Over-Inflated `GRID_MARGIN = 13` + Strict Diagonal No-Corner-Cutting (`shared/moba/nav.js`):**
   - For a champion (`CHAMP_RADIUS = 30`, diameter `60 px`), `gridFor(30)` inflates every wall by `30 + 13 = 43 px` on a coarse `60 px` cell grid (`100 x 100`).
   - Mathematically, an axis-aligned passage requires up to `2 * 43 + 60 = 146 px` in worst-case grid phase, and a 45-degree diagonal corridor requires up to `2 * 43 + 60 * sqrt(2) = 170.9 px` to avoid checkerboard no-corner-cutting seals.
   - As a result, **6 major jungle passages (3 symmetric Blue/Red pairs)** ranging from **118.7 px to 153.0 px** wide (**2.0x to 2.55x champion diameter**) are **100% sealed in the A* NavGrid**:
     - `w3-w8` / `w28-w33` (`118.7 px` — Blue/Red Big Camp to Wolf Camp corridor): **1,644 px detour (5.88x)**
     - `w2-w3` / `w27-w28` (`151.2 px` — Top/Bot Jungle River Entrance corridor): **1,660-1,720 px detour (5.92x-6.13x)**
     - `w10-w11` / `w35-w36` (`153.0 px` — Mid-Lane Raptor-to-River choke): **1,575 px detour (5.62x)**
   - For `CI_BOT` (`radius = 42`, effective inflation `55 px`), **16 / 50 gaps** are blocked (including **4 fully disconnected** passages and 12 detours up to **10.8x**).
   - Whenever a player right-clicks around a corner, clicks slightly off-axis from the gap centerline, or triggers `Mover`'s `LOOKAHEAD` probe, `segmentClear()` returns `false`, invoking `findPath()` which routes the champion backwards out of the visually open passage.

2. **Secondary Root Cause — Sub-120 px Physical Pinch Outliers at `w8` / `w33` (`shared/moba/map.js`):**
   - While 46 of the 50 wall gaps under 220 px are `>= 149.0 px`, the single shelf-wall polygon `w8` (and its 180-degree rotational twin `w33`) creates the map's only two sub-145 px pinches: `w8-w9`/`w33-w34` (`117.8 px`) and `w3-w8`/`w28-w33` (`118.7 px`).
   - Both sit below the worst-case 45-degree phase threshold of a `40 px` grid (`130.6 px` for `r = 30`, `150.6 px` for `r = 42`) and leave only `28.9 px` side clearance per side for champions (cramping unit separation and `CI_BOT` pathing).

3. **Tertiary Root Cause — Single-Pass `moveSlide()` + Coarse 4 px `clipMarch()` Concave Corner Snagging (`shared/moba/nav.js`):**
   - `clipMarch()` steps in coarse `4 px` increments without contact refinement, stopping up to `4 px` short of wall surfaces.
   - `moveSlide()` projects the remainder only once against `wallNormalAt(h.x, h.y)` (the nearest wall at the stopped point, not the wall ahead along the blocked vector). Across all 101 concave polygon vertices on the 5v5 map, **24 / 101 (23.8%)** snag champions for 3-7 consecutive ticks.

4. **Simulation Parity Gaps — `OfflineSim._moveAlong()` (`src/entities/moba/OfflineSim.js`):**
   - Prematurely pops waypoints (`s >= d`) even when `moveSlide()` returned `m.hit = true` short of the waypoint.
   - Lacks stall detection/replanning (`Mover.js:104-117`), dynamic LOS waypoint shortcuts (`Mover.js:173`), and uses `MINION_RADIUS (22)` instead of `R.CI_BOT.radius (42)` in `_navR()`.

### Solution Overview

1. **Upgrade `shared/moba/nav.js`:**
   - Set `NAV_CELL = 40` (`150 x 150 = 22,500` cells) and replace the fixed `GRID_MARGIN = 13` with exact orthogonal chord clearance `gridMarginFor(r) = Math.ceil(Math.hypot(r, NAV_CELL * 0.5) - r)` (`r = 30 -> margin 7, eff 37 px`; `r = 42 -> margin 5, eff 47 px`; `r = 22 -> margin 8, eff 30 px`).
   - Scale `visibleOpenCell` search radius to `VIS_WINDOW = Math.max(4, Math.ceil(240 / NAV_CELL))` (`+/-6` cells = `+/-240 px`).
   - Upgrade `clipMarch()` with 5-step binary-search refinement (`0.125 px` precision) and `moveSlide()` with a 3-pass iterative probe-ahead tangent slide (reducing concave snags from `23.8%` to `2.0%` — remaining 2 are true acute dead-end notches — with `0` wall crossings).
2. **Targeted Geometry Trim in `shared/moba/map.js`:**
   - Trim north and south tips of `BLUE_JUNGLE_POLYS[8]` (`w8`, automatically mirrored to `w33` via `rot180Wall`) by `~25 px`, widening `w3-w8`/`w28-w33` from `118.7 px -> 146.5 px` and `w8-w9`/`w33-w34` from `117.8 px -> 142.5 px`.
   - Minimum wall gap across the entire 6000x6000 map rises to **142.5 px**, providing **+11.9 px worst-case phase margin at every orientation** for `r = 30` and **0 / 50 blocked gaps** for `r = 22`, `r = 30`, and `r = 42`.
   - 3D (`walls.js`, `codewalls.js`, `props.js`, `minimap.js`) and 2D (`MobaMap.js`) consume `WALLS` directly from `shared/moba/map.js` and remain 100% visually synchronized.
3. **Sync Story Mode 2.0 3D `seg` Wall Visual Thickness (`src/three/world/walls.js`, `src/three/world/codewalls.js`):**
   - Align `seg` visual wall thickness to `1.0 * w.w * S` (was `0.5 * w.w * S`), removing the 30 px visual-vs-collision undercut on Story Mode partitions.
4. **Bring `OfflineSim._moveAlong()` to Full `Mover.js` Parity (`src/entities/moba/OfflineSim.js`).**
5. **Add Automated Regression Suite (`server/tests/nav_passability_smoke.mjs`)** wired into `tools/check.mjs` (`npm run check`) and tighten `CLEAR.gap` in `tools/playtest/nav_check.mjs` from `105` to `135`.

### Wire-Contract & Zero-Breakage Guarantee

- **Colyseus Schema (`server/game/moba/schema.js`):** **ZERO changes.**
- **Wire Messages (`fx`, `announce`, `order`):** **ZERO new message types or `fx.k` keys.**
- **`TeamState.objectivesJson` / `TeamChamp.buffs`:** **ZERO changes.**

---

## 1. Quantitative Root-Cause Analysis

### 1.1 Mathematical Model of Grid Discretization Sealing

Let $r$ be the unit collision radius, $m$ the grid inflation margin (`r_eff = r + m`), and $C = \text{NAV\_CELL}$ the square grid cell size. Every cell center $((c_x + 0.5)C, (c_y + 0.5)C)$ is marked blocked iff `isBlocked(x, y, r + m)` is true.

For a straight corridor of physical wall-to-wall width $G$ oriented at angle $\theta$:

1. **Continuous physical passability:**
   $$G_{\text{phys}} > 2r \quad (60\text{ px for champions}, \; 84\text{ px for CI\_BOT})$$

2. **Axis-aligned corridor ($\theta \in \{0^\circ, 90^\circ\}$) worst-case grid phase** (corridor centerline lies on a cell boundary, offset by $C/2$ from nearest cell center):
   $$G_{\text{axis,worst}} = 2(r + m) + C$$

3. **45-degree diagonal corridor ($\theta \in \{\pm 45^\circ, \pm 135^\circ\}$) with strict no-corner-cutting** (`if (ox && oy && (g[cy*GW+nx] || g[ny*GW+cx])) continue;` in `shared/moba/nav.js:898`):
   - A* cannot step diagonally through a single open diagonal chain if both orthogonal neighbors are blocked; it must stair-step via at least one orthogonal neighbor, requiring a free band of width $C\sqrt{2}$ perpendicular to the corridor in worst-case phase:
   $$G_{\text{diag,worst}} = 2(r + m) + C\sqrt{2}$$

| Configuration | `NAV_CELL` ($C$) | Margin $m$ (`r=30` / `r=42`) | $r_{\text{eff}}$ (`r=30` / `r=42`) | $G_{\text{axis,worst}}$ (`r=30`) | $G_{\text{diag,worst}}$ (`r=30`) | $G_{\text{diag,worst}}$ (`r=42`) |
|---|---|---|---|---|---|---|
| **Baseline (Current Bug)** | `60 px` | `13` / `13` | `43` / `55 px` | **`146.0 px`** | **`170.9 px`** | **`194.9 px`** |
| **Proposed Fix (`NAV_CELL = 40`)** | `40 px` | `7` / `5` | `37` / `47 px` | **`114.0 px`** | **`130.6 px`** | **`150.6 px`** |
| Alternative (`NAV_CELL = 30`) | `30 px` | `4` / `3` | `34` / `45 px` | `98.0 px` | `110.4 px` | `132.4 px` |

**Exact Safe Orthogonal Chord Clearance Theorem:**
For two orthogonally adjacent open cell centers $A, B$ separated by distance $C$, if both centers are at distance $\ge R' = \sqrt{r^2 + (C/2)^2}$ from every obstacle point $Q$, then every point $P \in \overline{AB}$ is guaranteed to be at distance $\ge r$ from $Q$:
- Letting $A = (-C/2, 0)$, $B = (+C/2, 0)$, and $Q = (q_x, q_y)$ with $0 \le q_x \le C/2$, minimizing $|Q - P|^2$ over $P = (x, 0)$ yields $q_y^2 \ge R'^2 - (C/2 - q_x)^2 \ge R'^2 - C^2/4 = r^2$, hence $|Q - P| \ge r$.
- Therefore the exact minimal integer margin for radius $r$ is:
  $$m(r) = \left\lceil \sqrt{r^2 + (C/2)^2} - r \right\rceil = \text{Math.ceil}(\text{Math.hypot}(r, C \cdot 0.5) - r)$$
- At $C = 40$: $m(22) = 8$, $m(30) = 7$, $m(42) = 5$. Across 3,000 random cross-map queries and 72 fountain queries at exact zero-tolerance `r = 30` (`segmentClear(..., 30)`), **0 legs clip any wall**.

### 1.2 Exact NavGrid ASCII Proof of the 3 Blocked Symmetric Choke Families

Legend: `#` = inside wall (`d <= 0`), `x` = blocked at champion radius (`0 < d < 30`), `M` = **physically free for champion (`30 <= d < 43`) but blocked ONLY by `GRID_MARGIN = 13`**, `.` = open NavGrid cell, `O` = open NavGrid cell at gap midpoint.

**Choke 1 — `w3-w8` (118.7 px, mid `(1563, 3068)`, Blue Big Camp <-> Wolf Camp; Red twin `w28-w33` at `(4437, 2932)`):**
```text
y=2970 | # # # # # # x M .
y=3030 | x x x x x M . . .
y=3090 | . . . . M . . . .   <-- Single M cell severs east-west corridor; M above blocks diagonal!
y=3150 | . . x # # # x . .
```
Both blocking cells (`(26, 51)` and `(27, 50)`) are free for `r = 30`. Baseline A* detours **1,644 px** around `w3`/`w8` instead of walking `280 px` straight through.

**Choke 2 — `w2-w3` (151.2 px, mid `(1695, 2538)`, Top Jungle River Entrance; Red twin `w27-w28` at `(4305, 3462)`):**
```text
y=2430 | . M x # # # # x .
y=2490 | . . . M x x x x .   <-- Checkerboard diagonal pinch:
y=2550 | M M M . O . . . .       (col 2, y=2490)='.' & (col 3, y=2550)='.'
y=2610 | x # # # x . . . .       sealed by orthogonal M neighbors (col 3, y=2490) & (col 2, y=2550)!
```
Despite being **151.2 px wide (2.52x champion diameter)**, strict no-corner-cutting against the two `M` cells seals the entire river-entrance corridor, forcing a **1,660-1,720 px detour (5.92x-6.13x)**.

**Choke 3 — `w10-w11` (153.0 px, mid `(3098, 3632)`, Mid-Lane Raptor-to-River Choke; Red twin `w35-w36` at `(2902, 2368)`):**
```text
y=3510 | . . . M # # x . .
y=3570 | x x . . M # # x M   <-- Checkerboard diagonal pinch:
y=3630 | # # # M O . x # #       (col 3, y=3570)='.' & (col 4, y=3630)='O'
y=3690 | # # # # x . . . x       sealed by orthogonal M neighbors (col 4, y=3570) & (col 3, y=3630)!
```
Despite being **153.0 px wide (2.55x champion diameter)** and one of the highest-traffic Mid-lane jungle exits on the map, strict no-corner-cutting seals it completely, forcing a **1,575 px detour (5.62x)**.

---

## 2. Complete Quantitative Wall Gap Inventory (`shared/moba/map.js`)

### 2.1 All 50 Narrow Wall-to-Wall Gaps (`gap < 220 px`, 25 Symmetric Blue/Red Pairs)

Measured with exact polygon edge-to-edge minimum distance (`polyPolyGap`), continuous circle passability (`CHAMP_RADIUS = 30`), pure grid A* connectivity (`r = 30` and `CI_BOT r = 42`), and around-corner `findPath()` tests where direct LOS is blocked.

| # | Blue Pair / Red Twin | Wall Looks | Gap (px) | Midpoint (Blue / Red) | Corridor Angle | Nearest Landmark | Baseline `r=30` (`60px, +13`) | Baseline `r=42` (`60px, +13`) | Post-Fix Gap (px) | Post-Fix `r=30` & `r=42` (`40px, exact`) |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `w8-w9` / `w33-w34` | shelf/shelf | **117.8** | `(1602,3629)` / `(4398,2371)` | -172 deg | `blue_tj_medium` (242px) | Fragile PASS (1px grid luck; 1.42x) | **DISCONNECTED** | **142.5** | **PASS (both)** |
| 2 | `w3-w8` / `w28-w33` | shelf/shelf | **118.7** | `(1563,3068)` / `(4437,2932)` | +174 deg | `blue_tj_big` (306px) | **BLOCKED (5.88x, 1644px; 24/24)** | **BLOCKED (10.8x)** | **146.5** | **PASS (both)** |
| 3 | `w1-w5` / `w26-w30` | cubicles/cubicles | 149.0 | `(1030,2670)` / `(4970,3330)` | -155 deg | `blue_tj_big` (457px) | PASS (1.18x) | **BLOCKED (7.2x)** | 149.0 | **PASS (both)** |
| 4 | `w2-w3` / `w27-w28` | glass/shelf | **151.2** | `(1695,2538)` / `(4305,3462)` | -165 deg | `blue_tj_big` (323px) | **BLOCKED (6.13x, 1720px; 16/16)** | **BLOCKED (6.4x)** | 151.2 | **PASS (both)** |
| 5 | `w10-w11` / `w35-w36` | glass/glass | **153.0** | `(3098,3632)` / `(2902,2368)` | -142 deg | `blue_bj_medium` (369px) | **BLOCKED (5.62x, 1575px; 6/6)** | **BLOCKED (5.8x)** | 153.0 | **PASS (both)** |
| 6 | `w14-w17` / `w39-w42` | shelf/cubicles | 154.5 | `(3278,4733)` / `(2722,1267)` | -178 deg | `blue_bj_big` (291px) | PASS (1.08x) | **BLOCKED (8.2x)** | 154.5 | **PASS (both)** |
| 7 | `w4-w6` / `w29-w31` | glass/partition | 154.8 | `(2156,3129)` / `(3844,2871)` | -114 deg | `blue_mid_1` (628px) | PASS (1.53x detour) | **DISCONNECTED** | 154.8 | **PASS (both)** |
| 8 | `w7-w9` / `w32-w34` | cubicles/shelf | 169.2 | `(1035,3537)` / `(4965,2463)` | +63 deg | `blue_top_2` (387px) | PASS (1.46x) | PASS | 169.2 | **PASS (both)** |
| 9 | `w5-w7` / `w30-w32` | cubicles/cubicles | 173.4 | `(908,2999)` / `(5092,3001)` | -144 deg | `blue_top_2` (564px) | PASS (1.55x) | **BLOCKED (7.6x)** | 173.4 | **PASS (both)** |
| 10 | `w15-w16` / `w40-w41` | shelf/cubicles | 173.5 | `(2495,4710)` / `(3505,1290)` | -117 deg | `blue_bot_2` (640px) | PASS (1.22x) | PASS | 173.5 | **PASS (both)** |
| 11 | `w16-w19` / `w41-w44` | cubicles/cubicles | 178.8 | `(2597,5075)` / `(3403,925)` | +130 deg | `blue_bot_2` (292px) | PASS (1.40x) | PASS | 178.8 | **PASS (both)** |
| 12 | `w6-w9` / `w31-w34` | partition/shelf | 182.0 | `(1942,3640)` / `(4058,2360)` | -141 deg | `blue_mid_1` (327px) | PASS (1.30x) | PASS | 182.0 | **PASS (both)** |
| 13 | `w12-w18` / `w37-w43` | glass/glass | 184.3 | `(4342,4766)` / `(1658,1234)` | +131 deg | `epic_golden` (531px) | PASS (1.31x) | PASS | 184.3 | **PASS (both)** |
| 14 | `w13-w16` / `w38-w41` | partition/cubicles | 188.3 | `(2224,4654)` / `(3776,1346)` | +153 deg | `blue_mid_2` (650px) | PASS (1.44x) | PASS | 188.3 | **PASS (both)** |
| 15 | `w11-w15` / `w36-w40` | glass/shelf | 192.9 | `(2667,4180)` / `(3333,1820)` | -158 deg | `blue_bj_medium` (328px) | PASS (1.14x) | PASS | 192.9 | **PASS (both)** |
| 16 | `w0-w1` / `w25-w26` | glass/cubicles | 197.4 | `(1123,1926)` / `(4877,4074)` | -129 deg | `blue_tj_small` (206px) | PASS (1.34x) | PASS | 197.4 | **PASS (both)** |
| 17 | `w12-w17` / `w37-w42` | glass/cubicles | 198.3 | `(4151,4827)` / `(1849,1173)` | -165 deg | `epic_golden` (494px) | PASS (1.46x) | PASS | 198.3 | **PASS (both)** |
| 18 | `w17-w18` / `w42-w43` | cubicles/glass | 198.3 | `(4297,4919)` / `(1703,1081)` | +66 deg | `blue_bot_1` (523px) | PASS (1.42x) | PASS | 198.3 | **PASS (both)** |
| 19 | `w17-w19` / `w42-w44` | cubicles/cubicles | 199.4 | `(3044,5076)` / `(2956,924)` | -130 deg | `blue_bj_small` (386px) | PASS (1.28x) | PASS | 199.4 | **PASS (both)** |
| 20 | `w1-w3` / `w26-w28` | cubicles/shelf | 200.1 | `(1395,2572)` / `(4605,3428)` | +96 deg | `blue_tj_big` (218px) | PASS (1.29x) | PASS | 200.1 | **PASS (both)** |
| 21 | `w11-w13` / `w36-w38` | glass/partition | 201.3 | `(2470,4000)` / `(3530,2000)` | -144 deg | `blue_mid_1` (333px) | PASS (1.32x) | PASS | 201.3 | **PASS (both)** |
| 22 | `w6-w8` / `w31-w33` | partition/shelf | 202.8 | `(1905,3413)` / `(4095,2587)` | -79 deg | `blue_tj_medium` (405px) | PASS (1.31x) | PASS | 202.8 | **PASS (both)** |
| 23 | `w3-w5` / `w28-w30` | shelf/cubicles | 208.3 | `(1157,2918)` / `(4843,3082)` | -70 deg | `blue_tj_big` (349px) | PASS (1.19x) | PASS | 208.3 | **PASS (both)** |
| 24 | `w12-w14` / `w37-w39` | glass/shelf | 208.6 | `(3608,4204)` / `(2392,1796)` | -114 deg | `epic_golden` (425px) | PASS (1.47x) | PASS | 208.6 | **PASS (both)** |
| 25 | `w14-w15` / `w39-w40` | shelf/shelf | 210.2 | `(2877,4536)` / `(3123,1464)` | -130 deg | `blue_bj_big` (297px) | PASS (1.22x) | PASS | 210.2 | **PASS (both)** |

### 2.2 Base Rampart Gates, Perimeter Gaps & Global Map Scan

- **Base Rampart Gates (`baseWall: true`):**
  - Blue Top Gate (`w20-w21`) / Red Bot Gate (`w45-w46`): **526.9 px** — wide open.
  - Blue Mid Gate (`w21-w22`) / Red Mid Gate (`w46-w47`): **526.1 px** — wide open.
  - Blue Bot Gate (`w22-w23`) / Red Top Gate (`w47-w48`): **526.9 px** — wide open.
- **Wall-to-Map-Boundary Gaps (`< 260 px`):**
  - `w20 <-> LEFT(x=0)`, `w23 <-> BOT(y=6000)`, `w45 <-> RIGHT(x=6000)`, `w48 <-> TOP(y=0)`: **177.0 px** (base rampart outer ends; passable at `r = 30` and `r = 42` with `NAV_CELL = 40`).
  - `w24` (NW alcove pillar) / `w49` (SE alcove pillar) <-> map edges: **230.0 - 235.0 px** — wide open.
- **Global 6000x6000 Map-Wide Corridor Scan (`40 px` sample lattice x 4 axes, 280 px straight clear test):**
  - Baseline (`NAV_CELL = 60, GRID_MARGIN = 13`): **68 blocked corridor probe hits** across 8 clusters (all corresponding to `w3-w8`/`w28-w33`, `w2-w3`/`w27-w28`, and `w10-w11`/`w35-w36`).
  - Post-Fix (`NAV_CELL = 40, gridMarginFor(r)` + trimmed `w8`/`w33`): **0 blocked corridor probe hits** across the entire 6000x6000 map.
- **`visibleOpenCell` Dead-Zone Scan (`15 px` lattice across entire 6000x6000 map):**
  - **0 dead zones** (every free `r = 30` point has a line-of-sight open grid cell within `240 px`).

### 2.3 Visual-vs-Collision Audit (3D Three.js & 2D Phaser)

| Renderer & File | Geometry Source | Footprint vs Collision (`shared/moba/map.js`) | Finding |
|---|---|---|---|
| **3D 5v5 Walls** (`src/three/world/walls.js:434-447`) | `world.walls` (`WALLS`, 100% `kind: 'poly'`) | Plinth base ring `rBase = pd.ring` matches `w.pts * S` (`0 px` offset); upper body `rBody` insets `-4.2 px` per side (`+8.4 px` wider visual gap); AO floor skirt extends `+19 px` translucent shadow on ground (`y = 0.005`). | Visual gap on `w2-w3` (`159.6 px`) and `w10-w11` (`161.4 px`) looks **2.66x-2.69x champion diameter** while A* blocks it. Automatically synced to `shared/moba/map.js` when `w8`/`w33` changes. |
| **3D Code Walls** (`src/three/world/codewalls.js:238-263`) | `world.walls` (`WALLS`) | Mounted on `poly` faces at `offOut = +0.008` (`+0.8 px`, negligible). | Automatically synced to `shared/moba/map.js`. |
| **3D Minimap & Props** (`src/three/hud/minimap.js:322`, `src/three/world/props.js:268`) | `world.walls` (`WALLS`) | Draws exact `w.pts` polygons; props reject `< 55 px` from `navWallDist`. | Automatically synced to `shared/moba/map.js`. |
| **2D Phaser Walls** (`src/entities/moba/MobaMap.js:830-864`) | `WALLS` from `shared/moba/map.js` | `drawPolyWall` renders base footprint from exact `w.pts` with oblique lift `H = 36..44 px`. | Automatically synced to `shared/moba/map.js`. |
| **3D Story Mode `seg` Walls** (`src/three/world/walls.js:775-792`, `src/three/world/codewalls.js:265-279`) | `floor.walls` (`kind: 'seg'`, `w = 60`) | **Mismatch detected:** `walls.js:778` draws `th = (w.w || 30) * S * 0.5` (`30 px` thick) and `len = hypot + th` (`+15 px` each end), whereas `nav.js:263` collides at full width `w.w` (`60 px` thick, `+30 px` capsule endcaps). | Visual Story Mode walls appear `15 px` thinner on each side (`30 px` wider gap) than their collision hitbox. Fix included in Section 3.5. |

---

## 3. Detailed Implementation Design

### 3.1 `shared/moba/nav.js` — Grid Resolution, Exact Radius Margin & Iterative `moveSlide`

#### A. Grid Cell Size & Exact Radius-Dependent Margin (`shared/moba/nav.js:22-25`)
Replace:
```js
export const NAV_CELL = 60;
const EPS = 0.5;
const GRID_MARGIN = 13;           // px of extra clearance (> NAV_CELL/2 * sqrt(2) - CHAMP_RADIUS) so diagonal vertices never poke between adjacent cells
```
With:
```js
export const NAV_CELL = 40;
const EPS = 0.5;
const VIS_WINDOW = Math.max(4, Math.ceil(240 / NAV_CELL)); // keep +/-240 px world search radius invariant across NAV_CELL

/** Exact minimal integer inflation so orthogonal NAV_CELL steps never graze a wall corner. */
export function gridMarginFor(r) {
  const rad = Math.max(0, r || 0);
  return Math.ceil(Math.hypot(rad, NAV_CELL * 0.5) - rad);
}
```
Update all three internal call sites inside `createNav()` to use `gridMarginFor(key)`:
1. `gridFor(r)` (`nav.js:750-759`):
   ```js
   const key = Math.round(r);
   const eff = key + gridMarginFor(key);
   ...
   if (isBlocked(x, y, eff)) g[cy * GW + cx] = 1;
   ```
2. `setDynamic(id, wall)` (`nav.js:932-944`):
   ```js
   for (const [key, g] of grids) {
     const eff = key + gridMarginFor(key);
     const pad = eff + NAV_CELL;
     ...
     g[cy * GW + cx] = isBlocked((cx + 0.5) * NAV_CELL, (cy + 0.5) * NAV_CELL, eff) ? 1 : 0;
   }
   ```
3. `visibleOpenCell(g, x, y, r)` (`nav.js:799-805`):
   Replace hardcoded `-4 .. 4` with `-VIS_WINDOW .. VIS_WINDOW` (`-6 .. 6` at `NAV_CELL = 40`).
   Also scale `openCellNear` (`nav.js:776`) depth limit from `20` to `Math.ceil(1200 / NAV_CELL)` (`30`).

#### B. Refined Binary-Search `clipMarch()` & 3-Pass Probe-Ahead `moveSlide()` (`shared/moba/nav.js:598-687`)
Replace `clipMarch` (`nav.js:598-610`) with a 4 px coarse march followed by 5 binary-search bisections (`4 / 32 = 0.125 px` contact accuracy, zero extra allocations):
```js
  function clipMarch(x0, y0, x1, y1, r) {
    const dx = x1 - x0, dy = y1 - y0;
    const len = Math.sqrt(dx * dx + dy * dy);
    const steps = Math.max(1, Math.ceil(len / 4));
    let loT = 0, hiT = 1, hit = false;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      if (isBlocked(x0 + dx * t, y0 + dy * t, r)) { hiT = t; hit = true; break; }
      loT = t;
    }
    if (!hit) return { x: x1, y: y1, hit: false };
    for (let k = 0; k < 5; k++) {
      const mid = (loT + hiT) * 0.5;
      if (isBlocked(x0 + dx * mid, y0 + dy * mid, r)) hiT = mid;
      else loT = mid;
    }
    return { x: x0 + dx * loT, y: y0 + dy * loT, hit: true };
  }
```
Replace `moveSlide` (`nav.js:669-687`) with a 3-pass iterative slide (1 initial contact + up to 2 tangent slides) that probes `wallNormalAt` `0.5 px` ahead along the blocked remainder direction (so narrow 2-wall gap mouths always resolve against the colliding lip rather than the opposite wall) and enforces non-reversing forward progress (`rx * origDx + ry * origDy > 0`):
```js
  /** Continuous move-and-slide from (x0, y0) to (x1, y1) for radius r without tunneling through walls. */
  function moveSlide(x0, y0, x1, y1, r = 0) {
    if (!fin4(x0, y0, x1, y1)) return { x: x0, y: y0, hit: false };
    if (isBlocked(x0, y0, r)) {
      let p = pushOut(x0, y0, r);
      if (isBlocked(p.x, p.y, r)) p = nearestFree(x0, y0, r);
      x0 = p.x; y0 = p.y;
    }
    if (segmentClear(x0, y0, x1, y1, r)) return { x: x1, y: y1, hit: false };
    const origDx = x1 - x0, origDy = y1 - y0;
    let cx = x0, cy = y0, rx = origDx, ry = origDy, anyHit = false;
    for (let pass = 0; pass < 3; pass++) {
      if (rx * rx + ry * ry < 0.0625) break;
      const h = clipMarch(cx, cy, cx + rx, cy + ry, r);
      rx -= h.x - cx;
      ry -= h.y - cy;
      cx = h.x;
      cy = h.y;
      if (!h.hit) break;
      anyHit = true;
      const rLen2 = rx * rx + ry * ry;
      if (rLen2 < 0.0625) break;
      const rLen = Math.sqrt(rLen2);
      const { nx, ny } = wallNormalAt(cx + (rx / rLen) * 0.5, cy + (ry / rLen) * 0.5);
      const dot = rx * nx + ry * ny;
      if (dot < 0) {
        rx -= dot * nx;
        ry -= dot * ny;
      }
      if (rx * origDx + ry * origDy <= 0) break;
    }
    return { x: cx, y: cy, hit: anyHit };
  }
```
**Benchmark & Safety Proof (Measured on Node v25 against `WALLS`):**
- One-time `gridFor(30)` build: **6.4 ms** (`22,500` cells = `22.5 KB` grid + `360 KB` scratch buffers).
- 72 fountain paths: **1.64 ms avg / 10.7 ms max** (faster max than baseline `23.9 ms`).
- 3,000 random cross-map paths: **0.870 ms avg / 7.0 ms max**, **0 exact-`r=30` leg clips**.
- Concave corner slides: **2 / 101 snagged** (down from **24 / 101 = 23.8%**; remaining 2 are acute dead-end pockets at `w4` v5 and `w13` v11), **0 wall crossings / 0 overlaps** across all 50 walls.

---

### 3.2 `shared/moba/map.js` — Targeted Trim of `w8` (Auto-Mirrored to `w33`)

Edit line 121 (`BLUE_JUNGLE_POLYS[8]`, the Blue Wolf alcove east shelf wall; `rot180Wall` at line 167 automatically updates Red twin `w33`):

```js
  // Before (w3-w8 = 118.7 px, w8-w9 = 117.8 px):
  // poly('shelf', [[1529, 3121], [1690, 3144], [1806, 3271], [1806, 3433], [1679, 3571], [1587, 3571], [1679, 3421], [1644, 3306], [1529, 3225], [1379, 3260]]),

  // After (w3-w8 = 146.5 px, w8-w9 = 142.5 px; tj_medium dist = 150.0 px >= 125; b7 bush dist = 60.7 px >= 10):
  poly('shelf', [[1529, 3150], [1690, 3168], [1806, 3278], [1806, 3430], [1679, 3546], [1587, 3546], [1679, 3418], [1644, 3306], [1529, 3242], [1379, 3268]]),
```

**Verified Geometry Impact:**
- `w3-w8` / `w28-w33`: `118.7 px -> 146.5 px` (`+27.8 px`).
- `w8-w9` / `w33-w34`: `117.8 px -> 142.5 px` (`+24.7 px`).
- Global minimum gap across all 50 walls rises from `117.8 px -> 142.5 px` (`> 130.6 px` worst-case 45-degree `NAV_CELL = 40` phase requirement for `r = 30`).
- `tj_medium` camp (`1500, 3410`) distance to `w8`: `150.0 px` (`>= CLEAR.camp = 125`).
- `b7` bush center (`1812.5, 3201`) distance to `w8`: `60.7 px` (`>= 10`, remains wall-hugging).
- All lane, river, structure, epic, fountain, and 180-degree symmetry checks in `tools/playtest/nav_check.mjs`: **0 violations**.

---

### 3.3 `server/game/moba/Mover.js` — Automatic `NAV_CELL` Sync Verification

`server/game/moba/Mover.js` imports `NAV_CELL` directly from `shared/moba/nav.js` (`Mover.js:15, 27-42`):
- `GW = Math.ceil(MAP_W / NAV_CELL)` -> `150`, `GH = 150`, `NEAR` array = `22.5 KB`.
- `NEAR_MARGIN = LOOKAHEAD + 80 + NAV_CELL * 0.75 = 140 + 80 + 30 = 250 px`, conservatively covering all wall proximity checks.
- **No behavioral changes required in `Mover.js`** — it inherits `NAV_CELL = 40`, `gridMarginFor(r)`, and 3-pass `moveSlide()` automatically.

---

### 3.4 `src/entities/moba/OfflineSim.js` — Movement Parity with `Mover.js`

Apply four targeted parity fixes in `src/entities/moba/OfflineSim.js:1534-1581`:

1. **`_navR(e)` (`OfflineSim.js:1534`):** Match `TeamRoom`'s radius for `siege_bot` (`CI_BOT.radius = 42`):
   ```js
   _navR(e) {
     if (e.champ) return CHAMP_RADIUS;
     if (e.kind === 'pet') return PET_R;
     if (e.kind === 'siege_bot') return R.CI_BOT.radius;
     return R.EPICS[e.kind] ? 0 : MINION_RADIUS;
   }
   ```
2. **`_moveAlong(e, goal, speed, dt, key)` (`OfflineSim.js:1552-1581`):**
   - **Stall detection & replanning (matching `Mover.js:104-117`):** Track `e._navPx`, `e._navPy`, `e._navPAt`, `e._navMovedAt`, `e._navStalls` against `this.t`. If `this.t - (e._navMovedAt || this.t) > 200`, reset progress anchor. If movement stays within `10 px` for `> 600 ms` while `e._nav.length > 0`, increment `e._navStalls`; at `>= 3` stalls, unstick via `this.nav.nearestFree(e.x, e.y, r + 6)` and reset stalls; force fresh `this.nav.findPath(e.x, e.y, goal.x, goal.y, r)`.
   - **Fix premature waypoint pop on wall hit (`OfflineSim.js:1570`):** Replace `if (s >= d || Math.hypot(e.x - wp.x, e.y - wp.y) < 1)` with:
     ```js
     const rem = Math.hypot(e.x - wp.x, e.y - wp.y);
     if ((!m.hit && s >= d) || rem < 2) {
       e._nav.shift();
       arrived = !e._nav.length;
       if (!arrived && e._nav.length > 1 && this.nav.segmentClear(e.x, e.y, goal.x, goal.y, r)) {
         e._nav = [{ x: goal.x, y: goal.y }];
       }
     } else if (m.hit && e._nav.length === 1 && this.nav.isBlocked(goal.x, goal.y, r) && rem < 4) {
       e._nav.shift();
       arrived = true;
     }
     ```
   - **Dynamic LOS waypoint shortcut:** Included above when advancing past an intermediate waypoint (`e._nav.length > 1`), matching `Mover.js:173`.

---

### 3.5 3D & 2D Visual Wall Parity (`src/three/world/walls.js`, `src/three/world/codewalls.js`, `src/entities/moba/MobaMap.js`)

1. **5v5 Battlefield (3D & 2D):**
   - Zero changes required in `src/entities/moba/MobaMap.js`, `src/three/world/walls.js` (`buildTechPolyWall`), `src/three/hud/minimap.js`, or `src/three/world/props.js`. All read `WALLS` directly from `shared/moba/map.js`, so trimming `w8`/`w33` updates 3D meshes, IDE code-wall panels, AO skirts, 2D oblique cliffs, and both minimaps atomically with zero draw-call increase (remains `<= 4` wall draw calls desktop / `<= 3` lite).
2. **Story Mode 2.0 `seg` Partition Thickness Parity (Recommended Sync):**
   - In `src/three/world/walls.js:777-778` (`makeWalls` Story Mode branch):
     ```js
     // Before (drew 50% of collision thickness, leaving 15px invisible collision margin per side):
     // const len = Math.hypot(dx, dz) + (w.w || 30) * S * 0.5;
     // const th = (w.w || 30) * S * 0.5;
     // After (exact 1:1 visual-to-collision footprint matching nav.js distToSeg <= w.w / 2):
     const th = (w.w || 30) * S;
     const len = Math.hypot(dx, dz) + th;
     ```
   - In `src/three/world/codewalls.js:267-268` (`seg` display mount offset):
     ```js
     const th = (w.w || 30) * S;
     const len = L + th;
     ```
   - In `src/three/world/walls.js:548` (`make5v5Walls` fallback `seg` branch, defensive future-proofing):
     Change `(w.w || 40) * S * 0.55` to `(w.w || 40) * S` and `len + th`.

---

## 4. Automated Regression Verification Plan

### 4.1 New Smoke Test Suite: `server/tests/nav_passability_smoke.mjs`

Create `server/tests/nav_passability_smoke.mjs` (pure Node ES module, headless, completes in `< 2 s`) and add `'node server/tests/nav_passability_smoke.mjs'` to `SMOKE` in `tools/check.mjs`:

1. **Test 1 — Minimum Wall Gap Invariant (`shared/moba/map.js`):**
   - Compute exact polygon edge-to-edge minimum gap for every pair `(i, j)` of `WALLS` (`50 * 49 / 2 = 1,225` pairs).
   - Assert every non-touching gap satisfies `gap >= 140 px` (currently min `142.5 px` at `w8-w9`/`w33-w34`) and every wall preserves 180-degree rotational symmetry (`rot180Wall`).
2. **Test 2 — Zero Blocked Passages Across All Narrow Gaps (`r = 22`, `r = 30`, `r = 42`):**
   - For every wall pair with `gap < 220 px` (all 50 gaps), generate valid flanking endpoints `(p1, p2)` on opposite sides of the gap midpoint along the corridor tangent, PLUS around-corner angled endpoints `(a1, a2)` where `segmentClear(a1, a2, r)` is `false` while `segmentClear(a1, mid, r) && segmentClear(mid, a2, r)` is `true`.
   - Assert `findPath()` routes **through** every gap (path passes within `95 px` of gap midpoint and total length `<= 1.65x` ideal two-leg distance) for `MINION_RADIUS (22)`, `CHAMP_RADIUS (30)`, and `CI_BOT.radius (42)`.
   - Explicitly assert the 6 previously broken corridors (`w3-w8`, `w28-w33`, `w2-w3`, `w27-w28`, `w10-w11`, `w35-w36`) pass through their gap midpoints with `ratio <= 1.35x`.
3. **Test 3 — Exact Zero-Tolerance Leg Clearance & Performance Guard:**
   - Run 500 deterministic PRNG cross-map `findPath()` queries at `r = 30` and all 72 fountain-to-landmark queries.
   - Assert `0` legs fail `segmentClear(ax, ay, bx, by, CHAMP_RADIUS - 0.5)`.
   - Assert `NAV_CELL === 40` and `gridMarginFor(30) === 7`, `gridMarginFor(42) === 5`, `gridMarginFor(22) === 8`.
4. **Test 4 — `moveSlide()` Concave Corner Glide & Zero Tunneling:**
   - Run the concave-vertex multi-tick slide suite across all 25 Blue walls; assert `< 5%` snagged corners (baseline was `23.8%`) and `0` wall crossings or `isBlocked(..., r - 0.01)` overlaps.
   - Run perpendicular push-into-wall tests across every edge of all 50 walls; assert `0` crossings.
5. **Test 5 — `Mover.move()` & `OfflineSim._moveAlong()` End-to-End Parity:**
   - Simulate a champion walking across `w3-w8`, `w2-w3`, and `w10-w11` from around-corner starting spots using `Mover.move()` (50 ms ticks, `360 px/s`). Assert arrival within `<= 1.4x` ideal walk distance and `0` unstick teleports.
   - Simulate `OfflineSim`-style `_moveAlong()` hitting a wall and stalling; assert stall recovery replans cleanly and reaches the goal without premature waypoint pop.
6. **Test 6 — Story Mode 2.0 `f1.js` Dynamic Door & Corridor Integrity:**
   - Create `createNav({ walls: f1.walls, w: f1.w, h: f1.h })`, verify all 7 rooms are mutually reachable, verify `setDynamic('d_server', closedDoor)` blocks entry into the Server Room, and `setDynamic('d_server', null)` restores passability cleanly at `NAV_CELL = 40`.

### 4.2 Update `tools/playtest/nav_check.mjs`

- Tighten `CLEAR.gap` (`tools/playtest/nav_check.mjs:14`) from `105` to `135` so any future map edit creating a sub-135 px pinch fails `node tools/playtest/nav_check.mjs` immediately.

### 4.3 Verification Commands

1. `node tools/playtest/nav_check.mjs` — must exit `0` (`walls + nav OK`).
2. `node server/tests/nav_passability_smoke.mjs` — must exit `0`.
3. `npm run check` — full repository syntax sweep + all smoke tests (including `nav_passability_smoke.mjs`).

---

## 5. File Ownership & Multi-Spec Coordination Matrix

| File | Change Scope | Coordination Note |
|---|---|---|
| `shared/moba/nav.js` | `NAV_CELL = 40`, `gridMarginFor(r)`, `VIS_WINDOW`, refined `clipMarch()`, 3-pass `moveSlide()` | Exclusive to Spec A |
| `shared/moba/map.js` | Line 121 (`BLUE_JUNGLE_POLYS[8]` / `w8` vertex trim only) | Shared with Spec C (`STRUCTURES` lines 38-68) — **disjoint line ranges** (Spec A touches line 121 only) |
| `src/entities/moba/OfflineSim.js` | Lines 1534-1581 (`_navR`, `_moveAlong` parity) | Shared with Specs B/C/D — **disjoint line range** (`1534-1581` only); sequence cleanly during implementation wave |
| `src/three/world/walls.js` | Lines 548, 777-778 (`seg` visual thickness parity for Story Mode) | Exclusive to Spec A |
| `src/three/world/codewalls.js` | Lines 267-268 (`seg` display thickness parity for Story Mode) | Exclusive to Spec A |
| `tools/playtest/nav_check.mjs` | Line 14 (`CLEAR.gap: 105 -> 135`) | Exclusive to Spec A |
| `server/tests/nav_passability_smoke.mjs` | NEW regression test suite | Exclusive to Spec A |
| `tools/check.mjs` | Append `'node server/tests/nav_passability_smoke.mjs'` to `SMOKE` | Append-only array line |

---

## 6. Programmer-Office Theme Preservation Checklist

Per `.agents/rules/keep-bug-theme.md`, this fix preserves 100% of Bug Smash's programmer-office identity:

- **Office Partition & Server-Core Walls:** `w8` / `w33` remain `look: 'shelf'` (server-rack bookshelves / stepped architectural dividers) framing the Wolf camp alcove; only the north/south corner tips are trimmed by ~25 px so champions walk smoothly between office alcoves.
- **Dev Props & IDE Code Walls:** All framed IDE glass code-wall displays (`codewalls.js`), floor monitors, mugs, rubber ducks, server racks, and break-room plants (`b7` and all 34 `BUSHES`) remain untouched and unobstructed.
- **Bestiary & Cast:** All 12 jungle bug camps (`tj_big`, `tj_medium`, etc.), `Golden Bug`, `CI Runner` (`radius = 42`, now able to traverse all 50 corridors cleanly), and `THE DEADLINE` remain at their canonical spots with improved pathability.
- **Zero Generic Placeholders / Zero Camera or Art Style Changes:** Camera perspective, 3D stepped tech-campus palette, and 2D oblique cliff art style are strictly preserved.
