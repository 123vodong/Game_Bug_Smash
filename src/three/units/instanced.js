// units/instanced.js - Zero-allocation InstancedMesh batch pooling, sculpted camp/epic bestiary, and unit/structure batch set.
// Author: Duke Nguyen (duc.nguyen@onethesis.com)
import * as THREE from 'three';
import {
  paint, bakeAO, merge, bx, sp, ell, cyl, cone, torus, oct, chamferBox, limb, jointLeg, legs6, FX, CLOCK_Y, patchFx, patchLiteFx,
} from './geo.js';
import { minionGeos, towerGeos, buildCIRunnerGeometry, buildSiegeBotGeometry } from './bugs.js';

const WHITE = new THREE.Color(1, 1, 1);
const INK = 0x14171f;
const STEEL = 0x8b98ae;
const COPPER = 0xb87344;

function makeCompanionLiteMat(material) {
  if (!material || !material.isMeshStandardMaterial) return material;
  const lite = new THREE.MeshLambertMaterial({
    vertexColors: !!material.vertexColors,
    emissive: material.emissive ? material.emissive.clone() : new THREE.Color(0x000000),
    emissiveIntensity: material.emissiveIntensity != null ? material.emissiveIntensity : 1,
    transparent: !!material.transparent,
    opacity: material.opacity != null ? material.opacity : 1,
    depthWrite: material.depthWrite !== undefined ? material.depthWrite : true,
    blending: material.blending !== undefined ? material.blending : THREE.NormalBlending,
    toneMapped: material.toneMapped !== undefined ? material.toneMapped : true,
  });
  if (material.userData && material.userData._hasFlashShader) {
    patchLiteFx(lite);
  }
  return lite;
}

export class Batch {
  constructor(scene, geometry, material, max, { shadow = true, liteMaterial = null } = {}) {
    this.max = max;
    this.n = 0;
    this._wantShadow = !!shadow;
    this._lite = false;
    this.stdMat = material;
    this.liteMat = liteMaterial || makeCompanionLiteMat(material);
    this._hasFlashShader = !!(material && material.userData && material.userData._hasFlashShader);
    this.aFlash = new THREE.InstancedBufferAttribute(new Float32Array(max), 1);
    this.aFlash.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('aFlash', this.aFlash);
    this.inst = new THREE.InstancedMesh(geometry, this.stdMat, max);
    this.mesh = this.inst;
    this.inst.count = 0;
    this.inst.visible = false;
    this.inst.frustumCulled = false;
    this.inst.castShadow = this._wantShadow;
    this.inst.receiveShadow = this._wantShadow;
    this.inst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.inst.setColorAt(0, WHITE);
    this.inst.instanceColor.setUsage(THREE.DynamicDrawUsage);
    scene.add(this.inst);
    this._m = new THREE.Matrix4();
    this._q = new THREE.Quaternion();
    this._e = new THREE.Euler(0, 0, 0, 'YXZ');
    this._p = new THREE.Vector3();
    this._s = new THREE.Vector3();
    this._c = new THREE.Color();
    this._up = new THREE.Vector3(0, 1, 0);
  }

  setLite(isLite) {
    const next = !!isLite;
    this._lite = next;
    this.mesh.material = next ? this.liteMat : this.stdMat;
    this.mesh.castShadow = !next && this._wantShadow;
    this.mesh.receiveShadow = !next && this._wantShadow;
  }

  begin() {
    this.n = 0;
  }

  /**
   * Push one instance transform and tint with zero heap allocations.
   * color: hex number or THREE.Color; flash 0..1 lerps toward white; optional pitch/roll in radians.
   */
  add(x, y, z, yaw, sx, sy, sz, color, flash = 0, pitch = 0, roll = 0) {
    if (this.n >= this.max) return;
    const i = this.n++;
    if (pitch === 0 && roll === 0) {
      this._q.setFromAxisAngle(this._up, yaw);
    } else {
      this._e.set(pitch, yaw, roll, 'YXZ');
      this._q.setFromEuler(this._e);
    }
    this._m.compose(this._p.set(x, y, z), this._q, this._s.set(sx, sy, sz));
    this.inst.setMatrixAt(i, this._m);
    this._c.set(color);
    const fl = flash > 0 ? (flash > 1 ? 1 : flash) : 0;
    this.aFlash.array[i] = fl;
    if (fl > 0 && !this._hasFlashShader) this._c.lerp(WHITE, fl);
    this.inst.setColorAt(i, this._c);
  }

