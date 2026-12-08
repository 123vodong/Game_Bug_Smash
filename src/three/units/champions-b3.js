// units/champions-b3.js - Batch 3 bespoke non-boxy 3D champion profiles
// (sprint, cache, hr, lint, barista, oncall) for Three.js r160 ProcRig.
// Author: Duke Nguyen (duc.nguyen@onethesis.com)

import { registerChampionProfile, SCULPT, addPart } from './proc-archetypes.js';

const PI = Math.PI;
const HALF_PI = PI * 0.5;
const DARK_INK = 0x161922;

function put(bucket, geo, col, x = 0, y = 0, z = 0, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0, ao = [0.74, 1.0]) {
  addPart(bucket, geo, col, x, y, z, sx, sy, sz, rx, ry, rz, ao);
  geo.dispose();
}

function putSym(bucket, geo, col, x, y, z, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0, ao = [0.74, 1.0]) {
  addPart(bucket, geo, col, x, y, z, sx, sy, sz, rx, ry, rz, ao);
  addPart(bucket, geo, col, -x, y, z, sx, sy, sz, rx, -ry, -rz, ao);
  geo.dispose();
}

function shade(hex, f) {
  const r = Math.min(255, Math.max(0, Math.round(((hex >> 16) & 255) * f)));
  const g = Math.min(255, Math.max(0, Math.round(((hex >> 8) & 255) * f)));
  const b = Math.min(255, Math.max(0, Math.round((hex & 255) * f)));
  return (r << 16) | (g << 8) | b;
}

/**
 * Shared lean sculpted humanoid head base (ovoid lathe + neck + eyes).
 * Triangle cost: 102 tris (full) / 50 tris (lite).
 */
function buildFaceBase(b, ctx, rx, ry, eyeCol = DARK_INK) {
  const { K, pal, lite } = ctx;
  const segs = lite ? 5 : 7;
  const hy = K.headY;

  put(
    b.matte,
    SCULPT.lathe([
      [0.001, -ry * 0.94],
      [rx * 1.00, -ry * 0.24],
      [rx * 0.92, ry * 0.64],
      [0.001, ry * 1.00],
    ], segs),
    pal.skin,
    0, hy, 0,
    1.0, 1.0, 0.95,
    0, 0, 0,
    [0.78, 1.0]
  );

  const eyeX = rx * 0.38;
  const eyeZ = rx * 0.88;
  if (lite) {
    put(
      b.matte,
      SCULPT.taperCyl(0.015, 0.015, eyeX * 2.1, 5),
      eyeCol,
      0, hy + 0.015, eyeZ,
      1, 1, 1,
      0, 0, HALF_PI,
      [0.9, 1.0]
    );
  } else {
    put(
      b.matte,
      SCULPT.taperCyl(0.076, 0.094, 0.13, 5),
      shade(pal.skin, 0.88),
      0, 0.03, 0,
      1, 1, 1,
      0, 0, 0,
      [0.72, 0.95]
    );
    putSym(
      b.matte,
      SCULPT.taperCyl(0.020, 0.020, 0.018, 5),
      eyeCol,
      eyeX, hy + 0.015, eyeZ,
      1, 1, 1,
      HALF_PI, 0, 0,
      [0.9, 1.0]
    );
  }

  return { hy, rx, ry, eyeX, eyeZ };
}

