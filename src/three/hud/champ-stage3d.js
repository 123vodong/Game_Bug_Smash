// src/three/hud/champ-stage3d.js — Interactive Three.js r160 3D Champion Showcase Stage
// for Champion Select. Renders sculpted non-boxy 36-champion ProcRig models with vendored
// RoomEnvironment IBL, calibrated ACES Filmic tone mapping, 3-point hero lighting,
// chamfered dev-pedestal with rotating circuit ring, entrance drop-in, idle office-prop
// fidgets, Q/W/E/R cast previews, and Lock-In signature salute.
// Author: Duke Nguyen (duc.nguyen@onethesis.com)

import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CHAMPIONS } from '../../../shared/moba/champions.js';
import { HATS } from '../../data/cosmetics.js';
import { ProcRig, getChampionProfile } from '../units/proc.js';
import { ensureChampionBatch, isChampionBatchLoaded } from '../units/champions.js';

const BG_HEX = 0x060b12;
const CYAN_HEX = 0x0ac8b9;
const GOLD_HEX = 0xf0d58a;
const SKY_HEX = 0xc8e4ff;
const GROUND_BOUNCE_HEX = 0x16202c;
const KEY_WARM_HEX = 0xfff1dc;
const FRONT_FILL_HEX = 0xdbeafe;
const RIM_COOL_HEX = 0x4fc3f7;

const HERO_Y = 0.08;
const RIG_STAGE_UNIT = 0.68;
const DEFAULT_HERO_SCALE = 1.25;
const ZOOM_MIN = 3.15;
const ZOOM_MAX = 4.65;
const ZOOM_DEFAULT = 4.35;
const ZOOM_LOCK = 3.74;
const AUTO_ROTATE_RAD_S = 0.22;
const RESUME_DRIFT_DELAY_S = 2.5;
const SWAP_ANIM_S = 0.42;
const DROP_PHASE_FRAC = 0.42; // 0.176s drop onto plinth, followed by knee-compression settle
const LOCK_ANIM_S = 0.80;
const FIDGET_INTERVAL_S = 5.5;
const POSE_SLOTS = ['q', 'w', 'e', 'r'];
const GLYPH_TOKENS = ['{ }', '</>', '0x', ';'];

const HAT_MAP = new Map(HATS.filter((h) => h && h.id).map((h) => [h.id, h]));

const NOOP_CONTROLLER = Object.freeze({
  setChampion() {},
  setHat() {},
  triggerPose() {},
  playCast() {},
  triggerLock() {},
  playLockIn() {},
  resetView() {},
  setZoom() {},
  getZoom() { return ZOOM_DEFAULT; },
  resize() {},
  dispose() {},
});