  end() {
    const count = this.n;
    this.mesh.count = count;
    this.mesh.visible = count > 0;
    if (count > 0) {
      this.mesh.instanceMatrix.needsUpdate = true;
      if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
      if (this.aFlash) this.aFlash.needsUpdate = true;
    }
  }

  dispose() {
    if (this.inst.parent) this.inst.parent.remove(this.inst);
    this.inst.geometry.dispose();
    if (this.stdMat) this.stdMat.dispose();
    if (this.liteMat && this.liteMat !== this.stdMat) this.liteMat.dispose();
    this.inst.dispose();
  }
}

export function campGeos() {
  // 1. Coffee Drone (Small Camp & Tester pet): ceramic mug chassis, espresso + foam rim, spinning coaxial quad-rotor
  const drone = bakeAO(merge([
    // Tapered ceramic office mug + subtle bottom rim
    cyl(0.21, 0.16, 0.34, 0, 0.20, 0, 0xf2f0e8, 12),
    torus(0.205, 0.016, 0, 0.365, 0, 0xffffff, 5, 12, Math.PI / 2, 0, 0),
    // Recessed dark espresso surface + creamy latte foam crescent
    cyl(0.185, 0.185, 0.025, 0, 0.355, 0, 0x4b2e17, 12),
    torus(0.12, 0.016, 0.02, 0.37, 0.02, 0xe8d5b8, 5, 10, Math.PI / 2, 0, 0),
    // Ergonomic curved mug handle
    torus(0.095, 0.026, 0.23, 0.20, 0, 0xedeae0, 6, 12),
    // Brushed-steel coaxial rotor mast + continuously spinning matte-carbon quad-rotor blades (aFx.z = -14.0 -> Y spin)
    cyl(0.024, 0.032, 0.16, 0, 0.44, 0, STEEL, 6),
    cyl(0.055, 0.055, 0.035, 0, 0.52, 0, 0x2c3240, 8),
    bx(0.76, 0.018, 0.052, 0, 0.52, 0, 0x222733, 0, 0, -14.0),
    bx(0.052, 0.018, 0.76, 0, 0.52, 0, 0x222733, 0, 0, -14.0),
    bx(0.56, 0.014, 0.038, 0, 0.56, 0, 0x3b4456, 0, 0, -19.0),
    // Cyan optical scanner eyes + underside scan emitter
    bx(0.22, 0.075, 0.04, 0, 0.24, 0.185, 0x1b202b),
    sp(0.032, 0.062, 0.24, 0.205, 0x4df0ff, 0, 0.88),
    sp(0.032, -0.062, 0.24, 0.205, 0x4df0ff, 0, 0.88),
    cyl(0.05, 0.03, 0.04, 0, 0.02, 0, 0x36d8f2, 8, 0, 0, 0, 0, 0.75),
  ]), 0, 0.58, 0.65);

  // 2. Shredder Bot (Medium Camp): chamfered steel hopper on 4 wheels, zigzag steel teeth, fluttering jammed paper, crimson optical bar
  const shredder = bakeAO(merge([
    // Chamfered gunmetal industrial paper-shredder chassis
    chamferBox(0.64, 0.44, 0.46, 0, 0.32, 0, 0x465164, 0.05),
    chamferBox(0.68, 0.09, 0.50, 0, 0.54, 0, 0x333c4c, 0.04), // top hopper lip
    // Yellow/black industrial caution stripes along sides
    bx(0.025, 0.07, 0.36, 0.33, 0.22, 0, 0xffc627),
    bx(0.025, 0.07, 0.36, -0.33, 0.22, 0, 0xffc627),
    bx(0.03, 0.07, 0.08, 0.33, 0.22, 0.10, INK),
    bx(0.03, 0.07, 0.08, 0.33, 0.22, -0.10, INK),
    bx(0.03, 0.07, 0.08, -0.33, 0.22, 0.10, INK),
    bx(0.03, 0.07, 0.08, -0.33, 0.22, -0.10, INK),
    // Recessed dark paper throat + 7 gleaming zigzag steel shredder teeth
    bx(0.52, 0.06, 0.14, 0, 0.565, 0.06, INK),
    ...[-0.21, -0.14, -0.07, 0, 0.07, 0.14, 0.21].map((tx, i) => cone(0.032, 0.085, tx, 0.53, 0.11 + (i % 2 ? 0.04 : -0.02), 0xe2e8f2, 4, Math.PI, 0, 0)),
    // Crooked white office document jamming & chattering out of the top slot (aFx.x = 0.55)
    paint(new THREE.BoxGeometry(0.28, 0.32, 0.022).rotateZ(0.12).rotateX(-0.14).translate(0.02, 0.72, 0.02), 0xf6f8fc, 0.55),
    paint(new THREE.BoxGeometry(0.18, 0.018, 0.026).rotateZ(0.12).rotateX(-0.14).translate(0.02, 0.78, 0.03), 0x4b556b, 0.55),
    paint(new THREE.BoxGeometry(0.14, 0.018, 0.026).rotateZ(0.12).rotateX(-0.14).translate(0.0, 0.72, 0.03), 0x4b556b, 0.55),
    // Angry glowing crimson optical sensor bar
    bx(0.46, 0.095, 0.04, 0, 0.36, 0.23, INK),
    bx(0.38, 0.048, 0.045, 0, 0.36, 0.242, 0xff3242, 0, 1.25),
    // 4 chunky rubberized wheels with steel axle hubs
    cyl(0.10, 0.10, 0.065, 0.31, 0.10, 0.14, INK, 10, 0, 0, Math.PI / 2),
    cyl(0.10, 0.10, 0.065, -0.31, 0.10, 0.14, INK, 10, 0, 0, Math.PI / 2),
    cyl(0.10, 0.10, 0.065, 0.31, 0.10, -0.14, INK, 10, 0, 0, Math.PI / 2),
    cyl(0.10, 0.10, 0.065, -0.31, 0.10, -0.14, INK, 10, 0, 0, Math.PI / 2),
    cyl(0.045, 0.045, 0.078, 0.31, 0.10, 0.14, STEEL, 8, 0, 0, Math.PI / 2),
    cyl(0.045, 0.045, 0.078, -0.31, 0.10, 0.14, STEEL, 8, 0, 0, Math.PI / 2),
  ]), 0, 0.88, 0.58);

  // 3. Legacy Mainframe (Big Camp): retro beige twin-reel magnetic-tape golem with blinkenlights & COBOL-74 brass plate
  const mainframe = bakeAO(merge([
    // Heavy grounded plinth feet + retro beige chamfered mainframe chassis
    chamferBox(0.74, 0.10, 0.54, 0, 0.05, 0, 0x4a4438, 0.04),
    chamferBox(0.66, 0.88, 0.44, 0, 0.52, 0, 0xd8cfb8, 0.05),
    chamferBox(0.68, 0.14, 0.46, 0, 1.02, 0, 0xb8ad92, 0.04),
    // Recessed dark tape-drive bay + dual magnetic tape reels + central spinning capstan hub (at CLOCK_Y = 0.62)
    bx(0.54, 0.36, 0.04, 0, 0.78, 0.21, 0x1a1d24),
    cyl(0.115, 0.115, 0.045, -0.15, 0.80, 0.23, 0x2b303a, 14, Math.PI / 2, 0, 0),
    cyl(0.115, 0.115, 0.045, 0.15, 0.80, 0.23, 0x2b303a, 14, Math.PI / 2, 0, 0),
    torus(0.105, 0.016, -0.15, 0.80, 0.245, STEEL, 5, 12),
    torus(0.105, 0.016, 0.15, 0.80, 0.245, STEEL, 5, 12),
    sp(0.036, -0.15, 0.80, 0.258, 0xff3b48, 0, 0.85),
    sp(0.036, 0.15, 0.80, 0.258, 0xff3b48, 0, 0.85),
    // Central spinning read-capstan indicator at (0, CLOCK_Y)
    bx(0.09, 0.022, 0.025, 0, CLOCK_Y, 0.242, 0xffc633, 0, 0.65, 2.2),
    // Lower console bay with staggered tri-color blinkenlight rows (green / amber / red)
    bx(0.52, 0.20, 0.03, 0, 0.46, 0.215, 0x222630),
    ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => sp(
      0.020,
      -0.21 + (i % 4) * 0.14,
      0.50 - Math.floor(i / 4) * 0.08,
      0.235,
      [0x4ce878, 0xffc233, 0xff4450][i % 3],
      0,
      -0.92,
      0,
      i * 1.65,
    )),
    // Side oxidized copper cooling exhaust louvers
    ...[-0.08, 0.08].map((oz) => bx(0.05, 0.42, 0.09, 0.34, 0.54, oz, COPPER)),
    ...[-0.08, 0.08].map((oz) => bx(0.05, 0.42, 0.09, -0.34, 0.54, oz, COPPER)),
    // Embossed COBOL-74 brass nameplate on crown
    bx(0.30, 0.065, 0.03, 0, 1.02, 0.235, 0xc89a3b),
    bx(0.24, 0.025, 0.035, 0, 1.02, 0.242, 0x3b311c),
  ]), 0, 1.12, 0.56);

  // 4. Golden Bug (Lower River Epic): faceted royal-gold cyber-scarab + orbiting golden coin-prism halo
  const coinOrbit = [];
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const ox = Math.cos(a) * 0.44;
    const oz = Math.sin(a) * 0.44;
    coinOrbit.push(oct(0.072, 0.85, 1.35, 0.5, ox, 0.64, oz, 0xffe46b, 0, 1.35, -2.4));
  }
  coinOrbit.push(torus(0.44, 0.015, 0, 0.64, 0, 0xffd23f, 5, 18, Math.PI / 2, 0, 0, 0, 0.92, -2.4));

  const scarab = bakeAO(merge([
    // Sculpted domed royal-gold cyber-scarab carapace + engraved bronze wing-case seams
    ell(0.32, 1.05, 0.60, 1.32, 0, 0.26, -0.02, 0xf2bf24),
    bx(0.022, 0.024, 0.62, 0, 0.445, -0.02, 0x7a5708), // center elytra seam
    bx(0.44, 0.020, 0.032, 0, 0.415, 0.14, 0x8f660a), // engraved transverse seam
    // Armored golden pronotum collar & faceted cyber-head
    ell(0.19, 1.12, 0.70, 0.64, 0, 0.27, 0.30, 0xffd74a),
    ell(0.13, 1.0, 0.82, 0.96, 0, 0.24, 0.44, 0xdead1c),
    sp(0.038, 0.078, 0.28, 0.53, INK),
    sp(0.038, -0.078, 0.28, 0.53, INK),
    // Gleaming curved golden mandibles & royal brow horn
    ...jointLeg(0.08, 0.21, 0.50, 0.16, 0.24, 0.62, 0.08, 0.27, 0.72, 0.026, 0xffe578),
    ...jointLeg(-0.08, 0.21, 0.50, -0.16, 0.24, 0.62, -0.08, 0.27, 0.72, 0.026, 0xffe578),
    cone(0.048, 0.22, 0, 0.39, 0.46, 0xffe680, 5, 0.48, 0, 0),
    // Iridescent amber-white dorsal reactor core (1.55x HDR focal point)
    oct(0.11, 1.15, 0.72, 1.35, 0, 0.47, -0.03, 0xfff3b0, 0, 1.55),
    // Swept bronze antennae & 6 articulated bronze-gold legs
    limb(0.06, 0.33, 0.48, 0.18, 0.56, 0.66, 0.011, 0x8a6408, 0.55),
    limb(-0.06, 0.33, 0.48, -0.18, 0.56, 0.66, 0.011, 0x8a6408, -0.55),
    ...legs6(0.20, 0.17, 0.48, 0x99700c, 0.022, 0.095),
    // Orbiting golden coin-prism halo (continuous Y-axis orbit via aFx.z = -2.4)
    ...coinOrbit,
  ]), 0, 0.74, 0.62);

  // 5. THE DEADLINE Boss (Upper River Epic): towering crimson-obsidian clockwork-calendar dreadnought
  const hourTicks = [];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const major = i % 3 === 0;
    hourTicks.push(paint(
      new THREE.BoxGeometry(major ? 0.038 : 0.024, major ? 0.095 : 0.055, 0.03)
        .translate(0, 0.365 - (major ? 0.02 : 0), 0)
        .rotateZ(-a)
        .translate(0, CLOCK_Y, 0.145),
      major ? 0xd92534 : 0x262934,
    ));
  }
  const clock = bakeAO(merge([
    // Heavy twin steel piston legs with bolted industrial feet
    chamferBox(0.20, 0.10, 0.28, -0.28, 0.05, 0.02, 0x2e3442, 0.03),
    chamferBox(0.20, 0.10, 0.28, 0.28, 0.05, 0.02, 0x2e3442, 0.03),
    cyl(0.075, 0.09, 0.28, -0.28, 0.22, 0, STEEL, 8),
    cyl(0.075, 0.09, 0.28, 0.28, 0.22, 0, STEEL, 8),
    // Obsidian-and-crimson armored clockwork-calendar hull
    chamferBox(1.06, 0.94, 0.34, 0, 0.64, -0.05, 0x1b1d26, 0.08),
    // Crimson calendar header bar across top + 3 metallic calendar spiral binding coils
    chamferBox(1.12, 0.18, 0.38, 0, 1.06, -0.04, 0xc71c2b, 0.05),
    ...[-0.32, 0, 0.32].map((bxPos) => torus(0.055, 0.016, bxPos, 1.17, 0.06, STEEL, 5, 10, 0, Math.PI / 2, 0)),
    // High-contrast recessed ivory clock face & thick crimson clock bezel centered at (0, CLOCK_Y = 0.62)
    cyl(0.44, 0.44, 0.09, 0, CLOCK_Y, 0.10, 0xebedf5, 20, Math.PI / 2, 0, 0),
    torus(0.45, 0.065, 0, CLOCK_Y, 0.12, 0xc91e2c, 8, 22),
    ...hourTicks,
    // Stepped 2 Hz ticking minute + hour hands (aFx.z > 0 rotates around (0, CLOCK_Y))
    bx(0.038, 0.32, 0.035, 0, CLOCK_Y + 0.14, 0.165, INK, 0, 0, 1.2),
    bx(0.044, 0.23, 0.038, 0, CLOCK_Y + 0.10, 0.185, 0xff2438, 0, 0.85, 0.15),
    sp(0.052, 0, CLOCK_Y, 0.195, 0xc91e2c),
    // Twin angled mechanical crimson alarm bells + striker hammer perched on crown
    cyl(0.14, 0.09, 0.12, -0.38, 1.22, 0, 0xd42232, 10, 0, 0, 0.42),
    cyl(0.14, 0.09, 0.12, 0.38, 1.22, 0, 0xd42232, 10, 0, 0, -0.42),
    cyl(0.02, 0.02, 0.16, 0, 1.24, 0, STEEL, 6),
    sp(0.045, 0, 1.32, 0, STEEL),
    // Armored side shoulder plates + glowing hourglass sand-core cavity in lower torso
    bx(0.12, 0.44, 0.32, 0.56, 0.66, -0.04, 0x2e3342),
    bx(0.12, 0.44, 0.32, -0.56, 0.66, -0.04, 0x2e3342),
    cone(0.075, 0.10, 0, 0.34, 0.15, 0xffa62b, 6, Math.PI, 0, 0, 0, 1.15),
    cone(0.075, 0.10, 0, 0.24, 0.15, 0xffa62b, 6, 0, 0, 0, 0, 1.15),
    // Flashing 00:00 crimson LED countdown banner (1.68x HDR strobe)
    bx(0.46, 0.13, 0.06, 0, 0.20, 0.14, INK),
    bx(0.38, 0.075, 0.04, 0, 0.20, 0.175, 0xff263a, 0, -1.68, 0, 3.3),
    // Arched rooftop braided fuse + sparking HDR climax beacon (2.05x HDR)
    limb(0.04, 1.16, -0.04, 0.16, 1.38, -0.02, 0.018, 0x453220),
    limb(0.16, 1.38, -0.02, 0.10, 1.52, 0.02, 0.016, 0x453220),
    oct(0.068, 1.0, 1.25, 1.0, 0.10, 1.56, 0.02, 0xffe04a, 0, -2.05, 0, 1.7),
  ]), 0, 1.62, 0.54);

  return { drone, shredder, mainframe, scarab, clock };
}

