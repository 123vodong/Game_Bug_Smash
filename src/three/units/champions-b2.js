// units/champions-b2.js - Batch 2 bespoke non-boxy 3D champion profiles:
// guard (Brick), cleaner (Mop), courier (Rush), embedded (Volt), dev (Patch), appdev (Swipe).
// Author: Duke Nguyen (duc.nguyen@onethesis.com)

import { registerChampionProfile, SCULPT, addPart } from './proc-archetypes.js';

const PI = Math.PI;
const HALF_PI = PI * 0.5;

const DARK_TRIM = 0x1e222b;
const EYE_PUPIL = 0x141821;

function addOnce(
  bucket,
  geo,
  colorHex,
  x = 0,
  y = 0,
  z = 0,
  sx = 1,
  sy = sx,
  sz = sx,
  rx = 0,
  ry = 0,
  rz = 0,
  aoRange = [0.74, 1.0]
) {
  addPart(bucket, geo, colorHex, x, y, z, sx, sy, sz, rx, ry, rz, aoRange);
  geo.dispose();
}

function latheDome(r, segs = 6) {
  return SCULPT.lathe(
    [
      [r, 0],
      [r * 0.86, r * 0.52],
      [r * 0.45, r * 0.88],
      [0.001, r],
    ],
    segs
  );
}

function buildFaceHead(b, ctx, widthMul = 1.0, heightMul = 1.0) {
  const { K, pal, lite } = ctx;
  const segs = lite ? 5 : 6;
  const hy = K.headY;
  const rx = 0.205 * widthMul;
  const ry = 0.215 * heightMul;

  addOnce(
    b.matte,
    SCULPT.lathe(
      [
        [0.001, -ry * 0.94],
        [rx * 0.72, -ry * 0.70],
        [rx * 1.02, ry * 0.05],
        [rx * 0.84, ry * 0.72],
        [0.001, ry * 1.0],
      ],
      segs
    ),
    pal.skin,
    0,
    hy,
    0,
    1,
    1,
    0.96,
    0,
    0,
    0,
    [0.80, 1.0]
  );

  if (!lite) {
    addOnce(
      b.matte,
      SCULPT.taperCyl(0.082 * widthMul, 0.102 * widthMul, 0.13, 5),
      pal.skin,
      0,
      0.03,
      0,
      1,
      1,
      1,
      0,
      0,
      0,
      [0.72, 0.94]
    );

    const eyeZ = rx * 0.90;
    const eyeX = rx * 0.37;
    const eyeGeo = SCULPT.taperCyl(0.022, 0.022, 0.014, 5);
    addPart(b.matte, eyeGeo, EYE_PUPIL, -eyeX, hy + 0.02, eyeZ, 1, 1, 1.15, HALF_PI, 0, 0, [0.9, 1.0]);
    addPart(b.matte, eyeGeo, EYE_PUPIL, eyeX, hy + 0.02, eyeZ, 1, 1, 1.15, HALF_PI, 0, 0, [0.9, 1.0]);
    eyeGeo.dispose();
  }
}

// ============================================================================
// 1. GUARD (Brick - the Security Guard) - A1_BULWARK
// ============================================================================
const GUARD_NAVY = 0x24324f;
const GUARD_NAVY_DARK = 0x182238;
const GUARD_GOLD = 0xffd23f;
const GUARD_BRASS = 0xe4ba48;
const GUARD_PAPER = 0xe8e4d4;
const GUARD_HALOGEN = 0xfff3a0;
const GUARD_STROBE = 0x4a7bd0;

const GUARD_PROFILE = {
  archetype: 'A1_BULWARK',
  locomotionMode: 'biped',
  scale: [1.14, 1.18],
  attackFamily: 'MELEE_SLAM',
  fidget: 'wrench',
  castMap: {
    Q: 'cast_dash',
    W: 'cast_slam',
    E: 'cast_slam',
    R: 'cast_slam',
  },
  palette: {
    matte: GUARD_NAVY,
    metal: 0xb4beca,
    accent: GUARD_HALOGEN,
    skin: 0xd9a273,
    hair: 0x1b212c,
    trim: GUARD_NAVY_DARK,
    emissiveIdle: 0.70,
    emissiveCast: 2.00,
  },
  weaponTipOffset: [0, 0.70, 0],

  buildHead(b, ctx) {
    const { K, lite } = ctx;
    const hy = K.headY;
    const segs = lite ? 5 : 7;
    buildFaceHead(b, ctx, 1.10, 1.00);

    // Peaked security officer cap crown
    addOnce(
      b.matte,
      SCULPT.lathe(
        [
          [0.23, 0.0],
          [0.285, 0.12],
          [0.23, 0.21],
          [0.001, 0.23],
        ],
        segs
      ),
      GUARD_NAVY,
      0,
      hy + 0.11,
      -0.01,
      1.04,
      1.0,
      1.08,
      -0.08,
      0,
      0,
      [0.76, 1.0]
    );

    // Forward curved security cap visor brim
    addOnce(
      b.matte,
      SCULPT.wedge(0.36, 0.20, 0.035),
      0x141922,
      0,
      hy + 0.105,
      0.23,
      1,
      1,
      1,
      HALF_PI + 0.20,
      0,
      0,
      [0.78, 1.0]
    );

    // Prominent golden security shield badge on front of cap
    addOnce(
      b.metal,
      SCULPT.wedge(0.11, 0.11, 0.036),
      GUARD_BRASS,
      0,
      hy + 0.22,
      0.245,
      1,
      1,
      1,
      -0.12,
      0,
      PI,
      [0.88, 1.0]
    );
    return true;
  },

  buildTorso(b, ctx) {
    const { K, lite } = ctx;
    const segs = lite ? 5 : 6;
    const hTorso = K.neckY - K.hipY;

    // Tapered navy waist
    addOnce(
      b.matte,
      SCULPT.taperCyl(K.shW * 0.34, K.waistW * 0.44, hTorso * 0.46, segs),
      GUARD_NAVY_DARK,
      0,
      K.hipY + hTorso * 0.23,
      0,
      1.14,
      1,
      0.82,
      0,
      0,
      0,
      [0.72, 0.96]
    );

    // Broad chamfered hexagonal armored uniform chest
    addOnce(
      b.matte,
      lite
        ? SCULPT.wedge(K.shW * 0.72, hTorso * 0.56, 0.50)
        : SCULPT.bevelBox(K.shW * 0.72, hTorso * 0.56, 0.52, 0.085),
      GUARD_NAVY,
      0,
      K.shY - 0.14,
      0.02,
      1,
      1,
      1,
      0,
      0,
      lite ? PI : 0,
      [0.76, 1.0]
    );

    // Dual wide riot shoulder pauldrons
    const pauldronGeo = latheDome(0.27, lite ? 5 : 6);
    addPart(b.matte, pauldronGeo, GUARD_NAVY, K.shX * 0.84, K.shY + 0.04, 0, 1.12, 0.78, 1.04, 0, 0, -0.28, [0.78, 1.0]);
    addPart(b.matte, pauldronGeo, GUARD_NAVY, -K.shX * 0.84, K.shY + 0.04, 0, 1.12, 0.78, 1.04, 0, 0, 0.28, [0.78, 1.0]);
    pauldronGeo.dispose();

    // Chest golden security shield badge
    addOnce(
      b.metal,
      SCULPT.wedge(0.14, 0.14, 0.04),
      GUARD_BRASS,
      0.20,
      K.shY - 0.06,
      0.28,
      1,
      1,
      1,
      0,
      0,
      PI,
      [0.88, 1.0]
    );

    if (!lite) {
      // Tactical belt + gold pauldron trims + shoulder strobe
      addOnce(b.matte, SCULPT.taperCyl(K.waistW * 0.48, K.waistW * 0.49, 0.11, 6), DARK_TRIM, 0, K.hipY + 0.10, 0, 1.12, 1, 0.84);
      const rimGeo = SCULPT.wedge(0.26, 0.055, 0.32);
      addPart(b.matte, rimGeo, GUARD_GOLD, K.shX * 0.92, K.shY + 0.01, 0, 1, 1, 1, 0, 0, -0.28, [0.85, 1.0]);
      addPart(b.matte, rimGeo, GUARD_GOLD, -K.shX * 0.92, K.shY + 0.01, 0, 1, 1, 1, 0, 0, 0.28, [0.85, 1.0]);
      rimGeo.dispose();
      addOnce(b.accent, SCULPT.wedge(0.20, 0.05, 0.055), GUARD_STROBE, -0.22, K.shY + 0.16, 0.08, 1, 1, 1, 0, 0, 0, [0.95, 1.0]);
    }
    return true;
  },

  buildSecondary(sec, ctx) {
    const { pal, lite } = ctx;

    // Dorsal tactical walkie-radio pack
    addOnce(
      sec.packRig.matte,
      SCULPT.wedge(0.30, 0.36, 0.18),
      DARK_TRIM,
      0.06,
      0.0,
      -0.10,
      1,
      1,
      1,
      0,
      0,
      PI,
      [0.74, 0.98]
    );

    // Tall metallic walkie whip antenna
    addOnce(
      sec.packRig.metal,
      SCULPT.taperCyl(0.012, 0.024, 0.56, 5),
      pal.metal,
      0.14,
      0.42,
      -0.11,
      1,
      1,
      1,
      -0.08,
      0,
      -0.10,
      [0.82, 1.0]
    );

    // Diagonal collapsible yellow caution sawhorse bar across rear
    addOnce(
      sec.packRig.matte,
      SCULPT.wedge(0.11, 0.96, 0.055),
      GUARD_GOLD,
      0.0,
      0.02,
      -0.21,
      1,
      1,
      1,
      0,
      0,
      -0.58,
      [0.76, 1.0]
    );

    if (!lite) {
      addOnce(
        sec.packRig.accent,
        SCULPT.taperCyl(0.032, 0.024, 0.06, 5),
        GUARD_STROBE,
        0.17,
        0.70,
        -0.13,
        1,
        1,
        1,
        0,
        0,
        0,
        [0.95, 1.0]
      );
    }
    return true;
  },

  buildWeaponR(b, ctx) {
    const { pal, lite } = ctx;
    const segs = lite ? 5 : 7;

    // Knurled tactical flashlight stun-baton along +Y (weapon_tip at y = 0.70)
    addOnce(
      b.metal,
      SCULPT.lathe(
        [
          [0.036, -0.14],
          [0.040, 0.36],
          [0.086, 0.62],
          [0.082, 0.68],
          [0.056, 0.66],
        ],
        segs
      ),
      0x2c3442,
      0,
      0,
      0,
      1,
      1,
      1,
      0,
      0,
      0,
      [0.74, 1.0]
    );

    // Warm halogen glowing flashlight lens
    addOnce(
      b.accent,
      latheDome(0.074, lite ? 5 : 6),
      GUARD_HALOGEN,
      0,
      0.66,
      0,
      1,
      0.55,
      1,
      0,
      0,
      0,
      [0.95, 1.0]
    );

    if (!lite) {
      // Dual stun-baton arc prongs
      const prongGeo = SCULPT.wedge(0.022, 0.08, 0.024);
      addPart(b.metal, prongGeo, pal.metal, 0.062, 0.71, 0);
      addPart(b.metal, prongGeo, pal.metal, -0.062, 0.71, 0);
      prongGeo.dispose();
    }
  },

  buildWeaponL(b, ctx) {
    const { lite } = ctx;

    // Heavy perimeter Policy Clipboard riot-shield on handslot.l (+Y forward, -Z up)
    addOnce(
      b.metal,
      lite
        ? SCULPT.wedge(0.56, 0.075, 0.78)
        : SCULPT.bevelBox(0.56, 0.075, 0.78, 0.024),
      0x34435e,
      0.08,
      0.16,
      -0.02,
      1,
      1,
      1,
      0.06,
      0,
      -0.28,
      [0.74, 1.0]
    );

    // Oversized brass clipboard spring-clip at top edge (-Z = world UP)
    addOnce(
      b.metal,
      SCULPT.wedge(0.24, 0.09, 0.14),
      GUARD_BRASS,
      0.09,
      0.21,
      -0.36,
      1,
      1,
      1,
      0.06,
      0,
      -0.28,
      [0.86, 1.0]
    );

    if (!lite) {
      // Recessed ivory policy sheet + hazard bumper + top compliance LED strip
      addOnce(b.matte, SCULPT.wedge(0.42, 0.03, 0.54), GUARD_PAPER, 0.095, 0.205, -0.02, 1, 1, 1, 0.06, 0, -0.28, [0.86, 1.0]);
      addOnce(b.accent, SCULPT.wedge(0.30, 0.04, 0.05), GUARD_STROBE, 0.095, 0.22, -0.28, 1, 1, 1, 0.06, 0, -0.28, [0.95, 1.0]);
    }
  },
};

