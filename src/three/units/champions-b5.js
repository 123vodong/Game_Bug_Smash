// units/champions-b5.js - Batch 5 bespoke non-boxy 3D champion visual profiles
// (ledger, roadmap, recruiter, arch, cloudy, router) for ProcRig.
// Author: Duke Nguyen (duc.nguyen@onethesis.com)

import { registerChampionProfile, SCULPT, addPart } from './proc-archetypes.js';

const PI = Math.PI;
const HALF_PI = PI * 0.5;
const DARK_INK = 0x161b24;
const CHARCOAL = 0x1e242c;
const CRISP_WHITE = 0xeef2ec;
const PAPER_CREAM = 0xf5f2e6;

function withGeo(geo, fn) {
  try {
    fn(geo);
  } finally {
    geo.dispose();
  }
}

function put(bucket, geo, color, x = 0, y = 0, z = 0, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0, ao = [0.74, 1.0]) {
  try {
    addPart(bucket, geo, color, x, y, z, sx, sy, sz, rx, ry, rz, ao);
  } finally {
    geo.dispose();
  }
}

// Sculpted non-boxy humanoid head base (56 tris LOD0, 30 tris lite)
function buildHeadBase(b, ctx, widthMul = 1.0, heightMul = 1.0) {
  const { K, pal, lite } = ctx;
  const segs = lite ? 5 : 6;
  const hy = K.headY;
  const rx = 0.205 * widthMul;
  const ry = 0.215 * heightMul;

  put(
    b.matte,
    SCULPT.lathe([
      [0.002, -ry * 0.94],
      [rx * 0.88, -ry * 0.42],
      [rx * 1.02, ry * 0.34],
      [0.002, ry * 1.02],
    ], segs),
    pal.skin,
    0, hy, 0,
    1, 1, 0.95,
    0, 0, 0,
    [0.78, 1.0]
  );

  if (!lite) {
    put(
      b.matte,
      SCULPT.taperCyl(0.082 * widthMul, 0.102 * widthMul, 0.14, 5),
      pal.skin,
      0, 0.03, 0,
      1, 1, 1,
      0, 0, 0,
      [0.72, 0.94]
    );
  }
}

// Sculpted hair cap (42 tris LOD0, 20 tris lite)
function buildHairCap(b, ctx, r, hy, yOff = 0.055, zOff = -0.02, sx = 1.0, sy = 0.90, sz = 1.04) {
  const { pal, lite } = ctx;
  if (lite) {
    put(b.matte, SCULPT.taperCyl(r * 0.56, r * 1.04, r * 0.72, 5), pal.hair, 0, hy + yOff + r * 0.28, zOff, sx, sy, sz, -0.14, 0, 0, [0.76, 1.0]);
  } else {
    put(b.matte, SCULPT.dome(r, 6), pal.hair, 0, hy + yOff, zOff, sx, sy, sz, -0.14, 0, 0, [0.76, 1.0]);
  }
}

// ============================================================================
// 1. LEDGER - The Accountant (A1_BULWARK)
// ============================================================================
function buildLedgerMaul(b, ctx, overdraft) {
  const { pal, lite } = ctx;
  const accentHex = overdraft ? 0xff533c : pal.accent;
  const bodyHex = overdraft ? 0x3b1f22 : 0x263432;

  // Reinforced ledger-rod grip
  put(b.metal, SCULPT.taperCyl(0.034, 0.040, 0.56, 5), 0x4b5560, 0, 0.18, 0, 1, 1, 1, 0, 0, 0, [0.74, 0.98]);

  // Stepped vintage mechanical adding-machine housing head
  if (lite) {
    put(b.matte, SCULPT.wedge(0.30, 0.30, 0.24), bodyHex, 0, 0.52, 0.02, 1, 1, 1, 0.14, 0, 0, [0.74, 1.0]);
  } else {
    put(b.matte, SCULPT.bevelBox(0.30, 0.28, 0.24, 0.04), bodyHex, 0, 0.52, 0.02, 1, 1, 1, 0.14, 0, 0, [0.74, 1.0]);
    // Tilted brushed-steel keybank slope
    put(b.metal, SCULPT.wedge(0.24, 0.17, 0.08), 0xaeb8c4, 0, 0.49, 0.14, 1, 1, 1, -0.35, 0, 0, [0.82, 1.0]);
    // Curled receipt paper-roll ribbon trailing from platen
    put(b.matte, SCULPT.wedge(0.15, 0.22, 0.025), PAPER_CREAM, 0, 0.76, -0.06, 1, 1, 1, -0.38, 0, 0, [0.88, 1.0]);
  }

  // Brass platen impact roller across top of maul
  put(b.metal, SCULPT.taperCyl(0.062, 0.062, 0.36, 5), pal.metal, 0, 0.67, 0.01, 1, 1, 1, 0, 0, HALF_PI, [0.82, 1.0]);

  // Digital numeric LED readout strip (solvent emerald / overdraft red-ink)
  put(b.accent, SCULPT.wedge(0.22, 0.055, 0.04), accentHex, 0, 0.60, 0.14, 1, 1, 1, 0, 0, 0, [0.95, 1.0]);
}

function buildLedgerVaultShield(b, ctx, overdraft) {
  const { pal, lite } = ctx;
  const segs = lite ? 5 : 6;
  const accentHex = overdraft ? 0xff533c : pal.accent;
  const dialSpin = overdraft ? PI * 0.25 : 0;

  // Armored brass-rimmed audit-vault shield door
  if (lite) {
    put(b.matte, SCULPT.wedge(0.52, 0.64, 0.11), 0x1a382c, -0.02, 0.22, 0.05, 1, 1, 1, 0, 0, 0, [0.74, 1.0]);
  } else {
    put(b.matte, SCULPT.bevelBox(0.50, 0.64, 0.11, 0.06), 0x1a382c, -0.02, 0.22, 0.05, 1, 1, 1, 0, 0, 0, [0.74, 1.0]);
    put(b.metal, SCULPT.wedge(0.54, 0.075, 0.13), pal.metal, -0.02, 0.51, 0.05, 1, 1, 1, 0, 0, 0, [0.84, 1.0]);
    put(b.metal, SCULPT.wedge(0.036, 0.20, 0.032), 0xaeb8c4, -0.02, 0.19, 0.145, 1, 1, 1, 0, 0, dialSpin, [0.88, 1.0]);
  }

  // Central burnished brass vault combination dial
  put(b.metal, SCULPT.taperCyl(0.13, 0.145, 0.06, segs), pal.metal, -0.02, 0.19, 0.11, 1, 1, 1, HALF_PI, 0, 0, [0.84, 1.0]);

  // Upper Budget Meter LED bar
  put(b.accent, SCULPT.wedge(0.36, 0.065, 0.04), accentHex, -0.02, 0.41, 0.115, 1, 1, 1, 0, 0, 0, [0.95, 1.0]);
}

