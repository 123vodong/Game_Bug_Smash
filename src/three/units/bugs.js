// units/bugs.js - Sculpted Bug Smash bestiary, lane creeps, auxiliary props, and cyber-office server structures.
// Author: Duke Nguyen (duc.nguyen@onethesis.com)
//
// All meshes are vertex-colored with baked ambient occlusion (white = team-tinted via instanceColor),
// merged into single BufferGeometries, and instanced by instanced.js.
import * as THREE from 'three';
import {
  paint, bakeAO, merge, bx, sp, ell, cyl, cone, torus, oct, chamferBox, limb, jointLeg, legs6,
} from './geo.js';

const DARK = 0x222630;
const INK = 0x14171f;
const STEEL = 0x8b98ae;
const RACK_DARK = 0x252c38;
const RACK_MID = 0x333c4d;
const COPPER = 0xb87344;

/** Build canonical Bug Bestiary geometries (instanced 1 draw call per active archetype). */
export function bestiaryGeos() {
  // 1. Null Pointer: hollow void "0" ring wraith with stark white-cyan inner rim and thin spider legs
  const bugNull = bakeAO(merge([
    // Tilted hollow void "0" ring abdomen (unmistakable hole from isometric 55-deg camera)
    torus(0.22, 0.068, 0, 0.30, -0.04, 0x1d1b29, 7, 16, Math.PI * 0.36, 0, 0),
    torus(0.185, 0.022, 0, 0.31, -0.04, 0xcff8ff, 6, 16, Math.PI * 0.36, 0, 0, 0, 1.35),
    // Diagonal null-slash across void center
    paint(new THREE.BoxGeometry(0.42, 0.024, 0.036).rotateX(Math.PI * 0.36).rotateZ(0.68).translate(0, 0.31, -0.04), 0xff46d4, 0, 1.15),
    // Sleek dark-void tapered thorax and 0x00 visor head
    ell(0.12, 0.9, 0.72, 1.15, 0, 0.21, 0.28, 0x262336),
    bx(0.15, 0.032, 0.04, 0, 0.23, 0.39, 0x7ef6ff, 0, 0.88),
    // Hovering glitch shards
    bx(0.06, 0.05, 0.06, 0.23, 0.42, 0.08, 0x9b5cff, 0, -1.35, 0, 1.4),
    bx(0.05, 0.05, 0.05, -0.22, 0.38, -0.16, 0xff46d4, 0, -1.35, 0, 3.7),
    // Sharp spider antennae & 6 thin articulated legs
    limb(0.04, 0.25, 0.36, 0.14, 0.44, 0.52, 0.009, INK, 0.55),
    limb(-0.04, 0.25, 0.36, -0.14, 0.44, 0.52, 0.009, INK, -0.55),
    ...legs6(0.18, 0.14, 0.40, INK, 0.013, 0.11),
  ]), 0, 0.52, 0.62);

  // 2. Memory Leak: oozing multi-bulb gelatinous puddle studded with jammed DDR RAM-stick spines
  const bugLeak = bakeAO(merge([
    // Oozing irregular puddle base skirt + multi-bulb swelling abdomen domes
    ell(0.32, 1.15, 0.24, 1.20, 0, 0.06, -0.02, 0x238f82),
    ell(0.24, 1.05, 0.86, 1.12, -0.02, 0.24, -0.04, 0x3ad6b8),
    ell(0.17, 1.0, 0.92, 0.96, 0.12, 0.25, 0.10, 0x62f2c8),
    ell(0.15, 0.95, 0.88, 1.0, -0.14, 0.22, -0.16, 0x2bb89f),
    sp(0.08, 0.04, 0.40, -0.06, 0x8efce2),
    // Wide vacant eyes
    sp(0.045, 0.08, 0.26, 0.28, 0xffffff, 0, 0.72),
    sp(0.045, -0.08, 0.26, 0.28, 0xffffff, 0, 0.72),
    sp(0.02, 0.08, 0.26, 0.32, INK),
    sp(0.02, -0.08, 0.26, 0.32, INK),
    // Primary jammed green PCB DDR RAM stick protruding diagonally from dorsal mass
    paint(new THREE.BoxGeometry(0.42, 0.10, 0.032).rotateZ(0.22).rotateY(0.18).translate(-0.02, 0.48, -0.04), 0x1f8236),
    paint(new THREE.BoxGeometry(0.38, 0.018, 0.038).rotateZ(0.22).rotateY(0.18).translate(-0.02, 0.43, -0.04), 0xffd23f), // gold pins
    ...[-0.12, 0, 0.12].map((ox) => paint(new THREE.BoxGeometry(0.065, 0.055, 0.042).rotateZ(0.22).rotateY(0.18).translate(ox - 0.02, 0.49, -0.04), INK)),
    // Secondary smaller jammed RAM spine
    paint(new THREE.BoxGeometry(0.26, 0.075, 0.026).rotateZ(-0.42).rotateY(-0.55).translate(0.13, 0.41, -0.16), 0x196e2c),
    paint(new THREE.BoxGeometry(0.24, 0.014, 0.032).rotateZ(-0.42).rotateY(-0.55).translate(0.13, 0.37, -0.16), 0xffd23f),
    // Dripping glowing cyan byte cubes beneath belly
    bx(0.055, 0.055, 0.055, 0.24, 0.06, 0.18, 0x54f4ff, 0, 1.15),
    bx(0.048, 0.048, 0.048, -0.25, 0.05, -0.12, 0x54f4ff, 0, 1.15),
    bx(0.042, 0.042, 0.042, 0.08, 0.05, -0.28, 0x72ffbe, 0, -1.15, 0, 2.3),
    ...legs6(0.12, 0.13, 0.34, 0x1e6b62, 0.018, 0.04),
  ]), 0, 0.56, 0.62);

  // 3. Race Condition: aerodynamic twin-stripe speedster beetle with 14 Hz horizontal phase-jitter double shell
  const bugRace = bakeAO(merge([
    // Sleek teardrop primary carapace
    ell(0.20, 0.92, 0.56, 1.62, 0, 0.20, -0.02, 0x2a3142),
    // Twin racing stripes (cyan + magenta)
    bx(0.052, 0.018, 0.52, 0.068, 0.312, -0.02, 0x36e6ff, 0, 0.86),
    bx(0.052, 0.018, 0.52, -0.068, 0.312, -0.02, 0xff4ad4, 0, 0.86),
    // Swept dual rear speedster tail fins
    limb(0.05, 0.25, -0.24, 0.16, 0.38, -0.54, 0.022, 0x36e6ff, 0, 0.85),
    limb(-0.05, 0.25, -0.24, -0.16, 0.38, -0.54, 0.022, 0xff4ad4, 0, 0.85),
    // Aerodynamic head + bright slit eyes
    ell(0.10, 0.92, 0.72, 1.15, 0, 0.18, 0.34, 0x1d2332),
    sp(0.03, 0.055, 0.22, 0.42, 0xffffff, 0, 0.95),
    sp(0.03, -0.055, 0.22, 0.42, 0xffffff, 0, 0.95),
    // Jittering ghost-phase offset double-shell ribs (aFx.x = 2.65 -> 14 Hz stepped lateral jitter)
    ell(0.18, 0.86, 0.46, 1.48, 0.14, 0.22, -0.02, 0x4ef6ff, 2.65, 0.65, 0, 1.2),
    ell(0.18, 0.86, 0.46, 1.48, -0.14, 0.22, -0.02, 0xff5ce1, -2.65, 0.65, 0, 2.7),
    // 8 splayed speedster legs (6 main + 2 forward sprint forelegs)
    ...legs6(0.15, 0.15, 0.38, INK, 0.014, 0.09),
    ...jointLeg(0.10, 0.15, 0.26, 0.24, 0.21, 0.38, 0.32, 0.015, 0.48, 0.012, INK, 1),
    ...jointLeg(-0.10, 0.15, 0.26, -0.24, 0.21, 0.38, -0.32, 0.015, 0.48, 0.012, INK, -1),
  ]), 0, 0.44, 0.62);

  // 4. Legacy Bug: heavy retro 1980s beige CRT / floppy-plated monolith crab-beetle
  const bugLegacy = bakeAO(merge([
    // Heavy under-carapace chassis
    ell(0.28, 1.08, 0.56, 1.28, 0, 0.22, -0.02, 0x4b473e),
    // Retro beige chamfered CRT monitor shell
    chamferBox(0.56, 0.42, 0.48, 0, 0.44, -0.04, 0xd8cfb8, 0.06),
    chamferBox(0.42, 0.30, 0.22, 0, 0.42, -0.32, 0xb8ad92, 0.04), // CRT rear cathode hump
    // Recessed dark-green phosphor CRT screen face + flickering dim scanlines
    bx(0.42, 0.28, 0.03, 0, 0.47, 0.20, 0x102216),
    bx(0.32, 0.022, 0.02, -0.02, 0.53, 0.22, 0x46e878, 0, -0.72, 0, 0.8),
    bx(0.24, 0.022, 0.02, -0.06, 0.47, 0.22, 0x46e878, 0, -0.72, 0, 2.2),
    bx(0.28, 0.022, 0.02, -0.04, 0.41, 0.22, 0x46e878, 0, 0.68),
    // 3.5-inch floppy-disk slot mouth with protruding dark floppy tab
    bx(0.30, 0.045, 0.04, 0, 0.27, 0.22, INK),
    bx(0.22, 0.018, 0.16, 0, 0.27, 0.30, 0x24344d),
    bx(0.08, 0.022, 0.06, 0, 0.275, 0.34, STEEL), // metal shutter
    // Rear oxidized copper heatsink ribs
    ...[-0.14, 0, 0.14].map((rx) => bx(0.035, 0.24, 0.08, rx, 0.42, -0.44, COPPER)),
    // Heavy oxidized copper pincer claws
    ...jointLeg(0.18, 0.20, 0.28, 0.32, 0.24, 0.44, 0.22, 0.20, 0.60, 0.034, COPPER, 0.4),
    ...jointLeg(-0.18, 0.20, 0.28, -0.32, 0.24, 0.44, -0.22, 0.20, 0.60, 0.034, COPPER, -0.4),
    // 6 heavy crab-beetle legs
    ...legs6(0.20, 0.18, 0.48, 0x3b3830, 0.030, 0.08),
  ]), 0, 0.68, 0.58);

  // 5. Heisenbug: asymmetric glitch-wing moth/mantis with quantized 12 Hz phase-flicker ribs
  const bugHeisen = bakeAO(merge([
    // Angular faceted violet-obsidian thorax + narrow waist + mantis head
    oct(0.18, 0.9, 0.78, 1.45, 0, 0.28, -0.04, 0x4c3582),
    oct(0.11, 0.9, 0.85, 1.0, 0, 0.32, 0.28, 0x6f4fd1),
    sp(0.04, 0.065, 0.36, 0.36, 0x8ef7ff, 0, 0.92),
    sp(0.04, -0.065, 0.36, 0.36, 0x8ef7ff, 0, 0.92),
    // Asymmetric Left Wing (broad solid faceted moth wing with violet trim)
    paint(new THREE.BoxGeometry(0.46, 0.02, 0.28).rotateZ(0.26).rotateY(-0.22).translate(-0.28, 0.42, -0.06), 0x8b62ff, 0.35),
    paint(new THREE.BoxGeometry(0.32, 0.022, 0.16).rotateZ(0.18).rotateY(0.16).translate(-0.22, 0.36, -0.24), 0x5c3cb8, 0.35),
    // Asymmetric Right Wing (fractured skeletal wireframe ribs with quantized 12 Hz flicker, phase >= 10)
    limb(0.08, 0.36, 0.02, 0.54, 0.52, -0.02, 0.016, 0x7ef8ff, 0.4, -1.25, 0, 12.0),
    limb(0.08, 0.34, -0.10, 0.48, 0.46, -0.24, 0.014, 0xd17bff, 0.4, -1.25, 0, 13.5),
    limb(0.54, 0.52, -0.02, 0.48, 0.46, -0.24, 0.012, 0x7ef8ff, 0.4, -1.25, 0, 11.2),
    limb(0.32, 0.44, -0.01, 0.28, 0.40, -0.18, 0.012, 0xd17bff, 0.4, -1.25, 0, 14.8),
    // Raised mantis scythe forelegs
    ...jointLeg(0.08, 0.28, 0.24, 0.18, 0.42, 0.36, 0.12, 0.22, 0.52, 0.015, 0x2e1f59, 0.6),
    ...jointLeg(-0.08, 0.28, 0.24, -0.18, 0.42, 0.36, -0.12, 0.22, 0.52, 0.015, 0x2e1f59, -0.6),
    // Floating "?" uncertainty halo
    paint(new THREE.TorusGeometry(0.065, 0.018, 6, 12, Math.PI * 1.45).translate(0, 0.68, 0), 0xffe6ff, 0, 1.25),
    sp(0.022, 0, 0.56, 0, 0xffe6ff, 0, 1.25),
    ...legs6(0.20, 0.14, 0.36, 0x261a4a, 0.013, 0.10),
  ]), 0, 0.72, 0.64);

  // 6. Classic Office Ladybug: glossy crimson dome, black elytra seam, 6 spots, pronotum collar, mandibles
  const bugLady = bakeAO(merge([
    ell(0.22, 1.02, 0.82, 1.18, 0, 0.22, -0.02, 0xe0282e),
    bx(0.016, 0.016, 0.48, 0, 0.39, -0.02, INK),
    // 6 symmetrical black elytra spots
    sp(0.048, 0.11, 0.35, 0.08, INK), sp(0.048, -0.11, 0.35, 0.08, INK),
    sp(0.044, 0.13, 0.31, -0.09, INK), sp(0.044, -0.13, 0.31, -0.09, INK),
    sp(0.038, 0.08, 0.28, -0.20, INK), sp(0.038, -0.08, 0.28, -0.20, INK),
    // Pronotum collar + white cheek dots + head + mandibles
    ell(0.13, 1.12, 0.72, 0.62, 0, 0.22, 0.22, INK),
    sp(0.032, 0.085, 0.25, 0.24, 0xf2f4f8), sp(0.032, -0.085, 0.25, 0.24, 0xf2f4f8),
    ell(0.085, 1.0, 0.8, 0.9, 0, 0.18, 0.31, INK),
    sp(0.024, 0.048, 0.21, 0.37, 0xffffff, 0, 0.72), sp(0.024, -0.048, 0.21, 0.37, 0xffffff, 0, 0.72),
    limb(0.04, 0.15, 0.36, 0.07, 0.14, 0.44, 0.016, 0x3b2d26),
    limb(-0.04, 0.15, 0.36, -0.07, 0.14, 0.44, 0.016, 0x3b2d26),
    limb(0.03, 0.23, 0.35, 0.12, 0.40, 0.49, 0.008, INK, 0.55),
    limb(-0.03, 0.23, 0.35, -0.12, 0.40, 0.49, 0.008, INK, -0.55),
    ...legs6(0.15, 0.13, 0.31, INK, 0.014, 0.06),
  ]), 0, 0.44, 0.66);

  // 7. Critical / Dead Bug: jagged crimson-and-hazard-yellow horned scarab with glowing X eyes & crash shards
  const bugCrit = bakeAO(merge([
    ell(0.24, 1.04, 0.68, 1.38, 0, 0.24, -0.02, 0x2a141b),
    // Hazard-yellow & crimson dorsal chevrons
    bx(0.38, 0.03, 0.10, 0, 0.39, 0.12, 0xffcc1f),
    bx(0.36, 0.03, 0.10, 0, 0.40, -0.04, 0xd62436),
    bx(0.30, 0.03, 0.09, 0, 0.38, -0.19, 0xffcc1f),
    // Spiked dorsal crash-dump shards
    cone(0.055, 0.24, 0, 0.50, -0.02, 0xff2c42, 5, -0.28, 0, 0),
    cone(0.045, 0.20, 0.13, 0.44, -0.14, 0xffcc1f, 5, -0.35, 0, -0.32),
    cone(0.045, 0.20, -0.13, 0.44, -0.14, 0xffcc1f, 5, -0.35, 0, 0.32),
    // Armored head + glowing crimson X warning eyes (1.55x HDR)
    ell(0.12, 1.0, 0.8, 1.0, 0, 0.22, 0.34, 0x1c1216),
    paint(new THREE.BoxGeometry(0.075, 0.018, 0.02).rotateZ(0.78).translate(0.068, 0.26, 0.44), 0xff2b3d, 0, 1.55),
    paint(new THREE.BoxGeometry(0.075, 0.018, 0.02).rotateZ(-0.78).translate(0.068, 0.26, 0.44), 0xff2b3d, 0, 1.55),
    paint(new THREE.BoxGeometry(0.075, 0.018, 0.02).rotateZ(0.78).translate(-0.068, 0.26, 0.44), 0xff2b3d, 0, 1.55),
    paint(new THREE.BoxGeometry(0.075, 0.018, 0.02).rotateZ(-0.78).translate(-0.068, 0.26, 0.44), 0xff2b3d, 0, 1.55),
    // Heavy curved rhinoceros mandibles
    ...jointLeg(0.08, 0.18, 0.40, 0.16, 0.22, 0.54, 0.07, 0.26, 0.66, 0.026, 0xe8d5b7),
    ...jointLeg(-0.08, 0.18, 0.40, -0.16, 0.22, 0.54, -0.07, 0.26, 0.66, 0.026, 0xe8d5b7),
    ...legs6(0.18, 0.16, 0.42, 0x24161b, 0.022, 0.09),
  ]), 0, 0.62, 0.58);

  return { bugNull, bugLeak, bugRace, bugLegacy, bugHeisen, bugLady, bugCrit };
}