// ============================================================================
// 2. CLEANER (Mop - the Night-Shift Cleaner) - A8_MOBILITY_RIDER
// ============================================================================
const CLEANER_APRON = 0x2ecc71;
const CLEANER_SHIRT = 0x204d38;
const CLEANER_YELLOW = 0xffe066;
const CLEANER_WOOD = 0x8b6a3e;
const CLEANER_SUDS = 0x7ec8ff;

function buildCleanerMop(b, ctx) {
  const { pal, lite } = ctx;
  const segs = lite ? 5 : 7;

  // Long tapered oak wooden mop pole along +Y
  addOnce(
    b.matte,
    SCULPT.taperCyl(0.032, 0.036, 1.24, segs),
    CLEANER_WOOD,
    0,
    0.34,
    0,
    1,
    1,
    1,
    0,
    0,
    0,
    [0.76, 1.0]
  );

  // Flared scalloped microfiber/yarn mop head bell
  addOnce(
    b.matte,
    SCULPT.lathe(
      [
        [0.064, 0.0],
        [0.165, 0.09],
        [0.21, 0.18],
        [0.13, 0.26],
        [0.001, 0.26],
      ],
      lite ? 5 : 8
    ),
    CLEANER_YELLOW,
    0,
    0.94,
    0,
    1,
    1,
    1,
    0,
    0,
    0,
    [0.74, 1.0]
  );

  // Soaked soapy-cyan wet fringe glow ring
  addOnce(
    b.accent,
    SCULPT.taperCyl(0.19, 0.22, 0.065, lite ? 5 : 7),
    CLEANER_SUDS,
    0,
    1.13,
    0,
    1,
    1,
    1,
    0,
    0,
    0,
    [0.94, 1.0]
  );

  if (!lite) {
    // Brushed steel clamp ferrule
    addOnce(b.metal, SCULPT.taperCyl(0.068, 0.044, 0.11, 6), pal.metal, 0, 0.92, 0, 1, 1, 1, 0, 0, 0, [0.82, 1.0]);
  }
}

function buildCleanerBucket(b, ctx) {
  const { pal, lite } = ctx;
  const segs = lite ? 5 : 8;

  // Rotate lathe by rx = -HALF_PI so lathe +Y (rim) points to local -Z (world UP)
  addOnce(
    b.metal,
    SCULPT.lathe(
      [
        [0.001, -0.17],
        [0.175, -0.17],
        [0.245, 0.16],
        [0.27, 0.18],
        [0.21, 0.14],
      ],
      segs
    ),
    pal.metal,
    0,
    0.16,
    0.22,
    1,
    1,
    1,
    -HALF_PI,
    0,
    0,
    [0.72, 1.0]
  );

  // Glowing pressurized soapy-water meniscus inside top rim
  addOnce(
    b.accent,
    SCULPT.taperCyl(0.225, 0.21, 0.045, segs),
    CLEANER_SUDS,
    0,
    0.16,
    0.075,
    1,
    1,
    1,
    -HALF_PI,
    0,
    0,
    [0.95, 1.0]
  );

  // Arched steel wire bail handle reaching up to hand_r grip
  addOnce(
    b.metal,
    lite ? SCULPT.wedge(0.36, 0.035, 0.045) : SCULPT.torus(0.20, 0.018, 6),
    pal.metal,
    0,
    0.14,
    lite ? 0.04 : 0.12,
    lite ? 1 : 1.08,
    lite ? 1 : 0.65,
    1.0,
    0,
    0,
    0,
    [0.84, 1.0]
  );

  if (!lite) {
    // Caution-yellow pressurized belly band + forward splash spout
    addOnce(b.matte, SCULPT.taperCyl(0.235, 0.215, 0.07, 7), CLEANER_YELLOW, 0, 0.16, 0.20, 1, 1, 1, -HALF_PI, 0, 0, [0.82, 1.0]);
    addOnce(b.metal, SCULPT.wedge(0.11, 0.12, 0.07), 0x8d99a6, 0, 0.38, 0.06, 1, 1, 1, -0.35, 0, 0, [0.84, 1.0]);
  }
}

