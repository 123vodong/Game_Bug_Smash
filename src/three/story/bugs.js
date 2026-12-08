// story/bugs.js - Story Mode 2.0 3D Bestiary, 3 sculpted multi-phase Office Bosses,
// and zero-allocation pooled 3D Story VFX controller (with optional shared VfxPool hook).
// Author: Duke Nguyen (duc.nguyen@onethesis.com)
//
// Exports:
//   createBugs({ scene, source, vfx }) -> { sync(st, dtSec, tSec), pick(x, y)->id|null, setVfx(vfx), count(), dispose() }
//   createStoryVfx({ scene, source, vfxPool, camera }) -> { update(dtSec, tSec), setVfxPool(p), setCamera(c),
//       spawnHit(...), spawnDeathRing(...), spawnPickupBurst(...), syncBossPhase2(...), clearBossAura(...), dispose() }
// Story units (u._story) are drawn ONLY here; launch.js hides them from units/index.js so no mug placeholders appear.
import * as THREE from 'three';
import { Batch } from '../units/instanced.js';
import {
  paint, bakeAO, merge, bx, sp, ell, cyl, cone, torus, oct, chamferBox, limb, jointLeg, legs6, patchFx, FX, CLOCK_Y,
} from '../units/geo.js';
import { HpBars } from '../units/hpbars.js';
import { S } from '../world/ground.js';

const INK = 0x15151a;
const STEEL = 0x8b98ae;
const COPPER = 0xb87344;
const TINT = 0xdddddd;

const BOSS_LOOKS = new Set(['boss_pm', 'boss_legacy', 'boss_deadline', 'boss_architect', 'boss_ci', 'boss_zero_day', 'boss_deadline_prime']);
const BOSS_ACCENT = {
  boss_pm: 0xb084ff,
  boss_legacy: 0xff9800,
  boss_deadline: 0xff3b3b,
  boss_architect: 0x00d9ff,
  boss_ci: 0xff5252,
  boss_zero_day: 0xc084fc,
  boss_deadline_prime: 0xff2942,
};
const BOSS_P2_TINT = {
  boss_pm: 0xe6d4ff,
  boss_legacy: 0xffe0b2,
  boss_deadline: 0xffc6c6,
  boss_architect: 0xaef6ff,
  boss_ci: 0xffe69c,
  boss_zero_day: 0xf5c2ff,
  boss_deadline_prime: 0xffcf99,
};
const BOSS_P3_TINT = {
  boss_deadline_prime: 0xaefcf0,
};
const PICKUP_COLOR = {
  coffee: 0xe6a45c,
  gold: 0xffd23f,
  keycard: 0x39c2ff,
  keycard_red: 0xff3b5c,
  keycard_gold: 0xffd23f,
  keycard_purple: 0xc084fc,
  keycard_cyan: 0x00f5d4,
  note: 0xfff27a,
};

function resolveVfxRoot(scene) {
  if (!scene) return scene;
  const root = scene.parent || scene;
  if (root && typeof root.getObjectByName === 'function') {
    const vfx = root.getObjectByName('vfx-root');
    if (vfx) return vfx;
  }
  return scene;
}