const LEDGER_PROFILE = {
  archetype: 'A1_BULWARK',
  scale: [1.12, 1.16],
  locomotionMode: 'biped',
  attackFamily: 'MELEE_SLAM',
  fidget: 'wrench',
  castMap: { Q: 'cast_sweep', W: 'STANCE_SWAP', E: 'cast_channel', R: 'cast_slam' },
  palette: {
    matte: 0x2e7d5b,
    metal: 0xf4e04d,
    accent: 0x2ecc71,
    skin: 0xe6bc98,
    hair: 0x22262c,
    trim: 0x163a2a,
    emissiveIdle: 0.72,
    emissiveCast: 2.0,
  },
  weaponTipOffset: [0, 0.72, 0.06],

  buildTorso(b, ctx) {
    const { K, pal, lite } = ctx;
    const segs = lite ? 5 : 6;
    const hT = K.neckY - K.hipY;

    // Tapered charcoal trousers waist + broad emerald pinstripe banker waistcoat
    put(b.matte, SCULPT.taperCyl(K.shW * 0.34, K.waistW * 0.44, hT * 0.46, segs), CHARCOAL, 0, K.hipY + hT * 0.23, 0, 1.14, 1, 0.80, 0, 0, 0, [0.72, 0.96]);
    put(b.matte, SCULPT.bevelBox(K.shW * 0.72, hT * 0.56, 0.50, 0.08), pal.matte, 0, K.shY - 0.14, 0.02, 1, 1, 1, 0, 0, 0, [0.76, 1.0]);

    // Crisp off-white V-collar shirt insert
    put(b.matte, SCULPT.wedge(0.28, 0.32, 0.06), CRISP_WHITE, 0, K.shY + 0.02, 0.25, 1, 1, 1, 0, 0, PI, [0.88, 1.0]);

    // Sculpted banker shoulder pauldrons
    withGeo(SCULPT.taperCyl(0.14, 0.25, 0.16, lite ? 5 : 6), (p) => {
      addPart(b.matte, p, pal.matte, K.shX * 0.80, K.shY + 0.06, 0, 1.06, 1, 0.96, 0, 0, -0.24, [0.78, 1.0]);
      addPart(b.matte, p, pal.matte, -K.shX * 0.80, K.shY + 0.06, 0, 1.06, 1, 0.96, 0, 0, 0.24, [0.78, 1.0]);
    });
    if (!lite) {
      // Pinstripe waistcoat ribs + brass pocket-watch fob chain
      withGeo(SCULPT.wedge(0.030, 0.44, 0.03), (stripe) => {
        addPart(b.matte, stripe, pal.trim, -0.24, K.shY - 0.16, 0.265, 1, 1, 1, 0, 0, 0, [0.78, 1.0]);
        addPart(b.matte, stripe, pal.trim, 0.24, K.shY - 0.16, 0.265, 1, 1, 1, 0, 0, 0, [0.78, 1.0]);
      });
      put(b.metal, SCULPT.wedge(0.24, 0.045, 0.035), pal.metal, 0.14, K.hipY + 0.28, 0.275, 1, 1, 1, 0, 0, -0.26, [0.86, 1.0]);
    }
    return true;
  },

  buildHead(b, ctx) {
    const { K, pal, lite } = ctx;
    const hy = K.headY;

    buildHeadBase(b, ctx, 1.12, 1.0);
    buildHairCap(b, ctx, 0.245, hy, 0.055, -0.02, 1.0, 0.88, 1.02);

    // Visor brow headband + brass trim
    if (!lite) {
      put(b.metal, SCULPT.wedge(0.36, 0.038, 0.08), pal.metal, 0, hy + 0.098, 0.22, 1, 1, 1, 0.18, 0, 0, [0.86, 1.0]);
    }

    // Iconic wide translucent emerald accountant eyeshade visor projecting forward
    put(b.accent, SCULPT.wedge(0.44, 0.24, 0.036), pal.accent, 0, hy + 0.068, 0.33, 1, 1, 1, 1.24, 0, 0, [0.92, 1.0]);
    return true;
  },

  buildSecondary(sec, ctx) {
    const { pal, lite } = ctx;
    const segs = lite ? 5 : 6;

    // Dorsal locked ledger-binder housing + oversized white paper receipt-roll pack
    put(sec.packRig.matte, SCULPT.wedge(0.56, 0.34, 0.26), pal.trim, 0, 0.0, -0.10, 1, 1, 1, 0, 0, 0, [0.74, 1.0]);
    put(sec.packRig.matte, SCULPT.taperCyl(0.11, 0.11, 0.36, segs), PAPER_CREAM, 0.04, 0.28, -0.10, 1, 1, 1, 0, 0, HALF_PI, [0.84, 1.0]);
    put(sec.packRig.matte, SCULPT.wedge(0.18, 0.44, 0.025), PAPER_CREAM, -0.16, 0.06, -0.24, 1, 1, 1, 0.18, 0, 0.12, [0.84, 1.0]);

    if (!lite) {
      put(sec.packRig.metal, SCULPT.taperCyl(0.045, 0.045, 0.41, 5), pal.metal, 0.04, 0.28, -0.10, 1, 1, 1, 0, 0, HALF_PI, [0.86, 1.0]);
      put(sec.packRig.metal, SCULPT.wedge(0.11, 0.22, 0.06), pal.metal, 0.22, -0.02, -0.23, 1, 1, 1, 0, 0, 0, [0.86, 1.0]);
    }
    return true;
  },

  buildWeaponR(b, ctx) {
    buildLedgerMaul(b, ctx, false);
  },

  buildWeaponL(b, ctx) {
    buildLedgerVaultShield(b, ctx, false);
  },

  buildStances: {
    solvent: {
      accentColor: 0x2ecc71,
      emissiveIdle: 0.72,
      weaponTipOffset: [0, 0.72, 0.06],
    },
    overdraft: {
      accentColor: 0xff533c,
      emissiveIdle: 0.84,
      weaponTipOffset: [0, 0.72, 0.06],
      weaponR(b, ctx) {
        buildLedgerMaul(b, ctx, true);
      },
      weaponL(b, ctx) {
        buildLedgerVaultShield(b, ctx, true);
      },
    },
  },
};

// ============================================================================
// 2. ROADMAP - The Product Manager (A1_BULWARK)
// ============================================================================
function buildRoadmapCleaver(b, ctx, charging) {
  const { pal, lite } = ctx;
  const segs = lite ? 5 : 6;
  const ry = charging ? HALF_PI : 0;
  const rz = charging ? 0.35 : 0;

  // Brushed-aluminum pole haft
  put(b.metal, SCULPT.taperCyl(0.032, 0.038, 0.44, segs), pal.metal, 0, 0.14, 0, 1, 1, 1, 0, ry, rz, [0.76, 1.0]);

  // Colossal Gantt-chart whiteboard cleaver blade
  if (lite) {
    put(b.matte, SCULPT.wedge(0.58, 0.68, 0.075), 0xe8eef5, 0.02, 0.62, 0.03, 1, 1, 1, 0, ry, rz, [0.80, 1.0]);
  } else {
    put(b.matte, SCULPT.bevelBox(0.56, 0.66, 0.075, 0.028), 0xe8eef5, 0.02, 0.62, 0.03, 1, 1, 1, 0, ry, rz, [0.80, 1.0]);
    // Brushed-aluminum frame rails + stepped cobalt Gantt progress bars
    withGeo(SCULPT.wedge(0.055, 0.68, 0.09), (rail) => {
      addPart(b.metal, rail, pal.metal, -0.26, 0.62, 0.03, 1, 1, 1, 0, ry, rz, [0.84, 1.0]);
      addPart(b.metal, rail, pal.metal, 0.30, 0.62, 0.03, 1, 1, 1, 0, ry, rz, [0.84, 1.0]);
    });
    put(b.matte, SCULPT.wedge(0.28, 0.07, 0.03), pal.matte, -0.06, 0.76, 0.075, 1, 1, 1, 0, ry, rz, [0.88, 1.0]);
    put(b.accent, SCULPT.wedge(0.13, 0.13, 0.025), 0xff8a65, 0.33, 0.72, 0.05, 1, 1, 1, 0, ry, rz - 0.18, [0.92, 1.0]);
  }

  // Glowing crimson vertical "DEADLINE" chevron bar + protruding neon yellow sticky tab
  put(b.accent, SCULPT.wedge(0.055, 0.62, 0.035), 0xff5252, 0.12, 0.62, 0.082, 1, 1, 1, 0, ry, rz, [0.95, 1.0]);
  put(b.accent, SCULPT.wedge(0.15, 0.15, 0.025), pal.accent, -0.30, 0.80, 0.05, 1, 1, 1, 0, ry, rz + 0.22, [0.92, 1.0]);
}