const CLEANER_PROFILE = {
  archetype: 'A8_MOBILITY_RIDER',
  locomotionMode: 'biped',
  scale: [1.06, 0.92],
  attackFamily: 'HYBRID_MOP_BUCKET',
  fidget: 'stylus',
  castMap: {
    Q: 'cast_sweep',
    W: 'STANCE_SWAP',
    E: 'cast_dash',
    R: 'cast_sweep',
  },
  palette: {
    matte: CLEANER_APRON,
    metal: 0xb8c2cc,
    accent: CLEANER_SUDS,
    skin: 0xf1c9a5,
    hair: 0x26211c,
    trim: CLEANER_YELLOW,
    emissiveIdle: 0.65,
    emissiveCast: 1.85,
  },
  weaponTipOffset: [0, 1.14, 0],

  buildHead(b, ctx) {
    const { K, lite } = ctx;
    const hy = K.headY;
    const segs = lite ? 5 : 7;
    buildFaceHead(b, ctx, 0.98, 1.02);

    // Wrapped yellow janitor bandana cap
    addOnce(
      b.matte,
      latheDome(0.224, segs),
      CLEANER_YELLOW,
      0,
      hy + 0.06,
      -0.01,
      1.02,
      0.92,
      1.04,
      -0.14,
      0,
      0,
      [0.78, 1.0]
    );

    // Twin flared rear bandana knot tails
    const tailGeo = SCULPT.wedge(0.095, 0.28, 0.032);
    addPart(b.matte, tailGeo, CLEANER_YELLOW, 0.065, hy - 0.04, -0.30, 1, 1, 1, 0.45, 0.22, 0.28, [0.76, 1.0]);
    addPart(b.matte, tailGeo, CLEANER_YELLOW, -0.065, hy - 0.05, -0.29, 1, 0.88, 1, 0.50, -0.24, -0.32, [0.76, 1.0]);
    tailGeo.dispose();

    if (!lite) {
      addOnce(b.matte, SCULPT.taperCyl(0.228, 0.224, 0.06, 6), CLEANER_APRON, 0, hy + 0.085, -0.005, 1.03, 1, 1.05, -0.12, 0, 0);
      addOnce(b.matte, SCULPT.taperCyl(0.052, 0.048, 0.065, 5), CLEANER_YELLOW, 0, hy + 0.06, -0.23, 1, 1, 1, HALF_PI, 0, 0);
    }
    return true;
  },

  buildTorso(b, ctx) {
    const { K, lite } = ctx;
    const segs = lite ? 5 : 7;
    const hTorso = K.neckY - K.hipY;

    // Dark emerald janitor work-shirt base
    addOnce(
      b.matte,
      SCULPT.lathe(
        [
          [K.waistW * 0.42, 0],
          [K.shW * 0.38, hTorso * 0.72],
          [K.shW * 0.40, hTorso * 0.90],
          [K.shW * 0.20, hTorso * 1.0],
        ],
        segs
      ),
      CLEANER_SHIRT,
      0,
      K.hipY,
      0,
      1.0,
      1.0,
      0.72,
      0,
      0,
      0,
      [0.74, 1.0]
    );

    // Waterproof emerald janitor apron bib + flared lower apron skirt
    addOnce(
      b.matte,
      SCULPT.wedge(0.42, hTorso * 0.52, 0.075),
      CLEANER_APRON,
      0,
      K.hipY + hTorso * 0.56,
      0.22,
      1,
      1,
      1,
      0.04,
      0,
      0,
      [0.78, 1.0]
    );
    addOnce(
      b.matte,
      SCULPT.wedge(0.56, 0.46, 0.14),
      CLEANER_APRON,
      0,
      K.hipY + 0.02,
      0.16,
      1,
      1,
      1,
      -0.12,
      0,
      0,
      [0.72, 0.98]
    );

    if (!lite) {
      addOnce(b.matte, SCULPT.taperCyl(K.waistW * 0.49, K.waistW * 0.51, 0.075, 6), CLEANER_YELLOW, 0, K.hipY + hTorso * 0.24, 0.02, 1.04, 1, 0.80);
      addOnce(b.matte, SCULPT.wedge(0.24, 0.16, 0.05), CLEANER_SHIRT, 0, K.hipY + 0.14, 0.26, 1, 1, 1, 0, 0, PI);
    }
    return true;
  },

  buildSecondary(sec, ctx) {
    const { lite } = ctx;

    // Folded yellow "Wet Floor" A-frame caution sign backpack on packRig
    const boardGeo = SCULPT.wedge(0.44, 0.66, 0.045);
    addPart(sec.packRig.matte, boardGeo, CLEANER_YELLOW, 0, 0.06, -0.10, 1, 1, 1, 0.12, 0, 0, [0.76, 1.0]);
    addPart(sec.packRig.matte, boardGeo, CLEANER_YELLOW, 0, 0.06, -0.19, 1, 1, 1, -0.12, 0, 0, [0.74, 0.98]);
    boardGeo.dispose();

    // Reflective caution warning triangle emblem on rear board face
    addOnce(
      sec.packRig.accent,
      SCULPT.wedge(0.22, 0.20, 0.03),
      CLEANER_YELLOW,
      0,
      0.06,
      -0.23,
      1,
      1,
      1,
      -0.12,
      0,
      0,
      [0.95, 1.0]
    );

    if (!lite) {
      addOnce(sec.packRig.matte, SCULPT.wedge(0.22, 0.075, 0.10), DARK_TRIM, 0, 0.38, -0.145);
      addOnce(sec.packRig.matte, SCULPT.wedge(0.055, 0.14, 0.025), DARK_TRIM, 0, 0.07, -0.245, 1, 1, 1, -0.12, 0, PI);
    }
    return true;
  },

  buildWeaponR: buildCleanerMop,

  buildWeaponL(b, ctx) {
    const { lite } = ctx;

    // Compact cleaning spray bottle in off-hand
    addOnce(
      b.matte,
      SCULPT.taperCyl(0.042, 0.065, 0.18, lite ? 5 : 6),
      0xeaf4f8,
      0,
      0.06,
      0.03,
      1,
      1,
      1,
      -HALF_PI,
      0,
      0,
      [0.80, 1.0]
    );
    if (!lite) {
      addOnce(b.accent, SCULPT.taperCyl(0.058, 0.062, 0.07, 5), CLEANER_SUDS, 0, 0.06, 0.06, 1, 1, 1, -HALF_PI, 0, 0, [0.94, 1.0]);
      addOnce(b.matte, SCULPT.wedge(0.05, 0.11, 0.05), CLEANER_APRON, 0, 0.09, -0.08);
    }
  },

  buildStances: {
    mop: {
      weaponR: buildCleanerMop,
      weaponTipOffset: [0, 1.14, 0],
      accentColor: 0x39c2ff,
      emissiveIdle: 0.65,
    },
    bucket: {
      weaponR: buildCleanerBucket,
      weaponTipOffset: [0, 0.28, -0.06],
      accentColor: 0xffd23f,
      emissiveIdle: 0.72,
    },
  },
};

// ============================================================================
// 3. COURIER (Rush - the Delivery Rider) - A8_MOBILITY_RIDER (scooter)
// ============================================================================
const COURIER_ORANGE = 0xff7a1a;
const COURIER_WHITE = 0xffffff;
const COURIER_DARK = 0x262a32;
const COURIER_VISOR = 0x18202c;
const COURIER_GOLD = 0xffd23f;
const COURIER_KRAFT = 0xb8844c;

