// units/champions-b1.js - Batch 1 bespoke non-boxy 3D champion profiles
// (pixel, stack, ops, tester, zero, model) for Three.js r160 procedural rig.
// Author: Duke Nguyen (duc.nguyen@onethesis.com)

import * as THREE from 'three';
import { registerChampionProfile, SCULPT, addPart } from './proc-archetypes.js';

const PI = Math.PI;
const DARK_CHARCOAL = 0x1a1f2b;
const OBSIDIAN = 0x11111e;
const EYE_DARK = 0x161a24;
const SAFETY_YELLOW = 0xffd23f;
const MAGENTA = 0xff4fa3;
const BRASS = 0xd4a23e;

let _registered = false;

/**
 * Place a single-use geometry into a role bucket and immediately dispose it
 * (addPart clones the geometry internally).
 */
function placeOnce(bucket, geo, colorHex, x, y, z, sx, sy, sz, rx, ry, rz, ao) {
  addPart(bucket, geo, colorHex, x, y, z, sx, sy, sz, rx, ry, rz, ao);
  geo.dispose();
}

/**
 * Shared sculpted ovoid humanoid head (lathe cranium + tapered neck + optional eyes).
 * Keeps triangle counts strictly within LOD0/LOD1 budgets without hair clipping.
 */
function addBaseHead(b, ctx, opts = null) {
  const { K, pal, lite } = ctx;
  const wMul = (opts && opts.wMul) || 1.0;
  const hMul = (opts && opts.hMul) || 1.0;
  const skipEyes = !!(opts && opts.skipEyes);
  const segs = lite ? 5 : 7;
  const hy = K.headY;
  const rx = 0.205 * wMul;
  const ry = 0.215 * hMul;

  const headGeo = SCULPT.lathe([
    [0.001, -ry * 0.94],
    [rx * 0.72, -ry * 0.66],
    [rx * 1.00, ry * 0.12],
    [rx * 0.76, ry * 0.80],
    [0.001, ry * 1.02],
  ], segs);
  placeOnce(b.matte, headGeo, pal.skin, 0, hy, 0, 1, 1, 0.95, 0, 0, 0, [0.80, 1.0]);

  const neckGeo = SCULPT.taperCyl(0.08 * wMul, 0.10 * wMul, 0.13, 5);
  placeOnce(b.matte, neckGeo, pal.skin, 0, 0.03, 0, 1, 1, 1, 0, 0, 0, [0.72, 0.94]);

  if (!skipEyes && !lite) {
    const eyeGeo = new THREE.OctahedronGeometry(0.022, 0);
    const ez = rx * 0.92;
    const ex = rx * 0.36;
    addPart(b.matte, eyeGeo, EYE_DARK, -ex, hy + 0.02, ez, 1, 1.1, 0.55, 0, 0, 0, [0.9, 1.0]);
    addPart(b.matte, eyeGeo, EYE_DARK, ex, hy + 0.02, ez, 1, 1.1, 0.55, 0, 0, 0, [0.9, 1.0]);
    eyeGeo.dispose();
  }
}

/**
 * Shared sculpted V-taper lathe torso base.
 */
function addVTorso(b, K, colorHex, depthRatio, segs) {
  const hTorso = K.neckY - K.hipY;
  const rw = K.waistW * 0.45;
  const rc = K.shW * 0.38;
  const latheGeo = SCULPT.lathe([
    [rw * 0.88, 0],
    [rw * 1.02, hTorso * 0.24],
    [rc * 0.98, hTorso * 0.78],
    [rc * 0.52, hTorso * 1.0],
  ], segs);
  placeOnce(b.matte, latheGeo, colorHex, 0, K.hipY, 0, 1, 1, depthRatio, 0, 0, 0, [0.74, 1.0]);
}

