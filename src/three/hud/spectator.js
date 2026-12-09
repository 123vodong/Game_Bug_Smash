// hud/spectator.js - Dual-team Spectator Broadcast Overlay (Top Bar, Blue/Red Sidebars, Caster Dock).
// createSpectatorHud({ root, source, camera, minimap, onToggleScoreboard, onTogglePause }) -> { update(st, srvNow, phase), dispose() }
// Zero raw emoji characters anywhere. All glyphs rendered via inline SVG helpers.
// Author: Duke Nguyen <duc.nguyen@onethesis.com>
import { CHAMPIONS } from '../../../shared/moba/champions.js';
import { ITEMS } from '../../../shared/moba/items.js';
import {
  TEAM_INFO, TEAM_SIZE, ULT_UNLOCK_LEVEL,
  parseObjectivesState, SPRINT_TIERS, SPRINT_MAX_STACKS, RELEASE_SOUL,
} from '../../../shared/moba/rules.js';
import { AudioManager } from '../../core/AudioManager.js';
import { hudIconHtml, statIconHtml, teamIconHtml } from './shop.js';
import { champCrestSvg } from './select-icons.js';
import { esc } from './tooltip.js';

const LANE_ORDER = ['top', 'jungle', 'mid', 'bot', 'support'];
const BLUE_KEYS = ['1', '2', '3', '4', '5'];
const RED_KEYS = ['6', '7', '8', '9', '0'];

