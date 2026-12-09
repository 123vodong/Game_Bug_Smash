// units/proc-anim.js - Procedural Character Animation State Machine (8 archetypes,
// 6 basic attack families, 5-beat VFX-synced skill casts, CC overrides, recall,
// stance flourish, hit flinch, office-prop fidgets, and 2nd-order secondary springs).
// Zero per-frame allocations.
// Author: Duke Nguyen (duc.nguyen@onethesis.com)

const PI = Math.PI;
const TAU_COMBAT = 0.035;
const TAU_LOCO = 0.055;
const SPRING_OMEGA = 14.0;
const SPRING_ZETA = 0.72;
const SPRING_MAX = 0.65;

const CAST_ALIAS = Object.freeze({
  cast_slam: 'cast_slam',
  slam: 'cast_slam',
  cast_thrust: 'cast_thrust',
  thrust: 'cast_thrust',
  cast_sweep: 'cast_sweep',
  sweep: 'cast_sweep',
  spin: 'cast_sweep',
  swing: 'cast_sweep',
  cast_channel: 'cast_channel',
  cast: 'cast_channel',
  channel: 'cast_channel',
  raise: 'cast_channel',
  pulse: 'cast_channel',
  cast_dash: 'cast_dash',
  dash: 'cast_dash',
});

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function hashStr(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function easeInQuad(t) { return t * t; }
function easeOutQuart(t) { const u = 1 - t; return 1 - u * u * u * u; }
function easeInOutSine(t) { return -(Math.cos(PI * t) - 1) * 0.5; }

function createPose() {
  return {
    hipsY: 0,
    hipsX: 0,
    hipsZ: 0,
    hipsPitch: 0,
    hipsRoll: 0,
    hipsYaw: 0,
    torsoX: 0,
    torsoY: 0,
    torsoZ: 0,
    torsoOffY: 0,
    headX: 0,
    headY: 0,
    headZ: 0,
    armLX: 0,
    armLY: 0,
    armLZ: 0,
    forearmLX: 0,
    armRX: 0,
    armRY: 0,
    armRZ: 0,
    forearmRX: 0,
    legLX: 0,
    legLZ: 0,
    shinLX: 0,
    legRX: 0,
    legRZ: 0,
    shinRX: 0,
    sx: 1,
    sy: 1,
    sz: 1,
    propPx: 0,
    propPy: 0,
    propPz: 0,
    propRx: 0,
    propRy: 0,
    propRz: 0,
    accentMult: 1.0,
  };
}

function resetPose(p) {
  p.hipsY = 0; p.hipsX = 0; p.hipsZ = 0;
  p.hipsPitch = 0; p.hipsRoll = 0; p.hipsYaw = 0;
  p.torsoX = 0; p.torsoY = 0; p.torsoZ = 0; p.torsoOffY = 0;
  p.headX = 0; p.headY = 0; p.headZ = 0;
  p.armLX = 0; p.armLY = 0; p.armLZ = 0; p.forearmLX = 0;
  p.armRX = 0; p.armRY = 0; p.armRZ = 0; p.forearmRX = 0;
  p.legLX = 0; p.legLZ = 0; p.shinLX = 0;
  p.legRX = 0; p.legRZ = 0; p.shinRX = 0;
  p.sx = 1; p.sy = 1; p.sz = 1;
  p.propPx = 0; p.propPy = 0; p.propPz = 0;
  p.propRx = 0; p.propRy = 0; p.propRz = 0;
  p.accentMult = 1.0;
}

function blendPose(cur, tgt, a) {
  cur.hipsY += (tgt.hipsY - cur.hipsY) * a;
  cur.hipsX += (tgt.hipsX - cur.hipsX) * a;
  cur.hipsZ += (tgt.hipsZ - cur.hipsZ) * a;
  cur.hipsPitch += (tgt.hipsPitch - cur.hipsPitch) * a;
  cur.hipsRoll += (tgt.hipsRoll - cur.hipsRoll) * a;
  cur.hipsYaw += (tgt.hipsYaw - cur.hipsYaw) * a;
  cur.torsoX += (tgt.torsoX - cur.torsoX) * a;
  cur.torsoY += (tgt.torsoY - cur.torsoY) * a;
  cur.torsoZ += (tgt.torsoZ - cur.torsoZ) * a;
  cur.torsoOffY += (tgt.torsoOffY - cur.torsoOffY) * a;
  cur.headX += (tgt.headX - cur.headX) * a;
  cur.headY += (tgt.headY - cur.headY) * a;
  cur.headZ += (tgt.headZ - cur.headZ) * a;
  cur.armLX += (tgt.armLX - cur.armLX) * a;
  cur.armLY += (tgt.armLY - cur.armLY) * a;
  cur.armLZ += (tgt.armLZ - cur.armLZ) * a;
  cur.forearmLX += (tgt.forearmLX - cur.forearmLX) * a;
  cur.armRX += (tgt.armRX - cur.armRX) * a;
  cur.armRY += (tgt.armRY - cur.armRY) * a;
  cur.armRZ += (tgt.armRZ - cur.armRZ) * a;
  cur.forearmRX += (tgt.forearmRX - cur.forearmRX) * a;
  cur.legLX += (tgt.legLX - cur.legLX) * a;
  cur.legLZ += (tgt.legLZ - cur.legLZ) * a;
  cur.shinLX += (tgt.shinLX - cur.shinLX) * a;
  cur.legRX += (tgt.legRX - cur.legRX) * a;
  cur.legRZ += (tgt.legRZ - cur.legRZ) * a;
  cur.shinRX += (tgt.shinRX - cur.shinRX) * a;
  cur.sx += (tgt.sx - cur.sx) * a;
  cur.sy += (tgt.sy - cur.sy) * a;
  cur.sz += (tgt.sz - cur.sz) * a;
  cur.propPx += (tgt.propPx - cur.propPx) * a;
  cur.propPy += (tgt.propPy - cur.propPy) * a;
  cur.propPz += (tgt.propPz - cur.propPz) * a;
  cur.propRx += (tgt.propRx - cur.propRx) * a;
  cur.propRy += (tgt.propRy - cur.propRy) * a;
  cur.propRz += (tgt.propRz - cur.propRz) * a;
  cur.accentMult += (tgt.accentMult - cur.accentMult) * a;
}

function stepSpring(sp, target, dt, disabled) {
  if (disabled || dt <= 0) {
    sp.val = clamp(target, -SPRING_MAX, SPRING_MAX);
    sp.vel = 0;
    return sp.val;
  }
  const h = Math.min(dt, 0.05);
  const acc = (target - sp.val) * (SPRING_OMEGA * SPRING_OMEGA) - 2 * SPRING_ZETA * SPRING_OMEGA * sp.vel;
  sp.vel += acc * h;
  sp.val = clamp(sp.val + sp.vel * h, -SPRING_MAX, SPRING_MAX);
  return sp.val;
}

export function createAnimState(rig) {
  const h = hashStr(rig.champId || rig.archId || 'dev');
  const phase0 = (h % 628) * 0.01;
  const fidgetInterval = 4.5 + ((h >>> 8) % 300) * 0.01; // 4.5 - 7.5 s deterministic
  return {
    t: phase0,
    phase0,
    stridePh: 0,
    wheelPh: 0,
    moving: false,
    prevSpeed: 0,
    // Action slots
    actionType: '',     // 'attack' | 'cast' | 'stance' | 'showcase' | ''
    actionKind: '',     // cast archetype, attack family, showcase pose
    actionSpin: false,  // 360 deg spin flag on cast_sweep
    actionT: 0,
    actionDur: 0,
    jabAlt: 1,
    // Fidget state
    idleTimer: 0,
    fidgetInterval,
    fidgetActive: false,
    fidgetKind: (rig.profile && rig.profile.fidget) || defaultFidgetForArch(rig.archId),
    fidgetT: 0,
    fidgetDur: 1.7,
    // Flinch additive state
    flinchT: 0,
    flinchDur: 0.10,
    flinchIntensity: 1.0,
    flinchSign: 1,
    // Death & CC landing state
    deadT: 0,
    wasAirborne: false,
    landSquashT: 0,
    // Recall timer
    recallT: 0,
    // Pose buffers (pre-allocated)
    cur: createPose(),
    tgt: createPose(),
    // 2nd-order secondary springs (pre-allocated)
    springs: {
      coatLX: { val: 0, vel: 0 },
      coatLZ: { val: 0, vel: 0 },
      coatRX: { val: 0, vel: 0 },
      coatRZ: { val: 0, vel: 0 },
      packX: { val: 0, vel: 0 },
      packZ: { val: 0, vel: 0 },
      orbitR: { val: 0, vel: 0 },
    },
  };
}

function defaultFidgetForArch(archId) {
  switch (archId) {
    case 'A1_BULWARK': return 'wrench';
    case 'A2_STRIKER': return 'laptop';
    case 'A3_PHANTOM': return 'blade';
    case 'A4_COAT_MAGE': return 'stylus';
    case 'A5_MARKSMAN': return 'drone';
    case 'A6_PACK_SUPPORT': return 'mug';
    case 'A7_CHASSIS_MECH': return 'drone';
    case 'A8_MOBILITY_RIDER': return 'scooter';
    default: return 'watch';
  }
}

export function triggerFlinch(rig, intensity = 1.0) {
  const s = rig && rig.anim;
  if (!s || rig.reducedMotion) return;
  s.flinchT = s.flinchDur;
  s.flinchIntensity = clamp(intensity, 0.2, 1.8);
  s.flinchSign = -s.flinchSign;
}

export function triggerFidget(rig, kind) {
  const s = rig && rig.anim;
  if (!s) return;
  s.fidgetActive = true;
  s.fidgetT = 0;
  s.fidgetDur = 1.65;
  if (kind) s.fidgetKind = kind;
}

export function triggerAttack(rig, family, dur = 0.34) {
  const s = rig && rig.anim;
  if (!s) return;
  const resolved = family || (rig.profile && rig.profile.attackFamily) || defaultAttackForArch(rig.archId);
  s.actionType = 'attack';
  s.actionKind = resolved;
  s.actionT = 0;
  s.actionDur = Math.max(0.18, dur);
  s.jabAlt = -s.jabAlt;
  s.fidgetActive = false;
  s.idleTimer = 0;
}

export function triggerCast(rig, castKindOrSlot, dur = 0.44, slot = '') {
  const s = rig && rig.anim;
  if (!s) return;
  let kind = castKindOrSlot || 'cast_channel';
  if (kind === 'attack') {
    triggerAttack(rig, null, dur);
    return;
  }
  const upper = typeof kind === 'string' ? kind.toUpperCase() : '';
  if ((upper === 'Q' || upper === 'W' || upper === 'E' || upper === 'R') && rig.profile && rig.profile.castMap && rig.profile.castMap[upper]) {
    kind = rig.profile.castMap[upper];
  } else if (slot && rig.profile && rig.profile.castMap && rig.profile.castMap[slot.toUpperCase()]) {
    kind = rig.profile.castMap[slot.toUpperCase()];
  }
  if (kind === 'STANCE_SWAP') {
    triggerStanceSwap(rig, null, 0.32);
    return;
  }
  s.actionSpin = kind === 'spin';
  s.actionType = 'cast';
  s.actionKind = CAST_ALIAS[kind] || 'cast_channel';
  s.actionT = 0;
  s.actionDur = Math.max(0.22, dur);
  s.fidgetActive = false;
  s.idleTimer = 0;
}

export function triggerStanceSwap(rig, stanceKey, dur = 0.32) {
  const s = rig && rig.anim;
  if (!s) return;
  if (stanceKey) rig._pendingStance = stanceKey;
  s.actionType = 'stance';
  s.actionKind = stanceKey || rig.stance || 'default';
  s.actionT = 0;
  s.actionDur = Math.max(0.20, dur);
  s.fidgetActive = false;
  s.idleTimer = 0;
}

export function triggerShowcase(rig, poseKind, dur) {
  const s = rig && rig.anim;
  if (!s) return;
  if (typeof poseKind === 'string' && poseKind.startsWith('preview:')) {
    const slot = poseKind.slice(8).toUpperCase();
    const mapped = (rig.profile && rig.profile.castMap && rig.profile.castMap[slot]) || 'cast_channel';
    triggerCast(rig, mapped, dur || 0.56, slot);
    return;
  }
  s.actionType = 'showcase';
  s.actionKind = poseKind || 'salute';
  s.actionT = 0;
  s.actionDur = dur || (poseKind === 'entrance' ? 0.42 : 0.75);
  s.fidgetActive = false;
  s.idleTimer = 0;
}

function defaultAttackForArch(archId) {
  switch (archId) {
    case 'A1_BULWARK': return 'MELEE_SLAM';
    case 'A2_STRIKER': return 'MELEE_CLEAVE';
    case 'A3_PHANTOM': return 'MELEE_JAB';
    case 'A4_COAT_MAGE': return 'RANGED_WAND_CAST';
    case 'A5_MARKSMAN': return 'RANGED_RIFLE_SNAP';
    case 'A6_PACK_SUPPORT': return 'RANGED_WAND_CAST';
    case 'A7_CHASSIS_MECH': return 'RANGED_RIFLE_SNAP';
    case 'A8_MOBILITY_RIDER': return 'MELEE_JAB';
    default: return 'MELEE_CLEAVE';
  }
}

// ---- Ground-Pinned Knee Compensation Helper ----
function pinFeetForHipDrop(p, K) {
  if (K.hasChassis) return;
  if (p.hipsY < -0.002) {
    const drop = -p.hipsY;
    const bend = clamp(Math.sqrt((2.0 * drop) / Math.max(0.25, K.hipY)), 0, 1.05);
    p.legLX -= bend * 0.48;
    p.legRX -= bend * 0.48;
    p.shinLX += bend;
    p.shinRX += bend;
  }
}

// ---- Pose Evaluators ----
function evalIdle(p, rig, t, rm) {
  const K = rig.K;
  const arch = rig.archId;
  const amp = rm ? 0.35 : 1.0;

  if (arch === 'A1_BULWARK') {
    const br = Math.sin(t * (2 * PI / 3.0));
    const rock = Math.sin(t * 1.05);
    p.sy = 1 + br * 0.015 * amp;
    p.hipsY = -Math.max(0, -br) * 0.014 * amp;
    p.hipsX = rock * 0.025 * amp;
    p.torsoX = -0.04;
    p.armLX = -0.32 + br * 0.03 * amp;
    p.armLZ = 0.14;
    p.forearmLX = -0.42;
    p.armRX = -0.18 - br * 0.03 * amp;
    p.armRZ = -0.14;
    p.forearmRX = -0.34;
    p.legLZ = 0.06;
    p.legRZ = -0.06;
  } else if (arch === 'A2_STRIKER') {
    const br = Math.sin(t * (2 * PI / 2.1));
    p.sy = 1 + br * 0.022 * amp;
    p.hipsY = -0.03 + br * 0.02 * amp;
    p.torsoX = 0.09 + br * 0.015 * amp;
    p.torsoY = -0.10;
    p.armRX = -0.45 + br * 0.05 * amp;
    p.forearmRX = -0.50;
    p.armLX = -0.25 - br * 0.04 * amp;
    p.forearmLX = -0.42;
    p.headY = 0.08;
  } else if (arch === 'A3_PHANTOM') {
    const br = Math.sin(t * (2 * PI / 2.4));
    p.sy = 1 + br * 0.016 * amp;
    p.hipsY = -0.06 + br * 0.012 * amp;
    p.torsoX = 0.15;
    p.torsoY = -0.14;
    p.armRX = -0.42;
    p.armRZ = -0.12;
    p.forearmRX = -0.78;
    p.armLX = -0.34;
    p.armLZ = 0.12;
    p.forearmLX = -0.68;
    p.headX = -0.10;
    p.headY = 0.12;
  } else if (arch === 'A4_COAT_MAGE') {
    const br = Math.sin(t * (2 * PI / 2.8));
    p.sy = 1 + br * 0.014 * amp;
    p.hipsY = br * 0.01 * amp;
    p.armLX = -0.58 + br * 0.05 * amp;
    p.armLZ = 0.14;
    p.forearmLX = -0.55;
    p.armRX = -0.28 - br * 0.04 * amp;
    p.forearmRX = -0.35;
    p.headY = Math.sin(t * 0.85) * 0.14 * amp;
  } else if (arch === 'A5_MARKSMAN') {
    const br = Math.sin(t * (2 * PI / 2.3));
    p.sy = 1 + br * 0.016 * amp;
    p.hipsY = -0.02 + br * 0.012 * amp;
    p.torsoY = -0.22;
    p.torsoX = 0.04;
    p.headY = 0.20;
    p.armRX = -0.82 + br * 0.03 * amp;
    p.armRY = 0.24;
    p.forearmRX = -0.45;
    p.armLX = -0.72;
    p.armLY = -0.36;
    p.forearmLX = -0.52;
  } else if (arch === 'A6_PACK_SUPPORT') {
    const br = Math.sin(t * (2 * PI / 2.5));
    p.sy = 1 + br * 0.020 * amp;
    p.hipsY = -0.018 + br * 0.014 * amp;
    p.torsoX = 0.06;
    p.headZ = Math.sin(t * 1.2) * 0.08 * amp;
    p.armRX = -0.30 + br * 0.04 * amp;
    p.forearmRX = -0.45;
    p.armLX = -0.24 - br * 0.04 * amp;
    p.forearmLX = -0.38;
  } else if (arch === 'A7_CHASSIS_MECH') {
    const locoMode = (rig.profile && rig.profile.locomotionMode) || K.locomotionMode;
    if (locoMode === 'wheeled') {
      p.hipsY = rm ? 0 : Math.sin(t * 8.0 * 2 * PI) * 0.004;
    } else {
      p.hipsY = 0.08 + Math.sin(t * (2 * PI / 1.9)) * 0.045 * amp;
    }
    // Crisp mechanical head sweep every ~3.2s
    const sweepCycle = (t % 3.2) / 3.2;
    const sweep = sweepCycle < 0.25 ? Math.sin((sweepCycle / 0.25) * PI) * 0.25 : sweepCycle > 0.5 && sweepCycle < 0.75 ? -Math.sin(((sweepCycle - 0.5) / 0.25) * PI) * 0.25 : 0;
    p.headY = sweep * amp;
    p.armRX = -0.25;
    p.forearmRX = -0.55;
    p.armLX = -0.25;
    p.forearmLX = -0.55;
  } else {
    // A8_MOBILITY_RIDER
    const br = Math.sin(t * (2 * PI / 2.2));
    const locoMode = (rig.profile && rig.profile.locomotionMode) || K.locomotionMode;
    p.sy = 1 + br * 0.020 * amp;
    if (locoMode === 'scooter') {
      p.hipsY = 0.14 + br * 0.012 * amp;
      p.torsoX = 0.18;
      p.armLX = -0.92;
      p.forearmLX = -0.30;
      p.armRX = -0.88;
      p.forearmRX = -0.32;
      p.legLX = -0.18;
      p.shinLX = 0.28;
      p.legRX = 0.12;
      p.shinRX = 0.18;
    } else {
      p.hipsY = -0.02 + br * 0.015 * amp;
      p.torsoX = 0.08;
      p.armRX = -0.35 + br * 0.04 * amp;
      p.forearmRX = -0.45;
      p.armLX = -0.22 - br * 0.04 * amp;
      p.forearmLX = -0.36;
    }
  }

  pinFeetForHipDrop(p, K);
}

function applyFidget(p, rig, s, rm) {
  const progress = clamp(s.fidgetT / Math.max(0.2, s.fidgetDur), 0, 1);
  const env = Math.sin(progress * PI);
  const amp = rm ? 0.35 : 1.0;
  const k = s.fidgetKind;

  if (k === 'laptop') {
    p.armRX = -0.95 * env + p.armRX * (1 - env);
    p.armLX = -0.95 * env + p.armLX * (1 - env);
    p.forearmRX = -0.65 * env + p.forearmRX * (1 - env);
    p.forearmLX = -0.65 * env + p.forearmLX * (1 - env);
    p.headX += 0.22 * env;
    p.propRx += 0.45 * env;
    if (!rm) {
      const tap = Math.sin(s.fidgetT * 22 * PI) * 0.08 * env;
      p.forearmRX += tap;
      p.forearmLX -= tap;
    }
    p.accentMult = 1.0 + 0.18 * env;
  } else if (k === 'stylus') {
    p.armLX = -0.85 * env + p.armLX * (1 - env);
    p.armRX = -0.92 * env + p.armRX * (1 - env);
    p.forearmRX = -0.58 * env + Math.sin(progress * PI * 4) * 0.22 * env * amp;
    p.headX += 0.18 * env;
  } else if (k === 'mug') {
    const hold = progress < 0.3 ? progress / 0.3 : progress < 0.65 ? 1.0 : (1 - progress) / 0.35;
    p.armRX = -1.35 * hold + p.armRX * (1 - hold);
    p.forearmRX = -0.85 * hold + p.forearmRX * (1 - hold);
    p.headX += (progress > 0.65 ? 0.16 * Math.sin(((progress - 0.65) / 0.35) * PI) : -0.14 * hold) * amp;
  } else if (k === 'wrench') {
    p.armRX = -1.15 * env + p.armRX * (1 - env);
    p.forearmRX = -0.52 * env + p.forearmRX * (1 - env);
    p.propRx += progress * PI * 2 * (rm ? 0.5 : 1.0);
    p.torsoY += 0.12 * env;
  } else if (k === 'glasses') {
    p.armLX = -1.55 * env + p.armLX * (1 - env);
    p.armLY = -0.35 * env;
    p.forearmLX = -0.95 * env + p.forearmLX * (1 - env);
    p.headZ += 0.10 * env * amp;
    p.accentMult = 1.0 + 0.16 * env;
  } else if (k === 'watch') {
    p.armRX = -1.18 * env + p.armRX * (1 - env);
    p.forearmRX = -0.85 * env + p.forearmRX * (1 - env);
    p.headX += 0.24 * env;
    p.headY += Math.sin(progress * PI * 4) * 0.16 * env * amp;
    p.accentMult = 1.0 + 0.18 * env;
  } else if (k === 'drone') {
    p.headY += Math.sin(progress * PI * 2) * 0.32 * amp;
    p.armRX = -0.95 * env + p.armRX * (1 - env);
    p.propRy += Math.sin(progress * PI * 2) * 0.25 * env;
  } else if (k === 'blade') {
    p.armRX = -0.90 * env + p.armRX * (1 - env);
    p.propRz += progress * PI * 2 * (rm ? 0.5 : 1.0);
    p.torsoY -= 0.15 * env;
  } else {
    // scooter / throttle rev
    p.torsoX += 0.12 * env;
    p.armRX -= 0.24 * Math.sin(progress * PI * 3) * env * amp;
    p.hipsY += 0.025 * Math.sin(progress * PI * 2) * env * amp;
  }
}

function evalLocomotion(p, rig, s, speed, yawVel, slowMult, rm) {
  const K = rig.K;
  const arch = rig.archId;
  const locoMode = (rig.profile && rig.profile.locomotionMode) || K.locomotionMode;
  const effSpeed = Math.max(80, speed) * slowMult;

  if (arch === 'A7_CHASSIS_MECH') {
    const spNorm = clamp(effSpeed / 420, 0, 1.3);
    const bank = clamp(-yawVel * 0.14, -0.35, 0.35);
    if (locoMode === 'wheeled') {
      p.hipsY = rm ? 0 : Math.sin(s.t * 16) * 0.005;
      p.torsoX = 0.08 + spNorm * 0.10;
      p.hipsRoll = bank * 0.5;
    } else {
      p.hipsY = 0.10 + Math.sin(s.t * 3.8) * (rm ? 0.015 : 0.04);
      p.torsoX = 0.16 + spNorm * 0.14;
      p.hipsRoll = bank;
      p.accentMult = 1.12; // stays under 0.90 linear cap
    }
    p.armLX = 0.22 + spNorm * 0.28;
    p.armRX = 0.22 + spNorm * 0.28;
    p.forearmLX = -0.45;
    p.forearmRX = -0.45;
    p.headX = -p.torsoX * 0.6;
    return;
  }

  if (arch === 'A8_MOBILITY_RIDER' && locoMode === 'scooter') {
    const spNorm = clamp(effSpeed / 420, 0, 1.3);
    const bank = clamp(-yawVel * 0.16, -0.32, 0.32);
    p.hipsY = 0.14 + Math.sin(s.stridePh * 2) * (rm ? 0.005 : 0.015);
    p.hipsRoll = bank;
    p.torsoX = 0.22 + spNorm * 0.18;
    p.headX = -p.torsoX * 0.55;
    p.armLX = -0.96;
    p.forearmLX = -0.26;
    p.armRX = -0.96;
    p.forearmRX = -0.26;
    p.legLX = -0.24;
    p.shinLX = 0.36;
    p.legRX = 0.16;
    p.shinRX = 0.24;
    return;
  }

  // Standard 3-band Biped Locomotion: Walk (70-259), Run (260-419), Haste Sprint (>=420)
  let lean = 0.09;
  let armAmp = 0.45;
  let legAmp = 0.50;
  let kneeAmp = 0.38;
  let bobAmp = 0.04;
  let twistAmp = 0.10;
  let zStretch = 1.0;

  if (effSpeed >= 420) {
    lean = 0.30;
    armAmp = 1.15;
    legAmp = 1.10;
    kneeAmp = 0.78;
    bobAmp = 0.105;
    twistAmp = 0.24;
    zStretch = 1.04;
  } else if (effSpeed >= 260) {
    const u = (effSpeed - 260) / 160;
    lean = 0.15 + u * 0.07;
    armAmp = 0.82 + u * 0.10;
    legAmp = 0.85 + u * 0.08;
    kneeAmp = 0.65 + u * 0.10;
    bobAmp = 0.078 + u * 0.012;
    twistAmp = 0.18 + u * 0.03;
  }

  const ph = s.stridePh;
  const sw = Math.sin(ph);
  p.hipsY = Math.abs(Math.cos(ph)) * bobAmp * (rm ? 0.5 : 1.0);
  p.torsoX = lean + (K.lean > 0 ? K.lean * 0.35 : 0);
  p.torsoY = sw * twistAmp;
  p.headX = -p.torsoX * 0.52;
  p.headY = -p.torsoY * 0.45;
  p.sz = zStretch;

  // Articulated two-segment leg stride with knee clearance
  p.legLX = -sw * legAmp;
  p.legRX = sw * legAmp;
  p.shinLX = Math.max(0, Math.sin(ph + 0.6)) * kneeAmp;
  p.shinRX = Math.max(0, Math.sin(ph + PI + 0.6)) * kneeAmp;

  // Arm counter-swing (A3_PHANTOM sweeps arms back during Haste Sprint)
  if (arch === 'A3_PHANTOM' && effSpeed >= 420) {
    p.armLX = 0.92 + sw * 0.14;
    p.armRX = 0.92 - sw * 0.14;
    p.forearmLX = -0.18;
    p.forearmRX = -0.18;
  } else {
    p.armLX = sw * armAmp;
    p.armRX = -sw * armAmp;
    p.forearmLX = -0.32 - Math.max(0, -sw) * 0.42;
    p.forearmRX = -0.32 - Math.max(0, sw) * 0.42;
  }
}

function evalBasicAttack(p, rig, s, castPeak, rm = false) {
  const prog = clamp(s.actionT / Math.max(0.05, s.actionDur), 0, 1);
  // Snappy post-trigger 3-beat timing curve: 0..12% anticipation, 12..38% strike/recoil, 38..100% follow-through
  let wind = 0;
  let strike = 0;
  if (prog < 0.12) {
    wind = easeInQuad(prog / 0.12);
  } else if (prog < 0.38) {
    const u = (prog - 0.12) / 0.26;
    const e = easeOutQuart(u);
    wind = 1 - e;
    strike = e;
  } else {
    const u = (prog - 0.38) / 0.62;
    strike = 1 - easeInOutSine(u);
  }

  const kickAmp = rm ? 0.35 : 1.0;
  const fam = s.actionKind;
  if (fam === 'MELEE_CLEAVE') {
    p.torsoY = -0.78 * wind + 0.72 * strike;
    p.torsoX = -0.12 * wind + 0.24 * strike;
    p.armRX = -2.15 * wind + 0.75 * strike;
    p.armRZ = -0.42 * wind + 0.28 * strike;
    p.forearmRX = -0.55 * wind - 0.12 * strike;
    p.armLX = -1.25 * wind + 0.35 * strike;
    p.hipsY += 0.07 * Math.sin(prog * PI);
    p.hipsZ += (-0.08 * wind + 0.28 * strike) * kickAmp;
    p.propRx = 0.65 * strike;
    p.accentMult = 1.0 + (castPeak - 1.0) * 0.45 * strike;
  } else if (fam === 'MELEE_JAB') {
    const rightLead = s.jabAlt >= 0;
    p.torsoY = (rightLead ? 1 : -1) * (-0.42 * wind + 0.48 * strike);
    p.torsoX = 0.20 * strike;
    p.hipsZ += (-0.06 * wind + 0.24 * strike) * kickAmp;
    if (rightLead) {
      p.armRX = 0.35 * wind - 1.62 * strike;
      p.forearmRX = -0.85 * wind - 0.08 * strike;
      p.armLX = -0.35 + 0.45 * strike;
      p.propPy = 0.26 * strike;
    } else {
      p.armLX = 0.35 * wind - 1.62 * strike;
      p.forearmLX = -0.85 * wind - 0.08 * strike;
      p.armRX = -0.35 + 0.45 * strike;
    }
    p.accentMult = 1.0 + (castPeak - 1.0) * 0.35 * strike;
  } else if (fam === 'MELEE_SLAM') {
    p.armRX = -2.65 * wind + 0.82 * strike;
    p.armLX = -1.35 * wind + 0.40 * strike;
    p.forearmRX = -0.35 * wind;
    p.torsoX = -0.18 * wind + 0.32 * strike;
    p.hipsY += 0.09 * wind - 0.08 * strike;
    p.hipsZ += (-0.10 * wind + 0.30 * strike) * kickAmp;
    p.propRx = 0.85 * strike;
    p.accentMult = 1.0 + (castPeak - 1.0) * 0.50 * strike;
  } else if (fam === 'RANGED_WAND_CAST') {
    p.torsoY = -0.25 * wind + 0.28 * strike;
    p.armRX = -0.75 * wind - 1.55 * strike;
    p.forearmRX = -0.75 * wind - 0.12 * strike;
    p.armLX = -0.45 - 0.65 * strike;
    p.armLZ = 0.26 * strike;
    p.hipsZ += (0.04 * wind - 0.18 * strike) * kickAmp;
    p.propRx = 0.32 * strike;
    p.accentMult = 1.0 + (castPeak - 1.0) * 0.55 * strike;
  } else if (fam === 'RANGED_RIFLE_SNAP') {
    p.torsoY = -0.22;
    p.headY = 0.20;
    p.armRX = -1.35 - 0.18 * strike;
    p.armRY = 0.24;
    p.forearmRX = -0.25 - 0.16 * strike;
    p.armLX = -1.25 - 0.14 * strike;
    p.armLY = -0.38;
    p.forearmLX = -0.30;
    p.torsoX = -0.10 * strike;
    p.hipsZ += (0.03 * wind - 0.20 * strike) * kickAmp;
    p.propPy = -0.14 * strike;
    p.accentMult = 1.0 + (castPeak - 1.0) * 0.55 * strike;
  } else {
    // HYBRID_MOP_BUCKET
    if (rig.stance === 'bucket') {
      p.torsoX = 0.18 * wind - 0.14 * strike;
      p.armRX = 0.45 * wind - 1.45 * strike;
      p.armLX = 0.30 * wind - 1.05 * strike;
      p.hipsZ += (0.04 * wind - 0.18 * strike) * kickAmp;
      p.propRx = -0.40 * strike;
    } else {
      p.torsoY = -0.95 * wind + 0.95 * strike;
      p.torsoX = 0.16;
      p.armRX = -1.10;
      p.armRY = -0.65 * wind + 0.80 * strike;
      p.armLX = -0.85;
      p.hipsZ += (-0.08 * wind + 0.28 * strike) * kickAmp;
      p.propRy = 0.75 * strike;
    }
    p.accentMult = 1.0 + (castPeak - 1.0) * 0.45 * strike;
  }
}

function evalCastSkill(p, rig, s, castPeak, rm, isMoving = false) {
  const prog = clamp(s.actionT / Math.max(0.05, s.actionDur), 0, 1);
  const k = s.actionKind;

  // 5-Beat VFX Choreography Envelope:
  // B1 Anticipation (0.00-0.22), B2 Telegraph (0.22-0.40), B3 Hold+Climax (0.40-0.60), B4 Payload (0.60-0.78), B5 Aftermath (0.78-1.00)
  if (k === 'cast_slam') {
    if (prog < 0.22) {
      const u = easeInQuad(prog / 0.22);
      p.hipsY += -0.10 * u;
      p.armRX = -2.70 * u;
      p.armLX = -1.40 * u;
      p.torsoX = -0.14 * u;
    } else if (prog < 0.42) {
      const u = (prog - 0.22) / 0.20;
      p.hipsY += -0.10 + 0.36 * Math.sin(u * PI * 0.5);
      p.armRX = -2.70;
      p.armLX = -1.40;
      p.torsoX = -0.18;
      p.accentMult = 1.0 + (castPeak - 1.0) * 0.45 * u;
    } else if (prog < 0.62) {
      const u = easeOutQuart((prog - 0.42) / 0.20);
      p.hipsY += 0.26 * (1 - u) - 0.11 * u;
      p.armRX = -2.70 + 3.55 * u;
      p.armLX = -1.40 + 1.85 * u;
      p.torsoX = -0.18 + 0.56 * u;
      p.propRx = 0.95 * u;
      p.accentMult = castPeak;
    } else if (prog < 0.80) {
      p.hipsY += -0.11;
      p.armRX = 0.85;
      p.armLX = 0.45;
      p.torsoX = 0.38;
      p.propRx = 0.95;
      p.accentMult = 1.0 + (castPeak - 1.0) * 0.55;
    } else {
      const u = easeInOutSine((prog - 0.80) / 0.20);
      p.hipsY += -0.11 * (1 - u);
      p.armRX = 0.85 * (1 - u);
      p.armLX = 0.45 * (1 - u);
      p.torsoX = 0.38 * (1 - u);
      p.propRx = 0.95 * (1 - u);
    }
    if (!isMoving) pinFeetForHipDrop(p, rig.K);
  } else if (k === 'cast_thrust') {
    if (prog < 0.35) {
      const u = easeInQuad(prog / 0.35);
      p.torsoY = -0.45 * u;
      p.armRX = 0.32 * u;
      p.forearmRX = -1.10 * u;
      p.armLX = -0.55 * u;
      p.accentMult = 1.0 + (castPeak - 1.0) * 0.4 * u;
    } else if (prog < 0.58) {
      const u = easeOutQuart((prog - 0.35) / 0.23);
      p.torsoY = -0.45 + 0.82 * u;
      p.torsoX = 0.26 * u;
      p.armRX = 0.32 - 1.97 * u;
      p.forearmRX = -1.10 * (1 - u);
      p.armLX = -0.55 + 0.95 * u;
      p.propPy = 0.28 * u;
      p.propRx = 0.42 * u;
      p.accentMult = castPeak;
    } else {
      const u = easeInOutSine((prog - 0.58) / 0.42);
      p.torsoY = 0.37 * (1 - u);
      p.torsoX = 0.26 * (1 - u);
      p.armRX = -1.65 * (1 - u);
      p.armLX = 0.40 * (1 - u);
      p.propPy = 0.28 * (1 - u);
      p.propRx = 0.42 * (1 - u);
      p.accentMult = 1.0 + (castPeak - 1.0) * (1 - u);
    }
  } else if (k === 'cast_sweep') {
    if (s.actionSpin) {
      const env = Math.sin(prog * PI);
      p.torsoY = prog * PI * 2;
      p.torsoX = 0.14 * env;
      p.armRX = -1.40 * env;
      p.armRZ = -0.55 * env;
      p.armLX = -1.15 * env;
      p.armLZ = 0.55 * env;
      p.propRy = prog * PI * 2;
      p.accentMult = 1.0 + (castPeak - 1.0) * env;
    } else if (prog < 0.34) {
      const u = easeInQuad(prog / 0.34);
      p.torsoY = -1.25 * u;
      p.armRX = -1.25 * u;
      p.armLX = -0.85 * u;
      p.accentMult = 1.0 + (castPeak - 1.0) * 0.4 * u;
    } else if (prog < 0.65) {
      const u = easeOutQuart((prog - 0.34) / 0.31);
      p.torsoY = -1.25 + 2.35 * u;
      p.torsoX = 0.18 * Math.sin(u * PI);
      p.armRX = -1.25;
      p.armRZ = -0.55 * u;
      p.armLX = -0.85 + 1.15 * u;
      p.propRy = 0.90 * u;
      p.accentMult = castPeak;
    } else {
      const u = easeInOutSine((prog - 0.65) / 0.35);
      p.torsoY = 1.10 * (1 - u);
      p.armRX = -1.25 * (1 - u);
      p.armRZ = -0.55 * (1 - u);
      p.propRy = 0.90 * (1 - u);
    }
  } else if (k === 'cast_dash') {
    if (prog < 0.22) {
      const u = easeInQuad(prog / 0.22);
      p.hipsY = -0.12 * u;
      p.torsoX = 0.32 * u;
      p.armLX = 0.55 * u;
      p.armRX = 0.55 * u;
    } else if (prog < 0.76) {
      p.torsoX = 0.52;
      p.headX = -0.32;
      p.armLX = 0.95;
      p.armRX = 0.95;
      p.legLX = 0.45;
      p.legRX = -0.35;
      p.shinLX = 0.55;
      p.sz = 1.12;
      p.sy = 0.92;
      p.accentMult = castPeak * 0.9;
    } else {
      const u = easeOutQuart((prog - 0.76) / 0.24);
      const brake = Math.sin(u * PI);
      p.torsoX = 0.52 * (1 - u) - 0.12 * brake;
      p.armLX = 0.95 * (1 - u);
      p.armRX = 0.95 * (1 - u);
      p.sz = 1.0 + 0.12 * (1 - u);
      p.sy = 0.92 + 0.08 * u;
    }
    pinFeetForHipDrop(p, rig.K);
  } else {
    // cast_channel
    if (prog < 0.42) {
      const u = easeInQuad(prog / 0.42);
      const vib = rm ? 0 : Math.sin(s.actionT * 36 * PI) * 0.025 * u;
      p.armLX = -1.40 * u;
      p.armRX = -1.40 * u;
      p.armLY = -0.35 * u;
      p.armRY = 0.35 * u;
      p.forearmLX = -0.70 * u;
      p.forearmRX = -0.70 * u;
      p.headX = -0.16 * u;
      p.hipsY += 0.06 * u + vib;
      p.sx = 1.0 - 0.06 * u;
      p.sy = 1.0 - 0.04 * u;
      p.sz = 1.0 - 0.06 * u;
      p.accentMult = 1.0 + (castPeak - 1.0) * 0.65 * u;
    } else if (prog < 0.76) {
      const u = easeOutQuart((prog - 0.42) / 0.34);
      p.armLX = -1.40 - 0.95 * u;
      p.armRX = -1.40 - 0.95 * u;
      p.armLZ = 0.45 * u;
      p.armRZ = -0.45 * u;
      p.torsoX = -0.14 * u;
      p.hipsY += 0.08;
      p.propPy = 0.14 * u;
      p.accentMult = castPeak;
    } else {
      const u = easeInOutSine((prog - 0.76) / 0.24);
      p.armLX = -2.35 * (1 - u);
      p.armRX = -2.35 * (1 - u);
      p.armLZ = 0.45 * (1 - u);
      p.armRZ = -0.45 * (1 - u);
      p.torsoX = -0.14 * (1 - u);
      p.hipsY += 0.08 * (1 - u);
      p.accentMult = 1.0 + (castPeak - 1.0) * (1 - u);
    }
  }
}

function evalCC(p, rig, cc, t, rm) {
  const amp = rm ? 0.35 : 1.0;
  if (cc === 'knockup' || cc === 'airborne') {
    p.hipsY = 0.42 + Math.sin(t * 5.0) * 0.16 * amp;
    p.torsoX = 0.65;
    p.torsoY = rm ? 0 : t * 2.4;
    p.legLX = -0.75;
    p.legRX = -0.75;
    p.shinLX = 0.92;
    p.shinRX = 0.92;
    p.armLX = -1.35;
    p.armRX = -1.35;
    p.armLZ = 0.45;
    p.armRZ = -0.45;
  } else if (cc === 'stun' || cc === 'suppress') {
    p.hipsY = -0.07;
    p.torsoX = 0.28;
    p.armLX = 0.35;
    p.armRX = 0.35;
    p.armLZ = 0.22;
    p.armRZ = -0.22;
    p.headY = Math.sin(t * (rm ? 4 : 20)) * 0.22 * amp;
    p.headZ = Math.cos(t * (rm ? 3 : 10)) * 0.16 * amp;
    pinFeetForHipDrop(p, rig.K);
  } else if (cc === 'fear') {
    const flail = Math.sin(t * (rm ? 5 : 28)) * 0.35 * amp;
    p.armLX = -2.4 + flail;
    p.armRX = -2.4 - flail;
    p.headY = Math.sin(t * 9) * 0.45 * amp;
    p.torsoX = -0.10;
    const sc = Math.sin(t * (rm ? 6 : 18)) * 0.65;
    p.legLX = -sc;
    p.legRX = sc;
    p.shinLX = Math.max(0, sc) * 0.6;
    p.shinRX = Math.max(0, -sc) * 0.6;
  } else if (cc === 'charm') {
    p.hipsY = 0.06 + Math.sin(t * 4.0) * 0.03 * amp;
    p.armLX = -0.85;
    p.armRX = -0.85;
    p.headZ = 0.20;
    p.torsoX = -0.06;
  } else if (cc === 'root') {
    p.hipsY = 0;
    p.legLX = 0;
    p.legRX = 0;
    p.shinLX = 0;
    p.shinRX = 0;
    p.torsoX = 0.26;
    const strain = Math.sin(t * (rm ? 3 : 4.5 * 2 * PI)) * 0.18 * amp;
    p.torsoY = strain;
    p.armLX = -0.45 + strain;
    p.armRX = -0.45 - strain;
  }
}

function evalRecall(p, rig, s, recallP, rm) {
  const arch = rig.archId;
  const hoverType = arch === 'A4_COAT_MAGE' || arch === 'A6_PACK_SUPPORT' || arch === 'A7_CHASSIS_MECH' || arch === 'A8_MOBILITY_RIDER';
  if (recallP > 0.85) {
    // Final upload beam ramp
    const u = (recallP - 0.85) / 0.15;
    p.hipsY = 0.18 * u;
    p.armLX = -1.65 * u;
    p.armRX = -1.65 * u;
    p.torsoX = -0.10 * u;
    p.accentMult = 1.0 + 1.15 * u * u;
    if (u > 0.85) {
      const vanish = (u - 0.85) / 0.15;
      p.sx = 1 - 0.45 * vanish;
      p.sz = 1 - 0.45 * vanish;
      p.sy = 1 + 0.55 * vanish;
    }
  } else {
    const settle = clamp(s.recallT / 0.25, 0, 1);
    if (hoverType) {
      p.hipsY = 0.14 * settle + Math.sin(s.t * 3.2) * (rm ? 0.01 : 0.03);
      p.legLX = -0.55 * settle;
      p.shinLX = 0.85 * settle;
      p.legRX = -0.55 * settle;
      p.shinRX = 0.85 * settle;
    } else {
      p.hipsY = -0.16 * settle;
      pinFeetForHipDrop(p, rig.K);
    }
    // Office break action during channel
    p.armLX = -0.95 * settle;
    p.armRX = -0.95 * settle;
    p.forearmLX = -0.65 * settle;
    p.forearmRX = -0.65 * settle;
    p.headX = 0.22 * settle;
    if (!rm) {
      const tap = Math.sin(s.t * 20) * 0.07 * settle;
      p.forearmLX += tap;
      p.forearmRX -= tap;
    }
    p.accentMult = 1.0 + 0.25 * settle;
  }
}

function evalStanceSwap(p, rig, s, castPeak) {
  const prog = clamp(s.actionT / Math.max(0.08, s.actionDur), 0, 1);
  const env = Math.sin(prog * PI);
  if (prog >= 0.5 && rig._pendingStance) {
    rig._commitStance(rig._pendingStance);
    rig._pendingStance = null;
  }
  p.torsoY = prog * PI * 2;
  p.hipsY += 0.08 * env;
  p.armRX = -1.25 * env;
  p.armLX = -1.05 * env;
  p.propRx = PI * prog;
  p.accentMult = 1.0 + (castPeak - 1.0) * env;
}

function evalShowcase(p, rig, s, castPeak) {
  const prog = clamp(s.actionT / Math.max(0.1, s.actionDur), 0, 1);
  if (s.actionKind === 'entrance') {
    const land = prog < 0.42 ? 0 : Math.sin(((prog - 0.42) / 0.58) * PI);
    p.sy = 1.0 - 0.14 * land;
    p.sx = 1.0 + 0.08 * land;
    p.sz = 1.0 + 0.08 * land;
    p.hipsY = -0.10 * land;
    p.armLX = -0.35 + 0.25 * land;
    p.armRX = -0.45 + 0.25 * land;
    pinFeetForHipDrop(p, rig.K);
    p.accentMult = 1.0 + (castPeak - 1.0) * 0.65 * land;
  } else {
    // Signature lock-in salute
    const env = prog < 0.3 ? easeOutQuart(prog / 0.3) : prog < 0.78 ? 1.0 : 1.0 - easeInOutSine((prog - 0.78) / 0.22);
    p.torsoX = -0.10 * env;
    p.torsoY = -0.18 * env;
    p.armRX = -2.05 * env;
    p.armRZ = -0.22 * env;
    p.forearmRX = -0.32 * env;
    p.armLX = -0.55 * env;
    p.forearmLX = -0.65 * env;
    p.headY = 0.16 * env;
    p.hipsY = 0.05 * env;
    p.propRx = -0.25 * env;
    p.accentMult = 1.0 + (castPeak - 1.0) * env;
  }
}

function evalDeath(p, s) {
  const d = clamp(s.deadT / 0.65, 0, 1);
  if (d < 0.28) {
    const u = easeInQuad(d / 0.28);
    p.hipsY = -0.18 * u;
    p.torsoX = -0.25 * u;
    p.armLZ = 0.75 * u;
    p.armRZ = -0.75 * u;
    p.accentMult = 0.85;
  } else if (d < 0.78) {
    const u = easeOutQuart((d - 0.28) / 0.50);
    p.hipsPitch = -1.45 * u;
    p.hipsY = -0.18 + 0.42 * u;
    p.armLX = -0.35 * u;
    p.armRX = -0.35 * u;
    p.armLZ = 0.75;
    p.armRZ = -0.75;
    p.accentMult = 0.65 * (1 - u * 0.4);
  } else {
    const u = (d - 0.78) / 0.22;
    const bounce = Math.sin(u * PI) * 0.12 * (1 - u);
    p.hipsPitch = -1.45 + bounce * 0.45;
    p.hipsY = 0.24 + bounce * 0.14;
    p.armLX = -0.35;
    p.armRX = -0.35;
    p.armLZ = 0.75;
    p.armRZ = -0.75;
    p.propRz = 0.75 * u;
    // Hardware BSOD double-flicker power-down
    p.accentMult = u < 0.25 ? 0.8 : u < 0.45 ? 0.1 : u < 0.70 ? 0.6 : 0.0;
  }
}

function parseCCFromBuffs(buffs) {
  if (!buffs || typeof buffs !== 'string') return '';
  const hasAir = buffs === 'cc:air' || buffs.startsWith('cc:air,') || buffs.endsWith(',cc:air') || buffs.includes(',cc:air,');
  if (hasAir || buffs.includes('cc:airborne') || buffs.includes('cc:knockup')) return 'knockup';
  if (buffs.includes('cc:stun') || buffs.includes('cc:suppress')) return 'stun';
  if (buffs.includes('cc:fear')) return 'fear';
  if (buffs.includes('cc:charm')) return 'charm';
  if (buffs.includes('cc:root')) return 'root';
  return '';
}

function applyPoseToRig(rig, cur, dt, speed, yawVel, dead, rm) {
  const s = rig.anim;
  const K = rig.K;

  rig.hips.position.set(cur.hipsX, cur.hipsY, cur.hipsZ);
  rig.hips.rotation.set(cur.hipsPitch, cur.hipsYaw, cur.hipsRoll);
  rig.hips.scale.set(cur.sx, cur.sy, cur.sz);

  rig.torso.position.y = cur.torsoOffY;
  rig.torso.rotation.set(cur.torsoX, cur.torsoY, cur.torsoZ);
  rig.headG.rotation.set(cur.headX, cur.headY, cur.headZ);

  rig.armL.rotation.set(cur.armLX, cur.armLY, cur.armLZ);
  rig.forearmL.rotation.x = cur.forearmLX;
  rig.armR.rotation.set(cur.armRX, cur.armRY, cur.armRZ);
  rig.forearmR.rotation.x = cur.forearmRX;

  rig.legL.rotation.set(cur.legLX, 0, cur.legLZ);
  rig.shinL.rotation.x = cur.shinLX;
  rig.legR.rotation.set(cur.legRX, 0, cur.legRZ);
  rig.shinR.rotation.x = cur.shinRX;

  if (rig.weaponRGroup) {
    rig.weaponRGroup.position.set(cur.propPx, cur.propPy, cur.propPz);
    rig.weaponRGroup.rotation.set(cur.propRx, cur.propRy, cur.propRz);
  }

  // Secondary spring physics (coatL, coatR, packRig, orbitFocus, chassisBase, vehicle)
  const disableSprings = rig.lite || rm || dead;
  const spNorm = clamp(speed / 420, 0, 1.3);
  const breeze = rm ? 0 : Math.sin(s.t * 4.4) * 0.08;
  const castFlare = s.actionType === 'cast' ? 0.32 : 0;

  if (rig.coatL && rig.coatR) {
    const tgtBack = spNorm * 0.48 + (K.coatStyle === 'tail' ? 0.14 : 0.06) + breeze;
    const tgtOut = castFlare + Math.abs(yawVel) * 0.05;
    const cLX = stepSpring(s.springs.coatLX, tgtBack + cur.legLX * 0.18, dt, disableSprings);
    const cLZ = stepSpring(s.springs.coatLZ, tgtOut - yawVel * 0.08, dt, disableSprings);
    const cRX = stepSpring(s.springs.coatRX, tgtBack + cur.legRX * 0.18, dt, disableSprings);
    const cRZ = stepSpring(s.springs.coatRZ, -tgtOut - yawVel * 0.08, dt, disableSprings);
    rig.coatL.rotation.set(cLX, 0, cLZ);
    rig.coatR.rotation.set(cRX, 0, cRZ);
  }

  if (rig.packRig) {
    const accel = dt > 0 ? clamp((speed - s.prevSpeed) / Math.max(0.016, dt), -600, 600) : 0;
    const pX = stepSpring(s.springs.packX, clamp(-accel * 0.00035 - spNorm * 0.08, -0.35, 0.35), dt, disableSprings);
    const pZ = stepSpring(s.springs.packZ, clamp(-yawVel * 0.09, -0.30, 0.30), dt, disableSprings);
    rig.packRig.rotation.set(pX, 0, pZ);
  }

  if (rig.orbitFocus) {
    const orbitSpeed = s.actionType === 'cast' ? 3.2 : 1.2;
    const amp = rm ? 0.35 : 1.0;
    rig.orbitFocus.rotation.y = s.t * orbitSpeed;
    rig.orbitFocus.rotation.x = Math.sin(s.t * 1.7) * 0.25 * amp;
    rig.orbitFocus.position.y = K.shY + 0.20 + Math.sin(s.t * 2.4) * 0.05 * amp;
  }

  if (rig.chassisBase) {
    const locoMode = (rig.profile && rig.profile.locomotionMode) || K.locomotionMode;
    if (locoMode === 'wheeled') {
      rig.chassisBase.rotation.set(0, 0, clamp(-yawVel * 0.08, -0.18, 0.18));
    } else {
      rig.chassisBase.rotation.set(spNorm * 0.12, 0, clamp(-yawVel * 0.12, -0.25, 0.25));
    }
  }

  if (rig.vehicle) {
    rig.vehicle.rotation.z = clamp(-yawVel * 0.14, -0.28, 0.28);
  }

  // Selective HDR Accent Emissive Modulation (idle strictly < 0.88; cast peaks > 1.10; dead -> 0)
  if (rig.matAccent) {
    if (!dead && rig.matAccent.emissive.r + rig.matAccent.emissive.g + rig.matAccent.emissive.b < 0.001) {
      rig.matAccent.emissive.copy(rig._accentCol);
    }
    const baseIdle = rig._emissiveIdle;
    const intensity = dead
      ? baseIdle * cur.accentMult
      : cur.accentMult <= 1.0
        ? Math.min(0.86, baseIdle * cur.accentMult)
        : Math.min(2.4, baseIdle * cur.accentMult);
    rig.matAccent.emissiveIntensity = intensity;
  }
}

/**
 * Deterministic pure-evaluation contract for practice-ground scrubbing or direct state tests.
 */
export function evaluatePose(rig, state, dt, fixedT) {
  const s = rig.anim;
  if (Number.isFinite(fixedT)) s.t = fixedT;
  updateProcAnim(
    rig,
    dt,
    (state && state.speed) || 0,
    !!(state && state.dead),
    {
      buffs: state && state.buffs,
      cc: state && state.cc,
      recall: !!(state && state.recall),
      recallP: (state && state.recallP) || 0,
      yawVel: (state && state.yawVel) || 0,
      reducedMotion: state && state.reducedMotion,
      paused: dt <= 0,
    }
  );
}

/**
 * Step the full Procedural Animation State Machine for one frame.
 */
export function updateProcAnim(rig, dt, speed = 0, dead = false, ctx = null) {
  const s = rig.anim;
  const safeDt = Number.isFinite(dt) && dt > 0 ? Math.min(dt, 0.1) : 0;
  const paused = !!(ctx && ctx.paused) || safeDt <= 0;
  const rm = (ctx && ctx.reducedMotion !== undefined) ? !!ctx.reducedMotion : !!rig.reducedMotion;
  const buffs = (ctx && ctx.buffs) || '';
  const cc = (ctx && ctx.cc) || parseCCFromBuffs(buffs);
  const recall = !!(ctx && ctx.recall) || (typeof buffs === 'string' && buffs.includes('recall'));
  const recallP = (ctx && ctx.recallP) || 0;
  const yawVel = (ctx && Number.isFinite(ctx.yawVel)) ? ctx.yawVel : 0;
  const slowed = typeof buffs === 'string' && buffs.includes('cc:slow');
  const silenced = typeof buffs === 'string' && buffs.includes('cc:silence');
  const slowMult = slowed ? 0.72 : 1.0;

  if (!paused) s.t += safeDt;
  if (ctx && Number.isFinite(ctx.fixedT)) s.t = ctx.fixedT;

  const tgt = s.tgt;
  resetPose(tgt);

  const castPeak = rig._emissiveIdle > 0.05 ? rig._emissiveCast / rig._emissiveIdle : 2.2;
  let tau = TAU_LOCO;

  // Detect locomotion with hysteresis (70 start / 25 stop) + legacy rig.mode compatibility
  const modeRunning = rig.mode === 'Running_A' || rig.mode === 'Walking_B' || rig.mode === 'Mop_Walk';
  const isMoving = !dead && (s.moving ? speed > 25 : speed > 70 || (modeRunning && speed >= 0 && speed > 10));
  s.moving = isMoving;

  if (isMoving && !paused) {
    const effSp = Math.max(80, speed) * slowMult;
    const freq = effSp >= 420
      ? 12.5 + Math.min(effSp, 700) * 0.012
      : effSp >= 260
        ? 8.5 + effSp * 0.016
        : 6.5 + effSp * 0.015;
    s.stridePh += safeDt * freq;
    s.wheelPh += safeDt * effSp * 0.045;
  }

  // Advance active timed actions
  if (!dead && s.actionType && !paused) {
    s.actionT += safeDt;
    if (s.actionT >= s.actionDur) {
      if (s.actionType === 'stance' && rig._pendingStance) {
        rig._commitStance(rig._pendingStance);
        rig._pendingStance = null;
      }
      s.actionType = '';
      s.actionKind = '';
      s.actionT = 0;
      s.actionDur = 0;
      s.actionSpin = false;
    }
  }

  // Priority Stack Evaluation
  if (dead) {
    if (!paused) s.deadT = Math.min(0.65, s.deadT + safeDt);
    s.actionType = '';
    s.fidgetActive = false;
    evalDeath(tgt, s);
    tau = TAU_COMBAT;
  } else {
    s.deadT = 0;

    // Airborne landing squash trigger
    const isAirborne = cc === 'knockup' || cc === 'airborne';
    if (s.wasAirborne && !isAirborne) s.landSquashT = 0.12;
    s.wasAirborne = isAirborne;
    if (s.landSquashT > 0 && !paused) s.landSquashT = Math.max(0, s.landSquashT - safeDt);

    if (cc) {
      s.fidgetActive = false;
      evalCC(tgt, rig, cc, s.t, rm);
      tau = TAU_COMBAT;
    } else if (s.actionType === 'showcase') {
      evalShowcase(tgt, rig, s, castPeak);
      tau = TAU_COMBAT;
    } else if (s.actionType === 'stance') {
      if (isMoving) {
        evalLocomotion(tgt, rig, s, speed, yawVel, slowMult, rm);
      }
      evalStanceSwap(tgt, rig, s, castPeak);
      tau = TAU_COMBAT;
    } else if (s.actionType === 'cast') {
      if (isMoving && s.actionKind !== 'cast_dash') {
        evalLocomotion(tgt, rig, s, speed, yawVel, slowMult, rm);
      }
      evalCastSkill(tgt, rig, s, castPeak, rm, isMoving);
      tau = TAU_COMBAT;
    } else if (s.actionType === 'attack') {
      if (isMoving) {
        evalLocomotion(tgt, rig, s, speed, yawVel, slowMult, rm);
      }
      evalBasicAttack(tgt, rig, s, castPeak, rm);
      tau = TAU_COMBAT;
    } else if (recall) {
      if (!paused) s.recallT += safeDt;
      s.fidgetActive = false;
      evalRecall(tgt, rig, s, recallP, rm);
      tau = TAU_LOCO;
    } else {
      s.recallT = 0;
      if (isMoving) {
        s.idleTimer = 0;
        s.fidgetActive = false;
        evalLocomotion(tgt, rig, s, speed, yawVel, slowMult, rm);
        tau = TAU_LOCO;
      } else {
        evalIdle(tgt, rig, s.t, rm);
        if (!paused) {
          if (s.fidgetActive) {
            s.fidgetT += safeDt;
            if (s.fidgetT >= s.fidgetDur) {
              s.fidgetActive = false;
              s.fidgetT = 0;
              s.idleTimer = 0;
            }
          } else {
            s.idleTimer += safeDt;
            if (s.idleTimer >= s.fidgetInterval) {
              s.fidgetActive = true;
              s.fidgetT = 0;
              s.idleTimer = 0;
            }
          }
        }
        if (s.fidgetActive) applyFidget(tgt, rig, s, rm);
        tau = TAU_LOCO;
      }
    }

    if (silenced) {
      tgt.accentMult *= 0.35;
      tgt.headY += Math.sin(s.t * 14) * (rm ? 0.04 : 0.12);
    }

    // Touchdown landing squash after airborne CC
    if (s.landSquashT > 0) {
      const sq = Math.sin((s.landSquashT / 0.12) * PI);
      tgt.sy *= 1.0 - 0.16 * sq;
      tgt.sx *= 1.0 + 0.12 * sq;
      tgt.sz *= 1.0 + 0.12 * sq;
    }

    // Additive Hit-Flinch overlay (0.10 s, never cancels stride or casts)
    if (s.flinchT > 0) {
      const p = 1.0 - s.flinchT / s.flinchDur;
      const f = Math.sin(p * PI) * (1.0 - p) * s.flinchIntensity;
      if (!rm) {
        tgt.torsoX -= 0.14 * f;
        tgt.torsoZ += s.flinchSign * 0.10 * f;
        tgt.headX += 0.12 * f;
      }
      if (!paused) s.flinchT = Math.max(0, s.flinchT - safeDt);
    }
  }

  // Smooth exponential cross-fade (or direct analytical snap when paused)
  const alpha = paused ? 1.0 : 1.0 - Math.exp(-safeDt / tau);
  blendPose(s.cur, tgt, alpha);
  applyPoseToRig(rig, s.cur, safeDt, speed, yawVel, dead, rm);
  s.prevSpeed = speed;
}