const COURIER_PROFILE = {
  archetype: 'A8_MOBILITY_RIDER',
  locomotionMode: 'scooter',
  scale: [1.02, 0.98],
  attackFamily: 'MELEE_JAB',
  fidget: 'scooter',
  castMap: {
    Q: 'cast_dash',
    W: 'cast_slam',
    E: 'cast_dash',
    R: 'cast_channel',
  },
  palette: {
    matte: COURIER_ORANGE,
    metal: 0xc4ced8,
    accent: COURIER_GOLD,
    skin: 0xd9a273,
    hair: COURIER_DARK,
    trim: COURIER_WHITE,
    emissiveIdle: 0.74,
    emissiveCast: 2.05,
  },
  weaponTipOffset: [0, 0.44, 0],

  buildHead(b, ctx) {
    const { K, lite } = ctx;
    const hy = K.headY;
    const segs = lite ? 5 : 8;

    // Bright orange aerodynamic crash helmet shell
    addOnce(
      b.matte,
      SCULPT.lathe(
        [
          [0.001, -0.22],
          [0.24, -0.10],
          [0.265, 0.08],
          [0.20, 0.22],
          [0.001, 0.265],
        ],
        segs
      ),
      COURIER_ORANGE,
      0,
      hy + 0.02,
      0,
      1.02,
      1.0,
      1.12,
      0,
      0,
      0,
      [0.78, 1.0]
    );

    // Wrap-around dark tinted crash visor
    addOnce(
      b.metal,
      SCULPT.taperCyl(0.245, 0.238, 0.125, lite ? 5 : 7),
      COURIER_VISOR,
      0,
      hy + 0.04,
      0.06,
      1.02,
      1,
      1.04,
      0.08,
      0,
      0,
      [0.82, 1.0]
    );

    // Reflective white helmet rear aero spoiler
    addOnce(
      b.matte,
      SCULPT.wedge(0.11, 0.20, 0.06),
      COURIER_WHITE,
      0,
      hy + 0.14,
      -0.25,
      1,
      1,
      1,
      -0.75,
      0,
      0,
      [0.86, 1.0]
    );

    if (!lite) {
      addOnce(b.matte, SCULPT.taperCyl(0.095, 0.115, 0.11, 5), COURIER_DARK, 0, 0.03, 0);
      addOnce(b.accent, SCULPT.wedge(0.22, 0.028, 0.03), COURIER_GOLD, 0, hy + 0.075, 0.29, 1, 1, 1, 0, 0, 0, [0.94, 1.0]);
    }
    return true;
  },

  buildTorso(b, ctx) {
    const { K, lite } = ctx;
    const segs = lite ? 5 : 7;
    const hTorso = K.neckY - K.hipY;

    // Athletic tapered blaze-orange courier zip-jacket
    addOnce(
      b.matte,
      SCULPT.lathe(
        [
          [K.waistW * 0.42, 0],
          [K.shW * 0.38, hTorso * 0.72],
          [K.shW * 0.41, hTorso * 0.90],
          [K.shW * 0.22, hTorso * 1.0],
        ],
        segs
      ),
      COURIER_ORANGE,
      0,
      K.hipY,
      0,
      1.0,
      1.0,
      0.72,
      0,
      0,
      0,
      [0.74, 1.0]
    );

    // Reflective white chest chevron stripes
    if (lite) {
      addOnce(b.matte, SCULPT.wedge(0.28, 0.12, 0.04), COURIER_WHITE, 0, K.hipY + hTorso * 0.56, 0.23, 1, 1, 1, 0, 0, PI, [0.90, 1.0]);
    } else {
      const chevGeo = SCULPT.wedge(0.10, 0.28, 0.04);
      addPart(b.matte, chevGeo, COURIER_WHITE, 0.13, K.hipY + hTorso * 0.56, 0.23, 1, 1, 1, 0, 0, -0.38, [0.90, 1.0]);
      addPart(b.matte, chevGeo, COURIER_WHITE, -0.13, K.hipY + hTorso * 0.56, 0.23, 1, 1, 1, 0, 0, 0.38, [0.90, 1.0]);
      chevGeo.dispose();
      addOnce(b.matte, SCULPT.taperCyl(0.175, 0.195, 0.10, 6), COURIER_DARK, 0, K.neckY - 0.03, 0.01, 1.05, 1, 0.95);
      addOnce(b.matte, SCULPT.taperCyl(K.waistW * 0.49, K.waistW * 0.50, 0.08, 6), COURIER_DARK, 0, K.hipY + hTorso * 0.16, 0, 1.02, 1, 0.76);
    }
    return true;
  },

  buildSecondary(sec, ctx) {
    const { pal, lite } = ctx;
    const wSegs = lite ? 5 : 7;

    // 1. Tall insulated thermal delivery box backpack on packRig
    addOnce(
      sec.packRig.matte,
      lite
        ? SCULPT.wedge(0.46, 0.56, 0.38)
        : SCULPT.bevelBox(0.46, 0.56, 0.38, 0.05),
      COURIER_ORANGE,
      0,
      0.05,
      -0.21,
      1,
      1,
      1,
      0,
      0,
      lite ? PI : 0,
      [0.74, 1.0]
    );

    // Hinged top thermal lid with reflective white wrap
    addOnce(
      sec.packRig.matte,
      SCULPT.wedge(0.48, 0.09, 0.42),
      COURIER_WHITE,
      0,
      0.34,
      -0.21,
      1,
      1,
      1,
      0,
      0,
      0,
      [0.86, 1.0]
    );

    if (!lite) {
      addOnce(sec.packRig.accent, SCULPT.wedge(0.34, 0.07, 0.04), 0xff9a2e, 0, 0.06, -0.41, 1, 1, 1, 0, 0, 0, [0.95, 1.0]);
    }

    // 2. Sculpted 2-wheel electric kick-scooter under feet (grounded at y = 0.00)
    addOnce(
      sec.vehicle.matte,
      lite
        ? SCULPT.wedge(0.32, 0.065, 0.96)
        : SCULPT.bevelBox(0.32, 0.065, 0.96, 0.022),
      COURIER_DARK,
      0,
      0.135,
      0.02,
      1,
      1,
      1,
      0,
      0,
      0,
      [0.72, 0.96]
    );

    // Front and rear rubber scooter wheels (radius 0.14 -> ground contact at y = 0.00)
    const wheelGeo = SCULPT.taperCyl(0.14, 0.14, 0.085, wSegs);
    addPart(sec.vehicle.matte, wheelGeo, 0x181b22, 0, 0.14, 0.48, 1, 1, 1, 0, 0, HALF_PI, [0.70, 0.94]);
    addPart(sec.vehicle.matte, wheelGeo, 0x181b22, 0, 0.14, -0.45, 1, 1, 1, 0, 0, HALF_PI, [0.70, 0.94]);
    wheelGeo.dispose();

    // Angled brushed aluminum telescopic steering stem + T-bar handlebars
    addOnce(
      sec.vehicle.metal,
      SCULPT.taperCyl(0.032, 0.044, 0.88, 5),
      pal.metal,
      0,
      0.56,
      0.42,
      1,
      1,
      1,
      -0.18,
      0,
      0,
      [0.80, 1.0]
    );
    addOnce(
      sec.vehicle.matte,
      SCULPT.taperCyl(0.030, 0.030, 0.54, 5),
      COURIER_ORANGE,
      0,
      0.96,
      0.34,
      1,
      1,
      1,
      0,
      0,
      HALF_PI,
      [0.82, 1.0]
    );

    // Bright front LED headlight lens
    addOnce(
      sec.vehicle.accent,
      lite ? SCULPT.taperCyl(0.055, 0.055, 0.04, 5) : latheDome(0.062, 6),
      COURIER_GOLD,
      0,
      0.91,
      0.41,
      1,
      1,
      1,
      HALF_PI,
      0,
      0,
      [0.95, 1.0]
    );

    if (!lite) {
      const hubGeo = SCULPT.taperCyl(0.065, 0.065, 0.10, 5);
      addPart(sec.vehicle.metal, hubGeo, pal.metal, 0, 0.14, 0.48, 1, 1, 1, 0, 0, HALF_PI, [0.84, 1.0]);
      addPart(sec.vehicle.metal, hubGeo, pal.metal, 0, 0.14, -0.45, 1, 1, 1, 0, 0, HALF_PI, [0.84, 1.0]);
      hubGeo.dispose();
      addOnce(sec.vehicle.matte, SCULPT.wedge(0.14, 0.22, 0.05), COURIER_ORANGE, 0, 0.26, -0.42, 1, 1, 1, 0.95, 0, 0);
    }
    return true;
  },

  buildWeaponR(b, ctx) {
    const { pal, lite } = ctx;

    // Express taped cardboard parcel gripped in hand_r (+Y forward, -Z up)
    addOnce(
      b.matte,
      lite
        ? SCULPT.wedge(0.24, 0.28, 0.20)
        : SCULPT.bevelBox(0.24, 0.28, 0.20, 0.022),
      COURIER_KRAFT,
      0,
      0.18,
      -0.02,
      1,
      1,
      1,
      0,
      0,
      0,
      [0.78, 1.0]
    );

    // Glowing amber priority shipping barcode label on top face (-Z = world UP)
    addOnce(
      b.accent,
      SCULPT.wedge(0.14, 0.11, 0.022),
      COURIER_GOLD,
      0,
      0.19,
      -0.125,
      1,
      1,
      1,
      0,
      0,
      0,
      [0.95, 1.0]
    );

    if (!lite) {
      addOnce(b.matte, SCULPT.wedge(0.25, 0.07, 0.215), COURIER_ORANGE, 0, 0.18, -0.02, 1, 1, 1, 0, 0, 0, [0.86, 1.0]);
      addOnce(b.metal, SCULPT.wedge(0.035, 0.16, 0.075), pal.metal, 0, 0.38, 0.01, 1, 1, 1, 0, 0, 0, [0.88, 1.0]);
    }
  },

  buildWeaponL(b, ctx) {
    if (!ctx.lite) {
      addOnce(b.accent, SCULPT.wedge(0.08, 0.07, 0.03), COURIER_GOLD, 0, 0.04, -0.06, 1, 1, 1, 0, 0, 0, [0.95, 1.0]);
    }
  },
};