export function minionGeos() {
  // Melee lane creep: armored ladybug-beetle with domed spotted/chevron carapace, mandibles, antennae, 6 articulated legs
  const melee = bakeAO(merge([
    // Sculpted domed carapace (mid-slate shell so white team chevrons & collar pop clearly under team instanceColor)
    ell(0.21, 1.0, 0.68, 1.42, 0, 0.21, -0.02, 0x8f96a6),
    // Central elytra seam
    bx(0.016, 0.016, 0.52, 0, 0.352, -0.02, INK),
    // White team-tinted dorsal chevron armor plates + ladybug spot accents
    bx(0.32, 0.02, 0.085, 0, 0.336, 0.09, 0xffffff),
    bx(0.28, 0.02, 0.075, 0, 0.320, -0.09, 0xffffff),
    sp(0.036, 0.11, 0.30, -0.18, INK), sp(0.036, -0.11, 0.30, -0.18, INK),
    // Armored pronotum collar & head capsule
    ell(0.13, 1.1, 0.72, 0.58, 0, 0.22, 0.24, 0x383d4a),
    ell(0.095, 1.0, 0.82, 0.95, 0, 0.18, 0.35, 0x262933),
    sp(0.028, 0.058, 0.22, 0.42, 0xff4c54, 0, 0.84),
    sp(0.028, -0.058, 0.22, 0.42, 0xff4c54, 0, 0.84),
    // Articulated forward curved mandibles
    ...jointLeg(0.05, 0.14, 0.40, 0.10, 0.14, 0.48, 0.055, 0.13, 0.56, 0.022, 0xe0d8c6),
    ...jointLeg(-0.05, 0.14, 0.40, -0.10, 0.14, 0.48, -0.055, 0.13, 0.56, 0.022, 0xe0d8c6),
    // Swept segmented antennae
    ...jointLeg(0.04, 0.24, 0.40, 0.11, 0.38, 0.50, 0.18, 0.46, 0.62, 0.009, DARK, 0.5),
    ...jointLeg(-0.04, 0.24, 0.40, -0.11, 0.38, 0.50, -0.18, 0.46, 0.62, 0.009, DARK, -0.5),
    ...legs6(0.16, 0.15, 0.36, DARK, 0.017, 0.075),
  ]), 0, 0.46, 0.62);

  // Ranged caster lane creep: domed spotted ladybug drone-spitter with tilted micro-wing shrouds & glowing syntax emitter
  const ranged = bakeAO(merge([
    // Glossy team-tinted domed ladybug shell (white = full team tint)
    ell(0.20, 1.02, 0.80, 1.18, 0, 0.22, -0.02, 0xffffff),
    bx(0.015, 0.016, 0.44, 0, 0.376, -0.02, INK),
    // Crisp black ladybug carapace spots
    sp(0.044, 0.10, 0.34, 0.07, INK), sp(0.044, -0.10, 0.34, 0.07, INK),
    sp(0.040, 0.12, 0.29, -0.10, INK), sp(0.040, -0.12, 0.29, -0.10, INK),
    // Flanking tilted micro-ducted hover shrouds
    cyl(0.062, 0.068, 0.05, 0.24, 0.25, -0.02, 0x2e3545, 8, 0, 0, -0.35),
    cyl(0.062, 0.068, 0.05, -0.24, 0.25, -0.02, 0x2e3545, 8, 0, 0, 0.35),
    // Pronotum collar, head, white cheek dots, mandibles & curling antennae
    ell(0.11, 1.08, 0.76, 0.60, 0, 0.21, 0.21, INK),
    ell(0.088, 1.0, 0.82, 0.92, 0, 0.18, 0.30, INK),
    sp(0.024, 0.052, 0.21, 0.36, 0xffffff, 0, 0.78),
    sp(0.024, -0.052, 0.21, 0.36, 0xffffff, 0, 0.78),
    limb(0.035, 0.15, 0.35, 0.06, 0.14, 0.43, 0.014, STEEL),
    limb(-0.035, 0.15, 0.35, -0.06, 0.14, 0.43, 0.014, STEEL),
    limb(0.03, 0.23, 0.33, 0.12, 0.42, 0.47, 0.008, DARK, 0.55),
    limb(-0.03, 0.23, 0.33, -0.12, 0.42, 0.47, 0.008, DARK, -0.55),
    // Rear elevated syntax-spitter nozzle & selective-bloom tip (1.28x HDR)
    limb(0, 0.28, -0.20, 0, 0.50, -0.40, 0.036, 0x4d566e),
    torus(0.048, 0.014, 0, 0.48, -0.39, STEEL, 5, 10, 0.65, 0, 0),
    oct(0.058, 1.0, 1.0, 1.0, 0, 0.53, -0.43, 0xffffff, 0, 1.28),
    ...legs6(0.14, 0.12, 0.29, INK, 0.013, 0.055),
  ]), 0, 0.56, 0.64);

  // Siege lane creep: heavy wheeled Legacy Printer / Armored Tank Bug with COBOL plaque & rhino-horn cannon
  const siege = bakeAO(merge([
    // Armored beetle chassis hull
    ell(0.28, 1.06, 0.52, 1.48, 0, 0.26, -0.02, 0x6c7484),
    // 4 chunky rubberized treads/wheels
    cyl(0.11, 0.11, 0.08, 0.31, 0.11, 0.22, INK, 10, 0, 0, Math.PI / 2),
    cyl(0.11, 0.11, 0.08, -0.31, 0.11, 0.22, INK, 10, 0, 0, Math.PI / 2),
    cyl(0.11, 0.11, 0.08, 0.31, 0.11, -0.24, INK, 10, 0, 0, Math.PI / 2),
    cyl(0.11, 0.11, 0.08, -0.31, 0.11, -0.24, INK, 10, 0, 0, Math.PI / 2),
    // Stepped overlapping dorsal carapace armor plates (team-tinted front crest)
    chamferBox(0.54, 0.07, 0.28, 0, 0.41, 0.16, 0xffffff, 0.04),
    chamferBox(0.50, 0.07, 0.26, 0, 0.44, -0.10, 0xcad2df, 0.04),
    // Retro beige Legacy Printer paper-feed hood + COBOL nameplate (warm ivory chroma preserved under team tint)
    chamferBox(0.42, 0.14, 0.24, 0, 0.47, -0.30, 0xe4cfa2, 0.03),
    bx(0.32, 0.03, 0.04, 0, 0.55, -0.28, INK), // paper feed slot
    bx(0.26, 0.028, 0.09, 0, 0.48, 0.18, 0x3b352a), // COBOL nameplate
    // Armored head + glowing red optics
    ell(0.14, 1.0, 0.82, 0.92, 0, 0.25, 0.45, 0x302e36),
    sp(0.035, 0.072, 0.29, 0.55, 0xff424c, 0, 0.86),
    sp(0.035, -0.072, 0.29, 0.55, 0xff424c, 0, 0.86),
    // Elevated heavy rhino-horn projectile cannon barrel + selective-bloom muzzle core
    cyl(0.048, 0.095, 0.54, 0, 0.50, 0.48, 0x4d566c, 8, Math.PI / 2 - 0.46, 0, 0),
    torus(0.062, 0.016, 0, 0.61, 0.68, STEEL, 6, 10, -0.46, 0, 0),
    sp(0.048, 0, 0.64, 0.72, 0xffffff, 0, 1.18),
    ...legs6(0.21, 0.20, 0.46, DARK, 0.028, 0.07),
  ]), 0, 0.68, 0.58);

  // Fallback jungle monster: sculpted armored office beetle (never a plain sphere!)
  const monster = bakeAO(merge([
    ell(0.27, 1.04, 0.72, 1.32, 0, 0.26, -0.02, 0xffffff),
    bx(0.018, 0.018, 0.56, 0, 0.44, -0.02, DARK),
    chamferBox(0.38, 0.05, 0.16, 0, 0.42, 0.08, 0xd8dee8, 0.03),
    chamferBox(0.32, 0.05, 0.14, 0, 0.40, -0.14, 0xc2cbd9, 0.03),
    ell(0.13, 1.0, 0.8, 0.95, 0, 0.24, 0.36, 0x2c303c),
    sp(0.042, 0.08, 0.29, 0.45, 0xffe46b, 0, 0.86),
    sp(0.042, -0.08, 0.29, 0.45, 0xffe46b, 0, 0.86),
    limb(0.06, 0.18, 0.42, 0.12, 0.20, 0.56, 0.024, 0xe0d8c6),
    limb(-0.06, 0.18, 0.42, -0.12, 0.20, 0.56, 0.024, 0xe0d8c6),
    ...legs6(0.18, 0.16, 0.42, DARK, 0.022, 0.08),
  ]), 0, 0.52, 0.62);

  // Placed office object (kind 'obj' fallback): tapered ceramic coffee mug on saucer
  const misc = bakeAO(merge([
    cyl(0.25, 0.26, 0.025, 0, 0.013, 0, 0xdce2ec, 12),
    cyl(0.20, 0.16, 0.30, 0, 0.17, 0, 0xffffff, 12),
    cyl(0.175, 0.175, 0.02, 0, 0.315, 0, 0x5c3a1e, 12),
    torus(0.095, 0.026, 0.22, 0.18, 0, 0xffffff, 6, 12),
  ]), 0, 0.34, 0.68);

  // Pet: sculpted glossy yellow Rubber Duck
  const duck = bakeAO(merge([
    ell(0.18, 1.02, 0.78, 1.24, 0, 0.16, -0.02, 0xffd21f),
    ell(0.11, 0.96, 1.0, 1.04, 0, 0.37, 0.12, 0xffd21f),
    // Sculpted two-part orange duck bill
    ell(0.075, 1.15, 0.32, 0.92, 0, 0.355, 0.23, 0xff8217),
    ell(0.055, 1.0, 0.26, 0.82, 0, 0.335, 0.22, 0xe56e0c),
    sp(0.020, 0.058, 0.41, 0.19, INK), sp(0.020, -0.058, 0.41, 0.19, INK),
    // Swept sculpted wing bevels & upturned tail
    ell(0.08, 0.62, 0.56, 1.38, 0.16, 0.20, -0.03, 0xf0b800),
    ell(0.08, 0.62, 0.56, 1.38, -0.16, 0.20, -0.03, 0xf0b800),
    cone(0.065, 0.14, 0, 0.26, -0.23, 0xffd21f, 6, -0.82, 0, 0),
  ]), 0, 0.48, 0.72);

  // Ward: brushed-metal telescopic CCTV security camera with lens hood & blinking REC LED
  const ward = bakeAO(merge([
    cyl(0.11, 0.14, 0.04, 0, 0.02, 0, 0x3b4254, 8),
    cyl(0.022, 0.030, 0.50, 0, 0.27, 0, STEEL, 6),
    chamferBox(0.16, 0.13, 0.28, 0, 0.56, 0.03, 0xffffff, 0.025),
    bx(0.18, 0.02, 0.12, 0, 0.635, 0.14, 0x303644), // sun-hood visor
    cyl(0.058, 0.062, 0.06, 0, 0.555, 0.19, INK, 10, Math.PI / 2, 0, 0),
    sp(0.040, 0, 0.555, 0.225, 0xffffff, 0, 1.15), // optical sensor glint
    sp(0.022, 0.058, 0.61, 0.14, 0xff2b38, 0, -0.88, 0, 2.4), // blinking REC LED
  ]), 0, 0.66, 0.64);

  // Practice dummy: weighted octagonal steel base, composite torso, target rings, bug sticker
  const dummy = bakeAO(merge([
    cyl(0.30, 0.35, 0.08, 0, 0.04, 0, 0x454d5c, 8),
    cyl(0.045, 0.055, 0.40, 0, 0.26, 0, 0x7c6244, 6),
    cyl(0.20, 0.22, 0.48, 0, 0.64, 0, 0xd4b27c, 10),
    torus(0.215, 0.015, 0, 0.64, 0, 0xe04248, 5, 12, Math.PI / 2, 0, 0),
    bx(0.64, 0.08, 0.08, 0, 0.74, 0, 0x856642),
    sp(0.14, 0, 0.99, 0, 0xd4b27c),
    bx(0.22, 0.05, 0.03, 0, 0.99, 0.13, 0x363d4c),
    ell(0.075, 1.0, 0.8, 1.25, 0, 0.64, 0.21, 0x62d957),
    sp(0.034, 0, 0.64, 0.29, 0x266326),
    ...[-1, 1].flatMap((s) => [-0.05, 0, 0.05].map((z) => limb(s * 0.05, 0.64 + z, 0.22, s * 0.13, 0.64 + z * 1.6, 0.22, 0.007, 0x266326))),
  ]), 0, 1.12, 0.62);

  // Production Super Minion ("Production Mech"): heavy armored cyber-office beetle-golem with
  // broad team-tinted server-armor pauldrons, glowing gold chest reactor, dual piston-gauntlet crushers,
  // dorsal exhaust fins, and armored visor optics.
  const superMinion = bakeAO(merge([
    // Heavy quad-tracked lower armored chassis & dark steel treads
    chamferBox(0.62, 0.20, 0.72, 0, 0.16, 0, 0x262d3d, 0.05),
    chamferBox(0.14, 0.16, 0.76, 0.34, 0.10, 0, INK, 0.03),
    chamferBox(0.14, 0.16, 0.76, -0.34, 0.10, 0, INK, 0.03),
    // Broad sculpted bipedal/mech torso hull with server-blade ribbing
    chamferBox(0.68, 0.44, 0.56, 0, 0.48, -0.02, 0x333c4f, 0.07),
    chamferBox(0.56, 0.10, 0.50, 0, 0.74, -0.04, 0x454f66, 0.04),
    // Broad chamfered team-tinted armor pauldrons (white -> team instanceColor)
    chamferBox(0.28, 0.30, 0.44, 0.44, 0.62, -0.02, 0xffffff, 0.05),
    chamferBox(0.28, 0.30, 0.44, -0.44, 0.62, -0.02, 0xffffff, 0.05),
    bx(0.06, 0.24, 0.36, 0.58, 0.62, -0.02, 0xf0d58a), // gold pauldron trim
    bx(0.06, 0.24, 0.36, -0.58, 0.62, -0.02, 0xf0d58a),
    // Reinforced gold-trimmed chest reactor core (1.35x selective bloom)
    chamferBox(0.32, 0.26, 0.12, 0, 0.50, 0.26, 0x1b202b, 0.03),
    torus(0.115, 0.022, 0, 0.50, 0.32, 0xf0d58a, 6, 12),
    oct(0.088, 1.0, 1.12, 0.85, 0, 0.50, 0.33, 0xffe46b, 0, 1.35),
    // Armored angular head cowl & glowing visor optics
    chamferBox(0.34, 0.20, 0.30, 0, 0.86, 0.08, 0x252c3a, 0.04),
    chamferBox(0.26, 0.055, 0.06, 0, 0.86, 0.23, 0x72f6ff, 0.014, 0, 1.25),
    // Dorsal cooling exhaust fins + upright team-tinted antenna crest
    ...[-0.14, 0, 0.14].map((rx) => bx(0.045, 0.24, 0.22, rx, 0.82, -0.26, COPPER)),
    cone(0.055, 0.22, 0, 1.05, 0.02, 0xffffff, 4, -0.22, 0, 0),
    // Dual heavy forward hydraulic piston-gauntlet crushers
    limb(0.42, 0.56, 0.04, 0.46, 0.38, 0.34, 0.052, STEEL),
    limb(-0.42, 0.56, 0.04, -0.46, 0.38, 0.34, 0.052, STEEL),
    chamferBox(0.22, 0.22, 0.32, 0.46, 0.34, 0.48, 0xffffff, 0.04),
    chamferBox(0.22, 0.22, 0.32, -0.46, 0.34, 0.48, 0xffffff, 0.04),
    bx(0.16, 0.16, 0.08, 0.46, 0.34, 0.65, 0xffc633, 0, 0.95),
    bx(0.16, 0.16, 0.08, -0.46, 0.34, 0.65, 0xffc633, 0, 0.95),
  ]), 0, 1.18, 0.54);

  return { melee, ranged, siege, superMinion, monster, misc, duck, ward, dummy, ...bestiaryGeos() };
}