const ROADMAP_PROFILE = {
  archetype: 'A1_BULWARK',
  scale: [1.14, 1.14],
  locomotionMode: 'biped',
  attackFamily: 'MELEE_SLAM',
  fidget: 'watch',
  castMap: { Q: 'cast_thrust', W: 'cast_slam', E: 'cast_dash', R: 'cast_slam' },
  palette: {
    matte: 0x3f8cff,
    metal: 0xc4ced8,
    accent: 0xfff368,
    skin: 0xf1c9a5,
    hair: 0x2c2420,
    trim: 0x1d2533,
    emissiveIdle: 0.75,
    emissiveCast: 2.1,
  },
  weaponTipOffset: [0, 0.92, 0.05],

  buildTorso(b, ctx) {
    const { K, pal, lite } = ctx;
    const segs = lite ? 5 : 6;
    const hT = K.neckY - K.hipY;

    // Broad cobalt PM dress-shirt torso + slate tactical waist
    put(b.matte, SCULPT.taperCyl(K.shW * 0.34, K.waistW * 0.43, hT * 0.46, segs), 0x323a46, 0, K.hipY + hT * 0.23, 0, 1.12, 1, 0.80, 0, 0, 0, [0.72, 0.96]);
    if (lite) {
      put(b.matte, SCULPT.wedge(K.shW * 0.74, hT * 0.56, 0.48), pal.matte, 0, K.shY - 0.14, 0.02, 1, 1, 1, 0, 0, PI, [0.76, 1.0]);
    } else {
      put(b.matte, SCULPT.bevelBox(K.shW * 0.74, hT * 0.56, 0.48, 0.08), pal.matte, 0, K.shY - 0.14, 0.02, 1, 1, 1, 0, 0, 0, [0.76, 1.0]);
    }

    // Wide PM tactical X-harness straps across chest
    withGeo(SCULPT.wedge(0.11, 0.64, 0.52), (strap) => {
      addPart(b.matte, strap, pal.trim, 0, K.shY - 0.16, 0.02, 1, 1, 1, 0, 0, 0.58, [0.76, 1.0]);
      addPart(b.matte, strap, pal.trim, 0, K.shY - 0.16, 0.02, 1, 1, 1, 0, 0, -0.58, [0.76, 1.0]);
    });

    // Conference VIP lanyard status badge
    put(b.accent, SCULPT.wedge(0.14, 0.18, 0.04), pal.matte, 0, K.shY - 0.16, 0.29, 1, 1, 1, 0, 0, 0, [0.92, 1.0]);

    if (!lite) {
      withGeo(SCULPT.taperCyl(0.13, 0.22, 0.15, 6), (pad) => {
        addPart(b.metal, pad, pal.metal, K.shX * 0.80, K.shY + 0.06, 0, 1.04, 1, 0.94, 0, 0, -0.22, [0.80, 1.0]);
        addPart(b.metal, pad, pal.metal, -K.shX * 0.80, K.shY + 0.06, 0, 1.04, 1, 0.94, 0, 0, 0.22, [0.80, 1.0]);
      });
    }
    return true;
  },

  buildHead(b, ctx) {
    const { K, pal, lite } = ctx;
    const hy = K.headY;

    buildHeadBase(b, ctx, 1.08, 1.0);
    buildHairCap(b, ctx, 0.24, hy, 0.06, -0.02, 1.0, 0.92, 1.04);

    // Swept executive quiff hair crest
    put(b.matte, SCULPT.wedge(0.22, 0.15, 0.24), pal.hair, 0, hy + 0.19, 0.08, 1, 1, 1, 0.32, 0, 0, [0.82, 1.0]);

    // Wireless conference ear-hook on right ear (LOD0)
    if (!lite) {
      put(b.metal, SCULPT.taperCyl(0.014, 0.014, 0.16, 5), pal.metal, -0.22, hy + 0.01, 0.08, 1, 1, 1, 1.25, 0, 0, [0.86, 1.0]);
    }
    return true;
  },

  buildSecondary(sec, ctx) {
    const { pal, lite } = ctx;
    const segs = lite ? 5 : 6;

    // Diagonal rolled timeline-banner tube across upper back
    put(sec.packRig.matte, SCULPT.taperCyl(0.095, 0.095, 0.78, segs), 0xdce6f2, 0, 0.02, -0.12, 1, 1, 1, 0, 0, 0.48, [0.78, 1.0]);

    // Tall dorsal timeline milestone flag protruding above left shoulder
    put(sec.packRig.metal, SCULPT.taperCyl(0.018, 0.022, 0.78, 5), pal.metal, 0.22, 0.46, -0.12, 1, 1, 1, 0, 0, -0.20, [0.84, 1.0]);
    put(sec.packRig.matte, SCULPT.wedge(0.28, 0.18, 0.03), pal.matte, 0.40, 0.72, -0.12, 1, 1, 1, 0, 0, -HALF_PI - 0.15, [0.86, 1.0]);
    put(sec.packRig.accent, SCULPT.wedge(0.11, 0.11, 0.035), pal.accent, 0.30, 0.85, -0.12, 1, 1, 1, 0, 0, 0.78, [0.95, 1.0]);

    // Second sprint milestone flag & quiver housing (LOD0)
    if (!lite) {
      put(sec.packRig.matte, SCULPT.wedge(0.24, 0.34, 0.16), pal.trim, 0.14, 0.04, -0.12, 1, 1, 1, 0, 0, -0.12, [0.74, 0.98]);
      put(sec.packRig.metal, SCULPT.taperCyl(0.016, 0.020, 0.58, 5), pal.metal, 0.08, 0.38, -0.15, 1, 1, 1, -0.10, 0, -0.05, [0.84, 1.0]);
      put(sec.packRig.accent, SCULPT.wedge(0.22, 0.14, 0.028), pal.accent, 0.21, 0.58, -0.17, 1, 1, 1, -0.10, 0, -HALF_PI, [0.94, 1.0]);
    }
    return true;
  },

  buildWeaponR(b, ctx) {
    buildRoadmapCleaver(b, ctx, false);
  },

  buildWeaponL(b, ctx) {
    const { pal, lite } = ctx;
    // Neon yellow sticky-note milestone deck with curled glowing top note
    put(b.matte, SCULPT.wedge(0.25, 0.26, 0.10), pal.accent, 0, 0.12, 0.04, 1, 1, 1, 0, 0, 0, [0.84, 1.0]);
    put(b.accent, SCULPT.wedge(0.20, 0.16, 0.025), pal.accent, 0.04, 0.22, 0.11, 1, 1, 1, 0.42, 0.15, -0.20, [0.95, 1.0]);
    if (!lite) {
      put(b.metal, SCULPT.wedge(0.26, 0.07, 0.12), pal.trim, 0, 0.02, 0.04, 1, 1, 1, 0, 0, 0, [0.78, 1.0]);
    }
  },

  buildStances: {
    charge: {
      accentColor: 0xff5252,
      emissiveIdle: 0.84,
      weaponTipOffset: [0, 0.72, 0.06],
      weaponR(b, ctx) {
        buildRoadmapCleaver(b, ctx, true);
      },
    },
  },
};