// ============================================================================
// 4. EMBEDDED (Volt - the Embedded Engineer) - A7_CHASSIS_MECH (hover)
// ============================================================================
const EMBED_COAT = 0xe0f7fa;
const EMBED_PCB = 0x0f7a4a;
const EMBED_PCB_DARK = 0x0a4f38;
const EMBED_GOLD = 0xe2b444;
const EMBED_COPPER = 0xd48248;
const EMBED_BRASS = 0xd4a23e;
const EMBED_CYAN = 0x00bcd4;
const EMBED_SOLDER = 0xff6a00;
const EMBED_METER = 0xf2c94c;

const EMBEDDED_PROFILE = {
  archetype: 'A7_CHASSIS_MECH',
  locomotionMode: 'hover',
  scale: [0.92, 0.96],
  attackFamily: 'RANGED_RIFLE_SNAP',
  fidget: 'drone',
  castMap: {
    Q: 'cast_slam',
    W: 'cast_channel',
    E: 'cast_sweep',
    R: 'cast_channel',
  },
  palette: {
    matte: EMBED_COAT,
    metal: EMBED_COPPER,
    accent: EMBED_CYAN,
    skin: 0xd9a273,
    hair: 0x1e2a30,
    trim: EMBED_PCB_DARK,
    emissiveIdle: 0.78,
    emissiveCast: 2.05,
  },
  weaponTipOffset: [0, 0.76, 0],

  buildHead(b, ctx) {
    const { K, lite } = ctx;
    const hy = K.headY;
    const segs = lite ? 5 : 8;

    // Brushed steel neck collar
    addOnce(b.metal, SCULPT.taperCyl(0.17, 0.21, 0.11, lite ? 5 : 6), 0xaeb8c4, 0, 0.04, 0, 1, 1, 1, 0, 0, 0, [0.78, 1.0]);

    // Smooth glowing cyan oscilloscope glass dome head
    addOnce(
      b.accent,
      latheDome(0.265, segs),
      EMBED_CYAN,
      0,
      hy - 0.04,
      0,
      1.02,
      1.12,
      1.02,
      0,
      0,
      0,
      [0.86, 1.0]
    );

    // Twin oversized brass bench goggles mounted across front dome
    const gogGeo = SCULPT.taperCyl(0.088, 0.082, 0.095, lite ? 5 : 6);
    addPart(b.metal, gogGeo, EMBED_BRASS, 0.105, hy + 0.04, 0.225, 1, 1, 1, HALF_PI, 0.14, 0, [0.84, 1.0]);
    addPart(b.metal, gogGeo, EMBED_BRASS, -0.105, hy + 0.04, 0.225, 1, 1, 1, HALF_PI, -0.14, 0, [0.84, 1.0]);
    gogGeo.dispose();

    if (!lite) {
      // Leather goggle strap + waveform trace + glowing goggle lenses
      addOnce(b.matte, SCULPT.taperCyl(0.275, 0.275, 0.052, 7), 0x3b2a1e, 0, hy + 0.04, -0.01, 1.02, 1, 1.02);
      addOnce(b.accent, SCULPT.wedge(0.26, 0.036, 0.03), 0x94ffff, 0, hy + 0.14, 0.22, 1, 1, 1, 0, 0, 0.16, [0.95, 1.0]);
      const lensGeo = SCULPT.taperCyl(0.062, 0.062, 0.022, 5);
      addPart(b.accent, lensGeo, 0x80f5ff, 0.108, hy + 0.04, 0.275, 1, 1, 1, HALF_PI, 0.14, 0, [0.95, 1.0]);
      addPart(b.accent, lensGeo, 0x80f5ff, -0.108, hy + 0.04, 0.275, 1, 1, 1, HALF_PI, -0.14, 0, [0.95, 1.0]);
      lensGeo.dispose();
    }
    return true;
  },

  buildTorso(b, ctx) {
    const { K, lite } = ctx;
    const segs = lite ? 5 : 7;
    const hTorso = K.neckY - K.hipY;

    // Off-white ESD lab-coat draped over compact microcontroller chassis
    addOnce(
      b.matte,
      SCULPT.lathe(
        [
          [0.36, 0.0],
          [0.32, hTorso * 0.28],
          [0.41, hTorso * 0.86],
          [0.22, hTorso * 1.0],
        ],
        segs
      ),
      EMBED_COAT,
      0,
      K.hipY,
      0,
      1.04,
      1.0,
      0.84,
      0,
      0,
      0,
      [0.76, 1.0]
    );

    // Recessed dark emerald PCB diagnostic chest bay
    addOnce(
      b.matte,
      SCULPT.wedge(0.32, 0.40, 0.07),
      EMBED_PCB_DARK,
      0,
      K.hipY + hTorso * 0.54,
      0.30,
      1,
      1,
      1,
      0,
      0,
      PI,
      [0.78, 1.0]
    );

    // Metallic thruster waist coupler
    addOnce(
      b.metal,
      SCULPT.taperCyl(0.28, 0.24, 0.18, lite ? 5 : 6),
      0x9aa6b4,
      0,
      K.hipY - 0.04,
      0,
      1,
      1,
      1,
      0,
      0,
      0,
      [0.74, 0.96]
    );

    if (!lite) {
      addOnce(b.accent, SCULPT.wedge(0.22, 0.06, 0.035), EMBED_CYAN, 0, K.hipY + hTorso * 0.62, 0.34, 1, 1, 1, 0, 0, 0, [0.95, 1.0]);
      const lapelGeo = SCULPT.wedge(0.11, 0.42, 0.05);
      addPart(b.matte, lapelGeo, 0xf2feff, 0.16, K.hipY + hTorso * 0.56, 0.31, 1, 1, 1, 0, 0, -0.22);
      addPart(b.matte, lapelGeo, 0xf2feff, -0.16, K.hipY + hTorso * 0.56, 0.31, 1, 1, 1, 0, 0, 0.22);
      lapelGeo.dispose();
    }
    return true;
  },

  buildSecondary(sec, ctx) {
    const { lite } = ctx;
    const segs = lite ? 6 : 8;

    // 1. Floating emerald PCB hover chassis with gold traces & electrolytic capacitors
    addOnce(
      sec.chassisBase.matte,
      SCULPT.taperCyl(0.46, 0.44, 0.085, segs),
      EMBED_PCB,
      0,
      0.30,
      0,
      1,
      1,
      1,
      0,
      PI * 0.125,
      0,
      [0.76, 1.0]
    );

    // Raised gold copper PCB circuit trace strips radiating across deck
    const traceGeo = SCULPT.wedge(0.06, 0.025, 0.78);
    addPart(sec.chassisBase.metal, traceGeo, EMBED_GOLD, 0, 0.35, 0, 1, 1, 1, 0, 0, 0, [0.88, 1.0]);
    if (!lite) {
      addPart(sec.chassisBase.metal, traceGeo, EMBED_GOLD, 0, 0.35, 0, 1, 1, 1, 0, HALF_PI, 0, [0.88, 1.0]);
    }
    traceGeo.dispose();

    // Electrolytic capacitors mounted on PCB hover deck perimeter
    const capBody = SCULPT.taperCyl(0.058, 0.058, 0.15, 5);
    const capCoords = lite
      ? [
          [0.30, 0.41, 0.16],
          [-0.30, 0.41, -0.16],
        ]
      : [
          [0.31, 0.41, 0.15],
          [-0.31, 0.41, 0.15],
          [0.0, 0.41, -0.34],
        ];
    for (let i = 0; i < capCoords.length; i++) {
      const [cx, cy, cz] = capCoords[i];
      addPart(sec.chassisBase.metal, capBody, 0x3b5868, cx, cy, cz, 1, 1, 1, 0, 0, 0, [0.76, 1.0]);
    }
    capBody.dispose();

    if (!lite) {
      addOnce(sec.chassisBase.metal, SCULPT.taperCyl(0.32, 0.22, 0.10, 6), 0x8c9aa6, 0, 0.21, 0);
    }

    // Glowing cyan underside hover thruster emitter
    addOnce(
      sec.chassisBase.accent,
      SCULPT.taperCyl(0.24, 0.14, 0.075, lite ? 5 : 6),
      0x00e5ff,
      0,
      0.135,
      0,
      1,
      1,
      1,
      0,
      0,
      0,
      [0.95, 1.0]
    );

    // 2. Dorsal twin angled copper heat-sink fins on packRig
    const finGeo = SCULPT.wedge(0.11, 0.44, 0.24);
    addPart(sec.packRig.metal, finGeo, EMBED_COPPER, 0.22, 0.06, -0.09, 1, 1, 1, -0.12, 0.18, -0.28, [0.78, 1.0]);
    addPart(sec.packRig.metal, finGeo, EMBED_COPPER, -0.22, 0.06, -0.09, 1, 1, 1, -0.12, -0.18, 0.28, [0.78, 1.0]);
    finGeo.dispose();

    if (!lite) {
      const antGeo = SCULPT.taperCyl(0.011, 0.020, 0.40, 5);
      addPart(sec.packRig.metal, antGeo, EMBED_GOLD, 0.26, 0.38, -0.10, 1, 1, 1, -0.10, 0, -0.22);
      addPart(sec.packRig.metal, antGeo, EMBED_GOLD, -0.26, 0.38, -0.10, 1, 1, 1, -0.10, 0, 0.22);
      antGeo.dispose();
    }
    return true;
  },

  buildWeaponR(b, ctx) {
    const { lite } = ctx;
    const segs = lite ? 5 : 6;

    // Ergonomic insulated teal solder handle along +Y
    addOnce(b.matte, SCULPT.taperCyl(0.048, 0.044, 0.28, segs), 0x006978, 0, 0.10, 0, 1, 1, 1, 0, 0, 0, [0.76, 1.0]);

    // Stainless ventilated barrel
    addOnce(b.metal, SCULPT.taperCyl(0.034, 0.056, 0.32, segs), 0xb8c2cc, 0, 0.39, 0, 1, 1, 1, 0, 0, 0, [0.82, 1.0]);

    // Conical glowing hot-orange solder lance nib (weapon_tip at y = 0.76)
    addOnce(
      b.accent,
      SCULPT.taperCyl(0.008, 0.042, 0.22, segs),
      EMBED_SOLDER,
      0,
      0.66,
      0,
      1,
      1,
      1,
      0,
      0,
      0,
      [0.95, 1.0]
    );
  },

  buildWeaponL(b, ctx) {
    const { lite } = ctx;

    // Handheld digital yellow multimeter body
    addOnce(b.matte, SCULPT.wedge(0.15, 0.20, 0.065), EMBED_METER, 0, 0.08, 0, 1, 1, 1, 0, 0, PI, [0.80, 1.0]);

    // Red-insulated multimeter test probe + sharp steel tip
    addOnce(b.matte, SCULPT.taperCyl(0.020, 0.026, 0.16, 5), 0xd93838, 0.03, 0.24, 0, 1, 1, 1, 0, 0, 0, [0.82, 1.0]);
    addOnce(b.metal, SCULPT.taperCyl(0.006, 0.016, 0.16, 5), 0xd0d8e0, 0.03, 0.39, 0, 1, 1, 1, 0, 0, 0, [0.90, 1.0]);

    if (!lite) {
      addOnce(b.accent, SCULPT.wedge(0.10, 0.07, 0.02), EMBED_CYAN, 0, 0.13, -0.036, 1, 1, 1, 0, 0, 0, [0.95, 1.0]);
    }
  },
};

