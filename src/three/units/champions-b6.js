// units/champions-b6.js - Batch 6 bespoke non-boxy 3D champion profiles
// (em, cabler, viral, clip, ticket, aide) for the 8-archetype procedural rig.
// Author: Duke Nguyen (duc.nguyen@onethesis.com)

import { registerChampionProfile, SCULPT, addPart } from './proc-archetypes.js';

const EYE_DARK = 0x161a24;
const SKIN_SHADE = 0.88;
const DARK_BELT = 0x222630;

function put(
  bucket,
  geo,
  color,
  x = 0,
  y = 0,
  z = 0,
  sx = 1,
  sy = sx,
  sz = sx,
  rx = 0,
  ry = 0,
  rz = 0,
  ao = [0.74, 1.0]
) {
  addPart(bucket, geo, color, x, y, z, sx, sy, sz, rx, ry, rz, ao);
  geo.dispose();
}

function shadeHex(hex, f) {
  const r = Math.min(255, Math.max(0, Math.round(((hex >> 16) & 0xff) * f)));
  const g = Math.min(255, Math.max(0, Math.round(((hex >> 8) & 0xff) * f)));
  const b = Math.min(255, Math.max(0, Math.round((hex & 0xff) * f)));
  return (r << 16) | (g << 8) | b;
}

/**
 * Lean sculpted ovoid humanoid head + neck + expressive eyes (LOD0).
 * LOD0: 124 tris (with eyes) / Lite: 68 tris.
 */
function buildSculptedHeadBase(b, ctx, widthMul = 1.0, heightMul = 1.0) {
  const { K, pal, lite } = ctx;
  const hy = K.headY;
  const rx = 0.205 * widthMul;
  const ry = 0.215 * heightMul;

  const headGeo = SCULPT.lathe(
    [
      [0.001, -ry * 0.94],
      [rx * 0.72, -ry * 0.72],
      [rx * 1.02, ry * 0.04],
      [rx * 0.88, ry * 0.68],
      [0.001, ry * 1.02],
    ],
    lite ? 6 : 8
  );
  put(b.matte, headGeo, pal.skin, 0, hy, 0, 1, 1, 0.95, 0, 0, 0, [0.80, 1.0]);

  const neckGeo = SCULPT.taperCyl(0.080 * widthMul, 0.098 * widthMul, 0.13, 5);
  put(b.matte, neckGeo, shadeHex(pal.skin, SKIN_SHADE), 0, 0.03, 0, 1, 1, 1, 0, 0, 0, [0.72, 0.95]);

  if (!lite) {
    const eyeGeo = SCULPT.taperCyl(0.022, 0.022, 0.016, 5);
    const ez = rx * 0.88;
    const ex = rx * 0.38;
    addPart(b.matte, eyeGeo, EYE_DARK, -ex, hy + 0.018, ez, 1, 1, 1.15, Math.PI * 0.5, 0, 0, [0.92, 1.0]);
    addPart(b.matte, eyeGeo, EYE_DARK, ex, hy + 0.018, ez, 1, 1, 1.15, Math.PI * 0.5, 0, 0, [0.92, 1.0]);
    eyeGeo.dispose();
  }
}

/**
 * 3-segment sculpted over-the-crown headband arch (no chinstrap ring under chin).
 * 60 tris total.
 */
function addHeadbandArch(bucket, color, hy, radius = 0.225, thick = 0.018) {
  const arm = SCULPT.taperCyl(thick, thick, 0.21, 5);
  addPart(bucket, arm, color, radius * 0.94, hy + 0.115, 0, 1, 1, 1.25, 0, 0, 0.34, [0.80, 1.0]);
  addPart(bucket, arm, color, -radius * 0.94, hy + 0.115, 0, 1, 1, 1.25, 0, 0, -0.34, [0.80, 1.0]);
  arm.dispose();

  const crown = SCULPT.taperCyl(thick * 1.08, thick * 1.08, radius * 1.38, 5);
  put(bucket, crown, color, 0, hy + 0.225, 0, 1, 1, 1.25, 0, 0, Math.PI * 0.5, [0.86, 1.0]);
}