function createGlyphTexture(text) {
  const cv = document.createElement('canvas');
  cv.width = 64;
  cv.height = 64;
  const g = cv.getContext('2d');
  if (g) {
    g.clearRect(0, 0, 64, 64);
    g.font = '700 28px Consolas, "Courier New", monospace';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.shadowColor = 'rgba(255,255,255,0.65)';
    g.shadowBlur = 8;
    g.fillStyle = '#ffffff';
    g.fillText(text, 32, 33);
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a procedural PCB/circuit ring texture (pure vector traces, vias, and code ticks).
 */
function createCircuitRingTexture() {
  const size = 512;
  const cv = document.createElement('canvas');
  cv.width = size;
  cv.height = size;
  const g = cv.getContext('2d');
  if (g) {
    const cx = size * 0.5;
    const cy = size * 0.5;
    g.clearRect(0, 0, size, size);

    // Outer and inner concentric data bus rails
    g.strokeStyle = 'rgba(255,255,255,0.75)';
    g.lineWidth = 2.5;
    g.beginPath();
    g.arc(cx, cy, 224, 0, Math.PI * 2);
    g.stroke();

    g.strokeStyle = 'rgba(255,255,255,0.45)';
    g.lineWidth = 1.6;
    g.beginPath();
    g.arc(cx, cy, 198, 0, Math.PI * 2);
    g.stroke();

    // Segmented arc traces and solder-pad node vias
    const segments = 12;
    for (let i = 0; i < segments; i++) {
      const a0 = (i / segments) * Math.PI * 2 + 0.06;
      const a1 = ((i + 0.72) / segments) * Math.PI * 2;
      const rBus = i % 2 === 0 ? 211 : 184;

      g.strokeStyle = i % 3 === 0 ? 'rgba(255,255,255,0.92)' : 'rgba(255,255,255,0.52)';
      g.lineWidth = i % 3 === 0 ? 3.2 : 2.0;
      g.beginPath();
      g.arc(cx, cy, rBus, a0, a1);
      g.stroke();

      // Radial jog connecting trace to pad via
      const x0 = cx + Math.cos(a0) * rBus;
      const y0 = cy + Math.sin(a0) * rBus;
      const rPad = i % 2 === 0 ? 186 : 222;
      const x1 = cx + Math.cos(a0) * rPad;
      const y1 = cy + Math.sin(a0) * rPad;

      g.strokeStyle = 'rgba(255,255,255,0.75)';
      g.lineWidth = 1.8;
      g.beginPath();
      g.moveTo(x0, y0);
      g.lineTo(x1, y1);
      g.stroke();

      g.fillStyle = '#ffffff';
      g.beginPath();
      g.arc(x1, y1, 3.6, 0, Math.PI * 2);
      g.fill();

      // Micro calibration ticks around rim
      const aTick = ((i + 0.36) / segments) * Math.PI * 2;
      g.strokeStyle = 'rgba(255,255,255,0.65)';
      g.lineWidth = 2.0;
      g.beginPath();
      g.moveTo(cx + Math.cos(aTick) * 230, cy + Math.sin(aTick) * 230);
      g.lineTo(cx + Math.cos(aTick) * 244, cy + Math.sin(aTick) * 244);
      g.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a crisp geometric holographic crest texture for cosmetic hats (zero emojis).
 */
function createHatBadgeTexture(hatId) {
  const info = HAT_MAP.get(hatId);
  const rawName = (info && info.name) ? info.name : hatId;
  const words = String(rawName || 'DEV').toUpperCase().replace(/[^A-Z0-9 ]/g, '').trim().split(/\s+/);
  const monogram = words.length >= 2
    ? (words[0][0] + words[1][0])
    : (words[0] || 'DEV').slice(0, 3);

  const cv = document.createElement('canvas');
  cv.width = 128;
  cv.height = 128;
  const g = cv.getContext('2d');
  if (g) {
    const cx = 64;
    const cy = 64;
    g.clearRect(0, 0, 128, 128);

    // Outer hexagonal badge outline
    const drawHex = (r) => {
      g.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
        const x = cx + Math.cos(a) * r;
        const y = cy + Math.sin(a) * r;
        if (i === 0) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
      g.closePath();
    };

    drawHex(52);
    g.fillStyle = 'rgba(8, 18, 28, 0.86)';
    g.fill();
    g.lineWidth = 4;
    g.strokeStyle = '#0ac8b9';
    g.stroke();

    drawHex(43);
    g.lineWidth = 1.6;
    g.strokeStyle = 'rgba(240, 213, 138, 0.82)';
    g.stroke();

    // Monogram label
    g.font = '800 32px Consolas, "Segoe UI", monospace';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.shadowColor = 'rgba(10, 200, 185, 0.75)';
    g.shadowBlur = 10;
    g.fillStyle = '#f5e6bd';
    g.fillText(monogram, cx, cy + 2);
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Patches shared Fresnel rim glow shader onto ProcRig's 3-role PBR materials.
 */
function patchStageRim(mat, rimUniforms) {
  if (!mat || !mat.isMeshStandardMaterial) return;
  mat.customProgramCacheKey = () => 'bs-champ-rim-v1';
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uRimColor = rimUniforms.uRimColor;
    shader.uniforms.uRimIntensity = rimUniforms.uRimIntensity;
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform vec3 uRimColor;\nuniform float uRimIntensity;'
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
if (uRimIntensity > 0.001) {
  vec3 _rimN = normalize(normal + vec3(1e-5));
  vec3 _rimV = normalize(vViewPosition + vec3(1e-5));
  float _rimF = pow(max(0.0001, 1.0 - abs(dot(_rimN, _rimV))), 2.6);
  totalEmissiveRadiance += uRimColor * (_rimF * uRimIntensity);
}`
      );
  };
}

function easeOutBack(t) {
  const c1 = 1.45;
  const c3 = c1 + 1;
  const x = t - 1;
  return 1 + c3 * x * x * x + c1 * x * x;
}

function easeOutCubic(t) {
  const u = 1 - t;
  return 1 - u * u * u;
}

function shortestAngleDiff(from, to) {
  let d = ((to - from + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/**
 * Mounts an interactive Three.js 3D champion showcase stage inside `containerEl`.
 * Returns `{ setChampion, setHat, triggerPose, playCast, triggerLock, playLockIn, resize, dispose }`.
 * Falls back cleanly to a no-op controller if WebGL cannot be initialized.
 */
export function createChampStage3D(containerEl, opts = {}) {
  if (!containerEl || typeof document === 'undefined') return { ...NOOP_CONTROLLER };

  let renderer = null;
  let canvas = null;
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    canvas = renderer.domElement;
  } catch (err) {
    console.warn('[champ-stage3d] WebGL unavailable, falling back to no-op stage', err);
    return { ...NOOP_CONTROLLER };
  }

  // Calibrated ACES Filmic color pipeline matching 01_LIGHTING_AND_DEPTH.md
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.setClearColor(BG_HEX, 1);

  canvas.style.position = 'absolute';
  canvas.style.inset = '0';
  canvas.style.width = '100%';
  canvas.style.height = '100%';
  canvas.style.display = 'block';
  canvas.style.touchAction = 'none';
  canvas.style.cursor = 'grab';
  containerEl.appendChild(canvas);

  const heroScale = Number.isFinite(opts.heroScale) ? opts.heroScale : DEFAULT_HERO_SCALE;
  const autoSpeed = Number.isFinite(opts.autoRotateSpeed) ? opts.autoRotateSpeed : AUTO_ROTATE_RAD_S;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(BG_HEX);
  scene.fog = new THREE.FogExp2(BG_HEX, 0.055);

  // Vendored RoomEnvironment PMREM IBL (zero network fetches, r160 emitter calibration)
  let pmremGenerator = null;
  let envRT = null;
  try {
    pmremGenerator = new THREE.PMREMGenerator(renderer);
    pmremGenerator.compileEquirectangularShader();
    const roomEnv = new RoomEnvironment();
    const iblScale = 0.68;
    roomEnv.traverse((obj) => {
      if (obj.isLight) {
        obj.intensity *= iblScale;
      } else if (obj.isMesh && obj.material && obj.material.isMeshBasicMaterial && obj.material.color) {
        obj.material.color.multiplyScalar(iblScale);
      }
    });
    envRT = pmremGenerator.fromScene(roomEnv, 0.04);
    roomEnv.dispose();
    pmremGenerator.dispose();
    pmremGenerator = null;
    scene.environment = envRT.texture;
  } catch (err) {
    console.warn('[champ-stage3d] RoomEnvironment IBL init failed; falling back to direct lighting', err);
    if (pmremGenerator) {
      try { pmremGenerator.dispose(); } catch (_) {}
      pmremGenerator = null;
    }
    envRT = null;
  }

  const camera = new THREE.PerspectiveCamera(38, 16 / 9, 0.1, 40);
  const camGoalPos = new THREE.Vector3(0, 1.62, ZOOM_DEFAULT);
  const camLookAt = new THREE.Vector3(0, 0.96, 0);
  let zoomTarget = ZOOM_DEFAULT;
  let zoomCur = ZOOM_DEFAULT;
  let resetYawT = 0;
  let contextLost = false;
  camera.position.copy(camGoalPos);
  camera.lookAt(camLookAt);

  // Track owned GPU resources for deterministic disposal.
  const ownedGeos = [];
  const ownedMats = [];
  const ownedTex = [];
  const trackGeo = (g) => { ownedGeos.push(g); return g; };
  const trackMat = (m) => { ownedMats.push(m); return m; };
  const trackTex = (t) => { ownedTex.push(t); return t; };

  // 3-Point Hero Stage Lighting + Soft Front Key-Fill + Dynamic Champion Back-Rim
  const hemiLight = new THREE.HemisphereLight(SKY_HEX, GROUND_BOUNCE_HEX, envRT ? 0.88 : 1.35);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(KEY_WARM_HEX, 2.25);
  keyLight.position.set(3.0, 5.4, 4.2);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.near = 1.0;
  keyLight.shadow.camera.far = 16.0;
  keyLight.shadow.camera.left = -2.4;
  keyLight.shadow.camera.right = 2.4;
  keyLight.shadow.camera.top = 2.6;
  keyLight.shadow.camera.bottom = -1.6;
  keyLight.shadow.bias = -0.0004;
  keyLight.shadow.normalBias = 0.022;
  keyLight.shadow.radius = 2.2;
  scene.add(keyLight);

  const frontFillLight = new THREE.DirectionalLight(FRONT_FILL_HEX, 0.72);
  frontFillLight.position.set(-1.6, 2.1, 3.8);
  scene.add(frontFillLight);

  const coolRimDir = new THREE.DirectionalLight(RIM_COOL_HEX, 1.15);
  coolRimDir.position.set(-3.4, 2.8, -3.2);
  scene.add(coolRimDir);

  const rimLight = new THREE.PointLight(CYAN_HEX, 3.4, 8.8, 1.6);
  rimLight.position.set(-0.35, 2.05, -2.15);
  scene.add(rimLight);

  const underLight = new THREE.PointLight(CYAN_HEX, 1.15, 4.0, 1.9);
  underLight.position.set(0, 0.24, 0.58);
  scene.add(underLight);

  // Studio floor disc beneath pedestal.
  const floorGeo = trackGeo(new THREE.CircleGeometry(10, 48).rotateX(-Math.PI / 2));
  const floorMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0x070d16,
    roughness: 0.84,
    metalness: 0.22,
    envMapIntensity: 0.45,
  }));
  const floorMesh = new THREE.Mesh(floorGeo, floorMat);
  floorMesh.position.y = -0.16;
  floorMesh.receiveShadow = true;
  scene.add(floorMesh);

  // Sleek Chamfered Dev-Pedestal Plinth at (0, 0, 0) built via LatheGeometry.
  const pedestalGroup = new THREE.Group();
  scene.add(pedestalGroup);

  const plinthProfile = [
    new THREE.Vector2(1.62, -0.16),
    new THREE.Vector2(1.58, -0.10),
    new THREE.Vector2(1.44, -0.05),
    new THREE.Vector2(1.36, -0.02),
    new THREE.Vector2(1.36, 0.02),
    new THREE.Vector2(1.26, 0.055),
    new THREE.Vector2(1.18, 0.08),
    new THREE.Vector2(0.001, 0.08),
  ];
  const basePlinthGeo = trackGeo(new THREE.LatheGeometry(plinthProfile, 12));
  basePlinthGeo.computeVertexNormals();
  const basePlinthMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0x0d1924,
    roughness: 0.36,
    metalness: 0.78,
    envMapIntensity: 0.92,
  }));
  const basePlinth = new THREE.Mesh(basePlinthGeo, basePlinthMat);
  basePlinth.receiveShadow = true;
  pedestalGroup.add(basePlinth);

  // Chamfered brushed-metal top deck inlay with subtle specular rim.
  const topDeckProfile = [
    new THREE.Vector2(1.13, 0.072),
    new THREE.Vector2(1.09, 0.084),
    new THREE.Vector2(0.001, 0.084),
  ];
  const topDeckGeo = trackGeo(new THREE.LatheGeometry(topDeckProfile, 12));
  topDeckGeo.computeVertexNormals();
  const topDeckMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0x132636,
    roughness: 0.30,
    metalness: 0.72,
    envMapIntensity: 0.95,
  }));
  const topDeck = new THREE.Mesh(topDeckGeo, topDeckMat);
  topDeck.receiveShadow = true;
  pedestalGroup.add(topDeck);

  // Chamfered metallic bezel trim around the upper plinth rim.
  const bevelRingGeo = trackGeo(new THREE.TorusGeometry(1.155, 0.014, 8, 24).rotateX(Math.PI / 2));
  const bevelRingMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0x5c7c8e,
    roughness: 0.24,
    metalness: 0.90,
    envMapIntensity: 1.1,
  }));
  const bevelRing = new THREE.Mesh(bevelRingGeo, bevelRingMat);
  bevelRing.position.y = 0.079;
  pedestalGroup.add(bevelRing);

  // Glowing inner accent ring dynamically tinted to selected champion color.
  const innerRingGeo = trackGeo(new THREE.RingGeometry(0.95, 1.03, 12).rotateX(-Math.PI / 2));
  const innerRingMat = trackMat(new THREE.MeshBasicMaterial({
    color: CYAN_HEX,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
    toneMapped: false,
  }));
  const innerRing = new THREE.Mesh(innerRingGeo, innerRingMat);
  innerRing.position.y = 0.088;
  pedestalGroup.add(innerRing);

  const innerHaloGeo = trackGeo(new THREE.RingGeometry(1.03, 1.32, 12).rotateX(-Math.PI / 2));
  const innerHaloMat = trackMat(new THREE.MeshBasicMaterial({
    color: CYAN_HEX,
    transparent: true,
    opacity: 0.24,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
    toneMapped: false,
  }));
  const innerHalo = new THREE.Mesh(innerHaloGeo, innerHaloMat);
  innerHalo.position.y = 0.086;
  pedestalGroup.add(innerHalo);

  // Rotating glowing code/circuit ring orbiting the chamfered plinth collar.
  const circuitTex = trackTex(createCircuitRingTexture());
  const circuitGeo = trackGeo(new THREE.PlaneGeometry(3.26, 3.26).rotateX(-Math.PI / 2));
  const circuitMat = trackMat(new THREE.MeshBasicMaterial({
    map: circuitTex,
    color: CYAN_HEX,
    transparent: true,
    opacity: 0.62,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
    toneMapped: false,
  }));
  const circuitRing = new THREE.Mesh(circuitGeo, circuitMat);
  circuitRing.position.y = 0.042;
  pedestalGroup.add(circuitRing);

  // Counter-rotating outer calibration ring + 6 metallic/gold notches.
  const calibGroup = new THREE.Group();
  calibGroup.position.y = 0.015;
  pedestalGroup.add(calibGroup);

  const outerRingGeo = trackGeo(new THREE.RingGeometry(1.58, 1.625, 48).rotateX(-Math.PI / 2));
  const outerRingMat = trackMat(new THREE.MeshBasicMaterial({
    color: CYAN_HEX,
    transparent: true,
    opacity: 0.52,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
    toneMapped: false,
  }));
  calibGroup.add(new THREE.Mesh(outerRingGeo, outerRingMat));

  const dashRingGeo = trackGeo(new THREE.RingGeometry(1.72, 1.74, 12).rotateX(-Math.PI / 2));
  const dashRingMat = trackMat(new THREE.MeshBasicMaterial({
    color: GOLD_HEX,
    transparent: true,
    opacity: 0.34,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
    toneMapped: false,
  }));
  calibGroup.add(new THREE.Mesh(dashRingGeo, dashRingMat));

  const tickGeo = trackGeo(new THREE.BoxGeometry(0.14, 0.016, 0.036));
  const tickMat = trackMat(new THREE.MeshBasicMaterial({
    color: GOLD_HEX,
    transparent: true,
    opacity: 0.76,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  }));
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2;
    const tick = new THREE.Mesh(tickGeo, tickMat);
    tick.position.set(Math.cos(ang) * 1.67, 0.005, Math.sin(ang) * 1.67);
    tick.rotation.y = -ang;
    calibGroup.add(tick);
  }

  // Orbiting code-bracket accent particles (16 pooled planes sharing 1 geometry + 4 glyph textures).
  const glyphGeo = trackGeo(new THREE.PlaneGeometry(0.21, 0.21));
  const glyphMats = GLYPH_TOKENS.map((tok) => {
    const tex = trackTex(createGlyphTexture(tok));
    return trackMat(new THREE.MeshBasicMaterial({
      map: tex,
      color: CYAN_HEX,
      transparent: true,
      opacity: 0.40,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    }));
  });
  const particleGroup = new THREE.Group();
  scene.add(particleGroup);

  const particles = [];
  const PARTICLE_COUNT = 16;
  for (let i = 0; i < PARTICLE_COUNT; i++) {
    const mesh = new THREE.Mesh(glyphGeo, glyphMats[i % glyphMats.length]);
    const radius = 1.28 + (i % 4) * 0.26;
    const angle = (i / PARTICLE_COUNT) * Math.PI * 2 + (i % 3) * 0.21;
    const baseY = 0.28 + ((i * 0.37) % 1.45);
    const speed = (i % 2 === 0 ? 1 : -1) * (0.16 + (i % 5) * 0.045);
    const bobAmp = 0.06 + (i % 3) * 0.03;
    const phase = i * 1.17;
    const scale = 0.65 + (i % 4) * 0.18;
    mesh.scale.setScalar(scale);
    particleGroup.add(mesh);
    particles.push({ mesh, radius, angle, baseY, speed, bobAmp, phase });
  }

  // Pooled holographic hat badge sprite anchored to rig.bones.head when a hat is equipped.
  const hatTexCache = new Map();
  const hatSpriteMat = trackMat(new THREE.SpriteMaterial({
    transparent: true,
    depthTest: true,
    toneMapped: false,
  }));
  const hatSprite = new THREE.Sprite(hatSpriteMat);
  hatSprite.scale.set(0.42, 0.42, 1);
  hatSprite.renderOrder = 12;
  hatSprite.visible = false;

  // Turntable pivot hosting the live ProcRig.
  const heroPivot = new THREE.Group();
  heroPivot.position.set(0, HERO_Y, 0);
  heroPivot.scale.setScalar(heroScale);
  scene.add(heroPivot);

  // Shared Fresnel rim uniform object patched onto the active ProcRig's 3-role PBR materials.
  const rimUniforms = {
    uRimColor: { value: new THREE.Color(CYAN_HEX) },
    uRimIntensity: { value: 0.0 },
  };
  let rimT = 0;
  let rimDur = 0;
  let rimPeak = 0;

  function pulseRim(colorOrHex, peak = 1.65, dur = 0.42) {
    if (colorOrHex && colorOrHex.isColor) rimUniforms.uRimColor.value.copy(colorOrHex);
    else rimUniforms.uRimColor.value.setHex(Number.isFinite(colorOrHex) ? colorOrHex : CYAN_HEX);
    rimPeak = peak;
    rimDur = Math.max(0.05, dur);
    rimT = rimDur;
    rimUniforms.uRimIntensity.value = peak;
  }

  // Runtime state.
  let disposed = false;
  let rig = null;
  let curChampId = '';
  let desiredChampId = '';
  let spawnSeq = 0;
  let curHat = opts.initialHat || '';
  let poseIdx = 0;

  // Visual transition & animation timers (pre-allocated colors, zero per-frame allocations).
  const curAccent = new THREE.Color(CYAN_HEX);
  const targetAccent = new THREE.Color(CYAN_HEX);
  const goldColor = new THREE.Color(GOLD_HEX);
  const cyanColor = new THREE.Color(CYAN_HEX);
  const tmpColor = new THREE.Color();

  let swapT = 0;
  let swapLanded = true;
  let ringPulse = 0;
  let lockT = 0;
  let lockedHold = false;
  let recoilT = 0;
  let recoilDur = 0.24;
  let recoilStr = 0;
  let stageFidgetT = 0;

  // Interactive turntable rotation state.
  let yaw = 0;
  let yawVel = 0;
  let dragging = false;
  let activePointerId = null;
  let lastPointerX = 0;
  let lastPointerMs = 0;
  let movedPx = 0;
  let idleResumeT = 0;

  function applyHatVisual() {
    if (!rig) {
      if (hatSprite.parent) hatSprite.parent.remove(hatSprite);
      hatSprite.visible = false;
      return;
    }
    if (!curHat) {
      if (hatSprite.parent) hatSprite.parent.remove(hatSprite);
      hatSprite.visible = false;
      return;
    }
    let tex = hatTexCache.get(curHat);
    if (!tex) {
      tex = trackTex(createHatBadgeTexture(curHat));
      hatTexCache.set(curHat, tex);
    }
    hatSpriteMat.map = tex;
    hatSpriteMat.needsUpdate = true;

    const anchor = (rig.bones && rig.bones.head) || rig.model;
    if (hatSprite.parent !== anchor) anchor.add(hatSprite);
    hatSprite.position.set(0, anchor === rig.model ? (rig.K ? rig.K.H + 0.28 : 2.3) : 0.46, 0);
    hatSprite.visible = true;
  }

  function clearCurrentHero() {
    if (hatSprite.parent) hatSprite.parent.remove(hatSprite);
    hatSprite.visible = false;
    if (rig) {
      if (rig.model && rig.model.parent) rig.model.parent.remove(rig.model);
      rig.dispose();
      rig = null;
    }
    curChampId = '';
  }

  function spawnHero(champId) {
    if (disposed) return;
    const def = champId && CHAMPIONS[champId] ? CHAMPIONS[champId] : null;
    if (!def) {
      clearCurrentHero();
      targetAccent.setHex(CYAN_HEX);
      return;
    }

    clearCurrentHero();
    curChampId = champId;

    const profile = getChampionProfile(champId);
    const palArg = (def.look && def.look.palette) || null;
    const accentHex = Number.isFinite(def.color)
      ? def.color
      : (profile && profile.palette && Number.isFinite(profile.palette.accent) ? profile.palette.accent : CYAN_HEX);
    targetAccent.setHex(accentHex);

    rig = new ProcRig(champId, '', palArg, '', { lite: false });

    // Patch Fresnel rim shader onto all 3 PBR roles (matte, metal, accent).
    for (let i = 0; i < rig.mats.length; i++) {
      patchStageRim(rig.mats[i], rimUniforms);
    }

    // Apply champion-calibrated height/width proportions on top of archetype metrics.
    const sc = (rig._entry && Array.isArray(rig._entry.scale)) ? rig._entry.scale : [1, 1];
    const kh = Number.isFinite(sc[0]) ? sc[0] : 1;
    const kw = Number.isFinite(sc[1]) ? sc[1] : 1;
    rig.model.scale.set(RIG_STAGE_UNIT * kw, RIG_STAGE_UNIT * kh, RIG_STAGE_UNIT * kw);
    heroPivot.add(rig.model);

    applyHatVisual();

    // Trigger entrance drop-in choreography (0.42s drop + knee-compression landing settle),
    // or salute immediately if the user locked in while the champion batch was loading.
    if (lockedHold) {
      rig.triggerShowcase('salute', 0.75);
      rig.update(0.016, 0, false, { yawVel: 0 });
      swapT = 0;
      swapLanded = true;
      ringPulse = 1.25;
      recoilDur = 0.36;
      recoilT = recoilDur;
      recoilStr = 0.07;
      stageFidgetT = 0;
      heroPivot.position.set(0, HERO_Y, 0);
      heroPivot.scale.setScalar(heroScale);
      pulseRim(GOLD_HEX, 2.35, 0.85);
    } else {
      rig.triggerShowcase('entrance', SWAP_ANIM_S);
      rig.update(0.016, 0, false, { yawVel: 0 });
      swapT = SWAP_ANIM_S;
      swapLanded = false;
      ringPulse = 0.85;
      recoilT = 0;
      stageFidgetT = 0;
      heroPivot.position.set(0, HERO_Y + 0.35, 0);
      heroPivot.scale.setScalar(heroScale * 0.72);
      pulseRim(targetAccent, 1.45, 0.38);
    }
  }

  async function requestSpawnHero(champId) {
    if (disposed) return;
    const def = champId && CHAMPIONS[champId] ? CHAMPIONS[champId] : null;
    if (!def) {
      spawnSeq += 1;
      desiredChampId = '';
      lockedHold = false;
      lockT = 0;
      clearCurrentHero();
      targetAccent.setHex(CYAN_HEX);
      return;
    }

    desiredChampId = champId;
    const seq = ++spawnSeq;
    lockedHold = false;
    lockT = 0;

    if (isChampionBatchLoaded(champId) || getChampionProfile(champId)) {
      spawnHero(champId);
      return;
    }

    // Clear stale hero immediately while awaiting the lazy batch so the pedestal stays responsive.
    clearCurrentHero();
    ringPulse = Math.max(ringPulse, 0.55);
    await ensureChampionBatch(champId);
    if (disposed || seq !== spawnSeq || desiredChampId !== champId) return;
    spawnHero(champId);
  }

  function setChampion(champId, hatOrOpts) {
    if (disposed) return;
    if (hatOrOpts !== undefined) {
      if (hatOrOpts && typeof hatOrOpts === 'object') {
        if (hatOrOpts.hat !== undefined) curHat = hatOrOpts.hat || '';
      } else {
        curHat = hatOrOpts || '';
      }
    }

    const nextId = champId && CHAMPIONS[champId] ? champId : '';
    if (!nextId) {
      spawnSeq += 1;
      desiredChampId = '';
      clearCurrentHero();
      targetAccent.setHex(CYAN_HEX);
      lockedHold = false;
      lockT = 0;
      return;
    }

    const def = CHAMPIONS[nextId];
    targetAccent.setHex(Number.isFinite(def.color) ? def.color : CYAN_HEX);

    if (nextId === curChampId && rig) {
      desiredChampId = nextId;
      applyHatVisual();
      ringPulse = Math.max(ringPulse, 0.45);
      pulseRim(targetAccent, 1.15, 0.30);
      return;
    }

    if (nextId === desiredChampId && !rig) {
      return;
    }

    requestSpawnHero(nextId);
  }

  function setHat(hatId) {
    if (disposed) return;
    curHat = hatId || '';
    applyHatVisual();
  }

  function triggerPose(slotName) {
    if (disposed || !rig) return;
    const norm = typeof slotName === 'string' ? slotName.toLowerCase() : '';
    const slot = POSE_SLOTS.includes(norm)
      ? norm
      : POSE_SLOTS[poseIdx++ % POSE_SLOTS.length];

    const upper = slot.toUpperCase();
    const profile = getChampionProfile(curChampId) || rig.profile;
    const mapped = profile && profile.castMap ? profile.castMap[upper] : '';

    if (mapped === 'STANCE_SWAP') {
      const stanceKeys = rig._stanceGroups ? Object.keys(rig._stanceGroups) : [];
      if (stanceKeys.length > 1) {
        const curIdx = stanceKeys.indexOf(rig.stance);
        const nextKey = stanceKeys[(curIdx + 1) % stanceKeys.length];
        rig.setStance(nextKey, { flourish: true, dur: 0.36 });
      } else {
        rig.triggerCast('STANCE_SWAP', 0.36, upper);
      }
    } else {
      rig.triggerShowcase(`preview:${slot}`, slot === 'r' ? 0.68 : 0.56);
    }

    stageFidgetT = 0;
    recoilDur = slot === 'r' ? 0.32 : 0.24;
    recoilT = recoilDur;
    recoilStr = slot === 'r' ? 0.08 : 0.055;
    pulseRim(targetAccent, slot === 'r' ? 1.95 : 1.65, 0.48);
    ringPulse = Math.max(ringPulse, slot === 'r' ? 0.92 : 0.72);
  }

  function triggerLock() {
    if (disposed) return;
    lockT = LOCK_ANIM_S;
    lockedHold = true;
    ringPulse = 1.25;
    stageFidgetT = 0;
    yawVel = 0;
    idleResumeT = RESUME_DRIFT_DELAY_S;

    if (rig) {
      rig.triggerShowcase('salute', 0.75);
      recoilDur = 0.36;
      recoilT = recoilDur;
      recoilStr = 0.07;
      pulseRim(GOLD_HEX, 2.35, 0.85);
    }
  }

  // Lazily spawn initial champion if provided in options.
  if (opts.initialChamp && CHAMPIONS[opts.initialChamp]) {
    const initDef = CHAMPIONS[opts.initialChamp];
    targetAccent.setHex(Number.isFinite(initDef.color) ? initDef.color : CYAN_HEX);
    requestSpawnHero(opts.initialChamp);
  }

  function setZoom(z) {
    if (disposed || !Number.isFinite(z)) return;
    zoomTarget = THREE.MathUtils.clamp(z, ZOOM_MIN, ZOOM_MAX);
    idleResumeT = Math.max(idleResumeT, 1.4);
  }

  function getZoom() {
    return zoomTarget;
  }

  function resetView() {
    if (disposed) return;
    zoomTarget = ZOOM_DEFAULT;
    yawVel = 0;
    resetYawT = 0.55;
    idleResumeT = RESUME_DRIFT_DELAY_S;
    stageFidgetT = 0;
    ringPulse = Math.max(ringPulse, 0.36);
  }

  // Pointer drag turntable + tap-to-pose + wheel zoom + dblclick camera reset.
  function onPointerDown(e) {
    if (disposed || e.button > 0) return;
    dragging = true;
    resetYawT = 0;
    activePointerId = e.pointerId;
    lastPointerX = e.clientX;
    lastPointerMs = performance.now();
    movedPx = 0;
    yawVel = 0;
    idleResumeT = RESUME_DRIFT_DELAY_S;
    stageFidgetT = 0;
    canvas.style.cursor = 'grabbing';
    try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
  }

  function onPointerMove(e) {
    if (!dragging || e.pointerId !== activePointerId) return;
    const now = performance.now();
    const dx = e.clientX - lastPointerX;
    const dt = Math.max(0.008, (now - lastPointerMs) / 1000);
    lastPointerX = e.clientX;
    lastPointerMs = now;
    movedPx += Math.abs(dx);
    const deltaYaw = dx * 0.0115;
    yaw += deltaYaw;
    yawVel = THREE.MathUtils.clamp(deltaYaw / dt, -9, 9);
    idleResumeT = RESUME_DRIFT_DELAY_S;
    stageFidgetT = 0;
  }

  function endDrag(e, isTapCandidate) {
    if (!dragging || (activePointerId !== null && e.pointerId !== activePointerId)) return;
    dragging = false;
    try { canvas.releasePointerCapture(activePointerId); } catch (_) {}
    activePointerId = null;
    canvas.style.cursor = 'grab';
    idleResumeT = RESUME_DRIFT_DELAY_S;
    if (isTapCandidate && movedPx < 6) {
      triggerPose();
    }
  }

  function onWheel(e) {
    if (disposed) return;
    e.preventDefault();
    const step = THREE.MathUtils.clamp(e.deltaY, -160, 160) * 0.0024;
    zoomTarget = THREE.MathUtils.clamp(zoomTarget + step, ZOOM_MIN, ZOOM_MAX);
    idleResumeT = Math.max(idleResumeT, 1.6);
  }

  function onDblClick(e) {
    if (disposed) return;
    e.preventDefault();
    resetView();
  }

  function onContextLost(e) {
    if (e && typeof e.preventDefault === 'function') e.preventDefault();
    contextLost = true;
  }

  function onContextRestored() {
    if (disposed) return;
    contextLost = false;
    try {
      if (typeof renderer.resetState === 'function') renderer.resetState();
      for (let i = 0; i < ownedTex.length; i++) if (ownedTex[i]) ownedTex[i].needsUpdate = true;
      hatTexCache.forEach((t) => { if (t) t.needsUpdate = true; });
      scene.traverse((obj) => {
        if (!obj.material) return;
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (let i = 0; i < mats.length; i++) {
          const m = mats[i];
          if (m) {
            if (m.map) m.map.needsUpdate = true;
            m.needsUpdate = true;
          }
        }
      });
      resize();
      renderer.render(scene, camera);
    } catch (err) {
      console.warn('[champ-stage3d] context restore failed', err);
    }
  }

  const onPointerUp = (e) => endDrag(e, true);
  const onPointerCancel = (e) => endDrag(e, false);

  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointercancel', onPointerCancel);
  canvas.addEventListener('wheel', onWheel, { passive: false });
  canvas.addEventListener('dblclick', onDblClick);
  canvas.addEventListener('webglcontextlost', onContextLost, false);
  canvas.addEventListener('webglcontextrestored', onContextRestored, false);

  // Responsive canvas sizing.
  function resize() {
    if (disposed) return;
    const w = Math.max(1, containerEl.clientWidth || containerEl.offsetWidth || 320);
    const h = Math.max(1, containerEl.clientHeight || containerEl.offsetHeight || 240);
    const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

  let resizeObserver = null;
  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(() => resize());
    resizeObserver.observe(containerEl);
  }
  window.addEventListener('resize', resize);
  resize();

  // Render loop with automatic tab-visibility pause.
  let rafId = 0;
  let lastMs = 0;
  let elapsed = 0;

  function tick(nowMs) {
    if (disposed || document.hidden) {
      rafId = 0;
      return;
    }
    rafId = requestAnimationFrame(tick);

    const dt = lastMs > 0 ? Math.min(0.05, Math.max(0.001, (nowMs - lastMs) / 1000)) : 0.016;
    lastMs = nowMs;
    elapsed += dt;

    // Turntable inertia, double-click reset, lock-in camera-facing settle, and idle auto-drift.
    let frameYawVel = yawVel;
    if (!dragging) {
      if (lockT > 0) {
        const diff = shortestAngleDiff(yaw, 0.16);
        const step = diff * (1 - Math.exp(-7.5 * dt));
        yaw += step;
        frameYawVel = step / dt;
      } else if (resetYawT > 0) {
        resetYawT = Math.max(0, resetYawT - dt);
        const diff = shortestAngleDiff(yaw, 0);
        const step = diff * (1 - Math.exp(-9.0 * dt));
        yaw += step;
        frameYawVel = step / dt;
      } else {
        if (Math.abs(yawVel) > 0.0005) {
          yaw += yawVel * dt;
          yawVel *= Math.exp(-7.5 * dt);
        } else {
          yawVel = 0;
        }
        if (idleResumeT > 0) {
          idleResumeT = Math.max(0, idleResumeT - dt);
        } else {
          yaw += autoSpeed * dt;
          frameYawVel = autoSpeed;
        }
      }
    }
    heroPivot.rotation.y = yaw;

    // Entrance drop-in animation (0.18s drop onto plinth + 0.24s landing compression).
    if (swapT > 0) {
      swapT = Math.max(0, swapT - dt);
      const p = 1 - swapT / SWAP_ANIM_S;
      if (p < DROP_PHASE_FRAC) {
        const dropU = p / DROP_PHASE_FRAC;
        heroPivot.position.y = HERO_Y + 0.35 * (1 - easeOutCubic(dropU));
        const s = THREE.MathUtils.lerp(0.72, 1.0, easeOutBack(dropU));
        heroPivot.scale.setScalar(heroScale * s);
      } else {
        if (!swapLanded) {
          swapLanded = true;
          ringPulse = 1.05;
          pulseRim(targetAccent, 1.65, 0.42);
        }
        heroPivot.position.y = HERO_Y;
        heroPivot.scale.setScalar(heroScale);
      }
    } else {
      if (heroPivot.position.y !== HERO_Y) heroPivot.position.y = HERO_Y;
      if (heroPivot.scale.x !== heroScale) heroPivot.scale.setScalar(heroScale);
    }

    // Subtle cast/lock recoil kick along local Z.
    if (recoilT > 0) {
      recoilT = Math.max(0, recoilT - dt);
      const rp = 1 - recoilT / recoilDur;
      const kick = Math.sin(rp * Math.PI) * (1 - rp) * recoilStr;
      heroPivot.position.z = -kick;
    } else if (heroPivot.position.z !== 0) {
      heroPivot.position.z = 0;
    }

    // Lock-in dramatic celebration (0.80s camera zoom + gold rim/pedestal surge) & smooth wheel zoom.
    let lockFlash = 0;
    if (lockT > 0) {
      lockT = Math.max(0, lockT - dt);
      const p = 1 - lockT / LOCK_ANIM_S;
      lockFlash = Math.sin(p * Math.PI);
    }
    const goalZ = lockedHold ? Math.min(zoomTarget, ZOOM_LOCK) : zoomTarget;
    zoomCur += (goalZ - zoomCur) * (1 - Math.exp(-8.5 * dt));
    const zoomU = THREE.MathUtils.clamp((zoomCur - ZOOM_MIN) / (ZOOM_MAX - ZOOM_MIN), 0, 1);
    camGoalPos.set(0, THREE.MathUtils.lerp(1.42, 1.66, zoomU), zoomCur);
    camLookAt.set(0, THREE.MathUtils.lerp(1.06, 0.94, zoomU), 0);
    camera.position.lerp(camGoalPos, 1 - Math.exp(-7.5 * dt));
    camera.lookAt(camLookAt);

    // Fresnel rim intensity decay.
    if (rimT > 0) {
      rimT = Math.max(0, rimT - dt);
      const frac = rimDur > 0 ? rimT / rimDur : 0;
      rimUniforms.uRimIntensity.value = rimPeak * frac * frac;
      if (rimT <= 0) {
        rimDur = 0;
        rimPeak = 0;
        rimUniforms.uRimIntensity.value = 0;
      }
    }

    // Pedestal, circuit ring, and rim light color transitions.
    curAccent.lerp(targetAccent, 1 - Math.exp(-7.0 * dt));
    ringPulse = Math.max(0, ringPulse - dt * 1.85);

    const ringGlowColor = tmpColor.copy(curAccent).lerp(goldColor, lockFlash * 0.92);
    innerRingMat.color.copy(ringGlowColor);
    innerHaloMat.color.copy(ringGlowColor);
    innerRingMat.opacity = 0.72 + Math.sin(elapsed * 2.4) * 0.08 + ringPulse * 0.25 + lockFlash * 0.25;
    innerHaloMat.opacity = 0.20 + ringPulse * 0.28 + lockFlash * 0.35;

    const ringScale = 1 + ringPulse * 0.06 + lockFlash * 0.09;
    innerRing.scale.setScalar(ringScale);
    innerHalo.scale.setScalar(1 + ringPulse * 0.10 + lockFlash * 0.14);

    // Rotating glowing code/circuit ring + counter-rotating calibration ring.
    circuitRing.rotation.y = -elapsed * 0.26 - lockFlash * 0.42;
    circuitMat.color.copy(ringGlowColor);
    circuitMat.opacity = 0.50 + Math.sin(elapsed * 1.9) * 0.06 + ringPulse * 0.22 + lockFlash * 0.32;

    calibGroup.rotation.y = elapsed * 0.18 + lockFlash * 0.35;
    outerRingMat.color.copy(cyanColor).lerp(goldColor, lockFlash * 0.95);
    outerRingMat.opacity = 0.48 + lockFlash * 0.45;
    dashRingMat.opacity = 0.30 + lockFlash * 0.55;
    tickMat.opacity = 0.68 + lockFlash * 0.32;

    // Dynamic back-rim & under-pedestal accent lights.
    rimLight.color.copy(ringGlowColor);
    rimLight.intensity = 3.4 + ringPulse * 2.0 + lockFlash * 3.2;
    underLight.color.copy(ringGlowColor);
    underLight.intensity = 1.15 + ringPulse * 0.85 + lockFlash * 1.35;

    // Orbiting code-bracket particles.
    for (let i = 0; i < glyphMats.length; i++) {
      glyphMats[i].color.copy(ringGlowColor);
      glyphMats[i].opacity = 0.30 + lockFlash * 0.35;
    }
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      const ang = p.angle + elapsed * p.speed;
      p.mesh.position.set(
        Math.cos(ang) * p.radius,
        p.baseY + Math.sin(elapsed * 1.4 + p.phase) * p.bobAmp,
        Math.sin(ang) * p.radius
      );
      p.mesh.quaternion.copy(camera.quaternion);
    }

    // Periodic idle office-prop fidget on turntable (5.5s interval when idle).
    if (rig) {
      const anim = rig.anim;
      if (dragging || lockT > 0 || swapT > 0 || (anim && anim.actionType)) {
        stageFidgetT = 0;
        if (dragging && anim) anim.idleTimer = 0;
      } else if (anim && !anim.fidgetActive) {
        stageFidgetT += dt;
        if (stageFidgetT >= FIDGET_INTERVAL_S) {
          stageFidgetT = 0;
          rig.triggerFidget();
          ringPulse = Math.max(ringPulse, 0.32);
        }
      } else {
        stageFidgetT = 0;
      }

      rig.update(dt, 0, false, { yawVel: frameYawVel });
    }

    const rawGl = renderer.getContext && renderer.getContext();
    const glLost = contextLost || !!(rawGl && typeof rawGl.isContextLost === 'function' && rawGl.isContextLost());
    if (!glLost) renderer.render(scene, camera);
  }

  function startLoop() {
    if (disposed || document.hidden || rafId) return;
    lastMs = 0;
    rafId = requestAnimationFrame(tick);
  }

  function onVisibilityChange() {
    if (document.hidden) {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    } else {
      startLoop();
    }
  }

  document.addEventListener('visibilitychange', onVisibilityChange);
  startLoop();

  function dispose() {
    if (disposed) return;
    disposed = true;
    spawnSeq += 1;
    desiredChampId = '';

    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    if (resizeObserver) {
      resizeObserver.disconnect();
      resizeObserver = null;
    }
    window.removeEventListener('resize', resize);
    document.removeEventListener('visibilitychange', onVisibilityChange);
    canvas.removeEventListener('pointerdown', onPointerDown);
    canvas.removeEventListener('pointermove', onPointerMove);
    canvas.removeEventListener('pointerup', onPointerUp);
    canvas.removeEventListener('pointercancel', onPointerCancel);
    canvas.removeEventListener('wheel', onWheel);
    canvas.removeEventListener('dblclick', onDblClick);
    canvas.removeEventListener('webglcontextlost', onContextLost, false);
    canvas.removeEventListener('webglcontextrestored', onContextRestored, false);

    clearCurrentHero();
    hatTexCache.clear();

    scene.environment = null;
    if (envRT) {
      envRT.dispose();
      envRT = null;
    }
    if (pmremGenerator) {
      pmremGenerator.dispose();
      pmremGenerator = null;
    }
    if (keyLight.shadow && keyLight.shadow.map) {
      keyLight.shadow.map.dispose();
      keyLight.shadow.map = null;
    }

    for (let i = 0; i < ownedGeos.length; i++) ownedGeos[i].dispose();
    for (let i = 0; i < ownedMats.length; i++) ownedMats[i].dispose();
    for (let i = 0; i < ownedTex.length; i++) ownedTex[i].dispose();
    ownedGeos.length = 0;
    ownedMats.length = 0;
    ownedTex.length = 0;

    renderer.dispose();
    try { if (!contextLost && typeof renderer.forceContextLoss === 'function') renderer.forceContextLoss(); } catch (_) { /* ignore */ }
    if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
  }

  return {
    setChampion,
    setHat,
    triggerPose,
    playCast: triggerPose,
    triggerLock,
    playLockIn: triggerLock,
    resetView,
    setZoom,
    getZoom,
    resize,
    dispose,
  };
}