// =============================================================================
// 1. SPRINT — the Scrum Master (A2_STRIKER)
// =============================================================================
const SPRINT_PROFILE = {
  archetype: 'A2_STRIKER',
  scale: [1.08, 1.00],
  locomotionMode: 'biped',
  attackFamily: 'MELEE_JAB',
  fidget: 'watch',
  castMap: {
    Q: 'cast_slam',
    W: 'cast_channel',
    E: 'cast_dash',
    R: 'cast_channel',
  },
  palette: {
    matte: 0xffb300,
    metal: 0xd0d8e0,
    accent: 0xffb300,
    skin: 0xe8ba90,
    hair: 0x1e3a5f, // Drives navy athletic track pants in buildDefaultLeg
    trim: 0x1e3a5f,
    emissiveIdle: 0.74,
    emissiveCast: 1.90,
  },
  weaponTipOffset: [0.00, 0.58, 0.04],

  buildHead(b, ctx) {
    const { lite } = ctx;
    const { hy, rx, ry } = buildFaceBase(b, ctx, 0.205, 0.215);
    const segs = lite ? 5 : 7;

    // Swept athletic hair crown
    put(
      b.matte,
      SCULPT.lathe([
        [rx * 1.03, 0.0],
        [rx * 0.78, ry * 0.58],
        [0.001, ry * 0.82],
      ], segs),
      0x2a2018,
      0, hy + ry * 0.30, -0.02,
      1.0, 1.0, 1.04,
      -0.12, 0, 0,
      [0.76, 1.0]
    );

    // Amber athletic headband + white center stripe + fluttering rear tie-tails
    put(
      b.matte,
      SCULPT.taperCyl(rx * 1.08, rx * 1.06, 0.072, segs),
      0xffb300,
      0, hy + ry * 0.44, -0.005,
      1.0, 1.0, 0.98,
      -0.08, 0, 0,
      [0.84, 1.0]
    );
    if (!lite) {
      put(
        b.matte,
        SCULPT.taperCyl(rx * 1.10, rx * 1.09, 0.022, 6),
        0xf2f5f8,
        0, hy + ry * 0.44, -0.005,
        1.0, 1.0, 0.99,
        -0.08, 0, 0,
        [0.92, 1.0]
      );
      putSym(
        b.matte,
        SCULPT.wedge(0.055, 0.18, 0.022),
        0xffb300,
        0.05, hy + ry * 0.30, -rx * 1.14,
        1, 1, 1,
        -0.75, 0.22, 0.18
      );
    }
    return true;
  },

  buildTorso(b, ctx) {
    const { K, pal, lite } = ctx;
    const hT = K.neckY - K.hipY;
    const rw = K.waistW * 0.45;
    const rc = K.shW * 0.39;
    const segs = lite ? 5 : 7;

    // Athletic V-taper amber polo torso
    put(
      b.matte,
      SCULPT.lathe([
        [rw * 0.88, 0],
        [rw * 0.96, hT * 0.32],
        [rc * 1.02, hT * 0.86],
        [rc * 0.52, hT * 1.00],
      ], segs),
      pal.matte,
      0, K.hipY, 0,
      1.0, 1.0, 0.68,
      0, 0, 0,
      [0.72, 1.0]
    );

    // Popped polo collar wings + navy athletic belt
    putSym(
      b.matte,
      SCULPT.wedge(0.11, 0.14, 0.04),
      0x1e3a5f,
      0.11, K.neckY - 0.03, 0.04,
      1, 1, 1,
      -0.25, 0.45, -0.35,
      [0.80, 1.0]
    );
    put(b.matte, SCULPT.taperCyl(rw * 1.02, rw * 1.04, 0.085, segs), 0x1e3a5f, 0, K.hipY + hT * 0.14, 0, 1.02, 1, 0.72);

    if (!lite) {
      // Placket + chest chrome Scrum whistle on navy lanyard
      put(b.matte, SCULPT.wedge(0.06, 0.24, 0.025), 0xf2f5f8, 0, K.shY - 0.02, rc * 0.68, 1, 1, 1);
      put(b.metal, SCULPT.taperCyl(0.038, 0.038, 0.075, 5), pal.metal, 0, K.shY - 0.16, rc * 0.73, 1, 1, 0.9, 0, 0, HALF_PI, [0.85, 1.0]);
    }
    return true;
  },

  buildSecondary(sec, ctx) {
    const { pal, lite } = ctx;
    const p = sec.packRig;

    // Dorsal magnetic Kanban sprint-board pack tilted +12 deg for top-down read
    if (lite) {
      put(p.metal, SCULPT.wedge(0.56, 0.44, 0.055), pal.metal, 0, 0.06, -0.10, 1, 1, 1, 0.22, 0, 0, [0.76, 1.0]);
      put(p.matte, SCULPT.wedge(0.18, 0.14, 0.03), 0xffe166, -0.11, 0.13, -0.14, 1, 1, 1, 0.22, 0, 0.05);
      put(p.accent, SCULPT.wedge(0.18, 0.14, 0.03), 0xff7a1a, 0.11, -0.01, -0.11, 1, 1, 1, 0.22, 0, -0.04, [0.92, 1.0]);
    } else {
      put(p.metal, SCULPT.bevelBox(0.56, 0.46, 0.055, 0.018), pal.metal, 0, 0.06, -0.10, 1, 1, 1, 0.22, 0, 0, [0.76, 1.0]);
      put(p.matte, SCULPT.wedge(0.48, 0.38, 0.03), 0x242c38, 0, 0.06, -0.125, 1, 1, 1, 0.22, 0, 0, [0.74, 0.96]);
      // Staggered TODO / DOING / DONE sticky-note cards
      put(p.matte, SCULPT.wedge(0.13, 0.11, 0.025), 0xffe166, -0.16, 0.14, -0.155, 1, 1, 1, 0.22, 0, 0.06);
      put(p.accent, SCULPT.wedge(0.13, 0.11, 0.025), 0xffb300, 0.00, 0.11, -0.148, 1, 1, 1, 0.22, 0, -0.03, [0.94, 1.0]);
      put(p.matte, SCULPT.wedge(0.13, 0.11, 0.025), 0x7ed957, 0.16, 0.13, -0.152, 1, 1, 1, 0.22, 0, 0.04);
      put(p.matte, SCULPT.wedge(0.13, 0.11, 0.025), 0xff7a1a, -0.08, -0.03, -0.118, 1, 1, 1, 0.22, 0, -0.05);
      put(p.matte, SCULPT.wedge(0.13, 0.11, 0.025), 0xf2f5f8, 0.12, -0.04, -0.116, 1, 1, 1, 0.22, 0, 0.04);
    }
    return true;
  },

  buildWeaponR(b, ctx) {
    const { pal, lite } = ctx;
    const segs = lite ? 6 : 8;

    // Oversized brushed-steel Stopwatch buckler-baton (+Y forward, -Z dial face up)
    put(b.metal, SCULPT.taperCyl(0.22, 0.23, 0.09, segs), pal.metal, 0, 0.28, 0.0, 1, 1, 1, HALF_PI, 0, 0, [0.78, 1.0]);
    put(b.accent, SCULPT.taperCyl(0.165, 0.165, 0.025, lite ? 5 : 7), 0xffb300, 0, 0.28, -0.045, 1, 1, 1, HALF_PI, 0, 0, [0.95, 1.0]);

    // Crimson top start/stop crown button projecting to weapon_tip (y = 0.58)
    put(b.accent, SCULPT.taperCyl(0.062, 0.048, 0.085, 5), 0xff3b3b, 0, 0.54, 0.0, 1, 1, 1, 0, 0, 0, [0.96, 1.0]);

    if (!lite) {
      // Brass bezel ring + chronograph hand + twin angled split-timer side pushers
      put(b.metal, SCULPT.taperCyl(0.24, 0.24, 0.032, 7), 0xd4a23e, 0, 0.28, -0.02, 1, 1, 1, HALF_PI, 0, 0);
      put(b.matte, SCULPT.wedge(0.028, 0.13, 0.018), 0x1e3a5f, 0.03, 0.31, -0.064, 1, 1, 1, 0, 0, -0.45);
      putSym(b.metal, SCULPT.taperCyl(0.026, 0.026, 0.08, 5), pal.metal, 0.17, 0.45, 0.0, 1, 1, 1, 0, 0, -0.65);
    }
  },

  buildWeaponL(b, ctx) {
    const { pal, lite } = ctx;
    // Agile scrum whistle / burndown relay baton
    put(b.metal, SCULPT.taperCyl(0.040, 0.034, 0.40, 5), pal.metal, 0, 0.20, 0, 1, 1, 1, 0, 0, 0, [0.78, 1.0]);
    put(b.accent, SCULPT.taperCyl(0.044, 0.044, 0.065, 5), 0xffb300, 0, 0.38, 0, 1, 1, 1, 0, 0, 0, [0.95, 1.0]);
    if (!lite) {
      put(b.matte, SCULPT.taperCyl(0.045, 0.045, 0.12, 5), 0x1e3a5f, 0, 0.16, 0, 1, 1, 1);
    }
  },
};

