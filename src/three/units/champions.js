// units/champions.js - All 36 bespoke non-boxy procedural 3D champions (ProcRig + 3-role PBR materials),
// Fresnel rim shader patch (bs-champ-rim-v1), unified 6-socket API, live stance/CC/recall/hit-flinch
// animation state machine, team ring, and grounded contact shadow.
// Author: Duke Nguyen (duc.nguyen@onethesis.com)
import * as THREE from 'three';
import { CHAMPIONS, parseKitTags } from '../../../shared/moba/champions.js';
import { HATS } from '../../data/cosmetics.js';
import { S } from '../world/ground.js';
import { paint, merge, isColorblindMode, getTeamPalette } from './geo.js';
import { gearGeometryPBR, gearMaterials } from './gear.js';
import { ProcRig, getChampionProfile, disposeProc, BAYER_DITHER_GLSL } from './proc.js';

// Lazy-load bespoke sculpted champion profiles across Batches 1-6 on demand.
export const CHAMP_BATCH = Object.freeze({
  // Batch 1
  pixel: './champions-b1.js',
  stack: './champions-b1.js',
  ops: './champions-b1.js',
  tester: './champions-b1.js',
  zero: './champions-b1.js',
  model: './champions-b1.js',
  // Batch 2
  guard: './champions-b2.js',
  cleaner: './champions-b2.js',
  courier: './champions-b2.js',
  embedded: './champions-b2.js',
  dev: './champions-b2.js',
  appdev: './champions-b2.js',
  // Batch 3
  sprint: './champions-b3.js',
  cache: './champions-b3.js',
  hr: './champions-b3.js',
  lint: './champions-b3.js',
  barista: './champions-b3.js',
  oncall: './champions-b3.js',
  // Batch 4
  lex: './champions-b4.js',
  closer: './champions-b4.js',
  growth: './champions-b4.js',
  wire: './champions-b4.js',
  indie: './champions-b4.js',
  mod: './champions-b4.js',
  // Batch 5
  ledger: './champions-b5.js',
  roadmap: './champions-b5.js',
  recruiter: './champions-b5.js',
  arch: './champions-b5.js',
  cloudy: './champions-b5.js',
  router: './champions-b5.js',
  // Batch 6
  em: './champions-b6.js',
  cabler: './champions-b6.js',
  viral: './champions-b6.js',
  clip: './champions-b6.js',
  ticket: './champions-b6.js',
  aide: './champions-b6.js',
});

const BATCH_LOADERS = Object.freeze({
  './champions-b1.js': () => import('./champions-b1.js'),
  './champions-b2.js': () => import('./champions-b2.js'),
  './champions-b3.js': () => import('./champions-b3.js'),
  './champions-b4.js': () => import('./champions-b4.js'),
  './champions-b5.js': () => import('./champions-b5.js'),
  './champions-b6.js': () => import('./champions-b6.js'),
});

const _batchPromises = new Map();
const _loadedBatches = new Set();

function resolveBatchPath(champId) {
  if (typeof champId !== 'string') return null;
  return Object.prototype.hasOwnProperty.call(CHAMP_BATCH, champId) ? CHAMP_BATCH[champId] : null;
}

/**
 * Returns true if the bespoke sculpted profile (or its batch module) for champId is loaded.
 */
export function isChampionBatchLoaded(champId) {
  if (!champId) return false;
  if (getChampionProfile(champId)) return true;
  const batch = resolveBatchPath(champId);
  return !!(batch && _loadedBatches.has(batch));
}

/**
 * Lazily load the champions-bN.js batch registering champId's bespoke ProcRig profile.
 * Idempotent and deduplicated per batch file; resolves true on load or false on unknown id / error.
 */
export function ensureChampionBatch(champId) {
  const batch = resolveBatchPath(champId);
  if (!batch) return Promise.resolve(false);
  if (getChampionProfile(champId)) {
    _loadedBatches.add(batch);
    return Promise.resolve(true);
  }
  if (_loadedBatches.has(batch)) return Promise.resolve(true);
  const existing = _batchPromises.get(batch);
  if (existing) return existing;

  const p = BATCH_LOADERS[batch]()
    .then(() => {
      _loadedBatches.add(batch);
      return true;
    })
    .catch((err) => {
      _batchPromises.delete(batch);
      console.warn('[champions] lazy batch load failed:', batch, err);
      return false;
    });

  _batchPromises.set(batch, p);
  return p;
}

/**
 * Deduplicated batch preload for an iterable of champion ids (or a single id).
 * Only loads the distinct champions-bN.js batches required for the requested champions.
 */
export function preloadChampionModels(champIds) {
  if (!champIds) return Promise.resolve([]);
  const iterable = typeof champIds === 'string' ? [champIds] : champIds;
  const seenBatches = new Set();
  const tasks = [];
  for (const id of iterable) {
    const batch = resolveBatchPath(id);
    if (!batch || seenBatches.has(batch)) continue;
    seenBatches.add(batch);
    tasks.push(ensureChampionBatch(id));
  }
  return tasks.length ? Promise.all(tasks) : Promise.resolve([]);
}

/**
 * Preload all 6 champion model batches (intended for lab/audit tools).
 */
export function preloadAllChampionModels() {
  return preloadChampionModels(['pixel', 'guard', 'sprint', 'lex', 'ledger', 'em']);
}

export { disposeProc };

const CHAMP_SCALE = 0.72;
const TELEPORT_PX = 500; // One-frame jumps above this threshold (respawn, recall, blink) are not locomotion.
const RECALL_MS = 4000;
const STANCE_TINT = Object.freeze({
  hotfix: 0xffb0d0,
  feature: 0xb8f5a0,
  bucket: 0xb0dcff,
  allies: 0x98f5d8,
  core: 0xa6c8ff,
  overdraft: 0xff705c,
  flight: 0xc2b0ff,
  charge: 0xff7878,
});

const _tmpCol = new THREE.Color();
const _tmpCol2 = new THREE.Color();
const _tmpBox = new THREE.Box3();
const _tmpBox2 = new THREE.Box3();
const _tmpMat = new THREE.Matrix4();
const _tmpTip = new THREE.Vector3();

export const SOCKET_HEIGHT = {
  feet: 0.04,
  chest: 0.85,
  head: 1.32,
  hand_r: 0.82,
  hand_l: 0.82,
  weapon_tip: 0.92,
};

export const SOCKET_FWD = {
  feet: 0,
  chest: 0.08,
  head: 0.04,
  hand_r: 0.24,
  hand_l: 0.24,
  weapon_tip: 0.52,
};

export const SOCKET_RIGHT = {
  feet: 0,
  chest: 0,
  head: 0,
  hand_r: 0.26,
  hand_l: -0.26,
  weapon_tip: 0.26,
};

// Procedural archetype registry table (kept for backward compatibility with external LOOK inspectors).
export const LOOK = {
  pixel: ['P:A4_COAT_MAGE', null, null],
  stack: ['P:A1_BULWARK', null, null],
  ops: ['P:A7_CHASSIS_MECH', null, null],
  tester: ['P:A5_MARKSMAN', null, null],
  zero: ['P:A3_PHANTOM', null, null],
  model: ['P:A4_COAT_MAGE', null, null],
  guard: ['P:A1_BULWARK', null, null],
  cleaner: ['P:A2_STRIKER', null, null],
  courier: ['P:A8_MOBILITY_RIDER', null, null],
  embedded: ['P:A7_CHASSIS_MECH', null, null],
  dev: ['P:A2_STRIKER', null, null],
  appdev: ['P:A5_MARKSMAN', null, null],
  sprint: ['P:A8_MOBILITY_RIDER', null, null],
  cache: ['P:A7_CHASSIS_MECH', null, null],
  hr: ['P:A6_PACK_SUPPORT', null, null],
  lint: ['P:A3_PHANTOM', null, null],
  barista: ['P:A6_PACK_SUPPORT', null, null],
  oncall: ['P:A6_PACK_SUPPORT', null, null],
  lex: ['P:A1_BULWARK', null, null],
  closer: ['P:A2_STRIKER', null, null],
  growth: ['P:A2_STRIKER', null, null],
  wire: ['P:A4_COAT_MAGE', null, null],
  indie: ['P:A5_MARKSMAN', null, null],
  mod: ['P:A6_PACK_SUPPORT', null, null],
  ledger: ['P:A1_BULWARK', null, null],
  roadmap: ['P:A1_BULWARK', null, null],
  recruiter: ['P:A3_PHANTOM', null, null],
  arch: ['P:A4_COAT_MAGE', null, null],
  cloudy: ['P:A5_MARKSMAN', null, null],
  router: ['P:A7_CHASSIS_MECH', null, null],
  em: ['P:A1_BULWARK', null, null],
  cabler: ['P:A2_STRIKER', null, null],
  viral: ['P:A4_COAT_MAGE', null, null],
  clip: ['P:A5_MARKSMAN', null, null],
  ticket: ['P:A6_PACK_SUPPORT', null, null],
  aide: ['P:A6_PACK_SUPPORT', null, null],
};

