// hud/scoreboard.js - STANDUP BOARD (TAB, hold): both teams, champion, spells, rank, augments,
// level, K/D/A/CS, gold, live DMG & WARDS telemetry, items, towers. Zero raw emojis.
// Author: Duke Nguyen (duc.nguyen@onethesis.com)
//
// createScoreboard({root, source}) -> {set(on), isOpen(), update(now) (<= 4 Hz repaint while open), dispose()}
import { CHAMPIONS, parseKitTags } from '../../../shared/moba/champions.js';
import { ITEMS } from '../../../shared/moba/items.js';
import { SPELLS } from '../../../shared/moba/spells.js';
import { AUGMENTS, RARITY_COLOR } from '../../../shared/moba/augments.js';
import { TEAM_INFO, TEAM_SIZE, INVENTORY_SLOTS, STATS_REQ_COOLDOWN_MS, parseBounties } from '../../../shared/moba/rules.js';
import { t, onLangChange } from '../../core/I18n.js';
import { esc } from './tooltip.js';
import { hudIconHtml, statIconHtml, itemIconHtml, teamIconHtml } from './shop.js';
import { champCrestSvg, spellIconHtml } from './select-icons.js';
import { augmentIconHtml } from './augment-spell-icons.js';

const toArr = (a) => (!a ? [] : Array.isArray(a) ? a : Array.from(a));
const LANE_ORDER = ['top', 'jungle', 'mid', 'bot', 'support'];
const laneRank = (champId) => {
  const lane = CHAMPIONS[champId] && CHAMPIONS[champId].lane;
  const i = LANE_ORDER.indexOf(lane);
  return i < 0 ? LANE_ORDER.length : i;
};

const fmtCompactDmg = (val) => {
  const n = Math.max(0, Math.round(Number(val) || 0));
  if (n >= 1000) return `${(n / 1000).toFixed(1)}k`;
  return String(n);
};

const hexColor = (num, fallback = '#f0d58a') => (
  Number.isFinite(num) ? '#' + ((num >>> 0) & 0xffffff).toString(16).padStart(6, '0') : fallback
);