// =============================================================================
// 2. CACHE — the Data Engineer (A5_MARKSMAN)
// =============================================================================
const CACHE_PROFILE = {
  archetype: 'A5_MARKSMAN',
  scale: [0.96, 1.04],
  locomotionMode: 'biped',
  attackFamily: 'RANGED_RIFLE_SNAP',
  fidget: 'drone',
  castMap: {
    Q: 'cast_thrust',
    W: 'cast_channel',
    E: 'cast_dash',
    R: 'cast_channel',
  },
  palette: {
    matte: 0x5c7cfa,
    metal: 0xc0cbd6,
    accent: 0x5c7cfa,
    skin: 0xf0c7a0,
    hair: 0x1b2130, // Drives dark slate cargo joggers in buildDefaultLeg
    trim: 0xd64545,
    emissiveIdle: 0.74,
    emissiveCast: 2.10,
  },
  weaponTipOffset: [0.00, 0.74, 0.02],

  buildHead(b, ctx) {
    const { lite } = ctx;
    const { hy, rx, ry } = buildFaceBase(b, ctx, 0.20, 0.205);
    const segs = lite ? 5 : 7;

    // Front fringe hair tuft
    if (!lite) {
      put(b.matte, SCULPT.wedge(0.18, 0.085, 0.075), 0x261f1a, 0, hy + ry * 0.48, rx * 0.86, 1, 1, 1, 0.26, 0, 0);
    }

    // Backward-worn snapback cap crown + prominent rear flat visor (-Z)
    put(
      b.matte,
      SCULPT.lathe([
        [rx * 1.08, 0.0],
        [rx * 0.88, ry * 0.52],
        [0.001, ry * 0.76],
      ], segs),
      0x5c7cfa,
      0, hy + ry * 0.34, -0.015,
      1.0, 1.0, 1.05,
      -0.08, 0, 0,
      [0.78, 1.0]
    );
    put(
      b.matte,
      lite ? SCULPT.wedge(rx * 1.72, 0.040, 0.26) : SCULPT.bevelBox(rx * 1.72, 0.036, 0.26, 0.012),
      0xd64585,
      0, hy + ry * 0.38, -rx * 1.32,
      1, 1, 1,
      0.08, 0, 0,
      [0.78, 1.0]
    );
    if (!lite) {
      put(b.matte, SCULPT.taperCyl(0.030, 0.030, 0.024, 5), 0xd64545, 0, hy + ry * 1.10, -0.02, 1, 1, 1);
    }
    return true;
  },

  buildTorso(b, ctx) {
    const { K, pal, lite } = ctx;
    const hT = K.neckY - K.hipY;
    const rw = K.waistW * 0.45;
    const rc = K.shW * 0.39;
    const segs = lite ? 5 : 7;

    // Open unbuttoned cobalt plaid flannel over obsidian tee core
    put(
      b.matte,
      SCULPT.lathe([
        [rw * 0.88, 0],
        [rw * 0.96, hT * 0.32],
        [rc * 0.96, hT * 0.80],
        [rc * 0.52, hT * 1.00],
      ], segs),
      pal.matte,
      0, K.hipY, 0,
      1.0, 1.0, 0.68,
      0, 0, 0,
      [0.72, 0.98]
    );

    // Obsidian inner tee front inset + draped plaid flannel lapels
    if (!lite) {
      put(b.matte, SCULPT.wedge(0.18, hT * 0.72, 0.05), 0x1b2130, 0, K.hipY + hT * 0.50, rc * 0.64, 1, 1, 1);
    }
    putSym(
      b.matte,
      SCULPT.wedge(0.10, hT * 0.72, 0.05),
      0xd64545,
      0.14, K.hipY + hT * 0.48, rc * 0.66,
      1, 1, 1,
      0, 0.22, -0.04,
      [0.76, 1.0]
    );

    // Hip-slung drive belt + NVMe clip pouch
    put(b.matte, SCULPT.taperCyl(rw * 1.06, rw * 1.08, 0.085, segs), 0x1b2130, 0, K.hipY + hT * 0.13, 0, 1.02, 1, 0.74);

    if (!lite) {
      put(b.metal, SCULPT.wedge(0.085, 0.11, 0.055), pal.metal, 0.22, K.hipY + hT * 0.12, 0.12, 1, 1, 1);
    }
    return true;
  },

  buildSecondary(sec, ctx) {
    const { pal, lite } = ctx;
    const p = sec.packRig;

    // Dual RAM-Bus & NVMe Speed-Cache Heatsink Backpack
    put(p.matte, SCULPT.wedge(0.42, 0.44, 0.14), 0x1b2130, 0, 0.02, -0.08, 1, 1, 1, 0, 0, 0, [0.74, 0.96]);

    // Twin parallel brushed-aluminum RAM-bus heatsink modules
    putSym(p.metal, SCULPT.wedge(0.14, 0.54, 0.13), pal.metal, 0.17, 0.06, -0.14, 1, 1, 1, 0, 0, 0, [0.78, 1.0]);

    // Glowing cobalt & periwinkle horizontal data-bus cross-bridges
    put(p.accent, SCULPT.wedge(0.32, 0.055, 0.045), 0x5c7cfa, 0, 0.16, -0.19, 1, 1, 1, 0, 0, 0, [0.95, 1.0]);
    if (!lite) {
      put(p.accent, SCULPT.wedge(0.32, 0.055, 0.045), 0x91a7ff, 0, -0.04, -0.19, 1, 1, 1, 0, 0, 0, [0.95, 1.0]);
      // Finned top cooling ridges on both RAM-bus modules
      putSym(p.metal, SCULPT.wedge(0.11, 0.13, 0.035), 0x4e5968, 0.17, 0.35, -0.12, 1, 1, 1, -0.12, 0, 0);
    }
    return true;
  },

  buildWeaponR(b, ctx) {
    const { pal, lite } = ctx;

    // Sleek Twin-Barrel USB-C NVMe SSD Rail Carbine (+Y forward to 0.74, -Z top rail)
    put(b.matte, lite ? SCULPT.wedge(0.11, 0.34, 0.15) : SCULPT.bevelBox(0.11, 0.34, 0.15, 0.022), 0x1b2130, 0, 0.14, 0.0, 1, 1, 1, 0, 0, 0, [0.76, 1.0]);
    // Upper & lower stacked brushed-aluminum USB-C prong shrouds
    put(b.metal, SCULPT.wedge(0.088, 0.48, 0.054), pal.metal, 0, 0.50, -0.042, 1, 1, 1, 0, 0, 0, [0.82, 1.0]);
    put(b.metal, SCULPT.wedge(0.078, 0.44, 0.046), 0x4e5968, 0, 0.47, 0.038, 1, 1, 1, 0, 0, 0, [0.76, 0.98]);

    // Glowing cobalt data-transfer bus strip along top spine
    put(b.accent, SCULPT.wedge(0.042, 0.48, 0.028), 0x5c7cfa, 0, 0.46, -0.074, 1, 1, 1, 0, 0, 0, [0.96, 1.0]);

    if (!lite) {
      put(b.accent, SCULPT.taperCyl(0.024, 0.030, 0.05, 5), 0xd64545, 0, 0.74, 0.02, 1, 1, 1, 0, 0, 0, [0.96, 1.0]);
    }
  },

  buildWeaponL(b, ctx) {
    const { pal, lite } = ctx;
    // Hot-swap USB-C thumb-drive quick-reload magazine
    put(b.matte, SCULPT.wedge(0.075, 0.18, 0.05), 0x1b2130, 0, 0.06, 0, 1, 1, 1);
    if (!lite) {
      put(b.metal, SCULPT.wedge(0.055, 0.08, 0.036), pal.metal, 0, 0.19, 0, 1, 1, 1);
      put(b.accent, SCULPT.wedge(0.035, 0.08, 0.02), 0x91a7ff, 0, 0.07, -0.03, 1, 1, 1, 0, 0, 0, [0.95, 1.0]);
    }
  },
};