// Fallback size multipliers [height, width] when a champion profile omits explicit scale.
const SIZE_K = {
  stack: [1.08, 1.12], guard: [1.12, 1.15], ops: [1.18, 1.15], embedded: [0.92, 0.96],
  barista: [0.95, 1.0], cleaner: [1.08, 0.88], lint: [1.12, 0.95], oncall: [0.98, 1.0],
  sprint: [1.20, 1.0], tester: [1.0, 1.0], appdev: [1.1, 0.95], cache: [0.92, 1.1],
  hr: [1.1, 0.92], pixel: [1.0, 0.95], model: [1.1, 0.95], zero: [0.95, 0.88],
  courier: [0.95, 0.95], dev: [1.0, 1.1], lex: [1.1, 1.1], closer: [1.0, 0.95],
  growth: [1.0, 0.95], wire: [1.0, 0.92], indie: [0.95, 0.95], mod: [1.05, 1.0],
  ledger: [1.1, 1.15], roadmap: [1.12, 1.12], recruiter: [1.0, 0.9], arch: [1.1, 0.95],
  cloudy: [0.95, 0.95], router: [0.95, 1.0], em: [1.1, 1.0], cabler: [1.0, 1.0],
  viral: [0.98, 0.95], clip: [0.95, 0.92], ticket: [1.0, 0.95], aide: [1.05, 0.9],
};

// Silhouette scale by role: [height scale, width multiplier].
const ROLE_SIZE = {
  Tank: [0.84, 1.14],
  Vanguard: [0.84, 1.14],
  Juggernaut: [0.82, 1.12],
  Fighter: [0.77, 1.05],
  Bruiser: [0.78, 1.06],
  Diver: [0.76, 1.03],
  Skirmisher: [0.74, 1.0],
  Controller: [0.72, 0.98],
  Specialist: [0.72, 0.98],
  Mage: [0.72, 0.98],
  Marksman: [0.70, 0.93],
  Assassin: [0.66, 0.90],
  Jungler: [0.71, 1.00],
  Support: [0.68, 0.98],
  Enchanter: [0.68, 0.98],
};

const WEAPON_STYLE = {
  stack: 'chop', dev: 'chop', lex: 'chop',
  zero: 'thrust', courier: 'thrust', tester: 'thrust', lint: 'thrust',
  closer: 'thrust', growth: 'thrust', recruiter: 'thrust', cabler: 'thrust',
  guard: 'slam', barista: 'slam', mod: 'slam', ledger: 'slam', roadmap: 'slam', em: 'slam',
  cleaner: 'sweep',
  pixel: 'channel', model: 'channel', hr: 'channel', appdev: 'channel',
  wire: 'channel', indie: 'channel', arch: 'channel', viral: 'channel',
  clip: 'channel', ticket: 'channel', aide: 'channel',
  ops: 'pulse', embedded: 'pulse', cache: 'pulse', sprint: 'pulse',
  oncall: 'pulse', cloudy: 'pulse', router: 'pulse',
};

const PROC_KIND_MAP = {
  chop: 'cast_sweep',
  thrust: 'cast_thrust',
  slam: 'cast_slam',
  sweep: 'cast_sweep',
  channel: 'cast_channel',
  pulse: 'cast_channel',
  raise: 'cast_channel',
  spin: 'spin',
};

// Cosmetic store hats lookup (zero raw emojis: rendered as crisp procedural vector crests).
const HAT_INFO = Object.fromEntries(HATS.filter((h) => h && h.id).map((h) => [h.id, h]));
const HAT_BADGE_COLORS = Object.freeze({
  cap: '#39c2ff',
  headset: '#7c6cff',
  coffee: '#d99b4e',
  gradcap: '#4f8cff',
  duck: '#ffd23f',
  fire: '#ff5e3a',
  skull: '#ff3b52',
  golden: '#f6d365',
  pizza: '#ff9642',
  tophat: '#c8d4e3',
  brain: '#ff66b2',
  rocket: '#56e8c8',
  badge: '#35d0ff',
  captain: '#ffd23f',
  standup: '#ff6464',
  unicorn: '#d47cff',
  broom: '#66e699',
});

const _hatTex = new Map();
let _shadowGeo = null;
let _shadowTex = null;
let _ringGeo = null;

function resolveRoleHex(rel, cb = isColorblindMode()) {
  const pal = getTeamPalette(cb);
  if (rel === 'local') return pal.local;
  if (rel === 'enemy') return pal.enemy;
  if (rel === 'ally') return pal.ally;
  return pal.neutral;
}

function getSharedRingGeo() {
  if (!_ringGeo) {
    const backRing = paint(new THREE.RingGeometry(0.30, 0.46, 32).rotateX(-Math.PI / 2), 0x101824);
    const coreRing = paint(new THREE.RingGeometry(0.335, 0.425, 32).rotateX(-Math.PI / 2).translate(0, 0.002, 0), 0xffffff);

    const chevDarkShape = new THREE.Shape();
    chevDarkShape.moveTo(0, -0.595);
    chevDarkShape.lineTo(0.145, -0.405);
    chevDarkShape.lineTo(0, -0.452);
    chevDarkShape.lineTo(-0.145, -0.405);
    chevDarkShape.closePath();
    const chevDark = paint(new THREE.ShapeGeometry(chevDarkShape).rotateX(-Math.PI / 2), 0x101824);

    const chevLitShape = new THREE.Shape();
    chevLitShape.moveTo(0, -0.565);
    chevLitShape.lineTo(0.108, -0.422);
    chevLitShape.lineTo(0, -0.458);
    chevLitShape.lineTo(-0.108, -0.422);
    chevLitShape.closePath();
    const chevLit = paint(new THREE.ShapeGeometry(chevLitShape).rotateX(-Math.PI / 2).translate(0, 0.002, 0), 0xffffff);

    _ringGeo = merge([backRing, chevDark, coreRing, chevLit]);
  }
  return _ringGeo;
}

function getSharedShadowGeo() {
  if (!_shadowGeo) {
    _shadowGeo = new THREE.PlaneGeometry(0.96, 0.96).rotateX(-Math.PI / 2);
  }
  return _shadowGeo;
}

