// shared/moba/recap.js — Pure death recap damage ledger & aggregator shared by
// TeamRoom (online server) and OfflineSim (offline client).
// Author: Duke Nguyen (duc.nguyen@onethesis.com)

import { CHAMPIONS } from './champions.js';
import {
  DEATH_RECAP_WINDOW_MS,
  DEATH_RECAP_MAX_ENTRIES,
  DEATH_RECAP_TOP_SOURCES,
  DEATH_RECAP_TOP_ABILITIES,
} from './rules.js';

const VALID_ENTITY_KINDS = new Set(['champ', 'tower', 'minion', 'epic', 'neutral']);

function normalizeEntityKind(entityKind, champ = '') {
  if (VALID_ENTITY_KINDS.has(entityKind)) return entityKind;
  if (entityKind === 'struct') return 'tower';
  return champ ? 'champ' : 'neutral';
}

function normalizeDmgType(dmgType) {
  if (dmgType === 'true') return 'true';
  if (dmgType === 'magic') return 'magic';
  return 'physical';
}

function resolveAbilityLabel(champ, slot, kind, label, entityKind) {
  if (typeof label === 'string' && label.trim()) return label.trim();
  const s = String(slot || '').toLowerCase();
  const k = String(kind || '').toLowerCase();
  const chDef = champ ? CHAMPIONS[champ] : null;
  if (s && chDef?.skills?.[s]?.name) return chDef.skills[s].name;
  if (s === 'tower' || k === 'tower' || entityKind === 'tower') return 'Turret Fire';
  if (s === 'epic' || k === 'epic' || entityKind === 'epic') return 'Epic Boss';
  if (s === 'minion' || k === 'minion' || entityKind === 'minion') return 'Sprint Minions';
  if (s === 'd' || s === 'f' || s === 'spell' || k === 'burn' || k === 'ignite' || k === 'spell') {
    return 'Ignite / Hotfix';
  }
  if (s === 'item' || k === 'item') return 'Item Proc';
  if (s === 'p' || k === 'passive' || k === 'bleed') return chDef?.passive?.name || 'Passive';
  if (s === 'pet' || k === 'pet') return chDef?.pet?.name || 'Passive';
  if (s === 'aa' || k === 'atk') return 'Basic Attack';
  return 'Basic Attack';
}

function fallbackSourceName(champ, entityKind) {
  if (champ && CHAMPIONS[champ]?.name) return CHAMPIONS[champ].name;
  if (entityKind === 'tower') return 'Turret Fire';
  if (entityKind === 'minion') return 'Sprint Minions';
  if (entityKind === 'epic') return 'Epic Boss';
  return 'Unknown';
}

function resolveKillerMeta(killer) {
  if (!killer || typeof killer !== 'object') return null;
  const id = String(killer.id ?? killer.sourceId ?? '');
  if (!id) return null;
  const champ = String(killer.champ || '');
  let entityKind = killer.entityKind;
  if (!VALID_ENTITY_KINDS.has(entityKind)) {
    if (killer.etype === 'champ' || champ) entityKind = 'champ';
    else if (killer.etype === 'struct' || killer.kind === 'tower' || killer.kind === 'core') entityKind = 'tower';
    else if (killer.kind === 'golden' || killer.kind === 'deadline') entityKind = 'epic';
    else if (killer.utype === 'minion' || killer.kind === 'melee' || killer.kind === 'ranged' || killer.kind === 'siege') {
      entityKind = 'minion';
    } else {
      entityKind = 'neutral';
    }
  }
  const name = String(killer.name ?? killer.sourceName ?? '') || fallbackSourceName(champ, entityKind);
  return { id, name, champ, entityKind };
}

/**
 * Push a sanitized damage entry into a champion's circular damage ledger.
 * Ignores entries with amount < 1 and trims oldest entries past maxEntries.
 */
export function recordDamageLedger(ledger, entry, maxEntries = DEATH_RECAP_MAX_ENTRIES) {
  if (!Array.isArray(ledger) || !entry || typeof entry !== 'object') return null;
  const rawAmount = Number(entry.amount);
  if (!(rawAmount >= 1)) return null;
  const amount = Math.round(rawAmount);
  const champ = String(entry.champ || '');
  const entityKind = normalizeEntityKind(entry.entityKind, champ);
  const rec = {
    ts: Number.isFinite(Number(entry.ts)) ? Number(entry.ts) : Date.now(),
    sourceId: String(entry.sourceId || 'unknown'),
    sourceName: String(entry.sourceName || '') || fallbackSourceName(champ, entityKind),
    champ,
    entityKind,
    slot: String(entry.slot || ''),
    kind: String(entry.kind || 'atk'),
    dmgType: normalizeDmgType(entry.dmgType),
    amount,
  };
  if (typeof entry.label === 'string' && entry.label.trim()) {
    rec.label = entry.label.trim().slice(0, 48);
  }
  const cap = Math.max(1, Math.floor(Number(maxEntries) || DEATH_RECAP_MAX_ENTRIES));
  ledger.push(rec);
  while (ledger.length > cap) ledger.shift();
  return rec;
}

/**
 * Build a deterministic Death Recap payload from a champion's damage ledger.
 */