// ============================================================================
// 5. DEV (Patch - the Software Engineer) - A2_STRIKER
// ============================================================================
const DEV_PURPLE = 0x5b2c83;
const DEV_PURPLE_DARK = 0x3e1d5c;
const DEV_ALUM = 0x7c8794;
const DEV_CYAN = 0x39c2ff;
const DEV_MAIN_SCR = 0x7dffb0;
const DEV_HOTFIX_SCR = 0xff4f8b;
const DEV_FEAT_SCR = 0x39ff9a;
const DEV_MUG = 0xeaeef5;

const DEV_BRANCH_SPEC = {
  main: {
    lidPitch: 0.44, // ~115 deg open clamshell
    screenCol: DEV_MAIN_SCR,
    trimCol: DEV_CYAN,
    bumperCol: 0x1b1f27,
    lidScaleX: 1.0,
    extraRail: false,
  },
  hotfix: {
    lidPitch: 0.12, // ~97 deg razor blade angle
    screenCol: DEV_HOTFIX_SCR,
    trimCol: 0xff3e5a,
    bumperCol: 0x4a1224,
    lidScaleX: 0.94,
    extraRail: true,
  },
  feature: {
    lidPitch: 0.72, // ~131 deg broad shield-cleaver profile
    screenCol: DEV_FEAT_SCR,
    trimCol: 0x7ed957,
    bumperCol: 0x173a28,
    lidScaleX: 1.12,
    extraRail: true,
  },
};

function buildDevLaptop(b, ctx, branchKey = 'main') {
  const { lite } = ctx;
  const spec = DEV_BRANCH_SPEC[branchKey] || DEV_BRANCH_SPEC.main;

  // Armored 17-inch battle-laptop in handslot.r (+Y forward, -Z up toward camera)
  addOnce(
    b.metal,
    lite
      ? SCULPT.wedge(0.44 * spec.lidScaleX, 0.34, 0.048)
      : SCULPT.bevelBox(0.44 * spec.lidScaleX, 0.34, 0.048, 0.012),
    DEV_ALUM,
    0,
    0.20,
    0.04,
    1,
    1,
    1,
    0,
    0,
    0,
    [0.76, 1.0]
  );

  // Hinged open 17-inch display lid pivoting from hinge (y = 0.37, z = 0.02) toward -Z
  const lidLen = 0.36;
  const halfLid = lidLen * 0.5;
  const sinA = Math.sin(spec.lidPitch);
  const cosA = Math.cos(spec.lidPitch);
  const lidY = 0.37 + halfLid * sinA;
  const lidZ = 0.02 - halfLid * cosA;
  const lidRx = HALF_PI - spec.lidPitch;

  addOnce(
    b.metal,
    lite
      ? SCULPT.wedge(0.44 * spec.lidScaleX, lidLen, 0.042)
      : SCULPT.bevelBox(0.44 * spec.lidScaleX, lidLen, 0.042, 0.012),
    DEV_ALUM,
    0,
    lidY,
    lidZ,
    1,
    1,
    1,
    lidRx,
    0,
    0,
    [0.78, 1.0]
  );

  // Glowing terminal code screen recessed on inner face of hinged lid
  const nY = -cosA * 0.024;
  const nZ = -sinA * 0.024;
  addOnce(
    b.accent,
    SCULPT.wedge(0.37 * spec.lidScaleX, lidLen * 0.80, 0.016),
    spec.screenCol,
    0,
    lidY + nY,
    lidZ + nZ,
    1,
    1,
    1,
    lidRx,
    0,
    0,
    [0.95, 1.0]
  );

  if (!lite) {
    // Dark recessed keycap grid + outer lid bumper/branch trim rail
    addOnce(b.matte, SCULPT.wedge(0.36 * spec.lidScaleX, 0.24, 0.022), 0x181c24, 0, 0.19, 0.012);
    const tipY = 0.37 + lidLen * sinA;
    const tipZ = 0.02 - lidLen * cosA;
    addOnce(
      spec.extraRail ? b.accent : b.matte,
      SCULPT.wedge(0.46 * spec.lidScaleX, 0.05, 0.055),
      spec.extraRail ? spec.trimCol : spec.bumperCol,
      0,
      tipY,
      tipZ,
      1,
      1,
      1,
      lidRx,
      0,
      0,
      [0.90, 1.0]
    );
  }
}

function buildDevOffhand(b, ctx, branchKey = 'main') {
  const { lite } = ctx;
  const segs = lite ? 5 : 6;
  const spec = DEV_BRANCH_SPEC[branchKey] || DEV_BRANCH_SPEC.main;

  // Ceramic office coffee mug held upright in hand_l (rx = -HALF_PI maps lathe +Y to world UP)
  addOnce(
    b.matte,
    SCULPT.lathe(
      [
        [0.001, -0.09],
        [0.084, -0.09],
        [0.088, 0.085],
        [0.001, 0.055],
      ],
      segs
    ),
    DEV_MUG,
    0,
    0.09,
    0.0,
    1,
    1,
    1,
    -HALF_PI,
    0,
    0,
    [0.80, 1.0]
  );

  // Glowing branch-tinted energy badge emblem on mug front
  addOnce(
    b.accent,
    SCULPT.wedge(0.095, 0.075, 0.03),
    spec.screenCol,
    0,
    0.18,
    -0.005,
    1,
    1,
    1,
    -HALF_PI,
    0,
    0,
    [0.95, 1.0]
  );

  if (!lite) {
    // Dark espresso coffee top surface
    addOnce(b.matte, SCULPT.taperCyl(0.068, 0.068, 0.02, 5), 0x2b1810, 0, 0.09, -0.065, 1, 1, 1, -HALF_PI, 0, 0);
  }
}