function getSharedShadowTex() {
  if (_shadowTex) return _shadowTex;
  if (typeof document === 'undefined') return null;
  const cv = document.createElement('canvas');
  cv.width = 64;
  cv.height = 64;
  const g = cv.getContext('2d');
  if (g) {
    const grad = g.createRadialGradient(32, 32, 4, 32, 32, 30);
    grad.addColorStop(0.0, 'rgba(6, 10, 18, 0.56)');
    grad.addColorStop(0.55, 'rgba(6, 10, 18, 0.28)');
    grad.addColorStop(1.0, 'rgba(6, 10, 18, 0.0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
  }
  _shadowTex = new THREE.CanvasTexture(cv);
  _shadowTex.colorSpace = THREE.SRGBColorSpace;
  return _shadowTex;
}

function hatBadgeTexture(hatId) {
  let tex = _hatTex.get(hatId);
  if (tex) return tex;
  if (typeof document === 'undefined') return null;

  const info = HAT_INFO[hatId];
  const col = HAT_BADGE_COLORS[hatId] || '#39c2ff';
  const label = String((info && info.name) || hatId)
    .replace(/[^a-zA-Z0-9 ]/g, '')
    .trim()
    .split(/\s+/)
    .map((w) => w[0] || '')
    .join('')
    .slice(0, 2)
    .toUpperCase() || 'HT';

  const cv = document.createElement('canvas');
  cv.width = 96;
  cv.height = 96;
  const g = cv.getContext('2d');
  if (g) {
    const cx = 48;
    const cy = 48;
    const r = 36;
    g.save();
    // Crisp hexagonal cosmetic crest
    g.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 3;
      const px = cx + Math.cos(a) * r;
      const py = cy + Math.sin(a) * r;
      if (i === 0) g.moveTo(px, py);
      else g.lineTo(px, py);
    }
    g.closePath();
    g.fillStyle = 'rgba(8, 14, 24, 0.90)';
    g.fill();
    g.lineWidth = 4;
    g.strokeStyle = col;
    g.stroke();

    // Inner specular top crown arc
    g.beginPath();
    g.moveTo(cx - 18, cy - 18);
    g.lineTo(cx, cy - 27);
    g.lineTo(cx + 18, cy - 18);
    g.lineWidth = 3;
    g.strokeStyle = '#ffffff';
    g.globalAlpha = 0.72;
    g.stroke();
    g.globalAlpha = 1;

    // Monogram text
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = '800 28px "Segoe UI", system-ui, sans-serif';
    g.fillStyle = '#f4f8fc';
    g.fillText(label, cx, cy + 3);
    g.restore();
  }

  tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  _hatTex.set(hatId, tex);
  return tex;
}

function computeLocalTip(obj, out, fallbackX = 0, fallbackY = 0, fallbackZ = 0.55) {
  out.set(fallbackX, fallbackY, fallbackZ);
  if (!obj) return out;
  let bb = null;
  if (obj.isMesh && obj.geometry) {
    if (!obj.geometry.boundingBox) obj.geometry.computeBoundingBox();
    bb = obj.geometry.boundingBox;
  } else {
    _tmpBox.makeEmpty();
    obj.updateMatrixWorld(true);
    _tmpMat.copy(obj.matrixWorld).invert();
    obj.traverse((child) => {
      if (!child.isMesh || !child.geometry) return;
      if (!child.geometry.boundingBox) child.geometry.computeBoundingBox();
      const cb = child.geometry.boundingBox;
      if (!cb || cb.isEmpty()) return;
      _tmpBox2.copy(cb).applyMatrix4(child.matrixWorld).applyMatrix4(_tmpMat);
      _tmpBox.union(_tmpBox2);
    });
    if (!_tmpBox.isEmpty()) bb = _tmpBox;
  }
  if (
    bb &&
    Number.isFinite(bb.min.x) && Number.isFinite(bb.max.x) &&
    Number.isFinite(bb.min.y) && Number.isFinite(bb.max.y) &&
    Number.isFinite(bb.min.z) && Number.isFinite(bb.max.z)
  ) {
    const cx = (bb.min.x + bb.max.x) * 0.5;
    const cy = (bb.min.y + bb.max.y) * 0.5;
    const cz = (bb.min.z + bb.max.z) * 0.5;
    const extY = Math.max(0, bb.max.y);
    const extZ = Math.max(0, bb.max.z);
    if (extY >= extZ && extY > 0.05) {
      out.set(cx, bb.max.y, cz);
    } else if (extZ > 0.05) {
      out.set(cx, cy, bb.max.z);
    }
  }
  return out;
}

/**
 * Patch a MeshStandardMaterial with Fresnel rim lighting driven by per-champion rim uniforms.
 * Shares built-in ProcRig rimUniforms when present (preserving aPbr shaders) and skips MeshLambertMaterial / lite.
 */
