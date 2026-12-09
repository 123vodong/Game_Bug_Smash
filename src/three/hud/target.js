// Target frame (C6): live stats of the selected champion / unit / structure, dirty-checked (no DOM writes when unchanged).
// Displays champion crest portrait, overflow-safe shield bar, AR + MR, compact item build, and active CC/buff badges.
// Zero raw emojis; all badges render via inline SVG helpers.
// Author: Duke Nguyen (duc.nguyen@onethesis.com)
import { CHAMPIONS, parseKitTags, parseCcTags, CC_TYPES } from '../../../shared/moba/champions.js';
import { ITEMS, itemStats } from '../../../shared/moba/items.js';
import { INHIBITOR, statAt, parseObjectivesState, sprintBonusesFor } from '../../../shared/moba/rules.js';
import { champCrestSvg } from './select-icons.js';
import { hudIconHtml, itemIconHtml } from './shop.js';
import { esc } from './tooltip.js';

const UNIT_NAMES = {
  melee: 'Intern Bug',
  ranged: 'Spam Bug',
  siege: 'Legacy Code',
  super: 'Production Mech',
  siege_bot: 'CI Siege Bot',
  small: 'Stray Bug',
  medium: 'Stubborn Bug',
  big: 'Memory Leak',
  golden: 'Golden Bug',
  herald: 'CI Runner',
  deadline: 'The Deadline',
  dummy: 'Training Dummy',
  pet: 'Pet',
};

const BUFF_BADGES = [
  ['deadline', 'DEADLINE', 'deadlineClock', '#ff5e5e'],
  ['stasis', 'STASIS', 'hourglass', '#f0d58a'],
  ['spellshield', 'SHIELD', 'shieldLock', '#38bdf8'],
  ['grievous', 'GW', 'warn', '#ff7b3b'],
  ['ignited', 'IGNITE', 'active', '#ff7b3b'],
  ['ghost', 'OVERTIME', 'sparkle', '#39c2ff'],
  ['coffee', 'COFFEE', 'coffee', '#52e07a'],
  ['blueBuff', 'BLUE', 'mp', '#60a5fa'],
  ['redBuff', 'RED', 'target', '#f87171'],
  ['lastStand', 'STAND', 'shield', '#f5b841'],
  ['spotted', 'SPOTTED', 'eye', '#ff4040'],
];

const toArr = (a) => (!a ? [] : Array.isArray(a) ? a : Array.from(a));

function hasBuffTag(buffs, tag) {
  if (!buffs || typeof buffs !== 'string') return false;
  return buffs === tag || buffs.startsWith(tag + ',') || buffs.endsWith(',' + tag) || buffs.includes(',' + tag + ',');
}

function resolveChampMr(c, def, itemsArr, st) {
  if (Number.isFinite(c.mr)) return Math.round(c.mr);
  const b = (def && def.base) || {};
  const g = (def && def.growth) || {};
  const it = itemsArr.length ? itemStats(itemsArr) : null;
  let mr = statAt(b.mr || 30, g.mr || 1.2, c.level || 1) + ((it && it.mr) || 0);
  if (st && st.objectivesJson) {
    const obj = parseObjectivesState(st.objectivesJson);
    const stacks = c.team === 'blue' ? obj.b : (c.team === 'red' ? obj.r : 0);
    const sb = stacks > 0 ? sprintBonusesFor(stacks) : null;
    if (sb && sb.mrPct) mr *= (1 + sb.mrPct);
  }
  return Math.round(mr);
}