// ============================================================================
// 1. PIXEL - The Frontend Wizard (A4_COAT_MAGE, [1.00, 0.95])
// ============================================================================
const PIXEL_PROFILE = {
  archetype: 'A4_COAT_MAGE',
  scale: [1.00, 0.95],
  palette: {
    matte: 0x232e42,
    metal: 0xc4d0dc,
    accent: 0x39c2ff,
    skin: 0xf3cfb3,
    hair: 0x1c1e2a,
    trim: 0x1b2230,
    emissiveIdle: 0.75,
    emissiveCast: 2.00,
  },
  attackFamily: 'RANGED_WAND_CAST',
  castMap: {
    Q: 'cast_thrust',
    W: 'cast_thrust',
    E: 'cast_dash',
    R: 'cast_channel',
  },
  fidget: 'stylus',
  weaponTipOffset: [0, 0.68, 0],

  buildTorso(b, ctx) {
    const { K, pal, lite } = ctx;
    const segs = lite ? 5 : 7;
    const hTorso = K.neckY - K.hipY;
    const midY = K.hipY + hTorso * 0.54;

    // Slender charcoal turtleneck inner bodice
    addVTorso(b, K, pal.trim, 0.68, segs);

    // High turtleneck collar
    const collar = SCULPT.taperCyl(0.145, 0.165, 0.11, segs);
    placeOnce(b.matte, collar, pal.trim, 0, K.neckY - 0.04, 0, 1, 1, 0.92, 0, 0, 0, [0.80, 1.0]);

    // Open studio-cardigan outer lapels framing the turtleneck
    const lapel = SCULPT.wedge(0.18, hTorso * 0.74, 0.09);
    addPart(b.matte, lapel, pal.matte, 0.15, midY - 0.02, 0.18, 1, 1, 1, 0.04, 0.18, -0.10, [0.74, 1.0]);
    addPart(b.matte, lapel, pal.matte, -0.15, midY - 0.02, 0.18, 1, 1, 1, 0.04, -0.18, 0.10, [0.74, 1.0]);
    lapel.dispose();

    // Slim woven waist belt
    const belt = SCULPT.taperCyl(K.waistW * 0.48, K.waistW * 0.50, 0.075, segs);
    placeOnce(b.matte, belt, DARK_CHARCOAL, 0, K.hipY + hTorso * 0.15, 0, 1.02, 1, 0.72, 0, 0, 0, [0.74, 0.95]);

    if (!lite) {
      // Cardigan back panel flare + cyan lapel piping
      const backCoat = SCULPT.wedge(0.46, hTorso * 0.72, 0.10);
      placeOnce(b.matte, backCoat, pal.matte, 0, midY - 0.04, -0.18, 1, 1, 1, -0.05, 0, 0, [0.72, 0.98]);

      const pipe = SCULPT.taperCyl(0.013, 0.013, hTorso * 0.66, 5);
      addPart(b.accent, pipe, pal.accent, 0.085, midY - 0.01, 0.23, 1, 1, 1, 0.04, 0, -0.10, [0.92, 1.0]);
      addPart(b.accent, pipe, pal.accent, -0.085, midY - 0.01, 0.23, 1, 1, 1, 0.04, 0, 0.10, [0.92, 1.0]);
      pipe.dispose();
    }
    return true;
  },

  buildHead(b, ctx) {
    const { K, pal, lite } = ctx;
    const hy = K.headY;
    addBaseHead(b, ctx, { wMul: 0.98, hMul: 1.04 });

    if (!lite) {
      // Cropped side-swept studio hair shell tucked under beret
      const hair = SCULPT.dome(0.215, 6);
      placeOnce(b.matte, hair, pal.hair, 0.01, hy + 0.04, -0.03, 1.02, 0.88, 1.02, -0.18, 0, 0.08, [0.74, 0.98]);
    }

    // Asymmetric tilted magenta French beret (+0.26 rad tilt over right temple)
    const beretGeo = SCULPT.lathe([
      [0.16, 0.00],
      [0.30, 0.05],
      [0.27, 0.13],
      [0.12, 0.175],
      [0.001, 0.185],
    ], lite ? 6 : 9);
    placeOnce(b.matte, beretGeo, MAGENTA, -0.045, hy + 0.145, -0.01, 1.05, 1.0, 1.08, -0.10, 0, 0.26, [0.76, 1.0]);

    // 4-pixel geometric pin badge on front-left beret rim
    const pix = new THREE.OctahedronGeometry(0.025, 0);
    if (lite) {
      addPart(b.accent, pix, pal.accent, 0.10, hy + 0.22, 0.20, 1.4, 1.4, 0.8, -0.12, 0.42, 0.24, [0.95, 1.0]);
    } else {
      const stem = SCULPT.taperCyl(0.012, 0.016, 0.055, 5);
      placeOnce(b.matte, stem, MAGENTA, -0.09, hy + 0.31, -0.02, 1, 1, 1, -0.10, 0, 0.32, [0.85, 1.0]);

      const pinBack = SCULPT.wedge(0.11, 0.11, 0.022);
      placeOnce(b.metal, pinBack, pal.metal, 0.10, hy + 0.225, 0.20, 1, 1, 1, -0.12, 0.42, 0.24, [0.85, 1.0]);

      const offs = [
        [-0.022, 0.022, pal.accent],
        [0.022, 0.022, MAGENTA],
        [-0.022, -0.022, MAGENTA],
        [0.022, -0.022, pal.accent],
      ];
      for (let i = 0; i < 4; i++) {
        const [ox, oy, col] = offs[i];
        addPart(b.accent, pix, col, 0.105 + ox, hy + 0.225 + oy, 0.22, 1, 1, 0.6, -0.12, 0.42, 0.24, [0.96, 1.0]);
      }
    }
    pix.dispose();
    return true;
  },

  buildSecondary(sec, ctx) {
    const { pal, lite } = ctx;

    // Split flared studio-cardigan tails (coatL / coatR) with cyan edge trim
    const skirt = SCULPT.wedge(0.32, 0.68, 0.08);
    addPart(sec.coatL.matte, skirt, pal.matte, 0.05, -0.33, -0.03, 1, 1, 1.12, 0.10, 0.28, 0.14, [0.72, 0.98]);
    addPart(sec.coatR.matte, skirt, pal.matte, -0.05, -0.33, -0.03, 1, 1, 1.12, 0.10, -0.28, -0.14, [0.72, 0.98]);
    skirt.dispose();

    if (!lite) {
      const hem = SCULPT.taperCyl(0.014, 0.014, 0.30, 5);
      addPart(sec.coatL.accent, hem, pal.accent, 0.07, -0.64, -0.07, 1, 1, 1, 0.10, 0.28, PI * 0.5 + 0.14, [0.95, 1.0]);
      addPart(sec.coatR.accent, hem, pal.accent, -0.07, -0.64, -0.07, 1, 1, 1, 0.10, -0.28, PI * 0.5 - 0.14, [0.95, 1.0]);
      hem.dispose();
    }

    // Orbiting 3D wireframe CSS bounding-box (orbitFocus) with corner resize handles
    const s = 0.11;
    const rail = SCULPT.taperCyl(0.010, 0.010, s * 2, 5);
    addPart(sec.orbitFocus.metal, rail, pal.metal, -s, 0, s, 1, 1, 1);
    addPart(sec.orbitFocus.metal, rail, pal.metal, s, 0, -s, 1, 1, 1);
    addPart(sec.orbitFocus.metal, rail, pal.metal, 0, s, s, 1, 1, 1, 0, 0, PI * 0.5);
    if (!lite) {
      addPart(sec.orbitFocus.metal, rail, pal.metal, 0, -s, -s, 1, 1, 1, 0, 0, PI * 0.5);
      addPart(sec.orbitFocus.metal, rail, pal.metal, s, s, 0, 1, 1, 1, PI * 0.5, 0, 0);
      addPart(sec.orbitFocus.metal, rail, pal.metal, -s, -s, 0, 1, 1, 1, PI * 0.5, 0, 0);
    }
    rail.dispose();

    // Magenta corner resize handle nodes + cyan center anchor
    const node = new THREE.OctahedronGeometry(0.034, 0);
    addPart(sec.orbitFocus.accent, node, MAGENTA, s, s, s, 1, 1, 1, 0, 0, 0, [0.95, 1.0]);
    addPart(sec.orbitFocus.accent, node, MAGENTA, -s, -s, -s, 1, 1, 1, 0, 0, 0, [0.95, 1.0]);
    if (!lite) {
      addPart(sec.orbitFocus.accent, node, MAGENTA, -s, s, -s, 1, 1, 1, 0, 0, 0, [0.95, 1.0]);
      addPart(sec.orbitFocus.accent, node, MAGENTA, s, -s, s, 1, 1, 1, 0, 0, 0, [0.95, 1.0]);
      addPart(sec.orbitFocus.accent, node, pal.accent, 0, 0, 0, 1.25, 1.25, 1.25, 0, 0, 0, [0.95, 1.0]);
    }
    node.dispose();
    return true;
  },

  buildWeaponR(b, ctx) {
    const { pal, lite } = ctx;
    const segs = lite ? 5 : 6;

    // Tapered brushed-aluminum drafting stylus wand (+Y local -> +Z world, tip at +0.68)
    const barrel = SCULPT.taperCyl(0.030, 0.022, 0.54, segs);
    placeOnce(b.metal, barrel, pal.metal, 0, 0.25, 0, 1, 1, 1, 0, 0, 0, [0.80, 1.0]);

    // Charcoal ergonomic rubber grip collar
    const grip = SCULPT.taperCyl(0.036, 0.034, 0.16, segs);
    placeOnce(b.matte, grip, pal.trim, 0, 0.13, 0, 1, 1, 1, 0, 0, 0, [0.76, 0.96]);

    // Glowing cyan conical pressure nib terminating at y = +0.68
    const nib = SCULPT.taperCyl(0.003, 0.032, 0.16, segs);
    placeOnce(b.accent, nib, pal.accent, 0, 0.60, 0, 1, 1, 1, 0, 0, 0, [0.94, 1.0]);

    if (!lite) {
      // Twin magenta shortcut side buttons
      const btn = new THREE.OctahedronGeometry(0.018, 0);
      addPart(b.accent, btn, MAGENTA, 0, 0.28, -0.034, 0.9, 1.8, 0.8, 0, 0, 0, [0.95, 1.0]);
      addPart(b.accent, btn, MAGENTA, 0, 0.37, -0.034, 0.85, 1.5, 0.8, 0, 0, 0, [0.95, 1.0]);
      btn.dispose();
    }
  },

  buildWeaponL(b, ctx) {
    const { pal, lite } = ctx;

    // Open glowing grid-sketch tablet held in left palm (screen faces -Z local -> upward)
    const chassis = lite
      ? SCULPT.wedge(0.36, 0.28, 0.030)
      : SCULPT.bevelBox(0.36, 0.28, 0.030, 0.012);
    placeOnce(b.metal, chassis, pal.metal, 0.04, 0.08, -0.02, 1, 1, 1, 0.18, 0, 0, [0.80, 1.0]);

    const screen = SCULPT.wedge(0.30, 0.22, 0.014);
    placeOnce(b.accent, screen, pal.accent, 0.04, 0.08, -0.038, 1.04, 1.02, 1, 0.18, 0, 0, [0.94, 1.0]);

    if (!lite) {
      // Subtle metallic CSS layout grid dividers + magenta crop tab
      const bar = SCULPT.taperCyl(0.007, 0.007, 0.26, 5);
      addPart(b.metal, bar, pal.trim, 0.04, 0.08, -0.048, 1, 1, 1, 0.18, 0, PI * 0.5);
      addPart(b.metal, bar, pal.trim, 0.04, 0.08, -0.048, 1, 0.72, 1, 0.18, 0, 0);
      bar.dispose();
    }
  },
};

// ============================================================================
// 2. STACK - The Backend Tank (A1_BULWARK, [1.10, 1.15])
// ============================================================================
function buildStackShield(b, ctx, accentHex, locked) {
  const { pal, lite } = ctx;
  const tilt = 0.42;

  const door = lite
    ? SCULPT.wedge(0.46, 0.065, 0.62)
    : SCULPT.bevelBox(0.46, 0.065, 0.62, 0.024);
  placeOnce(b.metal, door, pal.metal, 0.05, 0.08, 0.0, 1, 1, 1, tilt, 0, 0, [0.76, 1.0]);

  const bay = SCULPT.wedge(0.34, 0.036, 0.46);
  placeOnce(b.matte, bay, pal.trim, 0.05, 0.11, 0.0, 1.04, 1, 1.02, tilt, 0, 0, [0.72, 0.94]);

  // Central RBAC permission status bar
  const strip = SCULPT.taperCyl(0.024, 0.024, 0.42, 5);
  placeOnce(b.accent, strip, accentHex, 0.05, 0.135, 0.0, 1, 1, 1, tilt + PI * 0.5, 0, 0, [0.95, 1.0]);

  if (!lite) {
    // Server-rack ventilation louver slats (open vs locked flush in allies stance)
    const slat = SCULPT.wedge(0.32, 0.026, 0.068);
    const slatAngle = tilt + (locked ? 0.0 : 0.36);
    addPart(b.metal, slat, pal.metal, 0.05, 0.125, -0.12, 1, 1, 1, slatAngle, 0, 0, [0.82, 1.0]);
    addPart(b.metal, slat, pal.metal, 0.05, 0.125, 0.12, 1, 1, 1, slatAngle, 0, 0, [0.82, 1.0]);
    slat.dispose();

    const caution = SCULPT.taperCyl(0.018, 0.018, 0.36, 5);
    placeOnce(b.matte, caution, SAFETY_YELLOW, 0.05, 0.12, -0.26, 1, 1, 1, tilt, 0, PI * 0.5, [0.90, 1.0]);
  }
}