function geos() {
  // Null Bug: void-black blob with a glitch-magenta "null" slashed circle on its back and bright eyes
  const nul = merge([
    ell(0.22, 1, 0.72, 1.3, 0, 0.2, 0, 0x23202e), ell(0.1, 1, 0.8, 0.9, 0, 0.18, 0.3, 0x2f2a3d),
    sp(0.05, 0.07, 0.25, 0.34, 0xffffff, 0, 1.0), sp(0.05, -0.07, 0.25, 0.34, 0xffffff, 0, 1.0),
    paint(new THREE.TorusGeometry(0.1, 0.02, 6, 12).rotateX(Math.PI / 2).translate(0, 0.36, -0.04), 0xff2bd6, 0, 1.3),
    paint(new THREE.BoxGeometry(0.26, 0.015, 0.03).rotateY(0.7).translate(0, 0.37, -0.04), 0xff2bd6, 0, 1.3),
    bx(0.1, 0.07, 0.1, 0.14, 0.34, 0.12, 0x7a3bff, 0, -1.6, 1.0), bx(0.07, 0.06, 0.07, -0.15, 0.3, 0.2, 0xff2bd6, 0, -1.6, 3.0),
    limb(0.03, 0.26, 0.4, 0.13, 0.5, 0.55, 0.01, INK, 0.6), limb(-0.03, 0.26, 0.4, -0.13, 0.5, 0.55, 0.01, INK, -0.6),
    ...legs6(0.14, 0.13, 0.32, INK),
  ]);

  // Ladybug: red shell, black dots, white eyes
  const lady = merge([
    ell(0.2, 1, 0.78, 1.2, 0, 0.2, -0.02, 0xe0282e), bx(0.012, 0.012, 0.44, 0, 0.35, -0.02, INK),
    sp(0.045, 0.09, 0.33, 0.06, INK), sp(0.045, -0.09, 0.33, -0.08, INK), sp(0.04, 0.12, 0.25, -0.12, INK), sp(0.04, -0.12, 0.27, 0.1, INK),
    ell(0.09, 1, 0.8, 0.9, 0, 0.17, 0.27, INK), sp(0.025, 0.05, 0.2, 0.33, 0xffffff, 0, 0.8), sp(0.025, -0.05, 0.2, 0.33, 0xffffff, 0, 0.8),
    limb(0.03, 0.22, 0.32, 0.12, 0.44, 0.46, 0.008, INK, 0.6), limb(-0.03, 0.22, 0.32, -0.12, 0.44, 0.46, 0.008, INK, -0.6),
    ...legs6(0.14, 0.12, 0.28, INK, 0.013),
  ]);

  // Legacy Beetle / Legacy: armour plates, COBOL plaque with green terminal text, horn pincers
  const mkBeetle = (shell, plate1, plate2) => merge([
    ell(0.26, 1, 0.6, 1.5, 0, 0.27, 0, shell),
    bx(0.46, 0.05, 0.26, 0, 0.43, 0.15, plate1), bx(0.42, 0.05, 0.24, 0, 0.45, -0.15, plate2), bx(0.36, 0.05, 0.2, 0, 0.44, -0.36, plate1),
    bx(0.3, 0.03, 0.1, 0, 0.5, 0.0, 0x1b1b1b), bx(0.24, 0.012, 0.012, 0, 0.52, 0.02, 0x39ff6a, 0, -1.1, 0.5), bx(0.16, 0.012, 0.012, -0.04, 0.52, -0.02, 0x39ff6a, 0, -1.1, 2.0),
    ell(0.13, 1, 0.8, 0.9, 0, 0.24, 0.46, 0x3a3328), sp(0.035, 0.07, 0.29, 0.56, 0xff4040, 0, 1.0), sp(0.035, -0.07, 0.29, 0.56, 0xff4040, 0, 1.0),
    limb(0.08, 0.2, 0.55, 0.16, 0.28, 0.78, 0.03, 0xd8cfb8), limb(-0.08, 0.2, 0.55, -0.16, 0.28, 0.78, 0.03, 0xd8cfb8),
    ...legs6(0.22, 0.2, 0.44, INK, 0.03),
  ]);
  const beetle = mkBeetle(0x7a6a4f, 0xcbbf9c, 0xb2a67f);
  const legacy = mkBeetle(0x4a4f5c, 0x9aa0a8, 0x7c828c);

  // Race Condition: twin-thread teal bug with two arrow tails
  const race = merge([
    ell(0.19, 1, 0.7, 1.35, 0, 0.2, 0, 0x32d6c2), bx(0.05, 0.012, 0.4, 0.06, 0.33, 0, 0xff4fd8, 0, 1.0), bx(0.05, 0.012, 0.4, -0.06, 0.33, 0, 0x3a6bff, 0, 1.0),
    ell(0.09, 1, 0.8, 0.9, 0, 0.18, 0.3, 0x1d8f82), sp(0.03, 0.05, 0.23, 0.37, 0xffffff, 0, 1.0), sp(0.03, -0.05, 0.23, 0.37, 0xffffff, 0, 1.0),
    limb(0, 0.26, -0.22, 0.1, 0.4, -0.5, 0.02, 0xff4fd8, 0, 1.0), limb(0, 0.26, -0.22, -0.1, 0.4, -0.5, 0.02, 0x3a6bff, 0, 1.0),
    ...legs6(0.14, 0.12, 0.28, INK, 0.013),
  ]);

  // Memory Leak: green slime that swells, dripping, with a DDR RAM stick stuck in its back
  const leak = merge([
    ell(0.24, 1, 0.8, 1.1, 0, 0.2, 0, 0x6bd24a), ell(0.14, 1, 0.8, 0.9, 0.1, 0.18, 0.2, 0x8be866), sp(0.05, -0.12, 0.34, 0.1, 0xb4ff8a),
    sp(0.04, 0.07, 0.24, 0.3, 0xffffff, 0, 0.8), sp(0.04, -0.07, 0.24, 0.3, 0xffffff, 0, 0.8), sp(0.018, 0.07, 0.24, 0.33, INK), sp(0.018, -0.07, 0.24, 0.33, INK),
    bx(0.34, 0.07, 0.03, 0, 0.5, -0.05, 0x1f7a2e), bx(0.05, 0.05, 0.035, -0.1, 0.5, -0.05, INK), bx(0.05, 0.05, 0.035, 0.0, 0.5, -0.05, INK), bx(0.05, 0.05, 0.035, 0.1, 0.5, -0.05, INK), bx(0.32, 0.012, 0.035, 0, 0.465, -0.05, 0xffd23f),
    sp(0.035, 0.18, 0.06, 0.1, 0x6bd24a), sp(0.03, -0.2, 0.05, -0.12, 0x6bd24a),
  ]);

  // Memory Leak (bug_memory): bloated leaking heap chassis with stacked DDR RAM modules & overflowing golden-lime blocks
  const memory = bakeAO(merge([
    ell(0.28, 1.12, 0.78, 1.18, 0, 0.22, 0, 0x3db854),
    ell(0.18, 1.0, 0.85, 0.95, 0.14, 0.22, 0.16, 0x5be36c),
    ell(0.16, 1.0, 0.85, 0.95, -0.14, 0.20, -0.14, 0x2c9442),
    // Glowing corrupted heap blocks erupting out of the slime back
    chamferBox(0.18, 0.16, 0.16, 0.0, 0.42, 0.02, 0x9bff5e, 0.02, 0, 0.75),
    chamferBox(0.13, 0.12, 0.13, -0.15, 0.36, 0.12, 0xffd23f, 0.02, 0, -1.1, 0, 1.2),
    chamferBox(0.12, 0.14, 0.12, 0.16, 0.38, -0.10, 0x45ff98, 0.02, 0, -1.2, 0, 2.8),
    // Twin DDR RAM DIMM sticks jammed diagonally across its back with gold connector pins
    paint(new THREE.BoxGeometry(0.42, 0.11, 0.035).rotateZ(0.24).translate(-0.04, 0.56, -0.06), 0x165e28),
    paint(new THREE.BoxGeometry(0.38, 0.022, 0.040).rotateZ(0.24).translate(-0.04, 0.505, -0.06), 0xffd23f, 0, 0.9),
    paint(new THREE.BoxGeometry(0.34, 0.09, 0.032).rotateY(0.55).rotateZ(-0.22).translate(0.08, 0.50, 0.08), 0x1a6f30),
    // Wide unblinking OOM eyes + leaking droplets around skirt
    sp(0.048, 0.09, 0.27, 0.30, 0xffffff, 0, 0.9),
    sp(0.048, -0.09, 0.27, 0.30, 0xffffff, 0, 0.9),
    sp(0.022, 0.09, 0.27, 0.34, INK),
    sp(0.022, -0.09, 0.27, 0.34, INK),
    sp(0.045, 0.26, 0.06, 0.14, 0x80ff66, 0, 0.6),
    sp(0.040, -0.25, 0.05, -0.16, 0x80ff66, 0, 0.6),
    sp(0.036, 0.05, 0.05, -0.28, 0xffd23f, 0, 0.8),
  ]), 0, 0.68, 0.62);

  // Heisenbug: quantum-shimmering violet bug with 14 Hz stepped phase-jitter fins & quantized "?" hologram
  const heis = merge([
    ell(0.2, 1, 0.75, 1.25, 0, 0.22, 0, 0x9b72ff), ell(0.09, 1, 0.8, 0.9, 0, 0.2, 0.3, 0x734ce0),
    sp(0.042, 0.06, 0.27, 0.37, 0xffffff, 0, 1.35), sp(0.042, -0.06, 0.27, 0.37, 0xffffff, 0, 1.35),
    // Stepped 14 Hz quantum glitch shards (|sway| > 1.8) + 12 Hz quantized flicker (phase >= 10)
    bx(0.08, 0.06, 0.22, 0.22, 0.30, -0.02, 0x22e8ff, 2.45, -1.35, 0, 11.5),
    bx(0.08, 0.06, 0.22, -0.22, 0.30, 0.04, 0xe879f9, -2.45, -1.35, 0, 13.0),
    paint(new THREE.TorusGeometry(0.065, 0.019, 6, 10, Math.PI * 1.5).translate(0, 0.64, 0), 0xffe9ff, 2.35, -1.5, 0, 12.0),
    sp(0.024, 0, 0.51, 0, 0x22e8ff, 2.35, -1.5, 0, 12.0),
    ...legs6(0.14, 0.12, 0.28, 0x2a1d5a, 0.013),
  ]);

  // BUG NEST: tangled-cable mound, glowing eyes in the holes, egg sacs, BSOD monitor, warning sign
  const cab = [0xff5e5e, 0x39c2ff, 0xffd23f, 0x7ed957, 0xb084ff];
  const cables = [];
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2, b = a + 1.9, r0 = 0.46, h = 0.4 + (i % 3) * 0.12;
    cables.push(limb(Math.cos(a) * r0, 0.04, Math.sin(a) * r0, Math.cos(a) * 0.25, h, Math.sin(a) * 0.25, 0.028, cab[i % 5]));
    cables.push(limb(Math.cos(a) * 0.25, h, Math.sin(a) * 0.25, Math.cos(b) * r0, 0.04, Math.sin(b) * r0, 0.028, cab[(i + 2) % 5]));
  }
  const nest = merge([
    ell(0.52, 1, 0.8, 1, 0, 0.02, 0, 0x4a2260), ell(0.34, 1, 0.8, 1, 0, 0.22, 0, 0x5b2a6e), ...cables,
    ...[[0.2, 0.3, 0.38], [-0.24, 0.36, 0.3], [0.02, 0.2, -0.42], [0.38, 0.2, -0.18]].map(([x, y, z], i) => merge([ell(0.07, 1, 0.8, 1, x, y, z, 0x000000), sp(0.026, x - 0.025, y + 0.01, z + 0.05, 0xff5e5e, 0, i % 2 ? 1.6 : -1.6, i * 1.7), sp(0.026, x + 0.03, y + 0.01, z + 0.05, 0xff5e5e, 0, i % 2 ? 1.6 : -1.6, i * 1.7)])),
    ell(0.1, 1, 1.2, 1, -0.38, 0.12, 0.3, 0xb4ff8a, 0, 0.6), ell(0.08, 1, 1.2, 1, 0.34, 0.1, -0.28, 0xb4ff8a, 0, 0.6),
    bx(0.3, 0.22, 0.03, -0.12, 0.62, 0.05, 0x1d5fd6, 0, 0.9), bx(0.34, 0.26, 0.02, -0.12, 0.62, 0.03, 0x20242e), bx(0.1, 0.03, 0.01, -0.12, 0.64, 0.08, 0xffffff, 0, 1.0),
    bx(0.025, 0.55, 0.025, 0.3, 0.6, 0.1, 0x8a8a8a), paint(new THREE.ConeGeometry(0.15, 0.2, 3).translate(0.3, 0.98, 0.1), 0xffd23f, 0, 0.5), bx(0.025, 0.07, 0.02, 0.3, 0.96, 0.2, INK),
  ]);

  // ---------------------------------------------------------------------------
  // Boss 1: boss_pm — Product Manager (Scope Creep Overlord)
  // Executive Kanban suit, glowing violet presentation visor, floating Kanban
  // sprint board, and 3 orbiting P0/P1/SCOPE priority flags.
  // ---------------------------------------------------------------------------
  const pmFlags = [];
  const flagCols = [0xff3b5c, 0xffd23f, 0xb084ff];
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const fx = Math.cos(a) * 0.56;
    const fz = Math.sin(a) * 0.56;
    // Flag pole + triangular priority pennant + glowing gem tip (continuous Y-orbit via aFx.z = -1.9)
    pmFlags.push(
      cyl(0.014, 0.014, 0.34, fx, 1.18, fz, STEEL, 5, 0, 0, 0, 0, 0.2, -1.9),
      paint(new THREE.BoxGeometry(0.20, 0.13, 0.026).rotateY(-a).translate(fx, 1.28, fz), flagCols[i], 0, 1.35, -1.9),
      oct(0.042, 0.9, 1.3, 0.9, fx, 1.38, fz, flagCols[i], 0, 1.65, -1.9),
    );
  }
  const boss_pm = bakeAO(merge([
    // Polished executive shoes + tailored trousers
    chamferBox(0.16, 0.08, 0.26, -0.15, 0.04, 0.04, INK, 0.02),
    chamferBox(0.16, 0.08, 0.26, 0.15, 0.04, 0.04, INK, 0.02),
    cyl(0.085, 0.078, 0.42, -0.15, 0.28, 0, 0x1c2233, 8, 0, 0, 0, 0.6),
    cyl(0.085, 0.078, 0.42, 0.15, 0.28, 0, 0x1c2233, 8, 0, 0, 0, -0.6),
    // Armored double-breasted corporate blazer torso + violet lapel trim
    chamferBox(0.56, 0.54, 0.32, 0, 0.74, 0, 0x222940, 0.06),
    chamferBox(0.68, 0.16, 0.36, 0, 0.96, 0, 0x2c3554, 0.05), // sharp executive shoulder pads
    bx(0.07, 0.14, 0.38, 0.35, 0.97, 0, 0xb084ff, 0, 0.9),
    bx(0.07, 0.14, 0.38, -0.35, 0.97, 0, 0xb084ff, 0, 0.9),
    // Crisp white dress shirt collar + crimson-magenta power tie + golden tie clip
    bx(0.20, 0.44, 0.04, 0, 0.76, 0.155, 0xf2f6ff),
    bx(0.07, 0.38, 0.05, 0, 0.72, 0.175, 0xff2b78, 0, 0.65),
    cone(0.055, 0.10, 0, 0.50, 0.175, 0xff2b78, 4, Math.PI, 0, 0, 0, 0.65),
    bx(0.09, 0.022, 0.06, 0, 0.76, 0.182, 0xffd23f, 0, 0.8),
    // Executive coat tails sweeping behind
    bx(0.48, 0.36, 0.05, 0, 0.44, -0.17, 0x1b2136),
    // Sculpted head + slick swept corporate hair + glowing violet KPI visor + conference headset
    ell(0.18, 1.0, 1.12, 0.98, 0, 1.20, 0.02, 0xe8c7ad),
    chamferBox(0.36, 0.12, 0.36, 0, 1.34, -0.01, 0x1b1e28, 0.04),
    bx(0.32, 0.085, 0.09, 0, 1.22, 0.16, 0x141724),
    bx(0.28, 0.052, 0.05, 0, 1.22, 0.20, 0xc996ff, 0, 1.55), // laser-chart visor
    limb(0.19, 1.20, 0.02, 0.14, 1.14, 0.22, 0.015, 0x39c2ff, 0, 1.1), // mic boom
    // Left arm holding holographic Kanban Sprint Board with sticky columns
    limb(-0.34, 0.90, 0.02, -0.48, 0.70, 0.24, 0.065, 0x222940),
    chamferBox(0.38, 0.46, 0.05, -0.54, 0.76, 0.34, 0x182238, 0.02),
    bx(0.34, 0.40, 0.06, -0.54, 0.76, 0.35, 0x0e1628),
    // Sticky cards on the Kanban board (To-Do red, Doing yellow, Scope-Creep violet)
    bx(0.08, 0.07, 0.07, -0.64, 0.86, 0.36, 0xff5252, 0, 1.1),
    bx(0.08, 0.07, 0.07, -0.54, 0.86, 0.36, 0xffd23f, 0, 1.1),
    bx(0.08, 0.07, 0.07, -0.44, 0.86, 0.36, 0x7ed957, 0, 1.1),
    bx(0.08, 0.07, 0.07, -0.64, 0.74, 0.36, 0xb084ff, 0, 1.2),
    bx(0.08, 0.07, 0.07, -0.54, 0.74, 0.36, 0xff5252, 0, 1.2),
    bx(0.08, 0.07, 0.07, -0.44, 0.64, 0.36, 0x39c2ff, 0, 1.1),
    // Right arm wielding glowing Scope-Creep laser pointer staff
    limb(0.34, 0.90, 0.02, 0.48, 0.74, 0.24, 0.065, 0x222940),
    cyl(0.024, 0.024, 0.85, 0.50, 0.82, 0.32, STEEL, 6, 0.35, 0, 0),
    oct(0.075, 1.0, 1.4, 1.0, 0.50, 1.22, 0.48, 0xb084ff, 0, 1.7),
    // Orbiting Kanban priority halo + 3 floating priority flags
    torus(0.56, 0.018, 0, 1.18, 0, 0xb084ff, 6, 20, Math.PI / 2, 0, 0, 0, 1.1, -1.9),
    ...pmFlags,
  ]), 0, 1.46, 0.56);

  // ---------------------------------------------------------------------------
  // Boss 2: boss_legacy — Legacy Boss (COBOL Monolith)
  // Heavy COBOL armored server-beetle juggernaut, glowing amber CRT visor,
  // twin dorsal tape reels, copper heat-sink fins, and braided cable pincers.
  // ---------------------------------------------------------------------------
  const boss_legacy = bakeAO(merge([
    // Armored server-beetle lower chassis & tiered mainframe carapace plates
    ell(0.42, 1.18, 0.62, 1.46, 0, 0.34, -0.02, 0x3b404d),
    chamferBox(0.84, 0.18, 0.42, 0, 0.54, 0.16, 0xbeb59c, 0.05), // retro mainframe beige front plate
    chamferBox(0.76, 0.20, 0.38, 0, 0.58, -0.22, 0x9e957d, 0.05), // rear armored hull plate
    chamferBox(0.62, 0.14, 0.30, 0, 0.52, -0.50, 0x525a6c, 0.04), // tail server exhaust cowl
    // Embossed COBOL-74 brass crown plaque + dorsal server status LEDs
    chamferBox(0.52, 0.08, 0.18, 0, 0.70, 0.16, 0xc89a3b, 0.02),
    bx(0.40, 0.025, 0.06, 0, 0.75, 0.18, 0x1b1d24),
    bx(0.32, 0.018, 0.022, 0, 0.76, 0.18, 0xff9800, 0, -1.35, 0, 1.2),
    // Twin dorsal magnetic tape reels on the rear carapace
    cyl(0.14, 0.14, 0.07, -0.20, 0.71, -0.22, 0x252a34, 14),
    cyl(0.14, 0.14, 0.07, 0.20, 0.71, -0.22, 0x252a34, 14),
    torus(0.13, 0.022, -0.20, 0.75, -0.22, STEEL, 5, 14, Math.PI / 2, 0, 0),
    torus(0.13, 0.022, 0.20, 0.75, -0.22, STEEL, 5, 14, Math.PI / 2, 0, 0),
    sp(0.045, -0.20, 0.76, -0.22, 0xff9800, 0, 1.3),
    sp(0.045, 0.20, 0.76, -0.22, 0xff9800, 0, 1.3),
    // Oxidized copper cooling fins along both flanks + blinking server rack LEDs
    ...[-0.22, -0.04, 0.14].map((fz) => bx(0.09, 0.22, 0.10, 0.48, 0.44, fz, COPPER)),
    ...[-0.22, -0.04, 0.14].map((fz) => bx(0.09, 0.22, 0.10, -0.48, 0.44, fz, COPPER)),
    ...[0, 1, 2, 3].map((i) => sp(0.028, -0.24 + i * 0.16, 0.56, -0.42, [0x39ff6a, 0xffb300, 0xff3b3b, 0xff9800][i], 0, -1.3, 0, i * 1.7)),
    // Armored head cowling + glowing amber CRT terminal visor with scanline bars
    chamferBox(0.46, 0.30, 0.34, 0, 0.36, 0.56, 0x454a57, 0.04),
    bx(0.38, 0.20, 0.06, 0, 0.37, 0.72, 0x161412),
    bx(0.32, 0.14, 0.05, 0, 0.37, 0.74, 0xff9800, 0, 1.55), // bright amber CRT screen
    bx(0.28, 0.018, 0.06, 0, 0.41, 0.75, 0xffe49a, 0, 1.9), // CRT scanline 1
    bx(0.22, 0.018, 0.06, -0.03, 0.35, 0.75, 0xffe49a, 0, 1.9), // CRT scanline 2
    // Heavy braided cable pincers arching forward with steel jaws & orange-amber conduits
    ...jointLeg(0.20, 0.30, 0.64, 0.40, 0.34, 0.88, 0.22, 0.30, 1.12, 0.055, 0x2c3240),
    ...jointLeg(-0.20, 0.30, 0.64, -0.40, 0.34, 0.88, -0.22, 0.30, 1.12, 0.055, 0x2c3240),
    limb(0.18, 0.35, 0.64, 0.38, 0.40, 0.88, 0.025, 0xff9800, 0, 0.9),
    limb(-0.18, 0.35, 0.64, -0.38, 0.40, 0.88, 0.025, 0x39c2ff, 0, 0.9),
    cone(0.065, 0.22, 0.20, 0.30, 1.16, STEEL, 5, Math.PI / 2, 0, 0.32),
    cone(0.065, 0.22, -0.20, 0.30, 1.16, STEEL, 5, Math.PI / 2, 0, -0.32),
    // Six massive armored hydraulic juggernaut legs
    ...legs6(0.28, 0.28, 0.72, 0x20242e, 0.052, 0.14),
  ]), 0, 0.85, 0.56);

  // ---------------------------------------------------------------------------
  // Boss 3: boss_deadline — THE DEADLINE (Midnight Crunch Avatar)
  // Crimson-obsidian alarm-clock / hourglass monolith with ticking golden hands,
  // flanking molten hourglass chambers, alarm bells, and orbiting crunch halo.
  // ---------------------------------------------------------------------------
  const dlTicks = [];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const major = i % 3 === 0;
    dlTicks.push(paint(
      new THREE.BoxGeometry(major ? 0.042 : 0.024, major ? 0.095 : 0.052, 0.032)
        .translate(0, 0.345 - (major ? 0.02 : 0), 0)
        .rotateZ(-a)
        .translate(0, CLOCK_Y, 0.185),
      major ? 0xffd23f : 0xff4757,
      0,
      major ? 1.1 : 0.5,
    ));
  }
  const boss_deadline = bakeAO(merge([
    // Heavy bolted obsidian monolith pedestal + crimson hazard trim
    chamferBox(0.96, 0.14, 0.58, 0, 0.07, 0, 0x161822, 0.06),
    bx(0.92, 0.03, 0.54, 0, 0.15, 0, 0xff263a, 0, 1.1),
    // Towering crimson-obsidian monolith body centered around CLOCK_Y (0.62)
    chamferBox(0.86, 0.96, 0.34, 0, 0.64, -0.02, 0x181a24, 0.08),
    chamferBox(0.94, 0.15, 0.40, 0, 1.14, -0.02, 0xb81426, 0.05), // crimson crown cap
    // Flanking twin golden Hourglass Chambers (left & right monolith buttresses)
    ...[-0.56, 0.56].map((hx) => merge([
      chamferBox(0.24, 0.08, 0.26, hx, 0.20, 0, 0x262a38, 0.02),
      chamferBox(0.24, 0.08, 0.26, hx, 1.00, 0, 0x262a38, 0.02),
      cyl(0.018, 0.018, 0.78, hx - 0.08, 0.60, 0.08, 0x5c2028, 5),
      cyl(0.018, 0.018, 0.78, hx + 0.08, 0.60, 0.08, 0x5c2028, 5),
      cyl(0.018, 0.018, 0.78, hx, 0.60, -0.08, 0x5c2028, 5),
      // Upper & lower glowing molten-gold hourglass sand cones + narrow falling sand stream
      cone(0.10, 0.30, hx, 0.79, 0, 0xffc83d, 8, Math.PI, 0, 0, 0, 1.35),
      cone(0.10, 0.30, hx, 0.41, 0, 0xff8c1a, 8, 0, 0, 0, 0, 1.25),
      cyl(0.016, 0.016, 0.30, hx, 0.60, 0, 0xfff0a0, 6, 0, 0, 0, 0, 1.6),
    ])),
    // Recessed obsidian clock face + thick crimson-gold bezel at y = CLOCK_Y (0.62)
    cyl(0.41, 0.41, 0.08, 0, CLOCK_Y, 0.14, 0x10131d, 22, Math.PI / 2, 0, 0),
    torus(0.42, 0.06, 0, CLOCK_Y, 0.16, 0xd41c2c, 8, 24),
    torus(0.365, 0.018, 0, CLOCK_Y, 0.185, 0xffd23f, 6, 20, 0, 0, 0, 0, 1.0),
    ...dlTicks,
    // Ticking GOLDEN clock hands (aFx.z > 0 steps at 2 Hz around CLOCK_Y = 0.62)
    bx(0.042, 0.31, 0.036, 0, CLOCK_Y + 0.135, 0.215, 0xffd23f, 0, 1.55, 1.2), // golden minute hand
    bx(0.052, 0.22, 0.040, 0, CLOCK_Y + 0.095, 0.235, 0xfff0a0, 0, 1.75, 0.22), // golden hour hand
    sp(0.058, 0, CLOCK_Y, 0.245, 0xffd23f, 0, 1.4),
    // Flashing crimson 00:00 LED crunch strip on lower pedestal front
    bx(0.50, 0.12, 0.06, 0, 0.21, 0.17, INK),
    bx(0.42, 0.065, 0.045, 0, 0.21, 0.20, 0xff2b3d, 0, -1.75, 0, 2.8),
    // Twin angled crimson mechanical alarm bells + brass striker on top crown
    cyl(0.16, 0.10, 0.14, -0.34, 1.28, 0.02, 0xd91e30, 12, 0, 0, 0.44),
    cyl(0.16, 0.10, 0.14, 0.34, 1.28, 0.02, 0xd91e30, 12, 0, 0, -0.44),
    cyl(0.024, 0.024, 0.20, 0, 1.30, 0.02, 0xffd23f, 6),
    sp(0.055, 0, 1.41, 0.02, 0xffd23f, 0, 1.2),
    // Orbiting crimson-gold crunch halo ring & floating warning shards
    torus(0.68, 0.020, 0, 1.22, 0, 0xff3b3b, 6, 22, Math.PI / 2, 0, 0, 0, 1.35, -2.3),
    oct(0.068, 0.85, 1.5, 0.85, 0.68, 1.22, 0, 0xffd23f, 0, 1.75, -2.3),
    oct(0.068, 0.85, 1.5, 0.85, -0.68, 1.22, 0, 0xff3b3b, 0, 1.75, -2.3),
  ]), 0, 1.48, 0.52);

  // ---------------------------------------------------------------------------
  // Boss 4: boss_architect — THE ARCHITECT (Microservices Overlord, Floor 2)
  // Towering brushed-titanium server-core obelisk with cyan fiber-optic conduits,
  // crystalline container heart, drafting-compass crown, and 6 orbiting color-coded
  // microservice cubes (Auth, DB, Queue, Cache, Gateway, Mesh).
  // ---------------------------------------------------------------------------
  const microCubes = [];
  const svcCols = [0x00e5ff, 0xffd23f, 0xb084ff, 0x50e88a, 0xff6b6b, 0x7ef6ff];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const outer = i % 2 === 0;
    const rad = outer ? 0.72 : 0.52;
    const cy = outer ? 0.92 : 1.24;
    const spin = outer ? -2.1 : -3.1;
    const cx = Math.cos(a) * rad;
    const cz = Math.sin(a) * rad;
    microCubes.push(
      chamferBox(0.17, 0.17, 0.17, cx, cy, cz, 0x162235, 0.025, 0, 0.25, spin),
      bx(0.185, 0.032, 0.185, cx, cy + 0.04, cz, svcCols[i], 0, 1.65, spin),
      bx(0.04, 0.185, 0.04, cx, cy, cz, svcCols[i], 0, 1.2, spin),
    );
  }
  const boss_architect = bakeAO(merge([
    // Tiered octagonal server-rack hover plinth + electric cyan underglow
    cyl(0.46, 0.54, 0.14, 0, 0.10, 0, 0x121b2b, 8),
    torus(0.49, 0.026, 0, 0.17, 0, 0x00d9ff, 6, 20, Math.PI / 2, 0, 0, 0, 1.4),
    // Twin monolithic server-blade pylons framing the hollow crystalline core
    chamferBox(0.24, 1.12, 0.34, -0.26, 0.76, 0, 0x1c273b, 0.04),
    chamferBox(0.24, 1.12, 0.34, 0.26, 0.76, 0, 0x1c273b, 0.04),
    // Vertical glowing cyan fiber-optic bus traces on all 4 pylon corners
    bx(0.036, 1.04, 0.036, -0.37, 0.76, 0.15, 0x00e5ff, 0, 1.45),
    bx(0.036, 1.04, 0.036, 0.37, 0.76, 0.15, 0x00e5ff, 0, 1.45),
    bx(0.036, 1.04, 0.036, -0.37, 0.76, -0.15, 0x00b4d8, 0, 1.15),
    bx(0.036, 1.04, 0.036, 0.37, 0.76, -0.15, 0x00b4d8, 0, 1.15),
    // Horizontal server rack LED status slits along both pylons
    ...[0.42, 0.62, 0.82, 1.02].map((ly, idx) => merge([
      bx(0.14, 0.024, 0.04, -0.26, ly, 0.17, idx % 2 === 0 ? 0x00e5ff : 0xffd23f, 0, -1.4, 0, idx * 1.4),
      bx(0.14, 0.024, 0.04, 0.26, ly, 0.17, idx % 2 === 0 ? 0x50e88a : 0x00e5ff, 0, -1.4, 0, idx * 1.4 + 0.8),
    ])),
    // Floating crystalline Container Orchestrator core heart spinning between pylons
    oct(0.21, 0.92, 1.38, 0.92, 0, 0.76, 0, 0x22e8ff, 0, 1.85, -1.6),
    torus(0.26, 0.022, 0, 0.76, 0, 0x7ef6ff, 6, 18, Math.PI / 2, 0, 0, 0, 1.5, -2.5),
    // Armored Architect drafting-compass crown & forward cyan scanner visor
    chamferBox(0.76, 0.18, 0.38, 0, 1.38, 0, 0x23324a, 0.04),
    bx(0.54, 0.065, 0.06, 0, 1.38, 0.19, 0x00f0ff, 0, 1.75),
    cone(0.26, 0.34, 0, 1.64, 0, 0x1a263a, 4, 0, Math.PI / 4, 0),
    oct(0.095, 0.9, 1.5, 0.9, 0, 1.86, 0, 0x5ef8ff, 0, 1.9, -2.8),
    // Orbital dependency rings + 6 orbiting microservice cubes
    torus(0.72, 0.018, 0, 0.92, 0, 0x00d9ff, 6, 24, Math.PI / 2, 0, 0, 0, 1.15, -2.1),
    torus(0.52, 0.015, 0, 1.24, 0, 0xb084ff, 6, 20, Math.PI / 2, 0, 0, 0, 1.1, -3.1),
    ...microCubes,
  ]), 0, 1.92, 0.54);

  // Dedicated Phase 2 Overdrive satellite ring for boss_architect (flares electric cyan & spins rapidly)
  const p2Nodes = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const rad = 0.96;
    const cx = Math.cos(a) * rad;
    const cz = Math.sin(a) * rad;
    p2Nodes.push(
      chamferBox(0.14, 0.14, 0.14, cx, 1.06 + (i % 2 ? 0.16 : -0.14), cz, 0x00f0ff, 0.02, 0, 1.9),
      oct(0.08, 1.0, 1.4, 1.0, cx, 1.06 + (i % 2 ? 0.30 : -0.28), cz, 0xffffff, 0, 2.0),
    );
  }
  const architect_p2 = merge([
    torus(0.96, 0.024, 0, 1.06, 0, 0x22e8ff, 6, 28, Math.PI / 2, 0.18, 0, 0, 1.85),
    torus(0.84, 0.018, 0, 0.62, 0, 0x7ef6ff, 6, 24, Math.PI / 2, -0.16, 0, 0, 1.6),
    ...p2Nodes,
  ]);

  // ---------------------------------------------------------------------------
  // Boss 5: boss_ci — THE BROKEN PIPELINE (CI/CD Overload, Floor 3)
  // Heavy industrial CI gantry chassis, spinning build turbine ring, crimson
  // EXIT 1 visor, and 3 upper build-stage nodes (BUILD / TEST / DEPLOY).
  // ---------------------------------------------------------------------------
  const turbineBlades = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const tx = Math.cos(a) * 0.58;
    const tz = Math.sin(a) * 0.58;
    turbineBlades.push(
      paint(
        new THREE.BoxGeometry(0.22, 0.07, 0.08).rotateY(-a + 0.35).translate(tx, 0.68, tz),
        i % 2 === 0 ? 0xff5252 : 0xd97706,
        0,
        1.45,
        -2.6,
      ),
    );
  }
  const stageNodes = [-0.36, 0, 0.36].map((nx, idx) => merge([
    chamferBox(0.20, 0.22, 0.20, nx, 1.48, 0, 0x222938, 0.03),
    bx(0.14, 0.10, 0.22, nx, 1.48, 0, 0x101522),
    oct(0.068, 1.0, 1.25, 1.0, nx, 1.72, 0, 0xff3b3b, 0, -1.75, -1.8, idx * 1.9),
    bx(0.12, 0.03, 0.23, nx, 1.48, 0, 0xff5252, 0, -1.6, 0, idx * 1.5),
  ]));
  const boss_ci = bakeAO(merge([
    // Industrial gantry base skids + yellow-black safety bumpers
    chamferBox(0.98, 0.16, 0.56, 0, 0.08, 0, 0x1c212c, 0.04),
    bx(0.94, 0.05, 0.58, 0, 0.14, 0, 0xf59e0b),
    bx(0.86, 0.052, 0.59, 0, 0.14, 0, 0x141720),
    // Twin vertical industrial gantry pillars + cross manifold
    chamferBox(0.22, 1.12, 0.34, -0.34, 0.72, 0, 0x2a3140, 0.04),
    chamferBox(0.22, 1.12, 0.34, 0.34, 0.72, 0, 0x2a3140, 0.04),
    chamferBox(0.96, 0.22, 0.42, 0, 1.28, 0, 0x333c4e, 0.04),
    // Central boiler core + vertical crimson exhaust pipes
    cyl(0.24, 0.26, 0.84, 0, 0.68, 0, 0x181e2a, 12),
    cyl(0.065, 0.065, 0.96, -0.48, 0.70, -0.10, 0x991b1b, 8),
    cyl(0.065, 0.065, 0.96, 0.48, 0.70, -0.10, 0x991b1b, 8),
    // Glowing crimson EXIT 1 visor across upper gantry front
    bx(0.56, 0.14, 0.06, 0, 1.28, 0.21, 0x0c0e14),
    bx(0.46, 0.06, 0.05, 0, 1.28, 0.23, 0xff3b3b, 0, 1.75),
    // Spinning CI Build Turbine Ring + 6 radial blades
    torus(0.56, 0.045, 0, 0.68, 0, 0x475569, 8, 22, Math.PI / 2, 0, 0, 0, 0.2, -2.6),
    torus(0.62, 0.022, 0, 0.68, 0, 0xff5252, 6, 22, Math.PI / 2, 0, 0, 0, 1.5, -2.6),
    ...turbineBlades,
    // 3 Build-Stage Status Nodes (BUILD / TEST / DEPLOY) along gantry crown
    ...stageNodes,
  ]), 0, 1.84, 0.54);

  // Dedicated Phase 2 Overdrive ring for boss_ci (flips crimson -> blazing electric gold DEPLOY ROLLBACK)
  const ciP2Nodes = [];
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const cx = Math.cos(a) * 0.88;
    const cz = Math.sin(a) * 0.88;
    ciP2Nodes.push(
      chamferBox(0.18, 0.18, 0.18, cx, 1.52, cz, 0xffd23f, 0.03, 0, 1.95),
      oct(0.11, 1.0, 1.5, 1.0, cx, 1.74, cz, 0xfff5b8, 0, 2.0),
    );
  }
  const ci_p2 = merge([
    torus(0.88, 0.028, 0, 0.72, 0, 0xffd23f, 6, 28, Math.PI / 2, 0.12, 0, 0, 1.85),
    torus(0.88, 0.022, 0, 1.52, 0, 0xffe885, 6, 26, Math.PI / 2, -0.10, 0, 0, 1.8),
    ...ciP2Nodes,
  ]);

  // ---------------------------------------------------------------------------
  // Boss 6: boss_zero_day — ZERO-DAY AUDITOR (SecOps Breach, Floor 4)
  // Obsidian-violet security monolith, rotating hex-ring halo, twin floating
  // exploit laser emitter pods, CVE ledger slits, and padlock crown crest.
  // ---------------------------------------------------------------------------
  const zdHexNodes = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const nx = Math.cos(a) * 0.70;
    const nz = Math.sin(a) * 0.70;
    const col = i % 2 === 0 ? 0xc084fc : 0x39e8ff;
    zdHexNodes.push(
      chamferBox(0.12, 0.12, 0.12, nx, 1.18, nz, 0x18112b, 0.02, 0, 0.35, -2.4),
      oct(0.068, 1.0, 1.35, 1.0, nx, 1.30, nz, col, 0, 1.75, -2.4),
    );
  }
  const zdEmitters = [-0.56, 0.56].map((ex) => merge([
    chamferBox(0.20, 0.30, 0.36, ex, 0.84, 0.02, 0x1e1536, 0.03),
    bx(0.22, 0.04, 0.34, ex, 0.94, 0.02, 0xc084fc, 0, 1.25),
    cyl(0.052, 0.065, 0.32, ex, 0.84, 0.24, STEEL, 8, Math.PI / 2, 0, 0),
    oct(0.078, 0.9, 1.35, 0.9, ex, 0.84, 0.42, 0xe879f9, 0, 1.85),
    limb(ex > 0 ? 0.32 : -0.32, 0.88, 0, ex, 0.88, 0, 0.032, 0x39e8ff, 0, 1.1),
  ]));
  const boss_zero_day = bakeAO(merge([
    // Floating octagonal obsidian-violet security hover plinth + neon violet halo
    cyl(0.44, 0.54, 0.14, 0, 0.10, 0, 0x120d1f, 8),
    torus(0.49, 0.026, 0, 0.18, 0, 0xc084fc, 6, 6, Math.PI / 2, 0, 0, 0, 1.5),
    // Stepped obsidian-violet monolith chassis
    chamferBox(0.64, 1.04, 0.38, 0, 0.72, 0, 0x171228, 0.06),
    chamferBox(0.76, 0.24, 0.44, 0, 1.24, 0, 0x24193d, 0.05),
    // Vertical glowing violet & cyan firewall traces along monolith corners
    bx(0.038, 0.98, 0.038, -0.31, 0.72, 0.18, 0xc084fc, 0, 1.55),
    bx(0.038, 0.98, 0.038, 0.31, 0.72, 0.18, 0xc084fc, 0, 1.55),
    bx(0.034, 0.98, 0.034, -0.31, 0.72, -0.18, 0x39e8ff, 0, 1.2),
    bx(0.034, 0.98, 0.034, 0.31, 0.72, -0.18, 0x39e8ff, 0, 1.2),
    // Blinking CVE audit ledger slits on chest faceplate
    ...[0.42, 0.58, 0.74, 0.90].map((ly, idx) =>
      bx(0.36, 0.026, 0.045, 0, ly, 0.20, idx % 2 === 0 ? 0xe879f9 : 0x39e8ff, 0, -1.5, 0, idx * 1.6)),
    // Recessed black-box security scanner visor + piercing electric magenta slit
    bx(0.56, 0.14, 0.06, 0, 1.24, 0.22, 0x0b0814),
    bx(0.46, 0.055, 0.05, 0, 1.24, 0.245, 0xe879f9, 0, 1.85),
    sp(0.045, 0, 1.24, 0.26, 0x39e8ff, 0, 1.9),
    // SecOps 0x00 Padlock Crown Crest atop the monolith
    chamferBox(0.34, 0.24, 0.16, 0, 1.52, 0, 0x2a1b4a, 0.03),
    torus(0.11, 0.028, 0, 1.68, 0, 0xc084fc, 6, 16, 0, 0, 0, 0, 1.5),
    bx(0.05, 0.10, 0.18, 0, 1.52, 0, 0xe879f9, 0, 1.8),
    // Twin floating exploit laser emitters + rotating hexagonal halo ring + 6 CVE nodes
    ...zdEmitters,
    torus(0.70, 0.024, 0, 1.18, 0, 0xc084fc, 6, 6, Math.PI / 2, 0, 0, 0, 1.45, -2.4),
    torus(0.54, 0.016, 0, 0.62, 0, 0x39e8ff, 6, 6, Math.PI / 2, 0, 0, 0, 1.25, -3.2),
    ...zdHexNodes,
  ]), 0, 1.86, 0.54);

  // Dedicated Phase 2 Overdrive ring for boss_zero_day (electric magenta KERNEL PANIC)
  const zdP2Nodes = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const cx = Math.cos(a) * 0.94;
    const cz = Math.sin(a) * 0.94;
    zdP2Nodes.push(
      chamferBox(0.15, 0.15, 0.15, cx, 1.08 + (i % 2 ? 0.18 : -0.16), cz, 0xe879f9, 0.02, 0, 1.95),
      oct(0.095, 1.0, 1.5, 1.0, cx, 1.08 + (i % 2 ? 0.34 : -0.32), cz, 0xffffff, 0, 2.0),
    );
  }
  const zeroday_p2 = merge([
    torus(0.94, 0.028, 0, 1.08, 0, 0xe879f9, 6, 6, Math.PI / 2, 0.16, 0, 0, 1.9),
    torus(0.84, 0.020, 0, 0.64, 0, 0x39e8ff, 6, 6, Math.PI / 2, -0.14, 0, 0, 1.75),
    ...zdP2Nodes,
  ]);

  // ---------------------------------------------------------------------------
  // Boss 7 (FINALE): boss_deadline_prime — THE DEADLINE PRIME (Production Cutover, Floor 5)
  // Quantum Clock Mainframe chassis, 3 ticking crimson/amber/cyan clock hands,
  // twin liquid-coolant chrono reactors, dual counter-spinning orbital rings,
  // and dedicated Phase II (amber) + Phase III (electric cyan) overdrive cages.
  // ---------------------------------------------------------------------------
  const primeTicks = [];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const major = i % 3 === 0;
    primeTicks.push(paint(
      new THREE.BoxGeometry(major ? 0.044 : 0.024, major ? 0.10 : 0.055, 0.032)
        .translate(0, 0.39 - (major ? 0.02 : 0), 0)
        .rotateZ(-a)
        .translate(0, CLOCK_Y, 0.21),
      major ? 0x00f5d4 : 0xff2942,
      0,
      major ? 1.55 : 0.85,
    ));
  }
  const primeShards = [];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const ox = Math.cos(a) * 0.82, oz = Math.sin(a) * 0.82;
    const ix = Math.cos(a + Math.PI / 4) * 0.66, iz = Math.sin(a + Math.PI / 4) * 0.66;
    primeShards.push(
      oct(0.085, 0.9, 1.55, 0.9, ox, 1.24, oz, i % 2 === 0 ? 0xff2942 : 0xff9800, 0, 1.8, -2.0),
      oct(0.072, 0.9, 1.45, 0.9, ix, 0.82, iz, 0x00f5d4, 0, 1.85, -3.2),
    );
  }
  const boss_deadline_prime = bakeAO(merge([
    // Heavy octagonal quantum mainframe hover plinth + crimson/cyan bus rings
    cyl(0.56, 0.66, 0.16, 0, 0.08, 0, 0x10131e, 8),
    torus(0.60, 0.028, 0, 0.17, 0, 0xff2942, 6, 24, Math.PI / 2, 0, 0, 0, 1.5),
    torus(0.48, 0.020, 0, 0.19, 0, 0x00f5d4, 6, 22, Math.PI / 2, 0, 0, 0, 1.4),
    // Towering obsidian-titanium Quantum Clock Mainframe torso
    chamferBox(0.96, 1.08, 0.42, 0, 0.68, -0.02, 0x141724, 0.07),
    chamferBox(1.06, 0.18, 0.48, 0, 1.24, -0.02, 0x261428, 0.05),
    bx(0.98, 0.04, 0.50, 0, 1.33, -0.02, 0x00f5d4, 0, 1.5),
    // Flanking Twin Liquid-Coolant Chrono Reactors
    ...[-0.64, 0.64].map((hx) => merge([
      chamferBox(0.26, 0.10, 0.28, hx, 0.22, 0, 0x1f2536, 0.03),
      chamferBox(0.26, 0.10, 0.28, hx, 1.08, 0, 0x1f2536, 0.03),
      cyl(0.022, 0.022, 0.84, hx - 0.09, 0.65, 0.09, STEEL, 5),
      cyl(0.022, 0.022, 0.84, hx + 0.09, 0.65, 0.09, STEEL, 5),
      cone(0.11, 0.34, hx, 0.84, 0, 0x00f5d4, 8, Math.PI, 0, 0, 0, 1.65),
      cone(0.11, 0.34, hx, 0.46, 0, 0xff9800, 8, 0, 0, 0, 0, 1.55),
      cyl(0.020, 0.020, 0.36, hx, 0.65, 0, 0xffffff, 6, 0, 0, 0, 0, 1.85),
    ])),
    // Giant Quantum Clock Face at y = CLOCK_Y (0.62) + triple luminous bezel
    cyl(0.46, 0.46, 0.08, 0, CLOCK_Y, 0.16, 0x0b0e18, 24, Math.PI / 2, 0, 0),
    torus(0.47, 0.055, 0, CLOCK_Y, 0.19, 0xff2942, 8, 26, 0, 0, 0, 0, 1.3),
    torus(0.41, 0.020, 0, CLOCK_Y, 0.21, 0xff9800, 6, 22, 0, 0, 0, 0, 1.35),
    torus(0.35, 0.014, 0, CLOCK_Y, 0.22, 0x00f5d4, 6, 20, 0, 0, 0, 0, 1.45),
    ...primeTicks,
    // 3 Rotating Clock Hands (crimson hour, amber minute, electric-cyan second sweep)
    bx(0.052, 0.23, 0.036, 0, CLOCK_Y + 0.10, 0.235, 0xff2942, 0, 1.6, 0.25),
    bx(0.040, 0.33, 0.032, 0, CLOCK_Y + 0.145, 0.25, 0xff9800, 0, 1.75, 1.35),
    bx(0.024, 0.37, 0.026, 0, CLOCK_Y + 0.165, 0.265, 0x00f5d4, 0, 1.95, 2.8),
    sp(0.062, 0, CLOCK_Y, 0.275, 0xffffff, 0, 1.8),
    // Blinking 11:59:59 countdown LED strip on lower front plinth
    bx(0.56, 0.12, 0.06, 0, 0.19, 0.20, INK),
    bx(0.46, 0.06, 0.05, 0, 0.19, 0.23, 0xff2942, 0, -1.85, 0, 2.4),
    // Twin angled rooftop cooling fins + Quantum Cutover Apex Spire
    chamferBox(0.24, 0.34, 0.18, -0.34, 1.48, -0.02, 0x1e2438, 0.03),
    chamferBox(0.24, 0.34, 0.18, 0.34, 1.48, -0.02, 0x1e2438, 0.03),
    cone(0.20, 0.36, 0, 1.54, 0, 0x1a2034, 4, 0, Math.PI / 4, 0),
    oct(0.11, 0.9, 1.6, 0.9, 0, 1.82, 0, 0x00f5d4, 0, 1.95, -3.0),
    // Dual counter-spinning orbital chrono rings + shards
    torus(0.82, 0.024, 0, 1.24, 0, 0xff2942, 6, 26, Math.PI / 2, 0, 0, 0, 1.45, -2.0),
    torus(0.66, 0.018, 0, 0.82, 0, 0x00f5d4, 6, 22, Math.PI / 2, 0, 0, 0, 1.4, -3.2),
    ...primeShards,
  ]), 0, 1.96, 0.52);

  // Phase II Overdrive Cage for boss_deadline_prime (amber ZERO-HOUR MERGE)
  const p2PrimeNodes = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const cx = Math.cos(a) * 0.98, cz = Math.sin(a) * 0.98;
    p2PrimeNodes.push(
      chamferBox(0.16, 0.16, 0.16, cx, 1.04 + (i % 2 ? 0.16 : -0.14), cz, 0xff9800, 0.02, 0, 1.9),
      oct(0.095, 1.0, 1.45, 1.0, cx, 1.04 + (i % 2 ? 0.32 : -0.30), cz, 0xffe082, 0, 2.0),
    );
  }
  const prime_p2 = merge([
    torus(0.98, 0.028, 0, 1.04, 0, 0xff9800, 6, 28, Math.PI / 2, 0.15, 0, 0, 1.85),
    torus(0.88, 0.020, 0, 0.56, 0, 0xffd23f, 6, 24, Math.PI / 2, -0.14, 0, 0, 1.75),
    ...p2PrimeNodes,
  ]);

  // Phase III Overdrive Cage for boss_deadline_prime (electric-cyan PROD MELTDOWN)
  const p3PrimeNodes = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const cx = Math.cos(a) * 1.12, cz = Math.sin(a) * 1.12;
    p3PrimeNodes.push(
      chamferBox(0.15, 0.28, 0.15, cx, 1.24, cz, 0x00f5d4, 0.02, 0, 1.95),
      oct(0.11, 0.95, 1.65, 0.95, cx, 1.48, cz, 0xffffff, 0, 2.0),
    );
  }
  const prime_p3 = merge([
    torus(1.12, 0.032, 0, 1.24, 0, 0x00f5d4, 6, 28, Math.PI / 2, -0.18, 0, 0, 1.95),
    torus(1.02, 0.024, 0, 0.66, 0, 0x7efce8, 6, 26, Math.PI / 2, 0.18, 0, 0, 1.85),
    torus(0.58, 0.022, 0, 1.76, 0, 0x00f5d4, 6, 22, Math.PI / 2, 0, 0, 0, 1.9),
    ...p3PrimeNodes,
  ]);

  // Squash splat left behind: flat green goo + black X (cleaned up after ~1.4 s)
  const splat = merge([
    ell(0.3, 1, 0.1, 1, 0, 0.02, 0, 0x3b8f2b), ell(0.14, 1, 0.1, 1, 0.26, 0.02, 0.1, 0x3b8f2b), ell(0.1, 1, 0.1, 1, -0.24, 0.02, -0.14, 0x3b8f2b),
    paint(new THREE.BoxGeometry(0.34, 0.03, 0.05).rotateY(0.78).translate(0, 0.06, 0), INK), paint(new THREE.BoxGeometry(0.34, 0.03, 0.05).rotateY(-0.78).translate(0, 0.06, 0), INK),
  ]);

  return {
    nul, lady, beetle, legacy, race, leak, memory, heis, nest, splat,
    boss_pm, boss_legacy, boss_deadline, boss_architect, architect_p2, boss_ci, ci_p2,
    boss_zero_day, zeroday_p2, boss_deadline_prime, prime_p2, prime_p3,
  };
}