/** Build one face (+z) of recessed 42U server blades (structural chassis only; LEDs live in ledBay). */
function rackFace(w, y0, slots, slotH) {
  const out = [];
  const z = w * 0.5 + 0.006;
  for (let i = 0; i < slots; i++) {
    const y = y0 + (i + 0.5) * slotH;
    // Recessed server blade faceplate
    out.push(bx(w * 0.76, slotH * 0.72, 0.032, 0, y, z, i % 2 ? RACK_DARK : RACK_MID));
    // Intake ventilation louvre slit
    out.push(bx(w * 0.34, 0.022, 0.02, w * 0.13, y - slotH * 0.14, z + 0.018, INK));
    // Rack pull-tab bezel accent
    out.push(bx(0.025, slotH * 0.52, 0.024, -w * 0.34, y, z + 0.016, STEEL));
  }
  return out;
}

/** Build one face (+z) of HP-reactive drive-bay status LEDs with staggered blink phases. */
function ledFace(w, y0, slots, slotH, seedBase) {
  const out = [];
  const z = w * 0.5 + 0.030;
  for (let i = 0; i < slots; i++) {
    const y = y0 + (i + 0.5) * slotH;
    // Crisp drive-activity LED bar (white = tinted by tower HP status in structures.js; aFx.y = -0.84 stays < 0.88 idle)
    out.push(bx(w * 0.26, slotH * 0.20, 0.022, -w * 0.14, y + slotH * 0.12, z, 0xffffff, 0, -0.84, 0, seedBase + i * 1.37));
  }
  return out;
}

