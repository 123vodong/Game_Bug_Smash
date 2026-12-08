// shared/moba/recap.js — Pure death recap damage ledger & aggregator shared by
// TeamRoom (online server) and OfflineSim (offline client).
// Author: Duke Nguyen (duc.nguyen@onethesis.com)

import { CHAMPIONS } from './champions.js';
import { ITEMS } from './items.js';
import {
  DEATH_RECAP_WINDOW_MS,
  DEATH_RECAP_MAX_ENTRIES,
  DEATH_RECAP_TOP_SOURCES,
  DEATH_RECAP_TOP_ABILITIES,
} from './rules.js';

const VALID_ENTITY_KINDS = new Set(['champ', 'tower', 'minion', 'epic', 'neutral']);
const HEAL_THREAT_ITEMS = new Set(['gauntlet', 'letter_opener', 'midnight_oil', 'red_pen']);
const COUNTER_POOLS = {
  cc: ['git_revert', 'guardian_backup', 'vpn_hoodie', 'server_rack', 'standing_desk'],
  phys: ['thornmail_rack', 'server_rack', 'standing_desk', 'guardian_backup', 'grievous_linter', 'freeze_frame'],
  physHeal: ['grievous_linter', 'thornmail_rack', 'server_rack', 'standing_desk', 'guardian_backup', 'freeze_frame'],
  magic: ['vpn_hoodie', 'guardian_backup', 'server_rack', 'firewall', 'standing_desk'],
  burst: ['guardian_backup', 'server_rack', 'vpn_hoodie', 'standing_desk', 'freeze_frame', 'thornmail_rack', 'grievous_linter'],
  fallback: ['guardian_backup', 'server_rack', 'vpn_hoodie', 'thornmail_rack', 'standing_desk', 'grievous_linter', 'firewall', 'freeze_frame', 'git_revert'],
};

function sanitizeItemIds(rawItems) {
  if (!rawItems) return [];
  const out = [];
  try {
    for (const id of rawItems) {
      if (typeof id === 'string' && id && Object.hasOwn(ITEMS, id) && !ITEMS[id].consumable) {
        out.push(id);
        if (out.length >= 6) break;
      }
    }
  } catch { /* ignore non-iterable */ }
  return out;
}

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
 * Push a sanitized crowd-control entry into a champion's circular CC ledger (Array or Map<victimId, Array>).
 * Ignores durations < 1 ms and trims oldest entries past maxEntries.
 */
export function recordCcLedger(ledger, victimId, kind, durMs, now = Date.now(), maxEntries = DEATH_RECAP_MAX_ENTRIES) {
  if (!ledger) return null;
  const rawDur = Number(durMs);
  if (!(rawDur >= 1)) return null;
  const vid = String(victimId || '');
  let targetArr = null;
  if (Array.isArray(ledger)) {
    targetArr = ledger;
  } else if (ledger instanceof Map) {
    if (!vid) return null;
    targetArr = ledger.get(vid);
    if (!targetArr) {
      targetArr = [];
      ledger.set(vid, targetArr);
    }
  } else {
    return null;
  }
  const cleanKind = String(kind || 'cc').trim().toLowerCase().slice(0, 24) || 'cc';
  const rec = {
    ts: Number.isFinite(Number(now)) ? Number(now) : Date.now(),
    victimId: vid,
    kind: cleanKind,
    durMs: Math.round(rawDur),
  };
  const cap = Math.max(1, Math.floor(Number(maxEntries) || DEATH_RECAP_MAX_ENTRIES));
  targetArr.push(rec);
  while (targetArr.length > cap) targetArr.shift();
  return rec;
}

/**
 * Recommend the highest-value defensive counter-item for a Death Recap payload,
 * skipping any item the victim already owns (or unique group like active items).
 * Returns `{ itemId, reasonKey }` or `null`.
 */
