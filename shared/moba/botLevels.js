// shared/moba/botLevels.js — 5-tier bot difficulty ladder shared by server and client.
// Author: Duke Nguyen (duc.nguyen@onethesis.com)

export const BOT_LEVEL_ORDER = ['beginner', 'basic', 'standard', 'advanced', 'expert'];

export const BOT_LEVEL_ALIASES = {
  easy: 'standard',
  normal: 'advanced',
  hard: 'expert',
};

export const DEFAULT_BOT_LEVEL = 'beginner';

export const BOT_LEVEL_META = {
  beginner: {
    id: 'beginner',
    name: 'Beginner',
    shortLabel: 'BEGINNER',
    color: 0x6ee7b7,
    css: '#6ee7b7',
    desc: 'Very gentle bots for first-time players',
    think: [950, 1350],
    aim: [0.08, 0.22],
    aggro: [0.12, 0.28],
    castProb: 0.16,
    spellUse: false,
    retreatHp: 0.45,
    retreatOut: 0.65,
    fightMinHp: 0.60,
    danger: 1.0,
    graceMs: 8 * 60000,
    gankGraceMs: 10 * 60000,
    mercyDeaths: 1,
    mercyMs: 240000,
    readyMul: 0.8,
    shopAny: false,
    botDmgMul: 0.62,
    offlineAimJitter: 170,
    offlineJoinHp: 0.78,
    offlineCastProb: 0.10,
  },
  basic: {
    id: 'basic',
    name: 'Basic',
    shortLabel: 'BASIC',
    color: 0x7ed957,
    css: '#7ed957',
    desc: 'Relaxed pace with forgiving trades',
    think: [680, 960],
    aim: [0.16, 0.36],
    aggro: [0.22, 0.45],
    castProb: 0.30,
    spellUse: false,
    retreatHp: 0.36,
    retreatOut: 0.56,
    fightMinHp: 0.50,
    danger: 1.2,
    graceMs: 6 * 60000,
    gankGraceMs: 7 * 60000,
    mercyDeaths: 2,
    mercyMs: 210000,
    readyMul: 1.15,
    shopAny: false,
    botDmgMul: 0.78,
    offlineAimJitter: 110,
    offlineJoinHp: 0.68,
    offlineCastProb: 0.17,
  },
  standard: {
    id: 'standard',
    name: 'Standard',
    shortLabel: 'STANDARD',
    color: 0x7ec8ff,
    css: '#7ec8ff',
    desc: 'Balanced bots (former Easy tier)',
    think: [480, 680],
    aim: [0.25, 0.50],
    aggro: [0.35, 0.65],
    castProb: 0.45,
    spellUse: false,
    retreatHp: 0.28,
    retreatOut: 0.48,
    fightMinHp: 0.40,
    danger: 1.4,
    graceMs: 4 * 60000,
    gankGraceMs: 5 * 60000,
    mercyDeaths: 2,
    mercyMs: 180000,
    readyMul: 1.5,
    shopAny: false,
    botDmgMul: 1.0,
    offlineAimJitter: 60,
    offlineJoinHp: 0.58,
    offlineCastProb: 0.25,
  },
  advanced: {
    id: 'advanced',
    name: 'Advanced',
    shortLabel: 'ADVANCED',
    color: 0xffd23f,
    css: '#ffd23f',
    desc: 'Sharp teamfighting and spell usage (former Normal)',
    think: [300, 440],
    aim: [0.50, 0.75],
    aggro: [0.50, 0.80],
    castProb: 0.68,
    spellUse: true,
    retreatHp: 0.22,
    retreatOut: 0.42,
    fightMinHp: 0.34,
    danger: 1.65,
    graceMs: 2 * 60000,
    gankGraceMs: 2 * 60000,
    mercyDeaths: 3,
    mercyMs: 120000,
    readyMul: 1.9,
    shopAny: true,
    botDmgMul: 1.0,
    offlineAimJitter: 24,
    offlineJoinHp: 0.50,
    offlineCastProb: 0.36,
  },
  expert: {
    id: 'expert',
    name: 'Expert',
    shortLabel: 'EXPERT',
    color: 0xff6b6b,
    css: '#ff6b6b',
    desc: 'Relentless precision and full combos (former Hard)',
    think: [170, 250],
    aim: [0.80, 0.96],
    aggro: [0.70, 0.95],
    castProb: 0.90,
    spellUse: true,
    retreatHp: 0.16,
    retreatOut: 0.35,
    fightMinHp: 0.25,
    danger: 2.0,
    graceMs: 0,
    gankGraceMs: 0,
    mercyDeaths: Infinity,
    mercyMs: 0,
    readyMul: 2.5,
    shopAny: true,
    botDmgMul: 1.0,
    offlineAimJitter: 0,
    offlineJoinHp: 0.40,
    offlineCastProb: 0.52,
  },
};

export const BOT_SKILL_MMR = {
  basic: 920,
  standard: 1010,
  advanced: 1100,
  expert: 1220,
};

export function normalizeBotLevel(value, fallback = DEFAULT_BOT_LEVEL) {
  const key = String(value || '').trim().toLowerCase();
  if (Object.prototype.hasOwnProperty.call(BOT_LEVEL_META, key)) return key;
  if (Object.prototype.hasOwnProperty.call(BOT_LEVEL_ALIASES, key)) return BOT_LEVEL_ALIASES[key];
  return fallback;
}

export function isBotLevel(value) {
  const key = String(value || '').trim().toLowerCase();
  return Object.prototype.hasOwnProperty.call(BOT_LEVEL_META, key)
    || Object.prototype.hasOwnProperty.call(BOT_LEVEL_ALIASES, key);
}

export function nextBotLevel(current) {
  const lv = normalizeBotLevel(current, DEFAULT_BOT_LEVEL);
  const idx = BOT_LEVEL_ORDER.indexOf(lv);
  return BOT_LEVEL_ORDER[(idx + 1) % BOT_LEVEL_ORDER.length];
}

export function getBotLevelMeta(value) {
  return BOT_LEVEL_META[normalizeBotLevel(value, DEFAULT_BOT_LEVEL)];
}

export function botSkillFor(avgMmr) {
  if (avgMmr < BOT_SKILL_MMR.basic) return 'beginner';
  if (avgMmr < BOT_SKILL_MMR.standard) return 'basic';
  if (avgMmr < BOT_SKILL_MMR.advanced) return 'standard';
  if (avgMmr < BOT_SKILL_MMR.expert) return 'advanced';
  return 'expert';
}