function collectChampBadges(c, kt, srvNow) {
  const out = [];
  const push = (label, icon, col) => {
    if (out.length >= 5) return;
    out.push({ label, icon, col });
  };
  const tags = c.buffs || '';
  const ccs = tags ? parseCcTags(tags) : [];
  if ((c.stunnedUntil || 0) > srvNow) push('STUN', 'stun', '#ffd23f');
  if ((c.rootedUntil || 0) > srvNow) push('ROOT', 'lock', '#52e07a');
  for (let i = 0; i < ccs.length; i++) {
    const k = ccs[i];
    if ((k === 'stun' && (c.stunnedUntil || 0) > srvNow) || (k === 'root' && (c.rootedUntil || 0) > srvNow)) continue;
    const ty = CC_TYPES[k];
    const col = ty && Number.isFinite(ty.color) ? '#' + ((ty.color >>> 0) & 0xffffff).toString(16).padStart(6, '0') : '#ffd23f';
    const ic = k === 'silence' ? 'silence' : (k === 'fear' || k === 'charm' || k === 'taunt' ? 'retreat' : 'stun');
    push(String((ty && ty.label) || k).toUpperCase().slice(0, 8), ic, col);
  }
  if ((c.slowUntil || 0) > srvNow) push(`SLOW ${c.slowPct | 0}%`, 'rankDown', '#7ec8ff');
  if (c.stealthed || hasBuffTag(tags, 'stealth')) push('STEALTH', 'bush', '#52e07a');
  if (tags) {
    for (let i = 0; i < BUFF_BADGES.length; i++) {
      const [key, lbl, ic, col] = BUFF_BADGES[i];
      if (hasBuffTag(tags, key)) push(lbl, ic, col);
    }
  }
  if (kt) {
    if (kt.bleed) push(`BLEED x${kt.bleed}`, 'warn', '#ff5a5a');
    if (kt.crunch && +kt.crunch > 0) push(`CRUNCH ${kt.crunch}/3`, 'sparkle', '#9b6bff');
    if (kt.growth && +kt.growth > 0) push(`GROWTH x${kt.growth}`, 'rankUp', '#5fd35f');
    if (kt.cv && +kt.cv > 0) push(`CV x${kt.cv}`, 'clipboard', '#ff7eb6');
    if (kt.grapple) push(`GRAPPLE x${kt.grapple}`, 'target', '#f2a900');
    if (kt.budget && +kt.budget >= 0) push(`BUDGET ${kt.budget}%`, 'gold', '#f4e04d');
    if (kt.charge) push('UNSTOP', 'active', '#ff5252');
    if (kt.live) push('LIVE', 'sparkle', '#ff2d2d');
  }
  return out;
}

