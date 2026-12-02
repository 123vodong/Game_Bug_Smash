// src/three/hud/champselect.js — 3D champion select + loading screen (same rules as src/scenes/TeamSelectScene.js).
// Author: Duke Nguyen
//
// createChampSelect({ myId, snap, onPick, onLock, onSpells, onLeave, spells })
//   snap() -> { phase:'select'|'loading', selectEndsAt, loadingEndsAt, now, rows:[{id,team,champ,locked,name,isBot,spellD,spellF}] }
//   onPick(champId) / onLock() / onSpells(d, f) — the caller owns the transport (room.send or LocalDraft).
// Rules mirrored from 2D: a champion a TEAMMATE hovers or locked cannot be taken (enemy duplicates are fine), allies' hovers are
// visible, enemies only show once locked, picks are throttled above PICK_RATE_MS, Enter locks in, arrows browse.
import { CHAMPIONS, CHAMPION_IDS, ROLE_ORDER, isChampionId } from '../../../shared/moba/champions.js';
import { SPELLS, SPELL_IDS, DEFAULT_SPELLS, validSpellPair } from '../../../shared/moba/spells.js';
import { TEAM_INFO, TEAM_SIZE, SELECT_MS, LOADING_MS, PICK_RATE_MS } from '../../../shared/moba/rules.js';
import { tText } from '../../core/I18n.js';

const SEND_GAP_MS = PICK_RATE_MS + 30;
const OPTIMISTIC_MS = 900;
const ORDER = [...CHAMPION_IDS].sort((a, b) => (ROLE_ORDER.indexOf(CHAMPIONS[a].lane) - ROLE_ORDER.indexOf(CHAMPIONS[b].lane)) || (CHAMPION_IDS.indexOf(a) - CHAMPION_IDS.indexOf(b)));
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const css = `
.bscs{position:fixed;inset:0;z-index:9500;display:flex;flex-direction:column;gap:10px;padding:14px;box-sizing:border-box;background:radial-gradient(circle at 50% 0,#132c2d 0,#05090c 62%);color:#eee9da;font:14px "Segoe UI",system-ui,sans-serif;overflow:hidden}
.bscs *{box-sizing:border-box}
.bscs-top{display:flex;align-items:center;gap:14px;flex-wrap:wrap}
.bscs-top h1{margin:0;font-size:24px;letter-spacing:.06em}
.bscs-cd{font-size:26px;font-weight:800;color:#ffd23f;min-width:70px}
.bscs-sub{color:#8fa0c4;font-size:13px}
.bscs-msg{color:#ffb347;font-size:13px;min-height:18px}
.bscs-main{flex:1;min-height:0;display:grid;grid-template-columns:230px 1fr 230px;gap:12px}
.bscs-col{display:flex;flex-direction:column;gap:8px;overflow:auto}
.bscs-slot{display:flex;align-items:center;gap:10px;padding:8px 10px;border-radius:4px;background:#0a171a;border:1px solid #3f5652;border-left:4px solid var(--tc)}
.bscs-slot.me{border-color:#ffd23f;border-left-color:#ffd23f}
.bscs-slot.lk{background:linear-gradient(145deg,#19383a,#0a171a)}
.bscs-slot .em{font-size:26px;width:34px;text-align:center}
.bscs-slot small{display:block;color:#8fa0c4}
.bscs-mid{display:flex;flex-direction:column;gap:8px;min-height:0}
.bscs-chips{display:flex;gap:6px;flex-wrap:wrap}
.bscs-chip{padding:6px 12px;border-radius:2px;border:1px solid #3b5552;background:#091518;color:#95aaa5;font-size:12px;font-weight:700;cursor:pointer}
.bscs-chip.on{border-color:#c89b3c;background:#34331f;color:#fff3c7}
.bscs-grid{flex:1;min-height:0;overflow:auto;display:grid;grid-template-columns:repeat(auto-fill,minmax(104px,1fr));gap:6px;align-content:start}
.bscs-c{padding:8px;border-radius:4px;background:linear-gradient(145deg,#102629,#071013);border:1px solid #3f5652;cursor:pointer;text-align:center;color:#eee9da}
.bscs-c:hover{border-color:#0ac8b9}
.bscs-c .e{font-size:28px;display:block}
.bscs-c .n{font-weight:700;font-size:13px;display:block}
.bscs-c .r{color:#8fa0c4;font-size:11px}
.bscs-c.mine{border-color:#f0d58a;box-shadow:inset 0 0 0 1px #f0d58a}
.bscs-c.locked{border-color:#7ed957;background:linear-gradient(145deg,#1d3d24,#08140c)}
.bscs-c.taken,.bscs-c.off{opacity:.38;cursor:not-allowed}
.bscs-det{padding:10px 12px;border-radius:2px;background:linear-gradient(145deg,#102629,#071013);border:1px solid #80672f;box-shadow:inset 3px 0 0 #c89b3c;max-height:34vh;overflow:auto}
.bscs-det .sk{display:inline-flex;align-items:center;gap:6px;margin:6px 8px 0 0;padding:5px 10px;border-radius:2px;background:#0a171a;border:1px solid #3f5652;font-size:12px}
.bscs-det .sk b{color:#f0d58a}
.bscs-det p{margin:4px 0 0;color:#b8c4c0;font-size:12px}
.bscs-bot{display:flex;align-items:center;gap:12px;flex-wrap:wrap}
.bscs-bot select{padding:7px 9px;background:#091518;color:#eee9da;border:1px solid #5e5438;border-radius:2px}
.bscs-btn{padding:12px 22px;border:1px solid #c89b3c;border-radius:4px;background:linear-gradient(155deg,#254631,#101b16);color:#f5edcf;font-weight:800;font-size:15px;letter-spacing:.05em;cursor:pointer}
.bscs-btn:hover:not(:disabled){filter:brightness(1.15)}
.bscs-btn:disabled{opacity:.45;cursor:not-allowed}
.bscs-ghost{padding:8px 14px;border:1px solid #80672f;border-radius:2px;background:#091518;color:#c8b878;font-weight:700;cursor:pointer}
.bscs-bar{height:10px;border-radius:5px;background:#0a171a;border:1px solid #3f5652;overflow:hidden}
.bscs-bar i{display:block;height:100%;width:0;background:linear-gradient(90deg,#0ac8b9,#7ed957)}
@media (max-width:900px){.bscs-main{grid-template-columns:1fr}.bscs-col{flex-direction:row;overflow-x:auto}}
`;