// ============================================================================
// 3. RECRUITER - The Headhunter (A3_PHANTOM)
// ============================================================================
const RECRUITER_PROFILE = {
  archetype: 'A3_PHANTOM',
  scale: [1.00, 0.90],
  locomotionMode: 'biped',
  attackFamily: 'MELEE_JAB',
  fidget: 'blade',
  castMap: { Q: 'cast_thrust', W: 'cast_slam', E: 'cast_dash', R: 'cast_thrust' },
  palette: {
    matte: 0x222b3a,
    metal: 0x9aa6b5,
    accent: 0xe0447c,
    skin: 0xf4cfb2,
    hair: 0x161922,
    trim: 0xe0447c,
    emissiveIdle: 0.78,
    emissiveCast: 2.2,
  },
  weaponTipOffset: [0, 0.64, 0.04],

  buildTorso(b, ctx) {
    const { K, pal, lite } = ctx;
    const segs = lite ? 5 : 7;
    const hT = K.neckY - K.hipY;

    // Sleek hourglass-tapered midnight-charcoal stealth business suit
    put(
      b.matte,
      SCULPT.lathe([
        [K.waistW * 0.42, 0],
        [K.waistW * 0.46, hT * 0.30],
        [K.shW * 0.43, hT * 0.86],
        [K.shW * 0.24, hT * 1.0],
      ], segs),
      pal.matte,
      0, K.hipY, 0,
      1.0, 1.0, 0.64,
      0, 0, 0,
      [0.74, 1.0]
    );

    // High popped angular stealth collar with crimson inner lining
    put(b.matte, SCULPT.wedge(0.42, 0.25, 0.06), pal.matte, 0, K.neckY + 0.04, -0.15, 1, 1, 1, -0.22, 0, 0, [0.76, 1.0]);
    put(b.matte, SCULPT.wedge(0.36, 0.22, 0.03), pal.trim, 0, K.neckY + 0.04, -0.115, 1, 1, 1, -0.22, 0, 0, [0.88, 1.0]);

    if (!lite) {
      withGeo(SCULPT.wedge(0.10, 0.36, 0.035), (lapel) => {
        addPart(b.matte, lapel, pal.trim, 0.085, K.shY - 0.12, 0.195, 1, 1, 1, 0, 0, -0.24, [0.86, 1.0]);
        addPart(b.matte, lapel, pal.trim, -0.085, K.shY - 0.12, 0.195, 1, 1, 1, 0, 0, 0.24, [0.86, 1.0]);
      });
    }
    return true;
  },

  buildHead(b, ctx) {
    const { K, pal, lite } = ctx;
    const hy = K.headY;

    buildHeadBase(b, ctx, 0.94, 1.0);
    buildHairCap(b, ctx, 0.215, hy, 0.04, -0.025, 1.0, 0.94, 1.08);

    // Sharp asymmetric swept-back executive bob + wireless comms earpiece
    if (!lite) {
      put(b.matte, SCULPT.wedge(0.16, 0.24, 0.14), pal.hair, 0.12, hy - 0.02, -0.04, 1, 1, 1, 0.10, 0.15, -0.26, [0.74, 0.96]);
    }
    put(b.metal, SCULPT.taperCyl(0.016, 0.020, 0.15, 5), pal.metal, -0.195, hy - 0.01, 0.07, 1, 1, 1, 1.32, 0, -0.10, [0.86, 1.0]);
    put(b.accent, SCULPT.wedge(0.042, 0.042, 0.042), pal.accent, -0.175, hy - 0.03, 0.16, 1, 1, 1, 0, 0, 0.78, [0.95, 1.0]);
    return true;
  },

  buildSecondary(sec, ctx) {
    const { pal, lite } = ctx;

    // Split crimson-lined stealth coat tails (`coatL` / `coatR`)
    withGeo(SCULPT.wedge(0.22, 0.86, 0.045), (shell) => {
      addPart(sec.coatL.matte, shell, pal.matte, 0.06, -0.44, -0.06, 1, 1, 1, 0.20, 0.16, 0.12, [0.72, 1.0]);
      addPart(sec.coatR.matte, shell, pal.matte, -0.06, -0.44, -0.06, 1, 1, 1, 0.20, -0.16, -0.12, [0.72, 1.0]);
    });
    if (!lite) {
      withGeo(SCULPT.wedge(0.18, 0.78, 0.026), (lining) => {
        addPart(sec.coatL.matte, lining, pal.trim, 0.055, -0.43, -0.025, 1, 1, 1, 0.20, 0.16, 0.12, [0.88, 1.0]);
        addPart(sec.coatR.matte, lining, pal.trim, -0.055, -0.43, -0.025, 1, 1, 1, 0.20, -0.16, -0.12, [0.88, 1.0]);
      });
      withGeo(SCULPT.wedge(0.15, 0.055, 0.032), (hem) => {
        addPart(sec.coatL.accent, hem, pal.accent, 0.09, -0.82, -0.14, 1, 1, 1, 0.20, 0.16, 0.12, [0.95, 1.0]);
        addPart(sec.coatR.accent, hem, pal.accent, -0.09, -0.82, -0.14, 1, 1, 1, 0.20, -0.16, -0.12, [0.95, 1.0]);
      });
    }

    // Orbiting fanned glowing CV/offer cards (`orbitFocus`)
    put(sec.orbitFocus.matte, SCULPT.wedge(0.14, 0.21, 0.018), 0xf8eef2, 0.04, 0.02, 0, 1, 1, 1, 0.18, 0.35, -0.24, [0.90, 1.0]);
    put(sec.orbitFocus.accent, SCULPT.wedge(0.11, 0.048, 0.024), pal.accent, 0.05, 0.08, 0.01, 1, 1, 1, 0.18, 0.35, -0.24, [0.95, 1.0]);
    if (!lite) {
      put(sec.orbitFocus.matte, SCULPT.wedge(0.13, 0.19, 0.018), 0xf8eef2, -0.08, -0.03, -0.04, 1, 1, 1, -0.15, -0.40, 0.30, [0.90, 1.0]);
      put(sec.orbitFocus.accent, SCULPT.wedge(0.10, 0.042, 0.024), 0xff9f67, -0.09, 0.03, -0.03, 1, 1, 1, -0.15, -0.40, 0.30, [0.95, 1.0]);
    }
    return true;
  },

  buildWeaponR(b, ctx) {
    const { pal, lite } = ctx;
    // Razor obsidian Executive Attache-Blade
    if (!lite) {
      put(b.metal, SCULPT.taperCyl(0.026, 0.028, 0.18, 5), pal.metal, 0, 0.02, 0, 1, 1, 1, 0, 0, 0, [0.80, 1.0]);
    }
    put(b.matte, SCULPT.wedge(0.11, 0.44, 0.18), DARK_INK, 0, 0.28, 0.03, 1, 1, 1, 0, 0, 0, [0.74, 1.0]);
    put(b.metal, SCULPT.wedge(0.05, 0.56, 0.14), 0xc8d2dc, 0, 0.42, 0.09, 1, 1, 1, 0.08, 0, 0, [0.86, 1.0]);
    put(b.accent, SCULPT.wedge(0.028, 0.44, 0.04), pal.accent, 0, 0.38, 0.14, 1, 1, 1, 0.08, 0, 0, [0.95, 1.0]);
  },

  buildWeaponL(b, ctx) {
    const { pal, lite } = ctx;
    // Fanning glowing CV/offer cards splayed from left gloved hand
    const angles = lite ? [-0.26, 0.26] : [-0.38, 0.0, 0.38];
    withGeo(SCULPT.wedge(0.15, 0.26, 0.018), (card) => {
      withGeo(SCULPT.wedge(0.11, 0.05, 0.024), (seal) => {
        for (let i = 0; i < angles.length; i++) {
          const a = angles[i];
          const ox = Math.sin(a) * 0.11;
          const oy = 0.16 + Math.cos(a) * 0.04;
          const oz = 0.04 + i * 0.012;
          addPart(b.matte, card, 0xf8eef2, ox, oy, oz, 1, 1, 1, 0, 0, -a, [0.88, 1.0]);
          if (!lite || i === 0) {
            addPart(b.accent, seal, pal.accent, ox * 1.15, oy + 0.07, oz + 0.01, 1, 1, 1, 0, 0, -a, [0.95, 1.0]);
          }
        }
      });
    });
  },
};