const BOARD_CSS_ID = 'bsx-board-v2-css';
const BOARD_CSS = `
#bsh-root .sbscore b,
#bsh-root .sbt b,
#bsh-root .sbt span,
#bsh-root .sbt-you,
#bsh-root .sbfoot,
#bsh-root .sbh > span,
#bsh-root .sbr .nm b,
#bsh-root .sbr .nm .sub {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
#bsh-root .sbr .nm b { display: inline-flex; max-width: 100%; }
#bsh-root .sbr .nm .sbr-name-txt { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
#bsh-root .sbr .nm .sbr-bounty {
  display: inline-flex; align-items: center; gap: 2px; flex-shrink: 0;
  margin-left: 3px; padding: 1px 5px; border-radius: 3px;
  background: linear-gradient(180deg, #4a3408, #241703);
  border: 1px solid #f0d58a; color: #ffe89e;
  font: 800 9.5px/1 Consolas, "Courier New", monospace;
  font-variant-numeric: tabular-nums; letter-spacing: 0.02em;
}
#bsh-root .sbr .nm .sub { gap: 3px; flex-wrap: nowrap; }
#bsh-root .sbr-sp { display: inline-flex; align-items: center; vertical-align: middle; line-height: 0; border-radius: 3px; overflow: hidden; }
#bsh-root .sbr-aug {
  display: inline-flex; align-items: center; justify-content: center;
  padding: 0; border-radius: 3px; line-height: 0; overflow: hidden;
  background: rgba(6,11,18,.82);
  border: 1px solid color-mix(in srgb, var(--ac, #f0d58a) 55%, transparent);
}
#bsh-root .sbr .nm em {
  display: inline-flex; align-items: center; justify-content: center;
  position: relative; flex: 0 0 24px; width: 24px; height: 24px;
}
#bsh-root .sbr .nm em sub {
  position: absolute; right: -4px; bottom: -4px;
  background: rgba(6,11,18,.92); border-radius: 50%; padding: 1px;
  display: inline-flex;
}
#bsh-root .sbh,
#bsh-root .sbr {
  grid-template-columns: minmax(0, 1fr) 24px 62px 28px 42px 46px 34px 134px;
  gap: 4px;
  padding: 4px 6px;
}
#bsh-root .sbh .sbd-dmg,
#bsh-root .sbh .sbd-wards,
#bsh-root .sbr .sbd-dmg,
#bsh-root .sbr .sbd-wards {
  justify-content: flex-end;
  text-align: right;
  font-family: Consolas, monospace;
  font-variant-numeric: tabular-nums;
}
#bsh-root .sbr .sbd-dmg { color: #f6c978; font-weight: 700; }
#bsh-root .sbr .sbd-wards { color: #5ef2e6; }
#bsh-root .sbr .it { display: flex; gap: 2px; justify-content: flex-end; }
#bsh-root .sbr .it i {
  display: inline-flex; align-items: center; justify-content: center;
  width: 21px; height: 21px; line-height: 1;
  background: var(--ink-0, #060b12);
  border: 1px solid var(--steel-line, rgba(72,114,132,.42));
  border-radius: 2px;
}
#bsh-root .bsx-board {
  display: flex;
  flex-direction: column;
  max-height: calc(100vh - 20px);
  max-width: calc(100vw - 12px);
  box-sizing: border-box;
}
#bsh-root .sbcols {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  overflow-x: hidden;
}
#bsh-root .sb-close { display: none; }
#bsh-root .sbfoot { justify-content: center; width: 100%; flex-wrap: wrap; gap: 6px; }
@media (max-width: 900px) {
  #bsh-root .sbd-wards { display: none !important; }
  #bsh-root .sbh,
  #bsh-root .sbr {
    grid-template-columns: minmax(0, 1fr) 24px 60px 28px 42px 44px 128px;
  }
}
@media (max-width: 760px) {
  #bsh-root .sbh,
  #bsh-root .sbr {
    grid-template-columns: minmax(0, 1fr) 24px 58px 28px 40px 44px;
  }
  #bsh-root .sbr .it,
  #bsh-root .sbh .it { display: none; }
}
@media (max-width: 760px), (max-height: 460px) {
  #bsh-root .bsx-board { pointer-events: auto; }
  #bsh-root .sb-close {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 40px;
    min-height: 40px;
    padding: 0 10px;
    border-radius: 4px;
    background: rgba(12, 24, 35, 0.92);
    border: 1px solid rgba(240, 213, 138, 0.55);
    color: #f0d58a;
    font: 800 11px/1 Consolas, monospace;
    letter-spacing: 0.06em;
    cursor: pointer;
    justify-self: end;
  }
  #bsh-root .sbhead .sbrh { display: none; }
}
@media (max-height: 460px) {
  #bsh-root .bsx-board {
    max-height: calc(100vh - 16px);
    width: min(824px, calc(100vw - 16px));
    padding: 6px 8px;
  }
  #bsh-root .sbhead { gap: 6px; }
  #bsh-root .sbcols { margin-top: 4px; gap: 6px; }
  #bsh-root .sbt { padding: 3px 6px; font-size: 10.5px; }
  #bsh-root .sbh,
  #bsh-root .sbr { padding: 2px 5px; gap: 3px; font-size: 10.5px; }
  #bsh-root .sbr .nm em { flex: 0 0 18px; width: 18px; height: 18px; }
  #bsh-root .sbr .nm .sub { font-size: 9.5px; }
  #bsh-root .sbfoot { display: none; }
}
@media (max-height: 460px) and (min-width: 640px) {
  #bsh-root .sbcols { grid-template-columns: 1fr 1fr; }
  #bsh-root .sbd-wards,
  #bsh-root .sbr .it,
  #bsh-root .sbh .it { display: none !important; }
  #bsh-root .sbh,
  #bsh-root .sbr {
    grid-template-columns: minmax(0, 1fr) 22px 66px 32px 42px 42px;
    gap: 6px;
  }
  #bsh-root .sbh .kda,
  #bsh-root .sbr .kda { white-space: nowrap; text-align: center; }
  #bsh-root .sbh .cs,
  #bsh-root .sbr .cs { padding-left: 4px; text-align: right; }
}
@media (max-width: 520px) {
  #bsh-root .bsx-board {
    width: min(378px, calc(100vw - 12px));
    max-height: calc(100vh - 20px);
    padding: 8px;
  }
  #bsh-root .sbhead { grid-template-columns: minmax(0, 1fr) auto; gap: 6px; }
  #bsh-root .sbhead .sbl { display: none; }
  #bsh-root .sbscore { font-size: 12px; gap: 5px; justify-content: flex-start; overflow: hidden; }
  #bsh-root .sbcols { grid-template-columns: 1fr; gap: 6px; }
  #bsh-root .sbt { flex-wrap: wrap; gap: 4px; padding: 5px 6px; font-size: 10.5px; }
  #bsh-root .sbd-wards,
  #bsh-root .sbr .cs,
  #bsh-root .sbh .cs,
  #bsh-root .sbr .it,
  #bsh-root .sbh .it { display: none !important; }
  #bsh-root .sbh,
  #bsh-root .sbr {
    grid-template-columns: minmax(0, 1fr) 22px 54px 38px 40px;
    gap: 3px;
    padding: 4px 5px;
    font-size: 11px;
  }
  #bsh-root .sbr .nm em { flex: 0 0 20px; width: 20px; height: 20px; }
  #bsh-root .sbr .nm .sub { overflow: hidden; text-overflow: ellipsis; max-width: 100%; }
  #bsh-root .sbfoot { font-size: 10px; margin-top: 5px; }
}
`;