export function createChampSelect({ myId, snap, onPick, onLock, onSpells, onLeave, spells = DEFAULT_SPELLS }) {
  const style = document.createElement('style'); style.textContent = css;
  const root = document.createElement('div'); root.className = 'bscs'; root.tabIndex = -1;
  document.head.appendChild(style); document.body.appendChild(root);
  let filter = 'all', spellSel = [...spells], sig = '', local = null, lastSend = 0, queued = '', queueTimer = 0, flash = '', flashAt = 0, view = null, dead = false, want = null;

  const meRow = (s) => s.rows.find((r) => r.id === myId) || null;
  const myTeam = (s) => meRow(s)?.team || 'blue';
  const takenByTeammate = (s, champ) => s.rows.some((r) => r.id !== myId && r.team === myTeam(s) && r.champ === champ);
  const myChamp = (s) => {
    const me = meRow(s);
    if (!me) return '';
    if (!me.locked && local && Date.now() - local.at < OPTIMISTIC_MS && me.champ !== local.champ) return local.champ;
    return me.champ;
  };
  const say = (m) => { flash = m; flashAt = Date.now(); sig = ''; };

  const sendPick = (id) => {
    const now = Date.now();
    const go = () => { lastSend = Date.now(); queued = ''; onPick(id); };
    if (now - lastSend >= SEND_GAP_MS) { go(); return; }
    queued = id; clearTimeout(queueTimer);
    queueTimer = setTimeout(() => { if (!dead && queued === id) go(); }, SEND_GAP_MS - (now - lastSend));
  };
  const hover = (id) => {
    const s = view; if (!s || s.phase !== 'select') return;
    const me = meRow(s);
    if (!me || me.locked || !isChampionId(id)) return;
    if (takenByTeammate(s, id)) { say('A teammate already has that champion'); return; }
    local = { champ: id, at: Date.now() }; sig = '';
    sendPick(id);
  };
  const lock = () => {
    const s = view; if (!s || s.phase !== 'select') return;
    const me = meRow(s), c = myChamp(s);
    if (!me || me.locked || !isChampionId(c)) return;
    if (takenByTeammate(s, c)) { say('A teammate already has that champion'); return; }
    if (c !== me.champ) { want = { champ: c, at: Date.now() }; sendPick(c); sig = ''; return; } // the server must echo the hover before the lock
    onLock(); sig = '';
  };
  const visible = () => ORDER.filter((id) => filter === 'all' || CHAMPIONS[id].lane === filter);
  const step = (d) => {
    const s = view; if (!s) return;
    const list = visible(); if (!list.length) return;
    const i = Math.max(0, list.indexOf(myChamp(s)));
    for (let k = 1; k <= list.length; k++) {
      const id = list[(i + d * k + list.length * k) % list.length];
      if (!takenByTeammate(s, id)) { hover(id); return; }
    }
  };
  const onKey = (e) => {
    if (dead || e.target.tagName === 'SELECT') return;
    if (e.key === 'Enter') { lock(); e.preventDefault(); } else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { step(1); e.preventDefault(); } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { step(-1); e.preventDefault(); }
  };
  window.addEventListener('keydown', onKey);

  root.addEventListener('click', (e) => {
    const t = e.target.closest('[data-a]'); if (!t) return;
    const a = t.dataset.a;
    if (a === 'pick') hover(t.dataset.id);
    else if (a === 'lock') lock();
    else if (a === 'leave') onLeave && onLeave();
    else if (a === 'filter') { filter = t.dataset.f; sig = ''; }
  });
  root.addEventListener('change', (e) => {
    if (e.target.id !== 'bscs-sd' && e.target.id !== 'bscs-sf') return;
    const d = root.querySelector('#bscs-sd').value, f = root.querySelector('#bscs-sf').value;
    if (!validSpellPair(d, f)) { say('Pick two different summoner spells'); return; }
    spellSel = [d, f]; onSpells(d, f);
  });

  const slot = (r, ally, isMe, tc) => {
    const show = r && isChampionId(isMe ? myChamp(view) : r.champ) && (ally || r.locked);
    const d = show ? CHAMPIONS[isMe ? myChamp(view) : r.champ] : null;
    const em = d ? d.emoji : (r && r.champ && !ally ? '…' : '?');
    const nm = d ? d.name : (r && r.champ && !ally ? 'Hovering…' : 'Picking…');
    return `<div class="bscs-slot${isMe ? ' me' : ''}${r && r.locked ? ' lk' : ''}" style="--tc:${tc}"><span class="em">${esc(em)}</span><span><b>${esc(nm)}</b>${r && r.locked ? ' 🔒' : ''}<small>${esc(r ? (r.name || r.id) : '')}${r && r.isBot ? ' · bot' : ''}</small></span></div>`;
  };

  function render() {
    const s = view;
    const me = meRow(s), team = myTeam(s), enemy = team === 'blue' ? 'red' : 'blue';
    const mine = s.rows.filter((r) => r.team === team), theirs = s.rows.filter((r) => r.team !== team);
    const picking = s.phase === 'select';
    const champ = myChamp(s), locked = !!me?.locked;
    const total = s.rows.length, lockedN = s.rows.filter((r) => r.locked).length;
    const left = picking ? Math.max(0, Math.min(SELECT_MS, s.selectEndsAt - s.now)) : 0;
    const key = [s.phase, Math.ceil(left / 1000), lockedN, champ, locked, filter, flash, s.rows.map((r) => `${r.id}:${r.champ}:${r.locked}`).join(',')].join('|');
    const loadingBar = root.querySelector('.bscs-bar i');
    if (!picking && loadingBar) { loadingBar.style.width = `${Math.max(1, 100 * (1 - Math.max(0, Math.min(LOADING_MS, s.loadingEndsAt - s.now)) / LOADING_MS))}%`; }
    if (key === sig) return; sig = key;
    const d = CHAMPIONS[champ];
    const sk = d?.skills || {};
    const cards = visible().map((id) => {
      const c = CHAMPIONS[id];
      const st = takenByTeammate(s, id) ? 'taken' : (id === champ ? (locked ? 'locked' : 'mine') : (locked ? 'off' : ''));
      return `<button class="bscs-c ${st}" data-a="pick" data-id="${esc(id)}" title="${esc(c.title || '')}"><span class="e">${esc(c.emoji || '')}</span><span class="n">${esc(c.name)}${st === 'taken' ? ' ⛔' : ''}</span><span class="r">${esc(c.role || '')}</span></button>`;
    }).join('');
    const spellOpt = (id, sel) => `<option value="${id}"${id === sel ? ' selected' : ''}>${esc(SPELLS[id].icon)} ${esc(SPELLS[id].name)}</option>`;
    const msg = flash && Date.now() - flashAt < 2500 ? flash : (picking ? (locked ? `Locked in · waiting for the others (${lockedN}/${total || TEAM_SIZE * 2})` : 'Pick a champion, then LOCK IN (Enter)') : '');
    root.innerHTML = `
      <div class="bscs-top">
        <h1>${picking ? '🎯 CHAMPION SELECT' : '⏳ LOADING INTO THE OFFICE…'}</h1>
        ${picking ? `<span class="bscs-cd">0:${String(Math.ceil(left / 1000)).padStart(2, '0')}</span>` : ''}
        <span class="bscs-sub">🔒 ${lockedN}/${total || TEAM_SIZE * 2} locked</span>
        <span class="bscs-msg">${esc(msg)}</span>
        <span style="flex:1"></span>
        <button class="bscs-ghost" data-a="leave">Leave</button>
      </div>
      <div class="bscs-main">
        <div class="bscs-col"><div class="bscs-sub" style="color:${TEAM_INFO[team].css}">${esc(TEAM_INFO[team].name || team)} (you)</div>${mine.map((r) => slot(r, true, r.id === myId, TEAM_INFO[team].css)).join('')}</div>
        <div class="bscs-mid">
          ${picking ? `<div class="bscs-chips">${['all', ...ROLE_ORDER].map((f) => `<button class="bscs-chip${f === filter ? ' on' : ''}" data-a="filter" data-f="${f}">${esc(f.toUpperCase())}</button>`).join('')}</div>
          <div class="bscs-grid">${cards}</div>` : '<div class="bscs-bar" style="margin-top:20px"><i></i></div>'}
          ${d ? `<div class="bscs-det"><b style="font-size:17px">${esc(d.emoji || '')} ${esc(d.name)}</b> <span style="color:#ffd23f">${esc(d.title || '')}</span> <span style="color:#7ec8ff;float:right">${esc(d.role || '')}${d.lane ? ' · ' + esc(d.lane) : ''}</span>
            <div>${[['Q', sk.q], ['W', sk.w], ['E', sk.e], ['R', sk.r]].map(([k, x]) => x ? `<span class="sk" title="${esc(tText(`skill.${champ}.${k.toLowerCase()}`, x.desc || ''))}"><b>${k}</b> ${esc(x.icon || '')} ${esc(x.name || '')}</span>` : '').join('')}</div>
            <p>${esc(d.blurb || '')}</p></div>` : ''}
          <div class="bscs-bot">
            <label>D <select id="bscs-sd">${SPELL_IDS.map((i) => spellOpt(i, spellSel[0])).join('')}</select></label>
            <label>F <select id="bscs-sf">${SPELL_IDS.map((i) => spellOpt(i, spellSel[1])).join('')}</select></label>
            <span style="flex:1"></span>
            ${picking ? `<button class="bscs-btn" data-a="lock" ${(!champ || locked) ? 'disabled' : ''}>${locked ? 'LOCKED ✓' : 'LOCK IN'}</button>` : ''}
          </div>
        </div>
        <div class="bscs-col"><div class="bscs-sub" style="color:${TEAM_INFO[enemy].css}">${esc(TEAM_INFO[enemy].name || enemy)}</div>${theirs.map((r) => slot(r, false, false, TEAM_INFO[enemy].css)).join('')}</div>
      </div>`;
  }

  return {
    update() {
      if (dead) return;
      view = snap();
      if (!view) return;
      if (want) {
        const me = meRow(view);
        if (!me || me.locked || Date.now() - want.at > 3000) want = null;
        else if (me.champ === want.champ) { want = null; onLock(); }
      }
      render();
    },
    destroy() {
      dead = true; clearTimeout(queueTimer);
      window.removeEventListener('keydown', onKey);
      root.remove(); style.remove();
    },
  };
}