function patchChampRim(mat, rimUniforms, isLite = false) {
  if (!mat) return false;
  if (mat.userData && mat.userData.rimUniforms) {
    const builtIn = mat.userData.rimUniforms;
    if (builtIn.uRimColor) rimUniforms.uRimColor = builtIn.uRimColor;
    else builtIn.uRimColor = rimUniforms.uRimColor;
    if (builtIn.uRimIntensity) rimUniforms.uRimIntensity = builtIn.uRimIntensity;
    else builtIn.uRimIntensity = rimUniforms.uRimIntensity;
    if (builtIn.uFade) rimUniforms.uFade = builtIn.uFade;
    else builtIn.uFade = rimUniforms.uFade;
    mat.userData._bsRimBound = true;
    return false;
  }
  if (mat.isMeshLambertMaterial || !mat.isMeshStandardMaterial) return false;
  if (isLite || (mat.userData && mat.userData._bsRimBound)) return false;
  mat.userData = mat.userData || {};
  mat.userData._bsRimBound = true;
  mat.customProgramCacheKey = () => 'bs-champ-rim-v2';
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uRimColor = rimUniforms.uRimColor;
    shader.uniforms.uRimIntensity = rimUniforms.uRimIntensity;
    shader.uniforms.uFade = rimUniforms.uFade;
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform vec3 uRimColor;\nuniform float uRimIntensity;\nuniform float uFade;'
      )
      .replace('#include <clipping_planes_fragment>', BAYER_DITHER_GLSL)
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
if (uRimIntensity > 0.001) {
  vec3 _rimN = normalize(normal + vec3(1e-5));
  vec3 _rimV = normalize(vViewPosition + vec3(1e-5));
  float _rimF = smoothstep(0.05, 0.96, pow(max(0.0001, 1.0 - abs(dot(_rimN, _rimV))), 2.35));
  totalEmissiveRadiance += uRimColor * (_rimF * uRimIntensity);
}`
      );
  };
  return true;
}

/**
 * Resolve champion model bundle: all 36 champions use sculpted procedural ProcRig
 * profiles lazy-loaded via champions-b1..b6.js with zero external KayKit GLB downloads.
 * When champIds is provided, preloads only the batches needed for those champions.
 */
export async function loadChampionModels(champIds = null) {
  if (champIds) await preloadChampionModels(champIds);
  return { base: {}, gray: {}, clips: [], procedural: true };
}

function resolveDesiredStance(champId, explicitStance, kitTags) {
  if (explicitStance) return explicitStance;
  if (kitTags && kitTags.stance) return kitTags.stance;
  if (kitTags && (kitTags.charge === '1' || kitTags.charge === 'true')) return 'charge';
  if (champId === 'ledger' && kitTags && (kitTags.overdraft === '1' || kitTags.overdraft === 'true')) {
    return 'overdraft';
  }
  return 'default';
}

function hasBuffTag(buffs, tok) {
  if (!buffs) return false;
  const s = String(buffs);
  return s === tok || s.startsWith(tok + ',') || s.endsWith(',' + tok) || s.includes(',' + tok + ',');
}

function resolveCcState(c, tags, now) {
  if (tags) {
    if (hasBuffTag(tags, 'cc:air') || tags.includes('cc:knockup') || tags.includes('cc:airborne')) return 'knockup';
  }
  if ((c.stunnedUntil || 0) > now || (tags && (tags.includes('cc:stun') || tags.includes('cc:suppress')))) {
    return 'stun';
  }
  if (tags) {
    if (tags.includes('cc:fear')) return 'fear';
    if (tags.includes('cc:charm')) return 'charm';
  }
  if ((c.rootedUntil || 0) > now || (tags && tags.includes('cc:root'))) {
    return 'root';
  }
  return '';
}

export class ChampView {
  constructor(parent, c, id, models) {
    const def = CHAMPIONS[c.champ] || CHAMPIONS.stack || Object.values(CHAMPIONS)[0];
    this.id = id;
    this.def = def;
    this.ranged = !!def.ranged;
    this.root = new THREE.Group();
    parent.add(this.root);
    this.champ = c.champ;

    const initLite = !!(models && models.lite);
    const initRM = !!(models && models.reducedMotion);

    this.mats = [];
    this.own = [];
    this._lite = initLite;
    this._reducedMotion = initRM;
    this._culled = false;
    this._disposed = false;
    this._batchUpgradePending = false;
    this._hasCustomProfile = false;
    this.rig = null;
    this.model = null;
    this.sockets = null;

    this._cb = isColorblindMode();
    this._relRole = c.team === 'red' ? 'enemy' : 'ally';
    this._targeted = false;
    this._rimUniforms = {
      uRimColor: { value: new THREE.Color(resolveRoleHex(this._relRole, this._cb)) },
      uRimIntensity: { value: 0.0 },
      uFade: { value: 1.0 },
    };
    this._baseRimCol = new THREE.Color(resolveRoleHex(this._relRole, this._cb));
    this._baseRimInt = this._relRole === 'enemy' ? 0.22 : 0.16;
    this._pulseRimCol = new THREE.Color(0xffffff);
    this.rimT = 0;
    this.rimDur = 0;
    this.rimPeak = 0;

    this.propMesh = null;
    this._propBasePos = null;
    this._propBaseRot = null;
    this._propAnim = { kind: '', t: 0, dur: 0 };

    this.mixer = null;
    this.clips = null;
    this.act = {};
    this.cur = null;
    this.busy = 0;
    this.dead = false;
    this._deadElapsed = 0;
    this.flashT = 0;
    this._flinchGateT = 0;
    this._as = (Number.isFinite(c.as) && c.as > 0) ? c.as : ((def && def.base && def.base.as) || 0.75);
    this.atkRecoil = 0;
    this._recoilDur = 0.16;
    this._recoilStr = 0;
    this._recoilMode = 0;
    this.skillPoses = models && models.presentation && models.presentation.poses ? models.presentation.poses[c.champ] : null;
    this.skillClips = null;

    this._alpha = 1;
    this._ghosted = false;
    this._bushHidden = false;
    this._buffs = null; // null forces initial tag/stance sync on first update
    this._kitTags = {};
    this._explicitStance = undefined;
    this._stanceKey = 'default';
    this._stanceInited = false;
    this._stanceCol = 0;
    this._hoverRel = '';
    this._hoverCol = 0;
    this._lastHp = Number.isFinite(c.hp) ? c.hp : -1;

    // Pre-allocated animation context passed to rig.update (zero per-frame heap allocations).
    this._animCtx = {
      buffs: '',
      cc: '',
      recall: false,
      recallP: 0,
      yawVel: 0,
      reducedMotion: initRM,
      paused: false,
    };

    // Player-equipped store cosmetic hat override (floating vector badge; never doubles default hat geometry).
    this._hatId = '';
    this.hatSprite = null;
    this._hatY = 1.44;

    this.px = Number.isFinite(c.x) ? c.x : 0;
    this.py = Number.isFinite(c.y) ? c.y : 0;
    this.yaw = c.team === 'blue' ? -0.7 : 2.4;
    this.faceYaw = undefined;
    this.speed = 0;
    this.moving = false;
    this.seq = c.action_seq || 0;
    this.team = c.team;

    // Build initial ProcRig (bespoke sculpted profile if loaded, else fallback archetype rig).
    this._mountRig();

    // Grounded soft contact shadow disc at y = 0.012 + directional relative team ring at y = 0.03.
    const shTex = getSharedShadowTex();
    this._baseShadowOpacity = shTex ? 0.72 : 0.32;
    this.shadowDisc = new THREE.Mesh(
      getSharedShadowGeo(),
      new THREE.MeshBasicMaterial({
        map: shTex,
        color: 0x060a12,
        transparent: true,
        opacity: this._baseShadowOpacity,
        depthWrite: false,
        toneMapped: false,
      })
    );
    this.shadowDisc.position.y = 0.012;
    this.shadowDisc.renderOrder = 1;
    this.shadowDisc.visible = !initLite;
    this.root.add(this.shadowDisc);

    this.ring = new THREE.Mesh(
      getSharedRingGeo(),
      new THREE.MeshBasicMaterial({
        color: resolveRoleHex(this._relRole, this._cb),
        vertexColors: true,
        transparent: true,
        opacity: initLite ? 0.98 : 0.90,
        side: THREE.DoubleSide,
        depthWrite: false,
        toneMapped: false,
      })
    );
    this.ring.position.y = 0.03;
    this.ring.rotation.y = this.yaw;
    this.ring.renderOrder = 3;
    this.root.add(this.ring);
    this._syncRingStyle();

    this.play('Idle', 0);

    // If the bespoke champion batch has not finished loading yet (e.g., Practice swap),
    // trigger its lazy load and upgrade the rig in-place once registered.
    if (!this._hasCustomProfile && resolveBatchPath(this.champ)) {
      this._batchUpgradePending = true;
      ensureChampionBatch(this.champ).then((loaded) => {
        this._batchUpgradePending = false;
        if (!loaded || this._disposed || this._hasCustomProfile) return;
        if (getChampionProfile(this.champ)) {
          this.rebuildRig();
        }
      });
    }
  }

  _teardownRig() {
    for (let i = 0; i < this.own.length; i++) {
      const g = this.own[i];
      if (g.parent) g.parent.remove(g);
    }
    this.own.length = 0;
    this.propMesh = null;
    this._propBasePos = null;
    this._propBaseRot = null;
    this._propAnim.kind = '';
    this._propAnim.t = 0;
    this._propAnim.dur = 0;
    if (this.model && this.model.parent) {
      this.model.parent.remove(this.model);
    }
    if (this.rig) {
      this.rig.dispose(); // disposes per-instance PBR/lite materials; shared geometries live in proc cache
      this.rig = null;
    }
    this.model = null;
    this.mats.length = 0;
  }

  _mountRig() {
    const def = this.def;
    const look = def.look || {};
    const pal = look.palette || [0xffffff, 0xffffff];
    const profile = getChampionProfile(this.champ);
    this._hasCustomProfile = !!profile;
    const [hs, ws] = ROLE_SIZE[def.role] || [CHAMP_SCALE, 1];
    const [kh, kw] = (profile && Array.isArray(profile.scale)) ? profile.scale : (SIZE_K[this.champ] || [1, 1]);
    const archHint = (profile && profile.archetype) || (LOOK[this.champ] && LOOK[this.champ][0]) || 'A2_STRIKER';

    // Route all champions through the sculpted non-boxy ProcRig.
    this.rig = new ProcRig(this.champ, archHint, pal, '', { lite: this._lite, reducedMotion: this._reducedMotion });
    this.model = this.rig.model;
    this.mats.length = 0;
    this._collectRigMats();
    const bones = this.rig.bones;

    const CK = 0.8;
    this.model.scale.set(CK * hs * ws * kw, CK * hs * kh, CK * hs * ws * kw);
    this.model.position.set(0, 0, 0); // Ground-pinned at y = 0.
    this.model.rotation.y = this.yaw;
    this.root.add(this.model);

    // Bind built-in ProcRig rim uniforms or patch standard PBR materials (skip MeshLambertMaterial / lite).
    for (let i = 0; i < this.mats.length; i++) {
      patchChampRim(this.mats[i], this._rimUniforms, this._lite);
    }
    this._syncRimUniforms();
    if (this._lite) {
      this._setShadowCasting(false);
    }

    // Unified 6-socket API contract.
    this.sockets = {
      head: bones.head || null,
      chest: bones.chest || null,
      hand_r: bones['handslot.r'] || null,
      hand_l: bones['handslot.l'] || null,
      feet: bones.feet || this.root,
      weapon_tip: bones.weapon_tip || null,
    };

    // Only attach fallback gear.js meshes when the bespoke batch is not loaded yet (never double-attach).
    if (!this._hasCustomProfile) {
      const gMats = gearMaterials();
      for (const [slot, boneKey] of [['hat', 'head'], ['prop', 'handslot.r'], ['outfit', 'chest']]) {
        const bone = bones[boneKey];
        if (!bone) continue;
        const geo = gearGeometryPBR(this.champ, look, slot);
        if (!geo) continue;
        const mesh = new THREE.Mesh(geo, gMats);
        mesh.castShadow = !this._lite;
        mesh.frustumCulled = false;
        bone.add(mesh);
        this.own.push(mesh);
        if (slot === 'prop') {
          this.propMesh = mesh;
          this._propBasePos = mesh.position.clone();
          this._propBaseRot = mesh.rotation.clone();
          const tip = new THREE.Object3D();
          tip.name = 'weapon_tip';
          computeLocalTip(mesh, _tmpTip, 0, 0, 0.55);
          tip.position.copy(_tmpTip);
          mesh.add(tip);
          this.sockets.weapon_tip = tip;
        }
      }
      if (look.vehicle) {
        const vGeo = gearGeometryPBR(this.champ, look, 'vehicle');
        if (vGeo) {
          const v = new THREE.Mesh(vGeo, gMats);
          v.frustumCulled = false;
          this.rig.vehicle.add(v);
          this.own.push(v);
        }
      }
    }

    this._hatY = THREE.MathUtils.clamp(1.44 * (hs / CHAMP_SCALE) * kh, 1.28, 1.66);
    if (this.hatSprite) {
      this.hatSprite.position.set(0, this._hatY, 0);
    }
  }

  /**
   * Rebuilds the ProcRig in-place once a lazy champion batch finishes loading,
   * preserving yaw, stance, translucency, rim pulse, emissive tint, and locomotion mode.
   */
  rebuildRig() {
    if (this._disposed) return false;
    const prevRimColHex = this._rimUniforms.uRimColor.value.getHex();
    const prevRimInt = this._rimUniforms.uRimIntensity.value;
    const prevFade = this._alpha;
    const prevMode = (this.rig && this.rig.mode) || (this.dead ? 'Death_A' : (this.moving ? 'Running_A' : 'Idle'));

    this._teardownRig();
    this._rimUniforms = {
      uRimColor: { value: new THREE.Color(prevRimColHex) },
      uRimIntensity: { value: prevRimInt },
      uFade: { value: prevFade },
    };
    this._mountRig();
    this._rimUniforms.uRimColor.value.setHex(prevRimColHex);
    this._rimUniforms.uRimIntensity.value = prevRimInt;
    this._applyFade(prevFade);

    if (this._stanceInited && this.rig) {
      this.rig.setStance(this._stanceKey, { flourish: false });
    }
    if (this.dead) {
      this._setShadowCasting(false);
    }
    if (this.flashT <= 0) {
      this._applyBaseEmissive();
    }
    if (this.rig) {
      this.rig.mode = prevMode;
      this.rig.update(0, this.speed, this.dead, this._animCtx);
    }
    return this._hasCustomProfile;
  }

  action() {
    return null;
  }

  presentationAction() {
    return null;
  }

  play(name, _fade = 0.15, { once = false } = {}) {
    if (this.rig && !once) {
      this.rig.mode = name;
    }
  }

  oneShot(name, _ts = 1.4, procKind = '') {
    if (!this.rig || this.dead) return;
    const k = procKind || (/Spell|Ranged/.test(name) ? 'cast_channel' : /Dodge/.test(name) ? 'cast_dash' : 'cast_sweep');
    const dur = k === 'cast_dash' || k === 'dash' ? 0.36 : 0.44;
    this.rig.once(k, dur);
    this.busy = dur;
  }

  _collectRigMats() {
    if (!this.rig) return;
    const list = this.rig.mats;
    if (Array.isArray(list)) {
      for (let i = 0; i < list.length; i++) {
        const m = list[i];
        if (m && !this.mats.includes(m)) this.mats.push(m);
      }
    }
    if (this.rig.stdMat && !this.mats.includes(this.rig.stdMat)) this.mats.push(this.rig.stdMat);
    if (this.rig.liteMat && !this.mats.includes(this.rig.liteMat)) this.mats.push(this.rig.liteMat);
    if (this.rig.mat && !this.mats.includes(this.rig.mat)) this.mats.push(this.rig.mat);
  }

  _setShadowCasting(enabled) {
    const cast = !!enabled;
    if (this.model) {
      this.model.traverse((child) => {
        if (child && child.isMesh) child.castShadow = cast;
      });
    }
    for (let i = 0; i < this.own.length; i++) {
      this.own[i].castShadow = cast;
    }
  }

  setCulled(culled) {
    const next = !!culled;
    if (next === this._culled) return;
    this._culled = next;
    this.root.visible = !next;
  }

  triggerCast(slot, kind = '', dur) {
    if (!this.rig || this.dead || this._culled) return;
    const s = typeof slot === 'string' ? slot.toLowerCase() : '';
    const d = Number.isFinite(dur) ? Math.max(0.22, dur) : (s === 'r' ? 0.54 : 0.42);
    if (kind) {
      this.rig.triggerCast(kind, d, '');
    } else if (s && 'qwer'.includes(s)) {
      this.rig.triggerCast(s.toUpperCase(), d, s);
    } else {
      const wStyle = WEAPON_STYLE[this.champ] || (this.ranged ? 'channel' : 'chop');
      this.rig.triggerCast(PROC_KIND_MAP[wStyle] || 'cast_channel', d, '');
    }
    this.busy = d;
  }

  setStance(stanceKey, opts = null) {
    if (!this.rig) return;
    this.rig.setStance(stanceKey, opts);
    this._stanceKey = stanceKey || 'default';
  }

  setLite(bool) {
    const next = !!bool;
    if (next === this._lite) return;
    this._lite = next;
    if (this.rig) this.rig.setLite(next);
    this._collectRigMats();
    if (!next) {
      for (let i = 0; i < this.mats.length; i++) {
        const m = this.mats[i];
        if (patchChampRim(m, this._rimUniforms, false)) {
          m.needsUpdate = true;
        }
      }
    }
    this._setShadowCasting(!next && !this.dead);
    if (this.shadowDisc) {
      this.shadowDisc.visible = !next && !this.dead;
    }
    this._syncRingStyle();
    this._applyFade(this._alpha);
  }

  setReducedMotion(bool) {
    const next = !!bool;
    if (next === this._reducedMotion) return;
    this._reducedMotion = next;
    this._animCtx.reducedMotion = next;
    if (this.rig) this.rig.setReducedMotion(next);
  }

  setQuality(settings) {
    if (!settings) return;
    const wantLite = !!(settings.lite || settings.lodMode === 'low');
    this.setLite(wantLite);
    if (settings.reducedMotion !== undefined) {
      this.setReducedMotion(!!settings.reducedMotion);
    }
  }

  _triggerPropAnim(kind, dur = 0.36) {
    if (!this.propMesh || this.dead) return;
    this._propAnim.kind = kind || 'chop';
    this._propAnim.t = 0;
    this._propAnim.dur = dur;
  }

  _stepPropAnim(dt) {
    if (!this.propMesh || !this._propBasePos || !this._propBaseRot) return;
    const a = this._propAnim;
    if (this.dead || a.dur <= 0) {
      this.propMesh.position.copy(this._propBasePos);
      this.propMesh.rotation.copy(this._propBaseRot);
      return;
    }
    a.t += dt;
    if (a.t >= a.dur) {
      a.dur = 0;
      this.propMesh.position.copy(this._propBasePos);
      this.propMesh.rotation.copy(this._propBaseRot);
      return;
    }
    const p = a.t / a.dur;
    const s = Math.sin(p * Math.PI);
    const bp = this._propBasePos;
    const br = this._propBaseRot;
    let px = bp.x, py = bp.y, pz = bp.z;
    let rx = br.x, ry = br.y, rz = br.z;
    switch (a.kind) {
      case 'thrust': pz += s * 0.26; rx += s * 0.55; break;
      case 'slam': py -= s * 0.08; rx += s * 0.95; break;
      case 'sweep': ry += Math.cos(p * Math.PI) * 0.75; rz += s * 0.45; break;
      case 'channel': case 'raise': py += s * 0.16; rz += Math.sin(p * Math.PI * 4) * 0.18; break;
      case 'pulse': pz -= s * 0.12; rx -= s * 0.35; rz += Math.sin(p * Math.PI * 6) * 0.15; break;
      case 'spin': ry += p * Math.PI * 2; rz += s * 0.4; break;
      default: py -= s * 0.06; rx += s * 0.8; break;
    }
    this.propMesh.position.set(px, py, pz);
    this.propMesh.rotation.set(rx, ry, rz);
  }

  _tryFlinch(intensity) {
    if (this._flinchGateT > 0 || !this.rig || this.dead || this._culled) return;
    this._flinchGateT = 0.08;
    this.rig.triggerFlinch(intensity);
  }

  _applyFade(alpha) {
    const clamped = THREE.MathUtils.clamp(alpha, 0, 1);
    this._alpha = clamped;
    if (this._rimUniforms && this._rimUniforms.uFade) {
      this._rimUniforms.uFade.value = clamped;
    }
    if (this.rig && typeof this.rig.setFade === 'function') {
      this.rig.setFade(clamped);
    }
  }

  _syncRingStyle() {
    if (!this.ring || !this.ring.material) return;
    const roleHex = resolveRoleHex(this._relRole, this._cb);
    this.ring.material.color.setHex(roleHex);
    this.ring.material.opacity = this._lite ? 0.98 : (this._relRole === 'local' ? 0.95 : 0.90);
    const sc = this._relRole === 'local' ? (this._lite ? 1.12 : 1.07) : (this._lite ? 1.06 : 1.0);
    this.ring.scale.setScalar(sc);
  }

  flash() {
    this.flashT = 0.14;
    this._tryFlinch(0.65);
  }

  _computeBaseRim() {
    const pal = getTeamPalette(this._cb);
    if (this._hoverCol || this._targeted) {
      const colHex = this._hoverCol || resolveRoleHex(this._relRole, this._cb);
      this._baseRimCol.setHex(colHex);
      this._baseRimInt = 0.58;
      return;
    }
    if (this._ghosted) {
      // Un-dimmed violet cloak silhouette rim while stealthed/untargetable
      this._baseRimCol.setHex(pal.stealth);
      this._baseRimInt = 0.66;
      return;
    }
    if (this._bushHidden) {
      // Un-dimmed bush silhouette rim while concealed inside friendly bush
      this._baseRimCol.setHex(pal.bush);
      this._baseRimInt = 0.56;
      return;
    }
    this._baseRimCol.setHex(resolveRoleHex(this._relRole, this._cb));
    if (this._relRole === 'local') {
      this._baseRimInt = 0.26;
    } else if (this._relRole === 'enemy') {
      this._baseRimInt = 0.22;
    } else if (this._relRole === 'ally') {
      this._baseRimInt = 0.18;
    } else {
      this._baseRimInt = 0.18;
    }
  }

  _syncRimUniforms() {
    if (!this._rimUniforms) return;
    if (this.dead || this._lite) {
      this._rimUniforms.uRimIntensity.value = 0;
      return;
    }
    // Keep bush & stealth Fresnel rims un-dimmed even while screen-door faded
    const baseInt = (this._ghosted || this._bushHidden) ? this._baseRimInt : (this._baseRimInt * this._alpha);
    const pulseInt = (this.rimT > 0 && this.rimDur > 0)
      ? this.rimPeak * (this.rimT / this.rimDur) * (this.rimT / this.rimDur)
      : 0;
    if (pulseInt > baseInt + 0.001) {
      const blend = Math.min(1, (pulseInt - baseInt) / Math.max(0.15, pulseInt));
      this._rimUniforms.uRimColor.value.copy(this._baseRimCol).lerp(this._pulseRimCol, blend);
      this._rimUniforms.uRimIntensity.value = pulseInt;
    } else {
      this._rimUniforms.uRimColor.value.copy(this._baseRimCol);
      this._rimUniforms.uRimIntensity.value = baseInt;
    }
  }

  setSilhouetteRole(rel, targeted = false, colorblind = isColorblindMode()) {
    const nextRel = rel || 'ally';
    const nextTgt = !!targeted;
    const nextCb = !!colorblind;
    if (nextRel === this._relRole && nextTgt === this._targeted && nextCb === this._cb) return;
    this._relRole = nextRel;
    this._targeted = nextTgt;
    this._cb = nextCb;
    if (this._hoverRel) {
      this._hoverCol = resolveRoleHex(this._hoverRel, this._cb);
    }
    this._syncRingStyle();
    this._computeBaseRim();
    this._syncRimUniforms();
    if (this._hoverRel && this.flashT <= 0) this._applyBaseEmissive();
  }

  pulseRim(colorHex, intensity = 1.4, durationSec = 0.35) {
    if (this.dead) return;
    if (colorHex && colorHex.isColor) this._pulseRimCol.copy(colorHex);
    else if (typeof colorHex === 'string') this._pulseRimCol.set(colorHex);
    else if (Number.isFinite(colorHex)) this._pulseRimCol.setHex(colorHex);
    else this._pulseRimCol.setHex(0xffffff);
    const peak = Number.isFinite(intensity) ? Math.max(0, intensity) : 1.4;
    const dur = Number.isFinite(durationSec) ? Math.max(0.01, durationSec) : 0.35;
    this.rimPeak = peak;
    this.rimDur = dur;
    this.rimT = dur;
    this._syncRimUniforms();
  }

  triggerCastRecoil(slot, strength = 0.45) {
    if (this.dead) return;
    const s = Number.isFinite(strength) ? THREE.MathUtils.clamp(strength, 0.05, 1.5) : 0.45;
    const dur = slot === 'r' ? 0.34 : 0.24;
    this.atkRecoil = dur;
    this._recoilDur = dur;
    this._recoilStr = s;
    this._recoilMode = 1;
  }

  _resolveSocketNode(socketName) {
    const key = socketName || 'chest';
    return this.sockets ? this.sockets[key] || null : null;
  }

  getSocketWorldPos(socketName, outVec3) {
    if (!outVec3) return false;
    const key = socketName || 'chest';
    if (!this._culled) {
      const node = this._resolveSocketNode(key);
      if (node) {
        node.updateWorldMatrix(true, false);
        node.getWorldPosition(outVec3);
        if (key === 'feet') outVec3.y = this.root.position.y + SOCKET_HEIGHT.feet;
        if (Number.isFinite(outVec3.x) && Number.isFinite(outVec3.y) && Number.isFinite(outVec3.z)) {
          return true;
        }
      }
    }
    const yaw = Number.isFinite(this.yaw) ? this.yaw : 0;
    const sinY = Math.sin(yaw);
    const cosY = Math.cos(yaw);
    const h = SOCKET_HEIGHT[key] !== undefined ? SOCKET_HEIGHT[key] : SOCKET_HEIGHT.chest;
    const fwd = SOCKET_FWD[key] || 0;
    const right = SOCKET_RIGHT[key] || 0;
    const rx = Number.isFinite(this.root.position.x) ? this.root.position.x : 0;
    const ry = Number.isFinite(this.root.position.y) ? this.root.position.y : 0;
    const rz = Number.isFinite(this.root.position.z) ? this.root.position.z : 0;
    outVec3.set(
      rx + sinY * fwd - cosY * right,
      ry + h,
      rz + cosY * fwd + sinY * right
    );
    return true;
  }

  getSocketBasis(socketName, outPos, outDir) {
    const ok = outPos ? this.getSocketWorldPos(socketName, outPos) : true;
    if (outDir) {
      const yaw = Number.isFinite(this.yaw) ? this.yaw : 0;
      const dx = Math.sin(yaw);
      const dz = Math.cos(yaw);
      const len = Math.hypot(dx, dz);
      if (len > 1e-5) outDir.set(dx / len, 0, dz / len);
      else outDir.set(0, 0, 1);
    }
    return ok;
  }

  attack(tx, ty, attackSpeed) {
    if (this.dead) return;
    if (Number.isFinite(tx) && Number.isFinite(ty)) {
      this.faceYaw = Math.atan2(tx - this.px, ty - this.py);
    }
    if (this._culled) return;
    const as = (Number.isFinite(attackSpeed) && attackSpeed > 0) ? attackSpeed : (this._as || 0.75);
    const dur = THREE.MathUtils.clamp(0.48 / Math.max(0.5, as), 0.18, 0.38);
    const wStyle = WEAPON_STYLE[this.champ] || (this.ranged ? 'channel' : 'chop');
    if (this.rig) {
      this.rig.triggerAttack(null, dur);
      this.busy = dur;
    }
    this._triggerPropAnim(wStyle, dur);
    // Root forward/back kick is driven in-phase by proc-anim (hipsZ); clear any stale recoil offset.
    this.atkRecoil = 0;
    this._recoilMode = 0;
  }

  _applyBaseEmissive() {
    const accentBase = this.rig ? this.rig._accentCol : null;
    for (let i = 0; i < this.mats.length; i++) {
      const m = this.mats[i];
      if (!m || !m.emissive) continue;
      if (this._stasis) {
        _tmpCol.setHex(0xffd23f).multiplyScalar(0.34);
        m.emissive.copy(_tmpCol);
      } else if (m.userData && m.userData.isAccentRole && accentBase) {
        if (this._hoverCol) {
          _tmpCol.copy(accentBase).lerp(_tmpCol2.setHex(this._hoverCol), 0.42);
          m.emissive.copy(_tmpCol);
        } else {
          m.emissive.copy(accentBase);
        }
      } else if (this._hoverCol) {
        _tmpCol.setHex(this._hoverCol).multiplyScalar(0.36);
        m.emissive.copy(_tmpCol);
      } else if (this._stanceCol) {
        _tmpCol.setHex(this._stanceCol).multiplyScalar(0.16);
        m.emissive.copy(_tmpCol);
      } else {
        m.emissive.setRGB(0, 0, 0);
      }
    }
  }

  setHover(rel) {
    const nextRel = rel || '';
    const col = nextRel ? resolveRoleHex(nextRel, this._cb) : 0;
    if (nextRel === this._hoverRel && col === this._hoverCol) return;
    this._hoverRel = nextRel;
    this._hoverCol = col;
    this._computeBaseRim();
    this._syncRimUniforms();
    if (this.flashT <= 0) this._applyBaseEmissive();
  }

  update(c, dt, srvNowArg, overrideX, overrideY) {
    if (!this._hasCustomProfile && getChampionProfile(this.champ)) {
      this.rebuildRig();
    }
    if (Number.isFinite(c.as) && c.as > 0) this._as = c.as;
    if (this._flinchGateT > 0) this._flinchGateT = Math.max(0, this._flinchGateT - dt);

    const cx = Number.isFinite(overrideX) ? overrideX : c.x;
    const cy = Number.isFinite(overrideY) ? overrideY : c.y;
    const dx = cx - this.px;
    const dy = cy - this.py;
    const d = Math.hypot(dx, dy);
    const tele = d > TELEPORT_PX;
    const v = dt > 0 && !tele ? d / dt : 0;
    this.speed += (v - this.speed) * Math.min(1, dt * 12);
    this.px = cx;
    this.py = cy;

    if (d > 1.5 && !tele) this.faceYaw = Math.atan2(dx, dy);
    const prevYaw = this.yaw;
    if (this.faceYaw !== undefined) {
      let df = this.faceYaw - this.yaw;
      df = Math.atan2(Math.sin(df), Math.cos(df));
      this.yaw += df * Math.min(1, dt * 14);
    }
    let yawDelta = this.yaw - prevYaw;
    yawDelta = Math.atan2(Math.sin(yawDelta), Math.cos(yawDelta));
    const yawVel = dt > 1e-4 ? THREE.MathUtils.clamp(yawDelta / dt, -12, 12) : 0;

    // Ground-pinned root at y = 0.
    this.root.position.set(cx * S, 0, cy * S);
    this.model.rotation.y = this.yaw;
    if (this.ring) this.ring.rotation.y = this.yaw;

    // Off-screen culled fast path: keep position/yaw/sockets accurate and skip rig animation math.
    if (this._culled) {
      this.seq = c.action_seq || 0;
      if (Number.isFinite(c.hp)) this._lastHp = c.hp;
      return;
    }

    // Death / Respawn transitions.
    if (c.dead && !this.dead) {
      this.dead = true;
      this._deadElapsed = 0;
      this.atkRecoil = 0;
      this._recoilMode = 0;
      this.rimT = 0;
      this.rimDur = 0;
      this.rimPeak = 0;
      this._rimUniforms.uRimIntensity.value = 0;
      this._lastHp = 0;
      this._setShadowCasting(false);
      this.play('Death_A', 0.1, { once: true });
    } else if (!c.dead && this.dead) {
      this.dead = false;
      this._deadElapsed = 0;
      this.cur = null;
      this.busy = 0;
      this.atkRecoil = 0;
      this._recoilMode = 0;
      this._lastHp = Number.isFinite(c.hp) ? c.hp : -1;
      this.model.position.y = 0;
      this.model.visible = true;
      this._setShadowCasting(!this._lite);
      this.play('Idle', 0.2);
      if (this.rig) {
        this.rig.triggerShowcase('entrance', 0.42);
      }
    }

    // Dissolve & sink dead champion corpses after 1.5s to keep 5v5 ground readable and shadow-free.
    let corpseFade = 1;
    if (this.dead) {
      this._deadElapsed += dt;
      if (this._deadElapsed > 1.5) {
        const dp = THREE.MathUtils.clamp((this._deadElapsed - 1.5) / 0.8, 0, 1);
        this.model.position.y = -dp * 0.45;
        corpseFade = 1 - dp;
        this.model.visible = dp < 0.98;
      } else {
        this.model.position.y = 0;
        this.model.visible = true;
      }
    } else if (!this.model.visible || this.model.position.y !== 0) {
      this.model.position.y = 0;
      this.model.visible = true;
    }

    // HP drop hit-flinch detection (zero allocations, deduplicated via 0.08s gate).
    if (!this.dead && Number.isFinite(c.hp)) {
      if (this._lastHp > 0 && c.hp < this._lastHp) {
        const maxHp = c.maxHp > 0 ? c.maxHp : 500;
        const dropFrac = (this._lastHp - c.hp) / maxHp;
        if (dropFrac >= 0.015) {
          this._tryFlinch(THREE.MathUtils.clamp(0.45 + dropFrac * 4.5, 0.45, 1.6));
        }
      }
      this._lastHp = c.hp;
    }

    // Skill cast lunge/recoil offset (basic attacks are driven in-phase by proc-anim hipsZ).
    if (this.atkRecoil > 0 && this._recoilMode === 1 && !this.dead) {
      this.atkRecoil = Math.max(0, this.atkRecoil - dt);
      const dur = this._recoilDur > 0 ? this._recoilDur : 0.24;
      const p = 1 - this.atkRecoil / dur;
      const dir = this.ranged ? -1 : 1;
      const k = p < 0.38
        ? -Math.sin((p / 0.38) * Math.PI) * 0.24 * this._recoilStr * dir
        : Math.sin(((p - 0.38) / 0.62) * Math.PI) * 0.34 * this._recoilStr * dir;
      this.model.position.x = Math.sin(this.yaw) * k;
      this.model.position.z = Math.cos(this.yaw) * k;
    } else if (this.model.position.x !== 0 || this.model.position.z !== 0) {
      this.model.position.x = 0;
      this.model.position.z = 0;
    }

    this.ring.visible = !c.dead;
    this.shadowDisc.visible = !c.dead && !this._lite;

    const tags = c.buffs || '';
    const src = typeof window !== 'undefined' && window.__three ? window.__three.source : null;
    const now = Number.isFinite(srvNowArg)
      ? srvNowArg
      : (src && typeof src.srvNow === 'function' ? src.srvNow() : Date.now());

    // Live kit tags & stance synchronization (only re-parsed when buffs or explicit stance change).
    if (tags !== this._buffs || c._stance !== this._explicitStance) {
      this._buffs = tags;
      this._explicitStance = c._stance;
      this._kitTags = tags ? parseKitTags(tags) : {};
      const wantStance = resolveDesiredStance(this.champ, c._stance, this._kitTags);
      const changed = wantStance !== this._stanceKey;
      if (changed || !this._stanceInited) {
        const flourish = this._stanceInited && !this.dead && this.champ !== 'roadmap';
        this._stanceInited = true;
        this._stanceKey = wantStance;
        if (this.rig) {
          this.rig.setStance(wantStance, { flourish });
          if (flourish) {
            this.pulseRim(this.rig._accentCol, 1.15, 0.28);
          }
        }
      }
      const wantCol = STANCE_TINT[wantStance] || 0;
      if (wantCol !== this._stanceCol) {
        this._stanceCol = wantCol;
        if (this.flashT <= 0) this._applyBaseEmissive();
      }
    }

    // Skill action triggers + locomotion state.
    if (!this.dead) {
      if (c.action_seq !== this.seq) {
        this.seq = c.action_seq;
        const slot = c.action;
        if (slot && slot.length === 1 && 'qwer'.includes(slot)) {
          const authored = this.skillPoses ? this.skillPoses['qwer'.indexOf(slot)] : null;
          const dur = slot === 'r' ? 0.54 : 0.42;
          this.triggerCast(slot, '', dur);
          if (this.propMesh) {
            const wStyle = WEAPON_STYLE[this.champ] || (this.ranged ? 'channel' : 'chop');
            const propKind = (authored && authored.prop) || (slot === 'q' ? wStyle : slot === 'w' ? 'raise' : slot === 'e' ? 'thrust' : (this.ranged ? 'channel' : 'spin'));
            this._triggerPropAnim(propKind, slot === 'r' ? 0.52 : 0.38);
          }
        }
      }
      if (this.busy > 0) this.busy = Math.max(0, this.busy - dt);
      else {
        const moving = this.moving ? this.speed > 25 : this.speed > 70;
        this.moving = moving;
        this.play(moving ? 'Running_A' : 'Idle', moving ? 0.12 : 0.2);
      }
    }

    // Populate pre-allocated animCtx for CC, slow, silence, recall, yaw velocity, and reduced motion.
    const animCtx = this._animCtx;
    const slowedByTimer = (c.slowUntil || 0) > now;
    const silencedByTimer = (c.silencedUntil || 0) > now;
    let effBuffs = tags;
    if (slowedByTimer && (!effBuffs || !effBuffs.includes('cc:slow'))) {
      effBuffs = effBuffs ? `${effBuffs},cc:slow` : 'cc:slow';
    }
    if (silencedByTimer && (!effBuffs || !effBuffs.includes('cc:silence'))) {
      effBuffs = effBuffs ? `${effBuffs},cc:silence` : 'cc:silence';
    }
    const recalling = !this.dead && ((c.recallUntil || 0) > now || (!!tags && tags.includes('recall')));
    animCtx.buffs = effBuffs;
    animCtx.cc = this.dead ? '' : resolveCcState(c, tags, now);
    animCtx.recall = recalling;
    animCtx.recallP = (recalling && (c.recallUntil || 0) > now)
      ? THREE.MathUtils.clamp(1 - (c.recallUntil - now) / RECALL_MS, 0, 1)
      : 0;
    const inStasis = !this.dead && hasBuffTag(tags, 'stasis');
    if (inStasis !== !!this._stasis) {
      this._stasis = inStasis;
      if (this.flashT <= 0) this._applyBaseEmissive();
    }
    animCtx.yawVel = yawVel;
    animCtx.reducedMotion = this._reducedMotion;
    animCtx.paused = dt <= 0 || inStasis;

    if (this.rig && this.model.visible) {
      this.rig.update(dt, this.speed, this.dead, animCtx);
    }
    if (!inStasis) this._stepPropAnim(dt);

    // Stealth / untargetable / friendly bush / corpse dissolve via uniform-driven Bayer dither (zero shader recompile!).
    const st = src && src.state && src.state();
    const me = st && st.champions && st.champions.get && st.champions.get(src.localId);
    const isOwnTeam = !me || c.team === me.team;
    const ghosted = !this.dead && (!!c.stealthed || hasBuffTag(tags, 'stealth') || (!!tags && (tags.includes('cc:untarget') || tags.includes('cc:ghost'))));
    const bushHidden = !this.dead && !!c.inBush && isOwnTeam;
    if (ghosted !== this._ghosted || bushHidden !== this._bushHidden) {
      this._ghosted = ghosted;
      this._bushHidden = bushHidden;
      this._computeBaseRim();
    }
    const wantA = this.dead ? corpseFade : (ghosted ? 0.38 : bushHidden ? 0.48 : 1);
    if (Math.abs(wantA - this._alpha) > 0.002) {
      this._applyFade(wantA);
    }

    // Scale and fade contact shadow disc inversely with knockup / airborne hips.position.y.
    if (this.shadowDisc && this.shadowDisc.visible) {
      const airY = (this.rig && this.rig.hips) ? Math.max(0, this.rig.hips.position.y) : 0;
      const shScale = THREE.MathUtils.clamp(1.0 - airY * 0.45, 0.45, 1.0);
      this.shadowDisc.scale.setScalar(shScale);
      this.shadowDisc.material.opacity = this._baseShadowOpacity
        * THREE.MathUtils.clamp(1.0 - airY * 0.65, 0.22, 1.0)
        * (0.35 + 0.65 * this._alpha);
    }

    // Optional store cosmetic hat override (only when player explicitly equips a non-default store hat).
    const hatId = c.hat || '';
    if (hatId !== this._hatId) {
      this._hatId = hatId;
      if (HAT_INFO[hatId]) {
        const tex = hatBadgeTexture(hatId);
        if (tex) {
          if (!this.hatSprite) {
            this.hatSprite = new THREE.Sprite(
              new THREE.SpriteMaterial({ transparent: true, depthTest: true, toneMapped: false })
            );
            this.hatSprite.scale.set(0.38, 0.38, 1);
            this.hatSprite.position.set(0, this._hatY, 0);
            this.hatSprite.renderOrder = 15;
            this.root.add(this.hatSprite);
          }
          this.hatSprite.material.map = tex;
          this.hatSprite.material.needsUpdate = true;
        }
      }
    }
    if (this.hatSprite) {
      this.hatSprite.visible = !this.dead && !!HAT_INFO[this._hatId];
      this.hatSprite.material.opacity = this._alpha;
    }

    // Hit flash override + restoration of per-role base emissive.
    if (this.flashT > 0) {
      this.flashT -= dt;
      if (this.flashT <= 0) {
        this._applyBaseEmissive();
      } else {
        const k = Math.max(0, this.flashT / 0.14) * 0.9;
        for (let i = 0; i < this.mats.length; i++) {
          const m = this.mats[i];
          if (m && m.emissive) m.emissive.setRGB(k, k * 0.8, k * 0.7);
        }
      }
    }

    // Quadratic Fresnel rim decay blended seamlessly back to persistent team/hover baseline.
    if (this.rimT > 0) {
      this.rimT = Math.max(0, this.rimT - dt);
      if (this.rimT <= 0) {
        this.rimDur = 0;
        this.rimPeak = 0;
      }
    }
    this._syncRimUniforms();
  }

  dispose() {
    this._disposed = true;
    if (this.mixer) this.mixer.stopAllAction();
    this._teardownRig();
    this.ring.material.dispose();
    this.shadowDisc.material.dispose();
    if (this.hatSprite) {
      this.hatSprite.material.dispose();
      this.root.remove(this.hatSprite);
      this.hatSprite = null;
    }
    if (this.root.parent) this.root.parent.remove(this.root);
  }
}