// ============================================================================
// 4. ARCH - The Software Architect (A4_COAT_MAGE)
// ============================================================================
function buildArchCoatAndOrbit(sec, ctx, inFlight) {
  const { pal, lite } = ctx;
  const segs = lite ? 6 : 7;
  const accentHex = inFlight ? 0xc6b3ff : pal.accent;
  const flareZ = inFlight ? 0.52 : 0.10;
  const flareX = inFlight ? 0.18 : 0.05;
  const liftY = inFlight ? -0.26 : -0.36;

  // Sweeping slate architectural overcoat skirts (`coatL` / `coatR`)
  withGeo(SCULPT.wedge(0.36, 0.74, 0.065), (skirt) => {
    addPart(sec.coatL.matte, skirt, pal.matte, flareX, liftY, -0.02, 1, 1, 1.08, 0.08, 0.26, flareZ, [0.72, 0.98]);
    addPart(sec.coatR.matte, skirt, pal.matte, -flareX, liftY, -0.02, 1, 1, 1.08, 0.08, -0.26, -flareZ, [0.72, 0.98]);
  });

  if (inFlight || !lite) {
    withGeo(SCULPT.wedge(0.20, 0.44, 0.028), (rib) => {
      addPart(sec.coatL.accent, rib, accentHex, flareX * 0.9, liftY - 0.04, 0.02, 1, 1, 1, 0.08, 0.26, flareZ, [0.92, 1.0]);
      addPart(sec.coatR.accent, rib, accentHex, -flareX * 0.9, liftY - 0.04, 0.02, 1, 1, 1, 0.08, -0.26, -flareZ, [0.92, 1.0]);
    });
  }

  // Orbiting concentric system-diagram rings (`orbitFocus`)
  const outerRx = inFlight ? HALF_PI : 0.55;
  const outerRy = inFlight ? 0.0 : 0.35;
  put(sec.orbitFocus.metal, SCULPT.torus(0.20, 0.018, segs), 0xc4ced8, 0, 0, 0, 1, 1, 1, outerRx, outerRy, 0, [0.84, 1.0]);

  if (!lite) {
    put(sec.orbitFocus.accent, SCULPT.torus(0.125, 0.016, 6), accentHex, 0, 0, 0, 1, 1, 1, outerRx + 0.75, -0.45, 0.30, [0.95, 1.0]);
    withGeo(SCULPT.wedge(0.065, 0.075, 0.045), (node) => {
      addPart(sec.orbitFocus.accent, node, accentHex, 0.20, 0.02, 0, 1, 1, 1, 0, 0, 0.78, [0.95, 1.0]);
      addPart(sec.orbitFocus.accent, node, 0xe8e8ff, -0.18, -0.03, 0.04, 1, 1, 1, 0, 0, 0.78, [0.95, 1.0]);
    });
  } else {
    put(sec.orbitFocus.accent, SCULPT.wedge(0.07, 0.08, 0.045), accentHex, 0.19, 0.02, 0, 1, 1, 1, 0, 0, 0.78, [0.95, 1.0]);
  }
}

const ARCH_PROFILE = {
  archetype: 'A4_COAT_MAGE',
  scale: [1.12, 0.96],
  locomotionMode: 'biped',
  attackFamily: 'RANGED_WAND_CAST',
  fidget: 'stylus',
  castMap: { Q: 'cast_slam', W: 'cast_thrust', E: 'cast_channel', R: 'STANCE_SWAP' },
  palette: {
    matte: 0x2c2448,
    metal: 0x8a6cff,
    accent: 0x8a6cff,
    skin: 0xe8c4a4,
    hair: 0xb8c0d4,
    trim: 0xe8e8ff,
    emissiveIdle: 0.80,
    emissiveCast: 2.3,
  },
  weaponTipOffset: [0, 0.88, 0.05],

  buildTorso(b, ctx) {
    const { K, pal, lite } = ctx;
    const segs = lite ? 5 : 7;
    const hT = K.neckY - K.hipY;

    // Tall slender tapered slate-indigo architect overcoat bodice
    put(
      b.matte,
      SCULPT.lathe([
        [K.waistW * 0.44, 0],
        [K.waistW * 0.48, hT * 0.28],
        [K.shW * 0.44, hT * 0.88],
        [K.shW * 0.25, hT * 1.0],
      ], segs),
      pal.matte,
      0, K.hipY, 0,
      1.0, 1.0, 0.70,
      0, 0, 0,
      [0.74, 1.0]
    );

    // Draped silver-gray architectural scarf collar & hanging front tail
    put(b.matte, SCULPT.taperCyl(0.22, 0.25, 0.10, segs), pal.trim, 0, K.neckY - 0.05, 0.01, 1.04, 1, 0.88, 0, 0, 0, [0.84, 1.0]);
    put(b.matte, SCULPT.wedge(0.14, 0.46, 0.045), pal.trim, 0.08, K.shY - 0.14, 0.21, 1, 1, 1, 0.06, 0, -0.08, [0.84, 1.0]);

    if (!lite) {
      withGeo(SCULPT.wedge(0.11, 0.42, 0.04), (lapel) => {
        addPart(b.matte, lapel, 0x3f3466, 0.12, K.shY - 0.14, 0.19, 1, 1, 1, 0, 0, -0.22, [0.80, 1.0]);
        addPart(b.matte, lapel, 0x3f3466, -0.12, K.shY - 0.14, 0.19, 1, 1, 1, 0, 0, 0.22, [0.80, 1.0]);
      });
      put(b.metal, SCULPT.taperCyl(K.waistW * 0.47, K.waistW * 0.48, 0.07, 6), 0xc4ced8, 0, K.hipY + 0.12, 0, 1.02, 1, 0.74, 0, 0, 0, [0.80, 1.0]);
    }
    return true;
  },

  buildHead(b, ctx) {
    const { K, pal, lite } = ctx;
    const hy = K.headY;

    buildHeadBase(b, ctx, 0.98, 1.06);
    buildHairCap(b, ctx, 0.22, hy, 0.055, -0.02, 1.0, 0.92, 1.04);

    // Wire-frame architectural spectacles (twin geometric rims + bridge)
    if (lite) {
      put(b.metal, SCULPT.wedge(0.28, 0.065, 0.028), 0xd4dce6, 0, hy + 0.025, 0.20, 1, 1, 1, 0, 0, 0, [0.88, 1.0]);
    } else {
      withGeo(SCULPT.torus(0.060, 0.010, 6), (rim) => {
        addPart(b.metal, rim, 0xd4dce6, -0.082, hy + 0.025, 0.198, 1.08, 0.92, 1, 0, 0.14, 0, [0.88, 1.0]);
        addPart(b.metal, rim, 0xd4dce6, 0.082, hy + 0.025, 0.198, 1.08, 0.92, 1, 0, -0.14, 0, [0.88, 1.0]);
      });
      put(b.metal, SCULPT.taperCyl(0.008, 0.008, 0.05, 5), 0xd4dce6, 0, hy + 0.032, 0.205, 1, 1, 1, 0, 0, HALF_PI, [0.90, 1.0]);
    }
    return true;
  },

  buildSecondary(sec, ctx) {
    buildArchCoatAndOrbit(sec, ctx, false);
    return true;
  },

  buildWeaponR(b, ctx) {
    const { pal, lite } = ctx;
    const segs = lite ? 5 : 7;

    // Towering anodized violet-aluminum rolled blueprint-roll staff
    put(b.metal, SCULPT.taperCyl(0.062, 0.056, 0.92, segs), pal.metal, 0, 0.34, 0.02, 1, 1, 1, 0, 0, 0, [0.76, 1.0]);

    if (!lite) {
      put(b.metal, SCULPT.taperCyl(0.072, 0.072, 0.07, 6), 0xc4ced8, 0, 0.77, 0.02, 1, 1, 1, 0, 0, 0, [0.84, 1.0]);
    }

    // Protruding rolled white architectural blueprint scroll + ultraviolet emitter crown
    put(b.matte, SCULPT.taperCyl(0.052, 0.052, 0.12, segs), 0xd8dcff, 0, 0.84, 0.02, 1, 1, 1, 0, 0, 0, [0.88, 1.0]);
    put(b.accent, SCULPT.taperCyl(0.004, 0.068, 0.16, segs), pal.accent, 0, 0.93, 0.02, 1, 1, 1, 0, 0, 0, [0.95, 1.0]);
  },

  buildWeaponL(b, ctx) {
    const { pal, lite } = ctx;
    // Floating microservice-cube matrix hovering above open left palm
    put(b.accent, SCULPT.wedge(0.095, 0.095, 0.095), pal.accent, 0, 0.16, 0.08, 1, 1, 1, 0.65, 0.55, 0.45, [0.95, 1.0]);
    if (!lite) {
      put(b.metal, SCULPT.wedge(0.068, 0.068, 0.068), 0xc4ced8, -0.10, 0.24, 0.06, 1, 1, 1, -0.45, 0.75, 0.30, [0.88, 1.0]);
    }
  },

  buildStances: {
    base: {
      accentColor: 0x8a6cff,
      emissiveIdle: 0.80,
      weaponTipOffset: [0, 0.88, 0.05],
    },
    flight: {
      accentColor: 0xc6b3ff,
      emissiveIdle: 0.84,
      weaponTipOffset: [0, 0.88, 0.05],
      secondary(sec, ctx) {
        buildArchCoatAndOrbit(sec, ctx, true);
      },
    },
  },
};