function buildStackBackPack(b, ctx, accentHex) {
  const { pal, lite } = ctx;
  const segs = lite ? 5 : 6;

  // Chamfered dorsal PSU housing
  const psu = SCULPT.wedge(0.46, 0.46, 0.22);
  placeOnce(b.matte, psu, pal.trim, 0, 0.02, -0.10, 1, 1, 1, 0, 0, 0, [0.72, 0.98]);

  // Twin vertical RAID drive canisters flanking PSU
  const canister = SCULPT.taperCyl(0.095, 0.095, 0.48, segs);
  addPart(b.metal, canister, pal.metal, 0.22, 0.04, -0.12, 1, 1, 1, 0, 0, 0, [0.78, 1.0]);
  addPart(b.metal, canister, pal.metal, -0.22, 0.04, -0.12, 1, 1, 1, 0, 0, 0, [0.78, 1.0]);
  canister.dispose();

  // RAID activity LED strips
  const led = SCULPT.taperCyl(0.018, 0.018, 0.30, 5);
  addPart(b.accent, led, accentHex, 0.11, 0.04, -0.22, 1, 1, 1, 0, 0, 0, [0.94, 1.0]);
  if (!lite) {
    addPart(b.accent, led, accentHex, -0.11, 0.04, -0.22, 1, 1, 1, 0, 0, 0, [0.94, 1.0]);
  }
  led.dispose();

  if (!lite) {
    const vent = SCULPT.wedge(0.38, 0.08, 0.16);
    placeOnce(b.metal, vent, pal.metal, 0, 0.28, -0.10, 1, 1, 1, 0, 0, 0, [0.85, 1.0]);
  }
}

const STACK_PROFILE = {
  archetype: 'A1_BULWARK',
  scale: [1.10, 1.15],
  palette: {
    matte: 0x3b7a2a,
    metal: 0x9ab0bd,
    accent: 0x7ed957,
    skin: 0xd8a378,
    hair: 0x22262e,
    trim: 0x263238,
    emissiveIdle: 0.70,
    emissiveCast: 2.10,
  },
  attackFamily: 'MELEE_CLEAVE',
  castMap: {
    Q: 'cast_thrust',
    W: 'STANCE_SWAP',
    E: 'cast_slam',
    R: 'cast_slam',
  },
  fidget: 'wrench',
  weaponTipOffset: [0, 0.78, 0],

  buildTorso(b, ctx) {
    const { K, pal, lite } = ctx;
    const segs = lite ? 5 : 6;
    const hTorso = K.neckY - K.hipY;

    // Broad tapered lower utility waist
    const waist = SCULPT.taperCyl(K.shW * 0.34, K.waistW * 0.44, hTorso * 0.48, segs);
    placeOnce(b.matte, waist, pal.trim, 0, K.hipY + hTorso * 0.24, 0, 1.14, 1, 0.80, 0, 0, 0, [0.72, 0.95]);

    // Heavy chamfered server-chassis chest plate
    const chest = lite
      ? SCULPT.wedge(K.shW * 0.72, hTorso * 0.56, 0.50)
      : SCULPT.bevelBox(K.shW * 0.72, hTorso * 0.56, 0.50, 0.08);
    placeOnce(b.matte, chest, pal.matte, 0, K.shY - 0.14, 0.02, 1, 1, 1, 0, 0, 0, [0.76, 1.0]);

    // Heavy server-rack shoulder pauldrons
    const pauldron = SCULPT.wedge(0.38, 0.26, 0.44);
    addPart(b.metal, pauldron, pal.metal, K.shX * 0.82, K.shY + 0.08, 0, 1, 1, 1, 0, 0, -0.28, [0.78, 1.0]);
    addPart(b.metal, pauldron, pal.metal, -K.shX * 0.82, K.shY + 0.08, 0, 1, 1, 1, 0, 0, 0.28, [0.78, 1.0]);
    pauldron.dispose();

    // Utility belt + chest RBAC bar
    const belt = SCULPT.taperCyl(K.waistW * 0.48, K.waistW * 0.49, 0.12, segs);
    placeOnce(b.matte, belt, DARK_CHARCOAL, 0, K.hipY + 0.10, 0, 1.06, 1, 0.82, 0, 0, 0, [0.74, 0.94]);

    const badge = SCULPT.taperCyl(0.026, 0.026, 0.30, 5);
    placeOnce(b.accent, badge, pal.accent, 0, K.shY - 0.10, 0.28, 1, 1, 1, 0, 0, PI * 0.5, [0.95, 1.0]);

    if (!lite) {
      const buckle = SCULPT.wedge(0.18, 0.12, 0.07);
      placeOnce(b.metal, buckle, pal.metal, 0, K.hipY + 0.10, 0.26, 1, 1, 1, 0, 0, 0, [0.86, 1.0]);
    }
    return true;
  },

  buildHead(b, ctx) {
    const { K, pal, lite } = ctx;
    const hy = K.headY;
    addBaseHead(b, ctx, { wMul: 1.12, hMul: 1.02 });

    // Iconic ribbed yellow safety hardhat
    const hatDome = SCULPT.lathe([
      [0.260, 0.00],
      [0.255, 0.08],
      [0.200, 0.18],
      [0.095, 0.225],
      [0.001, 0.235],
    ], lite ? 6 : 8);
    placeOnce(b.matte, hatDome, SAFETY_YELLOW, 0, hy + 0.05, 0, 1.04, 1.0, 1.08, -0.05, 0, 0, [0.78, 1.0]);

    // Raised central hardhat structural ridge + front brim visor
    const ridge = SCULPT.wedge(0.095, 0.08, 0.36);
    placeOnce(b.matte, ridge, SAFETY_YELLOW, 0, hy + 0.26, -0.01, 1, 1, 1, -0.05, 0, 0, [0.88, 1.0]);

    const brim = SCULPT.wedge(0.32, 0.036, 0.16);
    placeOnce(b.matte, brim, SAFETY_YELLOW, 0, hy + 0.065, 0.24, 1, 1, 1, 0.16, 0, 0, [0.82, 1.0]);

    if (!lite) {
      const strobe = new THREE.OctahedronGeometry(0.028, 0);
      placeOnce(b.accent, strobe, pal.accent, 0, hy + 0.17, 0.255, 1, 1, 0.7, 0, 0, 0, [0.95, 1.0]);
    }
    return true;
  },

  buildWeaponR(b, ctx) {
    const { pal, lite } = ctx;
    const segs = lite ? 5 : 7;

    // Brushed-steel maul shaft + grip
    const shaft = SCULPT.taperCyl(0.036, 0.032, 0.56, 5);
    placeOnce(b.metal, shaft, pal.metal, 0, 0.18, 0, 1, 1, 1, 0, 0, 0, [0.76, 1.0]);

    const grip = SCULPT.taperCyl(0.044, 0.044, 0.20, 5);
    placeOnce(b.matte, grip, DARK_CHARCOAL, 0, 0.02, 0, 1, 1, 1, 0, 0, 0, [0.74, 0.94]);

    // 3-tier stacked SQL database platters (apex reaches exact y = +0.78)
    const platter = SCULPT.taperCyl(0.155, 0.155, 0.086, segs);
    addPart(b.metal, platter, pal.metal, 0, 0.47, 0, 1, 1, 1, 0, 0, 0, [0.76, 1.0]);
    addPart(b.metal, platter, pal.metal, 0, 0.60, 0, 1, 1, 1, 0, 0, 0, [0.80, 1.0]);
    addPart(b.metal, platter, pal.metal, 0, 0.73, 0, 0.96, 1, 0.96, 0, 0, 0, [0.86, 1.0]);
    platter.dispose();

    // Glowing emerald query-activity channel rings between platters
    const ring = SCULPT.taperCyl(0.142, 0.142, 0.036, lite ? 5 : 6);
    addPart(b.accent, ring, pal.accent, 0, 0.535, 0, 1, 1, 1, 0, 0, 0, [0.95, 1.0]);
    addPart(b.accent, ring, pal.accent, 0, 0.665, 0, 1, 1, 1, 0, 0, 0, [0.95, 1.0]);
    ring.dispose();

    if (!lite) {
      // Coiled SQL-hook winch collar below first platter
      const winch = SCULPT.taperCyl(0.082, 0.082, 0.045, 6);
      placeOnce(b.metal, winch, pal.metal, 0, 0.39, 0, 1, 1, 1, 0, 0, 0, [0.82, 1.0]);
    }
  },

  buildWeaponL(b, ctx) {
    buildStackShield(b, ctx, ctx.pal.accent, false);
  },

  buildBackProp(b, ctx) {
    buildStackBackPack(b, ctx, ctx.pal.accent);
  },

  buildStances: {
    open: {
      accentColor: 0x7ed957,
      emissiveIdle: 0.70,
      weaponL(b, ctx) {
        buildStackShield(b, ctx, 0x7ed957, false);
      },
      backProp(b, ctx) {
        buildStackBackPack(b, ctx, 0x7ed957);
      },
    },
    allies: {
      accentColor: SAFETY_YELLOW,
      emissiveIdle: 0.72,
      weaponL(b, ctx) {
        buildStackShield(b, ctx, SAFETY_YELLOW, true);
      },
      backProp(b, ctx) {
        buildStackBackPack(b, ctx, SAFETY_YELLOW);
      },
    },
  },
};