// ============================================================================
// 1. EM (em) - Engineering Manager | A2_STRIKER
// Tall cobalt executive blazer + crisp white collar, armored ultrabook (hand_r),
// glowing 1-on-1 calendar tablet shield (hand_l).
// ============================================================================
const PROFILE_EM = {
  archetype: 'A2_STRIKER',
  scale: [1.10, 1.04],
  attackFamily: 'MELEE_SLAM',
  fidget: 'laptop',
  castMap: {
    Q: 'cast_thrust',
    W: 'cast_channel',
    E: 'cast_slam',
    R: 'cast_slam',
  },
  weaponTipOffset: [0.0, 0.62, -0.14],
  palette: {
    matte: 0x4a7bd0,
    metal: 0xcfd8dc,
    accent: 0x7ec8ff,
    skin: 0xe0b89a,
    hair: 0x222834,
    trim: 0x242c38,
    emissiveIdle: 0.70,
    emissiveCast: 1.95,
  },

  buildTorso(b, ctx) {
    const { K, pal, lite } = ctx;
    const h = K.neckY - K.hipY;
    const rw = K.waistW * 0.45;
    const rc = K.shW * 0.40;
    const midY = K.hipY + h * 0.52;

    // Sculpted tall V-taper cobalt executive blazer core
    const body = SCULPT.lathe(
      [
        [rw * 0.92, 0],
        [rw * 1.00, h * 0.24],
        [rc * 0.98, h * 0.74],
        [rc * 1.04, h * 0.90],
        [rc * 0.52, h * 1.00],
      ],
      lite ? 6 : 8
    );
    put(b.matte, body, pal.matte, 0, K.hipY, 0, 1.02, 1.0, 0.68, 0, 0, 0, [0.74, 1.0]);

    // Structured tailored blazer shoulder pads
    const pad = SCULPT.wedge(0.24, 0.14, 0.30);
    addPart(b.matte, pad, shadeHex(pal.matte, 1.08), K.shX * 0.76, K.shY + 0.04, 0.0, 1, 1, 1, 0, 0, -0.24, [0.82, 1.0]);
    addPart(b.matte, pad, shadeHex(pal.matte, 1.08), -K.shX * 0.76, K.shY + 0.04, 0.0, 1, 1, 1, 0, 0, 0.24, [0.82, 1.0]);
    pad.dispose();

    // Crisp white V-collar dress shirt plastron
    const shirt = SCULPT.wedge(0.22, h * 0.42, 0.05);
    put(b.matte, shirt, 0xe8edf5, 0, midY + 0.15, rc * 0.66, 1, 1, 1, Math.PI, 0, 0, [0.88, 1.0]);

    // Crisp popped white shirt collar ring
    const collar = SCULPT.taperCyl(0.145, 0.175, 0.075, 6);
    put(b.matte, collar, 0xe8edf5, 0, K.neckY - 0.03, 0.01, 1.04, 1, 0.95, 0, 0, 0, [0.88, 1.0]);

    if (!lite) {
      // Slate-navy executive silk tie
      const tie = SCULPT.wedge(0.075, h * 0.38, 0.032);
      put(b.matte, tie, 0x1d2b48, 0, midY + 0.12, rc * 0.70, 1, 1, 1, Math.PI, 0, 0, [0.78, 1.0]);

      // Chamfered leather belt + brushed-silver buckle
      const belt = SCULPT.taperCyl(rw * 1.04, rw * 1.06, 0.085, 6);
      put(b.matte, belt, DARK_BELT, 0, K.hipY + h * 0.16, 0, 1.02, 1, 0.72, 0, 0, 0, [0.74, 0.95]);

      // Gold leadership lapel pin on left chest
      const pin = SCULPT.taperCyl(0.028, 0.028, 0.020, 5);
      put(b.metal, pin, 0xe0b84c, 0.14, midY + 0.16, rc * 0.71, 1, 1, 1, Math.PI * 0.5, 0, 0, [0.92, 1.0]);
    }
    return true;
  },

  buildHead(b, ctx) {
    const { K, pal, lite } = ctx;
    const hy = K.headY;
    buildSculptedHeadBase(b, ctx, 1.02, 1.02);

    // Swept-back executive hair cap
    const hair = SCULPT.dome(0.222, 6);
    put(b.matte, hair, pal.hair, 0, hy + 0.055, -0.02, 1.02, 0.94, 1.04, -0.16, 0, 0, [0.76, 1.0]);

    if (!lite) {
      // Side-parted swept executive wave crest
      const crest = SCULPT.wedge(0.24, 0.085, 0.22);
      put(b.matte, crest, shadeHex(pal.hair, 1.18), 0.03, hy + 0.215, 0.03, 1, 1, 1, -0.18, 0.12, -0.10, [0.84, 1.0]);
    }
    return true;
  },

  buildSecondary(sec, ctx) {
    if (!ctx.lite) {
      // Rear tailored blazer vent flap
      const vent = SCULPT.wedge(0.26, 0.26, 0.05);
      put(sec.coatL.matte, vent, shadeHex(ctx.pal.matte, 0.90), -0.12, -0.14, -0.12, 1, 1, 1, 0.12, 0, 0, [0.74, 0.98]);
    }
    return true;
  },

  buildWeaponR(b, ctx) {
    const { pal, lite } = ctx;
    // Armored 15-inch brushed-silver Executive Ultrabook (deck + 110-deg hinged lid + glowing display)
    const deck = SCULPT.bevelBox(0.42, 0.29, 0.044, 0.012);
    put(b.metal, deck, pal.metal, 0, 0.22, 0.02, 1, 1, 1, 0, 0, 0, [0.78, 1.0]);

    const lid = SCULPT.bevelBox(0.42, 0.29, 0.036, 0.010);
    put(b.metal, lid, shadeHex(pal.metal, 0.94), 0, 0.47, -0.12, 1, 1, 1, -1.16, 0, 0, [0.80, 1.0]);

    if (!lite) {
      const hinge = SCULPT.taperCyl(0.018, 0.018, 0.36, 5);
      put(b.matte, hinge, DARK_BELT, 0, 0.36, 0.00, 1, 1, 1, 0, 0, Math.PI * 0.5, [0.76, 0.95]);

      const screen = SCULPT.bevelBox(0.35, 0.22, 0.016, 0.004);
      put(b.accent, screen, pal.accent, 0, 0.455, -0.132, 1, 1, 1, -1.16, 0, 0, [0.95, 1.0]);
    }
  },

  buildWeaponL(b, ctx) {
    const { pal, lite } = ctx;
    // Glowing 1-on-1 Calendar Tablet Shield / Executive Clipboard
    const frame = SCULPT.bevelBox(0.30, 0.38, 0.036, 0.012);
    put(lite ? b.accent : b.matte, frame, lite ? pal.accent : 0x2b3b56, 0, 0.24, -0.03, 1, 1, 1, -0.12, 0, 0, [0.78, 1.0]);

    if (!lite) {
      const glass = SCULPT.bevelBox(0.24, 0.30, 0.016, 0.004);
      put(b.accent, glass, pal.accent, 0, 0.23, -0.052, 1, 1, 1, -0.12, 0, 0, [0.95, 1.0]);

      const clip = SCULPT.taperCyl(0.020, 0.020, 0.14, 5);
      put(b.metal, clip, pal.metal, 0, 0.41, -0.068, 1, 1, 1, 0, 0, Math.PI * 0.5, [0.86, 1.0]);
    }
  },
};