// ============================================================================
// 5. CLOUDY - The Cloud Engineer (A7_CHASSIS_MECH, locomotionMode: 'hover')
// ============================================================================
function buildCloudyChassisAndWings(sec, ctx, isCore) {
  const { pal, lite } = ctx;
  const segs = lite ? 6 : 8;
  const accentHex = isCore ? 0x2a5bd7 : 0x3fc6ff;

  // White cloud-pod hover chassis floating cleanly above y = 0.00
  put(sec.chassisBase.matte, SCULPT.torus(0.36, 0.10, segs), pal.matte, 0, 0.26, 0, 1.04, 1.04, 0.92, HALF_PI, 0, 0, [0.78, 1.0]);
  if (!lite) {
    put(sec.chassisBase.matte, SCULPT.taperCyl(0.28, 0.34, 0.15, 6), pal.trim, 0, 0.20, 0, 1, 1, 1, 0, 0, 0, [0.72, 0.94]);
  }
  put(sec.chassisBase.accent, SCULPT.taperCyl(0.26, 0.14, 0.11, segs), accentHex, 0, 0.12, 0, 1, 1, 1, 0, 0, 0, [0.95, 1.0]);

  // Articulating folding cloud-node wings (`edge` tucked sleek vs `core` unfolded wide artillery span)
  const wingX = isCore ? 0.56 : 0.30;
  const wingY = isCore ? 0.16 : 0.04;
  const wingZ = isCore ? -0.04 : -0.16;
  const wingRy = isCore ? 0.98 : 0.26;
  const wingRz = isCore ? -0.58 : -0.18;
  const wingScaleY = isCore ? 1.24 : 0.92;

  withGeo(SCULPT.wedge(0.22, 0.56, 0.065), (blade) => {
    addPart(sec.packRig.matte, blade, pal.matte, wingX, wingY, wingZ, 1, wingScaleY, 1, -0.14, -wingRy, wingRz, [0.78, 1.0]);
    addPart(sec.packRig.matte, blade, pal.matte, -wingX, wingY, wingZ, 1, wingScaleY, 1, -0.14, wingRy, -wingRz, [0.78, 1.0]);
  });

  if (!lite) {
    put(sec.packRig.matte, SCULPT.wedge(0.28, 0.32, 0.15), pal.trim, 0, 0.0, -0.06, 1, 1, 1, 0, 0, 0, [0.74, 0.98]);
    withGeo(SCULPT.wedge(0.06, 0.40, 0.032), (strip) => {
      addPart(sec.packRig.accent, strip, accentHex, wingX * 1.06, wingY + 0.04, wingZ + 0.02, 1, wingScaleY, 1, -0.14, -wingRy, wingRz, [0.95, 1.0]);
      addPart(sec.packRig.accent, strip, accentHex, -wingX * 1.06, wingY + 0.04, wingZ + 0.02, 1, wingScaleY, 1, -0.14, wingRy, -wingRz, [0.95, 1.0]);
    });
    if (isCore) {
      // Deployed chrome orbital micro-dish pods on Core wingtips
      withGeo(SCULPT.taperCyl(0.11, 0.04, 0.07, 6), (pod) => {
        addPart(sec.packRig.metal, pod, pal.metal, 0.80, 0.34, 0.04, 1, 1, 1, HALF_PI, 0, -0.45, [0.86, 1.0]);
        addPart(sec.packRig.metal, pod, pal.metal, -0.80, 0.34, 0.04, 1, 1, 1, HALF_PI, 0, 0.45, [0.86, 1.0]);
      });
    }
  }
}

function buildCloudyEmitter(b, ctx, isCore) {
  const { pal, lite } = ctx;
  const segs = lite ? 5 : 6;
  const accentHex = isCore ? 0x2a5bd7 : 0x3fc6ff;

  // Ceramic-white & chrome cloud-tablet beam emitter
  put(b.matte, SCULPT.wedge(0.19, 0.32, 0.14), pal.matte, 0, 0.16, 0.03, 1, 1, 1, 0, 0, 0, [0.80, 1.0]);
  put(b.metal, SCULPT.taperCyl(0.062, 0.074, isCore ? 0.34 : 0.18, segs), pal.metal, 0, isCore ? 0.44 : 0.36, 0.03, 1, 1, 1, 0, 0, 0, [0.84, 1.0]);

  // Articulated emitter array fins (flared wide in Edge, clamped long cryo-rail in Core)
  if (!lite) {
    const finSplay = isCore ? 0.04 : 0.28;
    const finLen = isCore ? 0.38 : 0.22;
    const finY = isCore ? 0.52 : 0.42;
    withGeo(SCULPT.wedge(0.045, finLen, 0.032), (fin) => {
      addPart(b.metal, fin, pal.metal, isCore ? 0.065 : 0.10, finY, 0.03, 1, 1, 1, 0, 0, -finSplay, [0.86, 1.0]);
      addPart(b.metal, fin, pal.metal, isCore ? -0.065 : -0.10, finY, 0.03, 1, 1, 1, 0, 0, finSplay, [0.86, 1.0]);
    });
  }

  // Glowing sky-cyan / core-indigo lens aperture at weapon_tip
  put(b.accent, SCULPT.taperCyl(0.046, 0.056, isCore ? 0.22 : 0.09, segs), accentHex, 0, isCore ? 0.62 : 0.47, 0.03, 1, 1, 1, 0, 0, 0, [0.95, 1.0]);
}