// ============================================================================
// 3. OPS - The DevOps Medic (A6_PACK_SUPPORT, [1.00, 1.00])
// ============================================================================
const OPS_PROFILE = {
  archetype: 'A6_PACK_SUPPORT',
  scale: [1.00, 1.00],
  palette: {
    matte: SAFETY_YELLOW,
    metal: 0xb8c2cc,
    accent: 0x39c2ff,
    skin: 0xe8b992,
    hair: 0x23272e,
    trim: 0x333333,
    emissiveIdle: 0.75,
    emissiveCast: 2.10,
  },
  attackFamily: 'RANGED_RIFLE_SNAP',
  castMap: {
    Q: 'cast_channel',
    W: 'cast_thrust',
    E: 'cast_dash',
    R: 'cast_channel',
  },
  fidget: 'wrench',
  weaponTipOffset: [0, 0.56, 0],

  buildTorso(b, ctx) {
    const { K, pal, lite } = ctx;
    const segs = lite ? 5 : 7;
    const hTorso = K.neckY - K.hipY;
    const midY = K.hipY + hTorso * 0.52;

    // Compact charcoal field coveralls torso
    addVTorso(b, K, pal.trim, 0.76, segs);

    // High-visibility safety-yellow technician vest shell
    const vest = SCULPT.taperCyl(K.shW * 0.39, K.waistW * 0.48, hTorso * 0.64, segs);
    placeOnce(b.matte, vest, SAFETY_YELLOW, 0, midY + 0.02, 0, 1.04, 1, 0.80, 0, 0, 0, [0.78, 1.0]);

    // Heavy backpack harness shoulder straps
    const strap = SCULPT.wedge(0.085, hTorso * 0.68, 0.34);
    addPart(b.matte, strap, DARK_CHARCOAL, 0.17, midY + 0.04, 0, 1, 1, 1, 0, 0, 0, [0.74, 0.96]);
    addPart(b.matte, strap, DARK_CHARCOAL, -0.17, midY + 0.04, 0, 1, 1, 1, 0, 0, 0, [0.74, 0.96]);
    strap.dispose();

    // Utility belt
    const belt = SCULPT.taperCyl(K.waistW * 0.50, K.waistW * 0.50, 0.085, segs);
    placeOnce(b.matte, belt, DARK_CHARCOAL, 0, K.hipY + hTorso * 0.14, 0, 1.04, 1, 0.82, 0, 0, 0, [0.72, 0.94]);

    if (!lite) {
      // Silver reflective hi-vis vest stripe + chest fiber port
      const stripe = SCULPT.taperCyl(K.waistW * 0.51, K.waistW * 0.51, 0.045, segs);
      placeOnce(b.metal, stripe, pal.metal, 0, midY - 0.10, 0, 1.06, 1, 0.83, 0, 0, 0, [0.86, 1.0]);

      const port = new THREE.OctahedronGeometry(0.032, 0);
      placeOnce(b.accent, port, pal.accent, 0, midY + 0.08, 0.27, 1, 1, 0.65, 0, 0, 0, [0.95, 1.0]);
    }
    return true;
  },

  buildHead(b, ctx) {
    const { K, pal, lite } = ctx;
    const hy = K.headY;
    addBaseHead(b, ctx, { wMul: 1.05, hMul: 0.98 });

    // Snug charcoal knit tech-cap
    const cap = SCULPT.dome(0.228, 6);
    placeOnce(b.matte, cap, pal.hair, 0, hy + 0.055, -0.01, 1.02, 0.92, 1.00, -0.10, 0, 0, [0.76, 1.0]);

    // Elastic headlamp band wrapping forehead
    const band = SCULPT.taperCyl(0.232, 0.232, 0.046, lite ? 6 : 7);
    placeOnce(b.matte, band, DARK_CHARCOAL, 0, hy + 0.105, 0, 1.02, 1, 0.98, -0.06, 0, 0, [0.78, 0.96]);

    // Chrome miner headlamp bezel + warm glowing optic lens
    const housing = SCULPT.taperCyl(0.065, 0.072, 0.075, 6);
    placeOnce(b.metal, housing, pal.metal, 0, hy + 0.115, 0.215, 1, 1, 1, PI * 0.46, 0, 0, [0.85, 1.0]);

    const lens = lite
      ? new THREE.OctahedronGeometry(0.048, 0)
      : SCULPT.taperCyl(0.054, 0.056, 0.022, 6);
    placeOnce(b.accent, lens, 0xfff3a0, 0, hy + 0.115, 0.252, 1, 1, 1, lite ? 0 : PI * 0.46, 0, 0, [0.96, 1.0]);
    return true;
  },

  buildSecondary(sec, ctx) {
    const { pal, lite } = ctx;
    const segs = lite ? 5 : 6;

    // Bulky YAML Med-Server Backpack (packRig)
    const serverBody = lite
      ? SCULPT.wedge(0.46, 0.56, 0.28)
      : SCULPT.bevelBox(0.46, 0.56, 0.28, 0.05);
    placeOnce(sec.packRig.matte, serverBody, 0x2a303a, 0, 0.02, -0.13, 1, 1, 1, 0, 0, 0, [0.72, 1.0]);

    // Twin side vertical pressure/battery canisters
    const tank = SCULPT.taperCyl(0.082, 0.082, 0.46, segs);
    addPart(sec.packRig.metal, tank, pal.metal, 0.26, 0.0, -0.13, 1, 1, 1, 0, 0, 0, [0.78, 1.0]);
    addPart(sec.packRig.metal, tank, pal.metal, -0.26, 0.0, -0.13, 1, 1, 1, 0, 0, 0, [0.78, 1.0]);
    tank.dispose();

    // Blue-green deployment status LED bars on rear server face
    const ledBar = SCULPT.taperCyl(0.022, 0.022, 0.30, 5);
    addPart(sec.packRig.accent, ledBar, 0x39c2ff, 0, 0.14, -0.28, 1, 1, 1, 0, 0, PI * 0.5, [0.95, 1.0]);
    if (!lite) {
      addPart(sec.packRig.accent, ledBar, 0x7ed957, 0, 0.04, -0.28, 1, 1, 1, 0, 0, PI * 0.5, [0.95, 1.0]);
    }
    ledBar.dispose();

    // Tall whip telemetry antenna + glowing emitter tip
    const mast = SCULPT.taperCyl(0.010, 0.022, 0.46, 5);
    placeOnce(sec.packRig.metal, mast, pal.metal, 0.17, 0.48, -0.12, 1, 1, 1, -0.06, 0, -0.06, [0.84, 1.0]);

    const tip = new THREE.OctahedronGeometry(0.036, 0);
    placeOnce(sec.packRig.accent, tip, pal.accent, 0.19, 0.72, -0.14, 1, 1, 1, 0, 0, 0, [0.96, 1.0]);

    if (!lite) {
      // Protective top handle + safety-yellow umbilical hose collar
      const rail = SCULPT.taperCyl(0.018, 0.018, 0.40, 5);
      placeOnce(sec.packRig.metal, rail, pal.metal, 0, 0.33, -0.13, 1, 1, 1, 0, 0, PI * 0.5, [0.85, 1.0]);

      const hose = SCULPT.taperCyl(0.032, 0.032, 0.24, 5);
      placeOnce(sec.packRig.matte, hose, SAFETY_YELLOW, -0.22, -0.20, -0.08, 1, 1, 1, 0.42, 0.35, 0.55, [0.78, 0.98]);
    }
    return true;
  },

  buildWeaponR(b, ctx) {
    const { pal, lite } = ctx;

    // Heavy chrome pipe wrench (+Y local -> +Z world, tip at +0.56)
    const handle = SCULPT.wedge(0.072, 0.44, 0.045);
    placeOnce(b.metal, handle, pal.metal, 0, 0.16, 0, 1, 1, 1, 0, 0, 0, [0.78, 1.0]);

    const grip = SCULPT.taperCyl(0.038, 0.036, 0.16, 5);
    placeOnce(b.matte, grip, pal.trim, 0, 0.02, 0, 1, 1, 1, 0, 0, 0, [0.74, 0.94]);

    // Asymmetric fixed jaw + hooked sliding jaw forming unmistakable pipe-wrench head
    const headBase = SCULPT.wedge(0.16, 0.14, 0.065);
    placeOnce(b.metal, headBase, pal.metal, 0.02, 0.42, 0, 1, 1, 1, 0, 0, 0, [0.80, 1.0]);

    const upperJaw = SCULPT.wedge(0.18, 0.08, 0.055);
    placeOnce(b.metal, upperJaw, pal.metal, -0.03, 0.52, 0, 1, 1, 1, 0, 0, 0.18, [0.86, 1.0]);

    // Recessed telemetry emitter diode nested between wrench jaws
    const emitter = new THREE.OctahedronGeometry(0.028, 0);
    placeOnce(b.accent, emitter, pal.accent, -0.05, 0.45, 0, 1, 1, 1, 0, 0, 0, [0.95, 1.0]);

    if (!lite) {
      const nut = SCULPT.taperCyl(0.038, 0.038, 0.052, 5);
      placeOnce(b.matte, nut, SAFETY_YELLOW, 0.065, 0.36, 0, 1, 1, 1, 0, 0, 0, [0.88, 1.0]);
    }
  },

  buildWeaponL(b, ctx) {
    const { pal, lite } = ctx;

    // Ruggedized field diagnostic tablet held in left hand (screen faces -Z / up)
    const bumper = lite
      ? SCULPT.wedge(0.34, 0.25, 0.036)
      : SCULPT.bevelBox(0.34, 0.25, 0.036, 0.014);
    placeOnce(b.matte, bumper, DARK_CHARCOAL, 0.04, 0.08, -0.02, 1, 1, 1, 0.16, 0, 0, [0.74, 0.98]);

    const screen = SCULPT.wedge(0.26, 0.18, 0.014);
    placeOnce(b.accent, screen, pal.accent, 0.04, 0.08, -0.040, 1.04, 1.04, 1, 0.16, 0, 0, [0.94, 1.0]);

    if (!lite) {
      // Green diagnostic EKG health bar + aluminum fiber patch jack
      const ekg = SCULPT.taperCyl(0.014, 0.014, 0.20, 5);
      placeOnce(b.accent, ekg, 0x7ed957, 0.04, 0.06, -0.050, 1, 1, 1, 0.16, 0, PI * 0.5, [0.96, 1.0]);

      const jack = SCULPT.taperCyl(0.020, 0.020, 0.065, 5);
      placeOnce(b.metal, jack, pal.metal, 0.04, 0.22, -0.02, 1, 1, 1, 0, 0, 0, [0.85, 1.0]);
    }
  },
};