// ============================================================================
// 2. Cabler (cabler) - Cable Technician | A3_PHANTOM
// Amber site hardhat + hi-vis vest straps, dorsal spinning Cat6 blue cable reel
// (packRig), tactical cable grapple-gun (hand_r), crimping pliers (hand_l).
// ============================================================================
const PROFILE_CABLER = {
  archetype: 'A3_PHANTOM',
  scale: [1.0, 1.0],
  attackFamily: 'MELEE_JAB',
  fidget: 'wrench',
  castMap: {
    Q: 'cast_thrust',
    W: 'cast_thrust',
    E: 'cast_slam',
    R: 'cast_dash',
  },
  weaponTipOffset: [0.0, 0.72, -0.04],
  palette: {
    matte: 0xf2a900,
    metal: 0xaeb8c4,
    accent: 0xffd23f,
    skin: 0xd8af90,
    hair: 0x2b2d42,
    trim: 0x2b2d42,
    emissiveIdle: 0.75,
    emissiveCast: 2.00,
  },

  buildTorso(b, ctx) {
    const { K, pal, lite } = ctx;
    const h = K.neckY - K.hipY;
    const rw = K.waistW * 0.47;
    const rc = K.shW * 0.40;
    const midY = K.hipY + h * 0.54;

    // Lean crouched charcoal technician coveralls
    const body = SCULPT.lathe(
      [
        [rw * 0.90, 0],
        [rw * 1.02, h * 0.24],
        [rc * 0.94, h * 0.72],
        [rc * 1.00, h * 0.90],
        [rc * 0.54, h * 1.00],
      ],
      lite ? 6 : 8
    );
    put(b.matte, body, pal.trim, 0, K.hipY, 0, 1.0, 1.0, 0.66, 0, 0, 0, [0.74, 0.98]);

    // Amber hi-vis utility vest overlay
    const vest = SCULPT.taperCyl(rc * 1.04, rw * 1.08, h * 0.56, lite ? 6 : 8);
    put(b.matte, vest, pal.matte, 0, midY + 0.04, 0.0, 1.0, 1.0, 0.72, 0, 0, 0, [0.78, 1.0]);

    // Twin reflective silver-white hi-vis vest straps
    const strap = SCULPT.wedge(0.068, h * 0.50, 0.04);
    addPart(b.metal, strap, 0xe4ecf4, 0.13, midY + 0.05, rc * 0.72, 1, 1, 1, 0, 0, -0.08, [0.88, 1.0]);
    addPart(b.metal, strap, 0xe4ecf4, -0.13, midY + 0.05, rc * 0.72, 1, 1, 1, 0, 0, 0.08, [0.88, 1.0]);
    strap.dispose();

    if (!lite) {
      // Copper static-shock busbar clasp + heavy toolbelt
      const busbar = SCULPT.taperCyl(0.022, 0.022, 0.24, 5);
      put(b.metal, busbar, 0xd48248, 0, midY + 0.02, rc * 0.75, 1, 1, 1, 0, 0, Math.PI * 0.5, [0.85, 1.0]);

      const belt = SCULPT.taperCyl(rw * 1.12, rw * 1.14, 0.085, 6);
      put(b.matte, belt, DARK_BELT, 0, K.hipY + h * 0.16, 0, 1.02, 1, 0.74, 0, 0, 0, [0.74, 0.95]);
    }
    return true;
  },

  buildHead(b, ctx) {
    const { K, pal, lite } = ctx;
    const hy = K.headY;
    buildSculptedHeadBase(b, ctx, 0.98, 0.98);

    // Amber utility site hardhat dome
    const hat = SCULPT.dome(0.248, lite ? 6 : 8);
    put(b.matte, hat, pal.matte, 0, hy + 0.055, -0.01, 1.04, 0.96, 1.08, 0, 0, 0, [0.80, 1.0]);

    // Hardhat projecting front brim
    const brim = SCULPT.wedge(0.32, 0.036, 0.18);
    put(b.matte, brim, shadeHex(pal.matte, 0.92), 0, hy + 0.068, 0.21, 1, 1, 1, 0.14, 0, 0, [0.76, 1.0]);

    if (!lite) {
      // Top reinforcement crest rib
      const crest = SCULPT.wedge(0.085, 0.065, 0.34);
      put(b.matte, crest, shadeHex(pal.matte, 1.10), 0, hy + 0.285, -0.01, 1, 1, 1, 0, 0, 0, [0.86, 1.0]);

      // Front hardhat headlamp lens
      const lamp = SCULPT.taperCyl(0.036, 0.042, 0.05, 6);
      put(b.accent, lamp, pal.accent, 0, hy + 0.15, 0.245, 1, 1, 1, Math.PI * 0.5, 0, 0, [0.95, 1.0]);
    }
    return true;
  },

  buildSecondary(sec, ctx) {
    const { pal, lite } = ctx;
    const segs = lite ? 6 : 8;

    // Dorsal spinning Cat6 blue cable reel mounted horizontally in packRig
    const cat6Core = SCULPT.taperCyl(0.175, 0.175, 0.42, segs);
    put(sec.packRig.matte, cat6Core, 0x1e88e5, 0, 0.02, -0.14, 1, 1, 1, 0, 0, Math.PI * 0.5, [0.76, 1.0]);

    // Twin brushed-steel spool end-flanges
    const flange = SCULPT.taperCyl(0.255, 0.255, 0.034, segs);
    addPart(sec.packRig.metal, flange, pal.metal, 0.225, 0.02, -0.14, 1, 1, 1, 0, 0, Math.PI * 0.5, [0.80, 1.0]);
    addPart(sec.packRig.metal, flange, pal.metal, -0.225, 0.02, -0.14, 1, 1, 1, 0, 0, Math.PI * 0.5, [0.80, 1.0]);
    flange.dispose();

    if (!lite) {
      // Steel center axle & amber mounting yoke
      const axle = SCULPT.taperCyl(0.042, 0.042, 0.54, 6);
      put(sec.packRig.metal, axle, pal.metal, 0, 0.02, -0.14, 1, 1, 1, 0, 0, Math.PI * 0.5, [0.82, 1.0]);

      const yoke = SCULPT.wedge(0.46, 0.14, 0.10);
      put(sec.packRig.matte, yoke, pal.matte, 0, 0.02, -0.03, 1, 1, 1, 0, 0, 0, [0.78, 1.0]);

      // Dangling braided Cat6 blue cable tail loop (spring-animated via coatL)
      const tail = SCULPT.taperCyl(0.024, 0.020, 0.42, 5);
      put(sec.coatL.matte, tail, 0x1e88e5, -0.08, -0.22, -0.06, 1, 1, 1, 0.22, 0, 0.14, [0.76, 1.0]);
    }
    return true;
  },

  buildWeaponR(b, ctx) {
    const { pal, lite } = ctx;
    // Tactical pneumatic Cat6 cable grapple-gun
    if (lite) {
      const body = SCULPT.taperCyl(0.068, 0.076, 0.40, 6);
      put(b.matte, body, pal.matte, 0, 0.24, -0.04, 1, 1, 1.15, 0, 0, 0, [0.78, 1.0]);
    } else {
      const body = SCULPT.bevelBox(0.135, 0.40, 0.155, 0.020);
      put(b.matte, body, pal.matte, 0, 0.24, -0.04, 1, 1, 1, 0, 0, 0, [0.78, 1.0]);
    }

    // Coiled copper capacitor barrel
    const barrel = SCULPT.taperCyl(0.042, 0.052, 0.32, 6);
    put(b.metal, barrel, 0xd48248, 0, 0.52, -0.04, 1, 1, 1, 0, 0, 0, [0.82, 1.0]);

    if (!lite) {
      // Twin steel RJ45 grapple jaws
      const jaw = SCULPT.wedge(0.052, 0.16, 0.048);
      addPart(b.metal, jaw, pal.metal, 0.052, 0.68, -0.04, 1, 1, 1, 0, 0, -0.18, [0.86, 1.0]);
      addPart(b.metal, jaw, pal.metal, -0.052, 0.68, -0.04, 1, 1, 1, 0, 0, 0.18, [0.86, 1.0]);
      jaw.dispose();

      // Side continuity LED indicator
      const led = SCULPT.taperCyl(0.018, 0.018, 0.14, 5);
      put(b.accent, led, 0x39e8ff, -0.072, 0.28, -0.05, 1, 1, 1, 0, 0, 0, [0.95, 1.0]);
    }
  },

  buildWeaponL(b, ctx) {
    const { pal, lite } = ctx;
    // Insulated yellow-handle crimping pliers
    const grip = SCULPT.taperCyl(0.022, 0.025, 0.24, 5);
    addPart(b.matte, grip, pal.matte, 0.036, 0.10, -0.02, 1, 1, 1, 0, 0, 0.22, [0.80, 1.0]);
    addPart(b.matte, grip, pal.matte, -0.036, 0.10, -0.02, 1, 1, 1, 0, 0, -0.22, [0.80, 1.0]);
    grip.dispose();

    if (!lite) {
      // Brushed-steel crimper nose jaws
      const jaws = SCULPT.wedge(0.11, 0.16, 0.045);
      put(b.metal, jaws, pal.metal, 0, 0.28, -0.02, 1, 1, 1, 0, 0, 0, [0.86, 1.0]);
    }
  },
};

