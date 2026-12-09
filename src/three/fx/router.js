// FX router (breakdown 3.2 / C4 + Phase 1C-2 AAA VFX runtime): maps sim 'fx' / 'atk' / 'gold' messages to Three.js effects.
// Author: Duke Nguyen (duc.nguyen@onethesis.com)
import { createParticles } from './particles.js';
import { createShapes, SH } from './shapes.js';
import { createTelegraphs } from './telegraph.js';
import { createObjects } from './objects.js'; // persistent kit objects + signature cast impact
import { createSprites } from './sprites.js'; // per-skill 2D-parity flipbook sprites (gated off for upgraded skills)
import { createKit, resolveSkill, resolveSpell, preloadSkills } from './skills/index.js'; // per-skill themed VFX
import { CHAMPIONS, parseKitTags, resolveSkill as resolveChampSkill, skillDamageType } from '../../../shared/moba/champions.js'; // read-only: skill.pierce / champ colour / stance tags / damage type
import { EMOTE_KINDS, EMOTE_META } from '../../../shared/moba/rules.js';
import { getSkillIdentity } from './identity.js';
import { createTurretBurst } from './turret-burst.js';
import { createSkillPresentation } from './skill-presentation.js';
import { createStatusFx } from './statusfx.js'; // roster-expansion event kinds (bleed, firewall, duel ring, grapple, ...) + item/augment/CC overlays
import { createBattlefieldFx } from './battlefield.js'; // pooled melee trails, scorch decals, fountain heal stream, 3D gold coin arcs
import { terrainHeight } from '../world/ground.js';
import { createSeededRng, createVfxTextureAtlas, createVfxPoolRegistry } from './vfx-kit/index.js';
import { AudioManager } from '../../core/AudioManager.js';
import { flashStructurePlate } from '../units/structures.js';

const S = 0.01; // mirrors world scale used by Renderer.js
const fin = (...v) => v.every(Number.isFinite);
const SH_BITS = SH.BITS !== undefined ? SH.BITS : SH.PLUS;
const SH_SHARD = SH.SHARD !== undefined ? SH.SHARD : SH.STREAK;
// champion -> secondary colour + particle physics {c2, g: gravity, v: speed mul, up: lift mul, sz: size mul, head: projectile head shape}
const FLAIR = {
  pixel: { c2: 0xff5fa3, g: -2, v: 1, up: 1, sz: 1, head: SH.BLOT }, stack: { c2: 0xb7ff9a, g: -9, v: 0.8, up: 0.6, sz: 1.6, head: SH.BLOT }, ops: { c2: 0xffd23f, g: -3, v: 1.1, up: 1, sz: 1, head: SH.RAYS },
  tester: { c2: 0xfff1b0, g: 0, v: 1.6, up: 0.3, sz: 0.7, head: SH.STREAK }, zero: { c2: 0x2b1a4a, g: 1.5, v: 0.6, up: 1.4, sz: 1.8, head: SH.STREAK }, model: { c2: 0x6cffd6, g: 3, v: 0.8, up: 1.8, sz: 1, head: SH.PLUS },
  guard: { c2: 0xffd23f, g: -4, v: 1, up: 0.8, sz: 1.1, head: SH.HEX }, cleaner: { c2: 0xffffff, g: 1.5, v: 0.6, up: 1.2, sz: 1.9, head: SH.FLASH }, courier: { c2: 0xffffff, g: 0, v: 1.7, up: 0.3, sz: 0.8, head: SH.CHEVRON },
  embedded: { c2: 0xfff35c, g: 0, v: 1.8, up: 1, sz: 0.6, head: SH.RAYS }, dev: { c2: 0x39ff9a, g: 2.5, v: 0.9, up: 1.6, sz: 0.8, head: SH.CHEVRON }, appdev: { c2: 0xffffff, g: 0, v: 1.2, up: 0.6, sz: 1.2, head: SH.RING },
  sprint: { c2: 0xfff2a8, g: -1, v: 1.2, up: 1, sz: 1, head: SH.RAYS }, cache: { c2: 0xc5d0ff, g: 0, v: 1.3, up: 0.4, sz: 0.7, head: SH.CHEVRON }, hr: { c2: 0xfff0e0, g: -2, v: 0.9, up: 1, sz: 1.1, head: SH.PLUS },
  lint: { c2: 0xffe0e0, g: -2, v: 1, up: 1, sz: 0.9, head: SH.PLUS }, barista: { c2: 0x5a3418, g: -9, v: 0.9, up: 0.9, sz: 1.3, head: SH.BLOT }, oncall: { c2: 0xffffff, g: 0, v: 1.4, up: 0.7, sz: 1, head: SH.RING },
  lex: { c2: 0xffe08a, g: -2, v: 1, up: 1, sz: 1, head: SH.CHEVRON },
  closer: { c2: 0xffd23f, g: -1, v: 1.2, up: 1, sz: 1, head: SH.CHEVRON },
  growth: { c2: 0x7ee07e, g: 2, v: 1, up: 1.6, sz: 0.9, head: SH.CHEVRON },
  wire: { c2: 0xffffff, g: 0, v: 1, up: 1, sz: 0.9, head: SH.HEX },
  indie: { c2: 0x7cf7c8, g: 0, v: 1.2, up: 1, sz: 0.8, head: SH.RING },
  mod: { c2: 0xffffff, g: -3, v: 0.9, up: 0.8, sz: 1.1, head: SH.HEX },
  ledger: { c2: 0xf4e04d, g: -4, v: 0.9, up: 0.8, sz: 1.2, head: SH.PLUS },
  roadmap: { c2: 0xfff1a8, g: -2, v: 1, up: 0.9, sz: 1.1, head: SH.HEX },
  recruiter: { c2: 0xff9ec7, g: 1, v: 1.1, up: 1.2, sz: 0.9, head: SH.RING },
  arch: { c2: 0xe8e8ff, g: -3, v: 0.9, up: 0.8, sz: 1.3, head: SH.HEX },
  cloudy: { c2: 0xffffff, g: 0, v: 1.2, up: 0.6, sz: 0.9, head: SH.CHEVRON },
  router: { c2: 0x7fffd4, g: 0, v: 1.4, up: 0.5, sz: 0.8, head: SH.CHEVRON },
  em: { c2: 0xe8e8e8, g: -2, v: 1, up: 0.9, sz: 1, head: SH.HEX },
  cabler: { c2: 0xffe14d, g: 0, v: 1.2, up: 1, sz: 0.9, head: SH.STREAK },
  viral: { c2: 0xff9ecb, g: 1.5, v: 1.1, up: 1.3, sz: 1, head: SH.RING },
  clip: { c2: 0xffd23f, g: 0, v: 1.3, up: 0.8, sz: 0.8, head: SH.STREAK },
  ticket: { c2: 0xb2ebf2, g: -1, v: 1, up: 1, sz: 1, head: SH.PLUS },
  aide: { c2: 0xe1bee7, g: -1, v: 1, up: 1.2, sz: 1, head: SH.PLUS },
};
const FL0 = { c2: 0xffffff, g: -3, v: 1, up: 1, sz: 1, head: SH.STREAK };
// Distinct programmer-themed auto-attack styles for all 18 champions (ranged bolts + melee swings + impact flipbooks)
const ATK_STYLE = {
  // Ranged champions
  pixel:    { head: SH_BITS,    speed: 1650, size: 0.24, tLen: 2.4, tW: 0.75, spin: 5,  mz: SH_BITS,    hitFb: 'vfPixelFire', hitCol: 0xff5fa3, hitSh: SH_BITS,    hitSz: 1.15 },
  ops:      { head: SH.RAYS,    speed: 1600, size: 0.25, tLen: 2.6, tW: 0.85, spin: 6,  mz: SH.RAYS,    hitFb: 'impactGold',  hitCol: 0xffd23f, hitSh: SH.RAYS,    hitSz: 1.15 },
  tester:   { head: SH.STREAK,  speed: 2150, size: 0.20, tLen: 3.8, tW: 0.55, spin: 0,  mz: SH.RING,    hitFb: 'crosshair',   hitCol: 0xff9800, hitSh: SH.PLUS,    hitSz: 1.2  },
  model:    { head: SH.HEX,     speed: 1450, size: 0.26, tLen: 2.2, tW: 0.85, spin: 4,  mz: SH.HEX,     hitFb: 'ringPurple',  hitCol: 0xb084ff, hitSh: SH.HEX,     hitSz: 1.2  },
  embedded: { head: SH.RAYS,    speed: 1900, size: 0.23, tLen: 2.9, tW: 0.65, spin: 10, mz: SH.RAYS,    hitFb: 'vfCharged',   hitCol: 0x00e5ff, hitSh: SH.RAYS,    hitSz: 1.15 },
  appdev:   { head: SH.RING,    speed: 1700, size: 0.24, tLen: 2.3, tW: 0.8,  spin: 4,  mz: SH.RING,    hitFb: 'vfSmallHit',  hitCol: 0xff4fa3, hitSh: SH.RING,    hitSz: 1.1  },
  cache:    { head: SH.CHEVRON, speed: 1950, size: 0.22, tLen: 3.1, tW: 0.65, spin: 0,  mz: SH.CHEVRON, hitFb: 'ringBlue',    hitCol: 0x74c0fc, hitSh: SH.CHEVRON, hitSz: 1.15 },
  hr:       { head: SH.PLUS,    speed: 1500, size: 0.25, tLen: 2.2, tW: 0.85, spin: 5,  mz: SH.PLUS,    hitFb: 'impactGold',  hitCol: 0xffd27a, hitSh: SH.PLUS,    hitSz: 1.1  },
  lint:     { head: SH_SHARD,   speed: 1750, size: 0.23, tLen: 2.9, tW: 0.65, spin: 0,  mz: SH.PLUS,    hitFb: 'ringOrange',  hitCol: 0xff7675, hitSh: SH_SHARD,   hitSz: 1.15 },
  barista:  { head: SH.BLOT,    speed: 1400, size: 0.27, tLen: 2.0, tW: 1.0,  spin: 3,  mz: SH.BLOT,    hitFb: 'impactWater', hitCol: 0xc8864a, hitSh: SH.BLOT,    hitSz: 1.15 },
  // Hybrid stance (Mop: ranged water-wave OR melee cyan sweep)
  cleaner:  { head: SH.BLOT,    speed: 1550, size: 0.25, tLen: 2.3, tW: 0.9,  spin: 3,  mz: SH.RING,    swing: 'sweep',   hitFb: 'impactWater', hitCol: 0x39c2ff, hitSh: SH.CHEVRON, hitSz: 1.2 },
  // Melee champions
  zero:     { swing: 'xcut',    hitFb: 'bloodSlash',  hitCol: 0xb084ff, hitSh: SH.STREAK,  hitSz: 1.25 },
  stack:    { swing: 'cleave',  hitFb: 'impactLeaf',  hitCol: 0x7ed957, hitSh: SH.CHEVRON, hitSz: 1.25 },
  guard:    { swing: 'slam',    hitFb: 'impactGold',  hitCol: 0xffd23f, hitSh: SH.HEX,     hitSz: 1.2  },
  courier:  { swing: 'chevron', hitFb: 'burstOrange', hitCol: 0xff7a1a, hitSh: SH.CHEVRON, hitSz: 1.2  },
  dev:      { swing: 'laptop',  hitFb: 'vfSmallHit',  hitCol: null,     hitSh: SH_BITS,    hitSz: 1.2  },
  sprint:   { swing: 'jab',     hitFb: 'sparkGold',   hitCol: 0xffd23f, hitSh: SH.RAYS,    hitSz: 1.2  },
  oncall:   { swing: 'sonar',   hitFb: 'burstBlood',  hitCol: 0xff5252, hitSh: SH.RING,    hitSz: 1.25 },
  wire: { head: SH.HEX, speed: 1700, size: 0.24, tLen: 2.4, tW: 0.8, spin: 4, mz: SH.HEX, hitFb: 'ringBlue', hitCol: 0x35e0c0, hitSh: SH.HEX, hitSz: 1.2 },
  indie: { head: SH.RING, speed: 1750, size: 0.23, tLen: 2.3, tW: 0.75, spin: 6, mz: SH.RING, hitFb: 'vfSmallHit', hitCol: 0x9b6bff, hitSh: SH.RING, hitSz: 1.2 },
  mod: { head: SH.HEX, speed: 1500, size: 0.25, tLen: 2.1, tW: 0.9, spin: 3, mz: SH.HEX, hitFb: 'impactGold', hitCol: 0xe04848, hitSh: SH.HEX, hitSz: 1.2 },
  arch: { head: SH.HEX, speed: 1550, size: 0.26, tLen: 2.2, tW: 0.9, spin: 3, mz: SH.HEX, hitFb: 'ringPurple', hitCol: 0x8a6cff, hitSh: SH.HEX, hitSz: 1.2 },
  cloudy: { head: SH.CHEVRON, speed: 1900, size: 0.22, tLen: 2.9, tW: 0.65, spin: 0, mz: SH.CHEVRON, hitFb: 'ringBlue', hitCol: 0x3fc6ff, hitSh: SH.CHEVRON, hitSz: 1.2 },
  router: { head: SH.CHEVRON, speed: 2000, size: 0.21, tLen: 3.1, tW: 0.6, spin: 0, mz: SH.CHEVRON, hitFb: 'ringBlue', hitCol: 0x2ee6a6, hitSh: SH.CHEVRON, hitSz: 1.2 },
  viral: { head: SH.RING, speed: 1650, size: 0.24, tLen: 2.3, tW: 0.8, spin: 5, mz: SH.RING, hitFb: 'burstOrange', hitCol: 0xff4f8b, hitSh: SH.RING, hitSz: 1.2 },
  clip: { head: SH.STREAK, speed: 2100, size: 0.2, tLen: 3.6, tW: 0.55, spin: 0, mz: SH.RING, hitFb: 'sparkGold', hitCol: 0xff6b35, hitSh: SH.PLUS, hitSz: 1.2 },
  ticket: { head: SH.PLUS, speed: 1600, size: 0.25, tLen: 2.4, tW: 0.8, spin: 4, mz: SH.PLUS, hitFb: 'ringBlue', hitCol: 0x4fc3f7, hitSh: SH.PLUS, hitSz: 1.2 },
  aide: { head: SH.PLUS, speed: 1550, size: 0.24, tLen: 2.3, tW: 0.8, spin: 4, mz: SH.PLUS, hitFb: 'impactGold', hitCol: 0xb39ddb, hitSh: SH.PLUS, hitSz: 1.2 },
  lex: { swing: 'slam', hitFb: 'impactGold', hitCol: 0xd4af37, hitSh: SH.HEX, hitSz: 1.2 },
  closer: { swing: 'jab', hitFb: 'sparkGold', hitCol: 0x1fb5a8, hitSh: SH.RAYS, hitSz: 1.2 },
  growth: { swing: 'chevron', hitFb: 'impactLeaf', hitCol: 0x5fd35f, hitSh: SH.CHEVRON, hitSz: 1.2 },
  ledger: { swing: 'slam', hitFb: 'impactLeaf', hitCol: 0x2e7d5b, hitSh: SH.HEX, hitSz: 1.2 },
  roadmap: { swing: 'cleave', hitFb: 'impactGold', hitCol: 0x3f8cff, hitSh: SH.CHEVRON, hitSz: 1.2 },
  recruiter: { swing: 'xcut', hitFb: 'bloodSlash', hitCol: 0xe0447c, hitSh: SH.STREAK, hitSz: 1.2 },
  em: { swing: 'cleave', hitFb: 'impactGold', hitCol: 0x4a7bd0, hitSh: SH.HEX, hitSz: 1.2 },
  cabler: { swing: 'jab', hitFb: 'vfSmallHit', hitCol: 0xf2a900, hitSh: SH.RAYS, hitSz: 1.2 },
};
const PERSISTENT_FX = new Set([
  'obj', 'objUpd', 'objEnd', 'objHeat', 'shadow', 'shadowEnd', 'tether', 'tetherEnd',
  'link', 'linkEnd', 'timebox', 'timeboxEnd', 'echo', 'echoFire', 'charge', 'chargeEnd',
  'suppress', 'suppressEnd', 'reload', 'reloadEnd', 'zone', 'trapEnd', 'pinBoom',
  'stance', 'pkg', 'cc', 'ccBlock', 'ccBreak', 'arena', 'arenaEnd', 'attach', 'attachEnd',
  'summon', 'dashChainEnd', 'grappleEnd', 'ricochetEnd', 'flight',
]);
const VFX_CULL_DIST = 2050; // sim px from camera ground center (~20.5 world units; viewport half-span ~11u)
const NEAR_ULT_SHAKE_DIST = 750; // non-local ultimate micro-shake radius (sim px)
const SCREEN_FX_COOLDOWN_MS = 550; // prevents full-screen post-FX stacking during rapid combos
const QUIET = new Set([
  'chargeEnd', 'shadowEnd', 'objHeat', 'linkShare', 'ccBlock', 'ccBreak', 'pkg',
  'tetherEnd', 'linkEnd', 'objEnd', 'pinBoom', 'dashChainEnd', 'grappleEnd', 'ricochetEnd',
]);
const STANCE_COL = { main: 0x5c7cfa, hotfix: 0xff4f8b, feature: 0x39ff9a, mop: 0x39c2ff, bucket: 0xffd23f };
const CC_COL = { charm: 0xff6ec7, fear: 0x9b59b6, taunt: 0xff3b3b, blind: 0x22283a, disarm: 0xff8c42, stun: 0xffe14a, root: 0xffe14a, airborne: 0xffe14a, poly: 0x35e0c0, ground: 0x9aa7b8 };
const STYLE_PASSTHROUGH = new Set(['obj', 'tether', 'link', 'shadow', 'echo', 'timebox', 'pkg', 'stance', 'reload', 'deliver', 'pinBoom']);
const SKIP_UNIT_DEATH_KINDS = new Set(['pet', 'obj', 'ward']);
const MAX_RECALLS = 10;
const TOWER_COLLAPSE_CULL_DIST = 2600;
const MAX_PING_BEACONS = 8;
const PING_LIFETIME = 2.2;
const MAX_MASTERY_EMOTES = 10;
const MASTERY_LIFETIME = 1.8;
const MASTERY_ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
const MASTERY_TIERS = [
  null,
  { rimA: '#e2b68a', rimB: '#8a5b32', core: '#d49a6a', glow: 'rgba(176,125,79,0.42)', sparkA: 0xc99c6b, sparkB: 0xffe0b2, ring: 0xb07d4f },
  { rimA: '#f1d2ab', rimB: '#8e643a', core: '#e6b880', glow: 'rgba(201,156,107,0.46)', sparkA: 0xd9ad7c, sparkB: 0xfff0d4, ring: 0xc99c6b },
  { rimA: '#f8fafc', rimB: '#64748b', core: '#38bdf8', glow: 'rgba(203,213,225,0.48)', sparkA: 0xcbd5e1, sparkB: 0x7dd3fc, ring: 0xcbd5e1 },
  { rimA: '#f0d58a', rimB: '#9e7426', core: '#0ac8b9', glow: 'rgba(10,200,185,0.52)', sparkA: 0x0ac8b9, sparkB: 0xf0d58a, ring: 0x0ac8b9 },
  { rimA: '#ffe394', rimB: '#b87f1e', core: '#22e6d6', glow: 'rgba(245,184,65,0.56)', sparkA: 0xf5b841, sparkB: 0x22e6d6, ring: 0xf5b841 },
  { rimA: '#ffe394', rimB: '#b92ed6', core: '#e879f9', glow: 'rgba(217,70,239,0.58)', sparkA: 0xd946ef, sparkB: 0xffe394, ring: 0xd946ef },
  { rimA: '#ffe89c', rimB: '#ff3ef2', core: '#5ef2e6', glow: 'rgba(255,62,242,0.62)', sparkA: 0xff3ef2, sparkB: 0x5ef2e6, ring: 0xffe394 },
];
function hasBuffTag(buffs, tok) {
  if (!buffs) return false;
  const s = String(buffs);
  return s === tok || s.startsWith(tok + ',') || s.endsWith(',' + tok) || s.includes(',' + tok + ',');
}
function isStealthed(c) {
  return !!(c && (c.stealthed || hasBuffTag(c.buffs, 'stealth')));
}
const RECALL_BEAM_ALLY = {
  dark: '#042530', mid: '#0ac8b9', core: '#e8ffff',
  scrollSpeed: 2.4, contactWidth: 0.55, hdrBoost: 1.0, additive: true,
};
const RECALL_BEAM_ENEMY = {
  dark: '#300810', mid: '#ff5e5e', core: '#ffe8ea',
  scrollSpeed: 2.4, contactWidth: 0.55, hdrBoost: 1.0, additive: true,
};
const PING_META = {
  default: { color: 0x38bdf8, hex: '#38bdf8', shape: SH.RAYS },
  danger:  { color: 0xff5e5e, hex: '#ff5e5e', shape: SH.HEX },
  missing: { color: 0xf5b841, hex: '#f5b841', shape: SH.RAYS },
  omw:     { color: 0x22d3ee, hex: '#22d3ee', shape: SH.CHEVRON },
  assist:  { color: 0x4ade80, hex: '#4ade80', shape: SH.PLUS },
  vision:  { color: 0xc084fc, hex: '#c084fc', shape: SH.RING },
  push:    { color: 0xfb923c, hex: '#fb923c', shape: SH.CHEVRON },
};
const CHAMP_AUDIO_FAMILY = {
  zero: 'blade', closer: 'blade', recruiter: 'blade',
  stack: 'heavy', roadmap: 'heavy', em: 'heavy',
  guard: 'shield', lex: 'shield', ledger: 'shield',
  dev: 'laptop',
  sprint: 'jab', courier: 'jab', growth: 'jab', cabler: 'jab',
  oncall: 'sonar', mod: 'sonar',
  cleaner: 'water', barista: 'water',
  tester: 'sniper', clip: 'sniper',
  embedded: 'electric', router: 'electric', cloudy: 'electric',
  pixel: 'cyber', appdev: 'cyber', cache: 'cyber', lint: 'cyber', model: 'cyber',
  wire: 'cyber', indie: 'cyber', viral: 'cyber', arch: 'cyber',
  ops: 'support', hr: 'support', ticket: 'support', aide: 'support',
};
const DMG_TYPE_COLOR = {
  physical: '#ff9234',
  magic: '#b388ff',
  true: '#ffffff',
};
const CC_POPUP_META = {
  stun: { label: 'STUNNED', color: '#ffe066' },
  root: { label: 'ROOTED', color: '#ffd452' },
  silence: { label: 'SILENCED', color: '#c084fc' },
  silenced: { label: 'SILENCED', color: '#c084fc' },
  fear: { label: 'FEARED', color: '#c084fc' },
  charm: { label: 'CHARMED', color: '#ff85c0' },
  taunt: { label: 'TAUNTED', color: '#ff5e5e' },
  airborne: { label: 'AIRBORNE', color: '#7dd3fc' },
  knockup: { label: 'AIRBORNE', color: '#7dd3fc' },
  poly: { label: 'POLYMORPHED', color: '#35e0c0' },
  ground: { label: 'GROUNDED', color: '#cbd5e1' },
  blind: { label: 'BLINDED', color: '#94a3b8' },
  disarm: { label: 'DISARMED', color: '#ff9234' },
  suppress: { label: 'SUPPRESSED', color: '#ff4d6a' },
  cleanse: { label: 'CLEANSED', color: '#52e07a' },
  block: { label: 'BLOCKED', color: '#7dd3fc' },
};
const LEVEL_BEAM_GOLD = {
  dark: '#4d3000', mid: '#ffd23f', core: '#fffbe6',
  scrollSpeed: 3.4, contactWidth: 0.45, hdrBoost: 1.55, additive: true,
};
const KILL_PILLAR_GOLD = {
  dark: '#523200', mid: '#ffbe2e', core: '#fff7d6',
  scrollSpeed: 4.2, contactWidth: 0.50, hdrBoost: 1.75, additive: true,
};
const KILL_PILLAR_SHUTDOWN = {
  dark: '#4a0612', mid: '#ff2e4c', core: '#ffe8b8',
  scrollSpeed: 4.6, contactWidth: 0.50, hdrBoost: 1.85, additive: true,
};
const EPIC_PILLAR_DEADLINE = {
  dark: '#3d040c', mid: '#ff2e4c', core: '#ffae52',
  scrollSpeed: 3.6, contactWidth: 0.55, hdrBoost: 1.7, additive: true,
};