const toArr = (a) => (!a ? [] : Array.isArray(a) ? a : Array.from(a));
const fmtTime = (ms) => {
  const s = Math.max(0, Math.floor((Number(ms) || 0) / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
const fmtGold = (n) => {
  const v = Math.max(0, Math.round(Number(n) || 0));
  return v >= 1000 ? `${(v / 1000).toFixed(1)}k` : String(v);
};
const laneRank = (champId) => {
  const lane = CHAMPIONS[champId] && CHAMPIONS[champId].lane;
  const idx = LANE_ORDER.indexOf(lane);
  return idx < 0 ? LANE_ORDER.length : idx;
};
const champNetGold = (c) => {
  let g = Math.max(0, c.gold | 0);
  const its = toArr(c.items);
  for (let i = 0; i < its.length; i++) {
    const it = its[i] && ITEMS[its[i]];
    if (it && Number.isFinite(it.cost)) g += it.cost;
  }
  return g;
};

function el(parent, tag, cls, html) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html != null) e.innerHTML = html;
  if (parent) parent.appendChild(e);
  return e;
}
const setText = (e, v) => { if (e._v !== v) { e._v = v; e.textContent = v; } };
const setHtml = (e, v) => { if (e._h !== v) { e._h = v; e.innerHTML = v; } };
const setStyle = (e, k, v) => { const key = `_s${k}`; if (e[key] !== v) { e[key] = v; e.style.setProperty(k, v); } };
const setHidden = (e, h) => { if (e.hidden !== h) e.hidden = h; };

function sprintSummaryTip(stacks) {
  const n = Math.max(0, Math.min(SPRINT_MAX_STACKS, stacks | 0));
  const soul = n >= RELEASE_SOUL.stacksRequired;
  const tiers = SPRINT_TIERS.map((t0, i) => `${i < n ? '[ON]' : '[  ]'} ${t0.stack}. ${t0.name}: ${t0.short}`).join(' | ');
  return `${tiers} | ${soul ? `RELEASE SOUL ACTIVE: ${RELEASE_SOUL.desc}` : '4 stacks unlocks Release Soul'}`;
}

function sprintPipsHtml(team, stacks) {
  const n = Math.max(0, Math.min(SPRINT_MAX_STACKS, stacks | 0));
  const soul = n >= RELEASE_SOUL.stacksRequired;
  let pips = '';
  for (let i = 0; i < SPRINT_MAX_STACKS; i++) {
    const tier = SPRINT_TIERS[i];
    const on = i < n;
    const pTip = tier ? `${tier.name} (${tier.short})${on ? ' - Active' : ''}` : '';
    pips += `<i class="sp-pip${on ? ' on' : ''}" title="${esc(pTip)}"></i>`;
  }
  const badge = soul ? `<span class="sp-soul-badge" title="${esc(RELEASE_SOUL.desc)}">SOUL</span>` : '';
  return team === 'blue' ? `${badge}${pips}` : `${pips}${badge}`;
}

export function createSpectatorHud({ root, source, camera = null, minimap = null, onToggleScoreboard = null, onTogglePause = null }) {
  const wrap = el(root, 'div', 'bsh-spec');
  wrap.hidden = true;
  let disposed = false;
  let endClock = null;
  let lastFollowedId = null;

  // ---- Enhanced Dual-Team Top Bar ----
  const topBar = el(wrap, 'div', 'bsh-spec-top bsh-stroke');
  const blueName = (TEAM_INFO.blue && TEAM_INFO.blue.name ? TEAM_INFO.blue.name : 'Startup').toUpperCase();
  const redName = (TEAM_INFO.red && TEAM_INFO.red.name ? TEAM_INFO.red.name : 'Enterprise').toUpperCase();
  topBar.innerHTML = `<div class="sp-side blue">`
    + `<span class="sp-team">${teamIconHtml('blue', 16)}<b>${esc(blueName)}</b></span>`
    + `<span class="sp-stat sp-tw-b bsh-mono"></span>`
    + `<span class="sp-stat sp-gd-b bsh-mono"></span>`
    + `<span class="sp-sprints sp-sprints-b"></span>`
    + `<span class="sp-kills sp-k-b bsh-mono">0</span>`
    + `</div>`
    + `<div class="sp-mid">`
    + `<div class="sp-mid-top"><span class="sp-tag bsh-mono">${hudIconHtml('spectate', 12, '#0ac8b9')}<span>LIVE</span></span><span class="sp-clock bsh-mono">0:00</span></div>`
    + `<div class="sp-epics bsh-mono"></div>`
    + `<div class="sp-buffs"></div>`
    + `</div>`
    + `<div class="sp-side red">`
    + `<span class="sp-kills sp-k-r bsh-mono">0</span>`
    + `<span class="sp-sprints sp-sprints-r"></span>`
    + `<span class="sp-stat sp-gd-r bsh-mono"></span>`
    + `<span class="sp-stat sp-tw-r bsh-mono"></span>`
    + `<span class="sp-team"><b>${esc(redName)}</b>${teamIconHtml('red', 16)}</span>`
    + `</div>`;

  const twBlueEl = topBar.querySelector('.sp-tw-b');
  const gdBlueEl = topBar.querySelector('.sp-gd-b');
  const sprintsBlueEl = topBar.querySelector('.sp-sprints-b');
  const kBlueEl = topBar.querySelector('.sp-k-b');
  const kRedEl = topBar.querySelector('.sp-k-r');
  const sprintsRedEl = topBar.querySelector('.sp-sprints-r');
  const gdRedEl = topBar.querySelector('.sp-gd-r');
  const twRedEl = topBar.querySelector('.sp-tw-r');
  const clockEl = topBar.querySelector('.sp-clock');
  const epicsEl = topBar.querySelector('.sp-epics');
  const buffsEl = topBar.querySelector('.sp-buffs');

  // ---- Dual-Team Sidebars (Left: Startup 1-5, Right: Enterprise 6-0) ----
  const sideBlue = el(wrap, 'div', 'bsh-spec-side blue');
  const sideRed = el(wrap, 'div', 'bsh-spec-side red');

  function makeSideCards(parent, team, keys) {
    const tc = team === 'red' ? '#ff5e5e' : '#39c2ff';
    const cards = [];
    for (let i = 0; i < TEAM_SIZE; i++) {
      const card = el(parent, 'button', `bsh-spec-card bsh-pop ${team}`);
      card.type = 'button';
      card.style.setProperty('--tc', tc);
      card.hidden = true;
      card.innerHTML = `<span class="sc-key bsh-mono">${keys[i]}</span>`
        + `<span class="sc-ico">`
        + `<span class="sc-crest"></span>`
        + `<span class="sc-lv bsh-mono">1</span>`
        + `<span class="sc-ult" title="Ultimate Status"></span>`
        + `<span class="sc-dead bsh-mono" hidden></span>`
        + `</span>`
        + `<span class="sc-info">`
        + `<span class="sc-nm-row"><span class="sc-nm"></span><span class="sc-kda bsh-mono">0/0/0</span></span>`
        + `<span class="sc-hp"><i class="fill"></i><i class="sh"></i></span>`
        + `<span class="sc-mp"><i class="fill"></i></span>`
        + `<span class="sc-sub bsh-mono"><span class="sc-ch"></span><span class="sc-cs">0 CS</span></span>`
        + `</span>`;
      const entry = {
        el: card,
        id: '',
        champ: '',
        crest: card.querySelector('.sc-crest'),
        lv: card.querySelector('.sc-lv'),
        ult: card.querySelector('.sc-ult'),
        dead: card.querySelector('.sc-dead'),
        nm: card.querySelector('.sc-nm'),
        kda: card.querySelector('.sc-kda'),
        hpFill: card.querySelector('.sc-hp .fill'),
        shFill: card.querySelector('.sc-hp .sh'),
        mpFill: card.querySelector('.sc-mp .fill'),
        ch: card.querySelector('.sc-ch'),
        cs: card.querySelector('.sc-cs'),
      };
      card.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (!entry.id) return;
        lastFollowedId = entry.id;
        camera?.setFollowId?.(entry.id);
        AudioManager.uiClick?.();
      });
      cards.push(entry);
    }
    return cards;
  }

  const blueCards = makeSideCards(sideBlue, 'blue', BLUE_KEYS);
  const redCards = makeSideCards(sideRed, 'red', RED_KEYS);

  // ---- Bottom-Center Compact Caster Dock ----
  const dock = el(wrap, 'div', 'bsh-spec-dock bsh-pop');
  dock.innerHTML = `<span class="sd-status bsh-mono">${hudIconHtml('camera', 14, '#0ac8b9')}<span class="sd-stat-txt">FREE CAMERA</span></span>`
    + `<button type="button" class="bsh-btn sd-btn" data-sd="freecam">${hudIconHtml('unlock', 13, '#f0d58a')}<span>FREE CAM (SPACE)</span></button>`
    + `<button type="button" class="bsh-btn sd-btn" data-sd="scoreboard">${hudIconHtml('chart', 13, '#39c2ff')}<span>SCOREBOARD (TAB)</span></button>`
    + `<span class="sd-badge bsh-mono">${hudIconHtml('spectate', 13, '#38bdf8')}<span>CHAT: SPEC ONLY</span></span>`
    + `<button type="button" class="bsh-btn sd-btn" data-sd="settings">${hudIconHtml('settings', 13, '#dfe6f0')}<span>SETTINGS (ESC)</span></button>`;

  const statusTxtEl = dock.querySelector('.sd-stat-txt');
  const freeCamBtn = dock.querySelector('[data-sd="freecam"]');

  const onDockClick = (e) => {
    const btn = e.target.closest('[data-sd]');
    if (!btn) return;
    e.preventDefault();
    e.stopPropagation();
    const act = btn.dataset.sd;
    AudioManager.uiClick?.();
    if (act === 'freecam') {
      const curFollow = camera?.getFollowId?.() || null;
      if (curFollow) {
        lastFollowedId = curFollow;
        camera?.setFollowId?.(null);
        camera?.setLock?.(false);
        camera?.endPeek?.();
      } else if (lastFollowedId) {
        camera?.setFollowId?.(lastFollowedId);
      } else {
        camera?.setFollowId?.(null);
        camera?.setLock?.(false);
      }
    } else if (act === 'scoreboard') {
      onToggleScoreboard?.();
    } else if (act === 'settings') {
      onTogglePause?.();
    }
  };
  dock.addEventListener('click', onDockClick);

  function sortTeamRows(list) {
    return list.sort((a, b) => {
      const sa = Number.isFinite(a.c.slot) ? a.c.slot : 99;
      const sb = Number.isFinite(b.c.slot) ? b.c.slot : 99;
      if (sa !== sb) return sa - sb;
      const la = laneRank(a.c.champ), lb = laneRank(b.c.champ);
      if (la !== lb) return la - lb;
      return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
    });
  }

  function paintCards(cards, list, followId, srvNow) {
    for (let i = 0; i < TEAM_SIZE; i++) {
      const card = cards[i];
      const row = list[i];
      if (!row) {
        card.id = '';
        setHidden(card.el, true);
        continue;
      }
      const { id, c } = row;
      card.id = id;
      setHidden(card.el, false);
      const isFollowing = followId === id;
      const isDead = !!c.dead;
      card.el.classList.toggle('following', isFollowing);
      card.el.classList.toggle('dead', isDead);

      if (card.champ !== c.champ) {
        card.champ = c.champ;
        setHtml(card.crest, champCrestSvg(c.champ, 28));
      }
      const lv = c.level || 1;
      setText(card.lv, String(lv));

      const ultReady = !isDead && lv >= ULT_UNLOCK_LEVEL && ((c.cdR || 0) <= srvNow);
      card.ult.classList.toggle('ready', ultReady);
      card.ult.classList.toggle('locked', lv < ULT_UNLOCK_LEVEL);

      if (isDead) {
        const rem = Math.max(0, (c.respawnAt || 0) - srvNow);
        setText(card.dead, rem > 0 ? `${Math.ceil(rem / 1000)}s` : '0s');
        setHidden(card.dead, false);
      } else {
        setHidden(card.dead, true);
      }

      const nameHtml = c.isBot
        ? `${hudIconHtml('bot', 11, '#8ea3b0')}<span>${esc(c.name || id)}</span>`
        : `<span>${esc(c.name || id)}</span>`;
      setHtml(card.nm, nameHtml);
      setText(card.kda, `${c.kills | 0}/${c.deaths | 0}/${c.assists | 0}`);

      const def = CHAMPIONS[c.champ];
      setText(card.ch, def ? def.name : String(c.champ || ''));
      setText(card.cs, `${c.cs | 0} CS`);

      const maxHp = Math.max(1, c.maxHp || 1);
      const hp = isDead ? 0 : Math.max(0, c.hp || 0);
      const sh = isDead ? 0 : Math.max(0, c.shield || 0);
      const hpFrac = Math.min(1, hp / maxHp);
      setStyle(card.hpFill, 'width', `${(hpFrac * 100).toFixed(1)}%`);
      if (sh > 0) {
        const shFrac = Math.min(1, sh / maxHp);
        const ovf = hpFrac + shFrac > 1;
        if (card._ovf !== ovf) {
          card._ovf = ovf;
          card.shFill.classList.toggle('ovf', ovf);
        }
        if (ovf) {
          setStyle(card.shFill, 'left', 'auto');
          setStyle(card.shFill, 'right', '0px');
          setStyle(card.shFill, 'width', `${(shFrac * 100).toFixed(1)}%`);
        } else {
          setStyle(card.shFill, 'right', 'auto');
          setStyle(card.shFill, 'left', `${(hpFrac * 100).toFixed(1)}%`);
          setStyle(card.shFill, 'width', `${(shFrac * 100).toFixed(1)}%`);
        }
      } else {
        if (card._ovf) {
          card._ovf = false;
          card.shFill.classList.remove('ovf');
        }
        setStyle(card.shFill, 'width', '0%');
      }

      const maxMp = Math.max(1, c.maxMana || 1);
      const mpPct = isDead ? 0 : Math.max(0, Math.min(100, ((c.mana || 0) / maxMp) * 100));
      setStyle(card.mpFill, 'width', `${mpPct.toFixed(1)}%`);
    }
  }

  let slowAt = 0;
  let lastObjRaw = null;
  let lastObjParsed = parseObjectivesState('');
  let prevBlueSprints = -1;
  let prevRedSprints = -1;

  function getObjectives(st) {
    const raw = typeof st?.objectivesJson === 'string' ? st.objectivesJson : '';
    if (raw !== lastObjRaw) {
      lastObjRaw = raw;
      lastObjParsed = parseObjectivesState(raw);
    }
    return lastObjParsed;
  }

  function update(st, srvNow, phase) {
    if (disposed) return;
    const show = !!(source && source.isSpectator) && (phase === 'playing' || phase === 'ended') && !!st;
    setHidden(wrap, !show);
    if (!show) {
      if (phase !== 'ended') endClock = null;
      return;
    }

    const followId = camera?.getFollowId?.() || null;
    if (followId) lastFollowedId = followId;

    const blueList = [], redList = [];
    let goldBlue = 0, goldRed = 0;
    let followedChamp = null;
    if (st.champions && st.champions.forEach) {
      st.champions.forEach((c, id) => {
        if (!c) return;
        if (id === followId) followedChamp = c;
        if (c.team === 'red') {
          redList.push({ id, c });
          goldRed += champNetGold(c);
        } else {
          blueList.push({ id, c });
          goldBlue += champNetGold(c);
        }
      });
    }
    sortTeamRows(blueList);
    sortTeamRows(redList);

    paintCards(blueCards, blueList, followId, srvNow);
    paintCards(redCards, redList, followId, srvNow);

    // Update caster dock follow readout
    if (followId && followedChamp) {
      const def = CHAMPIONS[followedChamp.champ];
      const label = def ? `${followedChamp.name || def.name} (${def.name})` : (followedChamp.name || followId);
      setText(statusTxtEl, `FOLLOWING: ${label}`);
      freeCamBtn.classList.remove('on');
    } else {
      setText(statusTxtEl, 'FREE CAMERA');
      freeCamBtn.classList.add('on');
    }

    // Top bar numbers (fast clock + kills, throttled towers/epics/buffs/gold at 4 Hz)
    setText(kBlueEl, String(st.blueKills | 0));
    setText(kRedEl, String(st.redKills | 0));
    const tMs = phase === 'playing' && st.startedAt
      ? srvNow - st.startedAt
      : (phase === 'ended' && st.startedAt ? (endClock == null ? (endClock = srvNow - st.startedAt) : endClock) : 0);
    setText(clockEl, fmtTime(tMs));

    const now = Date.now();
    if (now >= slowAt) {
      slowAt = now + 250;
      let tb = 0, tr = 0;
      if (st.structures && st.structures.forEach) {
        st.structures.forEach((s) => {
          if (s && s.kind === 'tower' && s.alive !== false) {
            if (s.team === 'blue') tb++;
            else if (s.team === 'red') tr++;
          }
        });
      }
      setHtml(twBlueEl, `${statIconHtml('tower', 12, '#8ea3b0')}<span>${tb}</span>`);
      setHtml(twRedEl, `${statIconHtml('tower', 12, '#8ea3b0')}<span>${tr}</span>`);
      setHtml(gdBlueEl, `${statIconHtml('gold', 12, '#f0d58a')}<span>${fmtGold(goldBlue)}</span>`);
      setHtml(gdRedEl, `${statIconHtml('gold', 12, '#f0d58a')}<span>${fmtGold(goldRed)}</span>`);

      const obj = getObjectives(st);
      if (prevBlueSprints !== obj.b) {
        prevBlueSprints = obj.b;
        setHtml(sprintsBlueEl, sprintPipsHtml('blue', obj.b));
        sprintsBlueEl.title = `Blue Sprint Stacks (${obj.b}/${SPRINT_MAX_STACKS}): ${sprintSummaryTip(obj.b)}`;
      }
      if (prevRedSprints !== obj.r) {
        prevRedSprints = obj.r;
        setHtml(sprintsRedEl, sprintPipsHtml('red', obj.r));
        sprintsRedEl.title = `Red Sprint Stacks (${obj.r}/${SPRINT_MAX_STACKS}): ${sprintSummaryTip(obj.r)}`;
      }

      const ep = (at, icon, tip) => `<span class="ep-seg" title="${esc(tip)}">${icon}<span>${at > srvNow ? fmtTime(at - srvNow) : (phase === 'playing' ? 'UP' : '-')}</span></span>`;
      let ciHtml = '';
      if (phase === 'playing' && !obj.heraldDone && (obj.heraldUp || obj.heraldAt > 0)) {
        const ciLive = obj.heraldUp || obj.heraldAt <= srvNow;
        ciHtml = ciLive
          ? `<span class="ep-seg ci-up" title="CI Runner live in upper river pit - deploys Siege Bot">${hudIconHtml('bot', 12, '#ff9800')}<span>CI UP</span></span>`
          : `<span class="ep-seg ci-soon" title="CI Runner spawns in upper river pit (6:00-13:00)">${hudIconHtml('bot', 12, '#ff9800')}<span>${fmtTime(obj.heraldAt - srvNow)}</span></span>`;
      }
      setHtml(
        epicsEl,
        `${ep(st.epicGoldenAt || 0, hudIconHtml('goldenBug', 12, '#f0d58a'), "The CEO's Golden Bug (Lower Pit) - Sprint Stacks")}`
        + ciHtml
        + `${ep(st.epicDeadlineAt || 0, hudIconHtml('deadlineClock', 12, '#ff5e5e'), 'THE DEADLINE (Upper Pit)')}`,
      );

      const buffs = [];
      for (const team of ['blue', 'red']) {
        const id = team === 'blue' ? st.buffBlue : st.buffRed;
        const until = team === 'blue' ? st.buffBlueUntil : st.buffRedUntil;
        if (id && until > srvNow) {
          const label = id === 'deadline' ? 'THE DEADLINE' : id;
          const col = TEAM_INFO[team] ? TEAM_INFO[team].css : (team === 'red' ? '#ff5e5e' : '#39c2ff');
          buffs.push(`<span class="bf-seg" style="color:${col}">${teamIconHtml(team, 12)}<span>${esc(label)} ${fmtTime(until - srvNow)}</span></span>`);
        }
      }
      setHtml(buffsEl, buffs.join(''));
      setHidden(buffsEl, buffs.length === 0);
    }
  }

  return {
    update,
    dispose() {
      if (disposed) return;
      disposed = true;
      dock.removeEventListener('click', onDockClick);
      wrap.remove();
    },
  };
}

export default createSpectatorHud;