// ============================================================================
// 3. Viral (viral) - Social Media Manager | A5_MARKSMAN
// Neon-pink streamer cat-ear/ring headset, cropped jacket, telescoping
// selfie-stick smartphone launcher (hand_r), floating '#' hashtag badge (orbitFocus).
// ============================================================================
const PROFILE_VIRAL = {
  archetype: 'A5_MARKSMAN',
  scale: [0.98, 0.96],
  attackFamily: 'RANGED_WAND_CAST',
  fidget: 'watch',
  castMap: {
    Q: 'cast_thrust',
    W: 'cast_thrust',
    E: 'cast_sweep',
    R: 'cast_channel',
  },
  weaponTipOffset: [0.0, 0.78, -0.08],
  palette: {
    matte: 0x1b1b2a,
    metal: 0xd8b4c8,
    accent: 0xff4f8b,
    skin: 0xe2bea2,
    hair: 0x221b30,
    trim: 0xff4f8b,
    emissiveIdle: 0.80,
    emissiveCast: 2.05,
  },

  buildTorso(b, ctx) {
    const { K, pal, lite } = ctx;
    const h = K.neckY - K.hipY;
    const rw = K.waistW * 0.45;
    const rc = K.shW * 0.39;
    const midY = K.hipY + h * 0.54;

    // Cropped dark streetwear jacket torso
    const body = SCULPT.lathe(
      [
        [rw * 0.84, 0],
        [rw * 0.92, h * 0.28],
        [rc * 0.98, h * 0.72],
        [rc * 1.02, h * 0.90],
        [rc * 0.52, h * 1.00],
      ],
      lite ? 6 : 8
    );
    put(b.matte, body, pal.matte, 0, K.hipY, 0, 1.0, 1.0, 0.68, 0, 0, 0, [0.74, 1.0]);

    // Contrasting neon-pink cropped jacket hem ring
    const hem = SCULPT.taperCyl(rw * 1.12, rw * 1.16, 0.06, 6);
    put(b.matte, hem, pal.trim, 0, K.hipY + h * 0.32, 0, 1.04, 1, 0.72, 0, 0, 0, [0.84, 1.0]);

    if (!lite) {
      // Draped dark hoodie collar behind neck
      const hood = SCULPT.taperCyl(0.175, 0.195, 0.085, 6);
      put(b.matte, hood, shadeHex(pal.matte, 1.25), 0, K.neckY - 0.03, -0.03, 1.08, 1, 1.02, -0.18, 0, 0, [0.76, 1.0]);

      // Diagonal neon-pink chest tech strap
      const strap = SCULPT.wedge(0.075, h * 0.48, 0.036);
      put(b.accent, strap, pal.accent, 0.02, midY + 0.08, rc * 0.68, 1, 1, 1, 0, 0, -0.42, [0.95, 1.0]);
    }
    return true;
  },

  buildHead(b, ctx) {
    const { K, pal, lite } = ctx;
    const hy = K.headY;
    buildSculptedHeadBase(b, ctx, 0.98, 0.98);

    // Sleek asymmetrical dark hair bob
    const hair = SCULPT.dome(0.218, 6);
    put(b.matte, hair, pal.hair, 0, hy + 0.045, -0.02, 1.02, 0.96, 1.04, -0.14, 0, 0, [0.76, 1.0]);

    // Streamer headset headband arch (rose-chrome)
    addHeadbandArch(b.metal, pal.metal, hy, 0.228, 0.018);

    // Twin iconic neon-pink cat-ears perched atop headband
    const ear = SCULPT.wedge(0.105, 0.125, 0.048);
    addPart(b.accent, ear, pal.accent, 0.125, hy + 0.295, 0.0, 1, 1, 1, 0, 0, -0.26, [0.94, 1.0]);
    addPart(b.accent, ear, pal.accent, -0.125, hy + 0.295, 0.0, 1, 1, 1, 0, 0, 0.26, [0.94, 1.0]);
    ear.dispose();

    if (!lite) {
      // Twin sculpted earcups with glowing neon-pink ring faces
      const cup = SCULPT.taperCyl(0.074, 0.074, 0.052, 6);
      addPart(b.matte, cup, pal.matte, 0.22, hy + 0.01, 0.0, 1, 1, 1, 0, 0, Math.PI * 0.5, [0.78, 1.0]);
      addPart(b.matte, cup, pal.matte, -0.22, hy + 0.01, 0.0, 1, 1, 1, 0, 0, Math.PI * 0.5, [0.78, 1.0]);
      cup.dispose();

      const led = SCULPT.taperCyl(0.046, 0.046, 0.058, 5);
      addPart(b.accent, led, pal.accent, 0.225, hy + 0.01, 0.0, 1, 1, 1, 0, 0, Math.PI * 0.5, [0.95, 1.0]);
      addPart(b.accent, led, pal.accent, -0.225, hy + 0.01, 0.0, 1, 1, 1, 0, 0, Math.PI * 0.5, [0.95, 1.0]);
      led.dispose();

      // Curved studio boom stream-mic
      const mic = SCULPT.taperCyl(0.012, 0.014, 0.19, 5);
      put(b.metal, mic, pal.metal, 0.15, hy - 0.04, 0.14, 1, 1, 1, 1.15, 0.55, 0, [0.84, 1.0]);
    }
    return true;
  },

  buildSecondary(sec, ctx) {
    const { pal } = ctx;
    // Floating '#' hashtag holographic badge orbiting above left shoulder (4 crisp bars, 80 tris)
    const bar = SCULPT.taperCyl(0.017, 0.017, 0.24, 5);
    // Two slightly slanted vertical bars
    addPart(sec.orbitFocus.accent, bar, pal.accent, -0.048, 0, 0, 1, 1, 1, 0, 0, -0.14, [0.96, 1.0]);
    addPart(sec.orbitFocus.accent, bar, pal.accent, 0.048, 0, 0, 1, 1, 1, 0, 0, -0.14, [0.96, 1.0]);
    // Two horizontal crossbars
    addPart(sec.orbitFocus.accent, bar, pal.accent, 0, 0.048, 0, 1, 1, 1, 0, 0, Math.PI * 0.5, [0.96, 1.0]);
    addPart(sec.orbitFocus.accent, bar, pal.accent, 0, -0.048, 0, 1, 1, 1, 0, 0, Math.PI * 0.5, [0.96, 1.0]);
    bar.dispose();
    return true;
  },

  buildWeaponR(b, ctx) {
    const { pal, lite } = ctx;
    // Telescoping rose-chrome selfie-stick smartphone launcher
    const pole = SCULPT.taperCyl(0.017, 0.025, 0.56, 6);
    put(b.metal, pole, pal.metal, 0, 0.30, -0.02, 1, 1, 1, 0, 0, 0, [0.82, 1.0]);

    const phone = SCULPT.bevelBox(0.18, 0.28, 0.032, 0.008);
    put(lite ? b.accent : b.matte, phone, lite ? pal.accent : pal.matte, 0, 0.65, -0.07, 1, 1, 1, -0.42, 0, 0, [0.80, 1.0]);

    if (!lite) {
      const yoke = SCULPT.wedge(0.11, 0.08, 0.06);
      put(b.metal, yoke, pal.metal, 0, 0.56, -0.04, 1, 1, 1, 0, 0, 0, [0.84, 1.0]);

      const oled = SCULPT.bevelBox(0.145, 0.23, 0.016, 0.004);
      put(b.accent, oled, pal.accent, 0, 0.642, -0.086, 1, 1, 1, -0.42, 0, 0, [0.96, 1.0]);
    }
  },

  buildWeaponL(b, ctx) {
    if (ctx.lite) return;
    const { pal } = ctx;
    // Mini stream megaphone / pocket flash disc
    const horn = SCULPT.taperCyl(0.092, 0.036, 0.17, 6);
    put(b.metal, horn, pal.metal, 0, 0.16, -0.02, 1, 1, 1, 0, 0, 0, [0.82, 1.0]);

    const flash = SCULPT.taperCyl(0.072, 0.072, 0.024, 6);
    put(b.accent, flash, pal.accent, 0, 0.25, -0.02, 1, 1, 1, 0, 0, 0, [0.96, 1.0]);
  },
};