const CLOUDY_PROFILE = {
  archetype: 'A7_CHASSIS_MECH',
  scale: [0.96, 0.96],
  locomotionMode: 'hover',
  attackFamily: 'RANGED_RIFLE_SNAP',
  fidget: 'drone',
  castMap: { Q: 'cast_thrust', W: 'STANCE_SWAP', E: 'cast_dash', R: 'cast_channel' },
  palette: {
    matte: 0xf0f6fc,
    metal: 0xd0dae4,
    accent: 0x3fc6ff,
    trim: 0x2e3b4e,
    emissiveIdle: 0.78,
    emissiveCast: 2.2,
  },
  weaponTipOffset: [0, 0.58, 0.06],

  buildTorso(b, ctx) {
    const { K, pal, lite } = ctx;
    const segs = lite ? 6 : 8;
    const hT = K.neckY - K.hipY;

    // Smooth ceramic-white cloud-curved ovoid pod fuselage
    put(
      b.matte,
      SCULPT.lathe([
        [0.18, 0.02],
        [0.42, hT * 0.42],
        [0.42, hT * 0.78],
        [0.24, hT * 0.98],
      ], segs),
      pal.matte,
      0, K.hipY, 0,
      1.04, 1.0, 0.88,
      0, 0, 0,
      [0.74, 1.0]
    );

    // Chrome waist gimbal stem + storm-slate collar cuff
    put(b.metal, SCULPT.taperCyl(0.20, 0.26, 0.24, lite ? 5 : 6), pal.metal, 0, K.hipY - 0.08, 0, 1, 1, 1, 0, 0, 0, [0.76, 0.98]);
    put(b.matte, SCULPT.taperCyl(0.27, 0.31, 0.09, segs), pal.trim, 0, K.neckY - 0.04, 0, 1.04, 1, 0.92, 0, 0, 0, [0.78, 1.0]);

    // Front recessed cloud telemetry chevron
    put(b.accent, SCULPT.wedge(0.24, 0.08, 0.045), pal.accent, 0, K.hipY + hT * 0.58, 0.37, 1, 1, 1, 0, 0, 0, [0.95, 1.0]);
    if (!lite) {
      put(b.matte, SCULPT.wedge(0.34, 0.22, 0.05), pal.trim, 0, K.hipY + hT * 0.56, 0.35, 1, 1, 1, 0, 0, 0, [0.80, 1.0]);
    }
    return true;
  },

  buildHead(b, ctx) {
    const { K, pal, lite } = ctx;
    const segs = lite ? 6 : 8;
    const hy = K.headY;

    // Glossy sky-cyan hemispherical glass dome + chrome neck bezel
    put(b.metal, SCULPT.taperCyl(0.24, 0.20, 0.11, segs), pal.metal, 0, hy - 0.10, 0, 1, 1, 1, 0, 0, 0, [0.78, 1.0]);
    put(b.accent, SCULPT.dome(0.26, segs), pal.accent, 0, hy - 0.05, 0, 1.02, 1.08, 1.02, 0, 0, 0, [0.88, 1.0]);

    // Polished chrome cloud-ops headset ear-pod cups
    withGeo(SCULPT.taperCyl(0.085, 0.095, 0.075, 5), (cup) => {
      addPart(b.metal, cup, pal.metal, 0.27, hy + 0.02, 0, 1, 1, 1, 0, 0, HALF_PI, [0.84, 1.0]);
      addPart(b.metal, cup, pal.metal, -0.27, hy + 0.02, 0, 1, 1, 1, 0, 0, HALF_PI, [0.84, 1.0]);
    });
    if (!lite) {
      put(b.metal, SCULPT.torus(0.285, 0.018, 7), pal.metal, 0, hy + 0.02, -0.02, 1, 1.04, 1, 0, 0, 0, [0.86, 1.0]);
    }
    return true;
  },

  buildSecondary(sec, ctx) {
    buildCloudyChassisAndWings(sec, ctx, false);
    return true;
  },

  buildWeaponR(b, ctx) {
    buildCloudyEmitter(b, ctx, false);
  },

  buildWeaponL(b, ctx) {
    const { pal, lite } = ctx;
    const segs = lite ? 5 : 6;
    // Parabolic chrome regional uplink dish + central glowing telemetry feed pin
    put(b.metal, SCULPT.taperCyl(0.20, 0.06, 0.09, segs), pal.metal, 0, 0.14, 0.08, 1, 1, 1, HALF_PI, 0, 0, [0.82, 1.0]);
    put(b.accent, SCULPT.taperCyl(0.016, 0.024, 0.14, 5), pal.accent, 0, 0.14, 0.14, 1, 1, 1, HALF_PI, 0, 0, [0.95, 1.0]);
  },

  buildStances: {
    edge: {
      accentColor: 0x3fc6ff,
      emissiveIdle: 0.78,
      weaponTipOffset: [0, 0.58, 0.06],
      weaponR(b, ctx) {
        buildCloudyEmitter(b, ctx, false);
      },
      secondary(sec, ctx) {
        buildCloudyChassisAndWings(sec, ctx, false);
      },
    },
    core: {
      accentColor: 0x2a5bd7,
      emissiveIdle: 0.80,
      weaponTipOffset: [0, 0.74, 0.06],
      weaponR(b, ctx) {
        buildCloudyEmitter(b, ctx, true);
      },
      secondary(sec, ctx) {
        buildCloudyChassisAndWings(sec, ctx, true);
      },
    },
  },
};

// ============================================================================
// 6. ROUTER - The Network Engineer (A7_CHASSIS_MECH, locomotionMode: 'wheeled')
// ============================================================================
function buildRouterBeaconL(b, ctx, alliesMode) {
  const { pal, lite } = ctx;
  const accentHex = alliesMode ? 0x7fffd4 : pal.accent;
  const spread = alliesMode ? 0.14 : 0.085;
  const prongLen = alliesMode ? 0.24 : 0.16;

  // RJ45 port-forwarding beacon emitter
  put(b.metal, SCULPT.wedge(0.20, 0.24, 0.14), 0x5c6876, 0, 0.12, 0.04, 1, 1, 1, 0, 0, 0, [0.78, 1.0]);

  if (lite) {
    put(b.accent, SCULPT.wedge(alliesMode ? 0.26 : 0.18, prongLen, 0.045), accentHex, 0, 0.26, 0.06, 1, 1, 1, 0, 0, 0, [0.95, 1.0]);
  } else {
    withGeo(SCULPT.wedge(0.045, prongLen, 0.045), (prong) => {
      addPart(b.accent, prong, accentHex, spread, 0.26, 0.06, 1, 1, 1, 0, 0, alliesMode ? -0.22 : 0, [0.95, 1.0]);
      addPart(b.accent, prong, accentHex, -spread, 0.26, 0.06, 1, 1, 1, 0, 0, alliesMode ? 0.22 : 0, [0.95, 1.0]);
    });
  }
}

function buildRouterChassisAndPack(sec, ctx, alliesMode) {
  const { pal, lite } = ctx;
  const segs = lite ? 5 : 6;
  const accentHex = alliesMode ? 0x7fffd4 : pal.accent;

  // Tri-wheel robotic server base grounded strictly at y = 0.00 (wheel radius 0.16, center y = 0.16)
  put(sec.chassisBase.metal, SCULPT.taperCyl(0.28, 0.38, 0.11, segs), 0x5c6876, 0, 0.28, 0, 1, 1, 1, 0, 0, 0, [0.76, 0.98]);

  const wheelPos = [
    [0, 0.16, 0.34, 0],
    [0.30, 0.16, -0.22, 0.45],
    [-0.30, 0.16, -0.22, -0.45],
  ];
  withGeo(SCULPT.taperCyl(0.16, 0.16, 0.095, segs), (tire) => {
    for (let i = 0; i < 3; i++) {
      const [wx, wy, wz, ry] = wheelPos[i];
      addPart(sec.chassisBase.matte, tire, 0x141920, wx, wy, wz, 1, 1, 1, 0, ry, HALF_PI, [0.72, 0.96]);
    }
  });
  if (!lite) {
    withGeo(SCULPT.taperCyl(0.082, 0.082, 0.115, 5), (hub) => {
      for (let i = 0; i < 3; i++) {
        const [wx, wy, wz, ry] = wheelPos[i];
        addPart(sec.chassisBase.metal, hub, pal.metal, wx, wy, wz, 1, 1, 1, 0, ry, HALF_PI, [0.84, 1.0]);
      }
    });
  }

  // Dorsal heat-sink spine & WAN/LAN status bar
  put(sec.packRig.metal, SCULPT.wedge(0.42, 0.36, 0.16), 0x5c6876, 0, 0.0, -0.07, 1, 1, 1, 0, 0, 0, [0.76, 0.98]);
  if (!lite) {
    put(sec.packRig.accent, SCULPT.wedge(alliesMode ? 0.34 : 0.26, 0.06, 0.04), accentHex, 0, 0.12, -0.16, 1, 1, 1, 0, 0, 0, [0.95, 1.0]);
  }
}