// =============================================================================
// 3. HR — Hira, the People Partner (A6_PACK_SUPPORT)
// =============================================================================
const HR_PROFILE = {
  archetype: 'A6_PACK_SUPPORT',
  scale: [1.06, 0.94],
  locomotionMode: 'biped',
  attackFamily: 'RANGED_WAND_CAST',
  fidget: 'glasses',
  castMap: {
    Q: 'cast_thrust',
    W: 'cast_channel',
    E: 'cast_slam',
    R: 'cast_channel',
  },
  palette: {
    matte: 0x6d597a,
    metal: 0xe6c269,
    accent: 0xf7a072,
    skin: 0xf3cfb0,
    hair: 0x5b4a68, // Drives tailored plum corporate slacks in buildDefaultLeg
    trim: 0xf7a072,
    emissiveIdle: 0.70,
    emissiveCast: 1.95,
  },
  weaponTipOffset: [0.00, 0.80, 0.03],

  buildHead(b, ctx) {
    const { lite } = ctx;
    const { hy, rx, ry } = buildFaceBase(b, ctx, 0.20, 0.21);
    const segs = lite ? 5 : 7;

    // Espresso hair cap
    put(
      b.matte,
      SCULPT.lathe([
        [rx * 1.04, -ry * 0.08],
        [rx * 0.94, ry * 0.56],
        [0.001, ry * 0.84],
      ], segs),
      0x3b2a36,
      0, hy + ry * 0.24, -0.02,
      1.02, 1.0, 1.04,
      -0.10, 0, 0,
      [0.78, 1.0]
    );

    // High sculpted hair bun pierced by an angled coral-and-brass hairpin
    put(
      b.matte,
      SCULPT.lathe([
        [0.001, -0.10],
        [0.135, 0.0],
        [0.095, 0.10],
        [0.001, 0.13],
      ], segs),
      0x3b2a36,
      0, hy + ry * 1.12, -0.07,
      1.0, 0.92, 1.0,
      0, 0, 0,
      [0.78, 1.0]
    );
    put(
      b.metal,
      SCULPT.taperCyl(0.014, 0.010, 0.44, 5),
      0xd4a84e,
      0.02, hy + ry * 1.14, -0.07,
      1, 1, 1,
      0.10, 0, -0.96
    );
    if (!lite) {
      put(
        b.matte,
        SCULPT.taperCyl(0.022, 0.042, 0.075, 5),
        0xf7a072,
        0.19, hy + ry * 1.24, -0.06,
        1, 1, 1,
        0.10, 0, -0.96,
        [0.86, 1.0]
      );
    }
    return true;
  },

  buildTorso(b, ctx) {
    const { K, pal, lite } = ctx;
    const hT = K.neckY - K.hipY;
    const rw = K.waistW * 0.44;
    const rc = K.shW * 0.38;
    const segs = lite ? 5 : 7;

    // Tailored plum corporate blazer torso
    put(
      b.matte,
      SCULPT.lathe([
        [rw * 0.96, 0],
        [rw * 0.86, hT * 0.30],
        [rc * 1.00, hT * 0.84],
        [rc * 0.50, hT * 1.00],
      ], segs),
      pal.matte,
      0, K.hipY, 0,
      1.0, 1.0, 0.72,
      0, 0, 0,
      [0.72, 1.0]
    );

    // Peaked coral blazer lapels + waist belt
    putSym(
      b.matte,
      SCULPT.wedge(0.095, hT * 0.48, 0.048),
      0xf7a072,
      0.105, K.hipY + hT * 0.66, rc * 0.71,
      1, 1, 1,
      -0.06, 0.14, -0.26,
      [0.82, 1.0]
    );
    put(b.matte, SCULPT.taperCyl(rw * 0.90, rw * 0.94, 0.075, segs), 0x3b2a36, 0, K.hipY + hT * 0.24, 0, 1.02, 1, 0.75);

    if (!lite) {
      // Cream silk blouse inset + sternum lanyard badge clasp
      put(b.matte, SCULPT.wedge(0.14, hT * 0.44, 0.04), 0xf5ebe2, 0, K.hipY + hT * 0.68, rc * 0.68, 1, 1, 1, PI, 0, 0);
      put(b.accent, SCULPT.wedge(0.085, 0.11, 0.03), pal.accent, 0, K.hipY + hT * 0.52, rc * 0.74, 1, 1, 1, 0, 0, 0, [0.94, 1.0]);
    }
    return true;
  },

  buildSecondary(sec, ctx) {
    const { pal, lite } = ctx;
    const p = sec.packRig;

    // Upright dorsal personnel-folio leather organizer backpack
    if (lite) {
      put(p.matte, SCULPT.wedge(0.46, 0.46, 0.20), 0x3b2a36, 0, 0.0, -0.10, 1, 1, 1, 0, 0, 0, [0.74, 0.98]);
      put(p.accent, SCULPT.wedge(0.18, 0.18, 0.04), 0xf7a072, -0.10, 0.30, -0.07, 1, 1, 1, 0, 0, 0.06, [0.92, 1.0]);
      put(p.matte, SCULPT.wedge(0.18, 0.16, 0.04), 0xf5ebe2, 0.10, 0.28, -0.13, 1, 1, 1, 0, 0, -0.05);
    } else {
      put(p.matte, SCULPT.bevelBox(0.46, 0.48, 0.20, 0.04), 0x3b2a36, 0, 0.0, -0.10, 1, 1, 1, 0, 0, 0, [0.74, 0.98]);
      put(p.metal, SCULPT.wedge(0.48, 0.055, 0.22), pal.metal, 0, 0.22, -0.10, 1, 1, 1);
      // 4 Staggered protruding personnel folder tabs rising above shoulders
      put(p.accent, SCULPT.wedge(0.11, 0.20, 0.032), 0xf7a072, -0.15, 0.31, -0.06, 1, 1, 1, 0, 0, 0.07, [0.94, 1.0]);
      put(p.matte, SCULPT.wedge(0.11, 0.17, 0.032), 0xf5ebe2, -0.05, 0.29, -0.09, 1, 1, 1, 0, 0, 0.02);
      put(p.accent, SCULPT.wedge(0.11, 0.22, 0.032), 0xffd59e, 0.06, 0.32, -0.12, 1, 1, 1, 0, 0, -0.03, [0.94, 1.0]);
      put(p.matte, SCULPT.wedge(0.11, 0.16, 0.032), 0x6d597a, 0.16, 0.28, -0.15, 1, 1, 1, 0, 0, -0.08);
    }
    return true;
  },

  buildWeaponR(b, ctx) {
    const { pal, lite } = ctx;
    // Tall glowing golden-trim HR Policy Clipboard Staff (+Y forward to 0.80)
    put(b.metal, SCULPT.taperCyl(0.026, 0.030, 0.84, 5), pal.metal, 0, 0.16, 0, 1, 1, 1, 0, 0, 0, [0.76, 1.0]);

    // Plum-backed policy clipboard head + glowing peach compliance sheet + golden clasp crown
    put(b.matte, lite ? SCULPT.wedge(0.28, 0.34, 0.044) : SCULPT.bevelBox(0.28, 0.34, 0.044, 0.015), 0x6d597a, 0, 0.62, 0.0, 1, 1, 1, 0, 0, 0, [0.78, 1.0]);
    put(b.accent, SCULPT.wedge(0.22, 0.26, 0.024), 0xf7a072, 0, 0.62, -0.026, 1, 1, 1, 0, 0, 0, [0.95, 1.0]);
    put(b.metal, SCULPT.wedge(0.14, 0.07, 0.055), pal.metal, 0, 0.80, -0.01, 1, 1, 1, 0, 0, 0, [0.88, 1.0]);

    if (!lite) {
      putSym(b.metal, SCULPT.wedge(0.025, 0.34, 0.050), pal.metal, 0.14, 0.62, 0.0, 1, 1, 1);
    }
  },

  buildWeaponL(b, ctx) {
    const { pal, lite } = ctx;
    // Swinging Buddy-Badge lanyard card
    put(b.matte, SCULPT.wedge(0.14, 0.18, 0.032), 0x6d597a, 0, 0.20, 0, 1, 1, 1);
    if (!lite) {
      put(b.metal, SCULPT.taperCyl(0.012, 0.012, 0.12, 5), pal.metal, 0, 0.06, 0, 1, 1, 1);
      put(b.accent, SCULPT.wedge(0.10, 0.12, 0.022), 0x7ed957, 0, 0.20, -0.02, 1, 1, 1, 0, 0, 0, [0.95, 1.0]);
    }
  },
};