// ============================================================================
// 4. Clip (clip) - Content Creator | A5_MARKSMAN
// Orange director headband + athletic tracksuit, shoulder-mounted 4K cinema
// camera rig (hand_r/packRig), glowing mini circular Ring Light (orbitFocus/hand_l).
// ============================================================================
const PROFILE_CLIP = {
  archetype: 'A5_MARKSMAN',
  scale: [0.96, 0.94],
  attackFamily: 'RANGED_RIFLE_SNAP',
  fidget: 'drone',
  castMap: {
    Q: 'cast_thrust',
    W: 'cast_slam',
    E: 'cast_dash',
    R: 'cast_channel',
  },
  weaponTipOffset: [0.0, 0.76, -0.08],
  palette: {
    matte: 0xff6b35,
    metal: 0x505864,
    accent: 0xfff3c4,
    skin: 0xdeb89a,
    hair: 0x1b1b23,
    trim: 0x1b1b23,
    emissiveIdle: 0.78,
    emissiveCast: 2.05,
  },

  buildTorso(b, ctx) {
    const { K, pal, lite } = ctx;
    const h = K.neckY - K.hipY;
    const rw = K.waistW * 0.45;
    const rc = K.shW * 0.39;
    const midY = K.hipY + h * 0.54;

    // Athletic blaze-orange tracksuit jacket
    const body = SCULPT.lathe(
      [
        [rw * 0.88, 0],
        [rw * 0.98, h * 0.24],
        [rc * 0.96, h * 0.72],
        [rc * 1.02, h * 0.90],
        [rc * 0.52, h * 1.00],
      ],
      lite ? 6 : 8
    );
    put(b.matte, body, pal.matte, 0, K.hipY, 0, 1.0, 1.0, 0.68, 0, 0, 0, [0.74, 1.0]);

    // Popped obsidian athletic track collar
    const collar = SCULPT.taperCyl(0.15, 0.17, 0.08, 6);
    put(b.matte, collar, pal.trim, 0, K.neckY - 0.03, 0, 1.04, 1, 0.96, 0, 0, 0, [0.78, 1.0]);

    if (!lite) {
      // Twin obsidian racing stripes across shoulders
      const stripe = SCULPT.wedge(0.075, h * 0.44, 0.05);
      addPart(b.matte, stripe, pal.trim, 0.20, midY + 0.14, 0.16, 1, 1, 1, 0, 0.25, -0.22, [0.76, 1.0]);
      addPart(b.matte, stripe, pal.trim, -0.20, midY + 0.14, 0.16, 1, 1, 1, 0, -0.25, 0.22, [0.76, 1.0]);
      stripe.dispose();

      // Front athletic zipper trim
      const zip = SCULPT.taperCyl(0.014, 0.014, h * 0.58, 5);
      put(b.metal, zip, 0xaeb8c4, 0, midY + 0.04, rc * 0.69, 1, 1, 1, 0, 0, 0, [0.84, 1.0]);
    }
    return true;
  },

  buildHead(b, ctx) {
    const { K, pal, lite } = ctx;
    const hy = K.headY;
    buildSculptedHeadBase(b, ctx, 0.98, 0.98);

    // Spiky cropped dark hair cap
    const hair = SCULPT.dome(0.218, 6);
    put(b.matte, hair, pal.hair, 0, hy + 0.055, -0.02, 1.02, 0.96, 1.04, -0.14, 0, 0, [0.76, 1.0]);

    // Vivid orange director headband wrapped around brow
    const band = SCULPT.taperCyl(0.224, 0.222, 0.068, lite ? 6 : 8);
    put(b.matte, band, pal.matte, 0, hy + 0.10, -0.005, 1.02, 1, 1.0, -0.08, 0, 0, [0.84, 1.0]);

    if (!lite) {
      // Trailing dual orange director headband tie-ribbons at back of head
      const tie = SCULPT.wedge(0.055, 0.24, 0.024);
      addPart(b.matte, tie, pal.matte, 0.045, hy + 0.02, -0.24, 1, 1, 1, 0.36, 0, 0.18, [0.80, 1.0]);
      addPart(b.matte, tie, shadeHex(pal.matte, 0.90), -0.045, hy + 0.00, -0.25, 1, 1, 1, 0.44, 0, -0.22, [0.80, 1.0]);
      tie.dispose();
    }
    return true;
  },

  buildSecondary(sec, ctx) {
    const { pal, lite } = ctx;
    // Dorsal cinema battery / shoulder-rig counter-weight pack
    if (lite) {
      const pack = SCULPT.taperCyl(0.14, 0.15, 0.28, 6);
      put(sec.packRig.metal, pack, pal.metal, 0, 0.04, -0.08, 1.1, 1, 0.65, 0, 0, 0, [0.76, 1.0]);
    } else {
      const pack = SCULPT.bevelBox(0.32, 0.30, 0.16, 0.03);
      put(sec.packRig.metal, pack, pal.metal, 0, 0.04, -0.08, 1, 1, 1, 0, 0, 0, [0.76, 1.0]);

      // Shoulder-mount rig support arm bridging toward right shoulder
      const brace = SCULPT.taperCyl(0.024, 0.024, 0.34, 5);
      put(sec.packRig.metal, brace, 0xaeb8c4, -0.22, 0.16, 0.04, 1, 1, 1, 1.18, 0, 0.28, [0.82, 1.0]);
    }

    // Glowing mini circular LED Ring Light hovering cleanly over left shoulder (orbitFocus)
    const ring = SCULPT.torus(0.16, 0.030, lite ? 6 : 8);
    put(sec.orbitFocus.accent, ring, pal.accent, 0, 0.04, 0, 1, 1, 1, 0, 0, 0, [0.96, 1.0]);

    if (!lite) {
      // Collapsible mini tripod stem under Ring Light
      const stem = SCULPT.taperCyl(0.016, 0.022, 0.22, 5);
      put(sec.orbitFocus.metal, stem, 0xaeb8c4, 0, -0.18, 0, 1, 1, 1, 0, 0, 0, [0.82, 1.0]);
    }
    return true;
  },

  buildWeaponR(b, ctx) {
    const { pal, lite } = ctx;
    // Shoulder-mounted 4K Cinema Camera Rig with flared Matte-Box Lens Hood
    const cage = SCULPT.bevelBox(0.22, 0.36, 0.21, 0.024);
    put(b.metal, cage, pal.metal, 0, 0.28, -0.08, 1, 1, 1, 0, 0, 0, [0.76, 1.0]);

    // Stepped telephoto lens barrel
    const barrel = SCULPT.taperCyl(0.072, 0.086, 0.22, 6);
    put(b.matte, barrel, pal.trim, 0, 0.54, -0.08, 1, 1, 1, 0, 0, 0, [0.78, 1.0]);

    // Flared trapezoidal matte-box lens hood
    const hood = SCULPT.taperCyl(0.145, 0.084, 0.15, 6);
    put(b.matte, hood, pal.trim, 0, 0.70, -0.08, 1.18, 1, 0.84, 0, 0, 0, [0.76, 1.0]);

    if (!lite) {
      // Top carry handle + glowing crimson REC tally indicator
      const handle = SCULPT.taperCyl(0.018, 0.018, 0.24, 5);
      put(b.metal, handle, 0xaeb8c4, 0, 0.28, -0.22, 1, 1, 1, 0, 0, 0, [0.84, 1.0]);

      const rec = SCULPT.taperCyl(0.032, 0.032, 0.045, 5);
      put(b.accent, rec, 0xff3b3b, 0, 0.38, -0.24, 1, 1, 1, Math.PI * 0.5, 0, 0, [0.96, 1.0]);

      // Side flip-out monitor panel
      const mon = SCULPT.wedge(0.14, 0.11, 0.024);
      put(b.accent, mon, pal.accent, -0.15, 0.24, -0.08, 1, 1, 1, 0, -0.45, 0, [0.94, 1.0]);
    }
  },

  buildWeaponL(b, ctx) {
    const { pal, lite } = ctx;
    if (lite) {
      const slate = SCULPT.wedge(0.24, 0.24, 0.036);
      put(b.matte, slate, pal.trim, 0, 0.20, -0.03, 1, 1, 1, -0.10, 0, 0, [0.78, 1.0]);
      return;
    }
    // Hinged black-and-white Director's Clapperboard + clip-on mini studio glow ring
    const slate = SCULPT.bevelBox(0.28, 0.24, 0.032, 0.008);
    put(b.matte, slate, pal.trim, 0, 0.18, -0.03, 1, 1, 1, -0.10, 0, 0, [0.78, 1.0]);

    const clap = SCULPT.wedge(0.28, 0.06, 0.034);
    put(b.matte, clap, 0xeef2f6, 0.02, 0.33, -0.045, 1, 1, 1, -0.10, 0, 0.24, [0.88, 1.0]);

    const miniLight = SCULPT.taperCyl(0.044, 0.044, 0.022, 5);
    put(b.accent, miniLight, pal.accent, 0, 0.18, -0.052, 1, 1, 1, Math.PI * 0.5 - 0.10, 0, 0, [0.95, 1.0]);
  },
};