// ============================================================================
// 4. TESTER - The QA Sniper (A5_MARKSMAN, [0.98, 0.95])
// ============================================================================
const TESTER_PROFILE = {
  archetype: 'A5_MARKSMAN',
  scale: [0.98, 0.95],
  palette: {
    matte: 0xffffff,
    metal: 0x8a96a3,
    accent: 0x66ccff,
    skin: 0xf0c7a4,
    hair: 0x222730,
    trim: 0xff9800,
    emissiveIdle: 0.70,
    emissiveCast: 2.20,
  },
  attackFamily: 'RANGED_RIFLE_SNAP',
  castMap: {
    Q: 'cast_thrust',
    W: 'cast_slam',
    E: 'cast_dash',
    R: 'cast_thrust',
  },
  fidget: 'drone',
  weaponTipOffset: [0, 0.88, 0],

  buildTorso(b, ctx) {
    const { K, pal, lite } = ctx;
    const segs = lite ? 5 : 7;
    const hTorso = K.neckY - K.hipY;
    const midY = K.hipY + hTorso * 0.54;

    // Crisp white collared office shirt torso
    addVTorso(b, K, pal.matte, 0.68, segs);

    // Shirt collar ring
    const collar = SCULPT.taperCyl(0.14, 0.17, 0.08, segs);
    placeOnce(b.matte, collar, pal.matte, 0, K.neckY - 0.03, 0, 1, 1, 0.90, 0, 0, 0, [0.86, 1.0]);

    // High-contrast orange QA tactical chest harness
    const rig = SCULPT.wedge(0.42, hTorso * 0.46, 0.34);
    placeOnce(b.matte, rig, pal.trim, 0, midY + 0.04, 0.02, 1, 1, 1, 0, 0, 0, [0.76, 1.0]);

    // Left-shoulder metal gimbal cradle for hovering Scout Drone
    const cradle = SCULPT.wedge(0.16, 0.09, 0.16);
    placeOnce(b.metal, cradle, pal.metal, K.shX * 0.76, K.shY + 0.07, 0.0, 1, 1, 1, 0, 0, -0.18, [0.82, 1.0]);

    // Waist belt
    const belt = SCULPT.taperCyl(K.waistW * 0.48, K.waistW * 0.49, 0.08, segs);
    placeOnce(b.matte, belt, DARK_CHARCOAL, 0, K.hipY + hTorso * 0.15, 0, 1.02, 1, 0.72, 0, 0, 0, [0.74, 0.94]);

    if (!lite) {
      // Waist bug-ticket pouch + brass harness clip
      const pouch = SCULPT.wedge(0.13, 0.15, 0.08);
      placeOnce(b.matte, pouch, DARK_CHARCOAL, -0.22, K.hipY + 0.12, 0.12, 1, 1, 1, 0, -0.45, 0, [0.76, 0.96]);

      const clip = SCULPT.taperCyl(0.022, 0.022, 0.16, 5);
      placeOnce(b.metal, clip, BRASS, 0, midY + 0.08, 0.21, 1, 1, 1, 0, 0, PI * 0.5, [0.88, 1.0]);
    }
    return true;
  },

  buildHead(b, ctx) {
    const { K, pal, lite } = ctx;
    const hy = K.headY;
    addBaseHead(b, ctx, { wMul: 0.98, hMul: 1.00, skipEyes: true });

    // Sharp swept hair cap
    const hair = SCULPT.dome(0.215, 6);
    placeOnce(b.matte, hair, pal.hair, 0, hy + 0.06, -0.02, 1.02, 0.88, 1.04, -0.18, 0, 0, [0.76, 1.0]);

    // Wide translucent cyan QA inspection visor wrapping across brow
    const visor = lite
      ? SCULPT.wedge(0.38, 0.105, 0.15)
      : SCULPT.bevelBox(0.38, 0.105, 0.15, 0.032);
    placeOnce(b.accent, visor, pal.accent, 0, hy + 0.04, 0.155, 1, 1, 1, 0.06, 0, 0, [0.94, 1.0]);

    // Top visor brow frame
    const brow = SCULPT.wedge(0.38, 0.035, 0.13);
    placeOnce(b.metal, brow, pal.metal, 0, hy + 0.105, 0.145, 1, 1, 1, 0.08, 0, 0, [0.84, 1.0]);

    if (!lite) {
      // Gunmetal temple arms anchoring visor to head
      const arm = SCULPT.taperCyl(0.015, 0.015, 0.24, 5);
      addPart(b.metal, arm, pal.metal, 0.20, hy + 0.05, 0.04, 1, 1, 1, PI * 0.5, 0, 0);
      addPart(b.metal, arm, pal.metal, -0.20, hy + 0.05, 0.04, 1, 1, 1, PI * 0.5, 0, 0);
      arm.dispose();
    }
    return true;
  },

  buildSecondary(sec, ctx) {
    const { pal, lite } = ctx;

    // Hovering left-shoulder Quad-Rotor QA Scout Drone pod (orbitFocus)
    const body = lite
      ? new THREE.OctahedronGeometry(0.085, 0)
      : SCULPT.dome(0.088, 6);
    placeOnce(sec.orbitFocus.matte, body, DARK_CHARCOAL, 0, -0.01, 0, 1.05, 0.85, 1.15, 0, 0, 0, [0.76, 1.0]);

    // Glowing camera lens eye
    const eye = new THREE.OctahedronGeometry(0.034, 0);
    placeOnce(sec.orbitFocus.accent, eye, pal.trim, 0, 0.00, 0.095, 1, 1, 0.8, 0, 0, 0, [0.96, 1.0]);

    // Rotor cross-arms + shrouds
    const strut = SCULPT.taperCyl(0.011, 0.011, 0.30, 5);
    addPart(sec.orbitFocus.metal, strut, pal.metal, 0, 0.025, 0, 1, 1, 1, 0, PI * 0.25, PI * 0.5);
    addPart(sec.orbitFocus.metal, strut, pal.metal, 0, 0.025, 0, 1, 1, 1, 0, -PI * 0.25, PI * 0.5);
    strut.dispose();

    const rotor = SCULPT.taperCyl(0.048, 0.048, 0.012, 5);
    const rPos = lite
      ? [[0.11, 0.04, 0.11], [-0.11, 0.04, -0.11]]
      : [[0.11, 0.04, 0.11], [-0.11, 0.04, 0.11], [0.11, 0.04, -0.11], [-0.11, 0.04, -0.11]];
    for (let i = 0; i < rPos.length; i++) {
      addPart(sec.orbitFocus.metal, rotor, pal.metal, rPos[i][0], rPos[i][1], rPos[i][2], 1, 1, 1, 0, 0, 0, [0.85, 1.0]);
    }
    rotor.dispose();

    if (!lite) {
      const cap = new THREE.OctahedronGeometry(0.050, 0);
      placeOnce(sec.orbitFocus.matte, cap, pal.trim, 0, 0.055, -0.01, 1.1, 0.65, 1.1, 0, 0, 0, [0.88, 1.0]);
    }
    return true;
  },

  buildWeaponR(b, ctx) {
    const { pal, lite } = ctx;

    // Ergonomic orange QA stock + receiver (+Y local -> +Z world, tip at +0.88)
    const stock = SCULPT.wedge(0.068, 0.34, 0.12);
    placeOnce(b.matte, stock, pal.trim, 0, 0.02, 0.01, 1, 1, 1, 0, 0, 0, [0.76, 1.0]);

    // Twin gunmetal split caliper sniper rail barrels extending to +0.88
    const rail = SCULPT.taperCyl(0.018, 0.022, 0.76, 5);
    addPart(b.metal, rail, pal.metal, 0, 0.50, -0.024, 1, 1, 1, 0, 0, 0, [0.82, 1.0]);
    addPart(b.metal, rail, pal.metal, 0, 0.50, 0.024, 1, 1, 1, 0, 0, 0, [0.76, 0.96]);
    rail.dispose();

    // Glowing cyan caliper rail energy spine
    const spine = SCULPT.taperCyl(0.012, 0.012, 0.68, 5);
    placeOnce(b.accent, spine, pal.accent, 0, 0.52, 0, 1, 1, 1, 0, 0, 0, [0.95, 1.0]);

    // Machined brass vernier-caliper gauge rings (3 on LOD0, 2 on lite)
    const ring = SCULPT.taperCyl(0.054, 0.054, 0.028, lite ? 5 : 6);
    const ys = lite ? [0.42, 0.76] : [0.34, 0.56, 0.78];
    for (let i = 0; i < ys.length; i++) {
      addPart(b.metal, ring, BRASS, 0, ys[i], 0, 1, 1, 1.15, 0, 0, 0, [0.84, 1.0]);
    }
    ring.dispose();

    if (!lite) {
      // Top brass collimator sight block (-Z local is upward in world)
      const sight = SCULPT.wedge(0.044, 0.16, 0.058);
      placeOnce(b.metal, sight, BRASS, 0, 0.24, -0.068, 1, 1, 1, 0, 0, 0, [0.86, 1.0]);
    }
  },

  buildWeaponL(b, ctx) {
    const { pal, lite } = ctx;

    // Handheld brass Magnifier / QA Optics Scope
    const handle = SCULPT.taperCyl(0.024, 0.020, 0.18, 5);
    placeOnce(b.matte, handle, DARK_CHARCOAL, 0, 0.04, 0, 1, 1, 1, 0, 0, 0, [0.74, 0.96]);

    // Circular brass magnifier bezel ring
    const bezel = SCULPT.torus(0.115, 0.022, 6);
    placeOnce(b.metal, bezel, BRASS, 0, 0.22, -0.02, 1, 1, 1, PI * 0.5, 0, 0, [0.84, 1.0]);

    // Translucent orange QA reticle glass lens inside bezel
    const lens = SCULPT.taperCyl(0.098, 0.098, 0.014, lite ? 5 : 6);
    placeOnce(b.accent, lens, pal.trim, 0, 0.22, -0.02, 1, 1, 1, 0, 0, 0, [0.95, 1.0]);

    if (!lite) {
      const dial = new THREE.OctahedronGeometry(0.022, 0);
      placeOnce(b.metal, dial, pal.metal, 0.135, 0.22, -0.02, 1, 1, 1, 0, 0, 0, [0.88, 1.0]);
    }
  },
};