const rotYList = (list, a) => list.map((g) => g.clone().rotateY(a));

export function towerGeos() {
  const W = 0.96;

  // 1. Server Rack Tower Body (beveled stepped server-plinth base, chamfered 42U rack, corner rails, vents)
  const face0 = rackFace(W, 0.42, 8, 0.265);
  const cornerRails = [];
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      cornerRails.push(bx(0.11, 2.38, 0.11, sx * (W * 0.47), 1.56, sz * (W * 0.47), STEEL));
      // Diagonal plinth cooling-fin buttresses
      cornerRails.push(paint(
        new THREE.BoxGeometry(0.10, 0.30, 0.24).rotateY(Math.atan2(sx, sz)).translate(sx * 0.50, 0.22, sz * 0.50),
        0x485266,
      ));
    }
  }
  // Cardinal cooling fins around octagonal base plinth
  const plinthFins = [0, 1, 2, 3].map((i) => {
    const a = (i * Math.PI) * 0.5;
    return paint(new THREE.BoxGeometry(0.24, 0.22, 0.12).rotateY(a).translate(Math.sin(a) * 0.62, 0.16, Math.cos(a) * 0.62), 0x3b4456);
  });

  const body = bakeAO(merge([
    // Stepped beveled octagonal heatsink server-plinth base (fits STRUCTURE_RADIUS.tower = 0.70)
    cyl(0.72, 0.78, 0.16, 0, 0.08, 0, 0x373f4f, 8, 0, Math.PI / 8, 0),
    cyl(0.60, 0.68, 0.18, 0, 0.25, 0, 0x4b556b, 8, 0, Math.PI / 8, 0),
    ...plinthFins,
    // Chamfered 42U powder-coated steel server rack cabinet
    chamferBox(W, 2.32, W, 0, 1.52, 0, 0x2c3445, 0.06),
    ...cornerRails,
    // Upper and lower team-colored structural collars (white -> tinted by team in structures.js)
    chamferBox(1.08, 0.12, 1.08, 0, 0.39, 0, 0xffffff, 0.08),
    chamferBox(1.10, 0.15, 1.10, 0, 2.68, 0, 0xffffff, 0.09),
    // Recessed server blade arrays on all 4 sides
    ...face0,
    ...rotYList(rackFace(W, 0.42, 8, 0.265), Math.PI / 2),
    ...rotYList(rackFace(W, 0.42, 8, 0.265), Math.PI),
    ...rotYList(rackFace(W, 0.42, 8, 0.265), -Math.PI / 2),
    // Side exhaust louvre ducts (visual source of progressive damage smoke plumes)
    bx(0.08, 0.34, 0.34, W * 0.52, 1.62, 0, 0x1b202b),
    bx(0.08, 0.34, 0.34, -W * 0.52, 1.62, 0, 0x1b202b),
    // Twin roof patch-cable conduits arching to top turret pedestal
    limb(0.32, 2.74, 0.32, 0.20, 3.00, 0.20, 0.022, INK),
    limb(-0.32, 2.74, -0.32, -0.20, 3.00, -0.20, 0.022, INK),
    limb(0.32, 2.74, -0.32, 0.20, 2.98, -0.20, 0.018, 0x4b556b),
    // Top beveled octagonal turret gimbal pedestal
    cyl(0.24, 0.34, 0.24, 0, 2.86, 0, 0x3b4458, 8, 0, Math.PI / 8, 0),
    cyl(0.16, 0.22, 0.10, 0, 3.02, 0, STEEL, 8),
  ]), 0, 3.05, 0.56);

  // 2. HP-Reactive Status-LED Bay Array (separate batch so color shifts Green -> Amber -> Crimson independently of rack body)
  const ledBay = merge([
    ...ledFace(W, 0.42, 8, 0.265, 0.0),
    ...rotYList(ledFace(W, 0.42, 8, 0.265, 2.9), Math.PI / 2),
    ...rotYList(ledFace(W, 0.42, 8, 0.265, 5.7), Math.PI),
    ...rotYList(ledFace(W, 0.42, 8, 0.265, 8.3), -Math.PI / 2),
  ]);

  // 3. Articulated Top Optical Turret / Parabolic Dish Head (gimbal pivot centered at origin; rendered at y = TOWER_HEAD_Y = 3.22)
  const crystal = bakeAO(merge([
    // Gimbal yoke arms & armored turret housing
    bx(0.36, 0.10, 0.24, 0, 3.08, -0.04, 0x343d4f),
    chamferBox(0.32, 0.24, 0.34, 0, 3.22, -0.06, 0x49546b, 0.04),
    // Parabolic optical dish reflector collar facing +Z
    cyl(0.27, 0.16, 0.18, 0, 3.22, 0.16, 0x394356, 12, Math.PI / 2, 0, 0),
    torus(0.26, 0.030, 0, 3.22, 0.24, STEEL, 6, 14),
    // Cantilevered upper/lower optical focus fins
    bx(0.05, 0.12, 0.28, 0, 3.38, 0.14, STEEL),
    bx(0.05, 0.10, 0.22, 0, 3.07, 0.14, 0x4b556b),
    // Forward optical lens emitter core (white + glow = 1.05 -> idle < 0.92, target lock blooms cleanly at ~1.75x)
    cyl(0.09, 0.13, 0.16, 0, 3.22, 0.22, 0xffffff, 10, Math.PI / 2, 0, 0, 0, 0.95),
    oct(0.105, 1.0, 1.0, 1.15, 0, 3.22, 0.30, 0xffffff, 0, 1.20),
  ]), 2.98, 3.46, 0.72);
  crystal.translate(0, -3.22, 0);

  // 4. Rotating Cooling-Dish Stabilizer Ring & Focus Fins around turret head (centered at y = 0; rendered at y = 3.22)
  const ring = merge([
    torus(0.46, 0.022, 0, 0, 0, 0xffffff, 5, 16, Math.PI / 2, 0, 0),
    bx(0.18, 0.036, 0.05, 0.50, 0, 0, 0xffffff),
    bx(0.18, 0.036, 0.05, -0.50, 0, 0, 0xffffff),
    bx(0.05, 0.036, 0.18, 0, 0, 0.50, 0xffffff),
    bx(0.05, 0.036, 0.18, 0, 0, -0.50, 0xffffff),
  ]);

  // 5. Production Core (Nexus) Mainframe Pedestal (multi-tier architectural glass/metal server mainframe)
  const conduits = [];
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) * 0.5 + Math.PI / 4;
    const cs = Math.cos(a), sn = Math.sin(a);
    conduits.push(paint(new THREE.BoxGeometry(0.24, 0.12, 0.62).rotateY(a).translate(sn * 1.12, 0.06, cs * 1.12), 0x3b4456));
    conduits.push(paint(new THREE.BoxGeometry(0.07, 0.135, 0.52).rotateY(a).translate(sn * 1.12, 0.065, cs * 1.12), 0xffffff, 0, 0.55));
    // Diagonal vertical corner stanchions rising along mainframe
    conduits.push(paint(new THREE.BoxGeometry(0.14, 1.72, 0.14).rotateY(a).translate(sn * 0.86, 1.06, cs * 0.86), STEEL));
  }
  // Vertical cooling fins along rear and sides
  const coreFins = [];
  for (let i = -2; i <= 2; i++) {
    coreFins.push(bx(0.06, 0.84, 0.12, i * 0.24, 1.48, -0.78, 0x4c566b));
  }
  // Angled front Live Status Monitor panel with recessed bezel & uptime graph bars (glow <= 0.72, sub-bloom)
  const monitor = [
    bx(1.18, 0.62, 0.08, 0, 1.38, 0.76, 0x161b26),
    bx(1.06, 0.48, 0.04, 0, 1.38, 0.80, 0x0b1018),
    ...[0, 1, 2, 3, 4, 5].map((i) => {
      const h = 0.12 + ((i * 29 + 11) % 7) * 0.045;
      return bx(0.11, h, 0.03, -0.37 + i * 0.148, 1.19 + h * 0.5, 0.825, 0xffffff, 0, 0.72);
    }),
  ];

  const cbody = bakeAO(merge([
    // Stepped octagonal raised-floor dais (STRUCTURE_RADIUS.core = 1.15)
    cyl(1.18, 1.28, 0.14, 0, 0.07, 0, 0x323a4a, 8, 0, Math.PI / 8, 0),
    cyl(1.02, 1.12, 0.16, 0, 0.22, 0, 0x454f64, 8, 0, Math.PI / 8, 0),
    ...conduits,
    // Heavy twin-tier chamfered mainframe server housing
    chamferBox(1.74, 0.86, 1.48, 0, 0.73, 0, 0x2c3446, 0.14),
    chamferBox(1.42, 0.86, 1.24, 0, 1.56, -0.02, 0x3b4459, 0.12),
    // Team-tinted architectural crown bands
    chamferBox(1.80, 0.12, 1.54, 0, 1.14, 0, 0xffffff, 0.14),
    chamferBox(1.48, 0.12, 1.30, 0, 2.02, -0.02, 0xffffff, 0.12),
    ...monitor,
    ...coreFins,
    // Dual lateral turbine cooling fan housings + spoke hubs
    cyl(0.28, 0.28, 0.12, 0.90, 0.72, 0, 0x252c38, 12, 0, 0, Math.PI / 2),
    cyl(0.28, 0.28, 0.12, -0.90, 0.72, 0, 0x252c38, 12, 0, 0, Math.PI / 2),
    torus(0.27, 0.032, 0.96, 0.72, 0, STEEL, 6, 12, 0, Math.PI / 2, 0),
    torus(0.27, 0.032, -0.96, 0.72, 0, STEEL, 6, 12, 0, Math.PI / 2, 0),
    bx(0.04, 0.44, 0.06, 0.96, 0.72, 0, 0x626f86), bx(0.04, 0.06, 0.44, 0.96, 0.72, 0, 0x626f86),
    bx(0.04, 0.44, 0.06, -0.96, 0.72, 0, 0x626f86), bx(0.04, 0.06, 0.44, -0.96, 0.72, 0, 0x626f86),
    // Twin roof uplink antennas & central reactor containment socket
    limb(0.56, 2.06, -0.18, 0.74, 2.66, -0.22, 0.020, INK),
    limb(-0.56, 2.06, -0.18, -0.74, 2.66, -0.22, 0.020, INK),
    cyl(0.42, 0.56, 0.24, 0, 2.16, -0.02, 0x2d3547, 8, 0, Math.PI / 8, 0),
    torus(0.42, 0.038, 0, 2.28, -0.02, STEEL, 6, 14, Math.PI / 2, 0, 0),
  ]), 0, 2.68, 0.52);

  // 6. Production Core Reactor Prism (faceted processor core + metallic containment corner brackets)
  const ccrystal = merge([
    oct(0.42, 0.78, 1.38, 0.78, 0, 2.72, -0.02, 0xffffff, 0, 1.25),
    oct(0.24, 1.05, 0.72, 1.05, 0, 2.72, -0.02, 0xffffff, 0, 1.45),
    // 4 brushed-steel containment clips around the floating crystal
    ...[0, 1, 2, 3].map((i) => {
      const a = (i * Math.PI) * 0.5 + Math.PI / 4;
      return paint(new THREE.BoxGeometry(0.06, 0.44, 0.06).rotateY(a).translate(Math.sin(a) * 0.38, 2.72, -0.02 + Math.cos(a) * 0.38), STEEL);
    }),
  ]);

  // 7. Counter-Rotating Holographic Uptime Gyro Ring (centered at origin so structures.js pitches & counter-rotates 2 rings per core)
  const cRings = merge([
    torus(0.92, 0.026, 0, 0, 0, 0xffffff, 5, 24, Math.PI / 2, 0, 0),
    ...[0, 1, 2, 3].map((i) => {
      const a = (i * Math.PI) * 0.5;
      return paint(new THREE.BoxGeometry(0.22, 0.05, 0.075).rotateY(a).translate(Math.sin(a) * 0.92, 0, Math.cos(a) * 0.92), 0xffffff);
    }),
  ]);

  // 8. Deploy Gate Inhibitor (beveled octagonal armored gate plinth R=0.62, central data-conduit housing,
  // twin inward-leaning deployment pylons, recessed drive-vent louvres, team-colored collar trim)
  const inhibPylons = [];
  for (const sx of [-1, 1]) {
    // Flanking angled deployment pylon leaning inward toward the commit-prism
    inhibPylons.push(
      paint(
        new THREE.BoxGeometry(0.22, 1.48, 0.30).rotateZ(sx * 0.22).translate(sx * 0.46, 0.96, 0),
        0x323b4e,
      ),
    );
    inhibPylons.push(
      paint(
        new THREE.BoxGeometry(0.09, 1.24, 0.16).rotateZ(sx * 0.22).translate(sx * 0.36, 0.98, 0),
        0xffffff,
      ),
    );
    // Pylon outer steel brace fin
    inhibPylons.push(
      paint(
        new THREE.BoxGeometry(0.08, 0.72, 0.20).rotateZ(sx * 0.34).translate(sx * 0.60, 0.56, 0),
        STEEL,
      ),
    );
  }
  const ibody = bakeAO(merge([
    // Beveled octagonal armored gate plinth (matches STRUCTURE_RADIUS.inhibitor = 62 -> 0.62 world units)
    cyl(0.64, 0.72, 0.14, 0, 0.07, 0, 0x2f3747, 8, 0, Math.PI / 8, 0),
    cyl(0.54, 0.62, 0.16, 0, 0.22, 0, 0x454f64, 8, 0, Math.PI / 8, 0),
    // Team-tinted base collar trim (white -> team instanceColor)
    cyl(0.58, 0.60, 0.08, 0, 0.33, 0, 0xffffff, 8, 0, Math.PI / 8, 0),
    // Low-profile central data-conduit housing with recessed drive-vent louvres
    chamferBox(0.58, 0.82, 0.54, 0, 0.76, 0, 0x283040, 0.06),
    bx(0.42, 0.05, 0.04, 0, 0.58, 0.27, INK),
    bx(0.42, 0.05, 0.04, 0, 0.74, 0.27, INK),
    bx(0.42, 0.05, 0.04, 0, 0.90, 0.27, INK),
    bx(0.42, 0.05, 0.04, 0, 0.58, -0.27, INK),
    bx(0.42, 0.05, 0.04, 0, 0.74, -0.27, INK),
    bx(0.42, 0.05, 0.04, 0, 0.90, -0.27, INK),
    // Central emitter containment collar at top of housing
    cyl(0.24, 0.30, 0.14, 0, 1.24, 0, STEEL, 8, 0, Math.PI / 8, 0),
    torus(0.25, 0.025, 0, 1.32, 0, 0xffffff, 6, 12, Math.PI / 2, 0, 0),
    ...inhibPylons,
  ]), 0, 1.72, 0.54);

  // 9. Deploy Gate Floating Commit-Prism (hexagonal crystal + metallic retaining clips suspended at y = 1.65)
  const icrystal = merge([
    oct(0.24, 0.85, 1.36, 0.85, 0, 1.65, 0, 0xffffff, 0, 1.25),
    oct(0.14, 1.12, 0.72, 1.12, 0, 1.65, 0, 0xffffff, 0, 1.38),
    ...[0, 1, 2, 3].map((i) => {
      const a = (i * Math.PI) * 0.5 + Math.PI / 4;
      return paint(new THREE.BoxGeometry(0.04, 0.28, 0.04).rotateY(a).translate(Math.sin(a) * 0.23, 1.65, Math.cos(a) * 0.23), STEEL);
    }),
  ]);

  // 10. Deploy Gate Holographic Deployment Ring (centered at origin for living rotation & dead reboot hologram)
  const iRings = merge([
    torus(0.62, 0.024, 0, 0, 0, 0xffffff, 5, 20, Math.PI / 2, 0, 0),
    ...[0, 1, 2, 3].map((i) => {
      const a = (i * Math.PI) * 0.5;
      return paint(new THREE.BoxGeometry(0.16, 0.042, 0.065).rotateY(a).translate(Math.sin(a) * 0.62, 0, Math.cos(a) * 0.62), 0xffffff);
    }),
  ]);

  // 11. Destroyed Ruined-Server Rubble (cracked plinth, toppled bent 42U rack frame, copper coils, ember sparks)
  const rubble = bakeAO(merge([
    // Scorched cracked octagonal plinth base
    cyl(0.76, 0.82, 0.10, 0, 0.05, 0, 0x22252e, 8, 0, Math.PI / 8, 0),
    cyl(0.64, 0.68, 0.03, 0, 0.11, 0, 0x15171d, 10),
    // Toppled skewed 42U steel cabinet slab
    paint(new THREE.BoxGeometry(0.86, 0.34, 0.58).rotateZ(0.32).rotateY(0.45).translate(0.18, 0.24, 0.06), 0x353c4c),
    // Broken server blade drawers & shattered concrete chunks
    paint(new THREE.BoxGeometry(0.46, 0.24, 0.42).rotateZ(-0.28).rotateY(-0.52).translate(-0.32, 0.20, -0.18), 0x454d5f),
    paint(new THREE.BoxGeometry(0.54, 0.10, 0.32).rotateZ(0.55).rotateY(0.85).translate(-0.08, 0.34, -0.28), 0x2b303c),
    // Bent brushed-steel rack rail & spilled copper heatsink coils
    limb(-0.42, 0.12, 0.28, 0.36, 0.48, -0.22, 0.032, STEEL),
    torus(0.11, 0.025, 0.34, 0.15, -0.24, COPPER, 5, 10, 1.1, 0.3, 0),
    torus(0.09, 0.022, -0.26, 0.14, 0.28, COPPER, 5, 10, 0.8, -0.4, 0),
    // Slow smoldering ember sparks (blinking)
    sp(0.05, 0.08, 0.28, 0.16, 0xff5a26, 0, -1.35, 0, 1.3),
    sp(0.04, -0.18, 0.22, -0.10, 0xff8c2b, 0, -1.15, 0, 3.8),
  ]), 0, 0.52, 0.55);

  // 12. Multi-lobe faceted smoke puff (reads softer and fuller than a single icosahedron)
  const smoke = merge([
    paint(new THREE.IcosahedronGeometry(0.22, 0), 0x626773),
    paint(new THREE.IcosahedronGeometry(0.16, 0).translate(0.11, 0.08, 0.06), 0x545966),
  ]);

  return { body, ledBay, crystal, ring, cbody, ccrystal, cRings, ibody, icrystal, iRings, rubble, smoke };
}