// ============================================================================
// 5. Ticket (ticket) - IT Helpdesk | A6_PACK_SUPPORT
// Support call-center headset + cyan polo, dorsal Jira ticket-dispenser backpack
// (packRig) with protruding ticket strip, spring-loaded reel hook launcher (hand_r).
// ============================================================================
const PROFILE_TICKET = {
  archetype: 'A6_PACK_SUPPORT',
  scale: [1.0, 0.98],
  attackFamily: 'RANGED_WAND_CAST',
  fidget: 'watch',
  castMap: {
    Q: 'cast_thrust',
    W: 'cast_channel',
    E: 'cast_slam',
    R: 'cast_channel',
  },
  weaponTipOffset: [0.0, 0.62, -0.04],
  palette: {
    matte: 0x4fc3f7,
    metal: 0xb8c2cc,
    accent: 0x4fc3f7,
    skin: 0xdfb89a,
    hair: 0x2d3436,
    trim: 0x2d3436,
    emissiveIdle: 0.75,
    emissiveCast: 2.05,
  },

  buildTorso(b, ctx) {
    const { K, pal, lite } = ctx;
    const h = K.neckY - K.hipY;
    const rw = K.waistW * 0.45;
    const rc = K.shW * 0.40;
    const midY = K.hipY + h * 0.52;

    // Sky-blue / cyan IT helpdesk polo torso
    const body = SCULPT.lathe(
      [
        [rw * 0.90, 0],
        [rw * 1.04, h * 0.24],
        [rc * 0.96, h * 0.72],
        [rc * 1.02, h * 0.90],
        [rc * 0.52, h * 1.00],
      ],
      lite ? 6 : 8
    );
    put(b.matte, body, pal.matte, 0, K.hipY, 0, 1.0, 1.0, 0.76, 0, 0, 0, [0.74, 1.0]);

    if (!lite) {
      // Crisp folded cyan polo collar
      const collar = SCULPT.taperCyl(0.15, 0.175, 0.075, 6);
      put(b.matte, collar, 0x29a8df, 0, K.neckY - 0.03, 0.01, 1.04, 1, 0.96, 0, 0, 0, [0.80, 1.0]);

      // Dark canvas utility belt
      const belt = SCULPT.taperCyl(rw * 1.06, rw * 1.08, 0.085, 5);
      put(b.matte, belt, pal.trim, 0, K.hipY + h * 0.16, 0, 1.02, 1, 0.80, 0, 0, 0, [0.74, 0.95]);

      // Chest IT ID badge lanyard card
      const badge = SCULPT.wedge(0.11, 0.14, 0.03);
      put(b.matte, badge, 0xf2f6fa, 0.11, midY + 0.08, rc * 0.78, 1, 1, 1, 0, 0, 0, [0.90, 1.0]);
    }
    return true;
  },

  buildHead(b, ctx) {
    const { K, pal, lite } = ctx;
    const hy = K.headY;
    buildSculptedHeadBase(b, ctx, 1.02, 1.0);

    // Neat parted dark hair cap
    const hair = SCULPT.dome(0.222, 6);
    put(b.matte, hair, pal.hair, 0, hy + 0.05, -0.02, 1.02, 0.94, 1.04, -0.14, 0, 0, [0.76, 1.0]);

    // Call-center support headset: brushed-steel over-crown headband + dual cyan-rimmed earcups
    addHeadbandArch(b.metal, pal.metal, hy, 0.232, 0.019);

    const cup = SCULPT.taperCyl(0.076, 0.076, 0.056, 5);
    addPart(b.accent, cup, pal.accent, 0.228, hy + 0.01, 0.0, 1, 1, 1, 0, 0, Math.PI * 0.5, [0.88, 1.0]);
    addPart(b.accent, cup, pal.accent, -0.228, hy + 0.01, 0.0, 1, 1, 1, 0, 0, Math.PI * 0.5, [0.88, 1.0]);
    cup.dispose();

    if (!lite) {
      // Articulated curved call-center boom mic + mute LED tip
      const boom = SCULPT.taperCyl(0.012, 0.014, 0.21, 5);
      put(b.metal, boom, pal.metal, 0.15, hy - 0.04, 0.145, 1, 1, 1, 1.16, 0.56, 0, [0.84, 1.0]);

      const tip = SCULPT.taperCyl(0.022, 0.022, 0.032, 5);
      put(b.accent, tip, 0xffd23f, 0.065, hy - 0.075, 0.215, 1, 1, 1, 0, 0, Math.PI * 0.5, [0.95, 1.0]);
    }
    return true;
  },

  buildSecondary(sec, ctx) {
    const { pal, lite } = ctx;
    // Tall dorsal Jira Ticket-Dispenser Backpack
    const chassis = SCULPT.bevelBox(0.46, 0.54, 0.26, 0.045);
    put(sec.packRig.metal, chassis, pal.metal, 0, 0.02, -0.14, 1, 1, 1, 0, 0, 0, [0.76, 1.0]);

    // Protruding perforated white ticket strip emerging from top printer feed slot
    const strip1 = SCULPT.wedge(0.26, 0.22, 0.028);
    put(sec.packRig.matte, strip1, 0xf2f6fa, 0, 0.37, -0.15, 1, 1, 1, -0.32, 0, 0, [0.90, 1.0]);

    // Top amber P1 emergency strobe beacon on upper-right shoulder corner
    const beacon = SCULPT.taperCyl(0.052, 0.062, 0.11, 6);
    put(sec.packRig.accent, beacon, 0xffd23f, -0.17, 0.34, -0.12, 1, 1, 1, 0, 0, 0, [0.95, 1.0]);

    if (!lite) {
      // Second curled ticket-stub fold protruding cleanly
      const strip2 = SCULPT.wedge(0.24, 0.18, 0.024);
      put(sec.packRig.matte, strip2, 0xe8f2fa, 0, 0.49, -0.23, 1, 1, 1, -0.95, 0, 0, [0.92, 1.0]);

      // Recessed glowing cyan Jira queue OLED readout on back of dispenser
      const oled = SCULPT.bevelBox(0.30, 0.16, 0.028, 0.008);
      put(sec.packRig.accent, oled, pal.accent, 0, 0.08, -0.275, 1, 1, 1, 0, 0, 0, [0.95, 1.0]);
    }
    return true;
  },

  buildWeaponR(b, ctx) {
    const { pal, lite } = ctx;
    // Spring-loaded badge-lanyard reel hook launcher
    const reel = SCULPT.taperCyl(0.092, 0.092, 0.095, 6);
    put(b.metal, reel, pal.metal, 0, 0.16, -0.06, 1, 1, 1, 0, 0, Math.PI * 0.5, [0.80, 1.0]);

    const barrel = SCULPT.taperCyl(0.036, 0.044, 0.42, 6);
    put(b.matte, barrel, pal.trim, 0, 0.32, -0.04, 1, 1, 1, 0, 0, 0, [0.78, 1.0]);

    if (lite) {
      const hook = SCULPT.wedge(0.14, 0.16, 0.045);
      put(b.accent, hook, pal.accent, 0, 0.58, -0.04, 1, 1, 1, 0, 0, 0, [0.94, 1.0]);
    } else {
      // Twin spring-loaded escalation grapple prongs
      const prong = SCULPT.wedge(0.056, 0.16, 0.045);
      addPart(b.accent, prong, pal.accent, 0.055, 0.58, -0.04, 1, 1, 1, 0, 0, -0.26, [0.95, 1.0]);
      addPart(b.accent, prong, pal.accent, -0.055, 0.58, -0.04, 1, 1, 1, 0, 0, 0.26, [0.95, 1.0]);
      prong.dispose();
    }
  },

  buildWeaponL(b, ctx) {
    if (ctx.lite) return;
    const { pal } = ctx;
    // Ruggedized IT Helpdesk Diagnostic Tablet
    const body = SCULPT.bevelBox(0.26, 0.34, 0.036, 0.010);
    put(b.matte, body, pal.trim, 0, 0.22, -0.03, 1, 1, 1, -0.10, 0, 0, [0.78, 1.0]);

    const screen = SCULPT.bevelBox(0.20, 0.26, 0.016, 0.004);
    put(b.accent, screen, pal.accent, 0, 0.22, -0.052, 1, 1, 1, -0.10, 0, 0, [0.95, 1.0]);
  },
};