export function createTarget({ parent }) {
  const el = document.createElement('div');
  el.className = 'bsh-target';
  el.hidden = true;
  el.innerHTML = '<div class="tg-top">'
    + '<div class="tg-ico"><span class="tg-ic-in"></span><span class="tg-lv bsh-mono" hidden></span></div>'
    + '<div class="tg-meta">'
    + '<div class="tt"><span class="tn bsh-stroke"></span><span class="ts bsh-mono"></span></div>'
    + '<div class="tb hp"><i class="hp-f"></i><i class="sh-f"></i><b></b></div>'
    + '<div class="tb mp"><i class="mp-f"></i><b></b></div>'
    + '</div></div>'
    + '<div class="tx bsh-mono"></div>'
    + '<div class="tg-items" hidden></div>'
    + '<div class="tg-badges bsh-mono" hidden></div>';
  parent.appendChild(el);
  const q = (s) => el.querySelector(s);
  const icoWrap = q('.tg-ico');
  const icoIn = q('.tg-ic-in');
  const lvEl = q('.tg-lv');
  const tn = q('.tn');
  const ts = q('.ts');
  const hpb = q('.tb.hp');
  const hpFill = hpb.querySelector('.hp-f');
  const shFill = hpb.querySelector('.sh-f');
  const hpTxt = hpb.querySelector('b');
  const mpb = q('.tb.mp');
  const mpFill = mpb.querySelector('.mp-f');
  const mpTxt = mpb.querySelector('b');
  const tx = q('.tx');
  const itemsEl = q('.tg-items');
  const badgesEl = q('.tg-badges');
  let sig = '', icoSig = '', itemsSig = '', badgesSig = '';

  function set(info) {
    if (!info) {
      if (!el.hidden) el.hidden = true;
      sig = '';
      return;
    }
    const hp = Math.max(0, Math.round(info.hp || 0));
    const mhp = Math.max(1, Math.round(info.maxHp || 1));
    const sh = Math.max(0, Math.round(info.shield || 0));
    const mp = Math.max(0, Math.round(info.mana || 0));
    const mmp = Math.max(0, Math.round(info.maxMana || 0));
    const itemsList = Array.isArray(info.items) ? info.items : [];
    const badgesList = Array.isArray(info.badges) ? info.badges : [];
    const nextIcoSig = `${info.champ || ''}|${info.iconKey || ''}|${info.iconCol || ''}|${info.level || ''}`;
    const nextItemsSig = itemsList.join(',');
    const nextBadgesSig = badgesList.map((b) => `${b.label}:${b.icon}:${b.col}`).join('|');
    const s = `${info.rel}|${info.name}|${info.sub}|${hp}/${mhp}+${sh}|${mp}/${mmp}|${info.stats}|${nextIcoSig}|${nextItemsSig}|${nextBadgesSig}`;
    if (s === sig && !el.hidden) return;
    sig = s;

    el.className = `bsh-target ${info.rel === 'enemy' ? 'enemy' : info.rel === 'neutral' ? 'neutral' : ''}`;
    tn.textContent = info.name || 'Target';
    ts.textContent = info.sub || '';

    if (nextIcoSig !== icoSig) {
      icoSig = nextIcoSig;
      if (info.champ && CHAMPIONS[info.champ]) {
        icoWrap.hidden = false;
        icoWrap.classList.add('is-champ');
        icoIn.innerHTML = champCrestSvg(info.champ, 36);
        lvEl.hidden = !(info.level > 0);
        if (info.level > 0) lvEl.textContent = String(info.level | 0);
      } else if (info.iconKey) {
        icoWrap.hidden = false;
        icoWrap.classList.remove('is-champ');
        icoIn.innerHTML = hudIconHtml(info.iconKey, 22, info.iconCol || '#8ea3b0');
        lvEl.hidden = true;
      } else {
        icoWrap.hidden = true;
        icoIn.innerHTML = '';
        lvEl.hidden = true;
      }
    }

    const hpFrac = Math.max(0, Math.min(1, (info.hp || 0) / mhp));
    hpFill.style.width = `${(hpFrac * 100).toFixed(1)}%`;
    if (sh > 0) {
      const shFrac = Math.min(1, sh / mhp);
      const ovf = hpFrac + shFrac > 1;
      shFill.classList.toggle('ovf', ovf);
      if (ovf) {
        shFill.style.left = 'auto';
        shFill.style.right = '0px';
      } else {
        shFill.style.right = 'auto';
        shFill.style.left = `${(hpFrac * 100).toFixed(1)}%`;
      }
      shFill.style.width = `${(shFrac * 100).toFixed(1)}%`;
    } else {
      shFill.classList.remove('ovf');
      shFill.style.width = '0%';
    }
    hpTxt.textContent = `HP ${hp} / ${mhp}${sh > 0 ? ` (+${sh})` : ''}`;

    mpb.hidden = !(mmp > 0);
    if (mmp > 0) {
      mpFill.style.width = `${Math.max(0, Math.min(1, (info.mana || 0) / mmp)) * 100}%`;
      mpTxt.textContent = `MP ${mp} / ${mmp}`;
    }

    tx.textContent = info.stats || '';

    if (nextItemsSig !== itemsSig) {
      itemsSig = nextItemsSig;
      if (itemsList.length > 0) {
        itemsEl.hidden = false;
        itemsEl.innerHTML = itemsList.map((id) => (
          `<span class="tg-it" title="${esc(ITEMS[id].name)}">${itemIconHtml(id, 20)}</span>`
        )).join('');
      } else {
        itemsEl.hidden = true;
        itemsEl.innerHTML = '';
      }
    }

    if (nextBadgesSig !== badgesSig) {
      badgesSig = nextBadgesSig;
      if (badgesList.length > 0) {
        badgesEl.hidden = false;
        badgesEl.innerHTML = badgesList.map((b) => (
          `<span class="tg-b" style="--bc:${esc(b.col)}">${hudIconHtml(b.icon, 10, b.col)}<b>${esc(b.label)}</b></span>`
        )).join('');
      } else {
        badgesEl.hidden = true;
        badgesEl.innerHTML = '';
      }
    }

    el.hidden = false;
  }

  /** Resolve `id` against the state; returns false when the target is gone (caller should clear its selection). */
  function update(st, id, myTeam, srvNowArg) {
    if (!id || !st) { set(null); return false; }
    const srvNow = Number.isFinite(srvNowArg) ? srvNowArg : Date.now();
    const c = st.champions && st.champions.get && st.champions.get(id);
    if (c) {
      if (c.dead) { set(null); return false; }
      const def = CHAMPIONS[c.champ];
      const kt = parseKitTags(c.buffs);
      const bounty = Number(kt.bounty) || 0;
      const itemsArr = toArr(c.items).filter((itId) => typeof itId === 'string' && ITEMS[itId]).slice(0, 6);
      const mr = resolveChampMr(c, def, itemsArr, st);
      const badges = collectChampBadges(c, kt, srvNow);
      if (bounty > 0 && badges.length < 5) badges.unshift({ label: `+${bounty}g`, icon: 'gold', col: '#ffd23f' });
      const subBase = (def && def.role) ? def.role : `Lv.${c.level || 1}`;
      set({
        name: c.name || (def && def.name) || 'Champion',
        sub: bounty > 0 ? `${subBase} · BOUNTY` : subBase,
        rel: c.team === myTeam ? 'ally' : 'enemy',
        champ: c.champ || '',
        level: c.level || 1,
        hp: c.hp,
        maxHp: c.maxHp,
        shield: c.shield || 0,
        mana: c.mana,
        maxMana: c.maxMana,
        stats: `AD ${Math.round(c.ad || 0)} · AP ${Math.round(c.ap || 0)} · AR ${Math.round(c.armor || 0)} · MR ${mr} · MS ${Math.round(c.ms || 0)}`,
        items: itemsArr,
        badges,
      });
      return true;
    }
    const u = st.units && st.units.get && st.units.get(id);
    if (u) {
      if (!u.alive) { set(null); return false; }
      const rel = u.team === myTeam ? 'ally' : (u.team === 'blue' || u.team === 'red' ? 'enemy' : 'neutral');
      const iconKey = u.kind === 'deadline' ? 'deadlineClock'
        : u.kind === 'golden' ? 'goldenBug'
          : (u.kind === 'herald' || u.kind === 'siege_bot' || u.kind === 'super') ? 'bot'
            : u.kind === 'dummy' ? 'target' : 'bug';
      const iconCol = u.kind === 'deadline' ? '#ff5e5e'
        : u.kind === 'golden' ? '#f0d58a'
          : u.kind === 'herald' ? '#ff9800'
            : rel === 'enemy' ? '#ff5e5e' : rel === 'ally' ? '#39c2ff' : '#f0d58a';
      const mrPart = Number.isFinite(u.mr) ? ` · MR ${Math.round(u.mr)}` : '';
      set({
        name: UNIT_NAMES[u.kind] || u.kind || 'Unit',
        sub: rel.toUpperCase(),
        rel,
        iconKey,
        iconCol,
        hp: u.hp,
        maxHp: u.maxHp,
        shield: u.shield || 0,
        mana: 0,
        maxMana: 0,
        stats: `ATK ${Math.round(u.ad || 0)} · AR ${Math.round(u.armor || 0)}${mrPart} · MS ${Math.round(u.ms || 0)}`,
      });
      return true;
    }
    const s = st.structures && st.structures.get && st.structures.get(id);
    if (s) {
      if (!s.alive) { set(null); return false; }
      const rel = s.team === myTeam ? 'ally' : 'enemy';
      const isCore = s.kind === 'core';
      const isInhib = s.kind === 'inhibitor';
      const name = isCore ? 'Production Server' : isInhib ? 'Deploy Gate' : 'Firewall Tower';
      const sub = s.invulnerable ? 'INVULNERABLE' : rel.toUpperCase();
      const iconKey = isCore ? 'crown' : isInhib ? 'inhibitor' : 'tower';
      const iconCol = rel === 'enemy' ? '#ff5e5e' : '#39c2ff';
      const stats = isCore
        ? (s.invulnerable ? 'Core Objective · INVULNERABLE' : 'Core Objective · Destroy to win')
        : isInhib
          ? `Deploy Gate · AR ${Math.round(INHIBITOR.armor || 20)} · ${s.invulnerable ? 'INVULNERABLE' : 'Blocks Super Minions'}`
          : `ATK ${Math.round(s.atk || 120)} · RNG ${Math.round(s.range || 600)}${s.invulnerable ? ' · INVULNERABLE' : ''}`;
      set({
        name,
        sub,
        rel,
        iconKey,
        iconCol,
        hp: s.hp,
        maxHp: s.maxHp,
        mana: 0,
        maxMana: 0,
        stats,
        badges: s.invulnerable ? [{ label: 'INVULN', icon: 'shieldLock', col: '#0ac8b9' }] : [],
      });
      return true;
    }
    set(null);
    return false;
  }

  return { el, set, update, dispose() { el.remove(); } };
}