// ============================================================================
// 5. ZERO - The Security Ninja (A3_PHANTOM, [0.96, 0.92])
// ============================================================================
function buildHexDagger(b, ctx) {
  const { pal, lite } = ctx;

  // Obsidian grip wrap
  const grip = SCULPT.taperCyl(0.024, 0.022, 0.14, 5);
  placeOnce(b.matte, grip, OBSIDIAN, 0, 0.02, 0, 1, 1, 1, 0, 0, 0, [0.72, 0.94]);

  // Sleek dark-anodized titanium beveled hex blade tapering to tip at y = +0.58
  const blade = SCULPT.wedge(0.068, 0.46, 0.024);
  placeOnce(b.metal, blade, pal.metal, 0, 0.34, 0, 1, 1, 1, 0, 0, 0, [0.78, 1.0]);

  // Glowing violet hex fuller edge channel running along blade
  const fuller = SCULPT.taperCyl(0.008, 0.016, 0.40, 5);
  placeOnce(b.accent, fuller, pal.accent, 0, 0.35, 0, 1.1, 1, 1.5, 0, 0, 0, [0.96, 1.0]);

  if (!lite) {
    // Angular crossguard + hexagonal finger-ring pommel
    const guard = SCULPT.wedge(0.12, 0.036, 0.036);
    placeOnce(b.metal, guard, pal.metal, 0, 0.10, 0, 1, 1, 1, 0, 0, 0, [0.84, 1.0]);

    const pommel = SCULPT.taperCyl(0.036, 0.036, 0.022, 6);
    placeOnce(b.metal, pommel, pal.metal, 0, -0.08, 0, 1, 1, 1, PI * 0.5, 0, 0, [0.82, 1.0]);
  }
}