/** kind string -> look. Checks sculpted boss IDs before generic substrings. */
function lookOf(kind) {
  const k = String(kind || '');
  if (k === 'boss_pm') return 'boss_pm';
  if (k === 'boss_legacy') return 'boss_legacy';
  if (k === 'boss_deadline') return 'boss_deadline';
  if (k === 'boss_deadline_prime') return 'boss_deadline_prime';
  if (k === 'boss_architect') return 'boss_architect';
  if (k === 'boss_ci') return 'boss_ci';
  if (k === 'boss_zero_day') return 'boss_zero_day';
  if (k === 'nest') return 'nest';
  if (/lady/.test(k)) return 'lady';
  if (/legacy/.test(k)) return 'legacy';
  if (/beetle/.test(k)) return 'beetle';
  if (/race/.test(k)) return 'race';
  if (/mem/.test(k)) return 'memory';
  if (/leak/.test(k)) return 'leak';
  if (/heis/.test(k)) return 'heis';
  return 'nul';
}

const SCALE = {
  nul: 1.25, lady: 1.2, beetle: 1.55, legacy: 1.8, race: 1.3, leak: 1.25, memory: 1.38, heis: 1.3, nest: 1.25,
  boss_pm: 1.75, boss_legacy: 1.95, boss_deadline: 1.85, boss_architect: 1.92, boss_ci: 1.92,
  boss_zero_day: 1.94, boss_deadline_prime: 2.02,
};