// =============================================================================
// 4. LINT — the Code Reviewer (A4_COAT_MAGE)
// =============================================================================
const LINT_PROFILE = {
  archetype: 'A4_COAT_MAGE',
  scale: [1.12, 0.94],
  locomotionMode: 'biped',
  attackFamily: 'RANGED_WAND_CAST',
  fidget: 'glasses',
  castMap: {
    Q: 'cast_thrust',
    W: 'cast_slam',
    E: 'cast_thrust',
    R: 'cast_channel',
  },
  palette: {
    matte: 0xe17055,
    metal: 0xe0b84c,
    accent: 0xff5252,
    skin: 0xf0cbb0,
    hair: 0x2d3436, // Drives charcoal dress trousers in buildDefaultLeg
    trim: 0x2d3436,
    emissiveIdle: 0.75,
    emissiveCast: 2.15,
  },
  weaponTipOffset: [0.00, 0.82, 0.02],

  buildHead(b, ctx) {
    const { pal, lite } = ctx;
    const { hy, rx, ry, eyeX, eyeZ } = buildFaceBase(b, ctx, 0.195, 0.22);
    const segs = lite ? 5 : 7;

    // Swept-back academic hair crest
    put(
      b.matte,
      SCULPT.lathe([
        [rx * 1.02, 0.0],
        [rx * 0.84, ry * 0.56],
        [0.001, ry * 0.84],
      ], segs),
      0x2d3436,
      0, hy + ry * 0.26, -0.02,
      1.0, 1.04, 1.04,
      -0.12, 0, 0,
      [0.76, 1.0]
    );
    if (!lite) {
      put(b.matte, SCULPT.wedge(0.14, 0.11, 0.15), 0x2d3436, 0, hy + ry * 0.94, 0.02, 1, 1, 1, -0.30, 0, 0);
    }

    // Brass jewelers monocle over right eye (-X) + lens sheen + draped chain
    if (lite) {
      put(b.metal, SCULPT.taperCyl(0.056, 0.056, 0.018, 6), pal.metal, -eyeX, hy + 0.018, eyeZ + 0.024, 1, 1, 1, HALF_PI, 0, -0.18, [0.86, 1.0]);
    } else {
      put(b.metal, SCULPT.torus(0.056, 0.011, 6), pal.metal, -eyeX, hy + 0.018, eyeZ + 0.028, 1, 1, 1, 0, -0.18, 0, [0.86, 1.0]);
      put(b.accent, SCULPT.taperCyl(0.044, 0.044, 0.010, 5), 0xffb8a0, -eyeX, hy + 0.018, eyeZ + 0.025, 1, 1, 1, HALF_PI, 0, -0.18, [0.92, 1.0]);
      put(b.metal, SCULPT.taperCyl(0.007, 0.007, 0.22, 5), pal.metal, -eyeX - 0.068, hy - 0.09, eyeZ - 0.02, 1, 1, 1, -0.22, 0, -0.14);
    }
    return true;
  },

  buildTorso(b, ctx) {
    const { K, pal, lite } = ctx;
    const hT = K.neckY - K.hipY;
    const rw = K.waistW * 0.45;
    const rc = K.shW * 0.39;
    const segs = lite ? 5 : 7;

    // Tall slender terracotta studio knit cardigan over charcoal turtleneck
    put(
      b.matte,
      SCULPT.lathe([
        [rw * 0.96, 0],
        [rw * 0.92, hT * 0.32],
        [rc * 1.00, hT * 0.86],
        [rc * 0.50, hT * 1.00],
      ], segs),
      pal.matte,
      0, K.hipY, 0,
      1.0, 1.0, 0.68,
      0, 0, 0,
      [0.72, 1.0]
    );

    // Charcoal turtleneck collar + central V-placket
    put(b.matte, SCULPT.taperCyl(0.115, 0.135, 0.11, segs), 0x2d3436, 0, K.neckY - 0.03, 0.0, 1, 1, 0.95);
    put(b.matte, SCULPT.wedge(0.11, hT * 0.44, 0.04), 0x2d3436, 0, K.hipY + hT * 0.70, rc * 0.66, 1, 1, 1, PI, 0, 0);

    // Hip-slung leather PR review pin-satchel (+X left hip) with protruding pushpins
    put(
      b.matte,
      lite ? SCULPT.wedge(0.14, 0.22, 0.24) : SCULPT.bevelBox(0.14, 0.22, 0.24, 0.028),
      0x3b221a,
      rw * 1.16, K.hipY + 0.06, -0.08,
      1, 1, 1,
      0, 0.18, -0.12,
      [0.74, 0.98]
    );
    if (!lite) {
      putSym(b.matte, SCULPT.wedge(0.085, hT * 0.48, 0.045), 0xc85d45, 0.10, K.hipY + hT * 0.68, rc * 0.69, 1, 1, 1, -0.05, 0.15, -0.24);
      put(b.accent, SCULPT.taperCyl(0.026, 0.010, 0.065, 5), 0xff7755, rw * 1.20, K.hipY + 0.20, -0.02, 1, 1, 1, 0.12, 0, -0.25, [0.95, 1.0]);
      put(b.accent, SCULPT.taperCyl(0.026, 0.010, 0.065, 5), 0x55efc4, rw * 1.22, K.hipY + 0.20, -0.10, 1, 1, 1, -0.12, 0, -0.28, [0.95, 1.0]);
    }
    return true;
  },

  buildSecondary(sec, ctx) {
    const { pal, lite } = ctx;

    // Flared split terracotta cardigan coat tails (coatL / coatR)
    put(sec.coatL.matte, SCULPT.wedge(0.30, 0.72, 0.095), pal.matte, 0.05, -0.35, -0.02, 1, 1, 1.12, 0.10, 0.26, 0.12, [0.72, 0.98]);
    put(sec.coatR.matte, SCULPT.wedge(0.30, 0.72, 0.095), pal.matte, -0.05, -0.35, -0.02, 1, 1, 1.12, 0.10, -0.26, -0.12, [0.72, 0.98]);

    // 3 Orbiting review pin orbs (crimson, cyan/mint, gold) in orbitFocus
    const r = 0.24;
    const cols = [0xff5252, 0x55efc4, 0xffc048];
    for (let i = 0; i < 3; i++) {
      const a = (i * PI * 2) / 3;
      const ox = Math.cos(a) * r;
      const oz = Math.sin(a) * r;
      const oy = (i - 1) * 0.045;
      put(
        sec.orbitFocus.accent,
        SCULPT.taperCyl(0.048, 0.0, 0.11, 5),
        cols[i],
        ox, oy, oz,
        1, 1, 1,
        0, -a, 0.22,
        [0.92, 1.0]
      );
      if (!lite) {
        put(sec.orbitFocus.metal, SCULPT.taperCyl(0.012, 0.012, 0.055, 5), pal.metal, ox, oy - 0.06, oz, 1, 1, 1);
      }
    }
    return true;
  },

  buildWeaponR(b, ctx) {
    const { pal, lite } = ctx;
    const segs = lite ? 5 : 6;

    // Crimson Red-Ink Fountain Pen Spear (+Y forward, sharp nib reaching 0.82)
    put(b.matte, SCULPT.taperCyl(0.044, 0.032, 0.78, segs), 0xb83a2d, 0, 0.14, 0, 1, 1, 1, 0, 0, 0, [0.76, 1.0]);
    put(b.metal, SCULPT.taperCyl(0.052, 0.046, 0.10, segs), pal.metal, 0, 0.56, 0, 1, 1, 1, 0, 0, 0, [0.84, 1.0]);
    // Sharp tapered glowing crimson nib tip at weapon_tip (0.82)
    put(b.accent, SCULPT.taperCyl(0.0, 0.044, 0.24, 5), 0xff5252, 0, 0.73, 0, 1, 1, 0.55, 0, 0, 0, [0.96, 1.0]);

    if (!lite) {
      put(b.metal, SCULPT.wedge(0.092, 0.10, 0.028), pal.metal, 0, 0.64, 0, 1, 1, 1, 0, 0, 0, [0.86, 1.0]);
      put(b.metal, SCULPT.wedge(0.022, 0.24, 0.022), pal.metal, 0, 0.34, -0.052, 1, 1, 1);
    }
  },

  buildWeaponL(b, ctx) {
    const { lite } = ctx;
    // Floating PR diff-sheet with red/mint diff lines
    put(b.matte, SCULPT.wedge(0.22, 0.26, 0.024), 0xebe6df, 0, 0.18, 0, 1, 1, 1, -0.18, 0, 0, [0.86, 1.0]);
    if (!lite) {
      put(b.accent, SCULPT.wedge(0.15, 0.028, 0.016), 0xff5252, 0, 0.23, -0.018, 1, 1, 1, -0.18, 0, 0, [0.95, 1.0]);
      put(b.accent, SCULPT.wedge(0.15, 0.028, 0.016), 0x55efc4, 0, 0.15, -0.016, 1, 1, 1, -0.18, 0, 0, [0.95, 1.0]);
    }
  },
};