const ZERO_PROFILE = {
  archetype: 'A3_PHANTOM',
  scale: [0.96, 0.92],
  palette: {
    matte: 0x1a1a2e,
    metal: 0x586274,
    accent: 0xb084ff,
    skin: 0xdfc0a5,
    hair: 0x11111e,
    trim: OBSIDIAN,
    emissiveIdle: 0.75,
    emissiveCast: 2.35,
  },
  attackFamily: 'MELEE_JAB',
  castMap: {
    Q: 'cast_thrust',
    W: 'cast_dash',
    E: 'spin',
    R: 'cast_thrust',
  },
  fidget: 'blade',
  weaponTipOffset: [0, 0.58, 0],

  buildTorso(b, ctx) {
    const { K, pal, lite } = ctx;
    const segs = lite ? 5 : 7;
    const hTorso = K.neckY - K.hipY;
    const midY = K.hipY + hTorso * 0.54;

    // Narrow coiled stealth cyber-hoodie bodice
    addVTorso(b, K, pal.matte, 0.64, segs);

    // High beveled stealth tech-collar cowl
    const cowl = SCULPT.taperCyl(0.21, 0.17, 0.14, segs);
    placeOnce(b.matte, cowl, pal.trim, 0, K.neckY - 0.05, 0.01, 1.06, 1, 0.92, 0.10, 0, 0, [0.76, 1.0]);

    // Swept dark-titanium stealth shoulder blades (sharp dart silhouette)
    const fin = SCULPT.wedge(0.22, 0.16, 0.28);
    addPart(b.metal, fin, pal.metal, K.shX * 0.86, K.shY + 0.06, -0.05, 1, 1, 1, -0.22, 0.20, -0.45, [0.78, 1.0]);
    addPart(b.metal, fin, pal.metal, -K.shX * 0.86, K.shY + 0.06, -0.05, 1, 1, 1, -0.22, -0.20, 0.45, [0.78, 1.0]);
    fin.dispose();

    if (!lite) {
      // Slim stealth waist harness + chest buckle + violet shoulder ticks
      const belt = SCULPT.taperCyl(K.waistW * 0.48, K.waistW * 0.49, 0.075, segs);
      placeOnce(b.matte, belt, OBSIDIAN, 0, K.hipY + hTorso * 0.16, 0, 1.02, 1, 0.68, 0, 0, 0, [0.74, 0.95]);

      const clasp = SCULPT.wedge(0.10, 0.14, 0.04);
      placeOnce(b.metal, clasp, pal.metal, 0, midY + 0.06, 0.19, 1, 1, 1, 0, 0, 0.20, [0.85, 1.0]);

      const tick = SCULPT.taperCyl(0.012, 0.012, 0.16, 5);
      addPart(b.accent, tick, pal.accent, K.shX * 0.92, K.shY + 0.09, -0.06, 1, 1, 1, PI * 0.45, 0.20, -0.45, [0.95, 1.0]);
      addPart(b.accent, tick, pal.accent, -K.shX * 0.92, K.shY + 0.09, -0.06, 1, 1, 1, PI * 0.45, -0.20, 0.45, [0.95, 1.0]);
      tick.dispose();
    }
    return true;
  },

  buildHead(b, ctx) {
    const { K, pal, lite } = ctx;
    const hy = K.headY;
    addBaseHead(b, ctx, { wMul: 0.92, hMul: 0.96, skipEyes: true });

    // Deep cyber-hoodie cowl shell framing the face
    const hood = SCULPT.lathe([
      [0.21, -0.14],
      [0.26, 0.00],
      [0.25, 0.14],
      [0.18, 0.23],
      [0.001, 0.27],
    ], lite ? 6 : 8);
    placeOnce(b.matte, hood, pal.matte, 0, hy + 0.02, -0.03, 1.02, 1.04, 1.14, -0.14, 0, 0, [0.72, 1.0]);

    // Swept rear hood peak creating unmistakable infiltrator silhouette
    const peak = SCULPT.wedge(0.22, 0.24, 0.22);
    placeOnce(b.matte, peak, pal.matte, 0, hy + 0.16, -0.20, 1, 1, 1, -0.68, 0, 0, [0.74, 0.98]);

    // Sculpted half-face respirator mask
    const mask = SCULPT.wedge(0.24, 0.15, 0.15);
    placeOnce(b.matte, mask, OBSIDIAN, 0, hy - 0.075, 0.14, 1, 1, 1, 0.14, 0, 0, [0.74, 0.96]);

    // Razor-thin recessed violet ocular visor slit
    const slit = SCULPT.taperCyl(0.018, 0.018, 0.25, 5);
    placeOnce(b.accent, slit, pal.accent, 0, hy + 0.04, 0.195, 1, 1, 1.2, 0, 0, PI * 0.5, [0.96, 1.0]);

    if (!lite) {
      // Twin angled dark-titanium respirator intake vents
      const vent = SCULPT.taperCyl(0.032, 0.036, 0.045, 5);
      addPart(b.metal, vent, pal.metal, 0.095, hy - 0.09, 0.195, 1, 1, 1, PI * 0.45, 0.45, 0, [0.84, 1.0]);
      addPart(b.metal, vent, pal.metal, -0.095, hy - 0.09, 0.195, 1, 1, 1, PI * 0.45, -0.45, 0, [0.84, 1.0]);
      vent.dispose();
    }
    return true;
  },

  buildSecondary(sec, ctx) {
    const { pal, lite } = ctx;

    // Forked split twin-tail data scarf trailing from high collar (coatL / coatR)
    const scarf = SCULPT.wedge(0.18, 0.68, 0.055);
    addPart(sec.coatL.matte, scarf, pal.matte, 0.06, -0.32, -0.05, 1, 1, 1, 0.22, 0.18, 0.16, [0.72, 1.0]);
    addPart(sec.coatR.matte, scarf, pal.trim, -0.06, -0.32, -0.05, 1, 1, 1, 0.22, -0.18, -0.16, [0.72, 1.0]);
    scarf.dispose();

    // Violet hex-code terminal trim stripes near forked scarf tips
    const stripe = SCULPT.taperCyl(0.014, 0.014, 0.14, 5);
    addPart(sec.coatL.accent, stripe, pal.accent, 0.10, -0.58, -0.12, 1, 1, 1, 0.22, 0.18, PI * 0.5 + 0.16, [0.95, 1.0]);
    addPart(sec.coatR.accent, stripe, pal.accent, -0.10, -0.58, -0.12, 1, 1, 1, 0.22, -0.18, PI * 0.5 - 0.16, [0.95, 1.0]);
    if (!lite) {
      addPart(sec.coatL.accent, stripe, pal.accent, 0.085, -0.48, -0.10, 0.85, 0.85, 1, 0.22, 0.18, PI * 0.5 + 0.16, [0.95, 1.0]);
      addPart(sec.coatR.accent, stripe, pal.accent, -0.085, -0.48, -0.10, 0.85, 0.85, 1, 0.22, -0.18, PI * 0.5 - 0.16, [0.95, 1.0]);
    }
    stripe.dispose();
    return true;
  },

  buildWeaponR(b, ctx) {
    buildHexDagger(b, ctx);
  },

  buildWeaponL(b, ctx) {
    buildHexDagger(b, ctx);
  },
};