const DEV_PROFILE = {
  archetype: 'A2_STRIKER',
  locomotionMode: 'biped',
  scale: [1.04, 1.12],
  attackFamily: 'MELEE_CLEAVE',
  fidget: 'laptop',
  castMap: {
    Q: 'cast_sweep',
    W: 'STANCE_SWAP',
    E: 'cast_dash',
    R: 'cast_slam',
  },
  palette: {
    matte: DEV_PURPLE,
    metal: DEV_ALUM,
    accent: DEV_CYAN,
    skin: 0xf1c9a5,
    hair: 0x201d28,
    trim: DEV_PURPLE_DARK,
    emissiveIdle: 0.70,
    emissiveCast: 2.00,
  },
  weaponTipOffset: [0, 0.66, -0.20],

  buildHead(b, ctx) {
    const { K, pal, lite } = ctx;
    const hy = K.headY;
    buildFaceHead(b, ctx, 1.0, 1.0);

    // Tousled dev hair crown
    addOnce(b.matte, latheDome(0.215, lite ? 5 : 6), pal.hair, 0, hy + 0.05, -0.02, 1.02, 0.92, 1.05, -0.14, 0, 0, [0.76, 1.0]);

    // Over-ear noise-canceling dev headset headband arch
    addOnce(
      b.metal,
      lite ? SCULPT.wedge(0.46, 0.04, 0.05) : SCULPT.torus(0.235, 0.024, 6),
      0xb0bac6,
      0,
      lite ? hy + 0.25 : hy + 0.04,
      -0.01,
      lite ? 1 : 1.04,
      lite ? 1 : 1.08,
      1.0,
      0,
      0,
      0,
      [0.84, 1.0]
    );

    // Twin studio earcups
    const cupGeo = SCULPT.taperCyl(0.088, 0.082, 0.068, lite ? 5 : 6);
    addPart(b.matte, cupGeo, DARK_TRIM, 0.235, hy + 0.01, -0.01, 1, 1, 1.12, 0, 0, HALF_PI, [0.76, 0.98]);
    addPart(b.matte, cupGeo, DARK_TRIM, -0.235, hy + 0.01, -0.01, 1, 1, 1.12, 0, 0, -HALF_PI, [0.76, 0.98]);
    cupGeo.dispose();

    // Forward-curving boom microphone from left earcup
    addOnce(
      b.metal,
      SCULPT.taperCyl(0.011, 0.016, 0.24, 5),
      0x9aa6b4,
      0.19,
      hy - 0.075,
      0.11,
      1,
      1,
      1,
      HALF_PI - 0.18,
      0,
      0.42,
      [0.82, 1.0]
    );

    if (!lite) {
      // Glowing earcup LED rings + boom-mic status tip
      const ledGeo = SCULPT.taperCyl(0.050, 0.050, 0.020, 5);
      addPart(b.accent, ledGeo, DEV_MAIN_SCR, 0.268, hy + 0.01, -0.01, 1, 1, 1, 0, 0, HALF_PI, [0.95, 1.0]);
      addPart(b.accent, ledGeo, DEV_MAIN_SCR, -0.268, hy + 0.01, -0.01, 1, 1, 1, 0, 0, -HALF_PI, [0.95, 1.0]);
      ledGeo.dispose();
      addOnce(b.accent, SCULPT.taperCyl(0.022, 0.020, 0.036, 5), DEV_MAIN_SCR, 0.115, hy - 0.095, 0.225, 1, 1, 1, HALF_PI, 0, 0, [0.95, 1.0]);
    }
    return true;
  },

  buildTorso(b, ctx) {
    const { K, lite } = ctx;
    const segs = lite ? 5 : 7;
    const hTorso = K.neckY - K.hipY;

    // Athletic V-taper deep purple zip-up hoodie
    addOnce(
      b.matte,
      SCULPT.lathe(
        [
          [K.waistW * 0.44, 0],
          [K.waistW * 0.48, hTorso * 0.30],
          [K.shW * 0.41, hTorso * 0.88],
          [K.shW * 0.22, hTorso * 1.0],
        ],
        segs
      ),
      DEV_PURPLE,
      0,
      K.hipY,
      0,
      1.0,
      1.0,
      0.72,
      0,
      0,
      0,
      [0.74, 1.0]
    );

    // Bunched resting hoodie hood cowl behind neck
    addOnce(
      b.matte,
      latheDome(0.24, lite ? 5 : 6),
      DEV_PURPLE_DARK,
      0,
      K.neckY - 0.10,
      -0.12,
      1.08,
      0.72,
      0.92,
      -0.48,
      0,
      0,
      [0.76, 1.0]
    );

    // Chest dev energy badge
    addOnce(
      b.accent,
      SCULPT.wedge(0.095, 0.10, 0.025),
      DEV_MAIN_SCR,
      0.14,
      K.hipY + hTorso * 0.62,
      0.27,
      1,
      1,
      1,
      0,
      0,
      0,
      [0.95, 1.0]
    );

    if (!lite) {
      addOnce(b.metal, SCULPT.wedge(0.032, hTorso * 0.74, 0.03), 0xb8c2cc, 0, K.hipY + hTorso * 0.50, 0.26);
    }
    return true;
  },

  buildArms(b, ctx) {
    // Keep default articulated arms (A2_STRIKER renders bare skin forearms)
    // and layer rolled purple hoodie sleeve cuffs above the elbow
    if (!ctx.lite) {
      addOnce(
        b.matte,
        SCULPT.taperCyl(0.112, 0.106, 0.075, 5),
        DEV_PURPLE_DARK,
        0,
        -ctx.K.elbowY + 0.04,
        0,
        1,
        1,
        1,
        0,
        0,
        0,
        [0.78, 1.0]
      );
    }
    return false;
  },

  buildSecondary(sec, ctx) {
    const { lite } = ctx;

    // Sleek curved hardshell dev-sticker backpack on packRig
    addOnce(
      sec.packRig.matte,
      SCULPT.wedge(0.38, 0.48, 0.20),
      0x252a34,
      0,
      0.02,
      -0.10,
      1,
      1,
      1,
      0,
      0,
      PI,
      [0.74, 0.98]
    );

    if (!lite) {
      addOnce(sec.packRig.accent, SCULPT.wedge(0.24, 0.048, 0.03), DEV_CYAN, 0, 0.14, -0.21, 1, 1, 1, 0, 0, 0, [0.95, 1.0]);
      addOnce(sec.packRig.matte, SCULPT.wedge(0.11, 0.09, 0.022), DEV_PURPLE, -0.07, -0.04, -0.21, 1, 1, 1, 0, 0, 0.25);
    }
    return true;
  },

  buildWeaponR(b, ctx) {
    buildDevLaptop(b, ctx, 'main');
  },

  buildWeaponL(b, ctx) {
    buildDevOffhand(b, ctx, 'main');
  },

  buildStances: {
    main: {
      weaponR: (b, ctx) => buildDevLaptop(b, ctx, 'main'),
      weaponL: (b, ctx) => buildDevOffhand(b, ctx, 'main'),
      weaponTipOffset: [0, 0.66, -0.20],
      accentColor: DEV_CYAN,
      emissiveIdle: 0.70,
    },
    hotfix: {
      weaponR: (b, ctx) => buildDevLaptop(b, ctx, 'hotfix'),
      weaponL: (b, ctx) => buildDevOffhand(b, ctx, 'hotfix'),
      weaponTipOffset: [0, 0.70, -0.14],
      accentColor: DEV_HOTFIX_SCR,
      emissiveIdle: 0.80,
    },
    feature: {
      weaponR: (b, ctx) => buildDevLaptop(b, ctx, 'feature'),
      weaponL: (b, ctx) => buildDevOffhand(b, ctx, 'feature'),
      weaponTipOffset: [0, 0.62, -0.26],
      accentColor: DEV_FEAT_SCR,
      emissiveIdle: 0.74,
    },
  },
};

// ============================================================================
// 6. APPDEV (Swipe - the App Developer) - A5_MARKSMAN
// ============================================================================
const APP_PINK = 0xff4fa3;
const APP_PINK_SOFT = 0xff80be;
const APP_OBSIDIAN = 0x22222c;
const APP_TITANIUM = 0xb0bac6;
const APP_WHITE = 0xffffff;