// =============================================================================
// 5. BARISTA — Brew, the Office Barista (A6_PACK_SUPPORT)
// =============================================================================
const BARISTA_PROFILE = {
  archetype: 'A6_PACK_SUPPORT',
  scale: [0.98, 1.02],
  locomotionMode: 'biped',
  attackFamily: 'RANGED_WAND_CAST',
  fidget: 'mug',
  castMap: {
    Q: 'cast_thrust',
    W: 'cast_channel',
    E: 'cast_sweep',
    R: 'cast_channel',
  },
  palette: {
    matte: 0x6f4e37,
    metal: 0xc87d4b,
    accent: 0xffd27d,
    skin: 0xdfb088,
    hair: 0x2b221c, // Drives dark espresso cafe trousers in buildDefaultLeg
    trim: 0xf5e6d3,
    emissiveIdle: 0.68,
    emissiveCast: 1.95,
  },
  weaponTipOffset: [0.00, 0.64, 0.04],

  buildHead(b, ctx) {
    const { lite } = ctx;
    const { hy, rx, ry } = buildFaceBase(b, ctx, 0.21, 0.21);
    const segs = lite ? 5 : 7;

    // Iconic Tweed Flatcap (flattened forward-pitched crown + curved front bill)
    put(
      b.matte,
      SCULPT.lathe([
        [rx * 1.12, 0.0],
        [rx * 1.22, ry * 0.28],
        [0.001, ry * 0.56],
      ], segs),
      0x6f4e37,
      0, hy + ry * 0.42, 0.03,
      1.0, 1.0, 1.12,
      0.16, 0, 0,
      [0.78, 1.0]
    );
    put(
      b.matte,
      lite ? SCULPT.wedge(rx * 1.72, 0.036, 0.20) : SCULPT.bevelBox(rx * 1.72, 0.034, 0.20, 0.012),
      0x4a3320,
      0, hy + ry * 0.36, rx * 1.16,
      1, 1, 1,
      0.14, 0, 0,
      [0.76, 1.0]
    );
    if (!lite) {
      // Neat espresso barista mustache
      putSym(b.matte, SCULPT.wedge(0.075, 0.034, 0.030), 0x3a2518, 0.048, hy - 0.068, rx * 0.94, 1, 1, 1, 0, 0.18, -0.20);
    }
    return true;
  },

  buildTorso(b, ctx) {
    const { K, lite } = ctx;
    const hT = K.neckY - K.hipY;
    const rw = K.waistW * 0.46;
    const rc = K.shW * 0.39;
    const segs = lite ? 5 : 7;

    // Rolled-sleeve cream shirt torso
    put(
      b.matte,
      SCULPT.lathe([
        [rw * 0.94, 0],
        [rw * 1.00, hT * 0.32],
        [rc * 0.98, hT * 0.80],
        [rc * 0.54, hT * 1.00],
      ], segs),
      0xf5e6d3,
      0, K.hipY, 0,
      1.0, 1.0, 0.78,
      0, 0, 0,
      [0.74, 1.0]
    );

    // Full-length leather barista apron bib + waist tie
    put(
      b.matte,
      SCULPT.wedge(rc * 1.42, hT * 0.80, 0.11),
      0x4a3320,
      0, K.hipY + hT * 0.42, rc * 0.64,
      1, 1, 1,
      -0.04, 0, 0,
      [0.72, 0.98]
    );
    put(b.matte, SCULPT.taperCyl(rw * 1.04, rw * 1.06, 0.08, segs), 0x4a3320, 0, K.hipY + hT * 0.22, 0, 1.02, 1, 0.82);

    if (!lite) {
      // Crisp crimson bowtie at collar + front tool pocket
      putSym(b.matte, SCULPT.wedge(0.075, 0.055, 0.035), 0xb83232, 0.052, K.neckY - 0.08, rc * 0.70, 1, 1, 1, 0, 0, HALF_PI);
      put(b.matte, SCULPT.wedge(0.24, 0.15, 0.04), 0x3b2617, 0, K.hipY + hT * 0.28, rc * 0.75, 1, 1, 1);
    }
    return true;
  },

  buildSecondary(sec, ctx) {
    const { pal, lite } = ctx;
    const p = sec.packRig;
    const segs = lite ? 5 : 7;

    // Prominent Pressurized Copper Espresso Boiler Backpack
    put(
      p.metal,
      SCULPT.lathe([
        [0.001, -0.26],
        [0.22, -0.22],
        [0.22, 0.22],
        [0.001, 0.30],
      ], segs),
      pal.metal,
      0, 0.02, -0.14,
      1.05, 1.0, 0.95,
      0, 0, 0,
      [0.74, 1.0]
    );

    // Dual angled brass top steam-vent relief chimneys + pressure gauge
    putSym(p.metal, SCULPT.taperCyl(0.034, 0.042, 0.24, 5), 0xe0b84c, 0.14, 0.36, -0.14, 1, 1, 1, 0, 0, -0.22);

    if (lite) {
      put(p.accent, SCULPT.taperCyl(0.075, 0.075, 0.032, 5), 0xffd27d, 0, 0.18, -0.36, 1, 1, 1, HALF_PI, 0, 0, [0.94, 1.0]);
    } else {
      put(p.metal, SCULPT.taperCyl(0.11, 0.18, 0.08, 6), 0xe0b84c, 0, 0.31, -0.14, 1, 1, 1, 0, 0, 0, [0.84, 1.0]);
      // Twin brass pressure gauges with glowing crema dials
      putSym(p.metal, SCULPT.taperCyl(0.068, 0.068, 0.038, 5), 0xe0b84c, 0.11, 0.22, -0.32, 1, 1, 1, HALF_PI - 0.30, 0, 0);
      putSym(p.accent, SCULPT.taperCyl(0.050, 0.050, 0.020, 5), 0xffd27d, 0.11, 0.23, -0.34, 1, 1, 1, HALF_PI - 0.30, 0, 0, [0.95, 1.0]);
      // Crimson steam valve wheel on right chimney + rear sight-glass strip
      put(p.metal, SCULPT.taperCyl(0.048, 0.048, 0.020, 5), 0xb83232, 0.21, 0.42, -0.14, 1, 1, 1, 0, 0, HALF_PI);
      put(p.accent, SCULPT.wedge(0.048, 0.26, 0.03), 0xc8864a, 0, -0.02, -0.36, 1, 1, 1, 0, 0, 0, [0.92, 1.0]);
    }
    return true;
  },

  buildWeaponR(b, ctx) {
    const { lite } = ctx;
    const segs = lite ? 5 : 7;

    // Steaming Espresso Portafilter / Shot-Mug Cannon (+Y forward to 0.64)
    put(b.matte, SCULPT.taperCyl(0.034, 0.040, 0.30, 5), 0x2b221c, 0, 0.06, 0, 1, 1, 1);
    put(b.metal, SCULPT.taperCyl(0.145, 0.115, 0.22, segs), 0xe0b84c, 0, 0.36, 0, 1, 1, 1, 0, 0, 0, [0.80, 1.0]);
    put(b.accent, SCULPT.taperCyl(0.12, 0.12, 0.032, segs), 0xffd27d, 0, 0.47, 0, 1, 1, 1, 0, 0, 0, [0.95, 1.0]);

    // Twin forward brass extraction spouts reaching weapon_tip (0.64)
    if (lite) {
      put(b.metal, SCULPT.taperCyl(0.028, 0.045, 0.16, 5), 0xe0b84c, 0, 0.56, 0.02, 1, 1, 1, 0.14, 0, 0);
    } else {
      putSym(b.metal, SCULPT.taperCyl(0.022, 0.034, 0.16, 5), 0xe0b84c, 0.052, 0.56, 0.02, 1, 1, 1, 0.14, 0, -0.14);
    }
  },

  buildWeaponL(b, ctx) {
    const { lite } = ctx;
    const segs = lite ? 5 : 7;

    // Stainless Milk Frother Pitcher
    put(b.metal, SCULPT.taperCyl(0.088, 0.115, 0.22, segs), 0xcfd8dc, 0, 0.16, 0, 1, 1, 1, 0, 0, 0, [0.80, 1.0]);
    if (!lite) {
      put(b.matte, SCULPT.taperCyl(0.078, 0.078, 0.024, 6), 0xf5e6d3, 0, 0.27, 0, 1, 1, 1);
      put(b.metal, SCULPT.wedge(0.045, 0.08, 0.055), 0xcfd8dc, 0, 0.27, -0.09, 1, 1, 1, -0.45, 0, 0);
      put(b.metal, SCULPT.wedge(0.028, 0.15, 0.07), 0xcfd8dc, 0, 0.16, 0.12, 1, 1, 1);
    }
  },
};