/**
 * Sculpted Cyber-Office CI Runner ('herald') neutral epic boss:
 * armored glowing cyan-amber CI/CD bulldozer chassis, dual tracked tread pods,
 * rotating dorsal build-gear core, wide hazard-amber plow blade, and twin forward ramming prongs.
 */
export function buildCIRunnerGeometry() {
  const SLATE_DARK = 0x1e293b;
  const SLATE_MID = 0x334155;
  const TREAD = 0x0f172a;
  const PLOW_AMBER = 0xff9800;
  const PLOW_STEEL = 0xcbd5e1;
  const CYAN_CORE = 0x38e8ff;
  const AMBER_GLOW = 0xffcf40;

  const parts = [
    // Lower armored belly chassis & beveled 4U cyber-server main hull
    chamferBox(0.76, 0.22, 0.90, 0, 0.24, -0.04, SLATE_DARK, 0.06),
    chamferBox(0.82, 0.34, 0.82, 0, 0.50, -0.06, SLATE_MID, 0.08),
    chamferBox(0.64, 0.26, 0.34, 0, 0.54, -0.44, SLATE_DARK, 0.06), // rear radiator cowling

    // Dorsal CI/CD server deck collar & build-gear containment socket centered at (0, y, 0)
    cyl(0.32, 0.37, 0.08, 0, 0.70, 0, INK, 12),
    torus(0.31, 0.024, 0, 0.74, 0, STEEL, 6, 16, Math.PI / 2, 0, 0),
    // Continuously rotating toothed CI build-gear ring + glowing cyan pipeline crystal (aFx.z = -3.2)
    torus(0.24, 0.036, 0, 0.79, 0, PLOW_AMBER, 6, 16, Math.PI / 2, 0, 0, 0, 0.72, -3.2),
    oct(0.145, 1.0, 1.38, 1.0, 0, 0.85, 0, CYAN_CORE, 0, 1.48, -3.2),
    torus(0.17, 0.016, 0, 0.92, 0, CYAN_CORE, 5, 14, Math.PI / 2, 0, 0, 0, 1.25, -4.8),

    // Armored front optical brow & glowing cyan-amber CI status visor
    chamferBox(0.60, 0.13, 0.16, 0, 0.53, 0.36, TREAD, 0.03),
    chamferBox(0.46, 0.058, 0.06, 0, 0.53, 0.43, AMBER_GLOW, 0.014, 0, 1.35),
    sp(0.038, 0.19, 0.53, 0.44, CYAN_CORE, 0, 1.45),
    sp(0.038, -0.19, 0.53, 0.44, CYAN_CORE, 0, 1.45),

    // Center reinforced angled bulldozer plow blade + hardened steel lower cutting lip
    chamferBox(0.76, 0.36, 0.14, 0, 0.25, 0.54, PLOW_AMBER, 0.04),
    chamferBox(0.84, 0.075, 0.18, 0, 0.08, 0.59, PLOW_STEEL, 0.025),
    // Angled left & right plow wing cheeks (beveled, swept forward)
    chamferBox(0.32, 0.34, 0.12, 0, 0, 0, PLOW_AMBER, 0.035).rotateY(-0.46).translate(0.46, 0.24, 0.48),
    chamferBox(0.32, 0.34, 0.12, 0, 0, 0, PLOW_AMBER, 0.035).rotateY(0.46).translate(-0.46, 0.24, 0.48),
    chamferBox(0.28, 0.065, 0.13, 0, 0, 0, PLOW_STEEL, 0.02).rotateY(-0.46).translate(0.47, 0.08, 0.50),
    chamferBox(0.28, 0.065, 0.13, 0, 0, 0, PLOW_STEEL, 0.02).rotateY(0.46).translate(-0.47, 0.08, 0.50),
    // Hazard diagonal dark chevrons across center plow
    bx(0.07, 0.22, 0.03, -0.16, 0.26, 0.615, INK),
    bx(0.07, 0.22, 0.03, 0.0, 0.26, 0.615, INK),
    bx(0.07, 0.22, 0.03, 0.16, 0.26, 0.615, INK),

    // Dual hydraulic piston rams linking chassis to plow blade
    limb(0.24, 0.38, 0.32, 0.28, 0.30, 0.50, 0.038, STEEL),
    limb(-0.24, 0.38, 0.32, -0.28, 0.30, 0.50, 0.038, STEEL),
    limb(0.24, 0.20, 0.34, 0.28, 0.16, 0.50, 0.032, COPPER),
    limb(-0.24, 0.20, 0.34, -0.28, 0.16, 0.50, 0.032, COPPER),

    // Twin forward piercing ramming prongs with glowing cyan-amber kinetic collars
    cone(0.072, 0.34, 0.33, 0.24, 0.76, PLOW_STEEL, 6, Math.PI / 2, 0, 0),
    cone(0.072, 0.34, -0.33, 0.24, 0.76, PLOW_STEEL, 6, Math.PI / 2, 0, 0),
    torus(0.072, 0.018, 0.33, 0.24, 0.64, CYAN_CORE, 5, 10, 0, 0, 0, 0, 1.35),
    torus(0.072, 0.018, -0.33, 0.24, 0.64, CYAN_CORE, 5, 10, 0, 0, 0, 0, 1.35),
    torus(0.056, 0.015, 0.33, 0.24, 0.73, AMBER_GLOW, 5, 10, 0, 0, 0, 0, 1.25),
    torus(0.056, 0.015, -0.33, 0.24, 0.73, AMBER_GLOW, 5, 10, 0, 0, 0, 0, 1.25),
  ];

  // 8 spinning radial teeth on the dorsal CI/CD build-gear core
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    parts.push(
      chamferBox(0.085, 0.068, 0.085, 0, 0, 0, PLOW_AMBER, 0.016, 0, 0.72, -3.2)
        .translate(0, 0.79, 0.275)
        .rotateY(a),
    );
  }

  // Dual heavy tracked tread pods, drive rollers, fenders, exhaust stacks, and blinking side server LEDs
  for (const s of [-1, 1]) {
    parts.push(
      chamferBox(0.24, 0.26, 0.96, s * 0.49, 0.16, -0.04, TREAD, 0.05),
      chamferBox(0.27, 0.065, 1.00, s * 0.49, 0.32, -0.04, SLATE_MID, 0.03),
      // Rear vertical exhaust stack + glowing amber thermal vent ring
      cyl(0.048, 0.062, 0.34, s * 0.26, 0.74, -0.46, DARK, 8, -0.22, 0, s * 0.08),
      torus(0.052, 0.014, s * 0.28, 0.89, -0.50, PLOW_AMBER, 5, 10, Math.PI / 2 - 0.22, 0, 0, 0, 1.15),
    );
    for (const rz of [-0.34, 0, 0.34]) {
      parts.push(
        cyl(0.115, 0.115, 0.27, s * 0.49, 0.12, rz - 0.04, INK, 10, 0, 0, Math.PI / 2),
        cyl(0.052, 0.052, 0.285, s * 0.49, 0.12, rz - 0.04, STEEL, 8, 0, 0, Math.PI / 2),
      );
    }
    for (let i = 0; i < 3; i++) {
      const lz = -0.24 + i * 0.22;
      parts.push(
        bx(0.03, 0.14, 0.14, s * 0.42, 0.50, lz, RACK_DARK),
        sp(0.022, s * 0.435, 0.53, lz, i === 1 ? CYAN_CORE : AMBER_GLOW, 0, -1.05, 0, i * 1.9 + (s > 0 ? 0.8 : 2.6)),
      );
    }
  }

  return bakeAO(merge(parts), 0, 1.02, 0.56);
}