const ROUTER_PROFILE = {
  archetype: 'A7_CHASSIS_MECH',
  scale: [0.96, 1.00],
  locomotionMode: 'wheeled',
  attackFamily: 'RANGED_RIFLE_SNAP',
  fidget: 'drone',
  castMap: { Q: 'cast_thrust', W: 'cast_channel', E: 'cast_slam', R: 'cast_channel' },
  palette: {
    matte: 0x1f2937,
    metal: 0xb8c2cc,
    accent: 0x2ee6a6,
    trim: 0x174d3d,
    emissiveIdle: 0.82,
    emissiveCast: 2.2,
  },
  weaponTipOffset: [0, 0.62, 0.05],

  buildTorso(b, ctx) {
    const { K, pal, lite } = ctx;
    const segs = lite ? 5 : 6;

    // Chamfered matte-obsidian enterprise router monolith housing
    if (lite) {
      put(b.matte, SCULPT.wedge(0.76, 0.66, 0.50), pal.matte, 0, K.hipY + 0.55, 0, 1, 1, 1, 0, 0, PI, [0.74, 1.0]);
    } else {
      put(b.matte, SCULPT.bevelBox(0.76, 0.66, 0.50, 0.065), pal.matte, 0, K.hipY + 0.55, 0, 1, 1, 1, 0, 0, 0, [0.74, 1.0]);
    }
    put(b.metal, SCULPT.taperCyl(0.28, 0.22, 0.28, segs), 0x5c6876, 0, K.hipY + 0.14, 0, 1, 1, 1, 0, 0, 0, [0.74, 0.96]);

    // Front glowing WAN/LAN status LED bank
    if (lite) {
      put(b.accent, SCULPT.wedge(0.46, 0.07, 0.04), pal.accent, 0, K.hipY + 0.60, 0.27, 1, 1, 1, 0, 0, 0, [0.95, 1.0]);
    } else {
      put(b.matte, SCULPT.taperCyl(0.24, 0.28, 0.09, 6), pal.trim, 0, K.neckY - 0.05, 0, 1, 1, 1, 0, 0, 0, [0.78, 1.0]);
      withGeo(SCULPT.wedge(0.11, 0.44, 0.24), (louver) => {
        addPart(b.metal, louver, 0x5c6876, 0.41, K.hipY + 0.55, 0, 1, 1, 1, 0, 0, -0.14, [0.78, 1.0]);
        addPart(b.metal, louver, 0x5c6876, -0.41, K.hipY + 0.55, 0, 1, 1, 1, 0, 0, 0.14, [0.78, 1.0]);
      });
      // Dual WAN/LAN segmented LED status bars across front switch faceplate
      put(b.accent, SCULPT.wedge(0.20, 0.055, 0.035), 0x7fffd4, -0.14, K.hipY + 0.62, 0.275, 1, 1, 1, 0, 0, 0, [0.95, 1.0]);
      put(b.accent, SCULPT.wedge(0.20, 0.055, 0.035), pal.accent, 0.14, K.hipY + 0.62, 0.275, 1, 1, 1, 0, 0, 0, [0.95, 1.0]);
      put(b.accent, SCULPT.wedge(0.40, 0.042, 0.032), pal.accent, 0, K.hipY + 0.51, 0.275, 1, 1, 1, 0, 0, 0, [0.92, 1.0]);
    }
    return true;
  },

  buildHead(b, ctx) {
    const { K, pal, lite } = ctx;
    const hy = K.headY;

    // Low-profile chamfered obsidian Top Switch Crown + glowing optical slit
    put(b.matte, SCULPT.wedge(0.48, 0.22, 0.36), pal.matte, 0, hy - 0.01, 0, 1, 1, 1, 0, 0, 0, [0.78, 1.0]);
    put(b.accent, SCULPT.wedge(0.34, 0.048, 0.04), pal.accent, 0, hy + 0.01, 0.19, 1, 1, 1, 0, 0, 0, [0.95, 1.0]);

    // Iconic Quad High-Gain Wi-Fi Blade-Antenna Monolith Crown (4 angled paddles)
    const ants = [
      [0.23, 0.11, 0.24, -0.50],
      [-0.23, 0.11, 0.24, 0.50],
      [0.23, -0.11, -0.26, -0.52],
      [-0.23, -0.11, -0.26, 0.52],
    ];
    withGeo(SCULPT.taperCyl(0.018, 0.052, 0.46, 5), (blade) => {
      for (let i = 0; i < 4; i++) {
        const [ax, az, rx, rz] = ants[i];
        addPart(b.matte, blade, pal.matte, ax * 1.18, hy + 0.24, az * 1.15, 1.35, 1, 0.45, rx, 0, rz, [0.76, 1.0]);
      }
    });
    if (!lite) {
      withGeo(SCULPT.taperCyl(0.004, 0.032, 0.075, 5), (tip) => {
        for (let i = 0; i < 4; i++) {
          const [ax, az, rx, rz] = ants[i];
          addPart(b.accent, tip, pal.accent, ax * 1.56, hy + 0.45, az * 1.52, 1, 1, 1, rx, 0, rz, [0.95, 1.0]);
        }
      });
    }
    return true;
  },

  buildSecondary(sec, ctx) {
    buildRouterChassisAndPack(sec, ctx, false);
    return true;
  },

  buildWeaponR(b, ctx) {
    const { pal, lite } = ctx;
    const segs = lite ? 5 : 6;

    // Braided Cat6 patch-cable whip-launcher barrel
    put(b.matte, SCULPT.wedge(0.15, 0.30, 0.14), 0x12664a, 0, 0.16, 0.02, 1, 1, 1, 0, 0, 0, [0.76, 1.0]);
    put(b.metal, SCULPT.taperCyl(0.044, 0.056, 0.38, segs), pal.metal, 0, 0.40, 0.03, 1, 1, 1, 0, 0, 0, [0.82, 1.0]);
    put(b.accent, SCULPT.wedge(0.085, 0.06, 0.06), pal.accent, 0, 0.60, 0.03, 1, 1, 1, 0, 0, 0, [0.95, 1.0]);

    // Coiled emerald braided Cat6 cable loop hugging the receiver (LOD0)
    if (!lite) {
      put(b.matte, SCULPT.torus(0.11, 0.024, 6), 0x12664a, -0.08, 0.22, -0.02, 1, 1.15, 1, 0, HALF_PI, 0.2, [0.78, 1.0]);
    }
  },

  buildWeaponL(b, ctx) {
    buildRouterBeaconL(b, ctx, false);
  },

  buildStances: {
    open: {
      accentColor: 0x2ee6a6,
      emissiveIdle: 0.82,
      weaponTipOffset: [0, 0.62, 0.05],
      weaponL(b, ctx) {
        buildRouterBeaconL(b, ctx, false);
      },
      secondary(sec, ctx) {
        buildRouterChassisAndPack(sec, ctx, false);
      },
    },
    allies: {
      accentColor: 0x7fffd4,
      emissiveIdle: 0.84,
      weaponTipOffset: [0, 0.62, 0.05],
      weaponL(b, ctx) {
        buildRouterBeaconL(b, ctx, true);
      },
      secondary(sec, ctx) {
        buildRouterChassisAndPack(sec, ctx, true);
      },
    },
  },
};

let _registered = false;

export function registerBatch5Champions() {
  if (_registered) return;
  _registered = true;
  registerChampionProfile('ledger', LEDGER_PROFILE);
  registerChampionProfile('roadmap', ROADMAP_PROFILE);
  registerChampionProfile('recruiter', RECRUITER_PROFILE);
  registerChampionProfile('arch', ARCH_PROFILE);
  registerChampionProfile('cloudy', CLOUDY_PROFILE);
  registerChampionProfile('router', ROUTER_PROFILE);
}

registerBatch5Champions();