// ============================================================================
// 6. Aide (aide) - Executive Assistant | A6_PACK_SUPPORT
// Lavender hair bun + tailored blazer, schedule/thermos pack (packRig),
// glowing executive planner grimoire (hand_l), precision stylus/bell wand (hand_r).
// ============================================================================
const PROFILE_AIDE = {
  archetype: 'A6_PACK_SUPPORT',
  scale: [1.04, 0.92],
  attackFamily: 'RANGED_WAND_CAST',
  fidget: 'stylus',
  castMap: {
    Q: 'cast_thrust',
    W: 'cast_channel',
    E: 'cast_dash',
    R: 'cast_channel',
  },
  weaponTipOffset: [0.0, 0.62, -0.02],
  palette: {
    matte: 0xb39ddb,
    metal: 0xcfd8dc,
    accent: 0xd1c4e9,
    skin: 0xe4c0a4,
    hair: 0x8f74c4,
    trim: 0x37474f,
    emissiveIdle: 0.72,
    emissiveCast: 2.05,
  },

  buildTorso(b, ctx) {
    const { K, pal, lite } = ctx;
    const h = K.neckY - K.hipY;
    const rw = K.waistW * 0.42;
    const rc = K.shW * 0.37;
    const midY = K.hipY + h * 0.54;

    // Tailored slender soft-lavender blazer torso
    const body = SCULPT.lathe(
      [
        [rw * 0.96, 0],
        [rw * 0.88, h * 0.28],
        [rc * 0.95, h * 0.74],
        [rc * 1.00, h * 0.90],
        [rc * 0.50, h * 1.00],
      ],
      lite ? 6 : 8
    );
    put(b.matte, body, pal.matte, 0, K.hipY, 0, 0.96, 1.0, 0.68, 0, 0, 0, [0.76, 1.0]);

    if (!lite) {
      // Ivory blouse V-neckline insert
      const blouse = SCULPT.wedge(0.18, h * 0.38, 0.044);
      put(b.matte, blouse, 0xf5f0fa, 0, midY + 0.14, rc * 0.65, 1, 1, 1, Math.PI, 0, 0, [0.88, 1.0]);

      // Tailored lavender shawl lapels
      const lapel = SCULPT.wedge(0.085, h * 0.42, 0.04);
      addPart(b.matte, lapel, shadeHex(pal.matte, 0.86), 0.10, midY + 0.12, rc * 0.67, 1, 1, 1, 0, 0, -0.20, [0.80, 1.0]);
      addPart(b.matte, lapel, shadeHex(pal.matte, 0.86), -0.10, midY + 0.12, rc * 0.67, 1, 1, 1, 0, 0, 0.20, [0.80, 1.0]);
      lapel.dispose();

      // Cinched deep-plum waist belt + silver VIP lanyard clasp
      const belt = SCULPT.taperCyl(rw * 0.94, rw * 0.96, 0.072, 6);
      put(b.matte, belt, pal.trim, 0, K.hipY + h * 0.24, 0, 0.98, 1, 0.72, 0, 0, 0, [0.74, 0.96]);

      const clasp = SCULPT.taperCyl(0.025, 0.025, 0.020, 5);
      put(b.metal, clasp, pal.metal, 0, midY + 0.06, rc * 0.70, 1, 1, 1, Math.PI * 0.5, 0, 0, [0.90, 1.0]);
    }
    return true;
  },

  buildHead(b, ctx) {
    const { K, pal, lite } = ctx;
    const hy = K.headY;
    buildSculptedHeadBase(b, ctx, 0.96, 1.0);

    // Sleek lavender hair cap
    const hair = SCULPT.dome(0.214, 6);
    put(b.matte, hair, pal.hair, 0, hy + 0.05, -0.02, 1.02, 0.95, 1.04, -0.14, 0, 0, [0.78, 1.0]);

    // High sculpted lavender executive hair bun (chignon perched at rear-top crown)
    if (lite) {
      const bun = SCULPT.dome(0.118, 6);
      put(b.matte, bun, 0xa68ce0, 0, hy + 0.22, -0.13, 1.0, 1.08, 1.0, -0.35, 0, 0, [0.82, 1.0]);
    } else {
      const bun = SCULPT.lathe(
        [
          [0.001, -0.09],
          [0.105, -0.06],
          [0.125, 0.01],
          [0.092, 0.08],
          [0.001, 0.11],
        ],
        8
      );
      put(b.matte, bun, 0xa68ce0, 0, hy + 0.24, -0.13, 1.02, 1.0, 1.02, -0.32, 0, 0, [0.82, 1.0]);

      // Decorative brushed-silver hair comb pinning the bun
      const comb = SCULPT.wedge(0.18, 0.075, 0.032);
      put(b.metal, comb, pal.metal, 0, hy + 0.20, -0.22, 1, 1, 1, -0.45, 0, 0, [0.88, 1.0]);
    }
    return true;
  },

  buildSecondary(sec, ctx) {
    const { pal, lite } = ctx;
    // Structured vertical executive schedule satchel
    const satchel = SCULPT.bevelBox(0.36, 0.44, 0.21, 0.038);
    put(sec.packRig.matte, satchel, 0x5d4037, 0, 0.01, -0.12, 1, 1, 1, 0, 0, 0, [0.74, 1.0]);

    // Twin flanking brushed-silver vacuum thermos flasks
    const thermos = SCULPT.taperCyl(0.066, 0.066, 0.42, 6);
    addPart(sec.packRig.metal, thermos, pal.metal, 0.23, 0.02, -0.12, 1, 1, 1, 0, 0, 0, [0.80, 1.0]);
    addPart(sec.packRig.metal, thermos, pal.metal, -0.23, 0.02, -0.12, 1, 1, 1, 0, 0, 0, [0.80, 1.0]);
    thermos.dispose();

    // Protruding illuminated lilac schedule divider tabs
    const tab = SCULPT.wedge(0.12, 0.14, 0.026);
    addPart(sec.packRig.accent, tab, pal.accent, -0.06, 0.27, -0.12, 1, 1, 1, -0.18, 0, 0.08, [0.95, 1.0]);
    if (!lite) {
      addPart(sec.packRig.accent, tab, 0xe1bee7, 0.07, 0.25, -0.15, 1, 1, 1, -0.24, 0, -0.08, [0.95, 1.0]);
    }
    tab.dispose();
    return true;
  },

  buildWeaponR(b, ctx) {
    const { pal, lite } = ctx;
    // Precision executive stylus / concierge bell wand
    const shaft = SCULPT.taperCyl(0.016, 0.026, 0.54, 6);
    put(b.metal, shaft, pal.metal, 0, 0.28, -0.02, 1, 1, 1, 0, 0, 0, [0.82, 1.0]);

    // Glowing precision lilac stylus nib cone
    const nib = SCULPT.taperCyl(0.004, 0.026, 0.12, 5);
    put(b.accent, nib, pal.accent, 0, 0.59, -0.02, 1, 1, 1, 0, 0, 0, [0.96, 1.0]);

    if (!lite) {
      // Polished concierge bell finial dome below nib
      const bell = SCULPT.dome(0.064, 6);
      put(b.metal, bell, 0xe6d5f5, 0, 0.45, -0.02, 1, 1.15, 1, 0, 0, 0, [0.86, 1.0]);

      // Mid-shaft grip collar ring
      const collar = SCULPT.taperCyl(0.034, 0.034, 0.038, 5);
      put(b.matte, collar, pal.matte, 0, 0.14, -0.02, 1, 1, 1, 0, 0, 0, [0.82, 1.0]);
    }
  },

  buildWeaponL(b, ctx) {
    const { pal, lite } = ctx;
    // Glowing leather-bound Executive Planner Grimoire
    const cover = SCULPT.bevelBox(0.28, 0.34, 0.042, 0.010);
    put(lite ? b.accent : b.matte, cover, lite ? pal.accent : 0x5d4037, 0, 0.22, -0.03, 1, 1, 1, -0.14, 0, 0, [0.78, 1.0]);

    if (!lite) {
      const pages = SCULPT.bevelBox(0.23, 0.28, 0.020, 0.004);
      put(b.accent, pages, pal.accent, 0, 0.22, -0.056, 1, 1, 1, -0.14, 0, 0, [0.96, 1.0]);

      const spine = SCULPT.taperCyl(0.020, 0.020, 0.30, 5);
      put(b.metal, spine, pal.metal, -0.135, 0.22, -0.042, 1, 1, 1, -0.14, 0, 0, [0.86, 1.0]);
    }
  },
};

let _registered = false;

export function registerBatch6Champions() {
  if (_registered) return;
  _registered = true;
  registerChampionProfile('em', PROFILE_EM);
  registerChampionProfile('cabler', PROFILE_CABLER);
  registerChampionProfile('viral', PROFILE_VIRAL);
  registerChampionProfile('clip', PROFILE_CLIP);
  registerChampionProfile('ticket', PROFILE_TICKET);
  registerChampionProfile('aide', PROFILE_AIDE);
}

registerBatch6Champions();