const APPDEV_PROFILE = {
  archetype: 'A5_MARKSMAN',
  locomotionMode: 'biped',
  scale: [1.06, 0.95],
  attackFamily: 'RANGED_RIFLE_SNAP',
  fidget: 'drone',
  castMap: {
    Q: 'cast_thrust',
    W: 'cast_channel',
    E: 'cast_sweep',
    R: 'cast_channel',
  },
  palette: {
    matte: APP_OBSIDIAN,
    metal: APP_TITANIUM,
    accent: APP_PINK,
    skin: 0xf7dcc3,
    hair: 0x1a1822,
    trim: APP_PINK,
    emissiveIdle: 0.78,
    emissiveCast: 2.00,
  },
  weaponTipOffset: [0, 0.68, 0],

  buildHead(b, ctx) {
    const { K, lite } = ctx;
    const hy = K.headY;
    const segs = lite ? 5 : 7;
    buildFaceHead(b, ctx, 0.96, 1.0);

    // Slouchy magenta knit beanie tilted backward
    addOnce(
      b.matte,
      SCULPT.lathe(
        [
          [0.215, 0.0],
          [0.228, 0.14],
          [0.14, 0.29],
          [0.001, 0.33],
        ],
        segs
      ),
      APP_PINK,
      0,
      hy + 0.075,
      -0.02,
      1.02,
      1.0,
      1.06,
      -0.36,
      0,
      0.06,
      [0.78, 1.0]
    );

    // Knit beanie pom-pom at tilted rear peak
    addOnce(
      b.matte,
      latheDome(0.082, lite ? 5 : 6),
      APP_PINK_SOFT,
      -0.02,
      hy + 0.36,
      -0.15,
      1,
      1.35,
      1,
      0,
      0,
      0,
      [0.86, 1.0]
    );

    if (!lite) {
      // Ribbed folded cuff rim + wireless earbuds
      addOnce(b.matte, SCULPT.taperCyl(0.228, 0.224, 0.065, 6), 0xd93b88, 0, hy + 0.09, -0.01, 1.04, 1, 1.06, -0.28, 0, 0.06);
      const budGeo = SCULPT.taperCyl(0.018, 0.014, 0.05, 5);
      addPart(b.metal, budGeo, APP_TITANIUM, 0.20, hy - 0.01, 0.01, 1, 1, 1, 0, 0, 0.15);
      addPart(b.metal, budGeo, APP_TITANIUM, -0.20, hy - 0.01, 0.01, 1, 1, 1, 0, 0, -0.15);
      budGeo.dispose();
    }
    return true;
  },

  buildTorso(b, ctx) {
    const { K, pal, lite } = ctx;
    const segs = lite ? 5 : 7;
    const hTorso = K.neckY - K.hipY;

    // Layered obsidian streetwear tee with slight lower hem flare
    addOnce(
      b.matte,
      SCULPT.lathe(
        [
          [K.waistW * 0.50, -0.04],
          [K.shW * 0.37, hTorso * 0.72],
          [K.shW * 0.40, hTorso * 0.90],
          [K.shW * 0.21, hTorso * 1.0],
        ],
        segs
      ),
      APP_OBSIDIAN,
      0,
      K.hipY,
      0,
      1.0,
      1.0,
      0.70,
      0,
      0,
      0,
      [0.74, 1.0]
    );

    // Diagonal crossbody tech-sling strap
    addOnce(
      b.matte,
      SCULPT.wedge(0.085, hTorso * 0.84, 0.30),
      0x343846,
      0,
      K.hipY + hTorso * 0.52,
      0.0,
      1,
      1,
      1,
      0,
      0,
      0.46,
      [0.76, 0.98]
    );

    // Streetwear magenta app-icon graphic emblem on chest
    addOnce(
      b.accent,
      SCULPT.wedge(0.13, 0.13, 0.03),
      APP_PINK,
      0.10,
      K.hipY + hTorso * 0.58,
      0.21,
      1,
      1,
      1,
      0,
      0,
      0,
      [0.95, 1.0]
    );

    if (!lite) {
      addOnce(b.metal, SCULPT.wedge(0.09, 0.085, 0.05), pal.metal, -0.06, K.hipY + hTorso * 0.56, 0.20, 1, 1, 1, 0, 0, 0.46);
      addOnce(b.matte, SCULPT.taperCyl(0.155, 0.17, 0.055, 6), APP_PINK, 0, K.neckY - 0.03, 0.01, 1.04, 1, 0.92);
    }
    return true;
  },

  buildSecondary(sec, ctx) {
    const { pal, lite } = ctx;

    // Floating Notification / App-Icon Arc Dock in orbitFocus (above left shoulder)
    addOnce(
      sec.orbitFocus.metal,
      lite ? SCULPT.wedge(0.36, 0.03, 0.04) : SCULPT.torus(0.24, 0.015, 6),
      pal.metal,
      0,
      0,
      0,
      1,
      1,
      1,
      lite ? 0 : HALF_PI - 0.32,
      0.25,
      0,
      [0.86, 1.0]
    );

    // Floating rounded-square app-icon tiles orbiting along the arc
    const tileAngles = lite ? [-0.55, 0.55] : [-0.75, 0.0, 0.75];
    const tileCols = [APP_PINK, APP_WHITE, APP_PINK_SOFT];
    const tileGeo = SCULPT.wedge(0.11, 0.11, 0.030);
    for (let i = 0; i < tileAngles.length; i++) {
      const a = tileAngles[i];
      const tx = Math.sin(a) * 0.24;
      const tz = Math.cos(a) * 0.24;
      const ty = Math.cos(a) * 0.06;
      addPart(sec.orbitFocus.accent, tileGeo, tileCols[i % tileCols.length], tx, ty, tz, 1, 1, 1, 0, a, 0, [0.95, 1.0]);
    }
    tileGeo.dispose();

    if (!lite) {
      // Notification badge dot above center tile
      addOnce(sec.orbitFocus.accent, SCULPT.taperCyl(0.028, 0.028, 0.022, 5), 0xff2965, 0.055, 0.125, 0.255, 1, 1, 1, HALF_PI, 0, 0, [0.96, 1.0]);
    }
    return true;
  },

  buildWeaponR(b, ctx) {
    const { pal, lite } = ctx;

    // Oversized satin-titanium flagship smartphone rail launcher (tip at y = 0.68)
    addOnce(
      b.metal,
      lite
        ? SCULPT.wedge(0.28, 0.58, 0.055)
        : SCULPT.bevelBox(0.28, 0.58, 0.055, 0.018),
      pal.metal,
      0,
      0.37,
      -0.015,
      1,
      1,
      1,
      0,
      0,
      0,
      [0.80, 1.0]
    );

    // Glowing hot-pink OLED smartphone screen facing -Z (world UP)
    addOnce(
      b.accent,
      SCULPT.wedge(0.23, 0.49, 0.018),
      APP_PINK,
      0,
      0.37,
      -0.044,
      1,
      1,
      1,
      0,
      0,
      0,
      [0.95, 1.0]
    );

    // Bright white notification-pill muzzle highlight at top bezel
    addOnce(
      b.accent,
      SCULPT.wedge(0.12, 0.045, 0.022),
      APP_WHITE,
      0,
      0.58,
      -0.054,
      1,
      1,
      1,
      0,
      0,
      0,
      [0.96, 1.0]
    );

    if (!lite) {
      // Ergonomic thumb-flick grip rail + rear camera island bump
      addOnce(b.matte, SCULPT.wedge(0.095, 0.26, 0.075), 0x16161c, 0, 0.10, 0.045);
      addOnce(b.metal, SCULPT.wedge(0.11, 0.13, 0.032), 0x56606e, -0.05, 0.52, 0.022);
    }
  },

  buildWeaponL(b, ctx) {
    const { pal, lite } = ctx;

    // Brushed titanium quick-reload stylus magazine clip
    addOnce(b.metal, SCULPT.taperCyl(0.018, 0.024, 0.30, 5), pal.metal, 0, 0.14, 0, 1, 1, 1, 0, 0, 0, [0.84, 1.0]);

    // Floating holographic app-dock ammo pips beside hand_l
    const count = lite ? 2 : 3;
    const pipGeo = SCULPT.wedge(0.055, 0.055, 0.022);
    for (let i = 0; i < count; i++) {
      const t = count > 1 ? i / (count - 1) - 0.5 : 0;
      addPart(
        b.accent,
        pipGeo,
        i % 2 === 0 ? APP_PINK : APP_PINK_SOFT,
        0.09 + Math.abs(t) * -0.03,
        0.16 + t * 0.22,
        -0.06,
        1,
        1,
        1,
        0,
        0,
        t * -0.35,
        [0.95, 1.0]
      );
    }
    pipGeo.dispose();
  },
};

let _registered = false;

export function registerBatch2Champions() {
  if (_registered) return;
  _registered = true;
  registerChampionProfile('guard', GUARD_PROFILE);
  registerChampionProfile('cleaner', CLEANER_PROFILE);
  registerChampionProfile('courier', COURIER_PROFILE);
  registerChampionProfile('embedded', EMBEDDED_PROFILE);
  registerChampionProfile('dev', DEV_PROFILE);
  registerChampionProfile('appdev', APPDEV_PROFILE);
}

registerBatch2Champions();