/** Resolve vfx-root sibling when scene is opaqueGroup so additive translucent rings never enter DepthTexture pre-pass. */
function resolveVfxRoot(scene) {
  if (!scene) return scene;
  const root = scene.parent || scene;
  if (root && typeof root.getObjectByName === 'function') {
    const vfx = root.getObjectByName('vfx-root');
    if (vfx) return vfx;
  }
  return scene;
}

/** Build the complete instanced batch set for minions, bestiary, jungle camps, epics, and structures. */
export function makeBatches(scene) {
  const mg = minionGeos();
  const tg = towerGeos();
  const cg = campGeos();
  const vfxRoot = resolveVfxRoot(scene);

  const std = (extra = {}) => patchFx(new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.56,
    metalness: 0.16,
    ...extra,
  }));
  const rack = { roughness: 0.48, metalness: 0.35 };
  const turretMat = () => patchFx(new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.34,
    metalness: 0.55,
  }));
  const ledMat = () => patchFx(new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.35,
    metalness: 0.05,
  }));
  const ringMat = () => new THREE.MeshBasicMaterial({
    vertexColors: true,
    toneMapped: false,
  });
  const holoRingMat = () => new THREE.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.82,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const smokeMat = () => new THREE.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
    toneMapped: true,
  });

  // Empty batches (count === 0) set visible = false and emit 0 draw calls until an instance is added.
  return {
    // Lane creeps & auxiliary entities
    melee: new Batch(scene, mg.melee, std({ roughness: 0.50, metalness: 0.20 }), 160),
    ranged: new Batch(scene, mg.ranged, std({ roughness: 0.36, metalness: 0.14 }), 160),
    siege: new Batch(scene, mg.siege, std({ roughness: 0.48, metalness: 0.28 }), 40),
    superMinion: new Batch(scene, mg.superMinion, std({ roughness: 0.36, metalness: 0.42 }), 32),
    siege_bot: new Batch(scene, buildSiegeBotGeometry(), std({ roughness: 0.38, metalness: 0.44 }), 8),
    monster: new Batch(scene, mg.monster, std(), 120),
    misc: new Batch(scene, mg.misc, std({ roughness: 0.45, metalness: 0.08 }), 160),
    duck: new Batch(scene, mg.duck, std({ roughness: 0.30, metalness: 0.05 }), 40),
    ward: new Batch(scene, mg.ward, std({ roughness: 0.42, metalness: 0.38 }), 40),
    dummy: new Batch(scene, mg.dummy, std({ roughness: 0.68, metalness: 0.12 }), 8),

    // Canonical Bug Bestiary batches (0 draw calls when absent from active view)
    bugNull: new Batch(scene, mg.bugNull, std({ roughness: 0.40, metalness: 0.30 }), 64),
    bugLeak: new Batch(scene, mg.bugLeak, std({ roughness: 0.28, metalness: 0.08 }), 64),
    bugRace: new Batch(scene, mg.bugRace, std({ roughness: 0.38, metalness: 0.24 }), 64),
    bugLegacy: new Batch(scene, mg.bugLegacy, std({ roughness: 0.62, metalness: 0.18 }), 32),
    bugHeisen: new Batch(scene, mg.bugHeisen, std({ roughness: 0.34, metalness: 0.26 }), 32),
    bugLady: new Batch(scene, mg.bugLady, std({ roughness: 0.28, metalness: 0.08 }), 64),
    bugCrit: new Batch(scene, mg.bugCrit, std({ roughness: 0.42, metalness: 0.28 }), 32),

    // 5v5 Jungle Camps & Epic Bosses
    drone: new Batch(scene, cg.drone, std({ roughness: 0.38, metalness: 0.16 }), 60),
    shredder: new Batch(scene, cg.shredder, std({ roughness: 0.44, metalness: 0.42 }), 40),
    mainframe: new Batch(scene, cg.mainframe, std({ roughness: 0.58, metalness: 0.20 }), 20),
    scarab: new Batch(scene, cg.scarab, std({ emissive: 0x2a1d00, metalness: 0.78, roughness: 0.24 }), 4),
    herald: new Batch(scene, buildCIRunnerGeometry(), std({ emissive: 0x0c1a22, metalness: 0.48, roughness: 0.36 }), 4),
    clock: new Batch(scene, cg.clock, std({ emissive: 0x1e0406, metalness: 0.42, roughness: 0.38 }), 4),

    // Server-Rack Towers, Deploy Gate Inhibitors, Production Core Nexus, Rubble & Damage Smoke
    tBody: new Batch(scene, tg.body, std(rack), 24),
    tLedBay: new Batch(scene, tg.ledBay, ledMat(), 24, { shadow: false }),
    tCrystal: new Batch(scene, tg.crystal, turretMat(), 24),
    tRing: new Batch(scene, tg.ring, ringMat(), 24, { shadow: false }),
    iBody: new Batch(scene, tg.ibody, std(rack), 8),
    iCrystal: new Batch(scene, tg.icrystal, turretMat(), 8),
    iRings: new Batch(vfxRoot, tg.iRings, holoRingMat(), 16, { shadow: false }),
    cBody: new Batch(scene, tg.cbody, std(rack), 4),
    cCrystal: new Batch(scene, tg.ccrystal, turretMat(), 4),
    cRings: new Batch(vfxRoot, tg.cRings, holoRingMat(), 8, { shadow: false }),
    rubble: new Batch(scene, tg.rubble, std({ roughness: 0.72, metalness: 0.22 }), 28),
    smoke: new Batch(vfxRoot, tg.smoke, smokeMat(), 160, { shadow: false }),
  };
}

export { FX };