export function suggestCounterItem(recap, victimItems = []) {
  if (!recap || typeof recap !== 'object') return null;
  const totals = recap.totals || {};
  const phys = Math.max(0, Number(totals.phys) || 0);
  const magic = Math.max(0, Number(totals.magic) || 0);
  const trueDmg = Math.max(0, Number(totals.trueDmg) || 0);
  const sumDmg = phys + magic + trueDmg;
  const totalDmg = Math.max(sumDmg, Math.max(0, Number(recap.totalDmg) || 0));
  const ccMs = Math.max(0, Number(recap.ccMs) || 0);
  const ccCount = Math.max(0, Number(recap.ccCount) || 0);
  if (!(totalDmg > 0) && !(ccMs > 0)) return null;

  const ownedIds = sanitizeItemIds(victimItems);
  const ownedSet = new Set(ownedIds);
  const ownedGroups = new Set();
  for (const id of ownedIds) {
    const grp = ITEMS[id]?.group;
    if (grp) ownedGroups.add(grp);
  }

  const pickFrom = (pool) => {
    for (let i = 0; i < pool.length; i++) {
      const id = pool[i];
      const def = ITEMS[id];
      if (!def || def.consumable) continue;
      if (ownedSet.has(id)) continue;
      if (def.group && ownedGroups.has(def.group)) continue;
      return id;
    }
    return '';
  };

  const denom = Math.max(1, sumDmg || totalDmg);
  const physPct = phys / denom;
  const magicPct = magic / denom;
  const truePct = trueDmg / denom;

  const killerItems = sanitizeItemIds(recap.killerItems);
  let healItemCount = 0;
  for (let i = 0; i < killerItems.length; i++) {
    if (HEAL_THREAT_ITEMS.has(killerItems[i])) healItemCount++;
  }

  let reasonKey = 'recap.reason.burst';
  let pool = COUNTER_POOLS.burst;

  if (ccMs >= 1500 || ccCount >= 2) {
    reasonKey = 'recap.reason.cc';
    pool = COUNTER_POOLS.cc;
  } else if (truePct >= 0.35) {
    reasonKey = 'recap.reason.burst';
    pool = COUNTER_POOLS.burst;
  } else if (physPct >= 0.60) {
    reasonKey = 'recap.reason.phys';
    pool = healItemCount >= 2 ? COUNTER_POOLS.physHeal : COUNTER_POOLS.phys;
  } else if (magicPct >= 0.60) {
    reasonKey = 'recap.reason.magic';
    pool = COUNTER_POOLS.magic;
  }

  const chosen = pickFrom(pool) || pickFrom(COUNTER_POOLS.fallback);
  if (!chosen) return null;
  return { itemId: chosen, reasonKey };
}

/**
 * Build a deterministic Death Recap payload from a champion's damage ledger and optional CC/item context.
 */
export function buildDeathRecap(ledger, killer = null, now = Date.now(), opts = {}) {
  const tsNow = Number.isFinite(Number(now)) ? Number(now) : Date.now();
  const options = (opts && typeof opts === 'object') ? opts : {};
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

  const victimId = options.victimId != null ? String(options.victimId) : '';
  let ccList = null;
  if (Array.isArray(options.ccLedger)) {
    ccList = options.ccLedger;
  } else if (options.ccLedger instanceof Map && victimId) {
    ccList = options.ccLedger.get(victimId) || null;
  }
  let ccMs = 0;
  let ccCount = 0;
  if (Array.isArray(ccList)) {
    for (let i = 0; i < ccList.length; i++) {
      const ce = ccList[i];
      if (!ce || typeof ce !== 'object') continue;
      const dur = Math.round(Number(ce.durMs) || 0);
      if (dur < 1) continue;
      if (victimId && ce.victimId && String(ce.victimId) !== victimId) continue;
      const cts = Number.isFinite(Number(ce.ts)) ? Number(ce.ts) : tsNow;
      if (tsNow - cts <= DEATH_RECAP_WINDOW_MS) {
        ccMs += dur;
        ccCount++;
      }
    }
  }

  const killerItems = sanitizeItemIds(options.killerItems !== undefined ? options.killerItems : killer?.items);
  const recap = {
    ts: tsNow,
    windowMs,
    killerId,
    killerName,
    killerChamp,
    totalDmg,
    totals,
    sources,
    ccMs,
    ccCount,
    killerItems,
    counter: null,
  };
  recap.counter = suggestCounterItem(recap, options.victimItems);
  return recap;
}