export function buildDeathRecap(ledger, killer = null, now = Date.now()) {
  const tsNow = Number.isFinite(Number(now)) ? Number(now) : Date.now();
  const entries = [];
  if (Array.isArray(ledger)) {
    for (let i = 0; i < ledger.length; i++) {
      const e = ledger[i];
      if (!e || typeof e !== 'object') continue;
      const amt = Math.round(Number(e.amount) || 0);
      if (amt < 1) continue;
      const ets = Number.isFinite(Number(e.ts)) ? Number(e.ts) : tsNow;
      if (tsNow - ets <= DEATH_RECAP_WINDOW_MS) {
        entries.push({ ...e, ts: ets, amount: amt });
      }
    }
  }

  let minTs = Infinity;
  const totals = { phys: 0, magic: 0, trueDmg: 0 };
  const bySource = new Map();

  for (let i = 0; i < entries.length; i++) {
    const e = entries[i];
    if (e.ts < minTs) minTs = e.ts;
    const dmgType = normalizeDmgType(e.dmgType);
    if (dmgType === 'true') totals.trueDmg += e.amount;
    else if (dmgType === 'magic') totals.magic += e.amount;
    else totals.phys += e.amount;

    const sourceId = String(e.sourceId || 'unknown');
    const champ = String(e.champ || '');
    const entityKind = normalizeEntityKind(e.entityKind, champ);
    let src = bySource.get(sourceId);
    if (!src) {
      src = {
        id: sourceId,
        name: String(e.sourceName || '') || fallbackSourceName(champ, entityKind),
        champ,
        entityKind,
        isKiller: false,
        total: 0,
        phys: 0,
        magic: 0,
        trueDmg: 0,
        _lines: new Map(),
      };
      bySource.set(sourceId, src);
    } else {
      if (!src.name && e.sourceName) src.name = String(e.sourceName);
      if (!src.champ && champ) src.champ = champ;
    }

    src.total += e.amount;
    if (dmgType === 'true') src.trueDmg += e.amount;
    else if (dmgType === 'magic') src.magic += e.amount;
    else src.phys += e.amount;

    const slot = String(e.slot || '');
    const kind = String(e.kind || 'atk');
    const rawLabel = typeof e.label === 'string' ? e.label.trim() : '';
    const lineKey = `${slot}|${rawLabel || kind}|${dmgType}`;
    let line = src._lines.get(lineKey);
    if (!line) {
      line = {
        label: resolveAbilityLabel(src.champ, slot, kind, rawLabel, src.entityKind),
        slot,
        kind,
        dmg: 0,
        dmgType,
      };
      src._lines.set(lineKey, line);
    }
    line.dmg += e.amount;
  }

  let killerMeta = resolveKillerMeta(killer);
  if (!killerMeta && entries.length > 0) {
    const last = entries[entries.length - 1];
    const champ = String(last.champ || '');
    const entityKind = normalizeEntityKind(last.entityKind, champ);
    killerMeta = {
      id: String(last.sourceId || 'unknown'),
      name: String(last.sourceName || '') || fallbackSourceName(champ, entityKind),
      champ,
      entityKind,
    };
  }

  let killerId = killerMeta ? killerMeta.id : '';
  let killerName = killerMeta ? killerMeta.name : '';
  let killerChamp = killerMeta ? killerMeta.champ : '';

  if (killerId && bySource.has(killerId)) {
    const kSrc = bySource.get(killerId);
    kSrc.isKiller = true;
    if (!killerName) killerName = kSrc.name;
    if (!killerChamp) killerChamp = kSrc.champ;
  } else if (killerId && killerMeta) {
    bySource.set(killerId, {
      id: killerMeta.id,
      name: killerMeta.name,
      champ: killerMeta.champ,
      entityKind: killerMeta.entityKind,
      isKiller: true,
      total: 0,
      phys: 0,
      magic: 0,
      trueDmg: 0,
      _lines: new Map(),
    });
  }

  const allSources = [...bySource.values()].sort((a, b) => {
    if (b.total !== a.total) return b.total - a.total;
    if (a.isKiller !== b.isKiller) return a.isKiller ? -1 : 1;
    return a.id < b.id ? -1 : (a.id > b.id ? 1 : 0);
  });

  const topSources = allSources.slice(0, DEATH_RECAP_TOP_SOURCES);
  if (killerId && !topSources.some((s) => s.id === killerId)) {
    const killerSrc = bySource.get(killerId);
    if (killerSrc) {
      if (topSources.length >= DEATH_RECAP_TOP_SOURCES) {
        topSources[DEATH_RECAP_TOP_SOURCES - 1] = killerSrc;
      } else {
        topSources.push(killerSrc);
      }
    }
  }

  const sources = topSources.map((s) => ({
    id: s.id,
    name: s.name,
    champ: s.champ,
    entityKind: s.entityKind,
    isKiller: !!s.isKiller,
    total: s.total,
    phys: s.phys,
    magic: s.magic,
    trueDmg: s.trueDmg,
    breakdown: [...s._lines.values()]
      .sort((a, b) => b.dmg - a.dmg)
      .slice(0, DEATH_RECAP_TOP_ABILITIES),
  }));

  const windowMs = entries.length ? Math.max(100, Math.round(tsNow - minTs)) : 0;
  const totalDmg = totals.phys + totals.magic + totals.trueDmg;

  return {
    ts: tsNow,
    windowMs,
    killerId,
    killerName,
    killerChamp,
    totalDmg,
    totals,
    sources,
  };
}