// ============================================================================
// 6. MODEL - The Data Sorcerer (A4_COAT_MAGE, [1.02, 0.94])
// ============================================================================
const MODEL_PROFILE = {
  archetype: 'A4_COAT_MAGE',
  scale: [1.02, 0.94],
  palette: {
    matte: 0x182028,
    metal: 0xb8c2cc,
    accent: 0x00d4aa,
    skin: 0xebbda0,
    hair: 0x1c222a,
    trim: 0x005f4b,
    emissiveIdle: 0.80,
    emissiveCast: 2.40,
  },
  attackFamily: 'RANGED_WAND_CAST',
  castMap: {
    Q: 'cast_channel',
    W: 'cast_channel',
    E: 'cast_slam',
    R: 'cast_channel',
  },
  fidget: 'glasses',
  weaponTipOffset: [0, 0.64, 0],

  buildTorso(b, ctx) {
    const { K, pal, lite } = ctx;
    const segs = lite ? 5 : 7;
    const hTorso = K.neckY - K.hipY;
    const midY = K.hipY + hTorso * 0.54;

    // Deep ocean-teal knit sweater chest
    addVTorso(b, K, pal.trim, 0.68, segs);

    // Swept academic trench-coat collar shawl
    const shawl = SCULPT.taperCyl(0.18, 0.21, 0.11, segs);
    placeOnce(b.matte, shawl, pal.matte, 0, K.neckY - 0.05, -0.02, 1.08, 1, 0.92, 0.06, 0, 0, [0.78, 1.0]);

    // Peaked open dark-charcoal academic trench coat lapels
    const lapel = SCULPT.wedge(0.19, hTorso * 0.78, 0.09);
    addPart(b.matte, lapel, pal.matte, 0.16, midY - 0.02, 0.18, 1, 1, 1, 0.03, 0.18, -0.12, [0.74, 1.0]);
    addPart(b.matte, lapel, pal.matte, -0.16, midY - 0.02, 0.18, 1, 1, 1, 0.03, -0.18, 0.12, [0.74, 1.0]);
    lapel.dispose();

    // Tailored trench waist belt
    const belt = SCULPT.taperCyl(K.waistW * 0.48, K.waistW * 0.50, 0.08, segs);
    placeOnce(b.matte, belt, DARK_CHARCOAL, 0, K.hipY + hTorso * 0.15, 0, 1.02, 1, 0.72, 0, 0, 0, [0.74, 0.96]);

    if (!lite) {
      // Trench back panel + brushed-silver belt clasp
      const backPanel = SCULPT.wedge(0.48, hTorso * 0.76, 0.10);
      placeOnce(b.matte, backPanel, pal.matte, 0, midY - 0.04, -0.18, 1, 1, 1, -0.04, 0, 0, [0.72, 0.98]);

      const clasp = SCULPT.wedge(0.10, 0.085, 0.045);
      placeOnce(b.metal, clasp, pal.metal, 0, K.hipY + hTorso * 0.15, 0.21, 1, 1, 1, 0, 0, 0, [0.88, 1.0]);
    }
    return true;
  },

  buildHead(b, ctx) {
    const { K, pal, lite } = ctx;
    const hy = K.headY;
    addBaseHead(b, ctx, { wMul: 0.98, hMul: 1.06 });

    // Neat swept scholar hair cap
    const hair = SCULPT.dome(0.218, 6);
    placeOnce(b.matte, hair, pal.hair, 0, hy + 0.065, -0.02, 1.02, 0.90, 1.05, -0.16, 0, 0, [0.76, 1.0]);

    // Thick-rimmed brushed-silver rectangular analyst glasses
    const frame = SCULPT.wedge(0.135, 0.085, 0.026);
    addPart(b.metal, frame, pal.metal, 0.082, hy + 0.025, 0.205, 1, 1, 1, 0, 0.14, 0, [0.86, 1.0]);
    addPart(b.metal, frame, pal.metal, -0.082, hy + 0.025, 0.205, 1, 1, 1, 0, -0.14, 0, [0.86, 1.0]);
    frame.dispose();

    // Glowing teal predictive lens sheen inside frames
    const lens = new THREE.OctahedronGeometry(0.046, 0);
    addPart(b.accent, lens, pal.accent, 0.082, hy + 0.025, 0.216, 1.15, 0.72, 0.25, 0, 0.14, 0, [0.94, 1.0]);
    addPart(b.accent, lens, pal.accent, -0.082, hy + 0.025, 0.216, 1.15, 0.72, 0.25, 0, -0.14, 0, [0.94, 1.0]);
    lens.dispose();

    // Bridge bar
    const bridge = SCULPT.taperCyl(0.011, 0.011, 0.06, 5);
    placeOnce(b.metal, bridge, pal.metal, 0, hy + 0.032, 0.215, 1, 1, 1, 0, 0, PI * 0.5, [0.88, 1.0]);

    if (!lite) {
      // Silver temple bars
      const temple = SCULPT.taperCyl(0.010, 0.010, 0.20, 5);
      addPart(b.metal, temple, pal.metal, 0.165, hy + 0.035, 0.10, 1, 1, 1, PI * 0.5, 0, 0);
      addPart(b.metal, temple, pal.metal, -0.165, hy + 0.035, 0.10, 1, 1, 1, PI * 0.5, 0, 0);
      temple.dispose();
    }
    return true;
  },

  buildSecondary(sec, ctx) {
    const { pal, lite } = ctx;

    // Long flared academic trench-coat split tails (coatL / coatR) with teal lining trim
    const tail = SCULPT.wedge(0.34, 0.74, 0.085);
    addPart(sec.coatL.matte, tail, pal.matte, 0.05, -0.36, -0.03, 1, 1, 1.15, 0.08, 0.26, 0.12, [0.72, 0.98]);
    addPart(sec.coatR.matte, tail, pal.matte, -0.05, -0.36, -0.03, 1, 1, 1.15, 0.08, -0.26, -0.12, [0.72, 0.98]);
    tail.dispose();

    if (!lite) {
      const lining = SCULPT.taperCyl(0.014, 0.014, 0.32, 5);
      addPart(sec.coatL.accent, lining, pal.accent, 0.07, -0.70, -0.06, 1, 1, 1, 0.08, 0.26, PI * 0.5 + 0.12, [0.94, 1.0]);
      addPart(sec.coatR.accent, lining, pal.accent, -0.07, -0.70, -0.06, 1, 1, 1, 0.08, -0.26, PI * 0.5 - 0.12, [0.94, 1.0]);
      lining.dispose();
    }

    // 3 orbiting faceted geodesic tensor orbs (orbitFocus)
    const orbGeo = lite
      ? new THREE.OctahedronGeometry(0.082, 0)
      : new THREE.IcosahedronGeometry(0.085, 0);
    const orbitR = 0.20;
    for (let i = 0; i < 3; i++) {
      const a = (i * PI * 2) / 3;
      const ox = Math.cos(a) * orbitR;
      const oz = Math.sin(a) * orbitR;
      const oy = (i - 1) * 0.055;
      addPart(sec.orbitFocus.accent, orbGeo, pal.accent, ox, oy, oz, 1, 1, 1, a, a * 0.5, 0, [0.90, 1.0]);
    }
    orbGeo.dispose();

    if (!lite) {
      // Slim brushed-silver orbital tensor track ring
      const ring = SCULPT.torus(orbitR, 0.011, 6);
      placeOnce(sec.orbitFocus.metal, ring, pal.metal, 0, 0, 0, 1, 1, 1, PI * 0.42, 0.28, 0, [0.86, 1.0]);
    }
    return true;
  },

  buildWeaponR(b, ctx) {
    const { pal, lite } = ctx;

    // Tall brushed-silver chart/plot wand rod (+Y local -> +Z world, apex at +0.64)
    const rod = SCULPT.taperCyl(0.022, 0.020, 0.46, 5);
    placeOnce(b.metal, rod, pal.metal, 0, 0.18, 0, 1, 1, 1, 0, 0, 0, [0.80, 1.0]);

    const grip = SCULPT.taperCyl(0.028, 0.026, 0.14, 5);
    placeOnce(b.matte, grip, pal.matte, 0, 0.02, 0, 1, 1, 1, 0, 0, 0, [0.74, 0.94]);

    // Horizontal silver plot axis base bar
    const axis = SCULPT.taperCyl(0.014, 0.014, 0.22, 5);
    placeOnce(b.metal, axis, pal.metal, 0, 0.42, 0, 1, 1, 1, 0, 0, PI * 0.5, [0.86, 1.0]);

    // Ascending glowing teal histogram bars (3 on LOD0, 2 on lite; tallest hits y = +0.64)
    const bar = SCULPT.taperCyl(0.022, 0.022, 1.0, 5);
    if (lite) {
      addPart(b.accent, bar, pal.accent, -0.05, 0.49, 0, 1, 0.12, 1, 0, 0, 0, [0.94, 1.0]);
      addPart(b.accent, bar, pal.accent, 0.05, 0.535, 0, 1, 0.21, 1, 0, 0, 0, [0.96, 1.0]);
    } else {
      addPart(b.accent, bar, pal.accent, -0.075, 0.475, 0, 1, 0.09, 1, 0, 0, 0, [0.92, 1.0]);
      addPart(b.accent, bar, pal.accent, 0.00, 0.505, 0, 1, 0.15, 1, 0, 0, 0, [0.94, 1.0]);
      addPart(b.accent, bar, pal.accent, 0.075, 0.535, 0, 1, 0.21, 1, 0, 0, 0, [0.96, 1.0]);
    }
    bar.dispose();
  },

  buildWeaponL(b, ctx) {
    const { pal, lite } = ctx;

    // Slim brushed-silver data slate held in left hand (screen faces -Z / upward)
    const slate = SCULPT.wedge(0.30, 0.22, 0.026);
    placeOnce(b.metal, slate, pal.metal, 0.04, 0.07, -0.02, 1, 1, 1, 0.16, 0, 0, [0.80, 1.0]);

    const screen = SCULPT.wedge(0.24, 0.16, 0.012);
    placeOnce(b.accent, screen, pal.accent, 0.04, 0.07, -0.036, 1.04, 1.04, 1, 0.16, 0, 0, [0.94, 1.0]);

    if (!lite) {
      // Diagonal regression-trend line bar on data slate
      const trend = SCULPT.taperCyl(0.009, 0.009, 0.20, 5);
      placeOnce(b.metal, trend, pal.matte, 0.04, 0.07, -0.044, 1, 1, 1, 0.16, 0, -0.68, [0.86, 1.0]);
    }
  },
};

export function registerBatch1Champions() {
  if (_registered) return;
  _registered = true;
  registerChampionProfile('pixel', PIXEL_PROFILE);
  registerChampionProfile('stack', STACK_PROFILE);
  registerChampionProfile('ops', OPS_PROFILE);
  registerChampionProfile('tester', TESTER_PROFILE);
  registerChampionProfile('zero', ZERO_PROFILE);
  registerChampionProfile('model', MODEL_PROFILE);
}

registerBatch1Champions();