// =============================================================================
// Zero-Alloc Pooled 3D Story VFX Controller
// =============================================================================
const MAX_SPARKS = 96;
const MAX_RINGS = 16;
const MAX_TELEGRAPHS = 8;
const MAX_BOSS_AURAS = 4;

function createDonutTelegraphMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    toneMapped: false,
    uniforms: {
      uColor: { value: new THREE.Color(0xff9800) },
      uInner: { value: 0.55 },
      uProg: { value: 0.0 },
      uAlpha: { value: 0.85 },
      uTime: { value: 0.0 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv * 2.0 - 1.0;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uInner;
      uniform float uProg;
      uniform float uAlpha;
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        float r = length(vUv);
        if (r < uInner || r > 1.0) discard;
        float span = max(0.01, 1.0 - uInner);
        float rn = (r - uInner) / span;
        float edge = smoothstep(0.0, 0.07, rn) * (1.0 - smoothstep(0.92, 1.0, rn));
        float rim = (rn < 0.08 || rn > 0.92) ? 0.92 : 0.0;
        float fillFront = smoothstep(uProg + 0.04, uProg - 0.06, rn);
        float pulse = 0.78 + 0.22 * sin(uTime * 11.0 - rn * 8.0);
        float detFlash = smoothstep(0.85, 0.99, uProg) * (0.65 + 0.35 * sin(uTime * 46.0));
        float a = (0.16 * edge + 0.44 * fillFront * pulse + rim * 0.80 + detFlash * 0.42 * edge) * uAlpha;
        vec3 col = mix(uColor, vec3(1.0, 0.96, 0.86), clamp(rim * 0.45 + fillFront * 0.16 + detFlash * 0.72, 0.0, 1.0));
        gl_FragColor = vec4(col, clamp(a, 0.0, 0.98));
      }
    `,
  });
}

function makeSegmentedRingGeo(innerR, outerR, segs = 12, gapFrac = 0.26) {
  const parts = [];
  const step = (Math.PI * 2) / segs;
  const arc = step * (1 - gapFrac);
  for (let i = 0; i < segs; i++) {
    const g = new THREE.RingGeometry(innerR, outerR, 4, 1, i * step, arc);
    g.rotateX(-Math.PI / 2);
    parts.push(g);
  }
  const merged = merge(parts.map((g) => paint(g, 0xffffff)));
  for (let i = 0; i < parts.length; i++) parts[i].dispose();
  return merged;
}

/**
 * Pooled 3D combat, boss telegraph, Phase 2 aura, and pickup VFX controller.
 * Uses shared renderer VfxPool (`vfxPool.spawnEffect`) when available AND always
 * maintains fixed-size local Three.js pooled meshes with zero per-frame allocations.
 */
export function createStoryVfx({ scene, source, vfxPool = null, camera = null } = {}) {
  const vfxParent = resolveVfxRoot(scene);
  const root = new THREE.Group();
  root.name = 'story-vfx';
  if (vfxParent) vfxParent.add(root);

  let poolRef = vfxPool || null;
  let camRef = camera || null;
  let disposed = false;

  const recentHitAt = new Map();
  const recentKillAt = new Map();
  const _m4 = new THREE.Matrix4();
  const _p3 = new THREE.Vector3();
  const _s3 = new THREE.Vector3();
  const _q = new THREE.Quaternion();
  const _eul = new THREE.Euler();
  const _col = new THREE.Color();
  const _col2 = new THREE.Color();

  // ---------------------------------------------------------------------------
  // 1. Pooled Spark Bursts (InstancedMesh, zero allocations)
  // ---------------------------------------------------------------------------
  const sparkGeo = new THREE.OctahedronGeometry(0.09, 0);
  const sparkMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const sparkInst = new THREE.InstancedMesh(sparkGeo, sparkMat, MAX_SPARKS);
  sparkInst.frustumCulled = false;
  sparkInst.renderOrder = 6;
  sparkInst.count = 0;
  sparkInst.visible = false;
  sparkInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  sparkInst.setColorAt(0, _col.set(0xffffff));
  sparkInst.instanceColor.setUsage(THREE.DynamicDrawUsage);
  root.add(sparkInst);

  const spActive = new Uint8Array(MAX_SPARKS);
  const spX = new Float32Array(MAX_SPARKS);
  const spY = new Float32Array(MAX_SPARKS);
  const spZ = new Float32Array(MAX_SPARKS);
  const spVx = new Float32Array(MAX_SPARKS);
  const spVy = new Float32Array(MAX_SPARKS);
  const spVz = new Float32Array(MAX_SPARKS);
  const spAge = new Float32Array(MAX_SPARKS);
  const spLife = new Float32Array(MAX_SPARKS);
  const spScl = new Float32Array(MAX_SPARKS);
  const spGrav = new Float32Array(MAX_SPARKS);
  const spR = new Float32Array(MAX_SPARKS);
  const spG = new Float32Array(MAX_SPARKS);
  const spB = new Float32Array(MAX_SPARKS);
  let sparkCursor = 0;

  function emitLocalSparks(wx, wy, wz, count, colorHex, opts = null) {
    const o = opts || {};
    const spdMin = o.spdMin !== undefined ? o.spdMin : 1.6;
    const spdMax = o.spdMax !== undefined ? o.spdMax : 4.2;
    const upMin = o.upMin !== undefined ? o.upMin : 1.2;
    const upMax = o.upMax !== undefined ? o.upMax : 3.6;
    const lifeMin = o.lifeMin !== undefined ? o.lifeMin : 0.26;
    const lifeMax = o.lifeMax !== undefined ? o.lifeMax : 0.48;
    const sclMin = o.sclMin !== undefined ? o.sclMin : 0.7;
    const sclMax = o.sclMax !== undefined ? o.sclMax : 1.45;
    const grav = o.grav !== undefined ? o.grav : 6.8;
    const spread = o.spread !== undefined ? o.spread : 0.18;
    _col.set(colorHex != null ? colorHex : 0xffaa33);
    _col2.set(o.colorB != null ? o.colorB : 0xffffff);

    for (let i = 0; i < count; i++) {
      const idx = sparkCursor;
      sparkCursor = (sparkCursor + 1) % MAX_SPARKS;
      const a = Math.random() * Math.PI * 2;
      const spd = spdMin + Math.random() * (spdMax - spdMin);
      const r0 = Math.random() * spread;
      spActive[idx] = 1;
      spX[idx] = wx + Math.cos(a) * r0;
      spY[idx] = wy + (Math.random() - 0.3) * 0.2;
      spZ[idx] = wz + Math.sin(a) * r0;
      spVx[idx] = Math.cos(a) * spd;
      spVy[idx] = upMin + Math.random() * (upMax - upMin);
      spVz[idx] = Math.sin(a) * spd;
      spAge[idx] = 0;
      spLife[idx] = lifeMin + Math.random() * (lifeMax - lifeMin);
      spScl[idx] = sclMin + Math.random() * (sclMax - sclMin);
      spGrav[idx] = grav;
      const mix = Math.random() * 0.45;
      spR[idx] = _col.r * (1 - mix) + _col2.r * mix;
      spG[idx] = _col.g * (1 - mix) + _col2.g * mix;
      spB[idx] = _col.b * (1 - mix) + _col2.b * mix;
    }
  }

  // ---------------------------------------------------------------------------
  // 2. Pooled Expanding AoE Shock Rings
  // ---------------------------------------------------------------------------
  const shockRingGeo = new THREE.RingGeometry(0.76, 1.0, 36).rotateX(-Math.PI / 2);
  const shockRings = [];
  for (let i = 0; i < MAX_RINGS; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    const mesh = new THREE.Mesh(shockRingGeo, mat);
    mesh.visible = false;
    mesh.frustumCulled = false;
    mesh.renderOrder = 5;
    root.add(mesh);
    shockRings.push({ mesh, mat, active: false, age: 0, dur: 0.45, r0: 0.2, r1: 1.5, op: 0.85 });
  }
  let ringCursor = 0;

  function emitLocalRing(wx, wz, r0, r1, dur, colorHex, op = 0.85, y = 0.08) {
    let slot = null;
    for (let i = 0; i < MAX_RINGS; i++) {
      if (!shockRings[i].active) { slot = shockRings[i]; break; }
    }
    if (!slot) {
      slot = shockRings[ringCursor];
      ringCursor = (ringCursor + 1) % MAX_RINGS;
    }
    slot.active = true;
    slot.age = 0;
    slot.dur = Math.max(0.12, dur || 0.42);
    slot.r0 = r0;
    slot.r1 = r1;
    slot.op = op;
    slot.mat.color.set(colorHex != null ? colorHex : 0xff6b6b);
    slot.mat.opacity = op;
    slot.mesh.position.set(wx, y, wz);
    slot.mesh.scale.setScalar(Math.max(0.05, r0));
    slot.mesh.visible = true;
  }

  // ---------------------------------------------------------------------------
  // 3. Pooled Boss Telegraph Slam Zones (circle / line / donut)
  // ---------------------------------------------------------------------------
  const teleCircleRingGeo = new THREE.RingGeometry(0.93, 1.0, 44).rotateX(-Math.PI / 2);
  const teleCircleDiscGeo = new THREE.CircleGeometry(1.0, 44).rotateX(-Math.PI / 2);
  const telePlaneGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const teleDonutGeo = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);

  const telegraphs = [];
  for (let i = 0; i < MAX_TELEGRAPHS; i++) {
    const group = new THREE.Group();
    group.visible = false;
    root.add(group);

    // Circle sub-meshes
    const cBorderMat = new THREE.MeshBasicMaterial({ color: 0xff9800, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
    const cBaseMat = new THREE.MeshBasicMaterial({ color: 0xff9800, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
    const cFillMat = new THREE.MeshBasicMaterial({ color: 0xff9800, transparent: true, opacity: 0.34, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
    const cBorder = new THREE.Mesh(teleCircleRingGeo, cBorderMat);
    const cBase = new THREE.Mesh(teleCircleDiscGeo, cBaseMat);
    const cFill = new THREE.Mesh(teleCircleDiscGeo, cFillMat);
    cBorder.renderOrder = 4; cBase.renderOrder = 3; cFill.renderOrder = 4;
    cBorder.position.y = 0.065; cBase.position.y = 0.055; cFill.position.y = 0.06;
    group.add(cBorder, cBase, cFill);

    // Line sub-meshes
    const lBaseMat = new THREE.MeshBasicMaterial({ color: 0xff3b3b, transparent: true, opacity: 0.20, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
    const lFillMat = new THREE.MeshBasicMaterial({ color: 0xff3b3b, transparent: true, opacity: 0.44, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
    const lRailMat = new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
    const lBase = new THREE.Mesh(telePlaneGeo, lBaseMat);
    const lFill = new THREE.Mesh(telePlaneGeo, lFillMat);
    const lRailL = new THREE.Mesh(telePlaneGeo, lRailMat);
    const lRailR = new THREE.Mesh(telePlaneGeo, lRailMat);
    lBase.renderOrder = 3; lFill.renderOrder = 4; lRailL.renderOrder = 4; lRailR.renderOrder = 4;
    lBase.position.y = 0.055; lFill.position.y = 0.062; lRailL.position.y = 0.068; lRailR.position.y = 0.068;
    group.add(lBase, lFill, lRailL, lRailR);

    // Donut shader mesh
    const dMat = createDonutTelegraphMaterial();
    const dMesh = new THREE.Mesh(teleDonutGeo, dMat);
    dMesh.renderOrder = 4;
    dMesh.position.y = 0.062;
    group.add(dMesh);

    telegraphs.push({
      active: false,
      bossId: '',
      shape: 'circle',
      age: 0,
      dur: 0.95,
      r: 2.0,
      rInner: 1.0,
      len: 5.0,
      w: 1.1,
      group,
      cBorder, cBase, cFill, cBorderMat, cBaseMat, cFillMat,
      lBase, lFill, lRailL, lRailR, lBaseMat, lFillMat, lRailMat,
      dMesh, dMat,
    });
  }
  let teleCursor = 0;

  function hideTelegraphSlot(s) {
    s.active = false;
    s.bossId = '';
    s.group.visible = false;
  }

  function spawnTelegraph(m) {
    if (disposed || !m) return;
    let slot = null;
    for (let i = 0; i < MAX_TELEGRAPHS; i++) {
      if (!telegraphs[i].active) { slot = telegraphs[i]; break; }
    }
    if (!slot) {
      slot = telegraphs[teleCursor];
      teleCursor = (teleCursor + 1) % MAX_TELEGRAPHS;
    }

    const shape = m.shape === 'line' || m.shape === 'donut' ? m.shape : 'circle';
    const colHex = m.color != null ? m.color : (BOSS_ACCENT[m.kind] || 0xff9800);
    const dur = Math.max(0.2, ((Number(m.delayMs) || 950) / 1000));
    const sx = (Number.isFinite(m.tx) && shape !== 'line' ? m.tx : m.x) || 0;
    const sy = (Number.isFinite(m.ty) && shape !== 'line' ? m.ty : m.y) || 0;

    slot.active = true;
    slot.bossId = String(m.id || '');
    slot.shape = shape;
    slot.age = 0;
    slot.dur = dur;
    slot.group.visible = true;
    slot.group.rotation.set(0, 0, 0);

    const isC = shape === 'circle';
    const isL = shape === 'line';
    const isD = shape === 'donut';
    slot.cBorder.visible = isC;
    slot.cBase.visible = isC;
    slot.cFill.visible = isC;
    slot.lBase.visible = isL;
    slot.lFill.visible = isL;
    slot.lRailL.visible = isL;
    slot.lRailR.visible = isL;
    slot.dMesh.visible = isD;

    if (isC) {
      const rW = Math.max(0.5, (Number(m.r) || 190) * S);
      slot.r = rW;
      slot.baseColor = colHex;
      slot.group.position.set(sx * S, 0, sy * S);
      slot.cBorderMat.color.set(colHex);
      slot.cBaseMat.color.set(colHex);
      slot.cFillMat.color.set(colHex);
      slot.cBorder.scale.setScalar(rW);
      slot.cBase.scale.setScalar(rW);
      slot.cFill.scale.setScalar(0.05);
    } else if (isL) {
      const ox = (Number(m.x) || 0) * S;
      const oz = (Number(m.y) || 0) * S;
      const tx = (Number.isFinite(m.tx) ? m.tx : (Number(m.x) || 0) + 200) * S;
      const tz = (Number.isFinite(m.ty) ? m.ty : (Number(m.y) || 0)) * S;
      const ang = Math.atan2(tx - ox, tz - oz);
      const lenW = Math.max(1.0, (Number(m.len) || 520) * S);
      const wW = Math.max(0.4, (Number(m.w) || 110) * S);
      slot.len = lenW;
      slot.w = wW;
      slot.baseColor = colHex;
      slot.group.position.set(ox, 0, oz);
      slot.group.rotation.y = ang;
      slot.lBaseMat.color.set(colHex);
      slot.lFillMat.color.set(colHex);
      slot.lRailMat.color.set(colHex).lerp(_col2.set(0xffffff), 0.35);
      slot.lBase.scale.set(wW, 1, lenW);
      slot.lBase.position.set(0, 0.055, lenW * 0.5);
      slot.lFill.scale.set(wW * 0.92, 1, 0.05);
      slot.lFill.position.set(0, 0.062, 0.025);
      slot.lRailL.scale.set(0.06, 1, lenW);
      slot.lRailL.position.set(-wW * 0.5, 0.068, lenW * 0.5);
      slot.lRailR.scale.set(0.06, 1, lenW);
      slot.lRailR.position.set(wW * 0.5, 0.068, lenW * 0.5);
    } else {
      const rW = Math.max(0.8, (Number(m.r) || 370) * S);
      const rIn = Math.max(0.2, Math.min(rW * 0.9, (Number(m.rInner) || 210) * S));
      slot.r = rW;
      slot.rInner = rIn;
      slot.group.position.set(sx * S, 0, sy * S);
      slot.dMesh.scale.setScalar(rW);
      slot.dMat.uniforms.uColor.value.set(colHex);
      slot.dMat.uniforms.uInner.value = rIn / rW;
      slot.dMat.uniforms.uProg.value = 0;
      slot.dMat.uniforms.uAlpha.value = 0.85;
    }
  }

  function clearTelegraphsForBoss(bossId, shape = '') {
    const id = String(bossId || '');
    for (let i = 0; i < MAX_TELEGRAPHS; i++) {
      const s = telegraphs[i];
      if (!s.active) continue;
      if (id && s.bossId === id && (!shape || s.shape === shape)) {
        hideTelegraphSlot(s);
      }
    }
  }

  // ---------------------------------------------------------------------------
  // 4. Pooled Phase 2 Spinning Ground Aura Rings (tracks Phase 2 bosses)
  // ---------------------------------------------------------------------------
  const auraSegGeo = makeSegmentedRingGeo(0.88, 1.06, 10, 0.30);
  const auraTorusGeo = new THREE.TorusGeometry(0.84, 0.042, 6, 32).rotateX(Math.PI / 2);
  const auraRimGeo = new THREE.CylinderGeometry(0.95, 1.04, 0.42, 24, 1, true);
  const bossAuras = [];
  for (let i = 0; i < MAX_BOSS_AURAS; i++) {
    const group = new THREE.Group();
    group.visible = false;
    root.add(group);
    const segMat = new THREE.MeshBasicMaterial({ color: 0xff9800, transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
    const torMat = new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.65, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    const rimMat = new THREE.MeshBasicMaterial({ color: 0xff9800, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
    const segMesh = new THREE.Mesh(auraSegGeo, segMat);
    segMesh.position.y = 0.065; segMesh.renderOrder = 4;
    const torMesh = new THREE.Mesh(auraTorusGeo, torMat);
    torMesh.position.y = 0.09; torMesh.renderOrder = 4;
    const rimMesh = new THREE.Mesh(auraRimGeo, rimMat);
    rimMesh.position.y = 0.24; rimMesh.renderOrder = 4;
    group.add(segMesh, torMesh, rimMesh);
    bossAuras.push({
      active: false, bossId: '', color: 0xff9800, radius: 1.55, lastSeenAt: 0,
      group, segMesh, torMesh, rimMesh, segMat, torMat, rimMat,
    });
  }

  function acquireBossAura(bossId, colorHex, radiusW) {
    const id = String(bossId || '');
    if (!id) return null;
    for (let i = 0; i < MAX_BOSS_AURAS; i++) {
      if (bossAuras[i].active && bossAuras[i].bossId === id) return bossAuras[i];
    }
    for (let i = 0; i < MAX_BOSS_AURAS; i++) {
      if (!bossAuras[i].active) {
        const a = bossAuras[i];
        a.active = true;
        a.bossId = id;
        a.color = colorHex != null ? colorHex : 0xff9800;
        a.radius = radiusW || 1.55;
        a.lastSeenAt = performance.now();
        a.segMat.color.set(a.color);
        a.torMat.color.set(a.color).lerp(_col2.set(0xffffff), 0.35);
        a.rimMat.color.set(a.color);
        a.group.visible = true;
        return a;
      }
    }
    return null;
  }

  function clearBossAura(bossId) {
    const id = String(bossId || '');
    for (let i = 0; i < MAX_BOSS_AURAS; i++) {
      if (bossAuras[i].active && bossAuras[i].bossId === id) {
        bossAuras[i].active = false;
        bossAuras[i].bossId = '';
        bossAuras[i].group.visible = false;
      }
    }
  }

  function syncBossPhase2(bossId, look, wx, wz, phaseOrActive) {
    if (disposed) return;
    const phase = typeof phaseOrActive === 'number' ? phaseOrActive : (phaseOrActive ? 2 : 1);
    if (phase < 2) { clearBossAura(bossId); return; }
    let col = BOSS_ACCENT[look] || 0xff9800;
    if (look === 'boss_ci') col = 0xffd23f;
    else if (look === 'boss_zero_day') col = 0xe879f9;
    else if (look === 'boss_deadline_prime') col = phase >= 3 ? 0x00f5d4 : 0xff9800;
    const rad = look === 'boss_deadline_prime'
      ? (phase >= 3 ? 2.18 : 1.96)
      : ((look === 'boss_legacy' || look === 'boss_architect' || look === 'boss_ci' || look === 'boss_zero_day')
        ? 1.88
        : (look === 'boss_deadline' ? 1.75 : 1.55));
    const a = acquireBossAura(bossId, col, rad);
    if (a) {
      if (a.color !== col) {
        a.color = col;
        a.segMat.color.set(col);
        a.torMat.color.set(col).lerp(_col2.set(0xffffff), 0.35);
        a.rimMat.color.set(col);
      }
      a.radius = rad;
      a.group.position.set(wx, 0, wz);
      a.lastSeenAt = performance.now();
    }
  }

  function shakeCamera(amount) {
    const camApi = camRef && camRef.userData && camRef.userData.cam;
    if (camApi && typeof camApi.addTrauma === 'function') {
      camApi.addTrauma(amount);
    }
  }

  function resolveStoryClock() {
    if (typeof window === 'undefined' || !window.__three) return null;
    const clk = window.__three.clock || (window.__three.renderer && window.__three.renderer.clock) || null;
    return clk && typeof clk.triggerHitstop === 'function' ? clk : null;
  }

  function triggerStoryHitstop(ms) {
    const clk = resolveStoryClock();
    if (clk && ms > 0) clk.triggerHitstop(ms);
  }

  // ---------------------------------------------------------------------------
  // 5. High-Level Effect Triggers (VfxPool + Local Pooled Fallbacks)
  // ---------------------------------------------------------------------------
  function spawnHit(simX, simY, opts = null) {
    if (disposed || !Number.isFinite(simX) || !Number.isFinite(simY)) return;
    const o = opts || {};
    const now = performance.now();
    const uid = o.unitId || '';
    if (uid && !o.fromEvent) {
      const prev = recentHitAt.get(uid) || 0;
      if (now - prev < 85) return;
    }
    if (uid) recentHitAt.set(uid, now);

    const wx = simX * S;
    const wz = simY * S;
    const isBoss = !!o.isBoss;
    const col = o.color != null ? o.color : (isBoss ? 0xffd23f : 0xff7a3c);
    const count = isBoss ? 11 : 7;

    emitLocalSparks(wx, isBoss ? 0.85 : 0.45, wz, count, col, {
      colorB: isBoss ? 0xffffff : 0xffd23f,
      spdMin: isBoss ? 2.2 : 1.5,
      spdMax: isBoss ? 5.2 : 3.8,
      upMin: 1.4,
      upMax: isBoss ? 4.4 : 3.2,
      lifeMin: 0.22,
      lifeMax: 0.44,
      sclMin: isBoss ? 0.85 : 0.65,
      sclMax: isBoss ? 1.45 : 1.15,
    });

    if (poolRef && typeof poolRef.spawnEffect === 'function') {
      try {
        poolRef.spawnEffect({
          dur: 0.46,
          onInit(ctx) {
            ctx.burstInstanced('glint', {
              origin: { x: wx, y: isBoss ? 0.85 : 0.45, z: wz },
              count: isBoss ? 12 : 8,
              speedMin: 1.8,
              speedMax: isBoss ? 5.4 : 4.0,
              upMin: 1.0,
              upMax: 3.8,
              life: 0.42,
              scaleMin: 0.14,
              scaleMax: isBoss ? 0.34 : 0.26,
              colorA: '#ffffff',
              colorB: col,
              hdr: isBoss ? 2.3 : 1.9,
            });
          },
        });
      } catch (_) { /* local pool already rendered */ }
    }
  }

  function spawnDeathRing(simX, simY, opts = null) {
    if (disposed || !Number.isFinite(simX) || !Number.isFinite(simY)) return;
    const o = opts || {};
    const now = performance.now();
    const uid = o.unitId || '';
    if (uid && !o.fromEvent) {
      const prev = recentKillAt.get(uid) || 0;
      if (now - prev < 260) return;
    }
    if (uid) recentKillAt.set(uid, now);

    const wx = simX * S;
    const wz = simY * S;
    const isBoss = !!o.isBoss;
    const isNest = !!o.isNest;
    const big = isBoss || isNest;
    const col = o.color != null ? o.color : (isBoss ? 0xffd23f : (isNest ? 0xb084ff : 0x7ed957));
    const maxR = o.radius != null ? o.radius : (isBoss ? 3.8 : (isNest ? 3.2 : 1.35));

    emitLocalRing(wx, wz, 0.22, maxR, big ? 0.62 : 0.38, col, big ? 0.92 : 0.78, 0.09);
    if (big) {
      emitLocalRing(wx, wz, 0.12, maxR * 0.68, 0.46, 0xffffff, 0.75, 0.12);
    }
    emitLocalSparks(wx, big ? 0.75 : 0.35, wz, big ? 20 : 10, col, {
      colorB: 0xffffff,
      spdMin: big ? 2.6 : 1.8,
      spdMax: big ? 6.8 : 4.4,
      upMin: big ? 2.2 : 1.4,
      upMax: big ? 6.2 : 3.6,
      lifeMin: 0.32,
      lifeMax: big ? 0.72 : 0.48,
      sclMin: big ? 1.0 : 0.7,
      sclMax: big ? 1.85 : 1.25,
    });

    if (isBoss) {
      shakeCamera(0.55);
      triggerStoryHitstop(60);
    } else if (isNest) {
      shakeCamera(0.38);
      triggerStoryHitstop(42);
    }

    if (poolRef && typeof poolRef.spawnEffect === 'function') {
      try {
        poolRef.spawnEffect({
          dur: big ? 0.85 : 0.52,
          onInit(ctx) {
            ctx.data.ring = ctx.mesh('ribbon', 'polarRing', {
              outer: col,
              mid: col,
              hot: '#ffffff',
              hdrBoost: big ? 2.2 : 1.65,
              opacity: 0.9,
            });
            if (ctx.data.ring) ctx.data.ring.setPos(wx, 0.1, wz).setScale(0.25);
            ctx.burstInstanced('shard', {
              origin: { x: wx, y: big ? 0.7 : 0.35, z: wz },
              count: big ? 18 : 8,
              speedMin: 2.2,
              speedMax: big ? 7.0 : 4.5,
              upMin: 1.6,
              upMax: big ? 5.6 : 3.5,
              life: big ? 0.75 : 0.45,
              scaleMin: 0.14,
              scaleMax: big ? 0.42 : 0.26,
              colorA: col,
              colorB: '#ffffff',
              hdr: big ? 2.1 : 1.6,
            });
          },
          onUpdate(t, _dt, _beats, ctx) {
            const ring = ctx.data.ring;
            if (!ring) return;
            const u = Math.min(1, t / (big ? 0.72 : 0.45));
            const ease = 1 - (1 - u) * (1 - u);
            ring.setScale(0.25 + maxR * ease);
            ring.setOpacity((1 - u) * 0.9);
            ring.setTime(t);
          },
        });
      } catch (_) { /* local pool already rendered */ }
    }
  }

  function detonateSlam(m) {
    if (disposed || !m) return;
    clearTelegraphsForBoss(m.id, m.shape || '');
    const shape = m.shape === 'line' || m.shape === 'donut' ? m.shape : 'circle';
    const col = m.color != null ? m.color : (BOSS_ACCENT[m.kind] || 0xff9800);

    let wx = (Number(m.tx !== undefined && shape !== 'line' ? m.tx : m.x) || 0) * S;
    let wz = (Number(m.ty !== undefined && shape !== 'line' ? m.ty : m.y) || 0) * S;
    let radW = Math.max(1.2, (Number(m.r) || 220) * S);

    if (shape === 'line') {
      const ox = (Number(m.x) || 0) * S;
      const oz = (Number(m.y) || 0) * S;
      const tx = (Number.isFinite(m.tx) ? m.tx : (Number(m.x) || 0) + 200) * S;
      const tz = (Number.isFinite(m.ty) ? m.ty : (Number(m.y) || 0)) * S;
      const lenW = Math.max(1.2, (Number(m.len) || 520) * S);
      const dx = tx - ox, dz = tz - oz, d = Math.hypot(dx, dz) || 1;
      const nx = dx / d, nz = dz / d;
      for (let step = 0; step < 4; step++) {
        const frac = (step + 0.5) / 4;
        const px = ox + nx * lenW * frac;
        const pz = oz + nz * lenW * frac;
        emitLocalRing(px, pz, 0.2, 1.25, 0.46, col, 0.85, 0.09);
        emitLocalSparks(px, 0.35, pz, 7, col, { colorB: 0xffffff, spdMin: 1.8, spdMax: 4.5, upMin: 2.0, upMax: 5.2 });
      }
      wx = ox + nx * lenW * 0.5;
      wz = oz + nz * lenW * 0.5;
      radW = Math.max(1.4, (Number(m.w) || 110) * S * 1.4);
    } else if (shape === 'donut') {
      const rIn = Math.max(0.4, (Number(m.rInner) || 210) * S);
      emitLocalRing(wx, wz, rIn, radW, 0.54, col, 0.95, 0.1);
      emitLocalRing(wx, wz, rIn * 0.96, radW * 1.06, 0.42, 0xffffff, 0.7, 0.12);
      const midR = (rIn + radW) * 0.5;
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        emitLocalSparks(wx + Math.cos(a) * midR, 0.3, wz + Math.sin(a) * midR, 3, col, { colorB: 0xffffff, upMin: 2.2, upMax: 5.0 });
      }
    } else {
      emitLocalRing(wx, wz, 0.25, radW, 0.52, col, 0.95, 0.1);
      emitLocalRing(wx, wz, 0.15, radW * 0.72, 0.36, 0xffffff, 0.75, 0.12);
      emitLocalSparks(wx, 0.35, wz, 18, col, { colorB: 0xffffff, spdMin: 2.4, spdMax: 6.4, upMin: 2.2, upMax: 5.8, sclMin: 0.95, sclMax: 1.65 });
    }

    shakeCamera(0.32);
    triggerStoryHitstop(38);

    if (poolRef && typeof poolRef.spawnEffect === 'function') {
      try {
        poolRef.spawnEffect({
          dur: 0.72,
          onInit(ctx) {
            ctx.data.dome = ctx.mesh('dome', 'domeHalf', {
              base: col,
              rim: col,
              hot: '#ffffff',
              additive: true,
              hdrBoost: 2.0,
            });
            if (ctx.data.dome) ctx.data.dome.setPos(wx, 0.04, wz).setScale(0.3);
            ctx.data.ring = ctx.mesh('ribbon', 'polarRing', {
              outer: col,
              mid: col,
              hot: '#ffffff',
              hdrBoost: 2.2,
            });
            if (ctx.data.ring) ctx.data.ring.setPos(wx, 0.1, wz).setScale(0.3);
            ctx.burstInstanced('debris', {
              origin: { x: wx, y: 0.25, z: wz },
              count: 14,
              speedMin: 2.0,
              speedMax: 5.6,
              upMin: 2.6,
              upMax: 6.4,
              life: 0.65,
              scaleMin: 0.14,
              scaleMax: 0.34,
              colorA: col,
              colorB: '#ffd23f',
              hdr: 1.7,
            });
            ctx.burstInstanced('glint', {
              origin: { x: wx, y: 0.4, z: wz },
              count: 14,
              speedMin: 2.6,
              speedMax: 6.8,
              upMin: 1.4,
              upMax: 4.8,
              life: 0.55,
              colorA: '#ffffff',
              colorB: col,
              hdr: 2.3,
            });
          },
          onUpdate(t, _dt, _beats, ctx) {
            const u = Math.min(1, t / 0.6);
            const ease = 1 - (1 - u) * (1 - u);
            if (ctx.data.dome) {
              ctx.data.dome.setScale(0.3 + radW * 0.85 * ease, 0.25 + radW * 0.45 * ease, 0.3 + radW * 0.85 * ease);
              ctx.data.dome.setOpacity((1 - u) * 0.78);
              ctx.data.dome.setTime(t);
            }
            if (ctx.data.ring) {
              ctx.data.ring.setScale(0.3 + radW * 1.05 * ease);
              ctx.data.ring.setOpacity((1 - u) * 0.92);
              ctx.data.ring.setTime(t);
            }
          },
        });
      } catch (_) { /* local pool already rendered */ }
    }
  }

  function triggerBossPhase(m) {
    if (disposed || !m) return;
    const wx = (Number(m.x) || 0) * S;
    const wz = (Number(m.y) || 0) * S;
    const col = m.color != null ? m.color : (BOSS_ACCENT[m.kind] || 0xff9800);
    const look = lookOf(m.kind);
    syncBossPhase2(m.id, look, wx, wz, true);

    emitLocalRing(wx, wz, 0.3, 4.2, 0.72, col, 0.95, 0.11);
    emitLocalRing(wx, wz, 0.2, 2.8, 0.50, 0xffffff, 0.85, 0.14);
    emitLocalSparks(wx, 0.65, wz, 24, col, {
      colorB: 0xffffff, spdMin: 3.0, spdMax: 7.4, upMin: 2.5, upMax: 6.8, lifeMin: 0.4, lifeMax: 0.85, sclMin: 1.0, sclMax: 1.8,
    });
    shakeCamera(0.38);
    triggerStoryHitstop(48);

    if (poolRef && typeof poolRef.spawnEffect === 'function') {
      try {
        poolRef.spawnEffect({
          dur: 1.05,
          onInit(ctx) {
            ctx.data.vortex = ctx.mesh('vortex', 'polarRing', {
              outer: col,
              mid: col,
              inner: '#ffd23f',
              hot: '#ffffff',
              additive: true,
              spinSpeed: 3.4,
              hdrBoost: 2.1,
            });
            if (ctx.data.vortex) ctx.data.vortex.setPos(wx, 0.08, wz).setScale(0.4);
            ctx.burstInstanced('glint', {
              origin: { x: wx, y: 0.7, z: wz },
              count: 20,
              speedMin: 2.8,
              speedMax: 7.2,
              upMin: 1.8,
              upMax: 5.5,
              life: 0.85,
              colorA: '#ffffff',
              colorB: col,
              hdr: 2.4,
            });
          },
          onUpdate(t, _dt, _beats, ctx) {
            const v = ctx.data.vortex;
            if (!v) return;
            const u = Math.min(1, t / 0.95);
            const ease = 1 - (1 - u) * (1 - u);
            v.setScale(0.4 + 3.4 * ease);
            v.setOpacity((1 - u) * 0.9);
            v.setTime(t);
          },
        });
      } catch (_) { /* local pool already rendered */ }
    }
  }

  function spawnPickupBurst(simX, simY, kind) {
    if (disposed || !Number.isFinite(simX) || !Number.isFinite(simY)) return;
    const wx = simX * S;
    const wz = simY * S;
    const col = PICKUP_COLOR[kind] || 0xffd23f;
    emitLocalRing(wx, wz, 0.16, 1.35, 0.42, col, 0.85, 0.08);
    emitLocalSparks(wx, 0.4, wz, 12, col, {
      colorB: 0xffffff, spdMin: 0.8, spdMax: 2.4, upMin: 2.4, upMax: 4.8, grav: 2.5, lifeMin: 0.34, lifeMax: 0.62,
    });
    if (poolRef && typeof poolRef.spawnEffect === 'function') {
      try {
        poolRef.spawnEffect({
          dur: 0.62,
          onInit(ctx) {
            ctx.burstInstanced('glint', {
              origin: { x: wx, y: 0.4, z: wz },
              count: 12,
              speedMin: 0.8,
              speedMax: 2.6,
              upMin: 2.2,
              upMax: 4.8,
              gravity: 2.2,
              life: 0.58,
              scaleMin: 0.14,
              scaleMax: 0.30,
              colorA: '#ffffff',
              colorB: col,
              hdr: 2.2,
            });
          },
        });
      } catch (_) { /* local pool already rendered */ }
    }
  }

  // Subscribe to StorySim 'story' events (Wave 1 & Wave 2 compatible)
  const offStory = source && typeof source.on === 'function' ? source.on('story', (m) => {
    if (disposed || !m) return;
    switch (m.k) {
      case 'combatHit':
        if (m.kill) {
          spawnDeathRing(m.x, m.y, { unitId: m.id, color: m.color, isBoss: !!m.isBoss, fromEvent: true });
        } else {
          spawnHit(m.x, m.y, { unitId: m.id, color: m.color, isBoss: !!m.isBoss, fromEvent: true });
        }
        break;
      case 'bossTelegraph':
        spawnTelegraph(m);
        break;
      case 'bossSlam':
        detonateSlam(m);
        break;
      case 'bossPhase':
        triggerBossPhase(m);
        break;
      case 'bossDown':
        clearTelegraphsForBoss(m.id);
        clearBossAura(m.id);
        spawnDeathRing(m.x, m.y, { unitId: m.id, color: BOSS_ACCENT[m.kind] || 0xffd23f, isBoss: true, fromEvent: true });
        break;
      case 'pickup': {
        let px = m.x, py = m.y, pkKey = m.key || '';
        if (!Number.isFinite(px) || !Number.isFinite(py) || (m.kind === 'keycard' && !pkKey)) {
          const arr = source.sim && source.sim.story && source.sim.story.pickups;
          if (arr) {
            for (let i = 0; i < arr.length; i++) {
              if (arr[i].id === m.id) {
                if (!Number.isFinite(px)) px = arr[i].x;
                if (!Number.isFinite(py)) py = arr[i].y;
                if (!pkKey && arr[i].key) pkKey = arr[i].key;
                break;
              }
            }
          }
        }
        const pkVis = m.kind === 'keycard' && (pkKey === 'red' || pkKey === 'gold' || pkKey === 'purple' || pkKey === 'cyan') ? `keycard_${pkKey}` : m.kind;
        if (Number.isFinite(px) && Number.isFinite(py)) spawnPickupBurst(px, py, pkVis);
        break;
      }
      default:
        break;
    }
  }) : null;

  function update(dtSec = 0.016, tSec = 0) {
    if (disposed) return;
    let dt = Math.min(0.1, Math.max(0, dtSec || 0));
    const clk = resolveStoryClock();
    if (clk && Number.isFinite(clk.vfxDt) && clk.vfxScale < 0.999) {
      dt = Math.min(dt, Math.max(0, clk.vfxDt));
    }

    // 1. Update local spark InstancedMesh
    let liveSparks = 0;
    for (let i = 0; i < MAX_SPARKS; i++) {
      if (!spActive[i]) continue;
      spAge[i] += dt;
      if (spAge[i] >= spLife[i]) {
        spActive[i] = 0;
        continue;
      }
      spVy[i] -= spGrav[i] * dt;
      spX[i] += spVx[i] * dt;
      spY[i] = Math.max(0.04, spY[i] + spVy[i] * dt);
      spZ[i] += spVz[i] * dt;
      const u = spAge[i] / spLife[i];
      const sc = spScl[i] * (1 - u * u);
      _p3.set(spX[i], spY[i], spZ[i]);
      _eul.set(spAge[i] * 8 + i, spAge[i] * 11 + i, 0);
      _q.setFromEuler(_eul);
      _s3.set(sc * 0.7, sc * 1.45, sc * 0.7);
      _m4.compose(_p3, _q, _s3);
      sparkInst.setMatrixAt(liveSparks, _m4);
      const fade = 1.0 - 0.35 * u;
      _col.setRGB(spR[i] * fade, spG[i] * fade, spB[i] * fade);
      sparkInst.setColorAt(liveSparks, _col);
      liveSparks++;
    }
    sparkInst.count = liveSparks;
    sparkInst.visible = liveSparks > 0;
    if (liveSparks > 0) {
      sparkInst.instanceMatrix.needsUpdate = true;
      if (sparkInst.instanceColor) sparkInst.instanceColor.needsUpdate = true;
    }

    // 2. Update local shock rings
    for (let i = 0; i < MAX_RINGS; i++) {
      const r = shockRings[i];
      if (!r.active) continue;
      r.age += dt;
      if (r.age >= r.dur) {
        r.active = false;
        r.mesh.visible = false;
        continue;
      }
      const u = r.age / r.dur;
      const ease = 1 - (1 - u) * (1 - u);
      r.mesh.scale.setScalar(r.r0 + (r.r1 - r.r0) * ease);
      r.mat.opacity = r.op * (1 - u);
    }

    // 3. Update boss telegraphs
    for (let i = 0; i < MAX_TELEGRAPHS; i++) {
      const s = telegraphs[i];
      if (!s.active) continue;
      s.age += dt;
      if (s.age >= s.dur + 0.35) {
        hideTelegraphSlot(s);
        continue;
      }
      const u = Math.min(1, s.age / s.dur);
      const pulse = 0.8 + 0.2 * Math.sin(tSec * 14);
      const detFlash = u > 0.85 ? ((u - 0.85) / 0.15) * (0.62 + 0.38 * Math.sin(tSec * 46)) : 0;
      if (s.shape === 'circle') {
        s.cFill.scale.setScalar(Math.max(0.05, s.r * u));
        s.cFillMat.opacity = Math.min(0.88, (0.20 + 0.38 * u) * pulse + detFlash * 0.32);
        s.cBorderMat.opacity = Math.min(1.0, 0.70 + 0.30 * pulse + detFlash * 0.25);
        if (s.baseColor != null) {
          s.cBorderMat.color.set(s.baseColor).lerp(_col2.set(0xfff6d6), detFlash * 0.85);
          s.cFillMat.color.set(s.baseColor).lerp(_col2.set(0xffffff), detFlash * 0.55);
        }
      } else if (s.shape === 'line') {
        const curLen = Math.max(0.08, s.len * u);
        s.lFill.scale.set(s.w * 0.92, 1, curLen);
        s.lFill.position.set(0, 0.062, curLen * 0.5);
        s.lFillMat.opacity = Math.min(0.92, (0.24 + 0.40 * u) * pulse + detFlash * 0.34);
        s.lRailMat.opacity = Math.min(1.0, 0.68 + 0.32 * pulse + detFlash * 0.28);
        if (s.baseColor != null) {
          s.lRailMat.color.set(s.baseColor).lerp(_col2.set(0xffffff), 0.35 + detFlash * 0.62);
          s.lFillMat.color.set(s.baseColor).lerp(_col2.set(0xfff6d6), detFlash * 0.50);
        }
      } else {
        s.dMat.uniforms.uProg.value = u;
        s.dMat.uniforms.uTime.value = tSec;
        s.dMat.uniforms.uAlpha.value = Math.min(1.0, 0.88 + detFlash * 0.12);
      }
    }

    // 4. Update Phase 2 spinning boss ground auras
    const now = performance.now();
    for (let i = 0; i < MAX_BOSS_AURAS; i++) {
      const a = bossAuras[i];
      if (!a.active) continue;
      // Auto-release if boss stopped syncing (died or vanished)
      if (now - a.lastSeenAt > 600) {
        const st = source && source.state ? source.state() : null;
        const u = st && st.units && st.units.get ? st.units.get(a.bossId) : null;
        if (!u || u.alive === false) {
          a.active = false;
          a.bossId = '';
          a.group.visible = false;
          continue;
        }
        a.group.position.set(u.x * S, 0, u.y * S);
      }
      const breathe = 1.0 + 0.07 * Math.sin(tSec * 6.5 + i);
      a.group.scale.setScalar(a.radius * breathe);
      a.segMesh.rotation.y = tSec * 1.9;
      a.torMesh.rotation.z = -tSec * 2.4;
      a.rimMesh.rotation.y = -tSec * 1.3;
      a.segMat.opacity = 0.56 + 0.24 * Math.sin(tSec * 8 + i);
      a.torMat.opacity = 0.48 + 0.24 * Math.cos(tSec * 7 + i);
      a.rimMat.opacity = 0.16 + 0.10 * Math.sin(tSec * 6 + i);
    }
  }

  return {
    update,
    setVfxPool(pool) { poolRef = pool || null; },
    setCamera(cam) { camRef = cam || null; },
    spawnHit,
    spawnDeathRing,
    spawnPickupBurst,
    spawnTelegraph,
    detonateSlam,
    triggerBossPhase,
    syncBossPhase2,
    clearBossAura,
    dispose() {
      if (disposed) return;
      disposed = true;
      if (offStory) { try { offStory(); } catch (_) { /* ignore */ } }
      if (vfxParent) vfxParent.remove(root);
      sparkGeo.dispose();
      sparkMat.dispose();
      sparkInst.dispose();
      shockRingGeo.dispose();
      for (let i = 0; i < MAX_RINGS; i++) shockRings[i].mat.dispose();
      teleCircleRingGeo.dispose();
      teleCircleDiscGeo.dispose();
      telePlaneGeo.dispose();
      teleDonutGeo.dispose();
      for (let i = 0; i < MAX_TELEGRAPHS; i++) {
        const s = telegraphs[i];
        s.cBorderMat.dispose(); s.cBaseMat.dispose(); s.cFillMat.dispose();
        s.lBaseMat.dispose(); s.lFillMat.dispose(); s.lRailMat.dispose();
        s.dMat.dispose();
      }
      auraSegGeo.dispose();
      auraTorusGeo.dispose();
      auraRimGeo.dispose();
      for (let i = 0; i < MAX_BOSS_AURAS; i++) {
        bossAuras[i].segMat.dispose();
        bossAuras[i].torMat.dispose();
        bossAuras[i].rimMat.dispose();
      }
      recentHitAt.clear();
      recentKillAt.clear();
    },
  };
}

// =============================================================================
// Story Bestiary + Boss Instanced Batch Renderer
// =============================================================================
export function createBugs({ scene, source, vfx = null } = {}) {
  let vfxRef = vfx || null;
  const g = geos();
  const std = (o = {}) => patchFx(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.1, ...o }));
  const ghostMat = patchFx(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, transparent: true, opacity: 0.42, depthWrite: false, emissive: 0x113344 }));
  const B = {
    nul: new Batch(scene, g.nul, std(), 60),
    lady: new Batch(scene, g.lady, std(), 60),
    beetle: new Batch(scene, g.beetle, std(), 40),
    legacy: new Batch(scene, g.legacy, std(), 20),
    race: new Batch(scene, g.race, std(), 40),
    leak: new Batch(scene, g.leak, std(), 40),
    memory: new Batch(scene, g.memory, std({ roughness: 0.55, emissive: 0x0c2410 }), 40),
    heis: new Batch(scene, g.heis, std(), 20),
    nest: new Batch(scene, g.nest, std({ roughness: 0.8 }), 8),
    boss_pm: new Batch(scene, g.boss_pm, std({ roughness: 0.44, metalness: 0.34, emissive: 0x160a28 }), 4),
    boss_legacy: new Batch(scene, g.boss_legacy, std({ roughness: 0.48, metalness: 0.44, emissive: 0x221000 }), 4),
    boss_deadline: new Batch(scene, g.boss_deadline, std({ roughness: 0.36, metalness: 0.46, emissive: 0x26060a }), 4),
    boss_architect: new Batch(scene, g.boss_architect, std({ roughness: 0.34, metalness: 0.52, emissive: 0x062030 }), 4),
    architect_p2: new Batch(scene, g.architect_p2, std({ roughness: 0.22, metalness: 0.55, emissive: 0x0088b8 }), 4, { shadow: false }),
    boss_ci: new Batch(scene, g.boss_ci, std({ roughness: 0.42, metalness: 0.48, emissive: 0x240a0a }), 4),
    ci_p2: new Batch(scene, g.ci_p2, std({ roughness: 0.22, metalness: 0.55, emissive: 0xb8860b }), 4, { shadow: false }),
    boss_zero_day: new Batch(scene, g.boss_zero_day, std({ roughness: 0.34, metalness: 0.52, emissive: 0x1e0836 }), 4),
    zeroday_p2: new Batch(scene, g.zeroday_p2, std({ roughness: 0.20, metalness: 0.55, emissive: 0x9c1cb8 }), 4, { shadow: false }),
    boss_deadline_prime: new Batch(scene, g.boss_deadline_prime, std({ roughness: 0.32, metalness: 0.54, emissive: 0x260612 }), 4),
    prime_p2: new Batch(scene, g.prime_p2, std({ roughness: 0.22, metalness: 0.55, emissive: 0xb85800 }), 4, { shadow: false }),
    prime_p3: new Batch(scene, g.prime_p3, std({ roughness: 0.18, metalness: 0.58, emissive: 0x00a896 }), 4, { shadow: false }),
    splat: new Batch(scene, g.splat, std(), 32, { shadow: false }),
    ghost: new Batch(scene, g.race, ghostMat, 80, { shadow: false }),
    ghostH: new Batch(scene, g.heis, ghostMat, 40, { shadow: false }),
  };
  const list = Object.values(B);
  const hp = new HpBars(scene, 160);
  const bugs = new Map();
  const seen = new Set();
  const splats = [];
  for (let i = 0; i < 24; i++) splats.push({ x: 0, z: 0, age: 9, sc: 1 });
  const _hpOpts = { maxHp: 0, lag: 0 };
  let disposed = false;
  let splatNext = 0;

  function addSplat(x, z, sc) {
    const s = splats[splatNext];
    splatNext = (splatNext + 1) % splats.length;
    s.x = x; s.z = z; s.age = 0; s.sc = sc;
  }
  function realUnit(id) {
    const s = source.sim && source.sim.state;
    return s && s.units ? s.units.get(id) : null;
  }

  function sync(st, dt = 0.016, t = 0) {
    if (disposed || !st || !st.units) return;
    const rawDt = Math.min(Math.max(dt, 0), 0.1);
    const clk = typeof window !== 'undefined' && window.__three
      ? (window.__three.clock || (window.__three.renderer && window.__three.renderer.clock) || null)
      : null;
    const animDt = (clk && Number.isFinite(clk.vfxDt) && clk.vfxScale < 0.999)
      ? Math.min(rawDt, Math.max(0, clk.vfxDt))
      : rawDt;
    dt = animDt;
    FX.uT.value = t;
    for (let i = 0; i < list.length; i++) list[i].begin();
    hp.begin();
    seen.clear();

    st.units.forEach((u, key) => {
      if (!u._story || u.alive === false) return;
      const id = u.id || key;
      seen.add(id);
      let e = bugs.get(id);
      if (!e) {
        e = {
          x: u.x, y: u.y, yaw: -0.7, ph: Math.random() * 6.28,
          hp: u.hp, lagHp: u.hp, fl: 0, look: lookOf(u.kind), age: 0, p2Mix: 0, p3Mix: 0,
        };
        bugs.set(id, e);
      }
      const dx = u.x - e.x, dy = u.y - e.y, d = Math.hypot(dx, dy);
      e.x += dx * Math.min(1, dt * 18);
      e.y += dy * Math.min(1, dt * 18);
      e.age += dt;
      if (d > 0.6) {
        const want = Math.atan2(dx, dy);
        let df = want - e.yaw;
        df = Math.atan2(Math.sin(df), Math.cos(df));
        e.yaw += df * Math.min(1, dt * 10);
      }
      const moving = d / Math.max(dt, 1e-3) > 30;
      e.ph += dt * (moving ? 12 : 2);

      const look = e.look;
      const isBoss = BOSS_LOOKS.has(look);
      if (u.hp < e.hp - 0.5) {
        e.fl = 0.14;
        if (vfxRef) {
          vfxRef.spawnHit(e.x, e.y, {
            unitId: id,
            isBoss,
            color: isBoss ? BOSS_ACCENT[look] : (look === 'nest' ? 0xb084ff : 0xff7a3c),
            dmg: e.hp - u.hp,
          });
        }
      }
      e.hp = u.hp;
      if (e.lagHp > u.hp) e.lagHp += (u.hp - e.lagHp) * Math.min(1, dt * 4.5);
      else e.lagHp = u.hp;
      if (e.fl > 0) e.fl -= dt;

      const fl = Math.max(0, e.fl) / 0.14;
      let sc = SCALE[look] || 1.25;
      let px = e.x * S;
      const pz = e.y * S;
      let py = moving ? Math.abs(Math.sin(e.ph)) * 0.05 : Math.sin(e.ph) * 0.008;
      let top = 0.45 * sc + 0.25;
      let w = 0.5 * sc;

      if (look === 'nest') {
        sc *= 1 + 0.045 * Math.sin(t * 3.2 + e.ph);
        py = 0; top = 1.35; w = 1.1;
        if (u.hp < u.maxHp * 0.5) px += Math.sin(t * 40) * 0.012;
        B.nest.add(px, py, pz, 0.3, sc, sc, sc, TINT, fl);
        if (!window.__three?.hud?.hideChampBars) {
          _hpOpts.maxHp = u.maxHp;
          _hpOpts.lag = u.maxHp > 0 ? e.lagHp / u.maxHp : 0;
          hp.add(px, top, pz, w, 0.1, u.maxHp > 0 ? u.hp / u.maxHp : 0, 0xb084ff, _hpOpts);
        }
        return;
      }

      if (isBoss) {
        const phase = Number(u._phase) || 1;
        const isPhase2 = phase >= 2;
        const isPhase3 = phase >= 3;
        e.p2Mix += ((isPhase2 ? 1 : 0) - e.p2Mix) * Math.min(1, dt * 6);
        e.p3Mix = (e.p3Mix || 0) + ((isPhase3 ? 1 : 0) - (e.p3Mix || 0)) * Math.min(1, dt * 6);
        sc *= 1 + 0.10 * e.p2Mix + 0.08 * e.p3Mix; // Phase 2/3 escalating scale surge
        const p2Pulse = e.p2Mix > 0.02
          ? e.p2Mix * (0.14 + (isPhase3 ? 0.20 : 0.16) * (0.5 + 0.5 * Math.sin(t * (isPhase3 ? 15 : 11) + e.ph)))
          : 0;
        const bossFlash = Math.min(1, fl + p2Pulse);
        const bossTint = isPhase3
          ? (BOSS_P3_TINT[look] || BOSS_P2_TINT[look] || TINT)
          : (isPhase2 ? (BOSS_P2_TINT[look] || TINT) : TINT);
        if (look === 'boss_deadline') {
          py = 0.06 + Math.sin(t * 3.0 + e.ph) * 0.055; // ominous monolith hover
          top = 1.55 * sc + 0.32;
        } else if (look === 'boss_deadline_prime') {
          py = 0.10 + Math.sin(t * (isPhase3 ? 6.0 : isPhase2 ? 4.4 : 2.8) + e.ph) * 0.07; // Quantum Clock Mainframe levitation
          top = 1.82 * sc + 0.36;
        } else if (look === 'boss_architect') {
          py = 0.08 + Math.sin(t * (isPhase2 ? 4.4 : 2.6) + e.ph) * 0.065; // levitating server-core obelisk
          top = 1.66 * sc + 0.34;
        } else if (look === 'boss_ci') {
          py = 0.04 + Math.sin(t * (isPhase2 ? 5.2 : 2.8) + e.ph) * 0.045; // industrial gantry rumble
          top = 1.64 * sc + 0.34;
        } else if (look === 'boss_zero_day') {
          py = 0.09 + Math.sin(t * (isPhase2 ? 5.0 : 2.7) + e.ph) * 0.065; // levitating obsidian-violet SecOps monolith
          top = 1.68 * sc + 0.34;
        } else if (look === 'boss_pm') {
          py = moving ? Math.abs(Math.sin(e.ph * 0.85)) * 0.06 : Math.sin(t * 2.4 + e.ph) * 0.02;
          top = 1.50 * sc + 0.30;
        } else {
          py = moving ? Math.abs(Math.sin(e.ph * 0.75)) * 0.045 : 0;
          top = 0.92 * sc + 0.35;
        }
        B[look].add(px, py, pz, e.yaw, sc, sc, sc, bossTint, bossFlash);
        if (look === 'boss_architect' && e.p2Mix > 0.05) {
          const p2Sc = sc * (0.94 + 0.14 * e.p2Mix);
          B.architect_p2.add(px, py, pz, e.yaw + t * 4.6, p2Sc, p2Sc, p2Sc, 0x9ef8ff, Math.min(1, fl + 0.35 * e.p2Mix));
        } else if (look === 'boss_ci' && e.p2Mix > 0.05) {
          const p2Sc = sc * (0.94 + 0.14 * e.p2Mix);
          B.ci_p2.add(px, py, pz, e.yaw - t * 4.8, p2Sc, p2Sc, p2Sc, 0xffe89e, Math.min(1, fl + 0.38 * e.p2Mix));
        } else if (look === 'boss_zero_day' && e.p2Mix > 0.05) {
          const p2Sc = sc * (0.94 + 0.14 * e.p2Mix);
          B.zeroday_p2.add(px, py, pz, e.yaw + t * 5.2, p2Sc, p2Sc, p2Sc, 0xf8c8ff, Math.min(1, fl + 0.38 * e.p2Mix));
        } else if (look === 'boss_deadline_prime') {
          if (e.p2Mix > 0.05) {
            const p2Sc = sc * (0.95 + 0.12 * e.p2Mix);
            B.prime_p2.add(px, py, pz, e.yaw + t * 4.8, p2Sc, p2Sc, p2Sc, 0xffd27a, Math.min(1, fl + 0.36 * e.p2Mix));
          }
          if (e.p3Mix > 0.05) {
            const p3Sc = sc * (0.96 + 0.16 * e.p3Mix);
            B.prime_p3.add(px, py, pz, e.yaw - t * 6.4, p3Sc, p3Sc, p3Sc, 0x9efcf0, Math.min(1, fl + 0.44 * e.p3Mix));
          }
        }
        if (vfxRef) vfxRef.syncBossPhase2(id, look, px, pz, phase);
        if (!window.__three?.hud?.hideChampBars) {
          _hpOpts.maxHp = u.maxHp;
          _hpOpts.lag = u.maxHp > 0 ? e.lagHp / u.maxHp : 0;
          const hpCol = look === 'boss_deadline_prime'
            ? (isPhase3 ? 0x00f5d4 : isPhase2 ? 0xff9800 : 0xff2942)
            : (look === 'boss_ci' && isPhase2
              ? 0xffd23f
              : (look === 'boss_zero_day' && isPhase2 ? 0xe879f9 : (BOSS_ACCENT[look] || 0xff4f5f)));
          hp.add(px, top, pz, look === 'boss_deadline_prime' ? 1.55 : 1.35, 0.12, u.maxHp > 0 ? u.hp / u.maxHp : 0, hpCol, _hpOpts);
        }
        return;
      }

      if (look === 'leak' || look === 'memory') sc *= (1 + Math.min(0.55, e.age * 0.032)) * (1 + 0.08 * Math.sin(e.ph * 0.75));
      if (look === 'race') {
        const f = (t * 2.7 + e.ph) % 1;
        if (f < 0.93) B.race.add(px, py, pz, e.yaw, sc, sc, sc, TINT, fl);
        const o = 0.22 + 0.12 * Math.sin(t * 9 + e.ph);
        B.ghost.add(px + Math.cos(e.yaw) * o, py, pz - Math.sin(e.yaw) * o, e.yaw, sc, sc, sc, 0x9ffcf0, 0);
      } else if (look === 'heis') {
        const phaseWave = Math.sin(t * 2.2 + e.ph);
        const jit = Math.sin(t * 11 + e.ph) * 0.22;
        if (phaseWave > -0.25) B.heis.add(px, py + 0.04, pz, e.yaw, sc, sc, sc, TINT, fl);
        if (phaseWave < 0.35) B.ghostH.add(px + jit, py + 0.05, pz - jit * 0.6, e.yaw, sc, sc, sc, 0x9ef8ff, 0);
      } else {
        B[look].add(px, py, pz, e.yaw, sc, sc, sc, TINT, fl);
      }
      if (u.hp < u.maxHp && !window.__three?.hud?.hideChampBars) {
        hp.add(px, top, pz, w, 0.07, u.maxHp > 0 ? u.hp / u.maxHp : 0, 0xff4f5f);
      }
    });

    // Squashed bugs leave a splat + expanding AoE death shock ring
    for (const [id, e] of bugs) {
      if (seen.has(id)) continue;
      const r = realUnit(id);
      if (!r || r.alive === false) {
        const isBoss = BOSS_LOOKS.has(e.look);
        const isNest = e.look === 'nest';
        addSplat(e.x * S, e.y * S, isBoss ? 2.8 : (isNest ? 2.4 : (SCALE[e.look] || 1.2) * 0.9));
        if (vfxRef) {
          if (isBoss) vfxRef.clearBossAura(id);
          vfxRef.spawnDeathRing(e.x, e.y, {
            unitId: id,
            isBoss,
            isNest,
            color: isBoss ? BOSS_ACCENT[e.look] : (isNest ? 0xb084ff : 0x7ed957),
          });
        }
      }
      bugs.delete(id);
    }

    for (let i = 0; i < splats.length; i++) {
      const s = splats[i];
      if (s.age > 1.4) continue;
      s.age += dt;
      const k = s.age < 1 ? 1 : Math.max(0, 1 - (s.age - 1) / 0.4);
      const pop = s.age < 0.12 ? 0.6 + s.age * 3.3 : 1;
      B.splat.add(s.x, 0, s.z, 0.4 * i, s.sc * pop * k, s.sc * pop * k, s.sc * pop * k, TINT, 0);
    }

    for (let i = 0; i < list.length; i++) list[i].end();
    hp.end();
  }

  /** Nearest alive story bug / boss / nest around a sim-space point -> unit id | null */
  function pick(x, y) {
    const st = source.state();
    if (!st || !st.units) return null;
    let best = null, bd = 1e9;
    st.units.forEach((u, key) => {
      if (!u._story || u.alive === false) return;
      const r = u.kind === 'nest' ? 110 : (BOSS_LOOKS.has(u.kind) || u._spec?.boss ? 105 : 75);
      const d = Math.hypot(u.x - x, u.y - y);
      if (d < r && d < bd) { bd = d; best = u.id || key; }
    });
    return best;
  }

  return {
    sync,
    pick,
    setVfx(nextVfx) { vfxRef = nextVfx || null; },
    count: () => bugs.size,
    dispose() {
      disposed = true;
      for (const b of list) b.dispose();
      hp.dispose();
      bugs.clear();
    },
  };
}
export default createBugs;