/**
 * Sculpted team-colored Cyber-Office CI Siege Bot ('siege_bot'):
 * server-ram bulldozer with white team-tinted armor crown & status visor (tinted via instanceColor),
 * heavy tread pods, forward glowing V-plow ram, twin turbo thrusters, and blinking deploy beacon.
 */
export function buildSiegeBotGeometry() {
  const SLATE_DARK = 0x1e293b;
  const SLATE_MID = 0x334155;
  const TREAD = 0x0f172a;
  const PLOW_STEEL = 0xd8e2f0;
  const HAZARD_AMBER = 0xffb020;

  const parts = [
    // Lower armored server chassis & team-tinted upper armored hood cowl (0xffffff = team color)
    chamferBox(0.74, 0.22, 0.88, 0, 0.24, -0.04, SLATE_DARK, 0.06),
    chamferBox(0.78, 0.30, 0.78, 0, 0.48, -0.06, SLATE_MID, 0.07),
    chamferBox(0.68, 0.11, 0.66, 0, 0.67, -0.05, 0xffffff, 0.05),
    chamferBox(0.58, 0.24, 0.30, 0, 0.50, -0.44, SLATE_DARK, 0.05),

    // Front optical visor housing + glowing team-colored status visor bar
    chamferBox(0.56, 0.12, 0.14, 0, 0.52, 0.34, TREAD, 0.03),
    chamferBox(0.44, 0.056, 0.06, 0, 0.52, 0.41, 0xffffff, 0.014, 0, 1.38),

    // Dorsal blinking deploy beacon mast + spinning telemetry halo centered at (0, y, 0)
    cyl(0.09, 0.13, 0.08, 0, 0.75, 0, DARK, 8),
    cyl(0.032, 0.042, 0.26, 0, 0.90, 0, STEEL, 8),
    torus(0.11, 0.018, 0, 0.94, 0, 0xffffff, 5, 14, Math.PI / 2, 0, 0, 0, 1.05, -5.0),
    oct(0.095, 1.0, 1.35, 1.0, 0, 1.08, 0, 0xffffff, 0, -1.65, 0, 1.8),

    // Forward V-shaped glowing server-ram plow + hardened steel cutting edge + glowing kinetic bumper
    chamferBox(0.66, 0.36, 0.15, 0, 0.25, 0.55, 0xffffff, 0.04),
    chamferBox(0.78, 0.075, 0.18, 0, 0.08, 0.60, PLOW_STEEL, 0.025),
    chamferBox(0.56, 0.048, 0.06, 0, 0.26, 0.64, 0xffffff, 0.012, 0, 1.35),
    chamferBox(0.32, 0.34, 0.12, 0, 0, 0, SLATE_MID, 0.035).rotateY(-0.52).translate(0.43, 0.24, 0.47),
    chamferBox(0.32, 0.34, 0.12, 0, 0, 0, SLATE_MID, 0.035).rotateY(0.52).translate(-0.43, 0.24, 0.47),
    chamferBox(0.24, 0.052, 0.06, 0, 0, 0, HAZARD_AMBER, 0.012, 0, 1.15).rotateY(-0.52).translate(0.44, 0.35, 0.51),
    chamferBox(0.24, 0.052, 0.06, 0, 0, 0, HAZARD_AMBER, 0.012, 0, 1.15).rotateY(0.52).translate(-0.44, 0.35, 0.51),

    // Heavy twin hydraulic charge rams & front steel ram spikes
    limb(0.22, 0.37, 0.31, 0.26, 0.29, 0.50, 0.036, STEEL),
    limb(-0.22, 0.37, 0.31, -0.26, 0.29, 0.50, 0.036, STEEL),
    cone(0.065, 0.28, 0.28, 0.22, 0.74, PLOW_STEEL, 6, Math.PI / 2, 0, 0),
    cone(0.065, 0.28, -0.28, 0.22, 0.74, PLOW_STEEL, 6, Math.PI / 2, 0, 0),
  ];

  // Dual tracked tread pods, team-tinted fenders, and twin rear turbo charge thrusters
  for (const s of [-1, 1]) {
    parts.push(
      chamferBox(0.23, 0.25, 0.94, s * 0.47, 0.15, -0.04, TREAD, 0.05),
      chamferBox(0.26, 0.06, 0.96, s * 0.47, 0.30, -0.04, 0xffffff, 0.03),
      // Rear charge booster nozzle + glowing team thruster core
      cyl(0.075, 0.105, 0.20, s * 0.22, 0.42, -0.58, DARK, 10, Math.PI / 2, 0, 0),
      sp(0.062, s * 0.22, 0.42, -0.66, 0xffffff, 0, 1.32),
    );
    for (const rz of [-0.32, 0, 0.32]) {
      parts.push(
        cyl(0.11, 0.11, 0.26, s * 0.47, 0.115, rz - 0.04, INK, 10, 0, 0, Math.PI / 2),
        cyl(0.048, 0.048, 0.275, s * 0.47, 0.115, rz - 0.04, STEEL, 8, 0, 0, Math.PI / 2),
      );
    }
    for (let i = 0; i < 2; i++) {
      const lz = -0.16 + i * 0.26;
      parts.push(
        bx(0.03, 0.13, 0.16, s * 0.40, 0.48, lz, RACK_DARK),
        bx(0.035, 0.03, 0.11, s * 0.405, 0.51, lz, 0xffffff, 0, -0.95, 0, i * 2.1 + (s > 0 ? 0.5 : 3.2)),
      );
    }
  }

  return bakeAO(merge(parts), 0, 1.15, 0.56);
}

/** Lazy geometry builder map for objective / special unit kinds (zero unused GPU buffers). */
export const UNIT_GEO_BUILDERS = Object.freeze({
  herald: buildCIRunnerGeometry,
  siege_bot: buildSiegeBotGeometry,
  ciRunner: buildCIRunnerGeometry,
});

/** Build a sculpted BufferGeometry by unit kind if registered, else null. */
export function buildUnitGeometry(kind) {
  const fn = UNIT_GEO_BUILDERS[kind];
  return typeof fn === 'function' ? fn() : null;
}