export function createFx({
  THREE,
  scene,
  rootScene,
  vfxRootGroup,
  opaqueGroup,
  source,
  camera,
  mode,
  quality,
  units,
  depthShared,
  bloomPass,
  impactPass,
  impactController,
  bloomPulse,
  setBloomEnabled,
  setReducedMotion,
  setPausedForScreenshot,
}) {
  const Q = quality || {};
  let isLite = !(quality && quality.lite === false);
  let isMed = !isLite && Q.lodMode === 'med';
  const vfxTarget = vfxRootGroup || scene;
  let cameraRef = camera || null;
  const root = new THREE.Group(); root.name = 'fx'; vfxTarget.add(root);

  let rngFn = createSeededRng(42);
  const rng = () => rngFn();
  const rnd = (a = 1, b) => (b === undefined ? rngFn() * a : a + rngFn() * (b - a));
  const mix = (a, b) => (rngFn() < 0.5 ? a : b);

  const isSkillUpgraded = (champ, slot) => { const s = resolveSkill(champ, slot); return !!(s && s.upgraded); };
  const preloadedSkills = new Set();
  function preloadSkillsList(champIds) {
    if (disposed || !champIds) return Promise.resolve([]);
    const list = typeof champIds === 'string' ? [champIds] : champIds;
    let missing = null;
    for (const id of list) {
      if (!id || preloadedSkills.has(id)) continue;
      preloadedSkills.add(id);
      if (!missing) missing = [];
      missing.push(id);
    }
    return missing ? preloadSkills(missing) : Promise.resolve([]);
  }
  function preloadFromState(st) {
    if (disposed || !st) return null;
    let missing = null;
    const collect = (c) => {
      if (!c || !c.champ || preloadedSkills.has(c.champ)) return;
      preloadedSkills.add(c.champ);
      if (!missing) missing = [];
      missing.push(c.champ);
    };
    if (st.champions && st.champions.forEach) st.champions.forEach(collect);
    if (st.scores && st.scores.forEach) st.scores.forEach(collect);
    return missing ? preloadSkills(missing) : null;
  }
  const sampleTerrainY = (wx, wz) => {
    const h = terrainHeight(wx, wz, source && source.world ? source.world : null);
    return Number.isFinite(h) ? h : 0;
  };
  const atlas = createVfxTextureAtlas(isLite || !!(Q && Q.pr <= 1.25));
  const vfxPool = createVfxPoolRegistry(root, atlas, depthShared || null, { mobile: isLite, lite: isLite, lodMode: Q.lodMode, maxActiveVfx: Q.maxActiveVfx, camera: cameraRef });
  const turretBurst = createTurretBurst(root, { groundY: sampleTerrainY });
  // Lazy-initialized only when an un-upgraded legacy skill event actually arrives (skips dead per-frame loop on upgraded 5v5)
  let presentation = null;
  function ensurePresentation() {
    if (!presentation && mode === 'team' && !disposed) {
      presentation = createSkillPresentation(root, source, { isUpgraded: isSkillUpgraded });
    }
    return presentation;
  }
  const themedTurrets = new Set();
  const parts = createParticles(THREE, vfxTarget, Math.min(Q.particles || 600, mode === 'story' ? 1500 : 2500), { depthShared: depthShared || null, rng });
  const sh = createShapes(THREE, vfxTarget, { cap: Math.max(72, (Q.flips || 18) * 4) + 90, world: (source && source.world) || null });
  const tg = createTelegraphs(THREE, vfxTarget, { cap: Q.teles || 10, S, world: (source && source.world) || null });
  let syncedWorldRef = (source && source.world) || null;
  const bolts = [], objs = [], nums = [], numFree = [], numTex = new Map(), ccs = [], zones = [];
  let maxBolts = isLite ? 24 : (Q.lodMode === 'med' ? 40 : 60);
  let maxNums = isLite ? 14 : (Q.lodMode === 'med' ? 24 : 36);
  let particleScale = isLite ? 0.35 : (Q.lodMode === 'med' ? 0.65 : 1.0);
  const scaleCount = (n, min = 1) => (n <= min ? n : Math.max(min, Math.round(n * particleScale)));
  // Compensates for VfxPool's internal particleScale multiplier so tiered burst counts hit exact targets.
  const rawBurstCount = (highN, medN, lowN) => {
    const want = isLite ? lowN : (isMed ? medN : highN);
    if (want <= 0) return 0;
    return want <= 2 ? want : Math.max(2, Math.round(want / Math.max(0.1, particleScale)));
  };
  let shake = 0, disposed = false, pausedForScreenshot = false, reducedMotion = false;
  const _camPos = new THREE.Vector3(30, 18, 42);
  const _arcStart = new THREE.Vector3();
  const _arcEnd = new THREE.Vector3();
  const _coreWorldPos = new THREE.Vector3();
  const _coreImpArg = {
    worldPos: _coreWorldPos,
    camera: null,
    dur: 0.55,
    shockwave: 0.65,
    chroma: 0.35,
    flash: 0,
    colorWash: 0,
    impactFrame: 0,
    heatHaze: 0,
    bubbleDistort: 0,
    bubbleRadius: 0,
    blackHoleMass: 0,
    blackHoleRadius: 0,
  };
  const getCamApi = () => (cameraRef && cameraRef.userData && cameraRef.userData.cam) || null;
  function getMyTeam(st) {
    const me = st && st.champions && st.champions.get && source.localId != null ? st.champions.get(source.localId) : null;
    if (me && me.team) return me.team;
    if (source && source.welcome && source.welcome.team) return source.welcome.team;
    return 'blue';
  }
  function distToLocalSim(x, y) {
    if (!fin(x, y)) return Infinity;
    const camPred = cameraRef && cameraRef.userData && cameraRef.userData.pred;
    if (camPred && fin(camPred.x, camPred.y)) return Math.hypot(x - camPred.x, y - camPred.y);
    const me = source && source.localId != null ? ent(source.localId) : null;
    if (me && fin(me.x, me.y)) return Math.hypot(x - me.x, y - me.y);
    return distToCamSim(x, y);
  }
  function addLocalTrauma(amount, simX, simY, maxDist = 1400) {
    if (reducedMotion || !(amount > 0)) return;
    if (maxDist > 0 && distToLocalSim(simX, simY) > maxDist) return;
    const camApi = getCamApi();
    if (camApi && typeof camApi.addTrauma === 'function') camApi.addTrauma(amount);
    else shake = Math.min(0.24, shake + amount * 0.5);
  }
  function resolveClock() {
    if (typeof window === 'undefined' || !window.__three) return null;
    const clk = window.__three.clock || (window.__three.renderer && window.__three.renderer.clock) || null;
    return clk && typeof clk.triggerHitstop === 'function' ? clk : null;
  }
  let _lastUltHitstopMs = -1e9;
  function triggerHitstop(ms, simX, simY, maxDist = 1500) {
    if (reducedMotion || !(ms > 0)) return;
    if (maxDist > 0 && distToLocalSim(simX, simY) > maxDist) return;
    const clk = resolveClock();
    if (clk) clk.triggerHitstop(ms);
  }

  const lights = [];
  let activeLightCap = 0;
  function syncLightPool(cap) {
    const n = Math.max(0, cap | 0);
    activeLightCap = n;
    while (lights.length < n) {
      const l = new THREE.PointLight(0xffffff, 0, 6, 1.6);
      l.visible = true;
      l.userData = { t: 1, dur: 1, peak: 0 };
      root.add(l);
      lights.push(l);
    }
    for (let i = 0; i < lights.length; i++) {
      const l = lights[i];
      if (i >= n) {
        l.intensity = 0;
        l.visible = false;
        l.userData.t = l.userData.dur;
        l.userData.peak = 0;
      } else {
        l.visible = true;
      }
    }
  }
  syncLightPool(isLite ? 0 : (Number.isFinite(Q.vfxLights) ? Q.vfxLights : 3));
  function light(x, y, z, color, peak, dur) {
    if (activeLightCap <= 0 || isLite) return;
    let l = lights[0];
    for (let i = 1; i < activeLightCap; i++) if (lights[i].intensity < l.intensity) l = lights[i];
    l.position.set(x, y, z); l.color.set(color);
    const u = l.userData; u.t = 0; u.dur = dur > 0 ? dur : 0.25; u.peak = peak;
    l.intensity = peak; l.visible = true;
  }
  // Camera ground-focus & active VFX dispatch scope (zero-alloc).
  // Prevents off-screen lane fights (Top/Mid while player is Bot) and basic Q/W/E spam
  // from triggering full-screen camera shake, shockwave distortion, impact frames, or bloom flashes.
  const _camPosW = new THREE.Vector3();
  const _camDirW = new THREE.Vector3();
  const _camFocus = { x: 3000, y: 3000, valid: false };
  const _fxScope = { local: false, ult: false, dist: 0, near: true, x: 3000, y: 3000, relation: undefined };
  let _lastImpactPostMs = -1e9;
  let _lastBloomPulseMs = -1e9;

  function updateCamFocus() {
    if (cameraRef) {
      cameraRef.getWorldPosition(_camPosW);
      cameraRef.getWorldDirection(_camDirW);
      if (Math.abs(_camDirW.y) > 1e-4) {
        const t = -_camPosW.y / _camDirW.y;
        if (t > 0 && t < 160) {
          _camFocus.x = (_camPosW.x + _camDirW.x * t) / S;
          _camFocus.y = (_camPosW.z + _camDirW.z * t) / S;
          _camFocus.valid = true;
          return _camFocus;
        }
      }
    }
    const me = source.localId != null ? ent(source.localId) : null;
    if (me && fin(me.x, me.y)) {
      _camFocus.x = me.x;
      _camFocus.y = me.y;
      _camFocus.valid = true;
      return _camFocus;
    }
    _camFocus.valid = false;
    return _camFocus;
  }

  function distToCamSim(x, y) {
    if (!fin(x, y)) return 0;
    const cf = updateCamFocus();
    if (!cf.valid) return 0;
    return Math.hypot(x - cf.x, y - cf.y);
  }

  function isNearCamSim(x, y, radius = VFX_CULL_DIST) {
    if (!fin(x, y)) return true;
    return distToCamSim(x, y) <= radius;
  }

  function resolveMsgScope(m) {
    const localId = source.localId;
    const isLocal = !!(localId != null && (
      m.sid === localId || m.id === localId || m.tid === localId || m.to === localId
    ));
    const isUlt = m.slot === 'r' || m.turretCommand === 'r';
    const cf = updateCamFocus();
    let bestD = Infinity;
    let bestX = cf.x, bestY = cf.y;
    const checkPt = (px, py) => {
      if (!fin(px, py)) return;
      const d = cf.valid ? Math.hypot(px - cf.x, py - cf.y) : 0;
      if (d < bestD) { bestD = d; bestX = px; bestY = py; }
    };
    checkPt(m.x, m.y);
    checkPt(m.x0, m.y0);
    checkPt(m.x1, m.y1);
    checkPt(m.x2, m.y2);
    checkPt(m.tx, m.ty);
    if (m.sid != null) { const e = ent(m.sid); if (e) checkPt(e.x, e.y); }
    if (m.id != null) { const e = ent(m.id); if (e) checkPt(e.x, e.y); }
    if (m.tid != null) { const e = ent(m.tid); if (e) checkPt(e.x, e.y); }
    if (m.to != null) { const e = ent(m.to); if (e) checkPt(e.x, e.y); }
    if (!Number.isFinite(bestD)) bestD = 0;
    const relSid = m.sid != null ? m.sid : (m.casterId != null ? m.casterId : null);
    _fxScope.local = isLocal;
    _fxScope.ult = isUlt;
    _fxScope.dist = bestD;
    _fxScope.near = isLocal || bestD <= VFX_CULL_DIST;
    _fxScope.x = bestX;
    _fxScope.y = bestY;
    _fxScope.relation = (relSid != null || m.team != null)
      ? relationOf(relSid, m.team)
      : (isLocal ? 'self' : undefined);
    return _fxScope;
  }

  function withFxScope(local, ult, x, y, fn, relation) {
    const prevLocal = _fxScope.local, prevUlt = _fxScope.ult, prevDist = _fxScope.dist;
    const prevNear = _fxScope.near, prevX = _fxScope.x, prevY = _fxScope.y, prevRelation = _fxScope.relation;
    const d = distToCamSim(x, y);
    _fxScope.local = !!local;
    _fxScope.ult = !!ult;
    _fxScope.dist = d;
    _fxScope.near = !!local || d <= VFX_CULL_DIST;
    _fxScope.x = x;
    _fxScope.y = y;
    if (relation !== undefined) {
      _fxScope.relation = relation;
    } else if (local) {
      _fxScope.relation = 'self';
    }
    try {
      return fn();
    } finally {
      _fxScope.local = prevLocal;
      _fxScope.ult = prevUlt;
      _fxScope.dist = prevDist;
      _fxScope.near = prevNear;
      _fxScope.x = prevX;
      _fxScope.y = prevY;
      _fxScope.relation = prevRelation;
    }
  }

  const addShake = (a) => {
    if (reducedMotion || !(a > 0)) { if (reducedMotion) shake = 0; return; }
    // Local player gets crisp controlled shake (subtle on Q/W/E, punchy on R).
    // Other champions NEVER shake the screen from off-screen or basic skills;
    // only an adjacent ultimate within NEAR_ULT_SHAKE_DIST gives a tiny tactile nudge.
    if (_fxScope.local) {
      const cap = _fxScope.ult ? 0.16 : 0.055;
      const scaled = Math.min(cap, a * (_fxScope.ult ? 0.72 : 0.45));
      shake = Math.min(0.18, shake + scaled);
      return;
    }
    if (!_fxScope.ult || _fxScope.dist > NEAR_ULT_SHAKE_DIST) return;
    const falloff = Math.max(0, 1 - _fxScope.dist / NEAR_ULT_SHAKE_DIST);
    const subtle = Math.min(0.04, a * 0.22 * falloff);
    if (subtle > 0.004) shake = Math.min(0.10, shake + subtle);
  };

  const _gatedImpArg = {
    worldPos: null, camera: null, dur: undefined, washA: undefined, washB: undefined,
    shockwave: 0, shockDur: undefined, flash: 0, colorWash: 0, chroma: 0,
    impactFrame: 0, impactDur: undefined, impactMode: undefined, impactAngle: undefined,
    heatHaze: 0, bubbleDistort: 0, bubbleRadius: 0, blackHoleMass: 0, blackHoleRadius: 0,
  };
  const gatedImpactController = impactController ? {
    trigger(opts) {
      if (!opts || reducedMotion || typeof impactController.trigger !== 'function') return;
      // Full-screen post-FX are strictly reserved for the local player.
      // Never distort, flash, or wash the player's screen because of a bot in another lane.
      if (!_fxScope.local) return;
      const nowMs = performance.now();
      const isUlt = _fxScope.ult;
      // Enforce cooldown so rapid Q/W/E combos never spam screen-wide distortion.
      if (!isUlt && (nowMs - _lastImpactPostMs) < SCREEN_FX_COOLDOWN_MS) return;
      if (isUlt && (nowMs - _lastImpactPostMs) < 280) return;

      _gatedImpArg.worldPos = opts.worldPos || null;
      _gatedImpArg.camera = opts.camera || cameraRef || null;
      _gatedImpArg.dur = opts.dur;
      _gatedImpArg.washA = opts.washA;
      _gatedImpArg.washB = opts.washB;
      _gatedImpArg.shockDur = opts.shockDur;
      _gatedImpArg.impactDur = opts.impactDur;
      _gatedImpArg.impactMode = opts.impactMode;
      _gatedImpArg.impactAngle = opts.impactAngle;
      _gatedImpArg.bubbleRadius = opts.bubbleRadius || 0;
      _gatedImpArg.blackHoleRadius = opts.blackHoleRadius || 0;

      if (isUlt) {
        // Local Ultimate (R): allow signature full-screen punch (restrained so it stays readable).
        _gatedImpArg.shockwave = Math.min(0.75, (opts.shockwave || 0) * 0.85);
        _gatedImpArg.flash = Math.min(0.40, (opts.flash || 0) * 0.65);
        _gatedImpArg.colorWash = Math.min(0.32, (opts.colorWash || 0) * 0.65);
        _gatedImpArg.chroma = Math.min(0.45, (opts.chroma || 0) * 0.65);
        _gatedImpArg.impactFrame = Math.min(0.45, (opts.impactFrame || 0) * 0.6);
        _gatedImpArg.heatHaze = Math.min(0.55, (opts.heatHaze || 0) * 0.8);
        _gatedImpArg.bubbleDistort = Math.min(0.55, (opts.bubbleDistort || 0) * 0.8);
        _gatedImpArg.blackHoleMass = Math.min(0.65, (opts.blackHoleMass || 0) * 0.8);
      } else {
        // Local basic skill (Q/W/E): NO impactFrame, NO colorWash, NO chroma, NO screen flash.
        // Only allow subtle localized spatial distortion (shockwave/heatHaze/bubble/lensing).
        _gatedImpArg.shockwave = Math.min(0.28, (opts.shockwave || 0) * 0.45);
        _gatedImpArg.flash = 0;
        _gatedImpArg.colorWash = 0;
        _gatedImpArg.chroma = 0;
        _gatedImpArg.impactFrame = 0;
        _gatedImpArg.heatHaze = Math.min(0.30, (opts.heatHaze || 0) * 0.5);
        _gatedImpArg.bubbleDistort = Math.min(0.30, (opts.bubbleDistort || 0) * 0.5);
        _gatedImpArg.blackHoleMass = Math.min(0.35, (opts.blackHoleMass || 0) * 0.5);
      }
      const hasAny = _gatedImpArg.shockwave > 0.01 || _gatedImpArg.flash > 0.01
        || _gatedImpArg.colorWash > 0.01 || _gatedImpArg.chroma > 0.01
        || _gatedImpArg.impactFrame > 0.01 || _gatedImpArg.heatHaze > 0.01
        || _gatedImpArg.bubbleDistort > 0.01 || _gatedImpArg.blackHoleMass > 0.01;
      if (!hasAny) return;
      _lastImpactPostMs = nowMs;
      impactController.trigger(_gatedImpArg);
    },
    setReducedMotion(flag) { if (typeof impactController.setReducedMotion === 'function') impactController.setReducedMotion(flag); },
    reset() { if (typeof impactController.reset === 'function') impactController.reset(); },
  } : null;

  const gatedBloomPulse = typeof bloomPulse === 'function' ? (peakStrength, durSec) => {
    if (reducedMotion || !_fxScope.local || !_fxScope.ult) return;
    const nowMs = performance.now();
    if (nowMs - _lastBloomPulseMs < 500) return;
    _lastBloomPulseMs = nowMs;
    bloomPulse(Math.min(0.50, peakStrength || 0.45), durSec);
  } : null;

  function ent(id) {
    const st = source.state(); if (!st || id == null) return null;
    return (st.champions && st.champions.get(id)) || (st.units && st.units.get(id)) || (st.structures && st.structures.get(id)) || null;
  }
  const _posScratchA = { x: 0, y: 0 };
  const _posScratchB = { x: 0, y: 0 };
  const _spatialOut = { gain: 1, pan: 0, distNorm: 0, isLocal: false };
  const pos = (id, out) => {
    const e = ent(id);
    if (!e || !fin(e.x, e.y)) return null;
    if (out) { out.x = e.x; out.y = e.y; return out; }
    return { x: e.x, y: e.y };
  };
  function relationOf(sid, team) {
    if (sid != null && source && sid === source.localId) return 'self';
    const e = sid != null ? ent(sid) : null;
    const t = team || (e && e.team);
    if (!t) return 'enemy';
    const st = source && typeof source.state === 'function' ? source.state() : null;
    return t === getMyTeam(st) ? 'ally' : 'enemy';
  }
  function spatialAt(simX, simY, isLocal = false) {
    if (!fin(simX, simY)) return null;
    const cApi = getCamApi();
    const tgt = cApi && cApi.target;
    let cx = simX;
    let cz = simY;
    let hasFocus = false;
    if (tgt && fin(tgt.x, tgt.z)) {
      cx = tgt.x / S;
      cz = tgt.z / S;
      hasFocus = true;
    } else {
      const cf = updateCamFocus();
      if (cf && cf.valid) {
        cx = cf.x;
        cz = cf.y;
        hasFocus = true;
      }
    }
    const d = isLocal ? 0 : (hasFocus ? Math.hypot(simX - cx, simY - cz) : 0);
    if (!isLocal && d > 2400) return null;
    const distNorm = isLocal ? 0 : Math.min(1, d / 2400);
    _spatialOut.gain = isLocal ? 1.0 : Math.max(0.06, 1.0 - distNorm * 0.92);
    _spatialOut.distNorm = distNorm;
    _spatialOut.pan = isLocal ? 0 : Math.max(-0.85, Math.min(0.85, (simX - cx) / 1400));
    _spatialOut.isLocal = !!isLocal;
    return _spatialOut;
  }
  function playRangedImpactSfx(attackerId, champId, simX, simY, targetId) {
    if (!champId || typeof AudioManager.rangedImpact !== 'function') return;
    const localId = source ? source.localId : null;
    const isLocal = localId != null && (attackerId === localId || targetId === localId);
    const sp = spatialAt(simX, simY, isLocal);
    if (!sp) return;
    const family = CHAMP_AUDIO_FAMILY[champId] || 'cyber';
    try { AudioManager.rangedImpact(family, sp); } catch (_) { /* ignore */ }
  }
  const flairOf = (sid) => { const c = ent(sid); return (c && c.champ && FLAIR[c.champ]) || FL0; };
  const visualOf = (m, fallback) => {
    const c = m && m.sid ? ent(m.sid) : null;
    const id = c && c.champ ? getSkillIdentity(c.champ, m.slot) : null;
    if (!id) return fallback;
    const shape = SH[id.shape] !== undefined ? SH[id.shape] : fallback.head;
    return { ...fallback, c2: id.secondary, head: shape, identity: id };
  };
  const kit = createKit({
    sh, parts, SH, S, rng, rnd, mix, lite: isLite, pos, ent,
    units: units || null,
    vfxPool,
    impactController: gatedImpactController,
    bloomPulse: gatedBloomPulse,
    lightWorld: light,
    addShake,
    tg,
    camera: cameraRef,
    getCamera: () => cameraRef,
    getFxScope: () => _fxScope,
    getRelation: relationOf,
    getWorld: () => (source && source.world) || null,
    withFxScope,
  });
  const critSuppressUntil = new Map();
  function suppressHpNum(id, ms = 180) {
    if (id == null) return;
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (critSuppressUntil.size >= 16) critSuppressUntil.clear();
    critSuppressUntil.set(id, nowMs + Math.max(40, ms));
  }
  const battlefield = createBattlefieldFx({
    THREE,
    root,
    atlas,
    parts,
    sh,
    SH,
    units: units || null,
    source,
    ent,
    isNearCam: isNearCamSim,
    terrainHeight,
    rng,
    rnd,
    quality: Q,
  });
  const statusFx = createStatusFx({
    THREE,
    root,
    pos,
    ent,
    kit,
    vfxPool,
    parts,
    sh,
    SH,
    floatNumber,
    suppressHpNum,
    units: units || null,
    source,
    isNearCam: isNearCamSim,
    onMeleeCrit: (sid) => battlefield.boostMeleeTrailCrit(sid),
    onScorch: (x, y, rW, cHex, styleId, dedupKey) => battlefield.spawnScorch(x, y, rW, cHex, styleId, dedupKey),
    quality: Q,
  });
  let _warmupObjState = null;
  const EMPTY_MAP = new Map();
  const EMPTY_WARMUP_STATE = { champions: EMPTY_MAP, units: EMPTY_MAP };
  const objectsSource = {
    get localId() { return source ? source.localId : null; },
    get world() { return source ? source.world : null; },
    state() { return _warmupObjState || (source && typeof source.state === 'function' ? source.state() : null); },
  };
  const objectsEnt = (id) => {
    if (_warmupObjState && id != null) {
      const hit = (_warmupObjState.champions && _warmupObjState.champions.get(id))
        || (_warmupObjState.units && _warmupObjState.units.get(id));
      if (hit) return hit;
    }
    return ent(id);
  };
  const spr = createSprites({ THREE, scene: vfxTarget, S, lite: isLite, ent, pos, source, isUpgraded: isSkillUpgraded });
  const objects = createObjects({ THREE, scene: vfxTarget, source: objectsSource, sh, SH, tg, S, ent: objectsEnt, CHAMPIONS, addShake, isNearCam: isNearCamSim, flair: (sid) => flairOf(sid).c2, depthShared: depthShared || null, atlas, rng, isLite, terrainHeight });
  const objRoot = (vfxTarget && typeof vfxTarget.getObjectByName === 'function' ? vfxTarget.getObjectByName('fx-objects') : null) || vfxTarget;
  const styleOf = (m) => { if (!m || !m.sid || !m.slot) return null; const c = ent(m.sid); return (c && c.champ && resolveSkill(c.champ, m.slot)) || null; };
  const castStyle = (st, m) => { if (!st || !st.cast) return false; try { return st.cast(kit, m) === true; } catch (_) { return false; } };
  const landStyle = (st, m, x, y) => { if (st && st.land) { try { st.land(kit, m, x, y); } catch (_) { /* style bug must never break fx */ } } };

  // Pre-allocated scratch vectors and timer pool for upgraded basic attacks (zero per-frame alloc)
  const _atkFrom = new THREE.Vector3();
  const _atkTo = new THREE.Vector3();
  const _atkHit = new THREE.Vector3();
  const MAX_ATK_HITS = 32;
  const atkHits = new Array(MAX_ATK_HITS);
  for (let i = 0; i < MAX_ATK_HITS; i++) atkHits[i] = { active: false, left: 0, handler: null, a: null, champId: '', tx: 0, ty: 0, tz: 0 };
  function scheduleAtkHit(handler, a, champId, toVec, dur) {
    for (let i = 0; i < MAX_ATK_HITS; i++) {
      const s = atkHits[i];
      if (!s.active) {
        s.active = true; s.left = dur; s.handler = handler; s.a = a; s.champId = champId || '';
        s.tx = toVec.x; s.ty = toVec.y; s.tz = toVec.z;
        return;
      }
    }
  }
  function stepAtkHits(dt) {
    for (let i = 0; i < MAX_ATK_HITS; i++) {
      const s = atkHits[i];
      if (!s.active) continue;
      s.left -= dt;
      if (s.left <= 0) {
        s.active = false;
        const h = s.handler, a = s.a, champId = s.champId;
        s.handler = null; s.a = null; s.champId = '';
        if (a && a.t != null && ent(a.t)) kit.socketPos(a.t, 'chest', _atkHit);
        else _atkHit.set(s.tx, s.ty, s.tz);
        if (h && typeof h.hit === 'function') {
          const attId = a ? a.f : null;
          const attEnt = attId != null ? ent(attId) : null;
          const isLocalHit = !!(source && source.localId != null && (attId === source.localId || (a && a.t === source.localId)));
          const hitX = _atkHit.x / S;
          const hitY = _atkHit.z / S;
          const prevLocal = _fxScope.local, prevUlt = _fxScope.ult, prevDist = _fxScope.dist;
          const prevNear = _fxScope.near, prevX = _fxScope.x, prevY = _fxScope.y, prevRel = _fxScope.relation;
          const hd = distToCamSim(hitX, hitY);
          _fxScope.local = isLocalHit;
          _fxScope.ult = false;
          _fxScope.dist = hd;
          _fxScope.near = isLocalHit || hd <= VFX_CULL_DIST;
          _fxScope.x = hitX;
          _fxScope.y = hitY;
          _fxScope.relation = relationOf(attId, attEnt ? attEnt.team : null);
          try { h.hit(kit, a, _atkHit); } catch (_) { /* atk hit bug must never break fx */ } finally {
            _fxScope.local = prevLocal;
            _fxScope.ult = prevUlt;
            _fxScope.dist = prevDist;
            _fxScope.near = prevNear;
            _fxScope.x = prevX;
            _fxScope.y = prevY;
            _fxScope.relation = prevRel;
          }
        }
        if (champId) playRangedImpactSfx(a ? a.f : null, champId, _atkHit.x / S, _atkHit.z / S, a ? a.t : null);
      }
    }
  }

  // champion-flavoured particle burst (physics + secondary colour from FLAIR)
  function pburst(wx, wy, wz, color, fl, n, speed, size, life) {
    const count = scaleCount(n, 1);
    for (let i = 0; i < count; i++) { const a = rnd(6.283), s = rnd(0.3, 1) * speed * fl.v; parts.puff(wx, wy, wz, Math.cos(a) * s, (rnd(0.2, 1) * 1.6 * fl.up + 0.4), Math.sin(a) * s, rnd(0.6, 1) * life, rnd(0.6, 1.2) * size * fl.sz, mix(color, fl.c2), 1, fl.g, 1.2); }
  }

  // bolts: persistent shape (streak + champion head shape) + particle glow head + trail. No draw calls of their own.
  function bolt({ x, y, dx, dy, speed, range, color, size = 0.3, z = 0.75, zEnd = null, tx, onEnd, pierce = false, sid = '', fl = FL0, small = false, sprM = null, headType = null, headCol = null, headSz = 1.2, tailLen = null, tailW = 0.8, spin = 6, trail = null }) {
    if (bolts.length >= maxBolts) { onEnd && onEnd(x + dx * range, y + dy * range); return; }
    const rot = Math.atan2(dy, dx), tMul = tailLen || (small ? 2.2 : 3.4);
    const hasArcZ = Number.isFinite(zEnd);
    const initTailZ = hasArcZ ? z : 0.5;
    const initHeadZ = hasArcZ ? z : 0.55;
    const tail = sh.add({ type: SH.STREAK, x: x * S, y: y * S, z: initTailZ, rot, sx: size * tMul, sz: size * tailW, color, alpha: 0.95, dur: 0, prio: 0, absY: hasArcZ });
    const hType = headType !== null ? headType : (small ? null : fl.head);
    const head = hType === null ? null : sh.add({ type: hType, x: x * S, y: y * S, z: initHeadZ, rot, sx: size * headSz, sz: size * headSz, color: headCol !== null ? headCol : fl.c2, alpha: 0.88, dur: 0, prio: 0, absY: hasArcZ });
    const ob = { t: 0, x, y, dx, dy, speed, T: range / speed, dist0: Math.max(1, range), color, size, z, zEnd: hasArcZ ? zEnd : null, curZ: z, tx, onEnd, pierce, sid, tail, head, fl, small, spr: null, tMul, spin, trail: trail !== null ? trail : !small };
    if (sprM) ob.spr = spr.head(sprM, color, sprM.width, () => ob);
    bolts.push(ob);
  }
  function stepBolts(dt) {
    for (let i = bolts.length - 1; i >= 0; i--) {
      const o = bolts[i]; o.t += dt; let alive = true;
      let prog = 0;
      if (o.tx !== undefined) {
        const e = pos(o.tx, _posScratchA), px = e ? e.x : o.x, py = e ? e.y : o.y, vx = px - o.x, vy = py - o.y, d = Math.hypot(vx, vy) || 1, st = o.speed * dt;
        if (d <= st + 20 || o.t > 3) { o.onEnd && o.onEnd(px, py); alive = false; } else { o.dx = vx / d; o.dy = vy / d; o.x += o.dx * st; o.y += o.dy * st; prog = Math.max(0, Math.min(1, 1 - d / o.dist0)); }
      } else { o.x += o.dx * o.speed * dt; o.y += o.dy * o.speed * dt; prog = Math.max(0, Math.min(1, o.t / Math.max(0.05, o.T))); if (o.t >= o.T) { o.onEnd && o.onEnd(o.x, o.y); alive = false; } }
      if (alive) {
        const wx = o.x * S, wz = o.y * S, rot = Math.atan2(o.dy, o.dx), back = o.size * (o.tMul * 0.72);
        const curZ = o.zEnd !== null ? (o.z + (o.zEnd - o.z) * prog) : o.z;
        o.curZ = curZ;
        const tailZ = o.zEnd !== null ? curZ : 0.5;
        const headZ = o.zEnd !== null ? curZ + 0.04 : 0.55;
        sh.set(o.tail, wx - o.dx * back, wz - o.dy * back, tailZ, rot);
        if (o.head) sh.set(o.head, wx, wz, headZ, rot + o.t * o.spin);
        parts.puff(wx, curZ, wz, 0, 0, 0, 0.07, o.size * (o.small ? 2.2 : 3.2), o.color, 1, 0, 0); // glow head (billboard point)
        if (!o.small) parts.puff(wx, curZ, wz, 0, 0, 0, 0.07, o.size * 1.1, 0xffffff, 1, 0, 0); // hot core
        if (o.trail && (!isLite || !o.small)) parts.puff(wx - o.dx * 0.12 + rnd(-0.06, 0.06), curZ + rnd(-0.06, 0.1), wz - o.dy * 0.12 + rnd(-0.06, 0.06), rnd(-0.2, 0.2), o.fl.g * -0.05, rnd(-0.2, 0.2), rnd(0.24, 0.44), o.size * rnd(0.85, 1.4) * o.fl.sz, mix(o.color, o.fl.c2), 0.9, o.fl.g * 0.4, 1.5);
      } else { if (o.spr) o.spr.kill = true; sh.kill(o.tail); sh.kill(o.head); bolts[i] = bolts[bolts.length - 1]; bolts.pop(); }
    }
  }

  // floating numbers & world labels (priority-tiered sprite pool, anti-overlap stagger, active-safe LRU cached text textures)
  const MAX_NUM_TEX = 180;
  const _activeNumTex = new Set();
  const numStaggerMap = new Map(); // target/spatial key -> { count, ts }
  const ccPopupLast = new Map();   // id:label -> tsMs
  const lastDmgMeta = new Map();   // targetId -> { ts, byChamp, byLocal, dmgType }
  const dmgMetaFree = [];
  function recordDmgMeta(targetId, byChamp, byLocal, dmgType) {
    if (targetId == null) return;
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    let rec = lastDmgMeta.get(targetId);
    if (!rec) {
      if (lastDmgMeta.size >= 96) {
        const firstKey = lastDmgMeta.keys().next().value;
        const old = lastDmgMeta.get(firstKey);
        lastDmgMeta.delete(firstKey);
        if (old && dmgMetaFree.length < 64) dmgMetaFree.push(old);
      }
      rec = dmgMetaFree.pop() || { ts: 0, byChamp: false, byLocal: false, dmgType: 'physical' };
      lastDmgMeta.set(targetId, rec);
    }
    // Do not let a non-champion tick overwrite a very recent champion/local hit attribution
    if (!byChamp && rec.byChamp && (nowMs - rec.ts) < 280) return;
    rec.ts = nowMs;
    rec.byChamp = !!byChamp;
    rec.byLocal = !!byLocal;
    rec.dmgType = dmgType || 'physical';
  }
  function inferSkillDmgType(m) {
    if (!m) return 'physical';
    if (m.dmgType === 'true' || m.dmgType === 'magic' || m.dmgType === 'physical') return m.dmgType;
    if (m.k === 'spell') {
      if (m.spell === 'smite' || m.spell === 'ignite') return 'true';
      return 'magic';
    }
    if (m.k === 'itemProc' || m.k === 'augProc') {
      if (m.proc === 'execute') return 'true';
      if (m.proc === 'crit' || m.proc === 'cleave' || m.proc === 'lifesteal') return 'physical';
      return 'magic';
    }
    if (m.sid != null && m.slot) {
      const c = ent(m.sid);
      const def = c && c.champ ? CHAMPIONS[c.champ] : null;
      if (def) {
        const stance = c.buffs ? (parseKitTags(c.buffs).stance || '') : '';
        const sk = resolveChampSkill(def, m.slot, stance);
        if (sk) return skillDamageType(sk);
      }
    }
    return 'magic';
  }
  function evictOldNumTex() {
    if (numTex.size < MAX_NUM_TEX) return;
    _activeNumTex.clear();
    for (let i = 0; i < nums.length; i++) {
      const m = nums[i].sp.material.map;
      if (m) _activeNumTex.add(m);
    }
    for (const [k, tex] of numTex) {
      if (numTex.size < MAX_NUM_TEX) break;
      if (_activeNumTex.has(tex)) continue;
      numTex.delete(k);
      tex.dispose();
    }
    _activeNumTex.clear();
  }
  function numberTex(txt, color, style = null) {
    const isCrit = style === 'crit';
    const key = isCrit ? ('crit:' + txt) : (txt + '|' + color);
    let t = numTex.get(key);
    if (t) {
      // Refresh LRU recency in Map iteration order
      numTex.delete(key);
      numTex.set(key, t);
      return t;
    }
    if (isCrit) {
      const w = 192, h = 84;
      const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d');
      g.font = '900 54px "Segoe UI", Arial, sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.lineWidth = 9; g.lineJoin = 'round'; g.strokeStyle = '#1a0400';
      g.strokeText(txt, w / 2, h / 2 + 2);
      const grad = g.createLinearGradient(0, 12, 0, h - 10);
      grad.addColorStop(0.0, '#fff8cc');
      grad.addColorStop(0.45, '#ffe066');
      grad.addColorStop(1.0, '#ff6a1a');
      g.fillStyle = grad;
      g.fillText(txt, w / 2, h / 2 + 2);
      t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
    } else {
      const wide = txt.length > 5;
      const w = wide ? 256 : 128, h = 64;
      const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d');
      g.font = (wide ? 'bold 30px ' : 'bold 44px ') + '"Segoe UI", Arial, sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = wide ? 6 : 7; g.strokeStyle = '#000';
      g.strokeText(txt, w / 2, 34); g.fillStyle = color; g.fillText(txt, w / 2, 34);
      t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
    }
    evictOldNumTex();
    numTex.set(key, t);
    return t;
  }
  function floatNumber(x, y, z, txt, color, opts = null) {
    const isCrit = !!(opts && opts.style === 'crit');
    const isStatus = !!(opts && opts.style === 'status');
    const prio = (opts && Number.isFinite(opts.prio)) ? opts.prio : (isCrit || isStatus ? 3 : 2);
    if (nums.length >= maxNums) {
      // Priority-aware eviction: replace the oldest lower-priority active number (or oldest same-prio for tier 3)
      let evictIdx = -1;
      let worstPrio = prio;
      let oldestT = -1;
      for (let i = 0; i < nums.length; i++) {
        const n = nums[i];
        const canEvict = n.prio < worstPrio || (n.prio === worstPrio && (n.prio < prio || prio >= 3) && n.t > oldestT);
        if (canEvict) {
          worstPrio = n.prio;
          oldestT = n.t;
          evictIdx = i;
        }
      }
      if (evictIdx < 0) return;
      const old = nums[evictIdx];
      old.sp.material.map = null;
      root.remove(old.sp);
      numFree.push(old.sp);
      nums[evictIdx] = nums[nums.length - 1];
      nums.pop();
    }
    // Per-target / spatial-bucket anti-overlap vertical & horizontal arc stagger
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const sKey = (opts && opts.targetId != null)
      ? ('t:' + opts.targetId)
      : ('p:' + Math.round(x * 1.4) + ',' + Math.round(y * 1.4));
    let stRec = numStaggerMap.get(sKey);
    if (!stRec) {
      if (numStaggerMap.size >= 64) numStaggerMap.clear();
      stRec = { count: 0, ts: 0 };
      numStaggerMap.set(sKey, stRec);
    }
    const slotIdx = (nowMs - stRec.ts) < 550 ? ((stRec.count + 1) % 6) : 0;
    stRec.count = slotIdx;
    stRec.ts = nowMs;
    const yStagger = slotIdx * 0.35;
    const fanStep = slotIdx === 0 ? 0 : ((slotIdx & 1 ? 1 : -1) * Math.ceil(slotIdx * 0.5));
    const xStagger = fanStep * 0.16;
    const vx = fanStep !== 0 ? (fanStep * 0.28 + rnd(-0.08, 0.08)) : rnd(-0.22, 0.22);

    const sp = numFree.pop() || (() => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false, toneMapped: false })); s.renderOrder = 60; return s; })();
    const bw = isCrit ? 1.45 : (isStatus ? 1.72 : (txt.length > 5 ? 1.85 : 0.92));
    const bh = isCrit ? 0.72 : (isStatus ? 0.44 : 0.45);
    sp.renderOrder = isCrit ? 64 : (prio >= 3 ? 62 : 60);
    sp.material.map = numberTex(txt, color, isCrit ? 'crit' : null);
    sp.material.needsUpdate = true;
    sp.material.opacity = 1;
    sp.visible = true;
    sp.scale.set(bw, bh, 1);
    sp.position.set(x + xStagger, z + yStagger, y);
    root.add(sp);
    nums.push({ sp, t: 0, dur: isCrit ? 1.15 : (isStatus ? 0.95 : 1.0), vx, bw, bh, crit: isCrit, prio });
  }
  function emitCcPopup(id, ccKey, simX, simY) {
    const meta = CC_POPUP_META[ccKey];
    if (!meta || !fin(simX, simY)) return;
    const e = id != null ? ent(id) : null;
    if (e && !e.champ && id !== source.localId) return;
    if (id !== source.localId && !isNearCamSim(simX, simY)) return;
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const k = (id != null ? id : 'x') + ':' + meta.label;
    const prev = ccPopupLast.get(k);
    if (prev !== undefined && (nowMs - prev) < 450) return;
    if (ccPopupLast.size >= 48) ccPopupLast.clear();
    ccPopupLast.set(k, nowMs);
    const wx = simX * S, wz = simY * S;
    const gy = sampleTerrainY(wx, wz);
    floatNumber(wx, wz, gy + 2.15, meta.label, meta.color, { style: 'status', prio: 3, targetId: id });
  }
  function stepNums(dt) {
    for (let i = nums.length - 1; i >= 0; i--) {
      const n = nums[i]; n.t += dt;
      const dur = n.dur || 1;
      if (n.t >= dur) {
        n.sp.material.map = null;
        root.remove(n.sp);
        numFree.push(n.sp);
        nums[i] = nums[nums.length - 1];
        nums.pop();
        continue;
      }
      const u = n.t / dur;
      n.sp.position.y += dt * (n.crit ? 1.35 : 1.1) * (1 - u);
      n.sp.position.x += n.vx * dt;
      n.sp.material.opacity = 1 - Math.max(0, (u - 0.58) / 0.42);
      const s = n.crit
        ? (n.t < 0.18 ? (1.75 - (n.t / 0.18) * 0.63) : 1.12)
        : (1 + Math.max(0, 0.35 - n.t) * 2);
      n.sp.scale.set((n.bw || 0.9) * s, (n.bh || 0.45) * s, 1);
    }
  }

  // Shared mechanics, champion-specific visual grammar. Gameplay messages can stay
  // generic while the visible head/impact silhouette comes from each champion.
  function impact(x, y, color, size = 1, big = false, fl = FL0) {
    const wx = x * S, wz = y * S, r = size * (big ? 1.5 : 0.9);
    const id = fl.identity;
    const rot = id ? id.spin * 0.15 : rnd(3);
    const scale = id ? Math.max(0.85, Math.min(1.4, id.tailWidth)) : 1;
    sh.add({ type: SH.FLASH, x: wx, y: wz, z: 0.6, sx: r, dur: big ? 0.35 : 0.24, color: 0xffffff, alpha: 0.9, prio: big ? 1 : 0 });
    sh.add({ type: fl.head || SH.RAYS, x: wx, y: wz, z: 0.62, sx: r * 1.3 * scale, sz: r * 1.3 * scale, rot, dur: big ? 0.4 : 0.28, color: fl.c2 || color, prio: big ? 1 : 0 });
    if (big) sh.add({ type: SH.RING, x: wx, y: wz, sx: r * 1.5, dur: 0.4, color });
    pburst(wx, 0.6, wz, color, fl, big ? 18 : 8, big ? 3.4 : 2.2, 0.11, 0.5);
    light(wx, 1.0, wz, color, big ? 14 : 6, 0.25);
  }
  // basic-attack / minion / structure hits: one muted coloured flash, no sparks, no light
  function quietHit(x, y, color, size = 0.5) { sh.add({ type: SH.FLASH, x: x * S, y: y * S, z: 0.6, sx: size, dur: 0.16, color, alpha: 0.6, prio: 0 }); }
  function beam(x0, y0, x1, y1, color, h = 0.9, n = 20, jitter = 0.06, fl = FL0) {
    const a = Math.atan2(y1 - y0, x1 - x0), L = Math.hypot(x1 - x0, y1 - y0) * S;
    const w = fl.identity ? Math.max(0.12, fl.identity.tailWidth * 0.22) : 0.16;
    sh.add({ type: SH.STREAK, x: ((x0 + x1) / 2) * S, y: ((y0 + y1) / 2) * S, z: h, rot: a, sx: L / 2, sz: w, dur: 0.3, color, prio: 1 });
    const steps = scaleCount(n, 4);
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const pcol = fl !== FL0 && (i & 1) ? fl.c2 : color;
      parts.puff((x0 + (x1 - x0) * t) * S + rnd(-jitter, jitter), h + Math.sin(t * 3.14) * 0.2, (y0 + (y1 - y0) * t) * S + rnd(-jitter, jitter), 0, rnd(-0.1, 0.4), 0, 0.28 + t * 0.2, 0.16, pcol, 1, 0, 3);
    }
  }
  function ringAt(x, y, color, size = 1.6, dur = 0.45, alpha = 1, follow = null, type = SH.RING) {
    sh.add({ type, x: x * S, y: y * S, z: 0.08, sx: size, dur, color, alpha, follow });
  }
  function teleport(x, y, color) {
    const wx = x * S, wz = y * S, gy = sampleTerrainY(wx, wz);
    sh.add({ type: SH.FLASH, x: wx, y: wz, z: 0.6, sx: 1.1, dur: 0.35, color: 0xffffff });
    sh.add({ type: SH.RING, x: wx, y: wz, z: 0.08, sx: 1.2, dur: 0.4, color });
    sh.add({ type: SH.RAYS, x: wx, y: wz, z: 0.6, sx: 1.2, dur: 0.4, color });
    parts.burst(wx, gy + 0.3, wz, color, 14, 2.4, 0.12, 0.5);
  }
  function dashTrail(x0, y0, x1, y1, color, fl = FL0) {
    const a = Math.atan2(y1 - y0, x1 - x0), L = Math.hypot(x1 - x0, y1 - y0) * S, mx = ((x0 + x1) / 2) * S, my = ((y0 + y1) / 2) * S;
    const tw = fl.identity ? Math.max(0.35, Math.min(0.85, fl.identity.tailWidth * 0.62)) : 0.55;
    sh.add({ type: SH.STREAK, x: mx, y: my, z: 0.5, rot: a, sx: L / 2 + 0.2, sz: tw, dur: 0.38, color });
    sh.add({ type: SH.STREAK, x: mx, y: my, z: 0.52, rot: a, sx: L / 2, sz: tw * 0.45, dur: 0.3, color: 0xffffff, alpha: 0.8 });
    sh.add({ type: fl.head || SH.RAYS, x: x1 * S, y: y1 * S, z: 0.54, rot: a, sx: 0.95, sz: 0.95, dur: 0.32, color: fl.c2 || color, alpha: 0.9 });
    const n = scaleCount(16, 4); for (let i = 0; i <= n; i++) { const t = i / n; parts.puff((x0 + (x1 - x0) * t) * S, 0.4 + rnd(0.5), (y0 + (y1 - y0) * t) * S, rnd(-0.3, 0.3), rnd(0, 0.5), rnd(-0.3, 0.3), 0.25 + 0.4 * t, 0.2 * fl.sz, mix(color, fl.c2), 0.9, fl.g * 0.3, 3); }
  }
  function circleBurst(x, y, R, col, fl) {
    const wx = x * S, wz = y * S, rot = fl.identity ? fl.identity.spin * 0.12 : rnd(3);
    sh.add({ type: SH.RING, x: wx, y: wz, sx: R * 1.05, dur: 0.5, color: col });
    sh.add({ type: SH.RING, x: wx, y: wz, sx: R * 0.7, dur: 0.4, delay: 0.06, color: fl.c2, alpha: 0.8 });
    sh.add({ type: SH.FLASH, x: wx, y: wz, z: 0.5, sx: Math.max(0.8, R * 0.9), dur: 0.4, color: col });
    sh.add({ type: fl.head || SH.RAYS, x: wx, y: wz, z: 0.55, sx: Math.max(0.9, R), sz: Math.max(0.9, R), rot, dur: 0.5, color: fl.c2 });
    if (!isLite && fl.identity && Math.abs(fl.identity.spin) >= 6) {
      sh.add({ type: fl.head || SH.RING, x: wx, y: wz, z: 0.57, sx: Math.max(0.7, R * 0.78), sz: Math.max(0.7, R * 0.78), rot: -rot + 0.785, delay: 0.07, dur: 0.44, color: col, alpha: 0.65 });
    }
    pburst(wx, 0.3, wz, col, fl, Math.min(30, 12 + Math.round(R * 12)), R * 3, 0.12, 0.7);
    light(wx, 1.2, wz, col, 12, 0.3); addShake(R > 1.4 ? 0.12 : 0.05);
  }

  function stampImpactScorch(m, sx, sy, col) {
    if (!m || !fin(sx, sy)) return;
    const isUlt = m.slot === 'r';
    const isHeavyBasic = (m.slot === 'q' || m.slot === 'w' || m.slot === 'e') && (
      (m.k === 'circle' && ((Number.isFinite(m.r) && m.r >= 115) || (m.delay || 0) >= 180))
      || (m.k === 'area' && ((Number.isFinite(m.width) && m.width >= 135) || (Number.isFinite(m.w) && m.w >= 135) || (Number.isFinite(m.len) && m.len >= 340)))
      || (m.k === 'dash' && Number.isFinite(m.r) && m.r >= 110)
    );
    if (!isUlt && !isHeavyBasic) return;
    const rawR = Number.isFinite(m.r) ? m.r : (Number.isFinite(m.width) ? m.width : (Number.isFinite(m.w) ? m.w : 150));
    const rW = isUlt
      ? Math.max(1.2, Math.min(2.9, rawR * S * 0.95))
      : Math.max(0.95, Math.min(2.05, rawR * S * 0.80));
    const dedup = m.sid != null ? ((isUlt ? 'ult:' : ('slam:' + m.slot + ':')) + m.sid) : null;
    battlefield.spawnScorch(sx, sy, rW, col, 0, dedup);
  }

  // 'fx' kinds
  function onFx(m) {
    if (disposed || !m || typeof m !== 'object') return;
    // Record combat damage-type & champion attribution for color-coded floating combat numbers
    if (m.k === 'hit' || m.k === 'tgt' || m.k === 'zap' || m.k === 'releaseSoul' || m.k === 'soulProc' || m.k === 'itemProc' || m.k === 'augProc' || m.k === 'spell') {
      const tid = m.tid != null ? m.tid : (m.id != null ? m.id : (m.to != null ? m.to : null));
      if (tid != null) {
        const srcEnt = m.sid != null ? ent(m.sid) : null;
        const byChamp = !!(srcEnt && srcEnt.champ) || m.k === 'spell' || m.k === 'itemProc' || m.k === 'augProc' || m.k === 'releaseSoul' || m.k === 'soulProc';
        const byLocal = m.sid != null && m.sid === source.localId;
        recordDmgMeta(tid, byChamp, byLocal, inferSkillDmgType(m));
      }
    }
    if (m.k === 'ccBreak') {
      statusFx.onCcBreak(m);
      const bp = m.id != null ? pos(m.id, _posScratchA) : null;
      const bx = fin(m.x) ? m.x : (bp ? bp.x : NaN);
      const by = fin(m.y) ? m.y : (bp ? bp.y : NaN);
      emitCcPopup(m.id, 'cleanse', bx, by);
    } else if (m.k === 'ccBlock') {
      const bp = m.id != null ? pos(m.id, _posScratchA) : null;
      const bx = fin(m.x) ? m.x : (bp ? bp.x : NaN);
      const by = fin(m.y) ? m.y : (bp ? bp.y : NaN);
      emitCcPopup(m.id, 'block', bx, by);
    }
    const scope = resolveMsgScope(m);
    // Off-screen camera culling: never burn VFX pool slots or trigger flashes from other lanes.
    // Persistent world objects (walls/portals/pins/shadows/tethers/zones) still sync state quietly
    // so they appear intact if the player pans or walks to that lane later.
    if (!scope.near) {
      if (m.k === 'objEnd' && themedTurrets.delete(m.oid)) {
        objects.onFx({ ...m, boom: false });
        return;
      }
      if (PERSISTENT_FX.has(m.k)) {
        try { objects.onFx(m.k === 'objEnd' ? { ...m, boom: false, by: '' } : m); } catch (_) { /* ignore */ }
        try { statusFx.handleOffscreen(m); } catch (_) { /* ignore */ }
      }
      return;
    }
    const st = m.k === 'spell' ? null : styleOf(m);
    const sp = m.k === 'spell' ? resolveSpell(m.spell) : null;
    const isUpgraded = !!(st && st.upgraded) || !!(sp && sp.upgraded);
    if (!isUpgraded && m.sid && m.slot) ensurePresentation()?.event(m);
    if (statusFx.handle(m)) return;
    if (m.k === 'circle' && m.turretCommand === 'r' && turretBurst.add(m)) {
      if (m.oid) themedTurrets.add(m.oid);
      if (presentation) presentation.record('embedded', 'r');
      return;
    }
    if (m.k === 'objEnd' && themedTurrets.delete(m.oid)) {
      objects.onFx({ ...m, boom: false });
      return;
    }
    const baseFl = flairOf(m.sid), fl = visualOf(m, baseFl);
    const col = Number.isFinite(m.color) ? m.color : (fl.identity ? fl.identity.primary : 0x39c2ff);
    if (!isUpgraded) {
      try { spr.cast(m, col); } catch (_) { /* sprite bug must never break fx */ }
    }
    try { objects.cast(m, col, isUpgraded); } catch (_) { /* cast impact must never break fx */ }
    const objHandled = objects.onFx(m); // persistent kit objects (wall/portal/pin/shadow/tether/link/...) are owned by objects.js
    if (m.k === 'spell') { if (sp && fin(m.x0, m.y0) && castStyle(sp, m)) return; }
    else if (st && m.k !== 'cc') {
      if (objHandled) { if (STYLE_PASSTHROUGH.has(m.k)) castStyle(st, m); return; }
      if (castStyle(st, m)) {
        if (m.k === 'circle' || m.k === 'area' || m.k === 'tgt' || m.k === 'dash') {
          const sx = fin(m.x1) ? m.x1 : m.x;
          const sy = fin(m.y1) ? m.y1 : m.y;
          stampImpactScorch(m, sx, sy, col);
        }
        return;
      }
    }
    if (objHandled) return;
    switch (m.k) {
      case 'proj': {
        if (!fin(m.x, m.y, m.dx, m.dy)) return;
        const c = ent(m.sid), sk = c && CHAMPIONS[c.champ] && CHAMPIONS[c.champ].skills && CHAMPIONS[c.champ].skills[m.slot];
        bolt({ x: m.x, y: m.y, dx: m.dx, dy: m.dy, speed: m.speed || 1200, range: m.range || 800, color: col, size: Math.max(0.28, Math.min(0.6, (m.width || 60) * S * 0.55)), pierce: !!(sk && sk.pierce), sid: m.sid, fl, sprM: (!isUpgraded && m.slot) ? m : null, headType: fl.head, headCol: fl.c2, tailLen: fl.identity && fl.identity.tailLength, tailW: (fl.identity && fl.identity.tailWidth) || 0.8, spin: fl.identity ? fl.identity.spin : 6, onEnd: (x, y) => { if (!isUpgraded) { impact(x, y, col, 0.9, false, fl); if (m.slot) spr.hit(x, y, col, false); } landStyle(st, m, x, y); stampImpactScorch(m, x, y, col); } });
        if (m.slot && m.range) kit.line(m.x, m.y, m.dx, m.dy, m.range, m.width || 60, col); // true range/width flash
        if (!isUpgraded) { ringAt(m.x, m.y, col, 0.7, 0.25); light(m.x * S, 1, m.y * S, col, 5, 0.2); } break;
      }
      case 'circle': {
        if (!fin(m.x, m.y)) return; const R = (m.r || 100) * S, delay = (m.delay || 0) / 1000;
        const rel = relationOf(m.sid, m.team);
        if (delay > 0.04) tg.tele({ x: m.x, y: m.y, mode: 0, a: R, ext: R * 1.1, color: col, delay, relation: rel, teamRelation: rel, onEnd: () => { if (!isUpgraded) circleBurst(m.x, m.y, R, col, fl); landStyle(st, m, m.x, m.y); stampImpactScorch(m, m.x, m.y, col); } }); else { if (!isUpgraded) circleBurst(m.x, m.y, R, col, fl); landStyle(st, m, m.x, m.y); stampImpactScorch(m, m.x, m.y, col); } break;
      }
      case 'zone': {
        if (!fin(m.x, m.y)) return; const R = (m.r || 100) * S, life = (m.ms || 3000) / 1000;
        const rel = relationOf(m.sid, m.team);
        const t = tg.tele({ x: m.x, y: m.y, mode: 1, a: R, ext: R * 1.1, color: col, life, tid: m.tid, relation: rel, teamRelation: rel }); if (!t) return;
        zones.push({ x: m.x, y: m.y, R, col, fl, tick: (m.tickMs || 800) / 1000, acc: 0, left: life, tid: m.tid }); break;
      }
      case 'trapEnd': tg.end(m.tid); for (let i = zones.length - 1; i >= 0; i--) if (zones[i].tid === m.tid) { zones[i] = zones[zones.length - 1]; zones.pop(); } break;
      case 'area': {
        const len = (m.len || 600) * S, ang = Number.isFinite(m.a) ? m.a : 0, wd = ((m.w || m.width || m.thick || 140) * S) / 2, half = Math.min(Math.PI, Number.isFinite(m.ang) ? m.ang * 0.5 : (m.half ?? m.arc ?? 0.55));
        const cone = m.shape === 'cone' || m.shape === 'arc';
        const rel = relationOf(m.sid, m.team);
        tg.tele({ x: m.x, y: m.y, mode: cone ? 3 : 2, a: len, b: cone ? half : wd, ext: len * 1.05, rot: -ang, color: col, delay: Math.max(0.15, (m.delay || 0) / 1000), relation: rel, teamRelation: rel, onEnd: () => {
          const midX = m.x + Math.cos(ang) * len / S * 0.5;
          const midY = m.y + Math.sin(ang) * len / S * 0.5;
          if (!isUpgraded) {
            const ox = m.x * S, oz = m.y * S, cx = Math.cos(ang), cz = Math.sin(ang);
            const tw = fl.identity ? fl.identity.tailWidth : 1;
            if (cone) { for (let k = 1; k <= 3; k++) sh.add({ type: SH.CHEVRON, x: ox + cx * len * k * 0.3, y: oz + cz * len * k * 0.3, z: 0.5, rot: ang, sx: len * 0.22 * (0.6 + k * 0.25), sz: len * 0.22 * k * 0.6 * Math.max(0.8, tw), dur: 0.35, delay: k * 0.04, color: k % 2 ? col : fl.c2 }); }
            else { sh.add({ type: SH.STREAK, x: ox + cx * len * 0.5, y: oz + cz * len * 0.5, z: 0.5, rot: ang, sx: len * 0.5, sz: Math.max(0.3, wd * Math.max(0.85, tw)), dur: 0.35, color: col }); sh.add({ type: SH.STREAK, x: ox + cx * len * 0.5, y: oz + cz * len * 0.5, z: 0.52, rot: ang, sx: len * 0.5, sz: Math.max(0.15, wd * 0.4), dur: 0.28, color: fl.c2 || 0xffffff, alpha: 0.85 }); }
            sh.add({ type: fl.head || SH.RAYS, x: ox + cx * len * 0.85, y: oz + cz * len * 0.85, z: 0.5, rot: ang, sx: Math.max(0.8, wd * 1.2), sz: Math.max(0.8, wd * 1.2), dur: 0.35, color: fl.c2 });
            for (let i = 0, n = scaleCount(20, 5); i < n; i++) { const t = rng(); parts.puff(ox + cx * len * t + rnd(-wd, wd) * 0.6, 0.4, oz + cz * len * t + rnd(-wd, wd) * 0.6, cx * 3, rnd(0.3, 1.5), cz * 3, 0.5, 0.16 * fl.sz, mix(col, fl.c2), 1, fl.g, 1); }
            light(ox + cx * len * 0.5, 1, oz + cz * len * 0.5, col, 10, 0.25); addShake(0.08);
          }
          landStyle(st, m, midX, midY);
          stampImpactScorch(m, midX, midY, col);
        } }); break;
      }
      case 'dash': if (fin(m.x0, m.y0, m.x1, m.y1)) { dashTrail(m.x0, m.y0, m.x1, m.y1, col, fl); ringAt(m.x1, m.y1, col, 1.4, 0.4); sh.add({ type: fl.head || SH.RAYS, x: m.x1 * S, y: m.y1 * S, z: 0.5, sx: 1.1, dur: 0.3, color: fl.c2 }); addShake(0.03); stampImpactScorch(m, m.x1, m.y1, col); } break;
      case 'blink': case 'tp': {
        if (fin(m.x0, m.y0)) teleport(m.x0, m.y0, col); if (fin(m.x1, m.y1)) teleport(m.x1, m.y1, col); break;
      }
      case 'rewind': {
        const rc = Number.isFinite(m.color) ? m.color : 0xb084ff, list = Array.isArray(m.list) ? m.list : [];
        for (const e of list.slice(0, 8)) { if (!e) continue; if (fin(e.x0, e.y0)) teleport(e.x0, e.y0, rc); if (fin(e.x1, e.y1)) { teleport(e.x1, e.y1, rc); ringAt(e.x1, e.y1, rc, 2.0, 0.6); } if (fin(e.x0, e.y0, e.x1, e.y1) && Math.hypot(e.x1 - e.x0, e.y1 - e.y0) > 20) dashTrail(e.x0, e.y0, e.x1, e.y1, rc, fl); }
        if (!list.length && fin(m.x, m.y)) ringAt(m.x, m.y, rc, 2.4, 0.6); break;
      }
      case 'spell': {
        if (!fin(m.x0, m.y0)) return;
        const c = Number.isFinite(m.color) ? m.color : 0xffffff;
        if (m.spell === 'flash' || fin(m.x1, m.y1)) { teleport(m.x0, m.y0, c); if (fin(m.x1, m.y1)) teleport(m.x1, m.y1, c); }
        else { ringAt(m.x0, m.y0, c, 1.8, 0.5); sh.add({ type: SH.HEX, x: m.x0 * S, y: m.y0 * S, sx: 1.3, dur: 0.6, color: c }); parts.burst(m.x0 * S, 0.3, m.y0 * S, c, 14, 2, 0.1, 0.5); } break;
      }
      case 'hit': {
        const p = pos(m.id, _posScratchA); if (!p) return;
        const hitEnt = m.id ? ent(m.id) : null;
        if (!isUpgraded) {
          if (hitEnt && hitEnt.champ) { impact(p.x, p.y, col, 0.8, false, fl); spr.hit(p.x, p.y, col, false); } else quietHit(p.x, p.y, col, 0.6);
        }
        if ((_fxScope.ult || m.slot === 'r') && m.sid === source.localId && hitEnt && (hitEnt.champ || hitEnt.kind === 'deadline' || hitEnt.kind === 'golden' || hitEnt.kind === 'herald')) {
          const nowMs = performance.now();
          if (nowMs - _lastUltHitstopMs >= 350) {
            _lastUltHitstopMs = nowMs;
            triggerHitstop(40, p.x, p.y, 1650);
          }
        }
        for (let i = 0; i < bolts.length; i++) { const o = bolts[i]; if (!o.pierce && o.sid && o.tx === undefined && Math.hypot(o.x - p.x, o.y - p.y) < 90 && o.color === col) { o.onEnd = null; o.T = 0; break; } } break;
      }
      case 'tgt': if (fin(m.x0, m.y0, m.x1, m.y1)) { if (!isUpgraded) { beam(m.x0, m.y0, m.x1, m.y1, col, 0.9, 20, 0.06, fl); impact(m.x1, m.y1, col, 1.1, true, fl); } landStyle(st, m, m.x1, m.y1); stampImpactScorch(m, m.x1, m.y1, col); } break;
      case 'zap': if (fin(m.x0, m.y0, m.x1, m.y1)) { beam(m.x0, m.y0, m.x1, m.y1, col, 1.0, 16, 0.12, fl); impact(m.x1, m.y1, col, 0.6, false, fl); } break;
      case 'buff': case 'heal': {
        const id = m.sid || m.id, p = pos(id, _posScratchA) || (fin(m.x, m.y) ? (_posScratchA.x = m.x, _posScratchA.y = m.y, _posScratchA) : null); if (!p) return;
        const heal = m.k === 'heal', c = heal ? 0x7ed957 : col, fo = id ? () => pos(id, _posScratchB) : null;
        sh.add({ type: heal ? SH.PLUS : (fl.head || SH.HEX), x: p.x * S, y: p.y * S, z: 0.1, sx: heal ? 1.0 : 1.2, dur: 0.7, color: c, follow: fo });
        sh.add({ type: SH.RING, x: p.x * S, y: p.y * S, sx: 1.3, dur: 0.55, color: heal ? c : (fl.c2 || c), follow: fo });
        for (let i = 0, n = scaleCount(12, 4); i < n; i++) { const a = rnd(6.283), r = rnd(0.2, 0.55); parts.puff(p.x * S + Math.cos(a) * r, 0.1, p.y * S + Math.sin(a) * r, 0, rnd(0.8, 1.8), 0, rnd(0.6, 1), 0.12, heal ? c : mix(c, fl.c2), 1, 0, 0.3); } break;
      }
      case 'cc': {
        const ty = m.type || 'stun';
        const vp0 = pos(m.id, _posScratchA);
        if (vp0) emitCcPopup(m.id, ty, vp0.x, vp0.y);
        if (statusFx.onCc(m)) break;
        const ms = Math.min(1.8, (m.ms || 800) / 1000), ccCol = CC_COL[ty] ?? 0xffe14a; let o = null; for (const k of ccs) if (k.id === m.id) { o = k; break; }
        if (o) { o.left = Math.max(o.left, ms); o.col = ccCol; o.type = ty; } else if (ccs.length < 12) ccs.push({ id: m.id, left: ms, ph: rnd(6), col: ccCol, type: ty });
        if (vp0) {
          if (ty === 'charm' || ty === 'taunt') { ringAt(vp0.x, vp0.y, ccCol, 1.5, 0.5); const sp = m.sid ? pos(m.sid, _posScratchB) : null; if (sp) beam(vp0.x, vp0.y, sp.x, sp.y, ccCol, 0.9, 12, 0.05); }
          else if (ty === 'fear') { ringAt(vp0.x, vp0.y, ccCol, 1.6, 0.55); sh.add({ type: SH.BLOT, x: vp0.x * S, y: vp0.y * S, z: 0.12, sx: 1.3, dur: 0.55, color: 0x2b1a4a, alpha: 0.8 }); }
          else if (ty === 'blind') { ringAt(vp0.x, vp0.y, ccCol, 1.4, 0.5, 0.9); parts.burst(vp0.x * S, 1.1, vp0.y * S, ccCol, 10, 1.4, 0.16, 0.55); }
          else if (ty === 'disarm') ringAt(vp0.x, vp0.y, ccCol, 1.4, 0.45);
          else ringAt(vp0.x, vp0.y, ccCol, 1.3, 0.4, 0.8);
        }
        break;
      }
      case 'knock': if (fin(m.x0, m.y0)) { impact(m.x0, m.y0, 0xffffff, 0.8); if (fin(m.x1, m.y1)) dashTrail(m.x0, m.y0, m.x1, m.y1, 0xffffff); } break;
      case 'revive': case 'untarget': if (fin(m.x, m.y)) { sh.add({ type: SH.FLASH, x: m.x * S, y: m.y * S, z: 0.8, sx: 1.6, dur: 0.8, color: col }); ringAt(m.x, m.y, col, 1.8, 0.7); sh.add({ type: SH.PLUS, x: m.x * S, y: m.y * S, sx: 1.0, dur: 0.8, color: 0xffffff }); } break;
      case 'shot': case 'petatk': {
        const a = m.k === 'shot' ? { x: m.x, y: m.y } : pos(m.id), b = m.k === 'shot' ? { x: m.tx, y: m.ty } : pos(m.t); if (!a || !b || !fin(a.x, a.y, b.x, b.y)) return;
        const owner = m.k === 'petatk' ? ent((ent(m.id) || {}).owner) : null, c = Number.isFinite(m.color) ? m.color : (owner && CHAMPIONS[owner.champ] && CHAMPIONS[owner.champ].color) || 0x00e5ff;
        const d = Math.hypot(b.x - a.x, b.y - a.y) || 1;
        bolt({ x: a.x, y: a.y, dx: (b.x - a.x) / d, dy: (b.y - a.y) / d, speed: 1800, range: d, color: c, size: 0.2, small: true, onEnd: (x, y) => quietHit(x, y, c, 0.5) }); break;
      }
      case 'obj': if (fin(m.x, m.y)) { // placed object (turret, pin, ward, portal, wall...): deploy flash + footprint that lasts the object's life
        const R = Math.max(0.8, (m.r || 70) * S), life = Math.min(8, Math.max(0.9, (m.ms || 0) / 1000 || 0.9)); sh.add({ type: SH.FLASH, x: m.x * S, y: m.y * S, z: 0.5, sx: 1.1, dur: 0.4, color: fl.c2 || 0xffffff }); parts.burst(m.x * S, 0.3, m.y * S, col, 12, 2, 0.12, 0.5);
        if (fin(m.x2, m.y2)) { // wall / fence between two points: glowing beam + end posts
          const a = Math.atan2(m.y2 - m.y, m.x2 - m.x), L = Math.hypot(m.x2 - m.x, m.y2 - m.y) * S, mx = ((m.x + m.x2) / 2) * S, my = ((m.y + m.y2) / 2) * S, w = Math.max(0.16, (m.thick || 46) * S * 0.6);
          const h1 = sh.add({ type: SH.STREAK, x: mx, y: my, z: 0.45, rot: a, sx: L / 2, sz: w, color: col, alpha: 0.9, dur: 0, prio: 1 }), h2 = sh.add({ type: SH.STREAK, x: mx, y: my, z: 0.46, rot: a + Math.PI, sx: L / 2, sz: w, color: col, alpha: 0.9, dur: 0, prio: 1 });
          const h3 = sh.add({ type: fl.head || SH.HEX, x: m.x * S, y: m.y * S, z: 0.47, sx: 0.5, dur: 0, color: 0xffffff, prio: 1 }), h4 = sh.add({ type: fl.head || SH.HEX, x: m.x2 * S, y: m.y2 * S, z: 0.47, sx: 0.5, dur: 0, color: 0xffffff, prio: 1 });
          objs.push({ hs: [h1, h2, h3, h4], left: life, x: m.x, y: m.y, x2: m.x2, y2: m.y2, col, acc: 0 });
        } else { const h = sh.add({ type: fl.head || SH.HEX, x: m.x * S, y: m.y * S, z: 0.1, sx: Math.min(2.2, R), dur: 0, color: col, alpha: 0.8, prio: 1 }); if (h) objs.push({ hs: [h], left: Math.min(life, 5), x: m.x, y: m.y, col, acc: 0 }); }
      } break;
      case 'gping': if (fin(m.x0, m.y0, m.x1, m.y1)) {
        const a = Math.atan2(m.y1 - m.y0, m.x1 - m.x0), L = Math.hypot(m.x1 - m.x0, m.y1 - m.y0) * S, dur = Math.max(0.45, (m.ms || 800) / 1000);
        const mx = ((m.x0 + m.x1) / 2) * S, mz = ((m.y0 + m.y1) / 2) * S;
        sh.add({ type: SH.STREAK, x: mx, y: mz, z: 0.12, rot: a, sx: L / 2, sz: 0.45, dur, color: 0xff3b3b, alpha: 0.78 });
        sh.add({ type: SH.STREAK, x: mx, y: mz, z: 0.13, rot: a + Math.PI, sx: L / 2, sz: 0.45, dur, color: 0xff3b3b, alpha: 0.78 });
        ringAt(m.x0, m.y0, 0xff3b3b, 1.8, dur, 0.85); ringAt(m.x1, m.y1, 0xff3b3b, 2.2, dur, 0.9);
      } break;
      case 'deliver': {
        const a = fin(m.x0, m.y0) ? { x: m.x0, y: m.y0 } : pos(m.sid);
        const b = fin(m.x1, m.y1) ? { x: m.x1, y: m.y1 } : (pos(m.tid || m.to) || (fin(m.x, m.y) ? { x: m.x, y: m.y } : a));
        if (a && b) {
          if (Math.hypot(b.x - a.x, b.y - a.y) > 20) dashTrail(a.x, a.y, b.x, b.y, 0xffd23f, fl);
          ringAt(b.x, b.y, 0xffd23f, 2.0, 0.55);
          sh.add({ type: SH.FLASH, x: b.x * S, y: b.y * S, z: 0.8, sx: 1.3, dur: 0.3, color: 0xfff3a8 });
          parts.burst(b.x * S, 0.6, b.y * S, 0xffd23f, 16, 2.8, 0.13, 0.55);
          addShake(0.05);
        }
        break;
      }
      case 'serve': {
        const p = fin(m.x, m.y) ? { x: m.x, y: m.y } : pos(m.sid); if (!p) return;
        const sc = Number.isFinite(m.color) ? m.color : 0xffd27a;
        ringAt(p.x, p.y, sc, 2.2, 0.6);
        sh.add({ type: SH.RING, x: p.x * S, y: p.y * S, z: 0.25, sx: 1.4, dur: 0.5, color: 0xfff2cc, alpha: 0.8 });
        for (let i = 0, n = scaleCount(14, 4); i < n; i++) { const a = rnd(6.283), r = rnd(0.2, 0.8); parts.puff(p.x * S + Math.cos(a) * r, 0.2, p.y * S + Math.sin(a) * r, 0, rnd(1.0, 2.2), 0, rnd(0.5, 0.9), 0.15, mix(sc, 0xfff2cc), 0.9, 0, 0.4); }
        break;
      }
      case 'stance': {
        const p = pos(m.sid) || (fin(m.x, m.y) ? { x: m.x, y: m.y } : null); if (!p) return;
        const sc = (m.stance && STANCE_COL[m.stance]) || (Number.isFinite(m.color) ? m.color : col);
        ringAt(p.x, p.y, sc, 1.9, 0.48);
        sh.add({ type: SH.HEX, x: p.x * S, y: p.y * S, z: 0.1, sx: 1.25, dur: 0.5, color: sc });
        parts.burst(p.x * S, 0.5, p.y * S, sc, 12, 2.2, 0.12, 0.45);
        break;
      }
      case 'suppress': {
        const p = pos(m.tid) || (fin(m.x, m.y) ? { x: m.x, y: m.y } : null);
        if (p) { ringAt(p.x, p.y, 0xd63031, 1.7, 0.45); sh.add({ type: SH.FLASH, x: p.x * S, y: p.y * S, z: 0.8, sx: 1.1, dur: 0.2, color: 0xff4f5f }); }
        break;
      }
      case 'suppressEnd': {
        const p = pos(m.tid) || pos(m.sid) || (fin(m.x, m.y) ? { x: m.x, y: m.y } : null); if (!p) return;
        if (m.why === 'done') {
          impact(p.x, p.y, 0xd63031, 1.2, true, fl);
          sh.add({ type: SH.STREAK, x: p.x * S, y: p.y * S, z: 0.75, rot: 0.78, sx: 1.3, sz: 0.25, dur: 0.3, color: 0xff2e4c });
          sh.add({ type: SH.STREAK, x: p.x * S, y: p.y * S, z: 0.76, rot: -0.78, sx: 1.3, sz: 0.25, dur: 0.3, color: 0xff2e4c });
          addShake(0.1);
        } else {
          ringAt(p.x, p.y, 0xff4f5f, 1.5, 0.35);
          sh.add({ type: SH.RAYS, x: p.x * S, y: p.y * S, z: 0.7, sx: 1.2, dur: 0.3, color: 0xff6b6b });
          parts.burst(p.x * S, 0.7, p.y * S, 0xff4f5f, 12, 2.6, 0.12, 0.45);
        }
        break;
      }
      case 'timeboxEnd': {
        const p = pos(m.sid) || (fin(m.x, m.y) ? { x: m.x, y: m.y } : null); if (!p) return;
        ringAt(p.x, p.y, 0xffd23f, 2.2, 0.55);
        sh.add({ type: SH.FLASH, x: p.x * S, y: p.y * S, z: 0.7, sx: 1.4, dur: 0.3, color: 0xffe066 });
        parts.burst(p.x * S, 0.5, p.y * S, 0xffd23f, 14, 2.6, 0.12, 0.5);
        break;
      }
      case 'echoFire': {
        const p = pos(m.sid) || (fin(m.x, m.y) ? { x: m.x, y: m.y } : null); if (!p) return;
        ringAt(p.x, p.y, 0x74c0fc, 2.0, 0.45);
        sh.add({ type: SH.RAYS, x: p.x * S, y: p.y * S, z: 0.8, sx: 1.5, dur: 0.35, color: 0x91a7ff });
        parts.burst(p.x * S, 0.6, p.y * S, 0x91a7ff, 12, 2.4, 0.11, 0.45);
        break;
      }
      case 'reloadEnd': {
        const p = pos(m.sid) || (fin(m.x, m.y) ? { x: m.x, y: m.y } : null); if (!p) return;
        if (m.perfect || m.ok) {
          sh.add({ type: SH.FLASH, x: p.x * S, y: p.y * S, z: 0.9, sx: 1.5, dur: 0.25, color: 0xfff3a8 });
          ringAt(p.x, p.y, 0xffd23f, 2.0, 0.5);
          parts.burst(p.x * S, 0.7, p.y * S, 0xffd23f, 14, 2.6, 0.11, 0.45);
        } else {
          ringAt(p.x, p.y, 0xff8c42, 1.3, 0.35, 0.8);
          parts.burst(p.x * S, 0.7, p.y * S, 0xff8c42, 8, 2.0, 0.1, 0.35);
        }
        break;
      }
      case 'miss': {
        const p = pos(m.id || m.tid, _posScratchA) || (fin(m.x, m.y) ? (_posScratchA.x = m.x, _posScratchA.y = m.y, _posScratchA) : null); if (!p) return;
        sh.add({ type: SH.RING, x: p.x * S, y: p.y * S, z: 1.1, sx: 0.75, dur: 0.28, color: 0xadb5bd, alpha: 0.7 });
        floatNumber(p.x * S, p.y * S, 1.85, 'MISS', '#ced4da', { style: 'status', prio: 2, targetId: m.id || m.tid });
        break;
      }
      case 'plateBreak': {
        const tp = fin(m.x, m.y) ? (_posScratchA.x = m.x, _posScratchA.y = m.y, _posScratchA) : pos(m.id, _posScratchA);
        if (!tp) return;
        flashStructurePlate(m.id || tp, 0.50);
        const wx = tp.x * S, wz = tp.y * S;
        sh.add({ type: SH.FLASH, x: wx, y: wz, z: 2.1, sx: 1.55, dur: 0.24, color: 0xfff3b0, alpha: 0.96, prio: 1 });
        sh.add({ type: SH.RING, x: wx, y: wz, z: 0.14, sx: 2.45, dur: 0.48, color: 0xffd23f, alpha: 0.95, prio: 1 });
        sh.add({ type: SH.HEX, x: wx, y: wz, z: 1.8, sx: 1.65, dur: 0.38, color: 0xffb833, alpha: 0.88, prio: 1 });
        const plateShards = rawBurstCount(14, 9, 5);
        vfxPool.spawnEffect({
          dur: 0.72,
          priority: 2,
          onInit(ctx) {
            ctx.burstInstanced('shard', {
              origin: { x: wx, y: 2.0, z: wz },
              count: plateShards,
              spreadRadius: 0.48,
              speedMin: 2.2,
              speedMax: 5.4,
              upMin: 1.8,
              upMax: 4.4,
              scaleMin: 0.16,
              scaleMax: 0.32,
              life: 0.64,
              drag: 1.8,
              gravity: 9.0,
              floorClamp: true,
              colorA: 0xffd23f,
              colorB: 0xff8c24,
              hdr: reducedMotion ? 1.15 : 1.75,
            });
          },
        });
        parts.burst(wx, 1.9, wz, 0xffd23f, scaleCount(12, 4), 3.4, 0.13, 0.50);
        light(wx, 2.2, wz, 0xffd23f, 14, 0.32);
        break;
      }
      case 'releaseSoul':
      case 'soulProc': {
        const tp = fin(m.x, m.y) ? (_posScratchA.x = m.x, _posScratchA.y = m.y, _posScratchA) : pos(m.id || m.tid || m.sid, _posScratchA);
        if (!tp) return;
        const sp = m.sid ? pos(m.sid, _posScratchB) : null;
        const wx = tp.x * S, wz = tp.y * S;
        const cMain = 0xffd700;
        const cPrism = m.dmgType === 'magic' ? 0x5ef2e6 : 0xff3ef2;
        if (sp && Math.hypot(tp.x - sp.x, tp.y - sp.y) > 60) {
          beam(sp.x, sp.y, tp.x, tp.y, cMain, 0.95, 14, 0.05, { c2: cPrism });
        }
        sh.add({ type: SH.FLASH, x: wx, y: wz, z: 0.85, sx: 1.45, dur: 0.26, color: 0xfff8d6, alpha: 0.96, prio: 1 });
        sh.add({ type: SH.RING, x: wx, y: wz, z: 0.12, sx: 2.15, dur: 0.46, color: cMain, alpha: 0.94, prio: 1 });
        sh.add({ type: SH.RING, x: wx, y: wz, z: 0.14, sx: 1.55, dur: 0.40, delay: 0.05, color: cPrism, alpha: 0.86, prio: 1 });
        sh.add({ type: SH.RAYS, x: wx, y: wz, z: 0.92, rot: rnd(3.14), sx: 1.75, dur: 0.38, color: cMain, alpha: 0.92, prio: 1 });
        sh.add({ type: SH.STREAK, x: wx, y: wz, z: 1.45, rot: 1.5708, sx: 1.35, sz: 0.26, dur: 0.30, color: cPrism, alpha: 0.88, prio: 1 });
        const soulGlints = rawBurstCount(12, 7, 3);
        if (soulGlints > 0) {
          vfxPool.spawnEffect({
            dur: 0.62,
            priority: 2,
            onInit(ctx) {
              ctx.burstInstanced('glint', {
                origin: { x: wx, y: 0.85, z: wz },
                count: soulGlints,
                spreadRadius: 0.30,
                speedMin: 2.0,
                speedMax: 4.8,
                upMin: 1.8,
                upMax: 4.2,
                scaleMin: 0.14,
                scaleMax: 0.28,
                life: 0.55,
                drag: 2.0,
                gravity: 2.5,
                floorClamp: true,
                colorA: cMain,
                colorB: cPrism,
                hdr: reducedMotion ? 1.15 : 1.75,
              });
            },
          });
        }
        for (let i = 0, n = scaleCount(10, 4); i < n; i++) {
          const a = rnd(6.283), spd = rnd(1.4, 3.2);
          parts.puff(wx, 0.55, wz, Math.cos(a) * spd, rnd(1.8, 3.6), Math.sin(a) * spd, rnd(0.32, 0.52), 0.13, mix(cMain, cPrism), 0.95, -1.5, 0.9);
        }
        light(wx, 1.3, wz, cMain, 12, 0.28);
        break;
      }
      case 'siegeRam':
      case 'heraldSlam': {
        const ix = fin(m.tx, m.ty) ? m.tx : m.x;
        const iy = fin(m.tx, m.ty) ? m.ty : m.y;
        if (!fin(ix, iy)) return;
        const wx = ix * S, wz = iy * S;
        const rW = Math.max(1.8, Math.min(3.8, (m.r || 220) * S));
        const ramCol = m.team === 'blue' ? 0x39c2ff : (m.team === 'red' ? 0xff5e5e : 0xff9800);
        if (fin(m.x, m.y) && Math.hypot(ix - m.x, iy - m.y) > 25) {
          dashTrail(m.x, m.y, ix, iy, ramCol, { c2: 0xffb833, g: -2, v: 1.1, up: 1, sz: 1.1, head: SH.CHEVRON });
        }
        sh.add({ type: SH.FLASH, x: wx, y: wz, z: 1.15, sx: rW * 0.95, dur: 0.26, color: 0xffffff, alpha: 0.98, prio: 1 });
        sh.add({ type: SH.RING, x: wx, y: wz, z: 0.12, sx: rW * 1.25, dur: 0.56, color: 0xff9800, alpha: 0.96, prio: 1 });
        sh.add({ type: SH.RING, x: wx, y: wz, z: 0.14, sx: rW * 0.88, dur: 0.48, delay: 0.06, color: ramCol, alpha: 0.92, prio: 1 });
        sh.add({ type: SH.RAYS, x: wx, y: wz, z: 0.85, rot: rnd(3.14), sx: rW * 1.10, dur: 0.44, color: 0xffe066, alpha: 0.92, prio: 1 });
        const ramDebris = rawBurstCount(18, 11, 5);
        vfxPool.spawnEffect({
          dur: 0.90,
          priority: 2,
          onInit(ctx) {
            ctx.burstInstanced('debris', {
              origin: { x: wx, y: 1.25, z: wz },
              count: ramDebris,
              spreadRadius: 0.52,
              speedMin: 2.6,
              speedMax: 6.4,
              upMin: 2.6,
              upMax: 5.8,
              scaleMin: 0.16,
              scaleMax: 0.34,
              life: 0.80,
              drag: 1.6,
              gravity: 10.0,
              floorClamp: true,
              colorA: 0xff9800,
              colorB: 0x94a3b8,
              hdr: reducedMotion ? 1.15 : 1.7,
            });
          },
        });
        for (let i = 0, n = scaleCount(18, 6); i < n; i++) {
          const a = rnd(6.283), spd = rnd(2.2, 5.2);
          parts.puff(wx, 0.95 + rnd(0.8), wz, Math.cos(a) * spd, rnd(1.8, 4.4), Math.sin(a) * spd, rnd(0.38, 0.65), 0.15, mix(0xffb833, 0x72f6ff), 0.96, -7.5, 1.3);
        }
        light(wx, 1.9, wz, 0xff9800, 18, 0.42);
        battlefield.spawnScorch(ix, iy, 2.45, 0xff9800, 1);
        addLocalTrauma(0.22, ix, iy, 1600);
        break;
      }
      case 'heraldCharge': {
        if (!fin(m.x, m.y, m.tx, m.ty)) return;
        const dx = m.tx - m.x, dy = m.ty - m.y;
        const len = Math.max(80, Math.hypot(dx, dy));
        const ang = Math.atan2(dy, dx);
        const cCol = m.team === 'blue' ? 0x39c2ff : (m.team === 'red' ? 0xff5e5e : 0xff9800);
        const delay = Math.max(0.25, (m.durMs || 700) / 1000);
        const rel = relationOf(m.sid, m.team);
        tg.tele({ x: m.x, y: m.y, mode: 2, a: len * S, b: 0.58, ext: len * S * 1.05, rot: -ang, color: cCol, delay, relation: rel, teamRelation: rel });
        sh.add({ type: SH.CHEVRON, x: m.x * S, y: m.y * S, z: 0.28, rot: ang, sx: 1.1, sz: 1.1, dur: delay, color: 0xffb833, alpha: 0.92, prio: 1 });
        break;
      }
      case 'heraldSpawn': {
        if (!fin(m.x, m.y)) return;
        const wx = m.x * S, wz = m.y * S;
        const hCol = m.team === 'blue' ? 0x39c2ff : (m.team === 'red' ? 0xff5e5e : 0xff9800);
        sh.add({ type: SH.FLASH, x: wx, y: wz, z: 0.9, sx: 1.8, dur: 0.34, color: 0xffe08a, alpha: 0.95, prio: 1 });
        sh.add({ type: SH.RING, x: wx, y: wz, z: 0.12, sx: 2.8, dur: 0.60, color: hCol, alpha: 0.95, prio: 1 });
        sh.add({ type: SH.HEX, x: wx, y: wz, z: 0.14, sx: 1.9, dur: 0.52, color: 0x38e8ff, alpha: 0.85, prio: 1 });
        parts.burst(wx, 0.7, wz, hCol, scaleCount(16, 5), 3.2, 0.14, 0.56);
        light(wx, 1.5, wz, hCol, 14, 0.38);
        break;
      }
      default:
        if (QUIET.has(m.k)) return;
        if (fin(m.x, m.y)) ringAt(m.x, m.y, col, 1.3, 0.45, 0.8);
        else if (fin(m.x1, m.y1)) ringAt(m.x1, m.y1, col, 1.3, 0.45, 0.8);
        else if (m.sid) { const p = pos(m.sid); if (p) ringAt(p.x, p.y, col, 1.2, 0.45, 0.8); }
    }
  }
  function stepZones(dt) {
    for (let i = zones.length - 1; i >= 0; i--) {
      const z = zones[i]; z.left -= dt; if (z.left <= 0) { zones[i] = zones[zones.length - 1]; zones.pop(); continue; }
      z.acc += dt; if (z.acc >= z.tick) { z.acc = 0; ringAt(z.x, z.y, z.col, z.R * 1.1, 0.5, 0.6); }
      if (rng() < dt * 14) { const a = rnd(6.283), r = Math.sqrt(rng()) * z.R * 0.9; parts.puff(z.x * S + Math.cos(a) * r, 0.05, z.y * S + Math.sin(a) * r, 0, rnd(0.5, 1.2) * z.fl.up, 0, rnd(0.6, 1.1), 0.12 * z.fl.sz, mix(z.col, z.fl.c2), 0.9, 0, 0); }
    }
  }
  function stepObjs(dt) {
    for (let i = objs.length - 1; i >= 0; i--) {
      const o = objs[i]; o.left -= dt; if (o.left <= 0) { for (const h of o.hs) sh.kill(h); objs[i] = objs[objs.length - 1]; objs.pop(); continue; }
      o.acc += dt; if (o.acc > 0.12 && o.x2 !== undefined) { o.acc = 0; const t = rng(); parts.puff((o.x + (o.x2 - o.x) * t) * S, 0.3 + rnd(0.6), (o.y + (o.y2 - o.y) * t) * S, 0, rnd(0.3, 1), 0, 0.5, 0.14, o.col, 1, 0, 0.5); }
      const k = o.left < 0.4 ? o.left / 0.4 : 1; for (const h of o.hs) if (h) h.a = 0.9 * k; // fade the last 0.4 s
    }
  }
  // -- Recall (`B`) `git checkout -- base` cyber-terminal channel VFX (bounded max 10) --
  const recallMap = new Map();
  const recallSeenIds = new Set();
  let activeRecallBeams = 0;

  function releaseRecallHandles(entry) {
    if (!entry) return;
    if (entry.ringH) { sh.kill(entry.ringH); entry.ringH = null; }
    if (entry.hexH) { sh.kill(entry.hexH); entry.hexH = null; }
    if (entry.beamHandle) {
      entry.beamHandle.release();
      entry.beamHandle = null;
      activeRecallBeams = Math.max(0, activeRecallBeams - 1);
    }
  }
  function releaseAllRecallBeams() {
    for (const entry of recallMap.values()) {
      if (entry.beamHandle) {
        entry.beamHandle.release();
        entry.beamHandle = null;
      }
    }
    activeRecallBeams = 0;
  }
  function clearRecalls() {
    for (const entry of recallMap.values()) releaseRecallHandles(entry);
    recallMap.clear();
    recallSeenIds.clear();
    activeRecallBeams = 0;
  }
  function canBorrowRecallBeam() {
    if (isLite) return false;
    const maxBeams = isMed ? 2 : 3;
    if (activeRecallBeams >= maxBeams) return false;
    const vp = vfxPool.stats();
    const meshCeiling = isMed ? 24 : 44;
    const fxCeiling = isMed ? 10 : 18;
    return vp.activeMeshes < meshCeiling && vp.activeEffects < fxCeiling;
  }
  function acquireRecallEntry(id) {
    let entry = recallMap.get(id);
    if (entry) return entry;
    if (recallMap.size >= MAX_RECALLS) {
      for (const [k, v] of recallMap) {
        if (!v.active) {
          releaseRecallHandles(v);
          recallMap.delete(k);
          entry = v;
          break;
        }
      }
      if (!entry) return null;
    } else {
      entry = {
        active: false, startSrv: 0, endSrv: 0, totalMs: 4000,
        lastX: 0, lastY: 0, lastProg: 0, rot: 0, beamAge: 0,
        ringH: null, hexH: null, beamHandle: null, moteAcc: 0,
        team: 'blue', isAlly: true,
      };
    }
    recallMap.set(id, entry);
    return entry;
  }
  function stepRecalls(dt) {
    const st = source && source.state ? source.state() : null;
    if (!st || !st.champions || !st.champions.forEach) return;
    if (st.phase !== 'playing') {
      if (recallMap.size > 0) clearRecalls();
      return;
    }
    const srvNow = typeof source.srvNow === 'function' ? source.srvNow() : Date.now();
    const myTeam = getMyTeam(st);
    recallSeenIds.clear();

    st.champions.forEach((ch, key) => {
      if (!ch || !fin(ch.x, ch.y)) return;
      const id = ch.id || key;
      recallSeenIds.add(id);
      const isLocal = id === source.localId;
      const rUntil = Number(ch.recallUntil) || 0;
      let entry = recallMap.get(id);

      // Keep active channel alive while recallUntil > 0 until server clears it (resilient to minor clock skew).
      const isChanneling = !ch.dead && (
        entry && entry.active
          ? (rUntil > 0 && srvNow <= entry.endSrv + 1200)
          : (rUntil > srvNow)
      );

      if (isChanneling) {
        if (!entry) entry = acquireRecallEntry(id);
        if (!entry) return;
        const restarted = !entry.active || Math.abs(rUntil - entry.endSrv) > 250;
        if (restarted) {
          releaseRecallHandles(entry);
          entry.active = true;
          entry.startSrv = srvNow;
          entry.endSrv = rUntil;
          entry.totalMs = Math.max(800, rUntil - srvNow);
          entry.lastX = ch.x;
          entry.lastY = ch.y;
          entry.lastProg = 0;
          entry.rot = 0;
          entry.beamAge = 0;
          entry.moteAcc = 0;
          entry.team = ch.team || 'blue';
          entry.isAlly = myTeam === 'all' ? (entry.team === 'blue') : (entry.team === myTeam);
        }
        const p = Math.max(0, Math.min(1, 1 - (entry.endSrv - srvNow) / entry.totalMs));
        entry.lastX = ch.x;
        entry.lastY = ch.y;
        entry.lastProg = p;

        const near = isLocal || isNearCamSim(ch.x, ch.y);
        if (!near) {
          releaseRecallHandles(entry);
          return;
        }
        const col = entry.isAlly ? 0x0ac8b9 : 0xff5e5e;
        const wx = ch.x * S;
        const wz = ch.y * S;
        const gy = sampleTerrainY(wx, wz);
        entry.rot += dt * (reducedMotion ? 0.65 : (1.6 + 4.5 * p));

        // Layer 1: Rotating cyber-terminal base ring + counter-rotating hex (0 extra draw calls; shapes.js grounds z).
        const ringR = 1.35 - 0.50 * p;
        const hexR = 1.05 - 0.40 * p;
        if (!entry.ringH || !entry.ringH.live) {
          entry.ringH = sh.add({ type: SH.RING, x: wx, y: wz, z: 0.09, rot: 0, sx: ringR, sz: ringR, color: col, alpha: 0.85, dur: 0, prio: 1 });
        }
        if (entry.ringH) {
          sh.set(entry.ringH, wx, wz, 0.09, entry.rot * 0.45);
          entry.ringH.sx = ringR;
          entry.ringH.sz = ringR;
          entry.ringH.a = reducedMotion ? 0.78 : (0.72 + 0.24 * p);
        }
        if (!entry.hexH || !entry.hexH.live) {
          entry.hexH = sh.add({ type: SH.HEX, x: wx, y: wz, z: 0.11, rot: 0, sx: hexR, sz: hexR, color: col, alpha: 0.78, dur: 0, prio: 1 });
        }
        if (entry.hexH) {
          sh.set(entry.hexH, wx, wz, 0.11, -entry.rot);
          entry.hexH.sx = hexR;
          entry.hexH.sz = hexR;
          entry.hexH.a = reducedMotion ? 0.70 : (0.65 + 0.30 * p);
        }

        // Layer 2: Ascending volumetric code-column beam (high & med only, only when beam headroom exists).
        if (isLite && entry.beamHandle) {
          entry.beamHandle.release();
          entry.beamHandle = null;
          activeRecallBeams = Math.max(0, activeRecallBeams - 1);
        } else if (!isLite && !entry.beamHandle && canBorrowRecallBeam()) {
          const bh = vfxPool.borrowMesh('beam', 'beam', entry.isAlly ? RECALL_BEAM_ALLY : RECALL_BEAM_ENEMY);
          if (bh) {
            entry.beamHandle = bh;
            activeRecallBeams += 1;
          }
        }
        if (entry.beamHandle) {
          const bh = entry.beamHandle;
          entry.beamAge += dt;
          const beamH = 1.8 + 2.8 * p;
          const beamRad = (0.78 - 0.42 * p) / 0.17;
          const peakRamp = p > 0.88 ? ((p - 0.88) / 0.12) * 0.45 : 0;
          const hdr = Math.min(1.95, 1.0 + 0.65 * p + peakRamp);
          const scroll = 2.4 + 6.1 * p;
          bh.setPos(wx, gy + 0.05, wz);
          bh.setRot(-Math.PI * 0.5, entry.rot * 0.35, 0);
          bh.setScale(beamRad, beamRad, beamH);
          bh.setOpacity(0.50 + 0.40 * p);
          bh.setProgress(Math.min(1, 0.38 + 0.72 * p));
          bh.setHdr(reducedMotion ? Math.min(1.22, hdr) : hdr);
          if (bh.uniforms.uScrollSpeed) bh.uniforms.uScrollSpeed.value = scroll;
          bh.setTime(entry.beamAge);
        }

        // Layer 3: Spiraling binary data motes rising along cylinder perimeter.
        const cadence = (0.11 - 0.075 * p) / Math.max(0.35, particleScale);
        entry.moteAcc += dt;
        let emitted = 0;
        while (entry.moteAcc >= cadence && emitted < 3) {
          entry.moteAcc -= cadence;
          emitted += 1;
          const a = entry.rot * 2.1 + rnd(6.283);
          const r = 0.80 - 0.40 * p;
          const tanSpd = 0.35 + 0.65 * p;
          parts.puff(
            wx + Math.cos(a) * r,
            gy + 0.12 + rnd(0.22),
            wz + Math.sin(a) * r,
            -Math.sin(a) * tanSpd,
            2.2 + 2.0 * p,
            Math.cos(a) * tanSpd,
            0.52 + rnd(0.24),
            0.10 + rnd(0.05),
            mix(col, 0xffffff),
            0.92,
            0.15,
            0.4,
          );
        }
      } else if (entry && entry.active) {
        // Recall ended: resolve completion vs cancel/interrupt.
        const ox = entry.lastX;
        const oy = entry.lastY;
        const prevProg = entry.lastProg;
        const col = entry.isAlly ? 0x0ac8b9 : 0xff5e5e;
        entry.active = false;
        releaseRecallHandles(entry);

        const distMoved = Math.hypot(ch.x - ox, ch.y - oy);
        const completed = !ch.dead && (distMoved > 450 || prevProg >= 0.90);
        if (completed) {
          if (isLocal || isNearCamSim(ox, oy)) {
            const owx = ox * S, owz = oy * S;
            sh.add({ type: SH.FLASH, x: owx, y: owz, z: 0.65, sx: 1.5, dur: 0.32, color: col, alpha: 0.95, prio: 1 });
            sh.add({ type: SH.RING, x: owx, y: owz, z: 0.10, sx: 1.4, dur: 0.32, color: col, alpha: 0.92, prio: 1 });
            sh.add({ type: SH.STREAK, x: owx, y: owz, z: 0.85, rot: rnd(3.14), sx: 1.35, sz: 0.24, dur: 0.26, color: 0xffffff, alpha: 0.9, prio: 1 });
            for (let i = 0, n = scaleCount(14, 4); i < n; i++) {
              const a = rnd(6.283), r = rnd(0.10, 0.55);
              parts.puff(owx + Math.cos(a) * r, 0.18 + rnd(0.4), owz + Math.sin(a) * r, Math.cos(a) * 0.45, rnd(3.0, 5.4), Math.sin(a) * 0.45, rnd(0.32, 0.56), 0.13, mix(col, 0xffffff), 0.95, 0.4, 0.5);
            }
          }
          if (isLocal || isNearCamSim(ch.x, ch.y)) {
            teleport(ch.x, ch.y, col);
            sh.add({ type: SH.FLASH, x: ch.x * S, y: ch.y * S, z: 1.05, sx: 1.45, dur: 0.34, color: 0xffffff, alpha: 0.95, prio: 1 });
          }
          if (isLocal && !reducedMotion && gatedBloomPulse) {
            withFxScope(true, true, ch.x, ch.y, () => gatedBloomPulse(0.46, 0.16));
          }
        } else if (isLocal || isNearCamSim(ox, oy)) {
          // Cancelled or interrupted: amber-crimson shard/puff burst + cracked red hex flash.
          const owx = ox * S, owz = oy * S;
          sh.add({ type: SH.HEX, x: owx, y: owz, z: 0.14, sx: 1.25, dur: 0.22, color: 0xff3b52, alpha: 0.92, prio: 1 });
          for (let i = 0; i < 4; i++) {
            const a = (i / 4) * 6.283 + rnd(0.35);
            sh.add({ type: SH_SHARD, x: owx + Math.cos(a) * 0.45, y: owz + Math.sin(a) * 0.45, z: 0.42, rot: a, sx: 0.58, sz: 0.18, dur: 0.32, color: i & 1 ? 0xff3b52 : 0xff6b35, alpha: 0.9, prio: 0 });
          }
          for (let i = 0, n = scaleCount(10, 4); i < n; i++) {
            const a = rnd(6.283), sp = rnd(2.2, 3.6);
            parts.puff(owx, 0.52, owz, Math.cos(a) * sp, rnd(0.8, 2.2), Math.sin(a) * sp, 0.35, 0.12, mix(0xff6b35, 0xff3b52), 0.95, -5, 1.4);
          }
        }
      }
    });

    // Release visuals quietly if a recalling enemy left Fog of War vision.
    for (const [id, entry] of recallMap) {
      if (!recallSeenIds.has(id) && entry.active) {
        entry.active = false;
        releaseRecallHandles(entry);
      }
    }
  }

  // -- Champion Death (`SEGFAULT` stack-frame dissolve) + Kill-Tier Escalation (First Blood / Multi-Kill / Shutdown) --
  const recentChampDeaths = [];
  const pendingKillAnnounces = [];
  const KILL_TIER_CUES = new Set(['first_blood', 'double', 'triple', 'quadra', 'penta', 'shutdown', 'ace']);

  function spawnKillTierEscalation(ann, simX, simY) {
    if (disposed || !ann || !fin(simX, simY)) return;
    const isLocalKiller = ann.killerId != null && ann.killerId === source.localId;
    if (!isLocalKiller && !isNearCamSim(simX, simY, 2400)) return;
    const cue = ann.cue || '';
    const isShutdown = cue === 'shutdown';
    const tierLevel = cue === 'penta' || cue === 'ace' ? 4
      : (cue === 'quadra' ? 3 : (cue === 'triple' || cue === 'first_blood' || isShutdown ? 2 : 1));
    const mainCol = isShutdown ? 0xff2e4c : (tierLevel >= 3 ? 0xff3ef2 : 0xffd23f);
    const accentCol = isShutdown ? 0xffd23f : (tierLevel >= 3 ? 0xffd23f : 0xfff3a8);
    const wx = simX * S, wz = simY * S, gy = sampleTerrainY(wx, wz);

    // Expanding shockwave rings + starburst rays (shapes.js grounds z automatically)
    const ringR = 2.3 + tierLevel * 0.65;
    sh.add({ type: SH.FLASH, x: wx, y: wz, z: 0.95, sx: 1.65 + tierLevel * 0.35, dur: 0.28, color: 0xffffff, alpha: 0.98, prio: 1 });
    sh.add({ type: SH.RING, x: wx, y: wz, z: 0.13, sx: ringR, dur: 0.56 + tierLevel * 0.08, color: mainCol, alpha: 0.96, prio: 1 });
    sh.add({ type: SH.RING, x: wx, y: wz, z: 0.15, sx: ringR * 0.72, dur: 0.48 + tierLevel * 0.06, delay: 0.07, color: accentCol, alpha: 0.92, prio: 1 });
    sh.add({ type: SH.RAYS, x: wx, y: wz, z: 0.92, rot: rnd(3.14), sx: 1.85 + tierLevel * 0.45, dur: 0.52, color: accentCol, alpha: 0.94, prio: 1 });

    // Vertical kill-tier ascension pillar
    const pillarH = 4.2 + tierLevel * 1.15;
    if (!isLite) {
      const beamCfg = isShutdown ? KILL_PILLAR_SHUTDOWN : KILL_PILLAR_GOLD;
      const dur = 0.78 + tierLevel * 0.10;
      vfxPool.spawnEffect({
        dur,
        priority: 3,
        onInit(ctx) {
          const bm = ctx.mesh('beam', 'beam', beamCfg);
          if (bm) {
            const rad = (0.58 + tierLevel * 0.12) / 0.17;
            bm.setPos(wx, gy + 0.06, wz).setRot(-Math.PI * 0.5, 0, 0).setScale(rad, rad, pillarH);
            ctx.data.bm = bm;
            ctx.data.rad = rad;
          }
          const glintN = rawBurstCount(14 + tierLevel * 4, 9 + tierLevel * 2, 0);
          if (glintN > 0) {
            ctx.burstInstanced('glint', {
              origin: { x: wx, y: gy + 0.85, z: wz },
              count: glintN,
              spreadRadius: 0.42,
              speedMin: 2.2,
              speedMax: 5.5,
              upMin: 2.6,
              upMax: 6.2,
              scaleMin: 0.15,
              scaleMax: 0.30,
              life: 0.70,
              drag: 1.9,
              gravity: 3.5,
              floorClamp: true,
              colorA: mainCol,
              colorB: accentCol,
              hdr: reducedMotion ? 1.15 : 1.85,
            });
          }
        },
        onUpdate(t, _dt, _b, ctx) {
          const bm = ctx.data.bm;
          if (!bm) return;
          const u = Math.min(1, t / dur);
          const fade = u < 0.12 ? (u / 0.12) : Math.max(0, 1 - (u - 0.12) / 0.88);
          const r = ctx.data.rad * (0.45 + 0.55 * fade);
          bm.setScale(r, r, pillarH * (0.72 + 0.38 * u));
          bm.setOpacity(0.88 * fade);
          bm.setTime(t);
        },
      });
    } else {
      sh.add({ type: SH.STREAK, x: wx, y: wz, z: 1.8, rot: 1.5708, sx: 2.2, sz: 0.42, dur: 0.48, color: mainCol, alpha: 0.92, prio: 1 });
    }

    // Pulse killer's rim light in gold / crimson-gold
    if (ann.killerId != null && units && typeof units.pulseRim === 'function') {
      units.pulseRim(ann.killerId, mainCol, 1.7 + tierLevel * 0.25, 0.50 + tierLevel * 0.10);
    }
    light(wx, gy + 1.9, wz, mainCol, 14 + tierLevel * 3, 0.40);
    addLocalTrauma(0.08 + tierLevel * 0.04, simX, simY, 1800);
  }

  function onAnnounce(ann) {
    if (disposed || !ann || !KILL_TIER_CUES.has(ann.cue)) return;
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    // Match against a champion death that happened moments earlier
    for (let i = recentChampDeaths.length - 1; i >= 0; i--) {
      const d = recentChampDeaths[i];
      if ((nowMs - d.ts) > 850) { recentChampDeaths.splice(i, 1); continue; }
      const match = (ann.victimName && d.name === ann.victimName)
        || (ann.victimChamp && d.champ === ann.victimChamp && (!ann.team || d.team !== ann.team));
      if (match) {
        recentChampDeaths.splice(i, 1);
        spawnKillTierEscalation(ann, d.x, d.y);
        return;
      }
    }
    // Otherwise hold briefly in case ch.dead arrives on the next snapshot frame, or use killer pos after grace
    if (pendingKillAnnounces.length >= 8) pendingKillAnnounces.shift();
    pendingKillAnnounces.push({ ann, ts: nowMs });
  }

  function spawnChampDeathVfx(e) {
    const wx = e.x * S, wz = e.y * S, gy = sampleTerrainY(wx, wz);
    const def = e.champ ? CHAMPIONS[e.champ] : null;
    const primaryCol = (def && Number.isFinite(def.color)) ? def.color : (e.team === 'blue' ? 0x39c2ff : 0xff5a6e);
    sh.add({ type: SH.FLASH, x: wx, y: wz, z: 0.72, sx: 1.15, dur: 0.22, color: 0xffffff, alpha: 0.95, prio: 1 });
    sh.add({ type: SH.RING, x: wx, y: wz, z: 0.12, sx: 1.9, dur: 0.45, color: 0xff3b52, alpha: 0.95, prio: 1 });
    sh.add({ type: SH.HEX, x: wx, y: wz, z: 0.08, sx: 1.35, dur: 0.65, color: 0x2b1a2e, alpha: 0.72, prio: 1 });
    sh.add({ type: SH.BLOT, x: wx, y: wz, z: 0.07, sx: 1.35, dur: 0.65, color: 0x2b1a2e, alpha: 0.72, prio: 0 });
    const boxRaw = rawBurstCount(14, 8, 4);
    vfxPool.spawnEffect({
      dur: 0.74,
      priority: 3,
      onInit(ctx) {
        ctx.burstInstanced('box', {
          origin: { x: wx, y: gy + 0.85, z: wz },
          count: boxRaw,
          spreadRadius: 0.34,
          speedMin: 1.8,
          speedMax: 3.8,
          upMin: 2.2,
          upMax: 4.4,
          scaleMin: 0.14,
          scaleMax: 0.26,
          life: 0.68,
          drag: 2.1,
          gravity: 7.5,
          floorClamp: true,
          colorA: primaryCol,
          colorB: 0x1a2030,
          hdr: reducedMotion ? 1.05 : 1.4,
        });
      },
    });
    for (let i = 0, n = scaleCount(14, 4); i < n; i++) {
      const a = rnd(6.283), r = rnd(0.10, 0.55);
      parts.puff(wx + Math.cos(a) * r, gy + 0.35 + rnd(0.5), wz + Math.sin(a) * r, Math.cos(a) * 0.7, rnd(1.8, 3.8), Math.sin(a) * 0.7, rnd(0.45, 0.75), 0.13, mix(primaryCol, 0xff3b52), 0.92, -1.2, 0.8);
    }
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    // Check if a kill-tier announce arrived just before ch.dead flipped
    for (let i = pendingKillAnnounces.length - 1; i >= 0; i--) {
      const p = pendingKillAnnounces[i];
      if ((nowMs - p.ts) > 650) { pendingKillAnnounces.splice(i, 1); continue; }
      const ann = p.ann;
      const match = (ann.victimName && e.name === ann.victimName)
        || (ann.victimChamp && e.champ === ann.victimChamp && (!ann.team || e.team !== ann.team));
      if (match) {
        pendingKillAnnounces.splice(i, 1);
        spawnKillTierEscalation(ann, e.x, e.y);
        return;
      }
    }
    if (recentChampDeaths.length >= 10) recentChampDeaths.shift();
    recentChampDeaths.push({ id: e.id, name: e.name || '', champ: e.champ || '', team: e.team || '', x: e.x, y: e.y, ts: nowMs });
  }

  function spawnLevelUpVfx(e) {
    const wx = e.x * S, wz = e.y * S, gy = sampleTerrainY(wx, wz);
    ringAt(e.x, e.y, 0xffd23f, 2.45, 0.72, 1);
    sh.add({ type: SH.RING, x: wx, y: wz, z: 0.14, sx: 1.65, dur: 0.58, delay: 0.08, color: 0xfff3a8, alpha: 0.92, prio: 1 });
    sh.add({ type: SH.HEX, x: wx, y: wz, z: 0.12, sx: 1.45, dur: 0.62, color: 0xffd23f, alpha: 0.88, prio: 1 });
    sh.add({ type: SH.RAYS, x: wx, y: wz, z: 0.88, sx: 1.95, dur: 0.65, color: 0xffd23f, prio: 1 });
    // Crisp 3D vertical golden ascension beam
    if (!isLite) {
      const dur = 0.85;
      vfxPool.spawnEffect({
        dur,
        priority: 3,
        onInit(ctx) {
          const bm = ctx.mesh('beam', 'beam', LEVEL_BEAM_GOLD);
          if (bm) {
            const rad = 0.62 / 0.17;
            bm.setPos(wx, gy + 0.05, wz).setRot(-Math.PI * 0.5, 0, 0).setScale(rad, rad, 4.6);
            ctx.data.bm = bm;
            ctx.data.rad = rad;
          }
        },
        onUpdate(t, _dt, _b, ctx) {
          const bm = ctx.data.bm;
          if (!bm) return;
          const u = Math.min(1, t / dur);
          const env = u < 0.15 ? (u / 0.15) : Math.max(0, 1 - (u - 0.15) / 0.85);
          const r = ctx.data.rad * (0.35 + 0.65 * env);
          bm.setScale(r, r, 3.2 + 2.2 * u);
          bm.setOpacity(0.82 * env);
          bm.setTime(t);
        },
      });
    } else {
      sh.add({ type: SH.STREAK, x: wx, y: wz, z: 1.55, rot: 1.5708, sx: 1.8, sz: 0.36, dur: 0.55, color: 0xffd23f, alpha: 0.88, prio: 1 });
    }
    for (let i = 0, n = scaleCount(18, 6); i < n; i++) {
      const a = rnd(6.283), r = rnd(0.15, 0.68);
      parts.puff(wx + Math.cos(a) * r, gy + 0.15, wz + Math.sin(a) * r, 0, rnd(1.8, 3.6), 0, rnd(0.55, 0.95), 0.14, mix(0xffd23f, 0xffffff), 1, 0, 0.3);
    }
    light(wx, gy + 1.5, wz, 0xffd23f, 14, 0.42);
    if (units && typeof units.pulseRim === 'function' && e.id != null) {
      units.pulseRim(e.id, 0xffd23f, 1.85, 0.55);
    }
    floatNumber(wx, wz, gy + 2.35, 'LEVEL UP!', '#ffe066', { style: 'status', prio: 3, targetId: e.id });
  }

  function spawnEpicArrivalVfx(u) {
    if (!u || !fin(u.x, u.y) || !isNearCamSim(u.x, u.y, 2600)) return;
    const isDeadline = u.kind === 'deadline';
    const wx = u.x * S, wz = u.y * S, gy = sampleTerrainY(wx, wz);
    const colA = isDeadline ? 0xff2e4c : 0xffd23f;
    const colB = isDeadline ? 0xff9800 : 0x5ef2e6;
    sh.add({ type: SH.FLASH, x: wx, y: wz, z: 1.15, sx: isDeadline ? 2.4 : 1.9, dur: 0.34, color: 0xffffff, alpha: 0.96, prio: 1 });
    sh.add({ type: SH.RING, x: wx, y: wz, z: 0.12, sx: isDeadline ? 3.8 : 2.9, dur: 0.72, color: colA, alpha: 0.96, prio: 1 });
    sh.add({ type: SH.RING, x: wx, y: wz, z: 0.14, sx: isDeadline ? 2.6 : 2.1, dur: 0.62, delay: 0.10, color: colB, alpha: 0.90, prio: 1 });
    sh.add({ type: SH.HEX, x: wx, y: wz, z: 0.13, sx: isDeadline ? 2.5 : 1.9, dur: 0.75, color: colA, alpha: 0.88, prio: 1 });
    if (!isLite) {
      const dur = 0.95;
      const beamCfg = isDeadline ? EPIC_PILLAR_DEADLINE : LEVEL_BEAM_GOLD;
      const bCount = rawBurstCount(20, 11, 0);
      vfxPool.spawnEffect({
        dur,
        priority: 3,
        onInit(ctx) {
          const bm = ctx.mesh('beam', 'beam', beamCfg);
          if (bm) {
            const rad = (isDeadline ? 1.15 : 0.85) / 0.17;
            bm.setPos(wx, gy + 0.06, wz).setRot(-Math.PI * 0.5, 0, 0).setScale(rad, rad, 5.8);
            ctx.data.bm = bm;
            ctx.data.rad = rad;
          }
          if (bCount > 0) {
            ctx.burstInstanced(isDeadline ? 'shard' : 'glint', {
              origin: { x: wx, y: gy + 0.95, z: wz },
              count: bCount,
              spreadRadius: 0.55,
              speedMin: 2.2,
              speedMax: 5.4,
              upMin: 2.4,
              upMax: 5.8,
              scaleMin: 0.16,
              scaleMax: 0.34,
              life: 0.82,
              drag: 1.8,
              gravity: isDeadline ? 6.5 : 3.2,
              floorClamp: true,
              colorA: colA,
              colorB: colB,
              hdr: reducedMotion ? 1.15 : 1.9,
            });
          }
        },
        onUpdate(t, _dt, _b, ctx) {
          const bm = ctx.data.bm;
          if (!bm) return;
          const uT = Math.min(1, t / dur);
          const env = uT < 0.14 ? (uT / 0.14) : Math.max(0, 1 - (uT - 0.14) / 0.86);
          const r = ctx.data.rad * (0.4 + 0.6 * env);
          bm.setScale(r, r, 4.2 + 2.4 * uT);
          bm.setOpacity(0.86 * env);
          bm.setTime(t);
        },
      });
    }
    for (let i = 0, n = scaleCount(18, 6); i < n; i++) {
      const a = rnd(6.283), r = rnd(0.25, 1.05);
      parts.puff(wx + Math.cos(a) * r, gy + 0.35, wz + Math.sin(a) * r, Math.cos(a) * 1.4, rnd(2.0, 4.2), Math.sin(a) * 1.4, rnd(0.55, 0.90), 0.16, mix(colA, colB), 0.95, -1.5, 0.8);
    }
    light(wx, gy + 2.0, wz, colA, 18, 0.50);
    if (isDeadline) addLocalTrauma(0.14, u.x, u.y, 1800);
  }

  // -- Bug, Minion, Camp & Epic Death (`Bug-Splat Burst`) --
  const unitAliveSeen = new Map();
  const unitSeenIds = new Set();
  const unitEntryFree = [];
  function allocUnitEntry(x, y, kind, team) {
    const o = unitEntryFree.pop() || { x: 0, y: 0, kind: '', team: '', triggered: false };
    o.x = x; o.y = y; o.kind = kind || ''; o.team = team || ''; o.triggered = false;
    return o;
  }
  function clearUnitSeen() {
    for (const v of unitAliveSeen.values()) {
      if (unitEntryFree.length < 160) unitEntryFree.push(v);
    }
    unitAliveSeen.clear();
    unitSeenIds.clear();
  }
  function spawnUnitDeathVfx(x, y, kind, team) {
    if (!fin(x, y) || !isNearCamSim(x, y)) return;
    const wx = x * S, wz = y * S;
    const k = kind || '';
    if (k === 'deadline') {
      const shardRaw = rawBurstCount(24, 12, 4);
      vfxPool.spawnEffect({
        dur: 0.92,
        onInit(ctx) {
          ctx.burstInstanced('shard', {
            origin: { x: wx, y: 1.15, z: wz },
            count: shardRaw,
            spreadRadius: 0.45,
            speedMin: 2.5,
            speedMax: 6.2,
            upMin: 2.0,
            upMax: 5.0,
            scaleMin: 0.18,
            scaleMax: 0.36,
            life: 0.82,
            drag: 1.8,
            gravity: 8.5,
            floorClamp: true,
            colorA: 0xff2e4c,
            colorB: 0xff8c42,
            hdr: reducedMotion ? 1.2 : 2.0,
          });
        },
      });
      sh.add({ type: SH.RING, x: wx, y: wz, z: 0.12, sx: 3.4, dur: 0.62, color: 0xff2e4c, alpha: 0.95, prio: 1 });
      sh.add({ type: SH.RING, x: wx, y: wz, z: 0.14, sx: 2.2, dur: 0.52, delay: 0.08, color: 0xff8c42, alpha: 0.9, prio: 1 });
      sh.add({ type: SH.FLASH, x: wx, y: wz, z: 0.85, sx: 2.0, dur: 0.3, color: 0xffffff, alpha: 0.92, prio: 1 });
      parts.burst(wx, 0.9, wz, 0xff2e4c, 18, 3.8, 0.16, 0.55);
      light(wx, 1.8, wz, 0xff2e4c, 18, 0.45);
      addLocalTrauma(0.10, x, y, 1400);
      return;
    }
    if (k === 'golden') {
      const glintRaw = rawBurstCount(20, 10, 4);
      vfxPool.spawnEffect({
        dur: 0.86,
        onInit(ctx) {
          ctx.burstInstanced('glint', {
            origin: { x: wx, y: 0.85, z: wz },
            count: glintRaw,
            spreadRadius: 0.35,
            speedMin: 2.2,
            speedMax: 5.4,
            upMin: 2.4,
            upMax: 5.2,
            scaleMin: 0.20,
            scaleMax: 0.38,
            life: 0.78,
            drag: 1.9,
            gravity: 4.5,
            floorClamp: true,
            colorA: 0xffd23f,
            colorB: 0xffffff,
            hdr: reducedMotion ? 1.2 : 1.8,
          });
        },
      });
      sh.add({ type: SH.RING, x: wx, y: wz, z: 0.12, sx: 2.6, dur: 0.55, color: 0xffd23f, alpha: 0.95, prio: 1 });
      sh.add({ type: SH.RAYS, x: wx, y: wz, z: 0.72, sx: 2.2, dur: 0.52, color: 0xffd23f, alpha: 0.95, prio: 1 });
      parts.burst(wx, 0.7, wz, 0xffd23f, 14, 3.2, 0.14, 0.52);
      light(wx, 1.5, wz, 0xffd23f, 14, 0.38);
      return;
    }
    if (k === 'herald' || k === 'siege_bot') {
      const hCol = k === 'herald' ? 0xff9800 : (team === 'blue' ? 0x39c2ff : 0xff5e5e);
      const scrapRaw = rawBurstCount(18, 10, 4);
      vfxPool.spawnEffect({
        dur: 0.86,
        onInit(ctx) {
          ctx.burstInstanced('debris', {
            origin: { x: wx, y: 0.95, z: wz },
            count: scrapRaw,
            spreadRadius: 0.40,
            speedMin: 2.4,
            speedMax: 5.6,
            upMin: 2.2,
            upMax: 4.8,
            scaleMin: 0.16,
            scaleMax: 0.32,
            life: 0.76,
            drag: 1.7,
            gravity: 9.0,
            floorClamp: true,
            colorA: hCol,
            colorB: 0x38e8ff,
            hdr: reducedMotion ? 1.15 : 1.75,
          });
        },
      });
      sh.add({ type: SH.RING, x: wx, y: wz, z: 0.12, sx: k === 'herald' ? 3.0 : 2.3, dur: 0.56, color: hCol, alpha: 0.95, prio: 1 });
      sh.add({ type: SH.HEX, x: wx, y: wz, z: 0.14, sx: 1.9, dur: 0.46, color: 0x38e8ff, alpha: 0.88, prio: 1 });
      parts.burst(wx, 0.8, wz, hCol, scaleCount(16, 5), 3.4, 0.15, 0.52);
      light(wx, 1.6, wz, hCol, 15, 0.38);
      if (k === 'herald') addLocalTrauma(0.10, x, y, 1400);
      return;
    }
    if (k === 'siege' || k === 'big') {
      const accent = k === 'siege' ? 0xffb347 : 0xb084ff;
      const splatCol = k === 'big' ? 0xb084ff : (team === 'blue' ? 0x39c2ff : team === 'red' ? 0xff5a6e : 0x5fe36a);
      sh.add({ type: SH.RING, x: wx, y: wz, z: 0.10, sx: 1.45, dur: 0.38, color: accent, alpha: 0.9, prio: 0 });
      sh.add({ type: SH.BLOT, x: wx, y: wz, z: 0.08, rot: rnd(6.283), sx: 1.15, dur: 0.52, color: splatCol, alpha: 0.82, prio: 0 });
      sh.add({ type: SH.RAYS, x: wx, y: wz, z: 0.62, rot: rnd(3.14), sx: 1.35, dur: 0.36, color: accent, alpha: 0.88, prio: 0 });
      for (let i = 0, n = scaleCount(12, 4); i < n; i++) {
        const a = rnd(6.283), sp = rnd(1.4, 3.1);
        parts.puff(wx, 0.45, wz, Math.cos(a) * sp, rnd(1.2, 2.7), Math.sin(a) * sp, rnd(0.32, 0.48), 0.13, mix(accent, splatCol), 0.95, -6, 1.2);
      }
      return;
    }
    // Regular minions & small/medium/bestiary bugs: ZERO vfxPool consumption.
    const isNeutralBug = team === 'neutral' || !team || k.startsWith('bug') || k === 'small' || k === 'medium';
    const splatCol = isNeutralBug ? 0x5fe36a : (team === 'blue' ? 0x39c2ff : 0xff5a6e);
    sh.add({ type: SH.BLOT, x: wx, y: wz, z: 0.07, rot: rnd(6.283), sx: 0.78, dur: 0.45, color: splatCol, alpha: 0.80, prio: 0 });
    for (let i = 0, n = scaleCount(6, 2); i < n; i++) {
      const a = rnd(6.283), sp = rnd(1.2, 2.2);
      parts.puff(wx, 0.38, wz, Math.cos(a) * sp, rnd(0.8, 2.0), Math.sin(a) * sp, 0.34, 0.11, splatCol, 0.92, -6, 1.2);
    }
  }

  // -- Server-Rack Tower & Production Core Collapse Cascades --
  const structAliveSeen = new Map();
  let coreCollapseFired = false;

  function triggerTowerCollapse(simX, simY, team) {
    if (disposed || !fin(simX, simY)) return;
    if (!isNearCamSim(simX, simY, TOWER_COLLAPSE_CULL_DIST)) return;
    const wx = simX * S, wz = simY * S;
    const teamCol = team === 'blue' ? 0x39c2ff : 0xff5a6e;
    battlefield.spawnScorch(simX, simY, 2.65, teamCol, 2);

    // Beat 1 (0.00-0.12 s): Rack overload flash + 1-2 fractal electrical arcs (high/med).
    sh.add({ type: SH.FLASH, x: wx, y: wz, z: 2.6, sx: 1.8, dur: 0.22, color: 0xffffff, alpha: 0.98, prio: 1 });
    // Beat 2 (0.12-0.65 s): Dual ground shockwaves.
    sh.add({ type: SH.RING, x: wx, y: wz, z: 0.12, sx: 2.8, dur: 0.52, delay: 0.12, color: teamCol, alpha: 0.95, prio: 1 });
    sh.add({ type: SH.RING, x: wx, y: wz, z: 0.14, sx: 2.0, dur: 0.48, delay: 0.19, color: 0xff8c32, alpha: 0.92, prio: 1 });

    const debrisRaw = rawBurstCount(18, 10, 4);
    const arcCount = isLite ? 0 : (isMed ? 1 : 2);
    const h = vfxPool.spawnEffect({
      dur: 1.15,
      onInit(ctx) {
        const d = ctx.data;
        d.beat2Done = false;
        d.arc0 = arcCount >= 1 ? ctx.lightning({ outer: '#083a54', mid: '#39e8ff', hot: '#ffffff', scrollSpeed: 5.5, hdrBoost: 2.1 }) : null;
        d.arc1 = arcCount >= 2 ? ctx.lightning({ outer: '#522806', mid: '#ffc842', hot: '#fff6d8', scrollSpeed: 6.0, hdrBoost: 2.0 }) : null;
        const a0 = ctx.rng() * 6.283;
        d.ax0 = wx + Math.cos(a0) * 1.85;
        d.az0 = wz + Math.sin(a0) * 1.85;
        const a1 = a0 + 2.4 + ctx.rng() * 1.4;
        d.ax1 = wx + Math.cos(a1) * 1.75;
        d.az1 = wz + Math.sin(a1) * 1.75;
        ctx.burstInstanced('debris', {
          origin: { x: wx, y: 1.65, z: wz },
          count: debrisRaw,
          delay: 0.12,
          spreadRadius: 0.55,
          speedMin: 2.4,
          speedMax: 5.8,
          upMin: 2.8,
          upMax: 6.2,
          scaleMin: 0.22,
          scaleMax: 0.44,
          life: 0.95,
          drag: 1.5,
          gravity: 10.5,
          floorClamp: true,
          colorA: 0xb87344,
          colorB: 0x262d3c,
          hdr: reducedMotion ? 1.1 : 1.45,
        });
      },
      onUpdate(t, _dt, _beats, ctx) {
        const d = ctx.data;
        if (d.arc0 || d.arc1) {
          if (t < 0.26) {
            const op = t < 0.14 ? 1.0 : Math.max(0, 1 - (t - 0.14) / 0.12);
            const stepSeed = (t * 24) | 0;
            _arcStart.set(wx, 2.8, wz);
            if (d.arc0) {
              _arcEnd.set(d.ax0, 0.12, d.az0);
              d.arc0.update(_arcStart, _arcEnd, { seed: stepSeed * 13 + 7, jitter: 0.42, widthStart: 0.16, widthEnd: 0.05 });
              d.arc0.setOpacity(op);
              d.arc0.setTime(t);
            }
            if (d.arc1) {
              _arcEnd.set(d.ax1, 0.12, d.az1);
              d.arc1.update(_arcStart, _arcEnd, { seed: stepSeed * 19 + 31, jitter: 0.45, widthStart: 0.15, widthEnd: 0.05 });
              d.arc1.setOpacity(op);
              d.arc1.setTime(t);
            }
          } else {
            if (d.arc0) d.arc0.setVisible(false);
            if (d.arc1) d.arc1.setVisible(false);
          }
        }
        if (!d.beat2Done && t >= 0.12) {
          d.beat2Done = true;
          parts.burst(wx, 1.4, wz, 0xff9e3d, 22, 4.2, 0.16, 0.65);
          light(wx, 2.2, wz, 0xff8c32, 18, 0.45);
          addLocalTrauma(0.18, simX, simY, 1400);
          triggerHitstop(48, simX, simY, 1650);
        }
      },
    });
    if (!h) {
      parts.burst(wx, 1.4, wz, 0xff9e3d, 22, 4.2, 0.16, 0.65);
      light(wx, 2.2, wz, 0xff8c32, 18, 0.45);
      addLocalTrauma(0.18, simX, simY, 1400);
      triggerHitstop(48, simX, simY, 1650);
    }
  }

  function triggerCoreCollapse(simX, simY, winner) {
    if (disposed || coreCollapseFired || !fin(simX, simY)) return false;
    coreCollapseFired = true;
    const wx = simX * S, wz = simY * S;
    const winCol = winner === 'blue' ? 0x39c2ff : (winner === 'red' ? 0xff5a6e : 0xffd23f);
    battlefield.spawnScorch(simX, simY, 4.20, winCol, 2);
    const winHex = winner === 'blue' ? '#39c2ff' : (winner === 'red' ? '#ff5a6e' : '#ffd23f');

    const camApi = getCamApi();
    if (camApi && typeof camApi.focusEvent === 'function') {
      camApi.focusEvent(simX, simY, { zoom: 14.5, dur: 3.0 });
    }

    const debrisRaw = rawBurstCount(28, 14, 8);
    const shardRaw = isLite ? 0 : rawBurstCount(20, 10, 4);
    const glintRaw = isLite ? 0 : rawBurstCount(24, 14, 6);

    vfxPool.spawnEffect({
      dur: 2.25,
      onInit(ctx) {
        const d = ctx.data;
        d.b1Step = 0;
        d.climaxDone = false;
        d.b4Step = 0;
        d.hazeAcc = 0;
        d.implodeRing = null;
        if (!isLite) {
          d.arc0 = ctx.lightning({ outer: '#0a3a58', mid: winHex, hot: '#ffffff', scrollSpeed: 6.2, hdrBoost: 2.3 });
          d.arc1 = ctx.lightning({ outer: '#522806', mid: '#ffd23f', hot: '#ffffff', scrollSpeed: 6.5, hdrBoost: 2.2 });
          d.arc2 = ctx.lightning({ outer: '#0a3a58', mid: '#39e8ff', hot: '#ffffff', scrollSpeed: 5.8, hdrBoost: 2.2 });
          d.dome = ctx.mesh('dome', 'energyDome', {
            base: '#161026', rim: winHex, hot: '#ffd23f',
            fresnelPower: 1.8, contactWidth: 0.85, hdrBoost: reducedMotion ? 1.25 : 2.2, additive: true,
          });
          if (d.dome) d.dome.setVisible(false);
          d.haze = ctx.mesh('smoke', 'plane', { shadow: '#1a2030', lit: '#5b6d86', softRange: 0.9 });
          if (d.haze) d.haze.setVisible(false);
          if (glintRaw > 0) {
            ctx.swarmInstanced('glint', {
              mode: 'suction',
              origin: { x: wx, y: 2.4, z: wz },
              count: glintRaw,
              delay: 0.40,
              life: 0.16,
              radius: 3.4,
              height: 1.6,
              speed: 4.5,
              scaleMin: 0.16,
              scaleMax: 0.32,
              colorA: '#ffffff',
              colorB: winHex,
              hdr: reducedMotion ? 1.3 : 2.2,
            });
          }
        }
        ctx.burstInstanced('debris', {
          origin: { x: wx, y: 1.85, z: wz },
          count: debrisRaw,
          delay: 0.56,
          spreadRadius: 0.75,
          speedMin: 3.2,
          speedMax: 8.5,
          upMin: 3.8,
          upMax: 8.2,
          scaleMin: 0.25,
          scaleMax: 0.52,
          life: 1.15,
          drag: 1.4,
          gravity: 11.0,
          floorClamp: true,
          colorA: 0xff9e3d,
          colorB: 0x262d3c,
          hdr: reducedMotion ? 1.15 : 1.6,
        });
        if (shardRaw > 0) {
          ctx.burstInstanced('shard', {
            origin: { x: wx, y: 2.2, z: wz },
            count: shardRaw,
            delay: 0.56,
            spreadRadius: 0.65,
            speedMin: 4.0,
            speedMax: 9.5,
            upMin: 3.0,
            upMax: 7.5,
            scaleMin: 0.22,
            scaleMax: 0.44,
            life: 0.95,
            drag: 1.6,
            gravity: 9.0,
            floorClamp: true,
            colorA: '#ffd23f',
            colorB: winHex,
            hdr: reducedMotion ? 1.3 : 2.2,
          });
        }
      },
      onUpdate(t, dt, _beats, ctx) {
        const d = ctx.data;
        // Beat 1 (0.00-0.40 s): 3 staggered overload flashes + 3 fractal lightning arcs.
        if (d.b1Step < 3) {
          const triggerT = d.b1Step * 0.14;
          if (t >= triggerT) {
            const idx = d.b1Step++;
            const ang = idx * 2.094 + 0.3;
            const fx = wx + Math.cos(ang) * 0.55;
            const fz = wz + Math.sin(ang) * 0.55;
            sh.add({ type: SH.FLASH, x: fx, y: fz, z: 2.0 + idx * 0.35, sx: 1.7 + idx * 0.35, dur: 0.26, color: 0xffffff, alpha: 0.96, prio: 1 });
            parts.burst(fx, 1.9, fz, 0xffd23f, 12, 3.4, 0.14, 0.38);
            light(fx, 2.5, fz, winCol, 16, 0.18);
          }
        }
        if (d.arc0 || d.arc1 || d.arc2) {
          if (t < 0.44) {
            const op = t < 0.34 ? 1.0 : Math.max(0, 1 - (t - 0.34) / 0.10);
            const stepSeed = (t * 24) | 0;
            _arcStart.set(wx, 3.1, wz);
            if (d.arc0) {
              const ang0 = t * 1.4;
              _arcEnd.set(wx + Math.cos(ang0) * 2.2, 0.18, wz + Math.sin(ang0) * 2.2);
              d.arc0.update(_arcStart, _arcEnd, { seed: stepSeed * 17 + 7, jitter: 0.52, widthStart: 0.20, widthEnd: 0.06 });
              d.arc0.setOpacity(op);
              d.arc0.setTime(t);
            }
            if (d.arc1) {
              const ang1 = 2.094 + t * 1.4;
              _arcEnd.set(wx + Math.cos(ang1) * 2.2, 0.18, wz + Math.sin(ang1) * 2.2);
              d.arc1.update(_arcStart, _arcEnd, { seed: stepSeed * 17 + 48, jitter: 0.52, widthStart: 0.20, widthEnd: 0.06 });
              d.arc1.setOpacity(op);
              d.arc1.setTime(t);
            }
            if (d.arc2) {
              const ang2 = 4.188 + t * 1.4;
              _arcEnd.set(wx + Math.cos(ang2) * 2.2, 0.18, wz + Math.sin(ang2) * 2.2);
              d.arc2.update(_arcStart, _arcEnd, { seed: stepSeed * 17 + 89, jitter: 0.52, widthStart: 0.20, widthEnd: 0.06 });
              d.arc2.setOpacity(op);
              d.arc2.setTime(t);
            }
          } else {
            if (d.arc0) d.arc0.setVisible(false);
            if (d.arc1) d.arc1.setVisible(false);
            if (d.arc2) d.arc2.setVisible(false);
          }
        }

        // Beat 2 (0.40-0.56 s): 160 ms implosion contrast hold (contracting ring on all tiers, suction glints on high/med).
        if (t >= 0.40 && t < 0.56) {
          const u = (t - 0.40) / 0.16;
          const r = 1.8 - 1.4 * u;
          if (!d.implodeRing || !d.implodeRing.live) {
            d.implodeRing = sh.add({ type: SH.RING, x: wx, y: wz, z: 0.14, sx: r, sz: r, dur: 0, color: winCol, alpha: 0.92, prio: 1 });
          }
          if (d.implodeRing) {
            d.implodeRing.sx = r;
            d.implodeRing.sz = r;
            d.implodeRing.a = 0.75 + 0.25 * u;
          }
        } else if (d.implodeRing) {
          sh.kill(d.implodeRing);
          d.implodeRing = null;
        }

        // Beat 3 (0.56-0.85 s): Main detonation climax.
        if (!d.climaxDone && t >= 0.56) {
          d.climaxDone = true;
          sh.add({ type: SH.RING, x: wx, y: wz, z: 0.14, sx: 4.8, dur: 0.72, color: winCol, alpha: 1.0, prio: 1 });
          sh.add({ type: SH.RING, x: wx, y: wz, z: 0.16, sx: 3.4, dur: 0.62, delay: 0.05, color: 0xffd23f, alpha: 0.95, prio: 1 });
          sh.add({ type: SH.RING, x: wx, y: wz, z: 0.18, sx: 2.2, dur: 0.52, delay: 0.10, color: 0xffffff, alpha: 0.95, prio: 1 });
          sh.add({ type: SH.FLASH, x: wx, y: wz, z: 1.8, sx: 3.6, dur: 0.36, color: 0xffffff, alpha: 1.0, prio: 1 });
          sh.add({ type: SH.RAYS, x: wx, y: wz, z: 1.2, sx: 4.2, dur: 0.55, color: 0xffd23f, alpha: 0.95, prio: 1 });
          parts.burst(wx, 1.8, wz, 0xffd23f, 32, 6.2, 0.20, 0.85);
          light(wx, 2.8, wz, 0xffd23f, 28, 0.60);

          if (!reducedMotion) {
            triggerHitstop(65, simX, simY, 0);
            if (typeof bloomPulse === 'function') bloomPulse(0.60, 0.36);
            if (impactController && typeof impactController.trigger === 'function') {
              _coreWorldPos.set(wx, 2.0, wz);
              _coreImpArg.camera = cameraRef || null;
              impactController.trigger(_coreImpArg);
            }
            const cApi = getCamApi();
            if (cApi) {
              if (typeof cApi.addTrauma === 'function') cApi.addTrauma(0.55);
              if (typeof cApi.pulseFov === 'function') cApi.pulseFov(2.4, 0.35);
            }
          }
        }
        if (d.dome) {
          if (t >= 0.56 && t < 1.08) {
            const u = (t - 0.56) / 0.52;
            const ease = 1 - (1 - u) * (1 - u);
            const sc = 0.6 + 5.2 * ease;
            d.dome.setVisible(true);
            d.dome.setPos(wx, 0.04, wz);
            d.dome.setScale(sc, sc * 0.78, sc);
            d.dome.setOpacity(Math.max(0, 1 - u * 1.15));
            d.dome.setDissolve(Math.max(0, (u - 0.22) / 0.78));
            d.dome.setTime(t);
          } else {
            d.dome.setVisible(false);
          }
        }

        // Beat 4 (0.85-1.55 s): 3 radial chain server ruptures at r = 1.6 u (0.90, 1.15, 1.40 s).
        if (d.b4Step < 3) {
          const ruptT = 0.90 + d.b4Step * 0.25;
          if (t >= ruptT) {
            const idx = d.b4Step++;
            const ang = 0.4 + idx * 2.1;
            const rx = wx + Math.cos(ang) * 1.6;
            const rz = wz + Math.sin(ang) * 1.6;
            sh.add({ type: SH.FLASH, x: rx, y: rz, z: 0.85, sx: isLite ? 1.1 : 1.5, dur: 0.28, color: 0xffb833, alpha: 0.95, prio: 1 });
            sh.add({ type: SH.RING, x: rx, y: rz, z: 0.14, sx: isLite ? 1.4 : 1.9, dur: 0.40, color: 0xff8c32, alpha: 0.9, prio: 1 });
            parts.burst(rx, 0.75, rz, 0xff9e3d, isLite ? 8 : 16, 3.6, 0.15, 0.55);
            if (!isLite) {
              light(rx, 1.4, rz, 0xff8c32, 12, 0.26);
              addLocalTrauma(0.08, rx / S, rz / S, 0);
            }
          }
        }

        // Beat 5 (1.55-2.20 s): Cooling aftermath reactor haze dissolving into rubble.
        if (t >= 1.55 && t <= 2.22) {
          const u = (t - 1.55) / 0.67;
          if (d.haze) {
            d.haze.setVisible(true);
            d.haze.setPos(wx, 0.7 + u * 1.4, wz);
            if (cameraRef) d.haze.mesh.quaternion.copy(cameraRef.quaternion);
            const hSc = 2.0 + u * 2.2;
            d.haze.setScale(hSc, hSc, 1);
            d.haze.setOpacity(Math.max(0, (1 - u) * 0.55));
            d.haze.setDissolve(u);
          }
          d.hazeAcc += dt;
          if (d.hazeAcc >= 0.08) {
            d.hazeAcc = 0;
            const a = rnd(6.283), r = rnd(0.25, 1.45);
            parts.puff(wx + Math.cos(a) * r, 0.45, wz + Math.sin(a) * r, 0, rnd(0.8, 1.6), 0, 0.55, 0.16, mix(0xff9e3d, winCol), (1 - u) * 0.75, 0.1, 0.5);
          }
        } else if (d.haze) {
          d.haze.setVisible(false);
        }
      },
      onDispose(ctx) {
        if (ctx && ctx.data && ctx.data.implodeRing) {
          sh.kill(ctx.data.implodeRing);
          ctx.data.implodeRing = null;
        }
      },
    });
    return true;
  }

  function stepStructures() {
    const st = source && source.state ? source.state() : null;
    if (!st) return;
    if (st.phase === 'lobby' || st.phase === 'select' || st.phase === 'loading') {
      if (structAliveSeen.size > 0) structAliveSeen.clear();
      coreCollapseFired = false;
      return;
    }
    if (st.structures && st.structures.forEach) {
      let allCoresAlive = true;
      let coreCount = 0;
      let deadCore = null;
      let loseCore = null;
      st.structures.forEach((s, key) => {
        if (!s) return;
        const id = s.id || key;
        const alive = s.alive !== false && (s.hp == null || s.hp > 0);
        const wasAlive = structAliveSeen.get(id);
        structAliveSeen.set(id, alive);
        if (s.kind === 'core') {
          coreCount += 1;
          if (!alive) { allCoresAlive = false; deadCore = s; }
          if (st.winner && s.team && s.team !== st.winner) loseCore = s;
        }
        if (wasAlive === true && !alive) {
          if (s.kind === 'core') {
            const win = st.winner || (s.team === 'blue' ? 'red' : 'blue');
            triggerCoreCollapse(s.x, s.y, win);
          } else {
            triggerTowerCollapse(s.x, s.y, s.team);
          }
        } else if (wasAlive === false && alive && s.kind === 'inhibitor' && fin(s.x, s.y)) {
          const wx = s.x * S, wz = s.y * S;
          const col = s.team === 'blue' ? 0x39c2ff : 0xff5a6e;
          sh.add({ type: SH.RING, x: wx, y: wz, z: 0.14, sx: 2.6, dur: 0.52, color: 0x38e8ff, alpha: 0.92, prio: 1 });
          sh.add({ type: SH.HEX, x: wx, y: wz, z: 0.16, sx: 1.9, dur: 0.44, color: col, alpha: 0.85, prio: 1 });
          parts.burst(wx, 0.9, wz, col, scaleCount(18, 6), 3.2, 0.16, 0.56);
          parts.burst(wx, 1.3, wz, 0x38e8ff, scaleCount(10, 4), 2.2, 0.12, 0.44);
          light(wx, 1.8, wz, 0x38e8ff, 14, 0.42);
        }
      });
      if (st.phase === 'playing' && coreCount > 0 && allCoresAlive && coreCollapseFired) {
        coreCollapseFired = false;
      }
      if (!coreCollapseFired && st.phase === 'ended' && st.winReason !== 'rollback') {
        const targetCore = deadCore || loseCore;
        if (targetCore && fin(targetCore.x, targetCore.y)) {
          const win = st.winner || (targetCore.team === 'blue' ? 'red' : 'blue');
          triggerCoreCollapse(targetCore.x, targetCore.y, win);
        }
      }
    }
  }

  // 0ms per-frame champion state-delta detection (HP/shield/silence/level-up/death/respawn + epic boss spawn arrival)
  // plus 10 Hz non-champion unit HP/death polling (strictly suppresses generic minion-on-minion damage spam).
  const hpSeen = new Map(), shieldSeen = new Map(), lvSeen = new Map(), deadSeen = new Map(), silSeen = new Map();
  const epicAliveSeen = new Set();
  const deadAfterDeadline = new Set();
  let epicInitDone = false;
  let hpAcc = 0;

  function stepStateDeltas() {
    const st = source.state();
    if (!st) return;
    if (st.phase === 'lobby' || st.phase === 'select' || st.phase === 'loading') {
      if (unitAliveSeen.size > 0) clearUnitSeen();
      epicAliveSeen.clear();
      epicInitDone = false;
      pendingKillAnnounces.length = 0;
      recentChampDeaths.length = 0;
      return;
    }
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    // Flush any pending kill-tier announce whose death wasn't on screen (fallback to killer pos)
    for (let i = pendingKillAnnounces.length - 1; i >= 0; i--) {
      const p = pendingKillAnnounces[i];
      if ((nowMs - p.ts) >= 220) {
        pendingKillAnnounces.splice(i, 1);
        const kp = p.ann.killerId != null ? pos(p.ann.killerId, _posScratchA) : null;
        if (kp) spawnKillTierEscalation(p.ann, kp.x, kp.y);
      }
    }
    // 1. Per-frame 0ms Champion deltas (damage/heal/shield, silence popup, level-up, death, respawn)
    if (st.champions && st.champions.forEach) {
      st.champions.forEach((e, key) => {
        if (!e || !fin(e.x, e.y, e.hp)) return;
        const id = e.id || key;
        const isLocal = id === source.localId;
        const near = isLocal || isNearCamSim(e.x, e.y);
        const wx = e.x * S, wz = e.y * S;

        // HP & Shield delta
        const prevHp = hpSeen.get(id);
        hpSeen.set(id, e.hp);
        const curShield = Number.isFinite(e.shield) ? e.shield : 0;
        const prevShield = shieldSeen.get(id);
        shieldSeen.set(id, curShield);

        if (prevHp !== undefined && near) {
          const d = prevHp - e.hp;
          const meta = lastDmgMeta.get(id);
          const freshMeta = meta && (nowMs - meta.ts) < 420 ? meta : null;
          const gy = sampleTerrainY(wx, wz);
          if (d >= 1 && d < 5000 && nowMs >= (critSuppressUntil.get(id) || 0)) {
            const dType = freshMeta ? freshMeta.dmgType : 'physical';
            const dCol = DMG_TYPE_COLOR[dType] || '#ff9234';
            const prio = (isLocal || (freshMeta && freshMeta.byLocal)) ? 3 : 2;
            floatNumber(wx, wz, gy + (isLocal ? 1.95 : 1.75), String(Math.round(d)), dCol, { prio, targetId: id });
          } else if (d <= -18) {
            floatNumber(wx, wz, gy + 1.95, '+' + Math.round(-d), '#52e07a', { prio: isLocal ? 3 : 2, targetId: id });
          }
        }
        if (prevShield !== undefined && near) {
          const sd = curShield - prevShield;
          if (sd >= 35) {
            const gy = sampleTerrainY(wx, wz);
            floatNumber(wx, wz, gy + 1.85, '+' + Math.round(sd), '#7dd3fc', { prio: isLocal ? 3 : 2, targetId: id });
          } else if (sd <= -25 && prevHp !== undefined && (prevHp - e.hp) < 1) {
            // Shield absorbed incoming hit cleanly
            const gy = sampleTerrainY(wx, wz);
            floatNumber(wx, wz, gy + 1.85, '(' + Math.round(-sd) + ')', '#7dd3fc', { prio: isLocal ? 3 : 2, targetId: id });
          }
        }

        // Silenced status popup edge detection
        const isSil = hasBuffTag(e.buffs, 'silenced');
        const prevSil = silSeen.get(id);
        silSeen.set(id, isSil);
        if (prevSil === false && isSil && !e.dead && near) {
          emitCcPopup(id, 'silenced', e.x, e.y);
        }

        // 0ms Level-Up
        const curLv = e.level || 1, prevLv = lvSeen.get(id);
        lvSeen.set(id, curLv);
        if (prevLv !== undefined && curLv > prevLv && near) {
          spawnLevelUpVfx(e);
        }

        // 0ms Death & Respawn
        const curDead = !!e.dead, prevDead = deadSeen.get(id);
        deadSeen.set(id, curDead);
        if (prevDead === false && curDead) {
          if (near) spawnChampDeathVfx(e);
          // Mark death for team Deadline buff tracking if active
          if (e.team === 'blue' && st.buffBlue === 'deadline') deadAfterDeadline.add(id);
          else if (e.team === 'red' && st.buffRed === 'deadline') deadAfterDeadline.add(id);
        } else if (prevDead === true && !curDead && near) {
          const gy = sampleTerrainY(wx, wz);
          ringAt(e.x, e.y, 0x39e8ff, 2.4, 0.75, 1);
          sh.add({ type: SH.RING, x: wx, y: wz, z: 0.14, sx: 1.6, dur: 0.6, delay: 0.1, color: 0xffd23f, alpha: 0.9, prio: 1 });
          sh.add({ type: SH.RAYS, x: wx, y: wz, z: 1.0, sx: 2.1, dur: 0.7, color: 0x39e8ff, prio: 1 });
          for (let i = 0, n = scaleCount(16, 5); i < n; i++) {
            const a = rnd(6.283), r = rnd(0.15, 0.6);
            parts.puff(wx + Math.cos(a) * r, gy + 0.2, wz + Math.sin(a) * r, Math.cos(a) * 0.6, rnd(1.4, 2.8), Math.sin(a) * 0.6, rnd(0.55, 0.9), 0.14, mix(0x39e8ff, 0xffd23f), 1, 0, 0.4);
          }
        }
      });
    }

    // 2. Per-frame 0ms Epic Boss spawn arrival detection (THE DEADLINE & CEO's Golden Bug)
    if (st.units && st.units.forEach) {
      let seenDeadline = false;
      let seenGolden = false;
      st.units.forEach((u, key) => {
        if (!u || (u.kind !== 'deadline' && u.kind !== 'golden')) return;
        const alive = u.alive !== false && (u.hp == null || u.hp > 0);
        if (!alive) return;
        const uid = u.id || key;
        if (u.kind === 'deadline') seenDeadline = true;
        else seenGolden = true;
        if (!epicAliveSeen.has(uid)) {
          epicAliveSeen.add(uid);
          if (epicInitDone && st.phase === 'playing') spawnEpicArrivalVfx(u);
        }
      });
      if (!seenDeadline || !seenGolden) {
        // Prune dead epic IDs so respawns trigger arrival bursts again
        for (const uid of [...epicAliveSeen]) {
          const u = st.units.get ? st.units.get(uid) : null;
          if (!u || u.alive === false || (u.hp != null && u.hp <= 0)) epicAliveSeen.delete(uid);
        }
      }
      epicInitDone = true;
    }
  }

  function pollHp(dt) {
    hpAcc += dt; if (hpAcc < 0.1) return; hpAcc = 0;
    const st = source.state(); if (!st) return;
    preloadFromState(st);
    if (st.phase === 'lobby' || st.phase === 'select' || st.phase === 'loading') {
      if (unitAliveSeen.size > 0) clearUnitSeen();
      return;
    }
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    unitSeenIds.clear();
    if (st.units && st.units.forEach) {
      st.units.forEach((u, key) => {
        if (!u || !fin(u.x, u.y)) return;
        const id = u.id || key;
        const k = u.kind || '';
        // Non-champion damage popups: ONLY show local-player hits or champion hits on epic bosses (NEVER minion-on-minion ticks)
        if (fin(u.hp)) {
          const prevHp = hpSeen.get(id);
          hpSeen.set(id, u.hp);
          if (prevHp !== undefined && isNearCamSim(u.x, u.y)) {
            const d = prevHp - u.hp;
            if (d >= 1 && d < 5000 && nowMs >= (critSuppressUntil.get(id) || 0)) {
              const meta = lastDmgMeta.get(id);
              const fresh = meta && (nowMs - meta.ts) < 420 ? meta : null;
              const isEpic = k === 'deadline' || k === 'golden' || k === 'herald';
              if (fresh && (fresh.byLocal || (fresh.byChamp && isEpic))) {
                const wx = u.x * S, wz = u.y * S;
                const gy = sampleTerrainY(wx, wz);
                const dCol = DMG_TYPE_COLOR[fresh.dmgType] || '#ff9234';
                floatNumber(wx, wz, gy + 1.55, String(Math.round(d)), dCol, { prio: fresh.byLocal ? 1 : 1, targetId: id });
              }
            }
          }
        }
        if (SKIP_UNIT_DEATH_KINDS.has(k)) return;
        unitSeenIds.add(id);
        const alive = u.alive !== false && (u.hp == null || u.hp > 0);
        const prev = unitAliveSeen.get(id);
        if (alive) {
          if (prev) {
            prev.x = u.x; prev.y = u.y; prev.kind = k; prev.team = u.team || ''; prev.triggered = false;
          } else if (unitAliveSeen.size < 320) {
            unitAliveSeen.set(id, allocUnitEntry(u.x, u.y, k, u.team));
          }
        } else if (prev && !prev.triggered) {
          prev.triggered = true;
          spawnUnitDeathVfx(u.x, u.y, k || prev.kind, u.team || prev.team);
        }
      });
    }

    for (const [id, prev] of unitAliveSeen) {
      if (!unitSeenIds.has(id)) {
        if (!prev.triggered && st.phase === 'playing') {
          spawnUnitDeathVfx(prev.x, prev.y, prev.kind, prev.team);
        }
        unitAliveSeen.delete(id);
        if (unitEntryFree.length < 160) unitEntryFree.push(prev);
      }
    }
    if (hpSeen.size > 400) hpSeen.clear();
  }
  function stepCC(dt) { // CC stars orbit the head: 3 particles per frame, no pooled objects
    for (let i = ccs.length - 1; i >= 0; i--) {
      const o = ccs[i]; o.left -= dt; const p = o.left > 0 ? pos(o.id, _posScratchA) : null; if (!p) { ccs[i] = ccs[ccs.length - 1]; ccs.pop(); continue; }
      const wx = p.x * S, wz = p.y * S, gy = sampleTerrainY(wx, wz);
      o.ph += dt * 7; for (let k = 0; k < 3; k++) { const a = o.ph + k * 2.094; parts.puff(wx + Math.cos(a) * 0.42, gy + 2.0 + Math.sin(a * 2) * 0.05, wz + Math.sin(a) * 0.42, 0, 0, 0, 0.09, 0.3, o.col, 1, 0, 0); }
    }
  }

  // 'atk' array: {f,t,r?} basic attacks — distinct programmer-themed VFX per champion (all 18) & every non-champion unit type
  function champMeleeSwing(swing, fx, fz, tx, tz, ang, col, c2, st) {
    const mx = (fx + tx) * 0.5, mz = (fz + tz) * 0.5, tx0 = tx - Math.cos(ang) * 0.18, tz0 = tz - Math.sin(ang) * 0.18;
    switch (swing) {
      case 'xcut': // Zero: violet X-cut twin daggers + bloodSlash
        sh.add({ type: SH.STREAK, x: tx, y: tz, z: 0.72, rot: ang + 0.68, sx: 0.72, sz: 0.18, dur: 0.2, color: col, prio: 0 });
        sh.add({ type: SH.STREAK, x: tx, y: tz, z: 0.74, rot: ang - 0.68, sx: 0.72, sz: 0.18, dur: 0.2, color: 0xff5fa3, prio: 0 });
        break;
      case 'cleave': // Stack: wide emerald arc cleave + impactLeaf
        sh.add({ type: SH.CHEVRON, x: mx, y: mz, z: 0.65, rot: ang, sx: 0.78, sz: 0.95, dur: 0.22, color: col, prio: 0 });
        sh.add({ type: SH.STREAK, x: tx0, y: tz0, z: 0.68, rot: ang + 1.15, sx: 0.65, sz: 0.24, dur: 0.18, color: c2, alpha: 0.85, prio: 0 });
        break;
      case 'slam': // Brick: heavy firewall hex shield slam + impactGold
        sh.add({ type: SH.HEX, x: tx, y: tz, z: 0.14, rot: ang, sx: 0.85, dur: 0.26, color: c2, prio: 0 });
        sh.add({ type: SH.RING, x: tx, y: tz, z: 0.1, sx: 0.95, dur: 0.24, color: col, alpha: 0.8, prio: 0 });
        break;
      case 'sweep': // Mop: wide cyan water sweep + impactWater
        sh.add({ type: SH.CHEVRON, x: mx, y: mz, z: 0.55, rot: ang, sx: 0.72, sz: 0.9, dur: 0.22, color: 0x39c2ff, prio: 0 });
        sh.add({ type: SH.STREAK, x: tx0, y: tz0, z: 0.6, rot: ang + 1.0, sx: 0.62, sz: 0.22, dur: 0.18, color: 0xffffff, alpha: 0.8, prio: 0 });
        break;
      case 'chevron': // Rush: orange express chevron swipe + burstOrange
        sh.add({ type: SH.CHEVRON, x: mx, y: mz, z: 0.68, rot: ang, sx: 0.68, sz: 0.68, dur: 0.18, color: col, prio: 0 });
        sh.add({ type: SH.STREAK, x: tx0, y: tz0, z: 0.7, rot: ang, sx: 0.7, sz: 0.16, dur: 0.16, color: 0xffffff, alpha: 0.85, prio: 0 });
        break;
      case 'laptop': // Patch: stance-colored code-bits + laptop/code-axe smash
        sh.add({ type: SH_BITS, x: tx, y: tz, z: 0.72, rot: ang, sx: 0.78, sz: 0.78, dur: 0.24, color: col, prio: 0 });
        sh.add({ type: SH.STREAK, x: mx, y: mz, z: 0.68, rot: ang + 0.35, sx: 0.72, sz: 0.22, dur: 0.18, color: 0xffffff, alpha: 0.85, prio: 0 });
        break;
      case 'jab': // Sprint: golden starburst jab + sparkGold
        sh.add({ type: SH.RAYS, x: tx, y: tz, z: 0.72, rot: ang, sx: 0.78, dur: 0.22, color: 0xffd23f, prio: 0 });
        sh.add({ type: SH.STREAK, x: mx, y: mz, z: 0.7, rot: ang, sx: 0.76, sz: 0.15, dur: 0.16, color: c2, prio: 0 });
        break;
      case 'sonar': // Pager: crimson alert sonar ring whack + burstBlood
        sh.add({ type: SH.RING, x: tx, y: tz, z: 0.14, sx: 0.95, dur: 0.26, color: col, prio: 0 });
        sh.add({ type: SH.FLASH, x: tx, y: tz, z: 0.72, sx: 0.62, dur: 0.18, color: 0xffffff, alpha: 0.85, prio: 0 });
        break;
      default:
        sh.add({ type: SH.STREAK, x: tx0, y: tz0, z: 0.7, rot: ang + rnd(-0.4, 0.4), sx: 0.6, sz: 0.2, dur: 0.18, color: col, prio: 0 });
    }
    if (st.hitFb) spr.play(st.hitFb, tx, tz, { size: st.hitSz || 1.2, dur: 0.26, color: st.hitCol !== null && st.hitCol !== undefined ? st.hitCol : col, z: 0.72, rot: ang });
    if (!isLite) pburst(tx, 0.65, tz, col, { c2, g: -2, v: 0.8, up: 0.8, sz: 0.75 }, 3, 1.8, 0.09, 0.28);
  }

  const towerHeatMap = new Map(); // towerId -> { tid, stacks, ts }

  function onAtk(arr) {
    if (disposed || !Array.isArray(arr)) return;
    const localId = source.localId;
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    for (const a of arr) {
      if (!a) continue; const f = ent(a.f), t = ent(a.t); if (!f || !t || !fin(f.x, f.y, t.x, t.y)) continue;
      // Track damage attribution for color-coded combat numbers & minion-spam suppression
      recordDmgMeta(a.t, !!f.champ, localId != null && a.f === localId, 'physical');
      const isLocalAtk = localId != null && (a.f === localId || a.t === localId);
      const minD = Math.min(distToCamSim(f.x, f.y), distToCamSim(t.x, t.y));
      if (!isLocalAtk && minD > VFX_CULL_DIST) continue;
      _fxScope.local = isLocalAtk;
      _fxScope.ult = false;
      _fxScope.dist = minD;
      _fxScope.near = true;
      _fxScope.x = t.x;
      _fxScope.y = t.y;
      _fxScope.relation = relationOf(a.f, f.team);
      const fx = f.x * S, fz = f.y * S, tx = t.x * S, tz = t.y * S;
      const dx0 = t.x - f.x, dy0 = t.y - f.y, dist = Math.hypot(dx0, dy0) || 1, dx = dx0 / dist, dy = dy0 / dist, ang = Math.atan2(dy0, dx0);
      const def = f.champ ? CHAMPIONS[f.champ] : null, st = f.champ ? ATK_STYLE[f.champ] : null;
      // ── 0. Upgraded AAA Champion Basic Attacks (from skills/<id>.js atk handler) ──
      // fromPos: world Vector3 (attacker weapon_tip socket); toPos / hitPos: world Vector3 (target chest socket)
      const champAtk = f.champ ? resolveSkill(f.champ, 'atk') : null;
      if (f.champ && !a.r && !(champAtk && champAtk.upgraded && champAtk.hasWeaponTrail === true)) {
        const meleeStance = (f.champ === 'dev' || f.champ === 'cleaner') && f.buffs ? (parseKitTags(f.buffs).stance || '') : '';
        battlefield.onMeleeAttack(a.f, f.champ, meleeStance, false, t.x, t.y);
      }
      if (champAtk && champAtk.upgraded) {
        kit.socketPos(a.f, 'weapon_tip', _atkFrom);
        kit.socketPos(a.t, 'chest', _atkTo);
        let fireRes;
        if (typeof champAtk.fire === 'function') {
          try { fireRes = champAtk.fire(kit, a, _atkFrom, _atkTo); } catch (_) { /* atk fire bug must never break fx */ }
        }
        if (typeof champAtk.hit === 'function' && fireRes !== false) {
          if (a.r) {
            const spd = champAtk.speed > 0 ? champAtk.speed : ((st && st.speed) || 1650);
            const dur = (typeof fireRes === 'number' && fireRes >= 0) ? fireRes : Math.min(1.5, Math.max(0.04, dist / spd));
            scheduleAtkHit(champAtk, a, f.champ, _atkTo, dur);
          } else {
            try { champAtk.hit(kit, a, _atkTo); } catch (_) { /* atk hit bug must never break fx */ }
          }
        }
        continue;
      }
      // ── 1. Legacy Champion Basic Attacks (unmigrated fallback) ──
      if (st) {
        const fl = FLAIR[f.champ] || FL0;
        const stance = (f.champ === 'dev' || f.champ === 'cleaner') && f.buffs ? (parseKitTags(f.buffs).stance || '') : '';
        const col = (stance && STANCE_COL[stance]) || (def && Number.isFinite(def.color) ? def.color : 0x39c2ff);
        const c2 = f.champ === 'dev' && stance ? 0xffffff : fl.c2;
        if (a.r) {
          const hitCol = st.hitCol !== null && st.hitCol !== undefined ? st.hitCol : col;
          const attackerId = a.f, targetId = a.t, champId = f.champ;
          sh.add({ type: st.mz || SH.FLASH, x: fx + dx * 0.28, y: fz + dy * 0.28, z: 0.78, rot: ang, sx: 0.42, sz: 0.42, dur: 0.16, color: c2, alpha: 0.88, prio: 0 });
          bolt({
            x: f.x, y: f.y, dx, dy, speed: st.speed || 1600, range: dist, tx: a.t, color: col,
            size: st.size || 0.23, z: 0.82, small: true, fl,
            headType: st.head !== undefined ? st.head : fl.head, headCol: c2, headSz: 1.35,
            tailLen: st.tLen || 2.5, tailW: st.tW || 0.75, spin: st.spin !== undefined ? st.spin : 5, trail: !isLite,
            onEnd: (x, y) => {
              const wx = x * S, wz = y * S;
              sh.add({ type: st.hitSh || SH.FLASH, x: wx, y: wz, z: 0.65, rot: ang, sx: 0.58, dur: 0.18, color: hitCol, alpha: 0.8, prio: 0 });
              if (st.hitFb) spr.play(st.hitFb, wx, wz, { size: st.hitSz || 1.15, dur: 0.26, color: hitCol, z: 0.72, rot: ang });
              if (!isLite) pburst(wx, 0.65, wz, col, fl, 3, 1.6, 0.08, 0.25);
              playRangedImpactSfx(attackerId, champId, x, y, targetId);
            },
          });
        } else {
          champMeleeSwing(st.swing, fx, fz, tx, tz, ang, col, c2, st);
        }
        continue;
      }
      // ── 2. Non-champion units & structures ──
      const kind = f.kind || '', isBlue = f.team === 'blue';
      if (kind === 'tower' || kind === 'core') {
        const isCore = kind === 'core';
        // Track consecutive champion-hit heat escalation (scales bolt glow, size, and impact intensity)
        let heatStacks = 0;
        if (t.champ) {
          let th = towerHeatMap.get(a.f);
          if (!th) {
            if (towerHeatMap.size >= 24) towerHeatMap.clear();
            th = { tid: a.t, stacks: 0, ts: nowMs };
            towerHeatMap.set(a.f, th);
          } else if (th.tid === a.t && (nowMs - th.ts) < 4600) {
            th.stacks = Math.min(3, th.stacks + 1);
            th.ts = nowMs;
          } else {
            th.tid = a.t;
            th.stacks = 0;
            th.ts = nowMs;
          }
          heatStacks = th.stacks;
        } else {
          towerHeatMap.delete(a.f);
        }
        const heatMul = 1 + heatStacks * 0.18;
        const baseCol = isBlue ? 0x39c2ff : 0xff6b35;
        const col = heatStacks >= 2 ? (isBlue ? 0x80f0ff : 0xff3b1f) : (heatStacks === 1 ? (isBlue ? 0x5cd8ff : 0xff8533) : baseCol);
        const z0 = isCore ? 3.4 : 3.0;
        const targetGy = sampleTerrainY(tx, tz);
        const zEnd = targetGy + 0.85;
        sh.add({ type: SH.FLASH, x: fx, y: fz, z: z0, sx: (isCore ? 0.9 : 0.75) * heatMul, dur: 0.2, color: 0xffffff, alpha: 0.92, prio: 0 });
        sh.add({ type: SH.RING, x: fx, y: fz, z: z0, sx: (isCore ? 1.1 : 0.9) * heatMul, dur: 0.24, color: col, alpha: 0.88, prio: 0 });
        bolt({
          x: f.x, y: f.y, dx, dy, speed: 1450, range: dist, tx: a.t, color: col,
          size: (isCore ? 0.5 : 0.44) * heatMul, z: z0, zEnd, small: false, fl: { c2: heatStacks >= 2 ? 0xffe066 : 0xffffff, g: -1, v: 1, up: 0.8, sz: 1.1 * heatMul, head: SH.FLASH },
          headType: SH.FLASH, headCol: 0xffffff, headSz: 1.35 * heatMul, tailLen: 3.6, tailW: 1.0 * heatMul, trail: true,
          onEnd: (x, y) => {
            const wx = x * S, wz = y * S, gy = sampleTerrainY(wx, wz);
            sh.add({ type: SH.RING, x: wx, y: wz, z: 0.12, sx: (isCore ? 1.45 : 1.2) * heatMul, dur: 0.3, color: col, prio: 0 });
            sh.add({ type: SH.FLASH, x: wx, y: wz, z: 0.75, sx: 0.95 * heatMul, dur: 0.2, color: 0xffffff, alpha: 0.88, prio: 0 });
            spr.play(isBlue ? 'vfCharged' : 'fireball', wx, wz, { size: (isCore ? 1.55 : 1.35) * heatMul, dur: 0.3, color: col, z: gy + 0.8 });
            spr.play(isBlue ? 'burstBlue' : 'burstFire', wx, wz, { size: (isCore ? 1.7 : 1.45) * heatMul, dur: 0.32, color: col, ground: 1 });
            if (!isLite) light(wx, gy + 1.0, wz, col, 7 + heatStacks * 3, 0.24);
          },
        });
      } else if (kind === 'siege') {
        const col = isBlue ? 0x5cc8ff : 0xff7043;
        sh.add({ type: SH.FLASH, x: fx + dx * 0.32, y: fz + dy * 0.32, z: 0.65, sx: 0.45, dur: 0.16, color: 0xffd23f, alpha: 0.85, prio: 0 });
        bolt({
          x: f.x, y: f.y, dx, dy, speed: 1250, range: dist, tx: a.t, color: col,
          size: 0.33, z: 0.7, small: true, headType: SH.FLASH, headCol: 0xffd23f, headSz: 1.2, tailLen: 2.5, tailW: 1.0, trail: !isLite,
          onEnd: (x, y) => {
            const wx = x * S, wz = y * S;
            sh.add({ type: SH.RING, x: wx, y: wz, z: 0.1, sx: 0.95, dur: 0.24, color: 0xff9800, prio: 0 });
            spr.play('burstOrange', wx, wz, { size: 1.15, dur: 0.28, color: 0xffb347, z: 0.65, minor: true });
          },
        });
      } else if (kind === 'obj') { // Volt turret: fast cyan-amber laser bolt + turret muzzle SH.RAYS + vfCharged mini-zap
        sh.add({ type: SH.RAYS, x: fx + dx * 0.25, y: fz + dy * 0.25, z: 0.85, rot: ang, sx: 0.48, dur: 0.16, color: 0xffd23f, alpha: 0.9, prio: 0 });
        bolt({
          x: f.x, y: f.y, dx, dy, speed: 2050, range: dist, tx: a.t, color: 0x00e5ff,
          size: 0.21, z: 0.85, small: true, headType: SH.RAYS, headCol: 0xffd23f, headSz: 1.25, tailLen: 3.4, tailW: 0.58, spin: 12,
          onEnd: (x, y) => {
            const wx = x * S, wz = y * S;
            sh.add({ type: SH.RAYS, x: wx, y: wz, z: 0.7, sx: 0.52, dur: 0.16, color: 0x00e5ff, prio: 0 });
            spr.play('vfCharged', wx, wz, { size: 0.95, dur: 0.24, color: 0x00e5ff, z: 0.7, minor: true });
          },
        });
      } else if (kind === 'ranged') { // Ranged bug minion: plasma spit glob + waterDots micro-pop
        const col = isBlue ? 0x39c2ff : 0xff5a6e;
        bolt({
          x: f.x, y: f.y, dx, dy, speed: 1380, range: dist, tx: a.t, color: col,
          size: 0.18, z: 0.65, small: true, headType: SH.BLOT, headCol: col, headSz: 1.25, tailLen: 1.7, tailW: 0.9, spin: 3,
          onEnd: (x, y) => {
            const wx = x * S, wz = y * S;
            quietHit(x, y, col, 0.45);
            spr.play('waterDots', wx, wz, { size: 0.78, dur: 0.22, color: col, z: 0.6, minor: true });
          },
        });
      } else if (kind === 'melee') { // Melee bug minion: dual tiny pincer fang streaks
        const col = isBlue ? 0x39c2ff : 0xff5a6e, px = tx - dx * 0.16, pz = tz - dy * 0.16;
        sh.add({ type: SH_SHARD, x: px, y: pz, z: 0.55, rot: ang + 0.42, sx: 0.42, sz: 0.14, dur: 0.15, color: col, alpha: 0.85, prio: 0 });
        sh.add({ type: SH_SHARD, x: px, y: pz, z: 0.56, rot: ang - 0.42, sx: 0.42, sz: 0.14, dur: 0.15, color: 0xffffff, alpha: 0.75, prio: 0 });
      } else if (kind === 'small') { // Coffee Drone camp: cyan laser zap
        if (a.r) {
          bolt({ x: f.x, y: f.y, dx, dy, speed: 1950, range: dist, tx: a.t, color: 0x00e5ff, size: 0.18, z: 0.75, small: true, headType: SH.RAYS, headCol: 0x9be7ff, headSz: 1.1, tailLen: 3.0, tailW: 0.55, onEnd: (x, y) => sh.add({ type: SH.RAYS, x: x * S, y: y * S, z: 0.68, sx: 0.45, dur: 0.16, color: 0x00e5ff, prio: 0 }) });
        } else {
          sh.add({ type: SH.STREAK, x: (fx + tx) * 0.5, y: (fz + tz) * 0.5, z: 0.72, rot: ang, sx: Math.max(0.45, dist * S * 0.5), sz: 0.12, dur: 0.16, color: 0x00e5ff, prio: 0 });
          sh.add({ type: SH.RAYS, x: tx, y: tz, z: 0.7, sx: 0.48, dur: 0.16, color: 0x9be7ff, prio: 0 });
        }
      } else if (kind === 'medium') { // Shredder Bot camp: metallic saw SH.RAYS
        sh.add({ type: SH.RAYS, x: tx - dx * 0.15, y: tz - dy * 0.15, z: 0.66, rot: rnd(3), sx: 0.74, dur: 0.22, color: 0xd8e2ec, prio: 0 });
        sh.add({ type: SH.STREAK, x: tx, y: tz, z: 0.68, rot: ang + 0.5, sx: 0.58, sz: 0.16, dur: 0.18, color: 0xffb347, alpha: 0.85, prio: 0 });
      } else if (kind === 'big') { // Legacy Mainframe camp: purple SH.HEX data-slam
        sh.add({ type: SH.HEX, x: tx, y: tz, z: 0.14, rot: ang, sx: 0.95, dur: 0.28, color: 0xb084ff, prio: 0 });
        sh.add({ type: SH.RING, x: tx, y: tz, z: 0.1, sx: 1.05, dur: 0.26, color: 0x7c4dff, alpha: 0.8, prio: 0 });
        spr.play('ringPurple', tx, tz, { size: 1.25, dur: 0.28, color: 0xb084ff, ground: 1, minor: true });
      } else if (kind === 'golden') { // CEO's Golden Bug: gold sparkGold glint
        sh.add({ type: SH.RAYS, x: tx, y: tz, z: 0.72, rot: rnd(3), sx: 0.82, dur: 0.24, color: 0xffd23f, prio: 0 });
        spr.play('sparkGold', tx, tz, { size: 1.2, dur: 0.28, color: 0xffd23f, z: 0.72 });
      } else if (kind === 'herald' || kind === 'siege_bot') { // CI Runner / CI Siege Bot: heavy cyber-plow bash
        const hCol = kind === 'herald' ? 0xff9800 : (isBlue ? 0x39c2ff : 0xff5e5e);
        sh.add({ type: SH.CHEVRON, x: (fx + tx) * 0.5, y: (fz + tz) * 0.5, z: 0.65, rot: ang, sx: 1.05, sz: 1.15, dur: 0.24, color: hCol, prio: 0 });
        sh.add({ type: SH.RING, x: tx, y: tz, z: 0.12, sx: 1.25, dur: 0.28, color: 0xffb833, prio: 0 });
        if (!isLite) parts.burst(tx, 0.65, tz, hCol, 6, 2.4, 0.11, 0.32);
      } else if (kind === 'deadline') { // THE DEADLINE boss: crimson burstBlood + ringOrange clock slam
        sh.add({ type: SH.RING, x: tx, y: tz, z: 0.14, sx: 1.45, dur: 0.34, color: 0xff2e4c, prio: 0 });
        sh.add({ type: SH.RAYS, x: tx, y: tz, z: 0.75, rot: ang, sx: 1.2, dur: 0.28, color: 0xff8c42, prio: 0 });
        spr.play('burstBlood', tx, tz, { size: 1.55, dur: 0.32, color: 0xff2e4c, z: 0.8 });
        spr.play('ringOrange', tx, tz, { size: 1.75, dur: 0.34, color: 0xff7a1a, ground: 1 });
        addShake(0.03);
      } else {
        const col = isBlue ? 0x39c2ff : 0xff4d5e;
        if (a.r) bolt({ x: f.x, y: f.y, dx, dy, speed: 1500, range: dist, tx: a.t, color: col, size: 0.2, z: 0.8, small: true, onEnd: (x, y) => quietHit(x, y, col, 0.5) });
        else sh.add({ type: SH.STREAK, x: tx - dx * 0.2, y: tz - dy * 0.2, z: 0.7, rot: ang + rnd(-0.4, 0.4), sx: 0.55, sz: 0.2, dur: 0.18, color: col, prio: 0 });
      }
    }
  }
  function onGold(m) {
    if (disposed || !m || !fin(m.n, m.x, m.y)) return;
    const isLocal = m.id === source.localId;
    if (!isLocal && !isNearCamSim(m.x, m.y)) return;
    const wx = m.x * S, wz = m.y * S, gy = sampleTerrainY(wx, wz);
    floatNumber(wx, wz, gy + 1.45, '+' + Math.round(m.n), '#ffd452', { prio: isLocal ? 3 : 2, targetId: m.id });
    battlefield.onGoldCoin(m);
  }

  function clickMark(x, y, attackOrColor) {
    if (disposed || !fin(x, y)) return;
    const isCustomColor = typeof attackOrColor === 'number' && Number.isFinite(attackOrColor);
    const isAttack = isCustomColor ? (attackOrColor !== 0x7ed957) : !!attackOrColor;
    const col = isCustomColor ? attackOrColor : (isAttack ? 0xff4a4a : 0x7ed957);
    const wx = x * S, wz = y * S, gy = sampleTerrainY(wx, wz);
    sh.add({ type: SH.RING, x: wx, y: wz, z: 0.08, sx: isAttack ? 0.95 : 0.78, dur: 0.38, color: col, alpha: 0.95, prio: 1 });
    sh.add({ type: SH.FLASH, x: wx, y: wz, z: 0.12, sx: 0.38, dur: 0.18, color: col, alpha: 0.75, prio: 1 });
    if (isCustomColor && isAttack) {
      for (let i = 0; i < 4; i++) {
        const a = i * (Math.PI * 0.5) + Math.PI * 0.25;
        sh.add({ type: SH.CHEVRON, x: wx + Math.cos(a) * 0.42, y: wz + Math.sin(a) * 0.42, z: 0.10, rot: a + Math.PI, sx: 0.34, sz: 0.34, dur: 0.34, color: col, alpha: 0.9, prio: 1 });
      }
    }
    parts.burst(wx, gy + 0.16, wz, col, isAttack ? 7 : 5, 1.4, 0.09, 0.28);
  }

  // -- 5-Kind Pooled 3D Ping Beacons (vertical pillar + ground rings + crisp Canvas 2D vector glyph billboard) --
  const pingTexMap = new Map();
  let pingPillarGeo = null;
  let pingPillarTex = null;
  const pingBeacons = [];
  let pingBeaconCursor = 0;

  function getPingPillarTex() {
    if (pingPillarTex || typeof document === 'undefined') return pingPillarTex;
    const cv = document.createElement('canvas');
    cv.width = 4; cv.height = 64;
    const g = cv.getContext('2d');
    const grad = g.createLinearGradient(0, 0, 0, 64);
    grad.addColorStop(0.0, 'rgba(255,255,255,0.0)');
    grad.addColorStop(0.28, 'rgba(255,255,255,0.38)');
    grad.addColorStop(0.78, 'rgba(255,255,255,0.92)');
    grad.addColorStop(1.0, 'rgba(255,255,255,1.0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 4, 64);
    pingPillarTex = new THREE.CanvasTexture(cv);
    pingPillarTex.colorSpace = THREE.SRGBColorSpace;
    return pingPillarTex;
  }

  function getPingGlyphTex(kind) {
    let tex = pingTexMap.get(kind);
    if (tex || typeof document === 'undefined') return tex || null;
    const meta = PING_META[kind] || PING_META.default;
    const cv = document.createElement('canvas');
    cv.width = 128; cv.height = 128;
    const g = cv.getContext('2d');
    g.clearRect(0, 0, 128, 128);
    g.lineCap = 'round';
    g.lineJoin = 'round';

    // Dark translucent tactical badge backdrop for crisp readability over bright skills.
    g.beginPath();
    if (kind === 'danger') {
      g.moveTo(64, 14);
      g.lineTo(114, 106);
      g.lineTo(14, 106);
      g.closePath();
    } else {
      g.arc(64, 64, 48, 0, Math.PI * 2);
    }
    g.fillStyle = 'rgba(10, 16, 26, 0.80)';
    g.fill();
    g.lineWidth = 7;
    g.strokeStyle = meta.hex;
    g.stroke();

    // Pure vector strokes per ping kind (zero emojis, zero font dependency).
    g.strokeStyle = '#f8fafc';
    g.fillStyle = '#f8fafc';
    if (kind === 'danger') {
      g.lineWidth = 10;
      g.beginPath();
      g.moveTo(64, 42);
      g.lineTo(64, 74);
      g.stroke();
      g.beginPath();
      g.arc(64, 91, 6, 0, Math.PI * 2);
      g.fill();
    } else if (kind === 'missing') {
      g.lineWidth = 9;
      g.beginPath();
      g.arc(64, 48, 15, Math.PI * 1.05, Math.PI * 0.28, false);
      g.quadraticCurveTo(64, 66, 64, 74);
      g.stroke();
      g.beginPath();
      g.arc(64, 91, 5.5, 0, Math.PI * 2);
      g.fill();
    } else if (kind === 'omw') {
      g.lineWidth = 9;
      g.beginPath();
      g.moveTo(40, 42);
      g.lineTo(60, 64);
      g.lineTo(40, 86);
      g.moveTo(66, 42);
      g.lineTo(86, 64);
      g.lineTo(66, 86);
      g.stroke();
    } else if (kind === 'assist') {
      g.lineWidth = 11;
      g.beginPath();
      g.moveTo(64, 36);
      g.lineTo(64, 92);
      g.moveTo(36, 64);
      g.lineTo(92, 64);
      g.stroke();
    } else if (kind === 'vision') {
      // Tactical cyber-eye silhouette + bright iris core
      g.lineWidth = 8;
      g.beginPath();
      g.moveTo(28, 64);
      g.quadraticCurveTo(64, 32, 100, 64);
      g.quadraticCurveTo(64, 96, 28, 64);
      g.closePath();
      g.stroke();
      g.beginPath();
      g.arc(64, 64, 12, 0, Math.PI * 2);
      g.fill();
    } else if (kind === 'push') {
      // Forward lane-push spear + twin thrust chevrons
      g.lineWidth = 9;
      g.beginPath();
      g.moveTo(34, 64);
      g.lineTo(92, 64);
      g.moveTo(68, 40);
      g.lineTo(94, 64);
      g.lineTo(68, 88);
      g.moveTo(46, 46);
      g.lineTo(64, 64);
      g.lineTo(46, 82);
      g.stroke();
    } else {
      // 'default': concentric holographic ping ring + center dot
      g.lineWidth = 6;
      g.beginPath();
      g.arc(64, 64, 24, 0, Math.PI * 2);
      g.stroke();
      g.beginPath();
      g.arc(64, 64, 8, 0, Math.PI * 2);
      g.fill();
    }

    tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    pingTexMap.set(kind, tex);
    return tex;
  }

  function acquirePingBeacon() {
    for (let i = 0; i < pingBeacons.length; i++) {
      if (!pingBeacons[i].active) return pingBeacons[i];
    }
    if (pingBeacons.length < MAX_PING_BEACONS) {
      if (!pingPillarGeo) {
        pingPillarGeo = new THREE.CylinderGeometry(0.11, 0.24, 1, 12, 1, true);
        pingPillarGeo.translate(0, 0.5, 0);
      }
      const pMat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        map: getPingPillarTex(),
        transparent: true,
        opacity: 0.55,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
      });
      const pillar = new THREE.Mesh(pingPillarGeo, pMat);
      pillar.frustumCulled = false;
      pillar.renderOrder = 18;
      pillar.visible = false;
      root.add(pillar);

      const sMat = new THREE.SpriteMaterial({
        transparent: true,
        depthTest: false,
        toneMapped: false,
      });
      const sprite = new THREE.Sprite(sMat);
      sprite.renderOrder = 58;
      sprite.visible = false;
      root.add(sprite);

      const slot = { active: false, age: 0, dur: PING_LIFETIME, wx: 0, wz: 0, gy: 0, col: 0x38bdf8, midPulse: false, pillar, sprite };
      pingBeacons.push(slot);
      return slot;
    }
    // Ring-buffer reuse when all 8 concurrent beacons are active.
    const slot = pingBeacons[pingBeaconCursor % MAX_PING_BEACONS];
    pingBeaconCursor = (pingBeaconCursor + 1) % MAX_PING_BEACONS;
    return slot;
  }

  function stepPingBeacons(dt) {
    for (let i = 0; i < pingBeacons.length; i++) {
      const b = pingBeacons[i];
      if (!b.active) continue;
      b.age += dt;
      if (b.age >= b.dur) {
        b.active = false;
        b.pillar.visible = false;
        b.sprite.visible = false;
        continue;
      }
      const u = b.age / b.dur;
      const fadeIn = Math.min(1, b.age / 0.12);
      const fadeOut = u > 0.72 ? Math.max(0, 1 - (u - 0.72) / 0.28) : 1;
      const env = fadeIn * fadeOut;
      const gy = Number.isFinite(b.gy) ? b.gy : 0;
      if (reducedMotion) {
        b.pillar.scale.set(1.0, 2.35, 1.0);
        b.pillar.material.opacity = 0.50 * env;
        b.sprite.position.set(b.wx, gy + 2.65, b.wz);
        b.sprite.scale.set(1.05, 1.05, 1);
        b.sprite.material.opacity = 0.95 * env;
      } else {
        const pop = u < 0.12 ? (0.4 + 0.6 * (u / 0.12)) : 1.0;
        const pulse = 0.88 + 0.12 * Math.sin(b.age * 9.0);
        const h = 2.45 * pop * (0.94 + 0.08 * Math.sin(b.age * 6.5));
        b.pillar.scale.set(pulse, h, pulse);
        b.pillar.material.opacity = (0.48 + 0.14 * Math.sin(b.age * 9.0)) * env;
        const bob = Math.sin(b.age * 5.2) * 0.16;
        b.sprite.position.set(b.wx, gy + 2.65 + bob, b.wz);
        const spS = (1.0 + Math.max(0, 0.22 - b.age) * 1.4) * (0.96 + 0.06 * Math.sin(b.age * 8.0));
        b.sprite.scale.set(spS, spS, 1);
        b.sprite.material.opacity = env;
        if (!b.midPulse && b.age >= 0.95) {
          b.midPulse = true;
          sh.add({ type: SH.RING, x: b.wx, y: b.wz, z: 0.10, sx: 2.3, dur: 0.85, color: b.col, alpha: 0.72, prio: 1 });
        }
      }
    }
  }

  function disposePingBeacons() {
    for (let i = 0; i < pingBeacons.length; i++) {
      const b = pingBeacons[i];
      root.remove(b.pillar);
      root.remove(b.sprite);
      b.pillar.material.dispose();
      b.sprite.material.dispose();
    }
    pingBeacons.length = 0;
    if (pingPillarGeo) { pingPillarGeo.dispose(); pingPillarGeo = null; }
    if (pingPillarTex) { pingPillarTex.dispose(); pingPillarTex = null; }
    for (const tex of pingTexMap.values()) tex.dispose();
    pingTexMap.clear();
  }

  function pingWorld(x, y, kindOrEnemy) {
    if (disposed || !fin(x, y)) return;
    const kind = (typeof kindOrEnemy === 'string' && PING_META[kindOrEnemy])
      ? kindOrEnemy
      : (kindOrEnemy === true ? 'danger' : 'default');
    const meta = PING_META[kind];
    const col = meta.color;
    const wx = x * S, wz = y * S, gy = sampleTerrainY(wx, wz);

    const slot = acquirePingBeacon();
    slot.active = true;
    slot.age = 0;
    slot.dur = PING_LIFETIME;
    slot.wx = wx;
    slot.wz = wz;
    slot.gy = gy;
    slot.col = col;
    slot.midPulse = false;

    slot.pillar.position.set(wx, gy + 0.04, wz);
    slot.pillar.scale.set(1, 2.35, 1);
    slot.pillar.material.color.setHex(col);
    slot.pillar.material.opacity = 0.50;
    slot.pillar.visible = true;

    const glyphTex = getPingGlyphTex(kind);
    slot.sprite.material.map = glyphTex;
    slot.sprite.material.needsUpdate = true;
    slot.sprite.material.opacity = 0.95;
    slot.sprite.position.set(wx, gy + 2.65, wz);
    slot.sprite.scale.set(1.05, 1.05, 1);
    slot.sprite.visible = !!glyphTex;

    sh.add({ type: SH.RING, x: wx, y: wz, z: 0.10, sx: 2.1, dur: 0.85, color: col, alpha: 0.95, prio: 1 });
    if (!reducedMotion) {
      sh.add({ type: SH.RING, x: wx, y: wz, z: 0.11, sx: 2.9, dur: 0.95, delay: 0.22, color: col, alpha: 0.82, prio: 1 });
      sh.add({ type: meta.shape, x: wx, y: wz, z: 0.16, sx: 1.25, dur: 0.55, color: col, alpha: 0.85, prio: 1 });
    }
  }

  // -- Pooled 3D Floating Holographic Mastery Crest Billboards (Lv 1..7, cached Canvas2D vector textures) --
  const masteryTexMap = new Map();
  const masteryEmotes = [];
  let masteryCursor = 0;
  const _emotePos = new THREE.Vector3();

  function getMasteryCrestTex(level) {
    const lv = Math.max(1, Math.min(7, Math.floor(Number(level) || 1)));
    let tex = masteryTexMap.get(lv);
    if (tex || typeof document === 'undefined') return tex || null;
    const tier = MASTERY_TIERS[lv] || MASTERY_TIERS[1];
    const sz = 192;
    const cx = sz * 0.5;
    const cy = sz * 0.50;
    const cv = document.createElement('canvas');
    cv.width = sz;
    cv.height = sz;
    const g = cv.getContext('2d');
    g.clearRect(0, 0, sz, sz);
    g.lineCap = 'round';
    g.lineJoin = 'round';

    // 1. Holographic radial glow aura
    const aura = g.createRadialGradient(cx, cy, 12, cx, cy, 86);
    aura.addColorStop(0.0, tier.glow);
    aura.addColorStop(0.65, 'rgba(10, 18, 30, 0.18)');
    aura.addColorStop(1.0, 'rgba(10, 18, 30, 0.0)');
    g.fillStyle = aura;
    g.beginPath();
    g.arc(cx, cy, 86, 0, Math.PI * 2);
    g.fill();

    const rimGrad = g.createLinearGradient(cx - 56, cy - 62, cx + 56, cy + 62);
    rimGrad.addColorStop(0.0, tier.rimA);
    rimGrad.addColorStop(0.5, lv >= 7 ? '#5ef2e6' : tier.rimA);
    rimGrad.addColorStop(1.0, tier.rimB);

    // 2. Flanking cyber wing-fins (Lv 4..7) & layered outer wing blades (Lv 6..7)
    if (lv >= 4) {
      for (const s of [-1, 1]) {
        g.beginPath();
        g.moveTo(cx + s * 36, cy - 18);
        g.lineTo(cx + s * 76, cy - 34);
        g.lineTo(cx + s * 66, cy - 4);
        g.lineTo(cx + s * 38, cy + 8);
        g.closePath();
        g.fillStyle = 'rgba(10, 18, 28, 0.88)';
        g.fill();
        g.strokeStyle = rimGrad;
        g.lineWidth = 3.2;
        g.stroke();

        g.beginPath();
        g.moveTo(cx + s * 44, cy - 14);
        g.lineTo(cx + s * 68, cy - 23);
        g.strokeStyle = tier.core;
        g.lineWidth = 2.4;
        g.stroke();

        if (lv >= 6) {
          g.beginPath();
          g.moveTo(cx + s * 40, cy + 4);
          g.lineTo(cx + s * 74, cy + 12);
          g.lineTo(cx + s * 60, cy + 28);
          g.lineTo(cx + s * 34, cy + 22);
          g.closePath();
          g.fillStyle = 'rgba(14, 18, 34, 0.88)';
          g.fill();
          g.strokeStyle = tier.core;
          g.lineWidth = 2.6;
          g.stroke();
        }
      }
    }

    // 3. Upper crown spire (Lv 6..7)
    if (lv >= 6) {
      g.beginPath();
      g.moveTo(cx, cy - 82);
      g.lineTo(cx + 15, cy - 52);
      g.lineTo(cx, cy - 44);
      g.lineTo(cx - 15, cy - 52);
      g.closePath();
      g.fillStyle = tier.rimA;
      g.fill();
      g.strokeStyle = tier.core;
      g.lineWidth = 2.4;
      g.stroke();
      if (lv >= 7) {
        for (const s of [-1, 1]) {
          g.beginPath();
          g.moveTo(cx + s * 22, cy - 72);
          g.lineTo(cx + s * 30, cy - 48);
          g.lineTo(cx + s * 14, cy - 46);
          g.closePath();
          g.fillStyle = '#5ef2e6';
          g.fill();
        }
      }
    }

    // 4. Central beveled Hexagonal Chevron Shield
    const hexPts = [
      [cx, cy - 54],
      [cx + 46, cy - 26],
      [cx + 42, cy + 26],
      [cx, cy + 58],
      [cx - 42, cy + 26],
      [cx - 46, cy - 26],
    ];
    g.beginPath();
    hexPts.forEach((p, idx) => (idx ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])));
    g.closePath();
    const bgGrad = g.createLinearGradient(cx, cy - 54, cx, cy + 58);
    bgGrad.addColorStop(0.0, '#101d2e');
    bgGrad.addColorStop(0.55, '#070f1a');
    bgGrad.addColorStop(1.0, '#152236');
    g.fillStyle = bgGrad;
    g.fill();
    g.strokeStyle = rimGrad;
    g.lineWidth = 6.5;
    g.stroke();

    // Inner holographic circuit bevel & top code-chevron bracket
    g.beginPath();
    hexPts.forEach((p, idx) => {
      const ix = cx + (p[0] - cx) * 0.80;
      const iy = cy + (p[1] - cy) * 0.80;
      if (idx) g.lineTo(ix, iy);
      else g.moveTo(ix, iy);
    });
    g.closePath();
    g.strokeStyle = tier.core;
    g.globalAlpha = 0.72;
    g.lineWidth = 2.2;
    g.stroke();
    g.globalAlpha = 1;

    // Top geometric chevron accent
    g.beginPath();
    g.moveTo(cx - 16, cy - 27);
    g.lineTo(cx, cy - 38);
    g.lineTo(cx + 16, cy - 27);
    g.strokeStyle = tier.rimA;
    g.lineWidth = 3.4;
    g.stroke();

    // Central code-diamond crest core (Lv 7 star-diamond accent)
    if (lv >= 5) {
      g.beginPath();
      g.moveTo(cx, cy - 30);
      g.lineTo(cx + 6, cy - 24);
      g.lineTo(cx, cy - 18);
      g.lineTo(cx - 6, cy - 24);
      g.closePath();
      g.fillStyle = tier.core;
      g.fill();
    }

    // 5. Crisp Roman numeral (I..VII)
    const roman = MASTERY_ROMAN[lv] || String(lv);
    g.font = `900 ${roman.length >= 3 ? 34 : 42}px "Segoe UI", Arial, sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineWidth = 7;
    g.strokeStyle = 'rgba(4, 9, 16, 0.94)';
    g.strokeText(roman, cx, cy + 6);
    const txtGrad = g.createLinearGradient(cx, cy - 16, cx, cy + 26);
    txtGrad.addColorStop(0.0, '#ffffff');
    txtGrad.addColorStop(0.55, tier.rimA);
    txtGrad.addColorStop(1.0, tier.core);
    g.fillStyle = txtGrad;
    g.fillText(roman, cx, cy + 6);

    // 6. Bottom level pips (1..7 rotated vector diamonds)
    const pipStep = lv >= 6 ? 11.5 : 13.5;
    const pipY = cy + 69;
    const startX = cx - ((lv - 1) * pipStep) * 0.5;
    for (let i = 0; i < lv; i++) {
      const px = startX + i * pipStep;
      const py = pipY - Math.abs(i - (lv - 1) * 0.5) * 1.4;
      g.beginPath();
      g.moveTo(px, py - 4.2);
      g.lineTo(px + 4.2, py);
      g.lineTo(px, py + 4.2);
      g.lineTo(px - 4.2, py);
      g.closePath();
      g.fillStyle = i % 2 === 0 ? tier.rimA : tier.core;
      g.fill();
      g.strokeStyle = '#060c14';
      g.lineWidth = 1.4;
      g.stroke();
    }

    tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    masteryTexMap.set(lv, tex);
    return tex;
  }

  function acquireMasterySlot(sid) {
    // Reuse existing active crest for the same champion so repeated emotes never overlap.
    if (sid != null) {
      for (let i = 0; i < masteryEmotes.length; i++) {
        if (masteryEmotes[i].active && masteryEmotes[i].sid === sid) return masteryEmotes[i];
      }
    }
    for (let i = 0; i < masteryEmotes.length; i++) {
      if (!masteryEmotes[i].active) return masteryEmotes[i];
    }
    if (masteryEmotes.length < MAX_MASTERY_EMOTES) {
      const sMat = new THREE.SpriteMaterial({
        transparent: true,
        depthTest: false,
        toneMapped: false,
      });
      const sprite = new THREE.Sprite(sMat);
      sprite.renderOrder = 62;
      sprite.visible = false;
      root.add(sprite);
      const slot = { active: false, age: 0, dur: MASTERY_LIFETIME, sid: null, level: 1, wx: 0, wy: 1.6, wz: 0, sprite };
      masteryEmotes.push(slot);
      return slot;
    }
    const slot = masteryEmotes[masteryCursor % MAX_MASTERY_EMOTES];
    masteryCursor = (masteryCursor + 1) % MAX_MASTERY_EMOTES;
    return slot;
  }

  function drawStickerPlate(ctx, cx, y, label, rimCol, bgCol, textCol) {
    ctx.save();
    ctx.font = '900 22px Consolas, "Courier New", monospace';
    const w = Math.max(106, Math.min(204, Math.ceil(ctx.measureText(label).width) + 28));
    const h = 34;
    const x = cx - w / 2;
    const r = 8;
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
    ctx.fillStyle = bgCol;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = rimCol;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = textCol;
    ctx.fillText(label, cx, y + h / 2 + 1);
    ctx.restore();
  }

  function getOfficeStickerTex(kind) {
    const key = `sticker:${kind}`;
    let tex = masteryTexMap.get(key);
    if (tex) return tex;
    if (typeof document === 'undefined') return null;
    const size = 256;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    if (!ctx) return null;
    const cx = size / 2;
    const cy = 112;

    if (kind === 'lgtm') {
      const grd = ctx.createRadialGradient(cx, cy, 12, cx, cy, 98);
      grd.addColorStop(0, 'rgba(74,222,128,0.52)');
      grd.addColorStop(0.6, 'rgba(34,197,94,0.18)');
      grd.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grd;
      ctx.fillRect(0, 0, size, size);

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-0.08);
      ctx.fillStyle = '#062617';
      ctx.strokeStyle = '#4ade80';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.roundRect(-72, -60, 144, 114, 18);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = 'rgba(134,239,172,0.55)';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([8, 5]);
      ctx.beginPath();
      ctx.roundRect(-60, -48, 120, 90, 12);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#4ade80';
      ctx.lineWidth = 16;
      ctx.beginPath();
      ctx.moveTo(-36, 2);
      ctx.lineTo(-10, 28);
      ctx.lineTo(40, -26);
      ctx.stroke();
      ctx.strokeStyle = '#ecfdf5';
      ctx.lineWidth = 6;
      ctx.stroke();
      ctx.restore();
      drawStickerPlate(ctx, cx, 188, 'LGTM', '#4ade80', 'rgba(5,28,16,0.96)', '#dcfce7');
    } else if (kind === 'shipit') {
      const grd = ctx.createRadialGradient(cx, cy, 14, cx, cy, 102);
      grd.addColorStop(0, 'rgba(34,211,238,0.54)');
      grd.addColorStop(0.62, 'rgba(14,165,233,0.18)');
      grd.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grd;
      ctx.fillRect(0, 0, size, size);

      ctx.strokeStyle = 'rgba(34,211,238,0.75)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(cx, cy, 74, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(7,28,44,0.92)';
      ctx.fill();

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(Math.PI / 4);
      // Exhaust flame
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.moveTo(-12, 34);
      ctx.lineTo(0, 68);
      ctx.lineTo(12, 34);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.moveTo(-7, 34);
      ctx.lineTo(0, 52);
      ctx.lineTo(7, 34);
      ctx.closePath();
      ctx.fill();
      // Fins
      ctx.fillStyle = '#0ea5e9';
      ctx.strokeStyle = '#bae6fd';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-22, 16);
      ctx.lineTo(-42, 40);
      ctx.lineTo(-18, 36);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(22, 16);
      ctx.lineTo(42, 40);
      ctx.lineTo(18, 36);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Rocket hull
      const hullGrd = ctx.createLinearGradient(-22, -52, 22, 34);
      hullGrd.addColorStop(0, '#ffffff');
      hullGrd.addColorStop(0.5, '#bae6fd');
      hullGrd.addColorStop(1, '#0284c7');
      ctx.fillStyle = hullGrd;
      ctx.strokeStyle = '#082f49';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, -56);
      ctx.quadraticCurveTo(26, -24, 20, 34);
      ctx.lineTo(-20, 34);
      ctx.quadraticCurveTo(-26, -24, 0, -56);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Cockpit porthole
      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, -10, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#e0f2fe';
      ctx.beginPath();
      ctx.arc(-4, -14, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      drawStickerPlate(ctx, cx, 188, 'SHIP IT', '#22d3ee', 'rgba(6,24,38,0.96)', '#cffafe');
    } else if (kind === 'coffee') {
      const grd = ctx.createRadialGradient(cx, cy, 12, cx, cy, 100);
      grd.addColorStop(0, 'rgba(245,158,11,0.52)');
      grd.addColorStop(0.62, 'rgba(217,119,6,0.18)');
      grd.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grd;
      ctx.fillRect(0, 0, size, size);

      ctx.fillStyle = 'rgba(34,18,6,0.92)';
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.arc(cx, cy, 74, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Rising steam ribbons
      ctx.strokeStyle = '#fef3c7';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      for (const sx of [-24, -4, 16]) {
        ctx.beginPath();
        ctx.moveTo(cx + sx, cy - 22);
        ctx.bezierCurveTo(cx + sx - 10, cy - 38, cx + sx + 10, cy - 48, cx + sx, cy - 62);
        ctx.stroke();
      }
      // Mug handle
      ctx.strokeStyle = '#fde68a';
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.arc(cx + 34, cy + 12, 20, -Math.PI * 0.45, Math.PI * 0.45);
      ctx.stroke();
      // Mug body
      const mugGrd = ctx.createLinearGradient(cx - 40, cy - 16, cx + 36, cy + 48);
      mugGrd.addColorStop(0, '#fffbeb');
      mugGrd.addColorStop(0.55, '#fde68a');
      mugGrd.addColorStop(1, '#d97706');
      ctx.fillStyle = mugGrd;
      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.roundRect(cx - 44, cy - 14, 78, 62, [6, 6, 20, 20]);
      ctx.fill();
      ctx.stroke();
      // Espresso top & gold stripe
      ctx.fillStyle = '#451a03';
      ctx.fillRect(cx - 38, cy - 10, 66, 10);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(cx - 34, cy + 16, 58, 8);
      drawStickerPlate(ctx, cx, 188, 'NEED COFFEE', '#f59e0b', 'rgba(38,18,4,0.96)', '#fef3c7');
    } else {
      // 'hotfix' — crimson fire-wrench alert octagon
      const grd = ctx.createRadialGradient(cx, cy, 14, cx, cy, 104);
      grd.addColorStop(0, 'rgba(255,71,87,0.58)');
      grd.addColorStop(0.62, 'rgba(249,115,22,0.22)');
      grd.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grd;
      ctx.fillRect(0, 0, size, size);

      // Alert octagon
      ctx.fillStyle = '#2a070d';
      ctx.strokeStyle = '#ff4757';
      ctx.lineWidth = 5.5;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4 + Math.PI / 8;
        const px = cx + Math.cos(a) * 74;
        const py = cy + Math.sin(a) * 74;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Layered flame silhouette
      const flGrd = ctx.createLinearGradient(cx, cy - 58, cx, cy + 44);
      flGrd.addColorStop(0, '#fef08a');
      flGrd.addColorStop(0.45, '#f97316');
      flGrd.addColorStop(1, '#dc2626');
      ctx.fillStyle = flGrd;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 58);
      ctx.bezierCurveTo(cx + 38, cy - 26, cx + 48, cy + 16, cx + 14, cy + 44);
      ctx.quadraticCurveTo(cx, cy + 52, cx - 14, cy + 44);
      ctx.bezierCurveTo(cx - 48, cy + 16, cx - 38, cy - 26, cx, cy - 58);
      ctx.closePath();
      ctx.fill();

      // Steel engineer wrench across the flames
      ctx.save();
      ctx.translate(cx, cy + 2);
      ctx.rotate(-Math.PI / 4);
      ctx.fillStyle = '#f8fafc';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(-48, -9, 96, 18, 8);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(42, 0, 20, 0.55, Math.PI * 2 - 0.55);
      ctx.lineTo(34, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(-42, 0, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.arc(-42, 0, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      drawStickerPlate(ctx, cx, 188, 'HOTFIX', '#ff4757', 'rgba(42,7,13,0.96)', '#ffe4e6');
    }

    tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    masteryTexMap.set(key, tex);
    return tex;
  }

  function playEmote(m) {
    if (disposed || !m || m.denied === true) return;
    const kind = (typeof m.kind === 'string' && EMOTE_KINDS.includes(m.kind)) ? m.kind : 'mastery';
    const p = m.sid != null ? pos(m.sid, _posScratchA) : null;
    const simX = fin(m.x) ? m.x : (p ? p.x : NaN);
    const simY = fin(m.y) ? m.y : (p ? p.y : NaN);
    if (!fin(simX, simY)) return;
    const isLocal = m.sid != null && m.sid === source.localId;
    if (!isLocal && !isNearCamSim(simX, simY)) return;

    const isMastery = kind === 'mastery';
    const level = Math.max(1, Math.min(7, Math.floor(Number(m.level) || 1)));
    const tier = MASTERY_TIERS[level] || MASTERY_TIERS[1];
    const meta = EMOTE_META[kind] || EMOTE_META.mastery;
    const tex = isMastery ? getMasteryCrestTex(level) : getOfficeStickerTex(kind);
    const slot = acquireMasterySlot(m.sid);

    let wx = simX * S;
    let wz = simY * S;
    const gy = sampleTerrainY(wx, wz);
    let wy = gy + 1.65;
    if (m.sid != null && units && typeof units.getSocketWorldPos === 'function' && units.getSocketWorldPos(m.sid, 'head', _emotePos)) {
      wx = _emotePos.x;
      wy = _emotePos.y;
      wz = _emotePos.z;
    }

    slot.active = true;
    slot.age = 0;
    slot.dur = isMastery ? MASTERY_LIFETIME : 1.9;
    slot.sid = m.sid != null ? m.sid : null;
    slot.kind = kind;
    slot.level = isMastery ? level : 5;
    slot.wx = wx;
    slot.wy = wy;
    slot.wz = wz;

    slot.sprite.material.map = tex;
    slot.sprite.material.needsUpdate = true;
    slot.sprite.material.opacity = 1;
    slot.sprite.position.set(wx, wy + (reducedMotion ? 0.78 : 0.52), wz);
    const baseSc = isMastery ? (level >= 6 ? 1.38 : (level >= 4 ? 1.24 : 1.12)) : 1.28;
    slot.sprite.scale.set(baseSc * 0.25, baseSc * 0.25, 1);
    slot.sprite.visible = !!tex;

    if (!reducedMotion) {
      const sparkA = isMastery ? tier.sparkA : meta.hex;
      const sparkB = isMastery ? tier.sparkB : 0xffffff;
      const ringCol = isMastery ? tier.ring : meta.hex;
      const burstN = isMastery ? (level >= 6 ? 20 : (level >= 4 ? 13 : 8)) : 12;
      for (let i = 0, n = scaleCount(burstN, 3); i < n; i++) {
        const a = rnd(6.283), spd = rnd(0.9, 2.5);
        parts.puff(
          wx, wy + 0.58, wz,
          Math.cos(a) * spd, rnd(0.8, 2.2), Math.sin(a) * spd,
          rnd(0.36, 0.62), 0.11 + (isMastery && level >= 6 ? 0.03 : 0),
          mix(sparkA, sparkB), 0.95, -1.2, 0.8,
        );
      }
      sh.add({ type: SH.RING, x: wx, y: wz, z: 0.14, sx: isMastery && level >= 6 ? 1.75 : 1.4, dur: 0.50, color: ringCol, alpha: 0.88, prio: 1 });
      if (!isMastery || level >= 4) {
        sh.add({ type: SH.RAYS, x: wx, y: wz, z: wy - gy + 0.55, rot: rnd(3.14), sx: isMastery && level >= 6 ? 1.55 : 1.22, dur: 0.42, color: sparkB, alpha: 0.86, prio: 1 });
      }
      if (isMastery && level >= 6) {
        sh.add({ type: SH.RING, x: wx, y: wz, z: 0.16, sx: 2.25, dur: 0.58, delay: 0.08, color: tier.sparkA, alpha: 0.82, prio: 1 });
      }
    }
    const emoteSpatial = spatialAt(simX, simY, isLocal);
    if (emoteSpatial) {
      if (AudioManager.officeEmote) AudioManager.officeEmote(kind, level, emoteSpatial);
      else AudioManager.masteryEmote?.(level, emoteSpatial);
    }
  }

  function stepMasteryEmotes(dt) {
    for (let i = 0; i < masteryEmotes.length; i++) {
      const slot = masteryEmotes[i];
      if (!slot.active) continue;
      slot.age += dt;
      if (slot.age >= slot.dur) {
        slot.active = false;
        slot.sprite.visible = false;
        continue;
      }
      if (slot.sid != null) {
        if (units && typeof units.getSocketWorldPos === 'function' && units.getSocketWorldPos(slot.sid, 'head', _emotePos)) {
          slot.wx = _emotePos.x;
          slot.wy = _emotePos.y;
          slot.wz = _emotePos.z;
        } else {
          const e = ent(slot.sid);
          if (e && fin(e.x, e.y)) {
            slot.wx = e.x * S;
            slot.wz = e.y * S;
            slot.wy = sampleTerrainY(slot.wx, slot.wz) + 1.65;
          }
        }
      }
      const u = slot.age / slot.dur;
      const baseSc = slot.level >= 6 ? 1.38 : (slot.level >= 4 ? 1.24 : 1.12);
      const fadeIn = Math.min(1, slot.age / 0.10);
      const fadeOut = u > 0.75 ? Math.max(0, 1 - (u - 0.75) / 0.25) : 1;
      slot.sprite.material.opacity = fadeIn * fadeOut;

      if (reducedMotion) {
        slot.sprite.position.set(slot.wx, slot.wy + 0.78, slot.wz);
        slot.sprite.scale.set(baseSc, baseSc, 1);
      } else {
        const rise = 0.52 + 0.78 * (1 - (1 - u) * (1 - u));
        let scMul = 1.0;
        if (slot.age < 0.22) {
          const p = slot.age / 0.22;
          scMul = p < 0.65 ? (0.20 + (p / 0.65) * 0.98) : (1.18 - ((p - 0.65) / 0.35) * 0.18);
        } else if (u > 0.75) {
          scMul = 1.0 + ((u - 0.75) / 0.25) * 0.16;
        } else {
          scMul = 1.0 + 0.04 * Math.sin(slot.age * 9.0);
        }
        slot.sprite.position.set(slot.wx, slot.wy + rise, slot.wz);
        const s = baseSc * scMul;
        slot.sprite.scale.set(s, s, 1);
      }
    }
  }

  function disposeMasteryEmotes() {
    for (let i = 0; i < masteryEmotes.length; i++) {
      const slot = masteryEmotes[i];
      root.remove(slot.sprite);
      slot.sprite.material.dispose();
    }
    masteryEmotes.length = 0;
    for (const tex of masteryTexMap.values()) tex.dispose();
    masteryTexMap.clear();
  }

  // -- Persistent Release Soul Orbiting Cyber-Glint (champions with 'releaseSoul' in c.buffs) --
  const soulAuraMap = new Map();
  const soulSeenIds = new Set();

  function releaseSoulHandles(entry) {
    if (!entry) return;
    if (entry.ringH) { sh.kill(entry.ringH); entry.ringH = null; }
    if (entry.hexH) { sh.kill(entry.hexH); entry.hexH = null; }
  }

  function clearReleaseSouls() {
    for (const entry of soulAuraMap.values()) releaseSoulHandles(entry);
    soulAuraMap.clear();
    soulSeenIds.clear();
  }

  function stepReleaseSouls(dt) {
    const st = source && source.state ? source.state() : null;
    if (!st || !st.champions || !st.champions.forEach || st.phase !== 'playing') {
      if (soulAuraMap.size > 0) clearReleaseSouls();
      return;
    }
    const myTeam = getMyTeam(st);
    soulSeenIds.clear();
    st.champions.forEach((ch, key) => {
      if (!ch || !fin(ch.x, ch.y)) return;
      const id = ch.id || key;
      const hidden = ch.dead || (isStealthed(ch) && myTeam !== 'all' && ch.team !== myTeam);
      const hasSoul = !hidden && hasBuffTag(ch.buffs, 'releaseSoul') && isNearCamSim(ch.x, ch.y);
      if (!hasSoul) return;
      soulSeenIds.add(id);
      let entry = soulAuraMap.get(id);
      if (!entry) {
        if (soulAuraMap.size >= 10) return;
        entry = { ringH: null, hexH: null, ph: rnd(6.283), glintAcc: 0 };
        soulAuraMap.set(id, entry);
      }
      entry.ph += dt * (reducedMotion ? 0.55 : 2.1);
      const wx = ch.x * S, wz = ch.y * S, terrY = sampleTerrainY(wx, wz);
      const pulse = reducedMotion ? 0.62 : (0.56 + 0.16 * Math.sin(entry.ph * 2.0));

      if (!entry.ringH || !entry.ringH.live) {
        entry.ringH = sh.add({ type: SH.RING, x: wx, y: wz, z: 0.085, rot: 0, sx: 1.32, sz: 1.32, color: 0xffd700, alpha: pulse, dur: 0, prio: 0 });
      }
      if (entry.ringH) {
        sh.set(entry.ringH, wx, wz, 0.085, entry.ph * 0.45);
        entry.ringH.a = pulse;
      }

      if (isLite) {
        if (entry.hexH) { sh.kill(entry.hexH); entry.hexH = null; }
      } else {
        if (!entry.hexH || !entry.hexH.live) {
          entry.hexH = sh.add({ type: SH.HEX, x: wx, y: wz, z: 0.09, rot: 0, sx: 1.02, sz: 1.02, color: 0xffe880, alpha: 0.32, dur: 0, prio: 0 });
        }
        if (entry.hexH) {
          sh.set(entry.hexH, wx, wz, 0.09, -entry.ph * 0.75);
          entry.hexH.a = reducedMotion ? 0.28 : (0.26 + 0.10 * Math.sin(entry.ph * 2.4));
        }
        if (!reducedMotion) {
          const cadence = isMed ? 0.12 : 0.07;
          entry.glintAcc += dt;
          if (entry.glintAcc >= cadence) {
            entry.glintAcc -= cadence;
            const a = entry.ph * 1.65;
            const rad = 0.72;
            const gy = terrY + 0.86 + Math.sin(entry.ph * 2.6) * 0.16;
            parts.puff(
              wx + Math.cos(a) * rad, gy, wz + Math.sin(a) * rad,
              -Math.sin(a) * 0.35, 0.32, Math.cos(a) * 0.35,
              0.28, 0.085, 0xffd700, 0.82, 0.0, 0.5,
            );
            if (!isMed) {
              const a2 = a + Math.PI;
              parts.puff(
                wx + Math.cos(a2) * rad, terrY + 0.86 - Math.sin(entry.ph * 2.6) * 0.16, wz + Math.sin(a2) * rad,
                -Math.sin(a2) * 0.35, 0.28, Math.cos(a2) * 0.35,
                0.26, 0.075, 0x5ef2e6, 0.76, 0.0, 0.5,
              );
            }
          }
        }
      }
    });
    for (const [id, entry] of soulAuraMap) {
      if (!soulSeenIds.has(id)) {
        releaseSoulHandles(entry);
        soulAuraMap.delete(id);
      }
    }
  }

  // -- Persistent THE DEADLINE Team Buff Crimson-Clockwork 3D Aura --
  const deadlineAuraMap = new Map();
  const deadlineSeenIds = new Set();
  let lastDeadlineBlueUntil = 0;
  let lastDeadlineRedUntil = 0;

  function releaseDeadlineHandles(entry) {
    if (!entry) return;
    if (entry.hexH) { sh.kill(entry.hexH); entry.hexH = null; }
    if (entry.ringH) { sh.kill(entry.ringH); entry.ringH = null; }
  }

  function clearDeadlineAuras() {
    for (const entry of deadlineAuraMap.values()) releaseDeadlineHandles(entry);
    deadlineAuraMap.clear();
    deadlineSeenIds.clear();
    deadAfterDeadline.clear();
    lastDeadlineBlueUntil = 0;
    lastDeadlineRedUntil = 0;
  }

  function stepDeadlineAuras(dt) {
    const st = source && source.state ? source.state() : null;
    if (!st || !st.champions || !st.champions.forEach || st.phase !== 'playing') {
      if (deadlineAuraMap.size > 0 || deadAfterDeadline.size > 0) clearDeadlineAuras();
      return;
    }
    const srvNow = (source && typeof source.srvNow === 'function' ? source.srvNow() : Date.now());
    const blueUntil = st.buffBlue === 'deadline' ? (st.buffBlueUntil || 0) : 0;
    const redUntil = st.buffRed === 'deadline' ? (st.buffRedUntil || 0) : 0;
    if (blueUntil > lastDeadlineBlueUntil) {
      lastDeadlineBlueUntil = blueUntil;
      st.champions.forEach((c, k) => { if (c && c.team === 'blue') deadAfterDeadline.delete(c.id || k); });
    }
    if (redUntil > lastDeadlineRedUntil) {
      lastDeadlineRedUntil = redUntil;
      st.champions.forEach((c, k) => { if (c && c.team === 'red') deadAfterDeadline.delete(c.id || k); });
    }
    const blueActive = st.buffBlue === 'deadline' && (!blueUntil || srvNow < blueUntil);
    const redActive = st.buffRed === 'deadline' && (!redUntil || srvNow < redUntil);
    const myTeam = getMyTeam(st);

    deadlineSeenIds.clear();
    st.champions.forEach((ch, key) => {
      if (!ch || !fin(ch.x, ch.y)) return;
      const id = ch.id || key;
      const hidden = ch.dead || (isStealthed(ch) && myTeam !== 'all' && ch.team !== myTeam);
      const teamDeadline = ch.team === 'blue' ? blueActive : (ch.team === 'red' ? redActive : false);
      const carriesDeadline = hasBuffTag(ch.buffs, 'deadline') || (teamDeadline && !deadAfterDeadline.has(id));
      if (hidden || !carriesDeadline || !isNearCamSim(ch.x, ch.y)) return;

      deadlineSeenIds.add(id);
      let entry = deadlineAuraMap.get(id);
      if (!entry) {
        if (deadlineAuraMap.size >= 10) return;
        entry = { hexH: null, ringH: null, ph: rnd(6.283), emberAcc: 0 };
        deadlineAuraMap.set(id, entry);
      }
      entry.ph += dt * (reducedMotion ? 0.45 : 1.75);
      const wx = ch.x * S, wz = ch.y * S, gy = sampleTerrainY(wx, wz);
      // Mechanical 1 Hz clock-tick step quantization for the outer crimson-clockwork gear
      const tickStep = reducedMotion ? entry.ph : (Math.floor(entry.ph * 1.8) * (Math.PI / 6) + Math.min(1, (entry.ph * 1.8) % 1 * 4.5) * (Math.PI / 6));
      const pulse = reducedMotion ? 0.68 : (0.62 + 0.22 * Math.sin(entry.ph * 3.14));

      if (!entry.hexH || !entry.hexH.live) {
        entry.hexH = sh.add({ type: SH.HEX, x: wx, y: wz, z: 0.088, rot: 0, sx: 1.42, sz: 1.42, color: 0xff2e4c, alpha: pulse, dur: 0, prio: 0 });
      }
      if (entry.hexH) {
        sh.set(entry.hexH, wx, wz, 0.088, tickStep);
        entry.hexH.a = pulse;
      }

      if (isLite) {
        if (entry.ringH) { sh.kill(entry.ringH); entry.ringH = null; }
      } else {
        if (!entry.ringH || !entry.ringH.live) {
          entry.ringH = sh.add({ type: SH.RING, x: wx, y: wz, z: 0.098, rot: 0, sx: 1.14, sz: 1.14, color: 0xff9800, alpha: 0.55, dur: 0, prio: 0 });
        }
        if (entry.ringH) {
          sh.set(entry.ringH, wx, wz, 0.098, -entry.ph * 0.9);
          entry.ringH.a = reducedMotion ? 0.46 : (0.44 + 0.16 * Math.sin(entry.ph * 4.2));
        }
        if (!reducedMotion) {
          const cadence = isMed ? 0.14 : 0.08;
          entry.emberAcc += dt;
          if (entry.emberAcc >= cadence) {
            entry.emberAcc -= cadence;
            const a = entry.ph * 2.0;
            const rad = 0.78;
            parts.puff(
              wx + Math.cos(a) * rad, gy + 0.22 + rnd(0.25), wz + Math.sin(a) * rad,
              -Math.sin(a) * 0.42, rnd(1.0, 1.9), Math.cos(a) * 0.42,
              0.38, 0.095, mix(0xff2e4c, 0xff9800), 0.88, 0.15, 0.6,
            );
          }
        }
      }
    });
    for (const [id, entry] of deadlineAuraMap) {
      if (!deadlineSeenIds.has(id)) {
        releaseDeadlineHandles(entry);
        deadlineAuraMap.delete(id);
      }
    }
  }

  const offs = [
    source.on('fx', onFx),
    source.on('atk', onAtk),
    source.on('gold', onGold),
    source.on('emote', playEmote),
    source.on('announce', onAnnounce),
  ].filter((o) => typeof o === 'function');

  function seed(n) {
    const s = (n | 0) || 1;
    rngFn = createSeededRng(s);
    parts.setRng(rng);
    vfxPool.seed(s);
  }
  function evaluateAt(t) {
    vfxPool.evaluateAt(t, cameraRef);
  }
  function setPausedForScreenshotFn(flag) {
    pausedForScreenshot = !!flag;
    vfxPool.setPaused(pausedForScreenshot);
    if (typeof setPausedForScreenshot === 'function') setPausedForScreenshot(pausedForScreenshot);
  }
  function setReducedMotionFn(flag) {
    reducedMotion = !!flag;
    if (reducedMotion) shake = 0;
    const cApi = getCamApi();
    if (cApi && typeof cApi.setReducedMotion === 'function') cApi.setReducedMotion(reducedMotion);
    if (impactController && typeof impactController.setReducedMotion === 'function') {
      impactController.setReducedMotion(reducedMotion);
    }
    statusFx.setReducedMotion(reducedMotion);
    battlefield.setReducedMotion(reducedMotion);
    if (typeof setReducedMotion === 'function') setReducedMotion(reducedMotion);
  }
  function setBloomEnabledFn(flag) {
    const on = !!flag;
    if (typeof setBloomEnabled === 'function') setBloomEnabled(on);
    else if (bloomPass) bloomPass.enabled = on;
  }
  function setQuality(settings) {
    if (!settings || typeof settings !== 'object') return;
    const lod = settings.lodMode;
    isLite = settings.lite !== undefined ? !!settings.lite : (lod === 'low');
    const isLow = isLite || lod === 'low';
    isMed = !isLow && lod === 'med';
    if (isLite) releaseAllRecallBeams();
    particleScale = isLow ? 0.35 : (isMed ? 0.65 : 1.0);
    maxBolts = isLow ? 24 : (isMed ? 40 : 60);
    maxNums = isLow ? 14 : (isMed ? 24 : 36);
    const reqLights = (isLite || (settings.vfxLights !== undefined && (settings.vfxLights || 0) <= 0))
      ? 0
      : (Number.isFinite(settings.vfxLights) ? Math.max(0, settings.vfxLights | 0) : (isLow ? 0 : (isMed ? 1 : 3)));
    syncLightPool(reqLights);
    kit.lite = isLite;
    vfxPool.setQuality(settings);
    parts.setQuality(settings);
    statusFx.setQuality(settings);
    battlefield.setQuality(settings);
    if (objects && typeof objects.setQuality === 'function') objects.setQuality(settings);
    if (turretBurst && typeof turretBurst.setQuality === 'function') turretBurst.setQuality(settings);
    if (tg && typeof tg.setQuality === 'function') tg.setQuality(settings);
  }
  if (quality) setQuality(Q);
  function stats() {
    return {
      particles: parts.count,
      flips: sh.count + spr.count,
      teles: tg.count,
      bolts: bolts.length,
      turretBursts: turretBurst.count,
      presentation: presentation?.stats(),
      vfxPool: vfxPool.stats(),
      battlefield: battlefield.stats(),
    };
  }
  const fxDebug = {
    seed,
    evaluateAt,
    setPausedForScreenshot: setPausedForScreenshotFn,
    setReducedMotion: setReducedMotionFn,
    setBloomEnabled: setBloomEnabledFn,
    triggerCoreCollapse,
    stats,
    vfxPool,
  };

  // Preload active match champion skills immediately if state is already populated.
  preloadFromState(source && typeof source.state === 'function' ? source.state() : null);

  // Match-scoped deployed-object warmup map (avoids compiling ~26 unused champions' niche shaders during boot).
  const HEAVY_DEPLOY_KEYS = new Set([
    'wall', 'barrier', 'guide', 'firewall', 'stack_portal', 'router_portal',
  ]);
  const MAX_BOOT_HEAVY_DEPLOY = 1;
  const CHAMP_DEPLOY_WARMUP = {
    pixel: ['wall'],
    stack: ['stack_portal'],
    router: ['router_portal'],
    model: ['barrier', 'orbs'],
    wire: ['guide'],
    mod: ['firewall', 'pin_flag', 'zone_mod'],
    indie: ['indie_beacon'],
    roadmap: ['roadmap_beacon', 'charge'],
    lint: ['pin_lint'],
    lex: ['pin_exhibit'],
    ticket: ['pin_ticket', 'tether_ticket'],
    recruiter: ['pin_cv'],
    ops: ['tether_ops'],
    hr: ['link_hr', 'zone_hr'],
    cleaner: ['zone_cleaner'],
    ledger: ['zone_ledger'],
    sprint: ['timebox'],
    cache: ['echo'],
    zero: ['shadow', 'suppress'],
    appdev: ['reload'],
    embedded: ['turret', 'pet_fallback', 'turret_burst'],
    guard: ['barricade'],
    tester: ['pet_tester'],
    clip: ['pet_clip'],
    courier: ['pkg'],
    barista: ['orbs'],
  };
  const warmedDeployKeys = new Set();
  const dripQueue = [];
  const dripQueued = new Set();
  let telegraphWarmed = false;

  function makeMergedMap(baseMap, extras) {
    return {
      get(k) {
        if (extras.has(k)) return extras.get(k);
        return baseMap && typeof baseMap.get === 'function' ? baseMap.get(k) : undefined;
      },
      forEach(cb) {
        if (baseMap && typeof baseMap.forEach === 'function') baseMap.forEach(cb);
        extras.forEach(cb);
      },
    };
  }

  function collectMatchChampIds(wOpts) {
    const out = new Set();
    if (wOpts && wOpts.champs) {
      const list = typeof wOpts.champs === 'string' ? [wOpts.champs] : wOpts.champs;
      for (const id of list) { if (id) out.add(id); }
    }
    const st = source && typeof source.state === 'function' ? source.state() : null;
    if (st && st.champions && typeof st.champions.forEach === 'function') {
      st.champions.forEach((c) => { if (c && c.champ) out.add(c.champ); });
    }
    if (st && st.scores && typeof st.scores.forEach === 'function') {
      st.scores.forEach((c) => { if (c && c.champ) out.add(c.champ); });
    }
    return out;
  }

  function queueMatchWarmup(champIds) {
    if (disposed || !champIds) return;
    const list = typeof champIds === 'string' ? [champIds] : champIds;
    for (const cid of list) {
      const keys = CHAMP_DEPLOY_WARMUP[cid];
      if (!keys) continue;
      for (let i = 0; i < keys.length; i++) {
        const key = keys[i];
        if (!warmedDeployKeys.has(key) && !dripQueued.has(key)) {
          dripQueued.add(key);
          dripQueue.push(key);
        }
      }
    }
  }

  // Stage a targeted list of deployed-object pool keys off-clip and return a synchronous teardown closure.
  function stageDeployKeys(keys) {
    const endMsgs = [];
    const extraChamps = new Map();
    const extraUnits = new Map();
    let usedState = false;
    let usedTg = false;

    const addObj = (m) => {
      objects.onFx(m);
      endMsgs.push({ k: 'objEnd', oid: m.oid, boom: false });
    };

    for (let i = 0; i < keys.length; i++) {
      const key = keys[i];
      switch (key) {
        case 'core':
          extraUnits.set('__wu_ward', { id: '__wu_ward', kind: 'ward', x: -90000, y: -90000, team: 'blue', alive: true });
          extraChamps.set('__wu_core_c', { id: '__wu_core_c', champ: 'dev', team: 'blue', x: -90000, y: -90000, shield: 100, buffs: 'silenced', dead: false });
          usedState = true;
          break;
        case 'wall':
          addObj({ k: 'obj', oid: '__wu_wall', kind: 'wall', champ: 'pixel', team: 'blue', x: -90000, y: -90000, x2: -89800, y2: -90000, thick: 46, ms: 5000 });
          break;
        case 'barrier':
          addObj({ k: 'obj', oid: '__wu_barrier', kind: 'barrier', champ: 'model', team: 'blue', x: -90000, y: -90000, x2: -89800, y2: -90000, thick: 46, ms: 5000 });
          break;
        case 'guide':
          addObj({ k: 'obj', oid: '__wu_guide', kind: 'guide', champ: 'wire', team: 'blue', x: -90000, y: -90000, x2: -89800, y2: -90000, thick: 46, ms: 5000 });
          break;
        case 'firewall':
          addObj({ k: 'obj', oid: '__wu_fw', kind: 'firewall', champ: 'mod', team: 'blue', x: -90000, y: -90000, x2: -89800, y2: -90000, thick: 46, ms: 5000 });
          break;
        case 'stack_portal':
          addObj({ k: 'obj', oid: '__wu_sp1', kind: 'portal', pair: '__wu_sp', champ: 'stack', team: 'blue', x: -90000, y: -90000, r: 70, ms: 5000 });
          addObj({ k: 'obj', oid: '__wu_sp2', kind: 'portal', pair: '__wu_sp', champ: 'stack', team: 'blue', x: -89800, y: -90000, r: 70, ms: 5000 });
          break;
        case 'router_portal':
          addObj({ k: 'obj', oid: '__wu_rp1', kind: 'portal', pair: '__wu_rp', champ: 'router', team: 'blue', x: -90000, y: -90000, r: 70, ms: 5000 });
          addObj({ k: 'obj', oid: '__wu_rp2', kind: 'portal', pair: '__wu_rp', champ: 'router', team: 'blue', x: -89800, y: -90000, r: 70, ms: 5000 });
          break;
        case 'indie_beacon':
          addObj({ k: 'obj', oid: '__wu_ib', kind: 'beacon', champ: 'indie', team: 'blue', x: -90000, y: -90000, r: 70, ms: 5000 });
          break;
        case 'roadmap_beacon':
          addObj({ k: 'obj', oid: '__wu_rb', kind: 'beacon', champ: 'roadmap', team: 'blue', x: -90000, y: -90000, r: 70, ms: 5000 });
          break;
        case 'pin_lint':
          addObj({ k: 'obj', oid: '__wu_pn1', kind: 'pin', pin: 'nit', slot: 'q', champ: 'lint', team: 'blue', x: -90000, y: -90000, r: 70, ms: 5000 });
          addObj({ k: 'obj', oid: '__wu_pn2', kind: 'pin', pin: 'block', slot: 'w', champ: 'lint', team: 'blue', x: -89900, y: -90000, r: 70, ms: 5000 });
          addObj({ k: 'obj', oid: '__wu_pn3', kind: 'pin', pin: 'suggest', slot: 'e', champ: 'lint', team: 'blue', x: -89800, y: -90000, r: 70, ms: 5000 });
          usedTg = true;
          break;
        case 'pin_exhibit':
          addObj({ k: 'obj', oid: '__wu_pex', kind: 'pin', pin: 'exhibit', slot: 'w', champ: 'lex', team: 'blue', x: -90000, y: -90000, r: 70, ms: 5000 });
          usedTg = true;
          break;
        case 'pin_flag':
          addObj({ k: 'obj', oid: '__wu_pfl', kind: 'pin', pin: 'flag', slot: 'q', champ: 'mod', team: 'blue', x: -90000, y: -90000, r: 70, ms: 5000 });
          usedTg = true;
          break;
        case 'pin_ticket':
          addObj({ k: 'obj', oid: '__wu_ptk', kind: 'ticket', champ: 'ticket', team: 'blue', x: -90000, y: -90000, r: 70, ms: 5000 });
          usedTg = true;
          break;
        case 'pin_cv':
          addObj({ k: 'obj', oid: '__wu_pcv', kind: 'cv', champ: 'recruiter', team: 'blue', x: -90000, y: -90000, r: 70, ms: 5000 });
          usedTg = true;
          break;
        case 'turret':
          extraUnits.set('__wu_turret', { id: '__wu_turret', kind: 'obj', campId: 'turret', x: -90000, y: -90000, team: 'blue', alive: true });
          usedState = true;
          break;
        case 'barricade':
          extraUnits.set('__wu_barricade', { id: '__wu_barricade', kind: 'obj', campId: 'barricade', x: -90000, y: -90000, team: 'blue', alive: true });
          usedState = true;
          break;
        case 'pet_tester':
          extraChamps.set('__wu_own_tester', { id: '__wu_own_tester', champ: 'tester', team: 'blue', x: -90000, y: -90000, dead: false });
          extraUnits.set('__wu_pet_tester', { id: '__wu_pet_tester', kind: 'pet', owner: '__wu_own_tester', x: -90000, y: -90000, team: 'blue', alive: true });
          usedState = true;
          break;
        case 'pet_clip':
          extraChamps.set('__wu_own_clip', { id: '__wu_own_clip', champ: 'clip', team: 'blue', x: -90000, y: -90000, dead: false });
          extraUnits.set('__wu_pet_clip', { id: '__wu_pet_clip', kind: 'pet', owner: '__wu_own_clip', x: -90000, y: -90000, team: 'blue', alive: true });
          usedState = true;
          break;
        case 'pet_fallback':
          extraChamps.set('__wu_own_emb', { id: '__wu_own_emb', champ: 'embedded', team: 'blue', x: -90000, y: -90000, dead: false });
          extraUnits.set('__wu_pet_emb', { id: '__wu_pet_emb', kind: 'pet', owner: '__wu_own_emb', x: -90000, y: -90000, team: 'blue', alive: true });
          usedState = true;
          break;
        case 'orbs':
          extraChamps.set('__wu_orbs_c', { id: '__wu_orbs_c', champ: 'model', team: 'blue', x: -90000, y: -90000, buffs: 'kit:orbs:1', dead: false });
          usedState = true;
          break;
        case 'pkg':
          extraChamps.set('__wu_pkg_c', { id: '__wu_pkg_c', champ: 'courier', team: 'blue', x: -90000, y: -90000, buffs: 'kit:pkg:1', dead: false });
          usedState = true;
          break;
        case 'shadow':
          objects.onFx({ k: 'shadow', sid: '__wu_sh', x: -90000, y: -90000, ms: 5000 });
          endMsgs.push({ k: 'shadowEnd', sid: '__wu_sh' });
          break;
        case 'tether_ops':
          objects.onFx({ k: 'tether', tid: '__wu_tops', sid: '__wu_ops', to: '__wu_ops', champ: 'ops', ms: 5000, color: 0x7ed957 });
          endMsgs.push({ k: 'tetherEnd', tid: '__wu_tops' });
          break;
        case 'tether_ticket':
          objects.onFx({ k: 'tether', tid: '__wu_ttik', sid: '__wu_tik', to: '__wu_tik', champ: 'ticket', ms: 5000, color: 0x38d9f5 });
          endMsgs.push({ k: 'tetherEnd', tid: '__wu_ttik' });
          break;
        case 'link_hr':
          objects.onFx({ k: 'link', lid: '__wu_lhr', a: '__wu_hr', b: '__wu_hr', sid: '__wu_hr', champ: 'hr', ms: 5000, color: 0x7ed957 });
          endMsgs.push({ k: 'linkEnd', lid: '__wu_lhr' });
          break;
        case 'timebox':
          objects.onFx({ k: 'timebox', sid: '__wu_tb', champ: 'sprint', x: -90000, y: -90000, ms: 5000, color: 0xffe066 });
          endMsgs.push({ k: 'timeboxEnd', sid: '__wu_tb' });
          break;
        case 'echo':
          objects.onFx({ k: 'echo', sid: '__wu_ec', champ: 'cache', x: -90000, y: -90000, ms: 5000 });
          endMsgs.push({ k: 'echoFire', sid: '__wu_ec' });
          break;
        case 'suppress':
          objects.onFx({ k: 'suppress', tid: '__wu_sup', sid: '__wu_sup', champ: 'zero', x: -90000, y: -90000, ms: 5000 });
          endMsgs.push({ k: 'suppressEnd', tid: '__wu_sup' });
          break;
        case 'reload':
          objects.onFx({ k: 'reload', sid: '__wu_rl', champ: 'appdev', x: -90000, y: -90000, ms: 1500, from: 500, to: 1000 });
          endMsgs.push({ k: 'reloadEnd', sid: '__wu_rl' });
          break;
        case 'charge':
          objects.onFx({ k: 'charge', sid: '__wu_chg', champ: 'roadmap', x: -90000, y: -90000, maxMs: 1200, color: 0xffe066 });
          endMsgs.push({ k: 'chargeEnd', sid: '__wu_chg' });
          break;
        case 'zone_cleaner':
          objects.onFx({ k: 'zone', tid: '__wu_z_cl', sid: '__wu_cl', champ: 'cleaner', x: -90000, y: -90000, r: 100, ms: 3000, color: 0x39c2ff });
          endMsgs.push({ k: 'trapEnd', tid: '__wu_z_cl' });
          break;
        case 'zone_hr':
          objects.onFx({ k: 'zone', tid: '__wu_z_hr', sid: '__wu_hr', champ: 'hr', x: -90000, y: -90000, r: 100, ms: 3000, color: 0x7ed957 });
          endMsgs.push({ k: 'trapEnd', tid: '__wu_z_hr' });
          break;
        case 'zone_mod':
          objects.onFx({ k: 'zone', tid: '__wu_z_mod', sid: '__wu_mod', champ: 'mod', x: -90000, y: -90000, r: 100, ms: 3000, color: 0xff6b6b });
          endMsgs.push({ k: 'trapEnd', tid: '__wu_z_mod' });
          break;
        case 'zone_ledger':
          objects.onFx({ k: 'zone', tid: '__wu_z_led', sid: '__wu_led', champ: 'ledger', x: -90000, y: -90000, r: 100, ms: 3000, color: 0xffd23f });
          endMsgs.push({ k: 'trapEnd', tid: '__wu_z_led' });
          break;
        default:
          break;
      }
    }

    if (usedState) {
      const realSt = source && typeof source.state === 'function' ? source.state() : null;
      _warmupObjState = {
        champions: makeMergedMap(realSt && realSt.champions, extraChamps),
        units: makeMergedMap(realSt && realSt.units, extraUnits),
      };
      objects.update(0);
    }

    return () => {
      for (let i = 0; i < endMsgs.length; i++) {
        try { objects.onFx(endMsgs[i]); } catch (_) { /* ignore */ }
      }
      if (usedState) {
        const realSt = source && typeof source.state === 'function' ? source.state() : null;
        _warmupObjState = realSt ? null : EMPTY_WARMUP_STATE;
        try { objects.update(0); } catch (_) { /* ignore */ }
        _warmupObjState = null;
      }
      if (usedTg) {
        try { tg.update(0); } catch (_) { /* ignore */ }
      }
    };
  }

  function dripWarmup(gl, cam, sc, frameMs = 99) {
    if (disposed || !gl || typeof gl.compile !== 'function' || dripQueue.length === 0) return false;
    if (!(frameMs < 14)) return false;
    const camArg = cam || cameraRef;
    if (!camArg) return false;
    const scArg = sc || rootScene || vfxTarget;

    while (dripQueue.length > 0) {
      const key = dripQueue.shift();
      dripQueued.delete(key);
      if (warmedDeployKeys.has(key)) continue;
      warmedDeployKeys.add(key);
      if (key === 'turret_burst') {
        try { turretBurst.warmup?.(gl, camArg, scArg); } catch (_) { /* ignore */ }
        return true;
      }
      let teardown = null;
      try {
        teardown = stageDeployKeys([key]);
        gl.compile(objRoot, camArg, scArg);
      } catch (_) { /* ignore */ } finally {
        if (teardown) teardown();
      }
      return true;
    }
    return false;
  }

  async function warmup(gl, cam, wOpts = {}) {
    if (disposed || !gl) return false;
    const camArg = cam || cameraRef;
    const scArg = (wOpts && wOpts.scene) || rootScene || null;
    const useLight = (wOpts && wOpts.light !== undefined) ? !!wOpts.light : isLite;
    const force = !!(wOpts && wOpts.force);

    if (force) {
      warmedDeployKeys.clear();
      dripQueue.length = 0;
      dripQueued.clear();
      telegraphWarmed = false;
    }

    const matchChamps = collectMatchChampIds(wOpts);
    const bootKeys = [];
    let heavyBootCount = 0;
    let warmTurretBurstNow = false;

    if (!warmedDeployKeys.has('core')) {
      bootKeys.push('core');
      warmedDeployKeys.add('core');
    }

    for (const cid of matchChamps) {
      const keys = CHAMP_DEPLOY_WARMUP[cid];
      if (!keys) continue;
      for (let i = 0; i < keys.length; i++) {
        const key = keys[i];
        if (warmedDeployKeys.has(key)) continue;
        if (key === 'turret_burst') {
          warmTurretBurstNow = true;
          warmedDeployKeys.add(key);
          continue;
        }
        if (HEAVY_DEPLOY_KEYS.has(key)) {
          if (heavyBootCount < MAX_BOOT_HEAVY_DEPLOY) {
            heavyBootCount += 1;
            bootKeys.push(key);
            warmedDeployKeys.add(key);
          } else if (!dripQueued.has(key)) {
            dripQueued.add(key);
            dripQueue.push(key);
          }
        } else {
          bootKeys.push(key);
          warmedDeployKeys.add(key);
        }
      }
    }

    // Stage universal core (telegraph, ward/shield/silenced, ping, float text, mastery) + match-only deployed objects
    // BEFORE vfxPool.warmup triggers the single full-scene gl.compile pass.
    let deployTeardown = null;
    let teleWarmItem = null;
    let pSlot = null, nSp = null, mSlot = null;
    let compiledOnce = false;
    const trackedGl = (camArg && typeof gl.compile === 'function')
      ? {
        compile(obj, c, sc) {
          compiledOnce = true;
          return gl.compile(obj, c, sc);
        },
      }
      : gl;

    try {
      if (camArg && typeof gl.compile === 'function') {
        if (!telegraphWarmed) {
          teleWarmItem = tg.tele({ x: -90000, y: -90000, mode: 1, a: 1.0, ext: 1.1, color: 0xff5a5a, life: 1, tid: '__wu_tele', teamRelation: 2 });
          if (teleWarmItem && teleWarmItem.mesh) {
            teleWarmItem.mesh.position.set(0, -1000, 0);
            if (teleWarmItem.mesh.material && teleWarmItem.mesh.material.uniforms && teleWarmItem.mesh.material.uniforms.uAlpha) {
              teleWarmItem.mesh.material.uniforms.uAlpha.value = 0;
            }
          }
          telegraphWarmed = true;
        }

        if (bootKeys.length > 0) {
          deployTeardown = stageDeployKeys(bootKeys);
        }

        pSlot = acquirePingBeacon();
        pSlot.pillar.position.set(0, -1000, 0);
        pSlot.pillar.visible = true;
        pSlot.sprite.material.map = getPingGlyphTex('default');
        pSlot.sprite.material.needsUpdate = true;
        pSlot.sprite.position.set(0, -1000, 0);
        pSlot.sprite.visible = true;

        nSp = numFree.pop() || (() => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false, toneMapped: false })); s.renderOrder = 60; return s; })();
        if (typeof document !== 'undefined') {
          nSp.material.map = numberTex('100', '#ff9234', null);
          nSp.material.needsUpdate = true;
        }
        nSp.position.set(0, -1000, 0);
        nSp.visible = true;
        root.add(nSp);

        mSlot = acquireMasterySlot(null);
        if (typeof document !== 'undefined') {
          mSlot.sprite.material.map = getMasteryCrestTex(1);
          mSlot.sprite.material.needsUpdate = true;
        }
        mSlot.sprite.position.set(0, -1000, 0);
        mSlot.sprite.visible = true;
      }

      const poolOk = await vfxPool.warmup(trackedGl, camArg, {
        ...wOpts,
        scene: scArg,
        light: useLight,
        root: vfxPool.poolGroup,
      });

      if (!compiledOnce && camArg && typeof gl.compile === 'function') {
        gl.compile(scArg || vfxTarget, camArg);
      }

      if (camArg && typeof gl.compile === 'function') {
        try { statusFx.warmup?.(gl, camArg, scArg); } catch (_) { /* ignore */ }
        try { battlefield.warmup?.(gl, camArg, scArg); } catch (_) { /* ignore */ }
        try { spr.warmup?.(gl, camArg, scArg); } catch (_) { /* ignore */ }
        if (warmTurretBurstNow) {
          try { turretBurst.warmup?.(gl, camArg, scArg); } catch (_) { /* ignore */ }
        }
      }

      return poolOk;
    } finally {
      if (deployTeardown) {
        try { deployTeardown(); } catch (_) { /* ignore */ }
      }
      if (teleWarmItem) {
        try { tg.end('__wu_tele'); tg.update(0); } catch (_) { /* ignore */ }
      }
      if (pSlot && !pSlot.active) {
        pSlot.pillar.visible = false; pSlot.pillar.position.set(0, 0, 0);
        pSlot.sprite.visible = false; pSlot.sprite.position.set(0, 0, 0);
      }
      if (nSp) {
        nSp.material.map = null;
        nSp.visible = true;
        nSp.position.set(0, 0, 0);
        root.remove(nSp);
        numFree.push(nSp);
      }
      if (mSlot && !mSlot.active) {
        mSlot.sprite.visible = false; mSlot.sprite.position.set(0, 0, 0);
      }
    }
  }

  return {
    update(dtSec) {
      if (disposed) return;
      _fxScope.local = false;
      _fxScope.ult = false;
      _fxScope.relation = undefined;
      vfxPool.setCamera(cameraRef);
      if (pausedForScreenshot) return;
      dtSec = Math.min(0.1, dtSec || 0);
      const clk = resolveClock();
      const vfxDt = (!reducedMotion && clk && Number.isFinite(clk.vfxDt) && clk.vfxScale < 0.999)
        ? Math.min(dtSec, Math.max(0, clk.vfxDt))
        : dtSec;
      if (source && source.world && source.world !== syncedWorldRef) {
        syncedWorldRef = source.world;
        if (typeof sh.setWorld === 'function') sh.setWorld(syncedWorldRef);
        if (typeof tg.setWorld === 'function') tg.setWorld(syncedWorldRef);
      }
      const st = source && typeof source.state === 'function' ? source.state() : null;
      if (cameraRef) cameraRef.getWorldPosition(_camPos);
      tg.update(vfxDt); stepBolts(vfxDt); stepAtkHits(vfxDt); stepZones(vfxDt); stepCC(vfxDt); stepNums(vfxDt); stepObjs(vfxDt); stepRecalls(vfxDt); stepPingBeacons(vfxDt); stepMasteryEmotes(vfxDt); stepReleaseSouls(vfxDt); stepDeadlineAuras(vfxDt); statusFx.update(vfxDt, st); battlefield.update(vfxDt, st, _camPos); objects.update(vfxDt); stepStateDeltas(); pollHp(dtSec); stepStructures(); spr.update(vfxDt); parts.step(vfxDt); sh.update(vfxDt);
      vfxPool.update(vfxDt, cameraRef);
      turretBurst.update(vfxDt);
      if (presentation) presentation.update(vfxDt);
      for (let i = 0; i < activeLightCap; i++) {
        const l = lights[i]; const u = l.userData;
        if (u.t < u.dur) { u.t += vfxDt; l.intensity = u.peak * Math.max(0, 1 - u.t / u.dur) ** 2; }
        else if (l.intensity !== 0) l.intensity = 0;
      }
      shake *= Math.max(0, 1 - dtSec * 9);
    },
    preloadSkills: preloadSkillsList,
    queueMatchWarmup,
    dripWarmup,
    get hasPendingWarmup() { return dripQueue.length > 0; },
    vfxPool,
    warmup,
    clickMark,
    pingWorld,
    triggerCoreCollapse,
    seed,
    evaluateAt,
    setPausedForScreenshot: setPausedForScreenshotFn,
    setReducedMotion: setReducedMotionFn,
    setBloomEnabled: setBloomEnabledFn,
    setQuality,
    setCamera(cam) { cameraRef = cam || cameraRef; vfxPool.setCamera(cameraRef); },
    fxDebug,
    get shakeAmt() { return reducedMotion ? 0 : shake; },
    setViewport(hPx, fov) { parts.setViewport(hPx, fov || (cameraRef && cameraRef.fov) || 40); },
    stats,
    dispose() {
      disposed = true; preloadedSkills.clear(); warmedDeployKeys.clear(); dripQueue.length = 0; dripQueued.clear(); _warmupObjState = null;
      for (const o of offs) { try { o(); } catch (_) { /* ignore */ } }
      for (let i = 0; i < MAX_ATK_HITS; i++) { atkHits[i].active = false; atkHits[i].handler = null; atkHits[i].a = null; atkHits[i].champId = ''; }
      clearRecalls(); clearReleaseSouls(); clearDeadlineAuras(); clearUnitSeen(); structAliveSeen.clear(); coreCollapseFired = false; disposePingBeacons(); disposeMasteryEmotes();
      bolts.length = 0; objs.length = 0; hpSeen.clear(); shieldSeen.clear(); lvSeen.clear(); deadSeen.clear(); silSeen.clear(); epicAliveSeen.clear(); epicInitDone = false;
      lastDmgMeta.clear(); dmgMetaFree.length = 0; numStaggerMap.clear(); ccPopupLast.clear(); towerHeatMap.clear(); recentChampDeaths.length = 0; pendingKillAnnounces.length = 0;
      critSuppressUntil.clear(); zones.length = 0; ccs.length = 0;
      for (const n of nums) { n.sp.material.map = null; root.remove(n.sp); } for (const s of [...nums.map((n) => n.sp), ...numFree]) s.material.dispose(); nums.length = 0; numFree.length = 0;
      for (const t of numTex.values()) t.dispose(); numTex.clear();
      if (impactController && typeof impactController.reset === 'function') impactController.reset();
      statusFx.dispose(); battlefield.dispose();
      vfxPool.dispose(); atlas.dispose();
      objects.dispose(); spr.dispose(); parts.dispose(); sh.dispose(); tg.dispose(); vfxTarget.remove(root);
      turretBurst.dispose(); themedTurrets.clear(); presentation?.dispose();
    },
  };
}
export default createFx;