function ensureBoardCss() {
  if (typeof document === 'undefined' || document.getElementById(BOARD_CSS_ID)) return;
  const st = document.createElement('style');
  st.id = BOARD_CSS_ID;
  st.textContent = BOARD_CSS;
  document.head.appendChild(st);
}

const _sbCrestImgCache = new Map();
function sbCrestImg(champId, size = 22) {
  const ck = `${champId}:${size}`;
  let out = _sbCrestImgCache.get(ck);
  if (out === undefined) {
    const raw = champCrestSvg(champId, size);
    const withNs = /\bxmlns=/i.test(raw) ? raw : raw.replace(/<svg\b/i, '<svg xmlns="http://www.w3.org/2000/svg"');
    const uri = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(withNs)}`;
    out = `<img src="${uri}" width="${size}" height="${size}" alt="" draggable="false" style="display:block;width:${size}px;height:${size}px">`;
    _sbCrestImgCache.set(ck, out);
  }
  return out;
}

export function createScoreboard({ root, source }) {
  ensureBoardCss();
  const box = document.createElement('div'); box.className = 'bsx-board'; box.hidden = true; root.appendChild(box);
  let open = false, nextAt = 0, cacheAt = 0, lastReqAt = 0, disposed = false, lastBoxHtml = '';
  const goldSeen = new Map();
  const statsById = new Map();
  const tcss = (t0) => (TEAM_INFO[t0] && TEAM_INFO[t0].css) || (t0 === 'blue' ? '#39c2ff' : '#ff5e5e');

  const offStats = source.on ? source.on('matchStats', (m) => {
    if (disposed || !m || !Array.isArray(m.rows)) return;
    for (const r of m.rows) {
      if (r && r.id != null) statsById.set(String(r.id), r);
    }
    if (open) paint();
  }) : null;

  function requestStatsIfStale() {
    const now = Date.now();
    if (now - lastReqAt < STATS_REQ_COOLDOWN_MS) return;
    lastReqAt = now;
    try { source.send?.('statsReq', {}); } catch (_) { /* closed */ }
  }

  function snapshotGold() {
    const st = (source.kind === 'offline' && source.sim && source.sim.state) || source.state();
    if (!st || !st.champions || !st.champions.forEach) return;
    st.champions.forEach((c, id) => { if (c && c.gold != null) goldSeen.set(id, c.gold | 0); });
  }

  function paint() {
    const st = (source.kind === 'offline' && source.sim && source.sim.state) || source.state();
    if (!st || !st.champions) return;
    const rows = [], seen = new Set();
    st.champions.forEach((c, id) => {
      seen.add(id);
      if (c && c.gold != null) goldSeen.set(id, c.gold | 0);
      rows.push({ id, c });
    });
    if (st.scores && st.scores.forEach) st.scores.forEach((c, id) => { if (!seen.has(id)) rows.push({ id, c, hiddenRow: true }); });
    const me = source.localId;
    const myChamp = st.champions.get ? st.champions.get(me) : null;
    const myTeam = myChamp ? myChamp.team : '';
    const tot = { blue: { k: 0, g: 0, tw: 0 }, red: { k: 0, g: 0, tw: 0 } };
    if (st.structures && st.structures.forEach) {
      st.structures.forEach((s) => {
        if (s && s.kind === 'tower' && s.alive !== false && tot[s.team]) tot[s.team].tw++;
      });
    }
    const blueInfo = TEAM_INFO.blue || { name: 'Startup' };
    const redInfo = TEAM_INFO.red || { name: 'MegaCorp' };
    const bounties = parseBounties(st);
    const bk = st.blueKills | 0, rk = st.redKills | 0;
    const order = (a, b) => (laneRank(a.c.champ) - laneRank(b.c.champ)) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

    let colsHtml = '';
    for (const team of ['blue', 'red']) {
      const info = TEAM_INFO[team] || { name: team };
      const list = rows.filter((r) => r.c.team === team).sort(order);
      for (const r of list) {
        const g = r.c.gold != null && !r.hiddenRow ? (r.c.gold | 0) : (goldSeen.get(r.id) || 0);
        tot[team].g += g;
      }
      const kills = team === 'blue' ? bk : rk;
      const yours = team === myTeam
        ? ` <span class="sbt-you">${hudIconHtml('star', 11, '#f0d58a')}${esc(t('sb.yourTeam'))}</span>`
        : '';
      let rowsHtml = '';
      for (let i = 0; i < TEAM_SIZE; i++) {
        const entry = list[i];
        if (!entry) {
          rowsHtml += '<div class="sbr empty"><span class="nm">-- open seat --</span></div>';
          continue;
        }
        const { id, c, hiddenRow } = entry;
        const d = CHAMPIONS[c.champ], its = toArr(c.items);
        const augs = Array.isArray(c.augments)
          ? c.augments
          : (typeof c.augmentsCsv === 'string' && c.augmentsCsv ? c.augmentsCsv.split(',') : toArr(c.augments));
        const botBadge = c.isBot ? hudIconHtml('bot', 12, '#8ea3b0') : '';
        const rk = !c.isBot && c.rank ? ` · ${esc(c.rank)}` : '';
        const spHtml = [c.spellD, c.spellF]
          .filter((sid) => sid && SPELLS[sid])
          .map((sid) => `<span class="sbr-sp" title="${esc(SPELLS[sid].name)}">${spellIconHtml(sid, 16)}</span>`)
          .join('');
        const augHtml = augs
          .filter((a) => a && AUGMENTS[a])
          .map((a) => {
            const ag = AUGMENTS[a];
            const col = hexColor(RARITY_COLOR?.[ag.rarity], '#f0d58a');
            return `<span class="sbr-aug" style="--ac:${col}" title="${esc(ag.name)} (${esc(ag.rarity || 'common')})">${augmentIconHtml(a, 18)}</span>`;
          })
          .join('');
        const deadSub = c.dead ? ` · ${hudIconHtml('skull', 11, '#ff5e5e')}` : '';
        const subLine = `<span>${d ? esc(d.name) : esc(c.champ || '')}</span>${spHtml}${rk ? `<span>${rk}</span>` : ''}${augHtml}${deadSub}`;

        let goldHtml = '?';
        if (c.gold != null && !hiddenRow) goldHtml = String(c.gold | 0);
        else if (goldSeen.has(id)) goldHtml = `<span class="seen">~${goldSeen.get(id)}</span>`;

        const stRow = statsById.get(String(id)) || null;
        const dmgText = stRow ? fmtCompactDmg(stRow.dmgChamps) : '-';
        const wardsText = stRow ? String(stRow.wardsPlaced | 0) : '-';

        let itemHtml = '';
        for (let slot = 0; slot < INVENTORY_SLOTS; slot++) {
          const x = !hiddenRow ? its[slot] : '';
          itemHtml += x && ITEMS[x]
            ? `<i title="${esc(ITEMS[x].name)}">${itemIconHtml(x, 18)}</i>`
            : '<i class="e"></i>';
        }
        const avatarHtml = d ? sbCrestImg(c.champ, 22) : hudIconHtml('bug', 20, '#8ea3b0');
        const kitBounty = (!hiddenRow && c.buffs) ? (Number(parseKitTags(c.buffs).bounty) || 0) : 0;
        const bounty = bounties[id] || kitBounty || 0;
        const bountyHtml = bounty > 0
          ? `<span class="sbr-bounty" title="Shutdown Bounty (+${bounty}g)">${hudIconHtml('gold', 11, '#ffd23f')}+${bounty}g</span>`
          : '';
        rowsHtml += `<div class="sbr${id === me ? ' me' : ''}${c.dead ? ' dead' : ''}" style="--tc:${tcss(team)}">`
          + `<span class="nm"><em>${avatarHtml}${c.dead ? `<sub>${hudIconHtml('skull', 10, '#ff5e5e')}</sub>` : ''}</em><span><b>${botBadge}<span class="sbr-name-txt">${esc(c.name || id)}</span>${bountyHtml}</b><small class="sub">${subLine}</small></span></span>`
          + `<span class="lv">${c.level | 0}</span>`
          + `<span class="kda">${c.kills | 0} / ${c.deaths | 0} / ${c.assists | 0}</span>`
          + `<span class="cs">${c.cs | 0}</span>`
          + `<span class="gd">${goldHtml}</span>`
          + `<span class="sbd-dmg">${dmgText}</span>`
          + `<span class="sbd-wards">${wardsText}</span>`
          + `<span class="it">${itemHtml}</span>`
          + `</div>`;
      }
      colsHtml += `<div class="sbcol">`
        + `<div class="sbt" style="--tc:${tcss(team)}"><b>${teamIconHtml(team, 15)}<span>${esc((info.name || team).toUpperCase())}</span>${yours}</b>`
        + `<span>${kills} ${esc(t('sb.kills'))} · ${hudIconHtml('tower', 13, '#8ea3b0')} ${tot[team].tw} ${esc(t('sb.towers'))} · ${hudIconHtml('gold', 13, '#f0d58a')} ${tot[team].g}</span></div>`
        + `<div class="sbh"><span class="nm">CHAMPION</span><span class="lv">LV</span><span class="kda">K / D / A</span><span class="cs">CS</span><span class="gd">GOLD</span>`
        + `<span class="sbd-dmg" title="Damage to Champions">${statIconHtml('ad', 11, '#f0d58a')} DMG</span>`
        + `<span class="sbd-wards" title="CCTV Wards Placed">${hudIconHtml('ward', 11, '#0ac8b9')} W</span>`
        + `<span class="it">ITEMS</span></div>`
        + rowsHtml
        + `</div>`;
    }

    const nextHtml = `<div class="sbhead"><span class="sbl">SCOREBOARD</span>`
      + `<div class="sbscore"><b style="color:${tcss('blue')}">${teamIconHtml('blue', 16)}<span>${esc(blueInfo.name.toUpperCase())}</span></b>`
      + `<strong>${bk}</strong><i>${statIconHtml('ad', 16, '#f0d58a')}</i><strong>${rk}</strong>`
      + `<b style="color:${tcss('red')}"><span>${esc(redInfo.name.toUpperCase())}</span>${teamIconHtml('red', 16)}</b></div>`
      + `<span class="sbrh">hold TAB</span>`
      + `<button type="button" class="sb-close" aria-label="Close scoreboard">CLOSE</button></div>`
      + `<div class="sbcols">${colsHtml}</div>`
      + `<div class="sbfoot">${hudIconHtml('bot', 12, '#8ea3b0')}<span>AI coworker</span> · ${hudIconHtml('skull', 12, '#ff5e5e')}<span>respawning</span> · <span>K / D / A = kills / deaths / assists</span> · <span>CS = bugs last-hit</span> · <span>DMG = champion damage</span></div>`;
    if (nextHtml !== lastBoxHtml) {
      lastBoxHtml = nextHtml;
      box.innerHTML = nextHtml;
    }
  }

  const onBoxClick = (e) => {
    if (e.target && e.target.closest && e.target.closest('.sb-close')) api.set(false);
  };
  box.addEventListener('click', onBoxClick);
  const offLang = onLangChange(() => { if (open) paint(); });
  const api = {
    set(on) {
      on = !!on;
      if (on === open) return;
      open = on;
      box.hidden = !on;
      if (on) {
        requestStatsIfStale();
        paint();
        nextAt = Date.now() + 500;
      }
    },
    isOpen: () => open,
    update(now) {
      if (disposed) return;
      if (!open) {
        if (now >= cacheAt) { cacheAt = now + 500; snapshotGold(); }
        return;
      }
      if (now < nextAt) return;
      nextAt = now + 500;
      paint();
    },
    dispose() {
      disposed = true;
      box.removeEventListener('click', onBoxClick);
      offLang();
      try { offStats && offStats(); } catch (_) { /* ignore */ }
      box.remove();
    },
  };
  return api;
}
