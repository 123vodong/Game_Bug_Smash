// units/champions-b4.js - Batch 4 bespoke non-boxy 3D champion profiles
// (lex, closer, growth, wire, indie, mod) with programmer-office silhouettes,
// 3-role PBR bucketing (matte / metal / accent), and LOD0/LOD1 triangle budgets.
// Author: Duke Nguyen (duc.nguyen@onethesis.com)

import { registerChampionProfile, SCULPT, addPart } from './proc-archetypes.js';

const PI = Math.PI;
const HALF_PI = PI * 0.5;
const DARK_TRIM = 0x1b2028;
const EYE_INK = 0x151821;

let _registered = false;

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
  ao = [0.74, 1.0]
) {
  addPart(bucket, geo, colorHex, x, y, z, sx, sy, sz, rx, ry, rz, ao);
  geo.dispose();
}

function buildHeadBase(b, ctx, opts) {
  const { K, pal, lite } = ctx;
  const hy = K.headY;
  const wMul = (opts && opts.wMul) || 1.0;
  const hMul = (opts && opts.hMul) || 1.0;
  const skipEyes = !!(opts && opts.skipEyes);
  const rx = 0.205 * wMul;
  const ry = 0.215 * hMul;

  // Sculpted ovoid cranium & jaw (non-boxy)
  const pts = lite
    ? [
        [0.001, -ry * 0.92],
        [rx * 0.98, -ry * 0.16],
        [rx * 0.94, ry * 0.44],
        [0.001, ry * 1.0],
      ]
    : [
        [0.001, -ry * 0.94],
        [rx * 0.72, -ry * 0.68],
        [rx * 0.99, -ry * 0.08],
        [rx * 0.92, ry * 0.56],
        [0.001, ry * 1.0],
      ];
  addOnce(
    b.matte,
    SCULPT.lathe(pts, lite ? 5 : 7),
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

  // Tapered neck
  addOnce(
    b.matte,
    SCULPT.taperCyl(0.08 * wMul, 0.10 * wMul, 0.14, 5),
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
    [0.72, 0.92]
  );

  // Stylized dark eyes on LOD0
  if (!lite && !skipEyes) {
    const eye = SCULPT.taperCyl(0.022, 0.022, 0.016, 5);
    const ez = rx * 0.90;
    const ex = rx * 0.36;
    addPart(b.matte, eye, EYE_INK, -ex, hy + 0.02, ez, 1, 1, 1, HALF_PI, 0, 0, [0.92, 1.0]);
    addPart(b.matte, eye, EYE_INK, ex, hy + 0.02, ez, 1, 1, 1, HALF_PI, 0, 0, [0.92, 1.0]);
    eye.dispose();
  }

  return { hy, rx, ry };
}

// ============================================================================
// 1. LEX - The Lawyer (A1_BULWARK)
// ============================================================================
const LEX_PROFILE = {
  archetype: 'A1_BULWARK',
  scale: [1.12, 1.12],
  attackFamily: 'MELEE_CLEAVE',
  fidget: 'wrench',
  castMap: { Q: 'cast_sweep', W: 'cast_slam', E: 'cast_dash', R: 'cast_slam' },
  weaponTipOffset: [0, 0.66, 0.04],
  palette: {
    matte: 0x1f3a6b,
    trim: 0x142138,
    metal: 0xd4af37,
    accent: 0xf4e8c1,
    skin: 0xd9a273,
    hair: 0x4b5563,
    emissiveIdle: 0.65,
    emissiveCast: 2.20,
  },

  buildTorso(b, ctx) {
    const { K, pal, lite } = ctx;
    const segs = lite ? 5 : 6;
    const hTorso = K.neckY - K.hipY;

    // Tapered lower pinstripe jacket waist
    addOnce(
      b.matte,
      SCULPT.taperCyl(K.shW * 0.35, K.waistW * 0.45, hTorso * 0.50, segs),
      0x1a315a,
      0,
      K.hipY + hTorso * 0.25,
      0,
      1.16,
      1,
      0.82,
      0,
      0,
      0,
      [0.72, 0.96]
    );

    // Broad chamfered pinstripe power-suit upper chest
    addOnce(
      b.matte,
      SCULPT.bevelBox(K.shW * 0.74, hTorso * 0.54, 0.50, 0.08),
      pal.matte,
      0,
      K.shY - 0.14,
      0.01,
      1,
      1,
      1,
      0,
      0,
      0,
      [0.76, 1.0]
    );

    // Tapered crimson silk power-tie
    addOnce(
      b.matte,
      SCULPT.wedge(0.095, 0.44, 0.045),
      0x9b2226,
      0,
      K.shY - 0.14,
      0.275,
      1,
      1,
      1,
      PI,
      0,
      0,
      [0.82, 1.0]
    );

    // Broad peaked executive power-suit lapels
    const lapel = SCULPT.wedge(0.16, 0.48, 0.06);
    addPart(b.matte, lapel, pal.trim, 0.18, K.shY - 0.08, 0.255, 1, 1, 1, 0, 0, -0.26, [0.78, 1.0]);
    addPart(b.matte, lapel, pal.trim, -0.18, K.shY - 0.08, 0.255, 1, 1, 1, 0, 0, 0.26, [0.78, 1.0]);
    lapel.dispose();

    // Broad squared executive power-suit shoulder pads
    if (lite) {
      addOnce(
        b.matte,
        SCULPT.taperCyl(0.16, 0.16, K.shW * 1.02, 5),
        pal.matte,
        0,
        K.shY + 0.05,
        0,
        1,
        1,
        1.45,
        0,
        0,
        HALF_PI,
        [0.80, 1.0]
      );
    } else {
      const pad = SCULPT.wedge(0.38, 0.20, 0.44);
      addPart(b.matte, pad, pal.matte, K.shX * 0.80, K.shY + 0.05, 0, 1, 1, 1, 0, 0, -0.16, [0.80, 1.0]);
      addPart(b.matte, pad, pal.matte, -K.shX * 0.80, K.shY + 0.05, 0, 1, 1, 1, 0, 0, 0.16, [0.80, 1.0]);
      pad.dispose();

      // Crisp white dress-shirt V-insert
      addOnce(
        b.matte,
        SCULPT.wedge(0.26, 0.34, 0.05),
        0xeef2f7,
        0,
        K.shY - 0.02,
        0.245,
        1,
        1,
        1,
        PI,
        0,
        0,
        [0.92, 1.0]
      );

      // Heavy utility belt + polished brass buckle
      addOnce(
        b.matte,
        SCULPT.taperCyl(K.waistW * 0.49, K.waistW * 0.49, 0.12, 6),
        DARK_TRIM,
        0,
        K.hipY + 0.10,
        0,
        1.08,
        1,
        0.78,
        0,
        0,
        0,
        [0.72, 0.94]
      );
      addOnce(
        b.metal,
        SCULPT.wedge(0.18, 0.12, 0.07),
        pal.metal,
        0,
        K.hipY + 0.10,
        0.28,
        1,
        1,
        1,
        0,
        0,
        0,
        [0.86, 1.0]
      );

      // Left-shoulder brass Scale-of-Justice clasp beam
      addOnce(
        b.metal,
        SCULPT.taperCyl(0.018, 0.018, 0.26, 5),
        pal.metal,
        K.shX * 0.72,
        K.shY + 0.17,
        0.04,
        1,
        1,
        1,
        0,
        0,
        HALF_PI - 0.12,
        [0.88, 1.0]
      );
    }

    return true;
  },

  buildHead(b, ctx) {
    const { pal, lite } = ctx;
    const { hy, rx, ry } = buildHeadBase(b, ctx, { wMul: 1.12, hMul: 1.02 });

    // Swept-back silver-streaked executive hair crown
    addOnce(
      b.matte,
      SCULPT.dome(rx * 1.06, 6),
      pal.hair,
      0,
      hy + ry * 0.22,
      -0.025,
      1.02,
      0.86,
      1.04,
      -0.16,
      0,
      0,
      [0.78, 1.0]
    );
    if (!lite) {
      addOnce(
        b.matte,
        SCULPT.wedge(rx * 1.45, 0.11, 0.24),
        0x707b8c,
        0,
        hy + ry * 0.74,
        0.03,
        1,
        1,
        1,
        -0.36,
        0,
        0,
        [0.84, 1.0]
      );
    }
    return true;
  },

  buildSecondary(sec, ctx) {
    const { pal, lite } = ctx;

    // Dorsal law-tome holster strapped across lower back (packRig)
    addOnce(
      sec.packRig.matte,
      lite ? SCULPT.wedge(0.36, 0.42, 0.14) : SCULPT.bevelBox(0.36, 0.42, 0.14, 0.028),
      0x271a2d,
      0,
      -0.16,
      -0.08,
      1,
      1,
      1,
      0.08,
      0,
      0.16,
      [0.74, 1.0]
    );
    // Gilded law-tome page edge block
    addOnce(
      sec.packRig.accent,
      SCULPT.wedge(0.28, 0.34, 0.08),
      pal.accent,
      0.05,
      -0.15,
      -0.10,
      1,
      1,
      1,
      0.08,
      0,
      0.16,
      [0.92, 1.0]
    );
    if (!lite) {
      // Crimson bookmark ribbon + brass spine rib
      addOnce(
        sec.packRig.metal,
        SCULPT.taperCyl(0.024, 0.024, 0.38, 5),
        pal.metal,
        -0.15,
        -0.16,
        -0.12,
        1,
        1,
        1,
        0.08,
        0,
        0.16,
        [0.86, 1.0]
      );
      addOnce(
        sec.packRig.matte,
        SCULPT.wedge(0.06, 0.22, 0.025),
        0x9b2226,
        0.04,
        -0.44,
        -0.14,
        1,
        1,
        1,
        0.22,
        0,
        0.10,
        [0.80, 1.0]
      );
    }

    return true;
  },

  // Primary hand_r: Heavy Brass Legal Gavel
  buildWeaponR(b, ctx) {
    const { pal, lite } = ctx;
    const segs = lite ? 5 : 6;

    // Turned dark-walnut gavel shaft along +Y (projects +Z under handslot.r)
    addOnce(
      b.matte,
      SCULPT.taperCyl(0.032, 0.044, 0.60, segs),
      0x3d2415,
      0,
      0.26,
      0,
      1,
      1,
      1,
      0,
      0,
      0,
      [0.76, 1.0]
    );
    // Massive heavy brass gavel barrel head across Z
    addOnce(
      b.metal,
      SCULPT.taperCyl(0.125, 0.125, 0.38, segs),
      pal.metal,
      0,
      0.58,
      0.02,
      1,
      1,
      1,
      HALF_PI,
      0,
      0,
      [0.82, 1.0]
    );
    // Glowing parchment VERDICT wax-seal strike face
    addOnce(
      b.accent,
      SCULPT.taperCyl(0.095, 0.095, 0.024, segs),
      pal.accent,
      0,
      0.58,
      0.215,
      1,
      1,
      1,
      HALF_PI,
      0,
      0,
      [0.95, 1.0]
    );
  },

  // Off-hand hand_l: Iron-Bound Corporate Legal Briefcase Shield
  buildWeaponL(b, ctx) {
    const { pal, lite } = ctx;

    // Chamfered navy hard-shell corporate briefcase shield
    addOnce(
      b.matte,
      lite ? SCULPT.wedge(0.46, 0.34, 0.13) : SCULPT.bevelBox(0.46, 0.34, 0.13, 0.026),
      pal.trim,
      0.04,
      0.16,
      0.02,
      1,
      1,
      1,
      0,
      0,
      0,
      [0.74, 1.0]
    );
    // Riveted brass corner guards
    const guard = SCULPT.wedge(0.11, 0.08, 0.15);
    addPart(b.metal, guard, pal.metal, 0.24, 0.31, 0.02, 1, 1, 1, 0, 0, -0.45, [0.86, 1.0]);
    if (!lite) {
      addPart(b.metal, guard, pal.metal, -0.16, 0.31, 0.02, 1, 1, 1, 0, 0, 0.45, [0.86, 1.0]);
    }
    guard.dispose();

    // Glowing parchment wax-seal medallion on outer shield face
    addOnce(
      b.accent,
      SCULPT.taperCyl(0.068, 0.068, 0.025, 5),
      pal.accent,
      0.04,
      0.16,
      0.092,
      1,
      1,
      1,
      HALF_PI,
      0,
      0,
      [0.95, 1.0]
    );
    if (!lite) {
      addOnce(
        b.metal,
        SCULPT.taperCyl(0.022, 0.022, 0.18, 5),
        0x9aa6b5,
        0.04,
        -0.04,
        0.02,
        1,
        1,
        1,
        0,
        0,
        HALF_PI,
        [0.84, 1.0]
      );
    }
  },
};

// ============================================================================
// 2. CLOSER - The Sales Rep (A2_STRIKER)
// ============================================================================
const CLOSER_PROFILE = {
  archetype: 'A2_STRIKER',
  scale: [1.00, 0.96],
  attackFamily: 'MELEE_JAB',
  fidget: 'blade',
  castMap: { Q: 'cast_dash', W: 'cast_channel', E: 'cast_sweep', R: 'cast_channel' },
  weaponTipOffset: [0, 0.56, 0],
  palette: {
    matte: 0xf4f7fa,
    trim: 0x263238,
    metal: 0xcfd8dc,
    accent: 0x1fb5a8,
    skin: 0xf1c9a5,
    hair: 0x1d232b,
    emissiveIdle: 0.75,
    emissiveCast: 2.20,
  },

  buildTorso(b, ctx) {
    const { K, pal, lite } = ctx;
    const hTorso = K.neckY - K.hipY;
    const rw = K.waistW * 0.46;
    const rc = K.shW * 0.39;

    // Athletic V-taper crisp white executive dress-shirt torso
    const pts = lite
      ? [
          [rw * 0.88, 0],
          [rw * 0.98, hTorso * 0.34],
          [rc * 0.98, hTorso * 0.78],
          [rc * 0.52, hTorso * 1.0],
        ]
      : [
          [rw * 0.88, 0],
          [rw * 1.02, hTorso * 0.18],
          [rw * 0.95, hTorso * 0.40],
          [rc * 0.98, hTorso * 0.78],
          [rc * 0.52, hTorso * 1.0],
        ];
    addOnce(
      b.matte,
      SCULPT.lathe(pts, lite ? 5 : 7),
      pal.matte,
      0,
      K.hipY,
      0,
      1.0,
      1.0,
      0.70,
      0,
      0,
      0,
      [0.78, 1.0]
    );

    // Tailored dark-slate waistcoat back panel
    addOnce(
      b.matte,
      SCULPT.wedge(rc * 1.56, hTorso * 0.62, 0.16),
      pal.trim,
      0,
      K.hipY + hTorso * 0.46,
      -0.17,
      1,
      1,
      1,
      0,
      0,
      0,
      [0.74, 0.96]
    );

    // Flared open-collar executive shirt wings
    if (lite) {
      addOnce(
        b.matte,
        SCULPT.taperCyl(0.18, 0.14, 0.11, 5),
        0xffffff,
        0,
        K.neckY - 0.05,
        0.04,
        1.1,
        1,
        0.85,
        -0.18,
        0,
        0,
        [0.90, 1.0]
      );
    } else {
      const collar = SCULPT.wedge(0.15, 0.16, 0.05);
      addPart(b.matte, collar, 0xffffff, 0.12, K.neckY - 0.06, 0.16, 1, 1, 1, -0.25, 0.25, -0.45, [0.90, 1.0]);
      addPart(b.matte, collar, 0xffffff, -0.12, K.neckY - 0.06, 0.16, 1, 1, 1, -0.25, -0.25, 0.45, [0.90, 1.0]);
      collar.dispose();

      // Slim executive belt + chrome buckle
      addOnce(
        b.matte,
        SCULPT.taperCyl(rw * 1.04, rw * 1.06, 0.085, 6),
        0x1b2228,
        0,
        K.hipY + hTorso * 0.15,
        0,
        1.02,
        1,
        0.74,
        0,
        0,
        0,
        [0.74, 0.94]
      );
      addOnce(
        b.metal,
        SCULPT.wedge(0.11, 0.075, 0.045),
        pal.metal,
        0,
        K.hipY + hTorso * 0.15,
        rw * 0.76,
        1,
        1,
        1,
        0,
        0,
        0,
        [0.88, 1.0]
      );
    }

    // Draped Teal VIP Conference Lanyard straps + glowing VIP badge card
    const strap = SCULPT.wedge(0.045, 0.44, 0.025);
    addPart(b.accent, strap, pal.accent, 0.09, K.shY - 0.08, 0.275, 1, 1, 1, 0.10, 0, -0.26, [0.92, 1.0]);
    if (!lite) {
      addPart(b.accent, strap, pal.accent, -0.09, K.shY - 0.08, 0.275, 1, 1, 1, 0.10, 0, 0.26, [0.92, 1.0]);
    }
    strap.dispose();

    addOnce(
      b.accent,
      SCULPT.wedge(0.15, 0.19, 0.028),
      pal.accent,
      0.01,
      K.shY - 0.34,
      0.295,
      1,
      1,
      1,
      0,
      0,
      0.06,
      [0.95, 1.0]
    );

    return true;
  },

  buildHead(b, ctx) {
    const { pal, lite } = ctx;
    const { hy, rx, ry } = buildHeadBase(b, ctx, { wMul: 0.98, hMul: 1.02 });

    // Swept-back sales-exec pompadour hair crest
    addOnce(
      b.matte,
      SCULPT.dome(rx * 1.05, 6),
      pal.hair,
      0,
      hy + ry * 0.24,
      -0.02,
      1.0,
      0.86,
      1.04,
      -0.18,
      0,
      0,
      [0.76, 1.0]
    );
    addOnce(
      b.matte,
      SCULPT.wedge(rx * 1.15, 0.13, 0.24),
      pal.hair,
      0,
      hy + ry * 0.78,
      0.06,
      1,
      1,
      1,
      -0.42,
      0,
      0,
      [0.82, 1.0]
    );

    // Wireless Bluetooth earpiece on right ear (-X)
    if (!lite) {
      addOnce(
        b.metal,
        SCULPT.taperCyl(0.016, 0.016, 0.08, 5),
        pal.metal,
        -rx * 1.02,
        hy - 0.01,
        0.04,
        1,
        1,
        1,
        HALF_PI,
        0,
        0,
        [0.88, 1.0]
      );
    }
    return true;
  },

  buildSecondary(sec, ctx) {
    const { pal, lite } = ctx;

    // Fluttering teal VIP lanyard collar tail on packRig
    addOnce(
      sec.packRig.accent,
      SCULPT.wedge(0.09, 0.30, 0.024),
      pal.accent,
      0.05,
      -0.04,
      -0.02,
      1,
      1,
      1,
      0.24,
      0,
      -0.14,
      [0.90, 1.0]
    );

    // Orbiting golden commission-bar lead coin over left shoulder on LOD0
    if (!lite) {
      addOnce(
        sec.orbitFocus.metal,
        SCULPT.taperCyl(0.09, 0.09, 0.024, 6),
        0xe6b84c,
        0,
        0,
        0,
        1,
        1,
        1,
        HALF_PI,
        0,
        0,
        [0.88, 1.0]
      );
      addOnce(
        sec.orbitFocus.accent,
        SCULPT.taperCyl(0.058, 0.058, 0.032, 6),
        0xffd23f,
        0,
        0,
        0,
        1,
        1,
        1,
        HALF_PI,
        0,
        0,
        [0.95, 1.0]
      );
    }
    return true;
  },

  // Primary hand_r: Sleek Metallic Executive Fountain-Stylus Rapier
  buildWeaponR(b, ctx) {
    const { pal, lite } = ctx;
    const segs = lite ? 5 : 6;

    // Tapered polished chrome fountain-pen barrel
    addOnce(
      b.metal,
      SCULPT.taperCyl(0.034, 0.024, 0.30, segs),
      pal.metal,
      0,
      0.10,
      0,
      1,
      1,
      1,
      0,
      0,
      0,
      [0.84, 1.0]
    );
    // Tapered metallic fountain-nib rapier blade + glowing teal laser edge
    addOnce(
      b.metal,
      SCULPT.wedge(0.062, 0.34, 0.028),
      0xe4ecf2,
      0,
      0.41,
      0,
      1,
      1,
      1,
      0,
      0,
      0,
      [0.90, 1.0]
    );
    addOnce(
      b.accent,
      SCULPT.taperCyl(0, 0.024, 0.30, 5),
      pal.accent,
      0,
      0.42,
      0.015,
      1,
      1,
      0.65,
      0,
      0,
      0,
      [0.95, 1.0]
    );
    if (!lite) {
      // Gold commission ferrule collar + pocket-clip rapier guard
      addOnce(
        b.metal,
        SCULPT.taperCyl(0.042, 0.042, 0.04, 5),
        0xe6b84c,
        0,
        0.24,
        0,
        1,
        1,
        1,
        0,
        0,
        0,
        [0.88, 1.0]
      );
      addOnce(
        b.metal,
        SCULPT.wedge(0.026, 0.22, 0.065),
        pal.metal,
        0,
        0.13,
        0.058,
        1,
        1,
        1,
        0.12,
        0,
        0,
        [0.86, 1.0]
      );
    }
  },

  // Off-hand hand_l: Signed Deal-Contract Folio
  buildWeaponL(b, ctx) {
    const { pal, lite } = ctx;

    // Slim dark-slate leather deal-contract binder
    addOnce(
      b.matte,
      lite ? SCULPT.wedge(0.24, 0.30, 0.036) : SCULPT.bevelBox(0.24, 0.30, 0.036, 0.010),
      pal.trim,
      0.03,
      0.16,
      0.02,
      1,
      1,
      1,
      0,
      0.18,
      0,
      [0.76, 1.0]
    );
    // Crisp white signed contract sheet inset
    addOnce(
      b.matte,
      SCULPT.wedge(0.19, 0.24, 0.018),
      0xf6f9fc,
      0.035,
      0.16,
      0.042,
      1,
      1,
      1,
      0,
      0.18,
      0,
      [0.94, 1.0]
    );
    // Glowing teal signature flourish
    addOnce(
      b.accent,
      SCULPT.wedge(0.14, 0.036, 0.016),
      pal.accent,
      0.035,
      0.09,
      0.055,
      1,
      1,
      1,
      0,
      0.18,
      -0.12,
      [0.95, 1.0]
    );
    if (!lite) {
      addOnce(
        b.metal,
        SCULPT.taperCyl(0.016, 0.016, 0.14, 5),
        0xe6b84c,
        0.035,
        0.29,
        0.042,
        1,
        1,
        1,
        0,
        0.18,
        HALF_PI,
        [0.88, 1.0]
      );
    }
  },
};

// ============================================================================
// 3. GROWTH - The Growth Hacker (A2_STRIKER)
// ============================================================================
const GROWTH_PROFILE = {
  archetype: 'A2_STRIKER',
  scale: [1.02, 0.96],
  attackFamily: 'MELEE_JAB',
  fidget: 'laptop',
  castMap: { Q: 'cast_thrust', W: 'cast_thrust', E: 'cast_channel', R: 'cast_dash' },
  weaponTipOffset: [0, 0.52, 0.06],
  palette: {
    matte: 0x26302a,
    trim: 0x5fd35f,
    metal: 0xb8c2cc,
    accent: 0x5fd35f,
    skin: 0xf7dcc3,
    hair: 0x1e2521,
    emissiveIdle: 0.78,
    emissiveCast: 2.35,
  },

  buildTorso(b, ctx) {
    const { K, pal, lite } = ctx;
    const hTorso = K.neckY - K.hipY;
    const rw = K.waistW * 0.46;
    const rc = K.shW * 0.40;

    // Charcoal startup zip-hoodie athletic torso
    const pts = lite
      ? [
          [rw * 0.90, 0],
          [rw * 1.0, hTorso * 0.36],
          [rc * 1.0, hTorso * 0.80],
          [rc * 0.56, hTorso * 1.0],
        ]
      : [
          [rw * 0.90, 0],
          [rw * 1.04, hTorso * 0.18],
          [rw * 0.98, hTorso * 0.42],
          [rc * 1.0, hTorso * 0.80],
          [rc * 0.56, hTorso * 1.0],
        ];
    addOnce(
      b.matte,
      SCULPT.lathe(pts, lite ? 5 : 7),
      pal.matte,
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

    // Tall flared popped neon-lime hoodie collar (signature silhouette)
    addOnce(
      b.matte,
      SCULPT.taperCyl(0.24, 0.18, 0.20, lite ? 5 : 6),
      pal.trim,
      0,
      K.neckY - 0.02,
      -0.02,
      1.08,
      1,
      0.95,
      -0.14,
      0,
      0,
      [0.82, 1.0]
    );
    if (!lite) {
      const popWing = SCULPT.wedge(0.14, 0.24, 0.06);
      addPart(b.matte, popWing, pal.trim, 0.17, K.neckY - 0.04, 0.12, 1, 1, 1, -0.18, 0.35, -0.30, [0.86, 1.0]);
      addPart(b.matte, popWing, pal.trim, -0.17, K.neckY - 0.04, 0.12, 1, 1, 1, -0.18, -0.35, 0.30, [0.86, 1.0]);
      popWing.dispose();
    }

    // Neon-lime inner zip placket + diagonal startup crossbody strap
    addOnce(
      b.matte,
      SCULPT.wedge(0.13, hTorso * 0.60, 0.035),
      pal.trim,
      0,
      K.hipY + hTorso * 0.52,
      rc * 0.69,
      1,
      1,
      1,
      0,
      0,
      0,
      [0.86, 1.0]
    );
    addOnce(
      b.matte,
      SCULPT.wedge(0.085, hTorso * 0.72, 0.04),
      0x151a17,
      0.02,
      K.hipY + hTorso * 0.50,
      rc * 0.72,
      1,
      1,
      1,
      0,
      0,
      -0.52,
      [0.76, 0.96]
    );

    if (!lite) {
      addOnce(
        b.metal,
        SCULPT.taperCyl(0.012, 0.012, hTorso * 0.56, 5),
        pal.metal,
        0,
        K.hipY + hTorso * 0.50,
        rc * 0.73,
        1,
        1,
        1,
        0,
        0,
        0,
        [0.88, 1.0]
      );
    }

    return true;
  },

  buildHead(b, ctx) {
    const { pal, lite } = ctx;
    const { hy, rx, ry } = buildHeadBase(b, ctx, { wMul: 0.98, hMul: 1.0 });

    // Messy forward-swept startup hair + tucked half-hood cowl
    addOnce(
      b.matte,
      SCULPT.dome(rx * 1.05, 6),
      pal.hair,
      0,
      hy + ry * 0.22,
      -0.01,
      1.02,
      0.86,
      1.04,
      -0.10,
      0,
      0,
      [0.76, 1.0]
    );
    addOnce(
      b.matte,
      SCULPT.wedge(rx * 1.10, 0.14, 0.18),
      pal.hair,
      0.03,
      hy + ry * 0.66,
      0.11,
      1,
      1,
      1,
      0.46,
      0,
      -0.18,
      [0.82, 1.0]
    );
    if (!lite) {
      addOnce(
        b.matte,
        SCULPT.dome(rx * 1.14, 6),
        pal.matte,
        0,
        hy + 0.02,
        -0.12,
        1.08,
        0.95,
        0.72,
        -1.25,
        0,
        0,
        [0.74, 0.98]
      );
    }
    return true;
  },

  buildSecondary(sec, ctx) {
    const { pal, lite } = ctx;

    // Compact diagonal startup crossbody sling pack on packRig
    addOnce(
      sec.packRig.matte,
      lite ? SCULPT.wedge(0.32, 0.36, 0.15) : SCULPT.bevelBox(0.32, 0.36, 0.15, 0.032),
      0x1a201d,
      0,
      -0.04,
      -0.06,
      1,
      1,
      1,
      0,
      0,
      0.24,
      [0.74, 1.0]
    );
    // Angled Hockey-Stick KPI Chart Shoulder Fin rising above left shoulder (+X)
    addOnce(
      sec.packRig.accent,
      SCULPT.wedge(0.18, 0.06, 0.032),
      pal.accent,
      0.24,
      0.26,
      -0.02,
      1,
      1,
      1,
      0,
      0,
      -0.22,
      [0.92, 1.0]
    );
    addOnce(
      sec.packRig.accent,
      SCULPT.wedge(0.11, 0.38, 0.036),
      0x86ff6b,
      0.38,
      0.42,
      -0.01,
      1,
      1,
      1,
      0.08,
      0,
      -0.46,
      [0.95, 1.0]
    );
    addOnce(
      sec.packRig.accent,
      SCULPT.taperCyl(0, 0.065, 0.14, 5),
      0xff8a1f,
      0.47,
      0.59,
      0.01,
      1,
      1,
      0.65,
      0.08,
      0,
      -0.46,
      [0.95, 1.0]
    );
    if (!lite) {
      addOnce(
        sec.packRig.metal,
        SCULPT.taperCyl(0.020, 0.026, 0.24, 5),
        pal.metal,
        0.20,
        0.18,
        -0.04,
        1,
        1,
        1,
        0,
        0,
        -0.55,
        [0.84, 1.0]
      );
      addOnce(
        sec.packRig.accent,
        SCULPT.wedge(0.14, 0.16, 0.028),
        pal.accent,
        0,
        -0.02,
        -0.145,
        1,
        1,
        1,
        0,
        0,
        0.24,
        [0.95, 1.0]
      );
    }
    return true;
  },

  // Primary hand_r: Gleaming KPI Ultrabook Blade
  buildWeaponR(b, ctx) {
    const { pal, lite } = ctx;

    // Slim anodized brushed-silver ultrabook base chassis
    addOnce(
      b.metal,
      lite ? SCULPT.wedge(0.32, 0.22, 0.032) : SCULPT.bevelBox(0.32, 0.22, 0.032, 0.008),
      pal.metal,
      0,
      0.16,
      -0.01,
      1,
      1,
      1,
      0.18,
      0,
      0,
      [0.84, 1.0]
    );
    // Open clamshell display lid projecting forward along +Y as a sleek blade
    addOnce(
      b.metal,
      lite ? SCULPT.wedge(0.32, 0.26, 0.026) : SCULPT.bevelBox(0.32, 0.26, 0.026, 0.007),
      0xd0dae3,
      0,
      0.38,
      0.055,
      1,
      1,
      1,
      -0.32,
      0,
      0,
      [0.88, 1.0]
    );
    // Glowing neon-lime ascending KPI curve & leading blade edge
    addOnce(
      b.accent,
      SCULPT.wedge(0.24, 0.18, 0.018),
      pal.accent,
      0,
      0.38,
      0.072,
      1,
      1,
      1,
      -0.32,
      0,
      -0.25,
      [0.95, 1.0]
    );
    if (!lite) {
      addOnce(
        b.accent,
        SCULPT.wedge(0.30, 0.055, 0.022),
        0x86ff6b,
        0,
        0.51,
        0.075,
        1,
        1,
        1,
        -0.32,
        0,
        0,
        [0.95, 1.0]
      );
    }
  },

  // Off-hand hand_l: Trending-Up Arrow Pointer / Orange UTM Dart
  buildWeaponL(b, ctx) {
    const { pal, lite } = ctx;

    // Metallic pointer handle
    addOnce(
      b.metal,
      SCULPT.taperCyl(0.024, 0.028, 0.24, 5),
      0x8d9aa8,
      0,
      0.12,
      0,
      1,
      1,
      1,
      0,
      0,
      0,
      [0.84, 1.0]
    );
    // Bold glowing orange trending-up arrowhead
    addOnce(
      b.accent,
      SCULPT.wedge(0.16, 0.18, 0.036),
      0xff8a1f,
      0.05,
      0.36,
      0.02,
      1,
      1,
      1,
      0,
      0,
      -0.22,
      [0.95, 1.0]
    );
    if (!lite) {
      addOnce(
        b.accent,
        SCULPT.wedge(0.055, 0.18, 0.026),
        pal.accent,
        0.02,
        0.24,
        0.02,
        1,
        1,
        1,
        0,
        0,
        -0.34,
        [0.94, 1.0]
      );
    }
  },
};

// ============================================================================
// 4. WIRE - The UX Designer (A4_COAT_MAGE)
// ============================================================================
const WIRE_PROFILE = {
  archetype: 'A4_COAT_MAGE',
  scale: [1.02, 0.92],
  attackFamily: 'RANGED_WAND_CAST',
  fidget: 'stylus',
  castMap: { Q: 'cast_thrust', W: 'cast_slam', E: 'cast_channel', R: 'cast_channel' },
  weaponTipOffset: [0, 0.62, 0],
  palette: {
    matte: 0xf0f4f8,
    trim: 0x263238,
    metal: 0xc4ced8,
    accent: 0x35e0c0,
    skin: 0xf7dcc3,
    hair: 0x1e242c,
    emissiveIdle: 0.75,
    emissiveCast: 2.30,
  },

  buildTorso(b, ctx) {
    const { K, pal, lite } = ctx;
    const hTorso = K.neckY - K.hipY;
    const rw = K.waistW * 0.45;
    const rc = K.shW * 0.39;

    // Slender charcoal turtleneck inner core
    addOnce(
      b.matte,
      SCULPT.lathe([
        [rw * 0.86, 0],
        [rw * 0.98, hTorso * 0.22],
        [rc * 0.92, hTorso * 0.78],
        [rc * 0.50, hTorso * 1.0],
      ], lite ? 5 : 6),
      pal.trim,
      0,
      K.hipY,
      0,
      0.98,
      1.0,
      0.68,
      0,
      0,
      0,
      [0.74, 0.98]
    );

    // High sculpted charcoal mock-neck collar
    addOnce(
      b.matte,
      SCULPT.taperCyl(0.115, 0.135, 0.15, lite ? 5 : 6),
      0x1e272e,
      0,
      K.neckY - 0.02,
      0,
      1,
      1,
      0.96,
      0,
      0,
      0,
      [0.78, 1.0]
    );

    // Crisp studio-white architectural overcoat bodice & angled lapels
    addOnce(
      b.matte,
      SCULPT.wedge(rc * 2.05, hTorso * 0.84, 0.24),
      pal.matte,
      0,
      K.hipY + hTorso * 0.46,
      -0.08,
      1,
      1,
      1,
      0,
      0,
      0,
      [0.80, 1.0]
    );
    const lapel = SCULPT.wedge(0.16, hTorso * 0.76, 0.08);
    addPart(b.matte, lapel, pal.matte, 0.16, K.hipY + hTorso * 0.50, 0.19, 1, 1, 1, 0, -0.22, -0.14, [0.84, 1.0]);
    addPart(b.matte, lapel, pal.matte, -0.16, K.hipY + hTorso * 0.50, 0.19, 1, 1, 1, 0, 0.22, 0.14, [0.84, 1.0]);
    lapel.dispose();

    // Minimalist silver clasp + mint-cyan wireframe seam piping (LOD0)
    if (!lite) {
      addOnce(
        b.metal,
        SCULPT.taperCyl(0.016, 0.016, 0.16, 5),
        pal.metal,
        0,
        K.shY - 0.16,
        0.245,
        1,
        1,
        1,
        0,
        0,
        HALF_PI,
        [0.88, 1.0]
      );
      const pipe = SCULPT.taperCyl(0.010, 0.010, hTorso * 0.64, 5);
      addPart(b.accent, pipe, pal.accent, 0.11, K.hipY + hTorso * 0.48, 0.238, 1, 1, 1, 0, 0, -0.10, [0.95, 1.0]);
      addPart(b.accent, pipe, pal.accent, -0.11, K.hipY + hTorso * 0.48, 0.238, 1, 1, 1, 0, 0, 0.10, [0.95, 1.0]);
      pipe.dispose();
    }

    return true;
  },

  buildHead(b, ctx) {
    const { pal, lite } = ctx;
    const { hy, rx, ry } = buildHeadBase(b, ctx, { wMul: 0.96, hMul: 1.05, skipEyes: true });

    // Sleek asymmetrical architectural bob hair
    addOnce(
      b.matte,
      SCULPT.dome(rx * 1.06, 6),
      pal.hair,
      0,
      hy + ry * 0.20,
      -0.02,
      1.04,
      0.92,
      1.06,
      -0.12,
      0,
      0,
      [0.76, 1.0]
    );
    if (!lite) {
      addOnce(
        b.matte,
        SCULPT.wedge(0.14, 0.24, 0.22),
        pal.hair,
        0.16,
        hy + 0.02,
        0.04,
        1,
        1,
        1,
        0.12,
        0.18,
        -0.16,
        [0.78, 1.0]
      );
    }

    // Iconic Round Wireframe Designer Glasses
    if (lite) {
      const lens = SCULPT.taperCyl(0.066, 0.066, 0.014, 6);
      addPart(b.metal, lens, pal.metal, 0.088, hy + 0.02, rx * 0.96, 1, 1, 1, HALF_PI, 0, 0, [0.90, 1.0]);
      addPart(b.metal, lens, pal.metal, -0.088, hy + 0.02, rx * 0.96, 1, 1, 1, HALF_PI, 0, 0, [0.90, 1.0]);
      lens.dispose();
    } else {
      const rim = SCULPT.torus(0.068, 0.011, 6);
      addPart(b.metal, rim, pal.metal, 0.088, hy + 0.02, rx * 0.96, 1, 1, 1, 0, -0.14, 0, [0.90, 1.0]);
      addPart(b.metal, rim, pal.metal, -0.088, hy + 0.02, rx * 0.96, 1, 1, 1, 0, 0.14, 0, [0.90, 1.0]);
      rim.dispose();

      addOnce(
        b.metal,
        SCULPT.taperCyl(0.009, 0.009, 0.055, 5),
        pal.metal,
        0,
        hy + 0.025,
        rx * 0.98,
        1,
        1,
        1,
        0,
        0,
        HALF_PI,
        [0.90, 1.0]
      );
    }

    return true;
  },

  buildSecondary(sec, ctx) {
    const { pal, lite } = ctx;

    // Crisp studio-white flared architectural coat split tails (coatL / coatR)
    const skirt = SCULPT.wedge(0.36, 0.70, 0.085);
    addPart(sec.coatL.matte, skirt, pal.matte, 0.06, -0.34, -0.02, 1, 1, 1.12, 0.08, 0.30, 0.16, [0.78, 1.0]);
    addPart(sec.coatR.matte, skirt, pal.matte, -0.06, -0.34, -0.02, 1, 1, 1.12, 0.08, -0.30, -0.16, [0.78, 1.0]);
    skirt.dispose();

    if (!lite) {
      const hem = SCULPT.wedge(0.28, 0.04, 0.095);
      addPart(sec.coatL.accent, hem, pal.accent, 0.08, -0.66, -0.04, 1, 1, 1.05, 0.08, 0.30, 0.16, [0.95, 1.0]);
      addPart(sec.coatR.accent, hem, pal.accent, -0.08, -0.66, -0.04, 1, 1, 1.05, 0.08, -0.30, -0.16, [0.95, 1.0]);
      hem.dispose();
    }

    // Floating Cyan UI Wireframe Card (orbitFocus)
    addOnce(
      sec.orbitFocus.metal,
      lite ? SCULPT.wedge(0.34, 0.24, 0.020) : SCULPT.bevelBox(0.34, 0.24, 0.020, 0.006),
      0x22303c,
      0,
      0,
      0,
      1,
      1,
      1,
      0.12,
      -0.25,
      0,
      [0.82, 1.0]
    );
    // Cyan wireframe header bar + UI layout block
    addOnce(
      sec.orbitFocus.accent,
      SCULPT.wedge(0.28, 0.045, 0.028),
      pal.accent,
      0,
      0.072,
      0,
      1,
      1,
      1,
      0.12,
      -0.25,
      0,
      [0.95, 1.0]
    );
    if (!lite) {
      addOnce(
        sec.orbitFocus.accent,
        SCULPT.wedge(0.18, 0.09, 0.026),
        0x7ef0dc,
        -0.04,
        -0.032,
        0,
        1,
        1,
        1,
        0.12,
        -0.25,
        0,
        [0.95, 1.0]
      );
    }

    return true;
  },

  // Primary hand_r: Technical Drafting Wand
  buildWeaponR(b, ctx) {
    const { pal, lite } = ctx;
    const segs = lite ? 5 : 6;

    // Slender matte-silver technical drafting stylus shaft
    addOnce(
      b.metal,
      SCULPT.taperCyl(0.022, 0.018, 0.54, segs),
      pal.metal,
      0,
      0.22,
      0,
      1,
      1,
      1,
      0,
      0,
      0,
      [0.86, 1.0]
    );
    // Calibrated mint-cyan snap-grid drafting wing collar
    addOnce(
      b.accent,
      SCULPT.wedge(0.11, 0.24, 0.024),
      pal.accent,
      0,
      0.40,
      0,
      1,
      1,
      1,
      0,
      0,
      0,
      [0.95, 1.0]
    );
    // Sharp luminous vector nib tip at y = 0.62
    addOnce(
      b.accent,
      SCULPT.taperCyl(0, 0.026, 0.14, 5),
      0xffffff,
      0,
      0.56,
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

  // Off-hand hand_l: Floating Translucent Vector Bezier Anchor Handle
  buildWeaponL(b, ctx) {
    const { pal, lite } = ctx;

    // Center mint-cyan Bezier vertex diamond
    addOnce(
      b.accent,
      SCULPT.wedge(0.10, 0.10, 0.04),
      pal.accent,
      0,
      0.16,
      0.04,
      1,
      1,
      1,
      0,
      0,
      PI * 0.25,
      [0.95, 1.0]
    );
    if (!lite) {
      addOnce(
        b.metal,
        SCULPT.taperCyl(0.010, 0.010, 0.28, 5),
        pal.metal,
        0,
        0.16,
        0.04,
        1,
        1,
        1,
        0,
        0,
        HALF_PI,
        [0.88, 1.0]
      );
      const node = SCULPT.taperCyl(0, 0.028, 0.032, 5);
      addPart(b.accent, node, 0x7ef0dc, 0.14, 0.16, 0.04, 1, 1, 1, HALF_PI, 0, 0, [0.95, 1.0]);
      addPart(b.accent, node, 0x7ef0dc, -0.14, 0.16, 0.04, 1, 1, 1, HALF_PI, 0, 0, [0.95, 1.0]);
      node.dispose();
    }
  },
};

// ============================================================================
// 5. INDIE - The Game Developer (A3_PHANTOM)
// ============================================================================
const INDIE_PROFILE = {
  archetype: 'A3_PHANTOM',
  scale: [0.96, 0.94],
  attackFamily: 'RANGED_RIFLE_SNAP',
  fidget: 'blade',
  castMap: { Q: 'cast_dash', W: 'cast_thrust', E: 'cast_slam', R: 'cast_channel' },
  weaponTipOffset: [0, 0.68, 0.04],
  palette: {
    matte: 0x322254,
    trim: 0x1f222e,
    metal: 0x8e9aa8,
    accent: 0x9b6bff,
    skin: 0xf1c9a5,
    hair: 0x1b1629,
    emissiveIdle: 0.78,
    emissiveCast: 2.30,
  },

  buildTorso(b, ctx) {
    const { K, pal, lite } = ctx;
    const hTorso = K.neckY - K.hipY;
    const rw = K.waistW * 0.46;
    const rc = K.shW * 0.40;

    // Coiled narrow indie-violet dev hoodie torso
    addOnce(
      b.matte,
      SCULPT.lathe([
        [rw * 0.88, 0],
        [rw * 1.02, hTorso * 0.18],
        [rc * 0.96, hTorso * 0.76],
        [rc * 0.54, hTorso * 1.0],
      ], lite ? 5 : 6),
      pal.matte,
      0,
      K.hipY,
      0,
      1.0,
      1.0,
      0.66,
      0,
      0,
      0,
      [0.74, 1.0]
    );

    // Dark inner graphic dev-tee placket
    addOnce(
      b.matte,
      SCULPT.wedge(0.15, hTorso * 0.64, 0.036),
      0x161822,
      0,
      K.hipY + hTorso * 0.48,
      rc * 0.64,
      1,
      1,
      1,
      0,
      0,
      0,
      [0.76, 0.96]
    );

    // High beveled hoodie collar cowl
    addOnce(
      b.matte,
      SCULPT.taperCyl(0.19, 0.16, 0.14, lite ? 5 : 6),
      0x3f2b69,
      0,
      K.neckY - 0.03,
      -0.01,
      1.06,
      1,
      0.92,
      -0.12,
      0,
      0,
      [0.80, 1.0]
    );

    // Unzipped hoodie front flaps + pixel-heart graphic on LOD0
    if (!lite) {
      const flap = SCULPT.wedge(0.10, hTorso * 0.66, 0.045);
      addPart(b.matte, flap, 0x3f2b69, 0.12, K.hipY + hTorso * 0.48, rc * 0.65, 1, 1, 1, 0, 0, -0.10, [0.78, 1.0]);
      addPart(b.matte, flap, 0x3f2b69, -0.12, K.hipY + hTorso * 0.48, rc * 0.65, 1, 1, 1, 0, 0, 0.10, [0.78, 1.0]);
      flap.dispose();

      addOnce(
        b.accent,
        SCULPT.wedge(0.085, 0.08, 0.022),
        0x7cf7c8,
        0,
        K.shY - 0.14,
        rc * 0.68,
        1,
        1,
        1,
        PI,
        0,
        0,
        [0.95, 1.0]
      );
    }

    return true;
  },

  buildHead(b, ctx) {
    const { pal, lite } = ctx;
    const segs = lite ? 5 : 6;
    const { hy, rx, ry } = buildHeadBase(b, ctx, { wMul: 0.96, hMul: 0.98 });

    // Forward-swept indie dev bangs
    addOnce(
      b.matte,
      SCULPT.dome(rx * 1.04, 6),
      pal.hair,
      0,
      hy + ry * 0.22,
      -0.01,
      1.02,
      0.84,
      1.04,
      -0.06,
      0,
      0,
      [0.76, 1.0]
    );

    // Oversized Glowing RGB Gaming Headphones (unmistakable crown silhouette)
    if (lite) {
      addOnce(
        b.matte,
        SCULPT.wedge(rx * 2.55, 0.08, 0.09),
        0x291d45,
        0,
        hy + ry * 1.18,
        -0.01,
        1,
        1,
        1,
        0,
        0,
        0,
        [0.80, 1.0]
      );
    } else {
      addOnce(
        b.matte,
        SCULPT.torus(rx * 1.24, 0.030, 6),
        0x291d45,
        0,
        hy + 0.06,
        -0.01,
        1.0,
        1.06,
        0.85,
        0,
        0,
        0,
        [0.80, 1.0]
      );
    }

    // Oversized thick circular earcups (left & right)
    const cup = SCULPT.taperCyl(0.115, 0.115, 0.085, 5);
    addPart(b.matte, cup, 0x291d45, rx * 1.18, hy + 0.01, 0, 1, 1, 1, 0, 0, HALF_PI, [0.78, 1.0]);
    addPart(b.matte, cup, 0x291d45, -rx * 1.18, hy + 0.01, 0, 1, 1, 1, 0, 0, HALF_PI, [0.78, 1.0]);
    cup.dispose();

    // Glowing RGB outer earcup LED rings (violet left, mint right)
    const ring = SCULPT.taperCyl(0.088, 0.088, 0.022, 5);
    addPart(b.accent, ring, pal.accent, rx * 1.38, hy + 0.01, 0, 1, 1, 1, 0, 0, HALF_PI, [0.95, 1.0]);
    addPart(b.accent, ring, 0x7cf7c8, -rx * 1.38, hy + 0.01, 0, 1, 1, 1, 0, 0, HALF_PI, [0.95, 1.0]);
    ring.dispose();

    if (!lite) {
      addOnce(
        b.metal,
        SCULPT.taperCyl(0.010, 0.012, 0.18, 5),
        pal.metal,
        rx * 1.04,
        hy - 0.07,
        0.10,
        1,
        1,
        1,
        1.18,
        0,
        0.38,
        [0.86, 1.0]
      );
    }

    return true;
  },

  buildSecondary(sec, ctx) {
    const { pal, lite } = ctx;

    // Unzipped indie dev hoodie trailing scarf/straps (coatL / coatR)
    const strap = SCULPT.wedge(0.16, 0.62, 0.05);
    addPart(sec.coatL.matte, strap, pal.matte, 0.06, -0.30, -0.04, 1, 1, 1, 0.20, 0.14, 0.14, [0.74, 1.0]);
    addPart(sec.coatR.matte, strap, 0x3f2b69, -0.06, -0.30, -0.04, 1, 1, 1, 0.20, -0.14, -0.14, [0.74, 1.0]);
    strap.dispose();

    if (!lite) {
      const tip = SCULPT.wedge(0.12, 0.07, 0.04);
      addPart(sec.coatL.accent, tip, 0x7cf7c8, 0.09, -0.56, -0.10, 1, 1, 1, 0.20, 0.14, 0.14, [0.95, 1.0]);
      addPart(sec.coatR.accent, tip, pal.accent, -0.09, -0.56, -0.10, 1, 1, 1, 0.20, -0.14, -0.14, [0.95, 1.0]);
      tip.dispose();
    }

    // Compact Retro CRT/Console Backpack on packRig
    addOnce(
      sec.packRig.matte,
      SCULPT.wedge(0.32, 0.28, 0.15),
      pal.trim,
      0,
      -0.02,
      -0.06,
      1,
      1,
      1,
      0,
      0,
      0,
      [0.74, 1.0]
    );
    if (!lite) {
      addOnce(
        sec.packRig.accent,
        SCULPT.wedge(0.14, 0.055, 0.026),
        0x7cf7c8,
        0,
        0.04,
        -0.145,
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

  // Primary hand_r: Retro Arcade-Joystick Micro-Cannon
  buildWeaponR(b, ctx) {
    const { pal, lite } = ctx;
    const segs = lite ? 5 : 6;

    // Slanted arcade fight-stick deck housing along +Y
    addOnce(
      b.matte,
      lite ? SCULPT.wedge(0.24, 0.36, 0.11) : SCULPT.bevelBox(0.24, 0.36, 0.11, 0.022),
      pal.trim,
      0,
      0.24,
      0,
      1,
      1,
      1,
      0,
      0,
      0,
      [0.76, 1.0]
    );
    // Glowing neon-violet arcade ball-top
    addOnce(
      b.accent,
      lite ? SCULPT.taperCyl(0.048, 0.048, 0.075, 5) : SCULPT.dome(0.052, 6),
      pal.accent,
      -0.04,
      0.20,
      -0.135,
      1,
      1.15,
      1,
      -HALF_PI,
      0,
      0,
      [0.95, 1.0]
    );
    // Forward pixel-cannon muzzle barrel + glowing mint emitter ring
    addOnce(
      b.metal,
      SCULPT.taperCyl(0.062, 0.076, 0.24, segs),
      pal.metal,
      0,
      0.52,
      0.03,
      1.15,
      1,
      0.85,
      0,
      0,
      0,
      [0.84, 1.0]
    );
    addOnce(
      b.accent,
      SCULPT.taperCyl(0.055, 0.055, 0.045, 5),
      0x7cf7c8,
      0,
      0.65,
      0.035,
      1.15,
      1,
      0.85,
      0,
      0,
      0,
      [0.95, 1.0]
    );

    if (!lite) {
      // Glowing mint arcade action button on deck face
      addOnce(
        b.accent,
        SCULPT.taperCyl(0.028, 0.028, 0.024, 5),
        0x7cf7c8,
        0.05,
        0.24,
        -0.062,
        1,
        1,
        1,
        HALF_PI,
        0,
        0,
        [0.95, 1.0]
      );
    }
  },

  // Off-hand hand_l: Handheld Devkit Controller
  buildWeaponL(b, ctx) {
    const { pal, lite } = ctx;

    // Handheld devkit console shell
    addOnce(
      b.matte,
      SCULPT.wedge(0.24, 0.16, 0.052),
      pal.matte,
      0.02,
      0.14,
      0.02,
      1,
      1,
      1,
      0,
      0,
      0,
      [0.78, 1.0]
    );
    // Glowing mint devkit screen inset
    if (!lite) {
      addOnce(
        b.accent,
        SCULPT.wedge(0.13, 0.095, 0.022),
        0x7cf7c8,
        0.02,
        0.14,
        0.046,
        1,
        1,
        1,
        0,
        0,
        0,
        [0.95, 1.0]
      );
    }
  },
};

// ============================================================================
// 6. MOD - The Community Moderator (A7_CHASSIS_MECH, locomotionMode: 'hover')
// ============================================================================
const MOD_PROFILE = {
  archetype: 'A7_CHASSIS_MECH',
  locomotionMode: 'hover',
  scale: [1.05, 1.02],
  attackFamily: 'RANGED_RIFLE_SNAP',
  fidget: 'drone',
  castMap: { Q: 'cast_thrust', W: 'cast_slam', E: 'cast_slam', R: 'cast_channel' },
  weaponTipOffset: [0, 0.78, 0.06],
  palette: {
    matte: 0x5c6b7e,
    trim: 0x242a33,
    metal: 0xa4b2c2,
    accent: 0xe04848,
    emissiveIdle: 0.78,
    emissiveCast: 2.35,
  },

  buildTorso(b, ctx) {
    const { K, pal, lite } = ctx;

    // Tapered machined steel gimbal waist column connecting hover-sled to torso
    addOnce(
      b.metal,
      SCULPT.taperCyl(0.30, 0.24, 0.28, lite ? 5 : 6),
      pal.metal,
      0,
      K.hipY + 0.14,
      0,
      1,
      1,
      1,
      0,
      0,
      0,
      [0.76, 0.96]
    );

    // Armored slate-steel sentinel torso housing
    addOnce(
      b.matte,
      lite ? SCULPT.wedge(0.76, 0.64, 0.50) : SCULPT.bevelBox(0.76, 0.64, 0.50, 0.075),
      pal.matte,
      0,
      K.hipY + 0.56,
      0,
      1,
      1,
      1,
      0,
      0,
      0,
      [0.74, 1.0]
    );

    // Draped charcoal moderator hood-cowl shoulders
    if (lite) {
      addOnce(
        b.matte,
        SCULPT.wedge(0.92, 0.22, 0.44),
        pal.trim,
        0,
        K.shY + 0.05,
        -0.02,
        1,
        1,
        1,
        0,
        0,
        0,
        [0.76, 1.0]
      );
    } else {
      const cowl = SCULPT.wedge(0.32, 0.24, 0.44);
      addPart(b.matte, cowl, pal.trim, 0.36, K.shY + 0.06, -0.02, 1, 1, 1, 0, 0, -0.22, [0.76, 1.0]);
      addPart(b.matte, cowl, pal.trim, -0.36, K.shY + 0.06, -0.02, 1, 1, 1, 0, 0, 0.22, [0.76, 1.0]);
      cowl.dispose();

      addOnce(
        b.matte,
        SCULPT.wedge(0.44, 0.26, 0.06),
        0x141820,
        0,
        K.hipY + 0.56,
        0.245,
        1,
        1,
        1,
        0,
        0,
        0,
        [0.80, 1.0]
      );
    }

    // Glowing crimson chest moderation status bar
    addOnce(
      b.accent,
      SCULPT.wedge(0.32, 0.065, 0.032),
      pal.accent,
      0,
      K.hipY + 0.62,
      0.278,
      1,
      1,
      1,
      0,
      0,
      0,
      [0.95, 1.0]
    );

    return true;
  },

  // Headset Visor Dome Head
  buildHead(b, ctx) {
    const { K, pal, lite } = ctx;
    const hy = K.headY;

    // Armored sentinel sensor dome helmet + lower chin bezel
    addOnce(
      b.matte,
      SCULPT.dome(0.265, 6),
      pal.matte,
      0,
      hy - 0.04,
      0,
      1.04,
      1.08,
      1.04,
      0,
      0,
      0,
      [0.78, 1.0]
    );
    addOnce(
      b.matte,
      SCULPT.taperCyl(0.26, 0.20, 0.11, lite ? 5 : 6),
      0x2c333f,
      0,
      hy - 0.09,
      0,
      1,
      1,
      1,
      0,
      0,
      0,
      [0.74, 0.96]
    );

    // Glowing crimson moderator visor slit
    addOnce(
      b.accent,
      SCULPT.wedge(0.28, 0.052, 0.045),
      pal.accent,
      0,
      hy + 0.03,
      0.275,
      1,
      1,
      1,
      0,
      0,
      0,
      [0.95, 1.0]
    );

    // Oversized moderator headset earcups
    const cup = SCULPT.taperCyl(0.105, 0.105, 0.085, 5);
    addPart(b.matte, cup, 0x2c333f, 0.285, hy + 0.02, 0, 1, 1, 1, 0, 0, HALF_PI, [0.78, 1.0]);
    addPart(b.matte, cup, 0x2c333f, -0.285, hy + 0.02, 0, 1, 1, 1, 0, 0, HALF_PI, [0.78, 1.0]);
    cup.dispose();

    if (!lite) {
      // Steel headband yoke + boom mic
      addOnce(
        b.metal,
        SCULPT.torus(0.295, 0.024, 6),
        pal.metal,
        0,
        hy + 0.05,
        -0.01,
        1.0,
        1.04,
        0.78,
        0,
        0,
        0,
        [0.88, 1.0]
      );
      addOnce(
        b.metal,
        SCULPT.taperCyl(0.012, 0.014, 0.22, 5),
        pal.metal,
        0.22,
        hy - 0.06,
        0.16,
        1,
        1,
        1,
        1.25,
        0,
        0.48,
        [0.86, 1.0]
      );
    }

    return true;
  },

  buildSecondary(sec, ctx) {
    const { pal, lite } = ctx;

    // Armored Moderator Sentinel Hover-Sled (chassisBase, zero humanoid legs)
    addOnce(
      sec.chassisBase.matte,
      SCULPT.taperCyl(0.32, 0.48, 0.26, lite ? 5 : 6),
      pal.matte,
      0,
      0.34,
      0,
      1.06,
      1,
      1.14,
      0,
      0,
      0,
      [0.74, 1.0]
    );
    // Heavy machined steel front bumper rail
    addOnce(
      sec.chassisBase.metal,
      lite ? SCULPT.wedge(0.70, 0.11, 0.16) : SCULPT.bevelBox(0.70, 0.11, 0.16, 0.024),
      pal.metal,
      0,
      0.28,
      0.36,
      1,
      1,
      1,
      0,
      0,
      0,
      [0.84, 1.0]
    );
    // Glowing crimson underside hover thruster ring
    addOnce(
      sec.chassisBase.accent,
      lite ? SCULPT.taperCyl(0.34, 0.24, 0.09, 6) : SCULPT.torus(0.35, 0.052, 6),
      pal.accent,
      0,
      0.14,
      0,
      1.04,
      1.12,
      1,
      lite ? 0 : HALF_PI,
      0,
      0,
      [0.95, 1.0]
    );
    if (!lite) {
      const pod = SCULPT.wedge(0.14, 0.16, 0.46);
      addPart(sec.chassisBase.matte, pod, pal.trim, 0.48, 0.30, -0.02, 1, 1, 1, 0, 0, -0.18, [0.74, 0.96]);
      addPart(sec.chassisBase.matte, pod, pal.trim, -0.48, 0.30, -0.02, 1, 1, 1, 0, 0, 0.18, [0.74, 0.96]);
      pod.dispose();
    }

    // Dorsal heatsink pack + cantilevered left-shoulder "READ RULES" holo-plate (packRig)
    if (!lite) {
      addOnce(
        sec.packRig.metal,
        SCULPT.wedge(0.40, 0.36, 0.16),
        pal.metal,
        0,
        -0.02,
        -0.08,
        1,
        1,
        1,
        0,
        0,
        0,
        [0.80, 1.0]
      );
      addOnce(
        sec.packRig.metal,
        SCULPT.taperCyl(0.018, 0.022, 0.24, 5),
        pal.metal,
        0.34,
        0.24,
        0.06,
        1,
        1,
        1,
        0,
        0,
        -0.32,
        [0.86, 1.0]
      );
    }
    addOnce(
      sec.packRig.accent,
      SCULPT.wedge(0.28, 0.16, 0.026),
      0xffb347,
      0.42,
      0.38,
      0.10,
      1,
      1,
      1,
      -0.12,
      -0.24,
      0,
      [0.95, 1.0]
    );

    return true;
  },

  // Primary hand_r: Towering Crimson Ban-Hammer
  buildWeaponR(b, ctx) {
    const { pal, lite } = ctx;

    // Heavy machined steel shaft along +Y (projects +Z under handslot.r)
    addOnce(
      b.metal,
      SCULPT.taperCyl(0.034, 0.042, 0.78, lite ? 5 : 6),
      pal.metal,
      0,
      0.34,
      0,
      1,
      1,
      1,
      0,
      0,
      0,
      [0.84, 1.0]
    );
    // Oversized chamfered machined-steel Ban-Hammer head
    addOnce(
      b.metal,
      lite ? SCULPT.wedge(0.38, 0.24, 0.26) : SCULPT.bevelBox(0.38, 0.24, 0.26, 0.036),
      pal.metal,
      0,
      0.68,
      0.02,
      1,
      1,
      1,
      0,
      0,
      0,
      [0.84, 1.0]
    );
    // Glowing crimson "BANNED" stamp face plate (aligned to weaponTipOffset [0, 0.78, 0.06])
    addOnce(
      b.accent,
      SCULPT.wedge(0.30, 0.16, 0.055),
      pal.accent,
      0,
      0.78,
      0.06,
      1,
      1,
      1,
      -0.25,
      0,
      0,
      [0.95, 1.0]
    );
  },

  // Off-hand hand_l: Holographic Mute / Rule-Shield
  buildWeaponL(b, ctx) {
    const { pal, lite } = ctx;

    // Hexagonal slate-cyan holographic Rule-Shield barrier disc
    addOnce(
      b.accent,
      SCULPT.taperCyl(0.24, 0.24, 0.026, 6),
      0x9fb4d0,
      0.02,
      0.18,
      0.08,
      1,
      1,
      1,
      HALF_PI,
      0,
      0,
      [0.92, 1.0]
    );
    // Glowing crimson Mute-Slash diagonal emblem across shield face
    addOnce(
      b.accent,
      SCULPT.wedge(0.34, 0.048, 0.038),
      pal.accent,
      0.02,
      0.18,
      0.095,
      1,
      1,
      1,
      0,
      0,
      0.72,
      [0.95, 1.0]
    );
    if (!lite) {
      addOnce(
        b.metal,
        SCULPT.taperCyl(0.055, 0.042, 0.10, 5),
        pal.metal,
        0,
        0.06,
        0.02,
        1,
        1,
        1,
        0,
        0,
        0,
        [0.86, 1.0]
      );
    }
  },
};

export function registerBatch4Champions() {
  if (_registered) return;
  _registered = true;
  registerChampionProfile('lex', LEX_PROFILE);
  registerChampionProfile('closer', CLOSER_PROFILE);
  registerChampionProfile('growth', GROWTH_PROFILE);
  registerChampionProfile('wire', WIRE_PROFILE);
  registerChampionProfile('indie', INDIE_PROFILE);
  registerChampionProfile('mod', MOD_PROFILE);
}

registerBatch4Champions();