// =============================================================================
// 6. ONCALL — Pager, the On-Call SRE (A8_MOBILITY_RIDER)
// =============================================================================
const ONCALL_PROFILE = {
  archetype: 'A8_MOBILITY_RIDER',
  scale: [1.02, 1.00],
  locomotionMode: 'biped',
  attackFamily: 'MELEE_JAB',
  fidget: 'watch',
  castMap: {
    Q: 'cast_dash',
    W: 'cast_thrust',
    E: 'cast_slam',
    R: 'cast_channel',
  },
  palette: {
    matte: 0x2b2d42,
    metal: 0x8c9aa8,
    accent: 0xff5252,
    skin: 0xebcbb2,
    hair: 0x232638, // Drives baggy midnight sweatpants in buildDefaultLeg
    trim: 0x39406b,
    emissiveIdle: 0.82,
    emissiveCast: 2.25,
  },
  weaponTipOffset: [0.00, 0.56, 0.03],

  buildHead(b, ctx) {
    const { pal, lite } = ctx;
    const { hy, rx, ry } = buildFaceBase(b, ctx, 0.205, 0.21);
    const segs = lite ? 5 : 7;

    // Disheveled dark 3-AM hair crown
    put(
      b.matte,
      SCULPT.lathe([
        [rx * 1.04, 0.0],
        [rx * 0.86, ry * 0.56],
        [0.001, ry * 0.82],
      ], segs),
      0x1b1d2b,
      0, hy + ry * 0.24, -0.02,
      1.02, 1.0, 1.04,
      -0.10, 0, 0,
      [0.74, 0.98]
    );

    // Pushed-up plush navy sleepmask resting across forehead
    put(
      b.matte,
      lite ? SCULPT.wedge(rx * 1.72, 0.095, 0.075) : SCULPT.bevelBox(rx * 1.72, 0.095, 0.075, 0.024),
      0x39406b,
      0, hy + ry * 0.52, rx * 0.92,
      1, 1, 1,
      -0.22, 0, 0,
      [0.80, 1.0]
    );

    // Single-ear SRE Comms Headset (crown yoke + right earcup + glowing boom mic)
    if (lite) {
      put(b.matte, SCULPT.taperCyl(0.068, 0.068, 0.055, 5), 0x1d2030, -rx * 1.08, hy + 0.02, 0.0, 1, 1, 1, 0, 0, HALF_PI);
      put(b.metal, SCULPT.taperCyl(0.012, 0.012, 0.22, 5), pal.metal, -rx * 0.90, hy - 0.05, 0.13, 1, 1, 1, HALF_PI + 0.18, 0, -0.45);
    } else {
      put(b.matte, SCULPT.taperCyl(rx * 1.08, rx * 1.08, 0.028, 6), 0x1d2030, 0, hy + ry * 0.48, -0.01, 1, 1, 1, -0.10, 0, 0);
      put(b.metal, SCULPT.torus(rx * 1.12, 0.016, 7), pal.metal, 0, hy + ry * 0.34, 0.0, 1.02, 0.98, 1.0, 0, 0, 0, [0.82, 1.0]);
      put(b.matte, SCULPT.taperCyl(0.068, 0.068, 0.055, 6), 0x1d2030, -rx * 1.08, hy + 0.02, 0.0, 1, 1, 1, 0, 0, HALF_PI);
      put(b.metal, SCULPT.taperCyl(0.010, 0.012, 0.22, 5), pal.metal, -rx * 0.90, hy - 0.05, 0.13, 1, 1, 1, HALF_PI + 0.18, 0, -0.45);
      put(b.accent, SCULPT.taperCyl(0.020, 0.020, 0.034, 5), 0xff5252, -rx * 0.44, hy - 0.09, rx * 1.12, 1, 1, 1, HALF_PI, 0, 0, [0.96, 1.0]);
    }
    return true;
  },

  buildTorso(b, ctx) {
    const { K, pal, lite } = ctx;
    const hT = K.neckY - K.hipY;
    const rw = K.waistW * 0.48;
    const rc = K.shW * 0.42;
    const segs = lite ? 5 : 7;

    // Rumpled midnight-indigo 3-AM hoodie torso
    put(
      b.matte,
      SCULPT.lathe([
        [rw * 0.96, 0],
        [rw * 1.06, hT * 0.28],
        [rc * 1.02, hT * 0.84],
        [rc * 0.56, hT * 1.00],
      ], segs),
      pal.matte,
      0, K.hipY, 0,
      1.02, 1.0, 0.78,
      0, 0, 0,
      [0.72, 1.0]
    );

    // Bunched hood cowl draped around neck + front kangaroo pocket
    put(b.matte, SCULPT.taperCyl(0.20, 0.24, 0.12, segs), 0x232638, 0, K.neckY - 0.05, -0.04, 1.08, 1, 1.08);
    put(
      b.matte,
      lite ? SCULPT.wedge(0.38, 0.20, 0.08) : SCULPT.bevelBox(0.38, 0.20, 0.08, 0.022),
      0x232638,
      0, K.hipY + hT * 0.28, rc * 0.72,
      1, 1, 1,
      0, 0, 0,
      [0.74, 0.98]
    );

    if (!lite) {
      // Uneven hoodie drawstrings + clipped hip battery pack
      put(b.matte, SCULPT.taperCyl(0.010, 0.010, 0.24, 5), 0x9aa6b4, 0.065, K.shY - 0.04, rc * 0.76, 1, 1, 1, 0.06, 0, 0.08);
      put(b.matte, SCULPT.taperCyl(0.010, 0.010, 0.18, 5), 0x9aa6b4, -0.065, K.shY - 0.01, rc * 0.76, 1, 1, 1, 0.06, 0, -0.10);
      put(b.metal, SCULPT.wedge(0.11, 0.14, 0.07), 0x6a7684, -rw * 1.06, K.hipY + hT * 0.18, 0.04, 1, 1, 1);
    }
    return true;
  },

  buildSecondary(sec, ctx) {
    const { pal, lite } = ctx;
    const p = sec.packRig;
    const segs = lite ? 5 : 7;

    // Towering Multi-Antenna Emergency Pager-Strobe Pack (A8 signature silhouette)
    put(
      p.matte,
      lite ? SCULPT.wedge(0.46, 0.48, 0.22) : SCULPT.bevelBox(0.46, 0.50, 0.22, 0.045),
      0x1d2030,
      0, 0.04, -0.12,
      1, 1, 1,
      0, 0, 0,
      [0.74, 0.98]
    );

    // Tall Crimson Strobe Beacon Mast rising well above head height
    put(p.metal, SCULPT.taperCyl(0.048, 0.062, 0.36, 5), pal.metal, 0, 0.46, -0.12, 1, 1, 1, 0, 0, 0, [0.80, 1.0]);
    put(
      p.accent,
      SCULPT.lathe([
        [0.095, 0.0],
        [0.100, 0.14],
        [0.001, 0.22],
      ], segs),
      0xff5252,
      0, 0.64, -0.12,
      1, 1, 1,
      0, 0, 0,
      [0.95, 1.0]
    );

    // Twin tall splayed high-gain whip antennas
    putSym(p.metal, SCULPT.taperCyl(0.011, 0.022, 0.84, 5), 0x9aa6b4, 0.22, 0.68, -0.12, 1, 1, 1, 0, 0, -0.18);

    if (!lite) {
      // Protective steel beacon cage ring + glowing whip tips + center dipole + amber status strip
      putSym(p.accent, SCULPT.taperCyl(0.026, 0.026, 0.045, 5), 0xff5252, 0.30, 1.09, -0.12, 1, 1, 1, 0, 0, 0, [0.96, 1.0]);
      put(p.metal, SCULPT.torus(0.135, 0.014, 6), pal.metal, 0, 0.72, -0.12, 1, 1, 1, HALF_PI, 0, 0);
      put(p.metal, SCULPT.taperCyl(0.010, 0.018, 0.56, 5), pal.metal, -0.10, 0.54, -0.18, 1, 1, 1, -0.14, 0, 0.08);
      put(p.metal, SCULPT.wedge(0.36, 0.30, 0.05), 0x6a7684, 0, 0.04, -0.24, 1, 1, 1);
      put(p.accent, SCULPT.wedge(0.28, 0.048, 0.03), 0xffad33, 0, 0.20, -0.25, 1, 1, 1, 0, 0, 0, [0.95, 1.0]);
    }
    return true;
  },

  buildWeaponR(b, ctx) {
    const { pal, lite } = ctx;

    // Chunky Glowing Urgent 90s Incident Pager Handset (+Y forward to 0.56, -Z LCD face)
    put(
      b.matte,
      lite ? SCULPT.wedge(0.18, 0.32, 0.10) : SCULPT.bevelBox(0.18, 0.32, 0.10, 0.024),
      0x1d2030,
      0, 0.16, 0,
      1, 1, 1,
      0, 0, 0,
      [0.76, 1.0]
    );
    // Backlit retro-green LCD readout + stubby top antenna reaching weapon_tip (0.56)
    put(b.accent, SCULPT.wedge(0.13, 0.14, 0.024), 0x7dffb0, 0, 0.22, -0.056, 1, 1, 1, 0, 0, 0, [0.95, 1.0]);
    put(b.metal, SCULPT.taperCyl(0.014, 0.024, 0.26, 5), pal.metal, 0.04, 0.43, 0.01, 1, 1, 1);

    if (!lite) {
      // Crimson urgent broadcast button + metallic bumper rails + glowing antenna tip
      put(b.accent, SCULPT.taperCyl(0.034, 0.036, 0.032, 5), 0xff5252, 0, 0.09, -0.058, 1, 1, 1, HALF_PI, 0, 0, [0.96, 1.0]);
      putSym(b.metal, SCULPT.wedge(0.026, 0.28, 0.11), 0x9aa6b4, 0.095, 0.16, 0, 1, 1, 1);
      put(b.accent, SCULPT.taperCyl(0.022, 0.022, 0.032, 5), 0xff5252, 0.04, 0.56, 0.01, 1, 1, 1, 0, 0, 0, [0.96, 1.0]);
    }
  },

  buildWeaponL(b, ctx) {
    const { pal, lite } = ctx;
    const segs = lite ? 5 : 6;

    // 3-AM Coffee IV Flask (espresso reservoir + brushed-metal IV drip cap + gauge)
    put(b.matte, SCULPT.taperCyl(0.072, 0.088, 0.24, segs), 0x5c3820, 0, 0.16, 0, 1, 1, 0.82, 0, 0, 0, [0.76, 1.0]);
    put(b.metal, SCULPT.taperCyl(0.042, 0.056, 0.07, 5), pal.metal, 0, 0.31, 0, 1, 1, 1);
    if (!lite) {
      put(b.accent, SCULPT.wedge(0.032, 0.16, 0.022), 0xffad33, 0, 0.16, -0.075, 1, 1, 1, 0, 0, 0, [0.94, 1.0]);
      put(b.matte, SCULPT.wedge(0.14, 0.18, 0.024), 0xe8e6e1, 0.08, 0.16, 0.04, 1, 1, 1, 0, 0.32, 0);
    }
  },
};

let _registered = false;

export function registerBatch3Champions() {
  if (_registered) return;
  _registered = true;
  registerChampionProfile('sprint', SPRINT_PROFILE);
  registerChampionProfile('cache', CACHE_PROFILE);
  registerChampionProfile('hr', HR_PROFILE);
  registerChampionProfile('lint', LINT_PROFILE);
  registerChampionProfile('barista', BARISTA_PROFILE);
  registerChampionProfile('oncall', ONCALL_PROFILE);
}

registerBatch3Champions();
