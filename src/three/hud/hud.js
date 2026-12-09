// hud/hud.js - Cyber-IDE Three.js HUD (C6/C8): DOM overlay, parity with MobaHud.update(ctx).
// createHud({source,project,mode,opts}) -> {update(ctx), dispose, toast, tip, setStatus, setTarget, ...}
// Zero raw emoji characters anywhere. Preserves exact desktop vs touch separation & spatial contracts.
// Author: Duke Nguyen <duc.nguyen@onethesis.com>
import { CHAMPIONS, resolveSkill, nextStance, parseKitTags, parseCcTags, CC_TYPES } from '../../../shared/moba/champions.js';
import { ITEMS } from '../../../shared/moba/items.js';
import {
  TEAM_INFO, XP_TABLE, MAX_LEVEL, ULT_UNLOCK_LEVEL, RECALL_MS,
  parseObjectivesState, SPRINT_TIERS, SPRINT_MAX_STACKS, RELEASE_SOUL, EMOTE_COOLDOWN_MS,
} from '../../../shared/moba/rules.js';
import { parseDraftJson, normalizeDraftMode } from '../../../shared/moba/progression.js';
import { SPELLS, spellCooldownMs } from '../../../shared/moba/spells.js';
import { createMinimap } from './minimap.js';
import { createFeed } from './feed.js';
import { createTarget } from './target.js';
import { createExtras } from './extras.js';
import { createTooltip, skillCardHtml, spellCardHtml, champCardHtml, esc } from './tooltip.js';
import { AudioManager } from '../../core/AudioManager.js';
import { SaveManager } from '../../core/SaveManager.js';
import { toggleGameFullscreen, isFullscreenActive } from '../../core/WebShortcutGuard.js';
import { clearMatch } from '../../core/Identity.js';
import { t, onLangChange } from '../../core/I18n.js';
import { createShop, statIconHtml, hudIconHtml, itemIconHtml, teamIconHtml, shopItemCardHtml, iconHtml } from './shop.js';
import { skillIconHtml } from './skill-icons.js';
import { champCrestSvg, spellIconHtml, masteryCrestSvg } from './select-icons.js';
import { createChampSelect } from './champselect.js';
import { createScoreboard } from './scoreboard.js';
import { createAugments } from './augments.js';
import { createEndScreen } from './endscreen.js';
import { createNameplates } from './nameplates.js';
import { createPingWheel } from './pingwheel.js';
import { createEmoteWheel } from './emotewheel.js';
import { createSpectatorHud } from './spectator.js';
import { IS_MOBILE } from '../core/Quality.js';

function resolveLowFx(settings) {
  if (typeof settings === 'string') return settings === 'low' || IS_MOBILE;
  if (!settings) return IS_MOBILE;
  if (typeof settings.lowFx === 'boolean') return settings.lowFx;
  return !!(settings.lite || settings.lodMode === 'low' || settings.level === 'low' || IS_MOBILE);
}

const SLOTS = ['q', 'w', 'e', 'r'];
const SPELL_SLOTS = ['d', 'f'];
const ALLY_KEYS = ['F2', 'F3', 'F4', 'F5'];
const hex = (n) => '#' + ((n >>> 0) & 0xffffff).toString(16).padStart(6, '0');
const fmtTime = (ms) => { const s = Math.max(0, Math.floor(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const toArr = (a) => (!a ? [] : Array.isArray(a) ? a : Array.from(a));

function fmtKeyCode(code) {
  if (!code) return '-';
  if (code.startsWith('Key') && code.length === 4) return code.slice(3);
  if (code.startsWith('Digit') && code.length === 6) return code.slice(5);
  const map = {
    Space: 'SPACE',
    Backquote: '~ / `',
    Minus: '-',
    Equal: '=',
    BracketLeft: '[',
    BracketRight: ']',
    Backslash: '\\',
    Semicolon: ';',
    Quote: "'",
    Comma: ',',
    Period: '.',
    Slash: '/',
    ShiftLeft: 'L-SHIFT',
    ShiftRight: 'R-SHIFT',
    ControlLeft: 'L-CTRL',
    ControlRight: 'R-CTRL',
    AltLeft: 'L-ALT',
    AltRight: 'R-ALT',
    CapsLock: 'CAPS',
    ArrowUp: 'UP',
    ArrowDown: 'DOWN',
    ArrowLeft: 'LEFT',
    ArrowRight: 'RIGHT',
  };
  return map[code] || String(code).toUpperCase();
}

function clampMinimapScale(v) {
  const n = Number(v);
  return Number.isFinite(n) ? Math.max(0.85, Math.min(1.5, n)) : 1.0;
}
const CSS_URL = new URL('./hud.css', import.meta.url).href;
const CSS2_URL = new URL('./hud-lol.css', import.meta.url).href;
const CC_ICONS_MAX = 4;

// Vector CC glyphs for the bottom status tray (zero raw emojis)
const CC_TRAY_SVG = {
  stun: '<svg viewBox="0 0 18 18" width="16" height="16" fill="none" aria-hidden="true"><path d="M9 1.8L10.9 7.1L16.2 9L10.9 10.9L9 16.2L7.1 10.9L1.8 9L7.1 7.1L9 1.8Z" fill="currentColor"/></svg>',
  root: '<svg viewBox="0 0 18 18" width="16" height="16" fill="none" aria-hidden="true"><rect x="3" y="5.5" width="5" height="7" rx="2.2" stroke="currentColor" stroke-width="1.7"/><rect x="10" y="5.5" width="5" height="7" rx="2.2" stroke="currentColor" stroke-width="1.7"/><line x1="7" y1="9" x2="11" y2="9" stroke="currentColor" stroke-width="1.7"/></svg>',
  slow: '<svg viewBox="0 0 18 18" width="16" height="16" fill="none" aria-hidden="true"><path d="M9 2.6V15.4M4.5 10.8L9 15.4L13.5 10.8" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  silence: '<svg viewBox="0 0 18 18" width="16" height="16" fill="none" aria-hidden="true"><path d="M3.2 6.8H6.2L10 3.6V14.4L6.2 11.2H3.2V6.8Z" stroke="currentColor" stroke-width="1.5"/><path d="M12.2 6.4L15.6 11.6M15.6 6.4L12.2 11.6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
  charm: '<svg viewBox="0 0 18 18" width="16" height="16" fill="none" aria-hidden="true"><path d="M9 15.2C9 15.2 2.8 11 2.8 6.8C2.8 4.8 4.4 3.4 6.2 3.4C7.4 3.4 8.4 4.1 9 5C9.6 4.1 10.6 3.4 11.8 3.4C13.6 3.4 15.2 4.8 15.2 6.8C15.2 11 9 15.2 9 15.2Z" fill="currentColor"/></svg>',
  fear: '<svg viewBox="0 0 18 18" width="16" height="16" fill="none" aria-hidden="true"><path d="M9 2.4L15.8 14.8H2.2L9 2.4Z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><line x1="9" y1="7" x2="9" y2="10.8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="9" cy="12.8" r="1" fill="currentColor"/></svg>',
  taunt: '<svg viewBox="0 0 18 18" width="16" height="16" fill="none" aria-hidden="true"><circle cx="9" cy="9" r="6" stroke="currentColor" stroke-width="1.7"/><circle cx="9" cy="9" r="2.2" fill="currentColor"/></svg>',
  blind: '<svg viewBox="0 0 18 18" width="16" height="16" fill="none" aria-hidden="true"><path d="M2.2 9C4 5.8 6.4 4.2 9 4.2C11.6 4.2 14 5.8 15.8 9C14 12.2 11.6 13.8 9 13.8C6.4 13.8 4 12.2 2.2 9Z" stroke="currentColor" stroke-width="1.5"/><line x1="3.2" y1="14.8" x2="14.8" y2="3.2" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
  disarm: '<svg viewBox="0 0 18 18" width="16" height="16" fill="none" aria-hidden="true"><circle cx="9" cy="9" r="6.2" stroke="currentColor" stroke-width="1.7"/><line x1="4.8" y1="13.2" x2="13.2" y2="4.8" stroke="currentColor" stroke-width="1.8"/></svg>',
  suppress: '<svg viewBox="0 0 18 18" width="16" height="16" fill="none" aria-hidden="true"><rect x="3.2" y="3.2" width="11.6" height="11.6" rx="1.8" stroke="currentColor" stroke-width="1.7"/><path d="M6.2 6.2L11.8 11.8M11.8 6.2L6.2 11.8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
  airborne: '<svg viewBox="0 0 18 18" width="16" height="16" fill="none" aria-hidden="true"><path d="M9 15.2V2.8M4.5 7.2L9 2.8L13.5 7.2" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  untarget: '<svg viewBox="0 0 18 18" width="16" height="16" fill="none" aria-hidden="true"><circle cx="9" cy="9" r="6" stroke="currentColor" stroke-width="1.6" stroke-dasharray="3 2.2"/></svg>',
  stasis: '<svg viewBox="0 0 18 18" width="16" height="16" fill="none" aria-hidden="true"><rect x="5" y="3.4" width="2.8" height="11.2" rx="0.7" fill="currentColor"/><rect x="10.2" y="3.4" width="2.8" height="11.2" rx="0.7" fill="currentColor"/></svg>',
};

function el(parent, tag, cls, html) { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; if (parent) parent.appendChild(e); return e; }
const setText = (e, v) => { if (e._v !== v) { e._v = v; e.textContent = v; } };
const setHtml = (e, v) => { if (e._h !== v) { e._h = v; e.innerHTML = v; } };
const setStyle = (e, k, v) => { const key = `_s${k}`; if (e[key] !== v) { e[key] = v; e.style.setProperty(k, v); } };
const setHidden = (e, h) => { if (e.hidden !== h) e.hidden = h; };

const HUD_EXT_CSS_ID = 'bsh-obj-v2-css';
const HUD_EXT_CSS = `
#bsh-root .bsh-sbox .ic .bsi-skill,
#bsh-root .bsh-sbox .ic .bsi-spell {
  display: inline-flex; align-items: center; justify-content: center;
  line-height: 0; border-radius: 4px; overflow: hidden;
}
#bsh-root .tb-sprints {
  display: inline-flex; align-items: center; gap: 5px;
  pointer-events: auto;
}
#bsh-root .tb-pip {
  display: inline-block; width: 7px; height: 7px;
  transform: rotate(45deg);
  background: rgba(255, 255, 255, 0.16);
  border: 1px solid rgba(142, 163, 176, 0.36);
  border-radius: 1px;
  transition: background-color 0.2s ease, box-shadow 0.2s ease;
}
#bsh-root .tb-pip.on {
  background: #ffd700;
  border-color: #fff6cc;
  box-shadow: 0 0 6px rgba(255, 215, 0, 0.78);
}
#bsh-root .tb-soul-badge {
  display: inline-flex; align-items: center; justify-content: center;
  padding: 1px 5px; border-radius: 2px;
  font: 800 9px/1.2 Consolas, monospace; letter-spacing: 0.08em;
  color: #1c1200;
  background: linear-gradient(180deg, #fff1a8, #f5b841);
  border: 1px solid #fff8d6;
  box-shadow: 0 0 8px rgba(255, 215, 0, 0.65);
}
#bsh-root.bsh-compact .tb-sprints { gap: 3px; }
#bsh-root.bsh-compact .tb-pip { width: 5px; height: 5px; }
#bsh-root.bsh-compact .tb-soul-badge { font-size: 8px; padding: 0 3px; }
#bsh-root .bsh-epic .ep-seg.ci-up {
  color: #ffb74d; font-weight: 800;
}
#bsh-root .bsh-epic .ep-seg.ci-soon { color: #ffd180; }
#bsh-root .bsh-buff .bf-seg.sprint-seg {
  color: #ffd700;
  padding: 0 5px;
  background: rgba(42, 32, 8, 0.82);
  border: 1px solid rgba(255, 215, 0, 0.42);
  border-radius: 3px;
  pointer-events: auto;
}
#bsh-root .bsh-buff .bf-seg.sprint-seg.soul {
  color: #fff5c0;
  background: rgba(68, 48, 8, 0.92);
  border-color: #ffd700;
  box-shadow: 0 0 8px rgba(255, 215, 0, 0.35);
}
#bsh-root .bsh-emote-btn {
  position: relative; overflow: hidden; padding: 0;
}
#bsh-root .bsh-emote-btn .em-cd {
  position: absolute; inset: 0;
  background: rgba(4, 8, 14, 0.72);
  pointer-events: none;
}
`;

function ensureHudExtCss() {
  if (typeof document === 'undefined' || document.getElementById(HUD_EXT_CSS_ID)) return;
  const st = document.createElement('style');
  st.id = HUD_EXT_CSS_ID;
  st.textContent = HUD_EXT_CSS;
  if (document.head && document.head.firstChild) document.head.insertBefore(st, document.head.firstChild);
  else if (document.head) document.head.appendChild(st);
}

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
    pips += `<i class="tb-pip${on ? ' on' : ''}" title="${esc(pTip)}"></i>`;
  }
  const badge = soul ? `<span class="tb-soul-badge" title="${esc(RELEASE_SOUL.desc)}">SOUL</span>` : '';
  return team === 'blue' ? `${badge}${pips}` : `${pips}${badge}`;
}

export function createHud({ source, project, mode, opts = {} }) {
  ensureHudExtCss();
  if (!document.getElementById('bsh-css')) {
    const l = document.createElement('link'); l.id = 'bsh-css'; l.rel = 'stylesheet'; l.href = CSS_URL; document.head.appendChild(l);
    const l2 = document.createElement('link'); l2.id = 'bsh-css2'; l2.rel = 'stylesheet'; l2.href = CSS2_URL; document.head.appendChild(l2);
  }
  const old = document.getElementById('bsh-root'); if (old) old.remove();
  const root = document.createElement('div'); root.id = 'bsh-root';
  root.addEventListener('contextmenu', (e) => e.preventDefault());
  root.addEventListener('wheel', (e) => {
    if (!e.target.closest('.bsx-shop-l, .bsx-shop-r, .bsx-pb, .lob-list, .bsx-m-body, .bsh-settings-body, .end-box, .bsh-recap-body, .bsh-help-grid')) e.preventDefault();
  }, { passive: false });
  document.body.appendChild(root);
  let disposed = false;
  const isStory = mode === 'story';
  if (isStory) root.classList.add('bsh-mode-story');

  // ---- low-HP (<25%) combat edge vignette & Tower Aggro warning pill ----
  const lowHpVig = el(root, 'div', 'bsh-lowhp');
  lowHpVig.setAttribute('aria-hidden', 'true');
  let lowHpOn = false, lowHpCrit = false, lowHpPulseAt = 0;

  const aggroPill = el(
    root, 'div', 'bsh-aggro-pill bsh-stroke bsh-mono',
    `${hudIconHtml('tower', 14, '#ff5e5e')}<span class="ag-tx">FIREWALL LOCK-ON</span>${hudIconHtml('warn', 14, '#ffcf40')}`,
  );
  aggroPill.hidden = true;
  const aggroTxt = aggroPill.querySelector('.ag-tx');
  let towerAggroOn = false, towerAtkUntil = 0, towerAtkStructId = '', towerAtkKind = 'tower';

  // ---- top bar ----
  const top = el(root, 'div', 'bsh-top bsh-stroke');
  if (isStory) top.hidden = true;
  const topRow = el(top, 'div', 'bsh-top-row');
  const sprintBlueEl = el(topRow, 'div', 'tb-sprints tb-sprints-b');
  const kb = el(topRow, 'span', 'bsh-kb'), clockEl = el(topRow, 'span', 'bsh-clock'), kr = el(topRow, 'span', 'bsh-kr');
  const sprintRedEl = el(topRow, 'div', 'tb-sprints tb-sprints-r');
  const epicEl = el(top, 'div', 'bsh-epic bsh-mono'), buffEl = el(top, 'div', 'bsh-buff');

  // ---- left column + minimap + feed + target ----
  const left = el(root, 'div', 'bsh-left');
  const mmBox = el(root, 'div', 'bsh-mmbox');
  const mm = createMinimap({
    source,
    project,
    parent: mmBox,
    mode,
    camera: opts.camera || null,
    getVisionCanvas: opts.getVisionCanvas || null,
    hooks: opts.input ? { onTap: (x, y) => opts.input.minimapTap(x, y), onView: (x, y, ph) => opts.input.minimapView(x, y, ph) } : null,
  });

  // ---- Live 4-Teammate Ally Status Rail (anchored above minimap, click/F2-F5 to pan) ----
  const allyRail = el(mmBox, 'div', 'bsh-ally-rail bsh-pop');
  allyRail.hidden = true;
  const allyCards = [];
  const allyOrder = [];
  let allyPeekId = null, allyPeekTimer = 0, allyPeekDownAt = 0, allyPeekSource = '';

  const clearAllyPeekTimer = () => {
    if (allyPeekTimer) { clearTimeout(allyPeekTimer); allyPeekTimer = 0; }
  };
  const endAllyPeek = () => {
    clearAllyPeekTimer();
    if (!allyPeekId) return;
    allyPeekId = null;
    allyPeekSource = '';
    for (let i = 0; i < allyCards.length; i++) {
      allyCards[i]._peeking = false;
      allyCards[i].el.classList.remove('peeking');
    }
    if (opts.camera && typeof opts.camera.endPeek === 'function') opts.camera.endPeek();
    else if (opts.input && typeof opts.input.minimapView === 'function') opts.input.minimapView(0, 0, 'up');
  };
  const panToAllyById = (id) => {
    const st = source && typeof source.state === 'function' ? source.state() : null;
    const ch = st && st.champions && st.champions.get ? st.champions.get(id) : null;
    if (!ch || !Number.isFinite(ch.x) || !Number.isFinite(ch.y)) return false;
    if (opts.camera && typeof opts.camera.panTo === 'function') opts.camera.panTo(ch.x, ch.y);
    else if (opts.input && typeof opts.input.minimapView === 'function') opts.input.minimapView(ch.x, ch.y, 'down');
    return true;
  };
  const setPeekingCard = (id) => {
    for (let i = 0; i < allyCards.length; i++) {
      const on = !!id && allyCards[i].id === id;
      allyCards[i]._peeking = on;
      allyCards[i].el.classList.toggle('peeking', on);
    }
  };

  for (let i = 0; i < 4; i++) {
    const btn = el(
      allyRail, 'button', 'bsh-ally-card',
      `<div class="ar-top">`
      + `<span class="ar-key bsh-mono">${ALLY_KEYS[i]}</span>`
      + `<i class="ar-r locked"></i>`
      + `</div>`
      + `<div class="ar-port">`
      + `<span class="ar-crest"></span>`
      + `<span class="ar-lv bsh-mono">1</span>`
      + `<span class="ar-dead bsh-mono" hidden></span>`
      + `</div>`
      + `<div class="ar-hp"><i class="ar-hpf"></i><i class="ar-shf"></i></div>`
      + `<div class="ar-mp" hidden><i></i></div>`,
    );
    btn.type = 'button';
    btn.hidden = true;
    const card = {
      el: btn,
      id: '',
      champ: '',
      crest: btn.querySelector('.ar-crest'),
      rPip: btn.querySelector('.ar-r'),
      lv: btn.querySelector('.ar-lv'),
      deadOv: btn.querySelector('.ar-dead'),
      hpFill: btn.querySelector('.ar-hpf'),
      shFill: btn.querySelector('.ar-shf'),
      mpWrap: btn.querySelector('.ar-mp'),
      mpFill: btn.querySelector('.ar-mp > i'),
      _rCls: 'ar-r locked',
      _dead: false,
      _ovf: false,
      _tt: '',
    };
    btn.addEventListener('pointerdown', (e) => {
      if (e.button === 2 || !card.id) return;
      e.preventDefault();
      e.stopPropagation();
      clearAllyPeekTimer();
      try { btn.setPointerCapture(e.pointerId); } catch (_) { /* ok */ }
      allyPeekId = card.id;
      allyPeekSource = 'mouse';
      allyPeekDownAt = performance.now();
      setPeekingCard(card.id);
      panToAllyById(card.id);
      AudioManager.uiClick?.();
    });
    const onCardUp = () => {
      if (!allyPeekId || allyPeekSource !== 'mouse') return;
      if (opts.camera && opts.camera.locked === false) {
        endAllyPeek();
        return;
      }
      const heldMs = performance.now() - allyPeekDownAt;
      if (heldMs >= 240) {
        endAllyPeek();
        return;
      }
      clearAllyPeekTimer();
      allyPeekTimer = setTimeout(() => {
        allyPeekTimer = 0;
        endAllyPeek();
      }, 1350);
    };
    btn.addEventListener('pointerup', onCardUp);
    btn.addEventListener('pointercancel', onCardUp);
    allyCards.push(card);
  }

  function updateAllyRail(st, myId, myTeam, srvNow, phase, isSpec) {
    const show = !isStory && !isSpec && phase === 'playing' && !!myTeam && !!st && !!st.champions;
    if (!show) {
      setHidden(allyRail, true);
      mmBox.classList.remove('has-ally-rail');
      if (allyPeekId) endAllyPeek();
      return;
    }
    const present = new Set();
    const list = [];
    st.champions.forEach((c, id) => {
      if (!c || id === myId || c.team !== myTeam) return;
      present.add(id);
      list.push({ id, slot: Number.isFinite(c.slot) ? c.slot : 99 });
    });
    list.sort((a, b) => (a.slot - b.slot) || String(a.id).localeCompare(String(b.id)));
    allyOrder.length = 0;
    for (let i = 0; i < list.length; i++) allyOrder.push(list[i].id);
    const count = Math.min(4, allyOrder.length);
    setHidden(allyRail, count === 0);
    mmBox.classList.toggle('has-ally-rail', count > 0);
    if (count === 0) {
      if (allyPeekId) endAllyPeek();
      return;
    }

    for (let i = 0; i < 4; i++) {
      const card = allyCards[i];
      const id = i < count ? allyOrder[i] : '';
      const c = id ? st.champions.get(id) : null;
      if (!c) {
        card.id = '';
        setHidden(card.el, true);
        continue;
      }
      card.id = id;
      setHidden(card.el, false);
      if (card.champ !== (c.champ || '')) {
        card.champ = c.champ || '';
        setHtml(card.crest, champCrestSvg(card.champ, 28));
      }
      setText(card.lv, String(c.level | 0));

      const isDead = !!c.dead;
      if (card._dead !== isDead) {
        card._dead = isDead;
        card.el.classList.toggle('dead', isDead);
      }
      if (isDead) {
        const rem = Math.max(0, (c.respawnAt || 0) - srvNow);
        setText(card.deadOv, rem > 0 ? `${Math.ceil(rem / 1000)}s` : '...');
        setHidden(card.deadOv, false);
      } else {
        setHidden(card.deadOv, true);
      }

      const maxHp = Math.max(1, c.maxHp || 1);
      const hp = isDead ? 0 : Math.max(0, c.hp || 0);
      const sh = isDead ? 0 : Math.max(0, c.shield || 0);
      const hpF = Math.min(1, hp / maxHp);
      setStyle(card.hpFill, 'width', `${(hpF * 100).toFixed(1)}%`);
      if (sh > 0) {
        const shF = Math.min(1, sh / maxHp);
        const ovf = hpF + shF > 1;
        if (card._ovf !== ovf) { card._ovf = ovf; card.shFill.classList.toggle('ovf', ovf); }
        if (ovf) {
          setStyle(card.shFill, 'left', 'auto');
          setStyle(card.shFill, 'right', '0px');
        } else {
          setStyle(card.shFill, 'right', 'auto');
          setStyle(card.shFill, 'left', `${(hpF * 100).toFixed(1)}%`);
        }
        setStyle(card.shFill, 'width', `${(shF * 100).toFixed(1)}%`);
      } else {
        if (card._ovf) { card._ovf = false; card.shFill.classList.remove('ovf'); }
        setStyle(card.shFill, 'width', '0%');
      }

      const hasMp = (c.maxMana || 0) > 0;
      setHidden(card.mpWrap, !hasMp);
      if (hasMp) {
        const mpF = isDead ? 0 : Math.max(0, Math.min(1, (c.mana || 0) / c.maxMana));
        setStyle(card.mpFill, 'width', `${(mpF * 100).toFixed(1)}%`);
      }

      const rankR = c.ranks ? (c.ranks.r || 0) : (Number.isFinite(c.rankR) ? c.rankR : ((c.level || 1) >= ULT_UNLOCK_LEVEL ? 1 : 0));
      const ultUnlocked = (c.level || 1) >= ULT_UNLOCK_LEVEL && rankR > 0;
      const ultCdLeft = (c.cdR || 0) > srvNow ? (c.cdR - srvNow) : 0;
      const rCls = !ultUnlocked ? 'ar-r locked' : (ultCdLeft <= 0 && !isDead ? 'ar-r ready' : 'ar-r cd');
      if (card._rCls !== rCls) {
        card._rCls = rCls;
        card.rPip.className = rCls;
      }

      const def = CHAMPIONS[c.champ];
      const nm = c.name || (def && def.name) || 'Teammate';
      const rTxt = !ultUnlocked ? 'R Locked' : (ultCdLeft > 0 ? `R ${Math.ceil(ultCdLeft / 1000)}s` : 'R Ready');
      const tt = `${nm} (Lv.${c.level | 0}) · ${Math.round(hp)}/${Math.round(maxHp)} HP · ${rTxt} · Click / ${ALLY_KEYS[i]} to view`;
      if (card._tt !== tt) {
        card._tt = tt;
        card.el.title = tt;
      }
      const camFollowId = opts.camera && typeof opts.camera.getFollowId === 'function' ? opts.camera.getFollowId() : null;
      const isActiveView = allyPeekId === id || (camFollowId != null && camFollowId === id);
      if (card._peeking !== isActiveView) {
        card._peeking = isActiveView;
        card.el.classList.toggle('peeking', isActiveView);
      }
    }

    if (allyPeekId) {
      if (!present.has(allyPeekId)) endAllyPeek();
      else panToAllyById(allyPeekId);
    }
  }

  // Input.js owns F2-F5 ally hotkeys; hud.js only cancels an active mouse-click peek on Space/Z/Y
  const onAllyKeyDown = (e) => {
    if (disposed || e.repeat || !allyPeekId) return;
    const tag = e.target && e.target.tagName;
    if (tag && /^(INPUT|TEXTAREA)$/.test(tag)) return;
    if (e.code === 'Space' || e.code === 'KeyZ' || e.code === 'KeyY') endAllyPeek();
  };
  addEventListener('keydown', onAllyKeyDown);
  const feeds = createFeed({ source, root, left, onBannerShow: opts.onBannerShow || null });
  const target = createTarget({ parent: root });
  const pingWheel = createPingWheel({ root });
  const emoteWheel = createEmoteWheel({ root });

  // ---- bottom overlays ----
  const kit = el(root, 'div', 'bsh-kit bsh-stroke'), ccRow = el(root, 'div', 'bsh-ccrow bsh-stroke');
  const hidePill = el(root, 'div', 'bsh-hidepill bsh-stroke'); hidePill.hidden = true;
  const recallBox = el(root, 'div', 'bsh-recall bsh-stroke', '<span class="rc-txt"></span><i></i>'); recallBox.hidden = true;
  const recallTxt = recallBox.firstChild, recallFill = recallBox.lastChild;
  // ---- Non-blocking top-center respawn banner + independent collapsible Death Recap & 25s LAST RECAP pill ----
  const death = el(
    root, 'div', 'bsh-death bsh-stroke',
    `<div class="bsh-death-bar bsh-pop">`
    + `<div class="db-l">${hudIconHtml('skull', 20, '#ff5e5e')}`
    + `<div class="db-txt"><div class="dt">PUSHED TO PRODUCTION</div>`
    + `<div class="dh bsh-mono">${hudIconHtml('shop', 12, '#f0d58a')}<span>Shop open while respawning · battlefield remains visible</span></div></div></div>`
    + `<div class="db-r"><div class="dc bsh-mono"></div>`
    + `<button type="button" class="bsh-btn db-btn" data-da="shop">${hudIconHtml('shop', 12, '#f0d58a')}<span>SHOP</span></button>`
    + `<button type="button" class="bsh-btn db-btn db-recap-btn" data-da="recap" hidden>${hudIconHtml('stackTrace', 12, '#ff8a8a')}<span>RECAP</span></button>`
    + `</div></div>`,
  );
  death.hidden = true;
  const deathC = death.querySelector('.dc');
  const deathRecapBtn = death.querySelector('.db-recap-btn');
  death.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-da]');
    if (!btn) return;
    e.preventDefault();
    e.stopPropagation();
    AudioManager.uiClick?.();
    if (btn.dataset.da === 'shop') {
      if (extras && typeof extras.toggleShop === 'function') extras.toggleShop();
    } else if (btn.dataset.da === 'recap') {
      recapCollapsed = !recapCollapsed;
      syncRecapVisibility(Date.now());
    }
  });

  // ---- Collapsible Cyber-IDE Death Recap Stack Trace Card (mounted on root so it works post-respawn) ----
  const recapEl = el(root, 'div', 'bsh-recap bsh-pop');
  recapEl.hidden = true;
  const lastRecapPill = el(
    root, 'div', 'bsh-last-recap-pill bsh-pop bsh-mono',
    `<button type="button" class="lrp-btn" data-lrp="toggle">${hudIconHtml('stackTrace', 13, '#ff8a8a')}<span>LAST RECAP</span><span class="lrp-tm"></span></button>`
    + `<button type="button" class="lrp-x" data-lrp="dismiss" aria-label="Dismiss last death recap">${hudIconHtml('close', 11, '#8ea3b0')}</button>`,
  );
  lastRecapPill.hidden = true;
  const lastRecapTm = lastRecapPill.querySelector('.lrp-tm');
  let recapCollapsed = innerWidth < 768;
  let cachedRecap = null;
  let recapExpiresAt = 0;
  let recapPostOpen = false;
  let prevMeDead = false;
  let lastPhase = '';

  function recapSourceIcon(src) {
    if (src.champ && CHAMPIONS[src.champ]) return champCrestSvg(src.champ, 26);
    if (src.entityKind === 'tower') return hudIconHtml('tower', 22, '#ff8a8a');
    if (src.entityKind === 'epic') return hudIconHtml('deadlineClock', 22, '#ff5e5e');
    return hudIconHtml('bug', 22, '#f5b841');
  }

  const trRecap = (key, fallback, vars = null) => {
    const out = t(key, vars);
    if (out && out !== key) return out;
    if (!vars) return fallback;
    return String(fallback).replace(/\{(\w+)\}/g, (_, k) => (vars[k] == null ? '' : String(vars[k])));
  };

  function formatCcSuffered(ccMs, ccCount) {
    const sec = (Math.max(0, Number(ccMs) || 0) / 1000).toFixed(1);
    const count = Math.max(1, Math.round(Number(ccCount) || 0));
    const raw = t('recap.ccSuffered', { sec, count });
    if (raw && raw !== 'recap.ccSuffered') {
      if (raw.includes(sec)) return raw;
      return `${raw}: ${sec}s (${count})`;
    }
    return `${sec}s CC (${count})`;
  }

  function resolveCounterReason(reasonKey) {
    const raw = String(reasonKey || '').trim();
    const fullKey = raw.startsWith('recap.reason.') ? raw : (raw ? `recap.reason.${raw}` : 'recap.reason.burst');
    const fb = {
      'recap.reason.phys': 'Heavy physical damage taken - stack Armor',
      'recap.reason.magic': 'Heavy magic damage taken - stack Magic Resist',
      'recap.reason.cc': 'Heavy crowd control suffered - equip Cleanse / Tenacity',
      'recap.reason.burst': 'High burst damage - build defensive sustain',
    };
    return trRecap(fullKey, fb[fullKey] || fb['recap.reason.burst']);
  }

  function syncRecapVisibility(nowMs) {
    const isSpec = !!(source && source.isSpectator);
    const hasRecap = !!(cachedRecap && Number(cachedRecap.totalDmg) > 0 && lastPhase === 'playing' && !isSpec);
    const deadNow = prevMeDead && lastPhase === 'playing' && !isSpec;
    const showCard = hasRecap && (deadNow || (recapPostOpen && recapExpiresAt > nowMs));
    const showPill = hasRecap && !deadNow && recapExpiresAt > nowMs;
    setHidden(recapEl, !showCard);
    recapEl.classList.toggle('post-respawn', !deadNow && recapPostOpen);
    recapEl.classList.toggle('collapsed', deadNow ? recapCollapsed : false);
    const btn = recapEl.querySelector('.rcp-toggle');
    if (btn) {
      const collapsedNow = deadNow ? recapCollapsed : false;
      btn.textContent = !deadNow ? '[ X ]' : (collapsedNow ? '[ + ]' : '[ - ]');
      btn.setAttribute('aria-expanded', String(!collapsedNow));
    }
    setHidden(deathRecapBtn, !hasRecap);
    deathRecapBtn.classList.toggle('on', deadNow && !recapCollapsed);
    setHidden(lastRecapPill, !showPill);
    lastRecapPill.classList.toggle('open', showPill && recapPostOpen);
    if (showPill) {
      const remSec = Math.max(1, Math.ceil((recapExpiresAt - nowMs) / 1000));
      setText(lastRecapTm, `${remSec}s`);
    }
  }

  function renderRecap() {
    if (!cachedRecap || !(Number(cachedRecap.totalDmg) > 0)) {
      recapEl.hidden = true;
      recapEl.innerHTML = '';
      setHidden(lastRecapPill, true);
      setHidden(deathRecapBtn, true);
      return;
    }
    recapEl.hidden = false;
    recapEl.classList.toggle('collapsed', recapCollapsed);

    const totalDmg = Math.max(1, Math.round(Number(cachedRecap.totalDmg) || 0));
    const windowSec = ((Number(cachedRecap.windowMs) || 0) / 1000).toFixed(1);
    const totals = cachedRecap.totals || {};
    const phys = Math.max(0, Math.round(Number(totals.phys) || 0));
    const magic = Math.max(0, Math.round(Number(totals.magic) || 0));
    const trueDmg = Math.max(0, Math.round(Number(totals.trueDmg) || 0));
    const sumT = Math.max(1, phys + magic + trueDmg);

    let pPct = phys > 0 ? Math.round((phys / sumT) * 100) : 0;
    let mPct = magic > 0 ? Math.round((magic / sumT) * 100) : 0;
    const tPct = trueDmg > 0 ? Math.max(0, 100 - pPct - mPct) : 0;
    if (trueDmg === 0 && phys > 0 && magic > 0 && pPct + mPct !== 100) mPct = Math.max(0, 100 - pPct);

    const pW = ((phys / sumT) * 100).toFixed(1);
    const mW = ((magic / sumT) * 100).toFixed(1);
    const tW = ((trueDmg / sumT) * 100).toFixed(1);

    const ccMs = Math.max(0, Number(cachedRecap.ccMs) || 0);
    const ccCount = Math.max(0, Math.round(Number(cachedRecap.ccCount) || 0));
    const ccPillHtml = (ccMs > 0 || ccCount > 0)
      ? `<span class="rcp-cc-pill bsh-mono">${hudIconHtml('stun', 12, '#c084fc')}<span>${esc(formatCcSuffered(ccMs, ccCount))}</span></span>`
      : '';

    const sources = Array.isArray(cachedRecap.sources) ? cachedRecap.sources.slice(0, 3) : [];
    const framesHtml = sources.map((src) => {
      const srcTot = Math.max(0, Math.round(Number(src.total) || 0));
      const srcPct = Math.min(100, Math.round((srcTot / totalDmg) * 100));
      const def = src.champ ? CHAMPIONS[src.champ] : null;
      const srcName = String(src.name || (def && def.name) || 'Unknown');
      const champTag = def && def.name !== srcName ? `<span class="rcp-champ bsh-mono">(${esc(def.name)})</span>` : '';
      const killerPill = src.isKiller ? '<span class="rcp-killer bsh-mono">KILLING BLOW</span>' : '';
      const chips = (Array.isArray(src.breakdown) ? src.breakdown.slice(0, 4) : []).map((ab) => {
        const slotTag = ab.slot ? String(ab.slot).toUpperCase() : String(ab.kind || 'ATK').toUpperCase();
        const dtCls = ab.dmgType === 'true' ? 'true' : (ab.dmgType === 'magic' ? 'magic' : 'phys');
        return `<span class="rcp-chip ${dtCls} bsh-mono"><em>[${esc(slotTag)}]</em> ${esc(ab.label || 'Attack')} <b>${Math.round(Number(ab.dmg) || 0)}</b></span>`;
      }).join('');
      return `<div class="rcp-frame${src.isKiller ? ' killer' : ''}">`
        + `<div class="rcp-ico">${recapSourceIcon(src)}</div>`
        + `<div class="rcp-main">`
        + `<div class="rcp-src-line"><span class="rcp-at bsh-mono">at</span><b class="rcp-src-nm">${esc(srcName)}</b>${champTag}${killerPill}</div>`
        + `<div class="rcp-chips">${chips}</div>`
        + `</div>`
        + `<div class="rcp-amt bsh-mono">`
        + `<div class="rcp-amt-num"><b>${srcTot}</b><span>${srcPct}%</span></div>`
        + `<div class="rcp-amt-bar"><i style="width:${srcPct}%"></i></div>`
        + `</div>`
        + `</div>`;
    }).join('');

    const killerItems = (Array.isArray(cachedRecap.killerItems) ? cachedRecap.killerItems : [])
      .filter((id) => typeof id === 'string' && ITEMS[id])
      .slice(0, 6);
    const killerBuildHtml = killerItems.length
      ? `<div class="rcp-kbuild">`
        + `<span class="rcp-kb-lbl bsh-mono">${hudIconHtml('shop', 12, '#ff8a8a')}<span>${esc(trRecap('recap.killerBuild', 'Killer Build'))}</span></span>`
        + `<div class="rcp-kb-row">${killerItems.map((id) => `<span class="rcp-kb-it" title="${esc(ITEMS[id].name)}">${itemIconHtml(id, 24)}</span>`).join('')}</div>`
        + `</div>`
      : '';

    const ctr = cachedRecap.counter && typeof cachedRecap.counter === 'object' ? cachedRecap.counter : null;
    const ctrItem = ctr && typeof ctr.itemId === 'string' && ITEMS[ctr.itemId] ? ITEMS[ctr.itemId] : null;
    const counterHtml = ctrItem
      ? `<div class="rcp-counter">`
        + `<div class="rcp-ctr-ico">${itemIconHtml(ctrItem.id, 34)}</div>`
        + `<div class="rcp-ctr-info">`
        + `<div class="rcp-ctr-hd"><span class="rcp-ctr-tag bsh-mono">${esc(trRecap('recap.counterHint', 'Suggested Counter'))}</span><b class="rcp-ctr-nm">${esc(ctrItem.name)}</b><span class="rcp-ctr-cost bsh-mono">${ctrItem.cost | 0}g</span></div>`
        + `<div class="rcp-ctr-why">${esc(resolveCounterReason(ctr.reasonKey))}</div>`
        + `</div>`
        + `<button type="button" class="bsh-btn rcp-shop-btn bsh-mono" data-rcp-shop="${esc(ctrItem.id)}">${hudIconHtml('shop', 13, '#f0d58a')}<span>${esc(trRecap('recap.openShop', 'OPEN IN SHOP'))}</span></button>`
        + `</div>`
      : '';

    const footerHtml = (killerBuildHtml || counterHtml)
      ? `<div class="rcp-extra">${killerBuildHtml}${counterHtml}</div>`
      : '';

    recapEl.innerHTML = `<div class="bsh-recap-hd" data-rcp="toggle">`
      + `<div class="rcp-hd-l">${hudIconHtml('stackTrace', 15, '#ff5e5e')}<span class="rcp-title bsh-mono">FATAL EXCEPTION // STACK TRACE</span></div>`
      + `<div class="rcp-hd-r">`
      + ccPillHtml
      + `<span class="rcp-burst bsh-mono">${totalDmg} DMG in ${windowSec}s</span>`
      + `<button type="button" class="bsh-btn rcp-toggle bsh-mono" data-rcp="toggle" aria-expanded="${!recapCollapsed}">${recapCollapsed ? '[ + ]' : '[ - ]'}</button>`
      + `</div></div>`
      + `<div class="bsh-recap-body">`
      + `<div class="rcp-comp">`
      + `<div class="rcp-bar"><i class="seg phys" style="width:${pW}%"></i><i class="seg magic" style="width:${mW}%"></i><i class="seg true" style="width:${tW}%"></i></div>`
      + `<div class="rcp-leg bsh-mono">`
      + `<span class="leg phys"><i></i>PHYS ${pPct}%</span>`
      + `<span class="leg magic"><i></i>MAGIC ${mPct}%</span>`
      + `<span class="leg true"><i></i>TRUE ${tPct}%</span>`
      + `</div></div>`
      + `<div class="rcp-frames">${framesHtml}</div>`
      + footerHtml
      + `</div>`;
    syncRecapVisibility(Date.now());
  }

  recapEl.addEventListener('click', (e) => {
    const shopBtn = e.target.closest('[data-rcp-shop]');
    if (shopBtn) {
      e.preventDefault();
      e.stopPropagation();
      const itemId = shopBtn.dataset.rcpShop || '';
      AudioManager.uiClick?.();
      shop.open(itemId);
      return;
    }
    const tgl = e.target.closest('[data-rcp="toggle"]');
    if (!tgl) return;
    e.preventDefault();
    e.stopPropagation();
    AudioManager.uiClick?.();
    if (prevMeDead) recapCollapsed = !recapCollapsed;
    else recapPostOpen = false;
    syncRecapVisibility(Date.now());
  });

  lastRecapPill.addEventListener('click', (e) => {
    const act = e.target.closest('[data-lrp]');
    if (!act) return;
    e.preventDefault();
    e.stopPropagation();
    AudioManager.uiClick?.();
    if (act.dataset.lrp === 'dismiss') {
      cachedRecap = null;
      recapExpiresAt = 0;
      recapPostOpen = false;
      renderRecap();
      return;
    }
    recapPostOpen = !recapPostOpen;
    if (recapPostOpen) recapCollapsed = false;
    syncRecapVisibility(Date.now());
  });

  // ---- bottom 3-column tactical action deck ----
  const panel = el(root, 'div', 'bsh-panel bsh-pop');
  const lcol = el(panel, 'div', 'bsh-lcol');
  const who = el(lcol, 'div', 'bsh-who'), ring = el(who, 'div', 'bsh-ring'), face = el(who, 'div', 'bsh-face bsh-stroke'), lvEl = el(who, 'div', 'bsh-lv');
  const statsEl = el(lcol, 'div', 'bsh-stats'), statCells = {};
  let rgStatEl = null;
  for (const [k, col, tt] of [
    ['ad', '#f0d58a', 'Attack Damage'],
    ['ap', '#a78bfa', 'Ability Power'],
    ['ar', '#fbbf24', 'Armor'],
    ['as', '#fde047', 'Attack Speed'],
    ['rg', '#0ac8b9', 'Attack Range (Hover to preview)'],
    ['ms', '#50e88a', 'Move Speed'],
  ]) {
    const c = el(statsEl, 'div', k === 'rg' ? 'st bsh-st-rg' : 'st', `<span class="i">${statIconHtml(k, 13, col)}</span><b class="bsh-mono">0</b>`);
    c.title = tt;
    statCells[k] = c.lastChild;
    if (k === 'rg') rgStatEl = c;
  }

  const mid = el(panel, 'div', 'bsh-mid');
  const slotsRow = el(mid, 'div', 'bsh-slots');
  const hpBar = el(mid, 'div', 'bsh-bar', '<i class="lag"></i><i class="hp"></i><i class="sh"></i><u></u><b></b>');
  const hpLagFill = hpBar.children[0], hpFill = hpBar.children[1], shFill = hpBar.children[2], hpTicks = hpBar.children[3], hpTxt = hpBar.children[4];
  const mpBar = el(mid, 'div', 'bsh-bar mp', '<i></i><b></b>'), mpFill = mpBar.children[0], mpTxt = mpBar.children[1];

  const slots = {};
  const mkSlot = (k, sp) => {
    const s = el(slotsRow, 'div', `bsh-slot${sp ? ' sp' : ''}`);
    const box = el(s, 'div', 'bsh-sbox', '<span class="ic bsh-stroke"></span><div class="dim"></div><div class="nm"></div><div class="lock"></div><div class="cd"></div><div class="hold"></div><span class="key"></span><span class="mana"></span><span class="chg"></span>');
    box.style.pointerEvents = 'auto'; box.style.cursor = 'pointer';
    box.addEventListener('pointerdown', (e) => {
      e.preventDefault(); e.stopPropagation();
      if (e.button === 2) return;
      const inp = opts.input; if (!inp) return;
      if (sp) inp.spell(k, true); else inp.cast(k, true);
    });
    if (!sp) {
      const rel = (e) => { const inp = opts.input; if (inp && typeof inp.release === 'function') { e.stopPropagation(); inp.release(k); } };
      box.addEventListener('pointerup', rel);
      box.addEventListener('pointercancel', rel);
    }
    const o = { s, box, id: null, spec: null, champId: '', stance: '', cdTotal: 300, prev: undefined, prevLeft: 0, ready: false };
    for (const c of ['ic', 'dim', 'nm', 'lock', 'cd', 'hold', 'key', 'mana', 'chg']) o[c] = box.querySelector(`.${c}`);
    o.key.textContent = k.toUpperCase();
    o.nm.hidden = o.lock.hidden = o.hold.hidden = o.chg.hidden = true;
    if (!sp) {
      o.pips = el(s, 'div', 'bsh-pips');
      o.sub = el(s, 'div', 'bsh-sub bsh-mono');
      o.up = el(s, 'button', 'bsh-up', hudIconHtml('upArrow', 13, '#0a1016'));
      o.up.hidden = true;
      o.up.title = `Level up ${k.toUpperCase()} (Shift+${k.toUpperCase()} / Ctrl+${k.toUpperCase()} in Fullscreen)`;
      o.up.onclick = () => { if (opts.input) opts.input.upgrade(k); else { try { source.send('upgrade', { slot: k }); } catch (_) { /* closed */ } } };
    }
    slots[k] = o;
    return o;
  };
  for (const k of SLOTS) mkSlot(k, false);
  el(slotsRow, 'div', 'gap');
  for (const k of SPELL_SLOTS) mkSlot(k, true);

  const right = el(panel, 'div', 'bsh-right');
  const goldEl = el(right, 'div', 'bsh-gold-t bsh-stroke');
  const itemsEl = el(right, 'div', 'bsh-items'), items = [];
  for (let i = 0; i < 6; i++) {
    const d = el(itemsEl, 'div', 'bsh-item', '<span class="it-ic"></span><div class="dim" hidden></div><span class="it-cd" hidden></span>');
    d._id = '';
    d._ic = d.children[0];
    d._dim = d.children[1];
    d._cd = d.children[2];
    d.dataset.k = String(i + 1);
    items.push(d);
  }
  const kdaEl = el(right, 'div', 'bsh-kda bsh-stroke');

  const nameplates = createNameplates({ source, project, root });
  const rootEl = root;
  let lowFx = false, hpBarW = 0, lastShopOpen = false;
  let hpBarObs = null;
  if (typeof ResizeObserver === 'function') {
    hpBarObs = new ResizeObserver(() => {
      const cw = hpBar.clientWidth;
      if (cw > 0) hpBarW = cw;
    });
    hpBarObs.observe(hpBar);
  }
  function setQuality(settings) {
    lowFx = resolveLowFx(settings);
    root.classList.toggle('bsh-low-fx', lowFx);
    nameplates.setQuality(settings);
    mm.setQuality(settings);
  }
  setQuality(opts.quality || (opts.getQuality ? opts.getQuality() : null));
  const SCALE_KEY = 'bugsmash.hud.scale';
  // Comfortable desktop default (0.9 >= 1200px wide), compact on narrow screens;
  // user-saved scale preferences remain respected. Minimap uses its own --mm-scale setting.
  let userScale = innerWidth >= 1200 ? 0.9 : 0.7;
  try { const sv = parseFloat(localStorage.getItem(SCALE_KEY)); if (Number.isFinite(sv)) userScale = Math.max(0.7, Math.min(1.25, sv)); } catch (_) { /* ignore */ }

  // CRITICAL: Preserve exact desktop vs touch separation (touchscreen desktop PCs stay desktop!).
  const fit = () => {
    const w = innerWidth, h = innerHeight;
    const fineMouse = !!(window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches);
    const coarseOnly = !fineMouse && !!(window.matchMedia && matchMedia('(pointer: coarse)').matches);
    const compact = w < 900 || coarseOnly || root.classList.contains('bsx-touch');
    root.classList.toggle('bsh-compact', compact);
    const base = compact ? Math.max(0.6, Math.min(1, w / 900, h / 460)) : Math.max(0.72, Math.min(1.3, w / 1280, h / 720));
    const hs = Math.max(0.5, Math.min(1.6, base * userScale));
    rootEl.style.setProperty('--hs', hs.toFixed(3));
    hpBarW = 0;
  };

  const scaleBox = el(panel, 'div', 'bsh-scale');
  const champOnlyPill = el(
    panel, 'div', 'bsh-champonly-pill bsh-stroke bsh-mono',
    `${hudIconHtml('pingDefault', 12, '#ff5e5e')}<span>CHAMP ONLY</span>`,
  );
  champOnlyPill.hidden = true;
  let extras = null;
  let targetChampsOnly = false;
  function setTargetChampsOnly(active) {
    targetChampsOnly = !!active;
    setHidden(champOnlyPill, !targetChampsOnly || !!(source && source.isSpectator));
    if (extras && typeof extras.setTargetChampsOnly === 'function') {
      extras.setTargetChampsOnly(targetChampsOnly);
    }
  }
  const bScaleUp = el(scaleBox, 'button', 'bsh-scb', '+'); bScaleUp.title = 'Increase HUD size';
  const bScaleDn = el(scaleBox, 'button', 'bsh-scb', '-'); bScaleDn.title = 'Decrease HUD size';
  const FS_SVG = '<svg viewBox="0 0 16 16" width="13" height="13" fill="none" aria-hidden="true"><path d="M2.5 6V2.5H6M10 2.5H13.5V6M13.5 10V13.5H10M6 13.5H2.5V10" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const FS_EXIT_SVG = '<svg viewBox="0 0 16 16" width="13" height="13" fill="none" aria-hidden="true"><path d="M6 2.5V6H2.5M10 2.5V6H13.5M13.5 10H10V13.5M2.5 10H6V13.5" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const bFs = el(scaleBox, 'button', 'bsh-scb bsh-fs-btn', FS_SVG);
  bFs.type = 'button';
  bFs.setAttribute('aria-label', 'Toggle Fullscreen');
  const syncFsBtn = () => {
    const fs = isFullscreenActive();
    bFs.innerHTML = fs ? FS_EXIT_SVG : FS_SVG;
    bFs.classList.toggle('on', fs);
    bFs.title = fs
      ? 'Exit Fullscreen (Ctrl+W is locked for W level-up while Fullscreen)'
      : 'Fullscreen (F11) - captures Ctrl+W so it levels up W instead of closing tab';
  };
  syncFsBtn();
  const bHelp = el(scaleBox, 'button', 'bsh-scb bsh-help-btn', '?');
  bHelp.type = 'button';
  bHelp.dataset.act = 'controls-help';
  bHelp.title = 'Controls Cheatsheet (? / F1)';
  bHelp.setAttribute('aria-label', 'Controls Cheatsheet');
  let myMasteryLv = 1, myMasteryChamp = '', emoteCdUntil = 0;
  const bEmote = el(scaleBox, 'button', 'bsh-scb bsh-emote-btn', `${masteryCrestSvg(1, 16)}<i class="em-cd" hidden></i>`);
  bEmote.title = 'Emote Wheel (Hold T) / Flash Mastery Crest (Ctrl+6)';
  const bEmoteCd = bEmote.querySelector('.em-cd');

  // ---- Cyber-IDE Controls Cheatsheet Overlay (? / F1 / [?] button) ----
  const trH = (key, fb) => { const s = t(key); return s && s !== key ? s : fb; };
  let helpOpen = false;
  const helpEl = el(root, 'div', 'bsh-help-ov bsh-pop');
  helpEl.hidden = true;
  helpEl.setAttribute('role', 'dialog');
  helpEl.setAttribute('aria-modal', 'true');
  helpEl.setAttribute('aria-label', 'Controls Cheatsheet');

  function renderHelpModal() {
    const kb = SaveManager.getKeybinds ? SaveManager.getKeybinds() : {};
    const cfg = SaveManager.getSettings ? SaveManager.getSettings() : {};
    const k = (act, fb = '-') => fmtKeyCode(kb[act] || fb);
    const kQ = k('q', 'KeyQ'), kW = k('w', 'KeyW'), kE = k('e', 'KeyE'), kR = k('r', 'KeyR');
    const tcMode = cfg && cfg.targetChampsMode === 'toggle' ? 'Toggle' : 'Hold';
    const sections = [
      {
        title: trH('ctrl.combat', 'COMBAT & SKILLS'),
        icon: 'target',
        col: '#ff6b6b',
        rows: [
          ['R-Click', 'Move / Attack Target'],
          [`${kQ} ${kW} ${kE} ${kR}`, 'Cast Champion Skills'],
          [`Shift / Ctrl + ${kQ}${kW}${kE}${kR}`, `Level Up Skill (Ctrl+${kW} in Fullscreen)`],
          [`${k('d', 'KeyD')} / ${k('f', 'KeyF')}`, 'Summoner Spells'],
          [`${k('attackMove', 'KeyA')} / ${k('attackNearest', 'Space')}`, 'Attack-Move / Attack Nearest'],
          [k('targetChamps', 'Backquote'), `Target Champions Only (${tcMode})`],
          [k('stop', 'KeyS'), 'Stop Current Action'],
        ],
      },
      {
        title: trH('ctrl.economy', 'SHOP & ITEMS'),
        icon: 'shop',
        col: '#f0d58a',
        rows: [
          [k('shop', 'KeyP'), 'Open Office Shop'],
          [k('itemActive', 'Digit1'), 'Use Active Item'],
          [k('ward', 'Digit4'), 'Place CCTV Ward'],
          [k('recall', 'KeyB'), 'Recall to Base'],
          [k('info', 'KeyC'), 'Champion Telemetry'],
        ],
      },
      {
        title: trH('ctrl.tactical', 'TACTICAL & COMMS'),
        icon: 'chat',
        col: '#0ac8b9',
        rows: [
          [`${k('ping', 'KeyG')} / Alt + Drag`, 'Tactical Ping Wheel'],
          [`${k('emote', 'KeyT')} (Hold)`, 'Emote Wheel / Story Talk'],
          ['Ctrl + 6', 'Flash Mastery Crest'],
          ['Enter', 'Team Chat'],
          ['Tab', 'Standup Scoreboard'],
          ['F9 / F10', 'Rollback Vote (Yes / No)'],
        ],
      },
      {
        title: trH('ctrl.camera', 'CAMERA & SYSTEM'),
        icon: 'camera',
        col: '#7ec8ff',
        rows: [
          [k('camLock', 'KeyY'), 'Toggle Camera Lock'],
          ['Space / Z', 'Center Camera on Self'],
          ['F2 - F5 / Click Rail', 'View Teammate Camera'],
          ['M', 'Mute All Audio'],
          ['F11', 'Fullscreen (Locks Ctrl+W)'],
          ['? / F1 / Esc', 'Cheatsheet / Pause & Settings'],
        ],
      },
    ];
    const gridHtml = sections.map((sec) => {
      const rHtml = sec.rows.map(([k, v]) => (
        `<div class="bsh-help-row"><kbd class="bsh-help-k">${esc(k)}</kbd><span>${esc(v)}</span></div>`
      )).join('');
      return `<section class="bsh-help-sec"><h4 style="color:${sec.col}">${hudIconHtml(sec.icon, 13, sec.col)}<span>${esc(sec.title)}</span></h4>${rHtml}</section>`;
    }).join('');
    helpEl.innerHTML = `<div class="bsh-help-box">`
      + `<div class="bsh-help-hd">`
      + `<div class="bsh-help-tl">${hudIconHtml('keyboard', 17, '#0ac8b9')}<div><b>${esc(trH('ctrl.title', 'CONTROLS CHEATSHEET'))}</b><small>${esc(trH('ctrl.sub', 'Press ? or F1 anytime to toggle'))}</small></div></div>`
      + `<button type="button" class="bsh-btn bsh-help-x" data-hc="close" aria-label="Close">${hudIconHtml('close', 14)}</button>`
      + `</div>`
      + `<div class="bsh-help-grid">${gridHtml}</div>`
      + `<div class="bsh-help-foot"><button type="button" class="bsh-btn" data-hc="close">${esc(trH('ctrl.close', 'CLOSE (ESC)'))}</button></div>`
      + `</div>`;
  }
  function setHelpOpen(next) {
    const on = !!next;
    if (helpOpen === on) return;
    helpOpen = on;
    if (helpOpen) renderHelpModal();
    helpEl.hidden = !helpOpen;
    bHelp.classList.toggle('on', helpOpen);
  }
  helpEl.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    if (e.target === helpEl || e.target.closest('[data-hc="close"]')) {
      e.preventDefault();
      AudioManager.uiClick?.();
      setHelpOpen(false);
    }
  });
  bHelp.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    AudioManager.uiClick?.();
    setHelpOpen(!helpOpen);
  });
  const onHelpKey = (e) => {
    if (disposed || e.repeat) return;
    const tag = e.target && e.target.tagName;
    const typing = !!(tag && /^(INPUT|TEXTAREA)$/.test(tag));
    if (e.key === 'Escape' && helpOpen) {
      e.preventDefault();
      e.stopPropagation();
      setHelpOpen(false);
      return;
    }
    if (typing) return;
    if (e.key === '?' || e.key === 'F1') {
      e.preventDefault();
      e.stopPropagation();
      AudioManager.uiClick?.();
      setHelpOpen(!helpOpen);
    }
  };
  addEventListener('keydown', onHelpKey, true);

  // Sync persisted colorblind, reduced-motion, minimap scale & live cheatsheet keybinds
  const syncColorblind = (s) => {
    try {
      const cfg = s || SaveManager.getSettings();
      document.body.classList.toggle('bs-colorblind', !!(cfg && cfg.colorblind));
      document.body.classList.toggle('bs-reduced-motion', !!(cfg && cfg.reducedMotion));
      rootEl.style.setProperty('--mm-scale', clampMinimapScale(cfg && cfg.minimapScale).toFixed(2));
      if (helpOpen) renderHelpModal();
    } catch (_) { /* ignore */ }
  };
  syncColorblind(null);
  const setUserScale = (delta) => {
    userScale = Math.round(Math.max(0.7, Math.min(1.25, userScale + delta)) * 100) / 100;
    try { localStorage.setItem(SCALE_KEY, String(userScale)); } catch (_) { /* ignore */ }
    fit(); AudioManager.uiClick?.();
    feeds.toast(`HUD size: ${Math.round(userScale * 100)}%`, '#f0d58a', 1200);
  };
  bScaleUp.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); setUserScale(0.1); });
  bScaleDn.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); setUserScale(-0.1); });
  bFs.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    AudioManager.uiClick?.();
    toggleGameFullscreen().then(syncFsBtn);
  });
  document.addEventListener('fullscreenchange', syncFsBtn);
  document.addEventListener('webkitfullscreenchange', syncFsBtn);
  bEmote.addEventListener('pointerdown', (e) => {
    e.preventDefault(); e.stopPropagation();
    const nowMs = Date.now();
    if (nowMs < emoteCdUntil || (source && source.isSpectator)) return;
    if (opts.input && typeof opts.input.triggerEmote === 'function') {
      opts.input.triggerEmote('mastery');
    } else {
      try { source.send('emote', { kind: 'mastery', level: myMasteryLv }); } catch (_) { /* closed */ }
    }
    emoteCdUntil = nowMs + EMOTE_COOLDOWN_MS;
    AudioManager.uiClick?.();
  });
  let fitted = false; fit(); addEventListener('resize', fit);

  // ---- C8 panels: tooltip + shop + scoreboard (TAB) + augment picker + end screen ----
  const hk = opts.hooks || {};
  const hooksOut = { onPlayAgain: opts.onPlayAgain || hk.onPlayAgain, onExit: opts.onExit || hk.onExit };
  const tooltip = createTooltip(root);
  const shop = createShop({ root, source, toast: (m, c) => feeds.toast(m, c), tooltip });
  const sbd = createScoreboard({ root, source });
  const augs = createAugments({ root, source, toast: (m, c, ms) => feeds.toast(m, c, ms) });
  const endScr = createEndScreen({ root, source, hooks: hooksOut, toast: (m, c, ms) => feeds.toast(m, c, ms) });
  extras = createExtras({
    root, source, opts,
    hudApi: {
      toast: (m, c, i, ms) => feeds.toast(m, c, i, ms),
      setScoreboard: (on) => sbd.set(on),
      scoreboardOpen: () => sbd.isOpen(),
      shop,
      pingWheel,
      emoteWheel,
      setTargetChampsOnly,
      getTargetChampsOnly: () => targetChampsOnly,
      onExit: () => (hooksOut.onExit ? hooksOut.onExit() : (location.href = location.pathname + '?scene=menu&renderer=3d')),
    },
  });
  const spectatorHud = createSpectatorHud({
    root,
    source,
    camera: opts.camera || null,
    minimap: mm,
    onToggleScoreboard: () => sbd.set(!sbd.isOpen()),
    onTogglePause: () => extras.togglePause(),
  });
  fit();
  const modalOpen = () => helpOpen || augs.isOpen() || endScr.isOpen() || extras.pauseOpen();

  // ---- Waiting / Lobby phase overlay ----
  const lobbyEl = el(root, 'div', 'bsx-lobby bsh-pop'); lobbyEl.hidden = true;
  let lobbySig = '', cs = null, csCtx = null;
  const leaveMatch = () => {
    clearMatch();
    if (typeof hooksOut.onExit === 'function') hooksOut.onExit();
    else location.href = location.pathname + '?scene=menu&renderer=3d';
  };

  let lastDraftRaw = '', lastDraftParsed = parseDraftJson('');
  function getDraft(st) {
    const raw = typeof st?.draftJson === 'string' ? st.draftJson : '';
    if (raw !== lastDraftRaw) {
      lastDraftRaw = raw;
      lastDraftParsed = parseDraftJson(raw);
    }
    return { raw, draft: lastDraftParsed };
  }

  function updateSelect(st, phase, srvNow) {
    const on = !!st && (phase === 'ban' || phase === 'select' || phase === 'loading');
    if (!on) { if (cs) { cs.destroy(); cs = null; } return false; }
    csCtx = { st, srvNow };
    if (!cs) {
      const mine = st.champions && st.champions.get ? st.champions.get(source.localId) : null;
      cs = createChampSelect({
        myId: source.localId,
        spells: mine && mine.spellD && mine.spellF ? [mine.spellD, mine.spellF] : undefined,
        snap: () => {
          const rows = [];
          const draftMode = normalizeDraftMode(csCtx.st.draftMode);
          const { raw: draftJson, draft } = getDraft(csCtx.st);
          if (csCtx.st.champions && csCtx.st.champions.forEach) {
            csCtx.st.champions.forEach((c, id) => rows.push({
              id,
              team: c.team,
              champ: c.champ,
              locked: !!c.locked,
              name: c.name,
              isBot: !!c.isBot,
              spellD: c.spellD,
              spellF: c.spellF,
              role: (draft.roles && draft.roles[id]) || '',
            }));
          }
          return {
            phase: csCtx.st.phase,
            draftMode,
            draftJson,
            draft,
            banEndsAt: draft.banEndsAt,
            banSeats: draft.banSeats,
            banned: draft.banned,
            roles: draft.roles,
            selectEndsAt: Number(csCtx.st.selectEndsAt) || 0,
            loadingEndsAt: Number(csCtx.st.loadingEndsAt) || 0,
            now: csCtx.srvNow,
            rows,
          };
        },
        onPick: (champ) => { try { source.send('pick', { champ }); } catch (_) { /* closed */ } },
        onLock: () => { try { source.send('lock', {}); } catch (_) { /* closed */ } },
        onBan: (champ) => { try { source.send('ban', { champ }); } catch (_) { /* closed */ } },
        onLockBan: () => { try { source.send('lockBan', {}); } catch (_) { /* closed */ } },
        onRole: (role) => { try { source.send('role', { role }); } catch (_) { /* closed */ } },
        onSpells: (d, f) => { try { source.send('spells', { d, f }); } catch (_) { /* closed */ } },
        onLeave: leaveMatch,
      });
    }
    cs.update();
    return true;
  }

  lobbyEl.addEventListener('click', (e) => {
    const tgt = e.target.closest('[data-la]'); if (!tgt) return;
    AudioManager.uiClick?.();
    if (tgt.dataset.la === 'start') { try { source.send('startNow', {}); } catch (_) { /* closed */ } }
    else if (tgt.dataset.la === 'leave') leaveMatch();
  });

  function updateLobby(st, phase, srvNow) {
    if (updateSelect(st, phase, srvNow)) { setHidden(lobbyEl, true); lobbySig = ''; return; }
    const show = phase === 'lobby';
    setHidden(lobbyEl, !show);
    if (!show || !st) { lobbySig = ''; return; }
    const rows = [];
    if (st.champions && st.champions.forEach) st.champions.forEach((c, id) => rows.push({ id, c }));
    const leftMs = st.lobbyEndsAt ? Math.max(0, st.lobbyEndsAt - srvNow) : 0;
    const sec = Math.ceil(leftMs / 1000);
    const sig = `${phase}|${sec}|${rows.map((r) => `${r.id}:${r.c.champ}:${r.c.team}:${r.c.ready ? 1 : 0}`).join(',')}`;
    if (sig === lobbySig) return;
    lobbySig = sig;
    const headIcon = phase === 'loading' ? hudIconHtml('hourglass', 17, '#0ac8b9') : hudIconHtml('coffee', 17, '#f0d58a');
    const title = phase === 'loading' ? 'LOADING INTO THE OFFICE...' : phase === 'ban' ? 'BAN PHASE IN PROGRESS' : phase === 'select' ? 'CHAMPION SELECT IN PROGRESS' : 'WAITING IN LOBBY';
    const listHtml = rows.map(({ id, c }) => {
      const d = CHAMPIONS[c.champ];
      const tc = c.team === 'red' ? '#ff5e5e' : '#39c2ff';
      const statusHtml = c.isBot
        ? `${hudIconHtml('bot', 13, '#8ea3b0')}<span>BOT</span>`
        : (c.ready ? `${hudIconHtml('check', 13, '#52e07a')}<span>READY</span>` : '<span>...</span>');
      return `<div class="lob-r" style="--tc:${tc}"><span class="lob-who">${champCrestSvg(c.champ, 24)}<b>${esc(c.name || id)}</b><small>${d ? esc(d.name) : ''}</small></span><span class="lob-st">${statusHtml}</span></div>`;
    }).join('') || '<div class="lob-empty">Connecting coworkers...</div>';
    lobbyEl.innerHTML = `<div class="lob-box"><div class="lob-t">${headIcon}<span>${title}</span></div>`
      + (sec > 0 ? `<div class="lob-cd">Starting in ${sec}s</div>` : '')
      + `<div class="lob-list">${listHtml}</div>`
      + `<div class="lob-acts">${phase === 'lobby' ? `<button class="bsh-btn yes" data-la="start">${esc(t('ui.startNow'))}</button>` : ''}<button class="bsh-btn no" data-la="leave">${esc(t('ui.leave'))}</button></div></div>`;
  }

  // ---- First-session coach tips (zero emojis) ----
  const coachSeen = new Set();
  let coachAt = 0;
  function tickCoach(me, st, srvNow, now, canShop, phase) {
    if (!me || phase !== 'playing' || now < coachAt || opts.sandbox || root.classList.contains('bsx-sandbox')) return;
    coachAt = now + 1500;
    const say = (id, msg, ms = 5500) => { if (coachSeen.has(id)) return false; coachSeen.add(id); feeds.tip(msg, ms); return true; };
    if (me.dead) { say('dead_shop', '[TIP] Shop (P) is open while dead - spend your gold before respawning.'); return; }
    if ((me.maxHp || 0) > 0 && me.hp / me.maxHp < 0.28 && !canShop) { if (say('low_hp', '[TIP] Low HP. Press B to Recall to your break room and heal up.')) return; }
    if ((me.level || 1) >= ULT_UNLOCK_LEVEL) { if (say('ult', '[TIP] Level 6 reached. Your Ultimate (R) is now unlocked.')) return; }
    if (canShop && (me.gold | 0) >= 350) { if (say('fountain_gold', '[TIP] You have gold in the break room - press P to open the Office Supply Store.')) return; }
    const epSoon = (at) => at > srvNow && at - srvNow <= 30000;
    const objCoach = !isStory && st ? getObjectives(st) : null;
    if (!isStory && st && (epSoon(st.epicGoldenAt || 0) || epSoon(st.epicDeadlineAt || 0) || (objCoach && !objCoach.heraldDone && epSoon(objCoach.heraldAt || 0)))) {
      if (say('epic_soon', '[TIP] An Epic objective spawns in the river in <30s. Group with your team.')) return;
    }
    if (st && st.startedAt && srvNow - st.startedAt > 18000) { say('space_atk', '[TIP] Hold SPACE to attack the nearest enemy or tower, TAB for Standup Board.'); }
  }

  // ---- Rich hover tooltips & bottom HUD interactions ----
  let meRef = null;
  const setHoverSlot = (slot) => {
    const inp = opts.input; if (!inp) return;
    if (typeof inp.setHoverSlot === 'function') inp.setHoverSlot(slot);
    else if (typeof inp.hoverSlot === 'function') inp.hoverSlot(slot);
  };
  for (const k of SLOTS) {
    const sl = slots[k];
    sl.box.addEventListener('pointerenter', () => {
      const me = meRef, def = me && CHAMPIONS[me.champ]; if (!def) return;
      const stance = kitTags && kitTags.stance, sk = resolveSkill(def, k, stance); if (!sk) return;
      tooltip.show(skillCardHtml(def, k, stance, me), sl.box, { above: true, color: hex(sk.color == null ? 0x0ac8b9 : sk.color) });
      setHoverSlot(k);
    });
    sl.box.addEventListener('pointerleave', () => { tooltip.hide(); setHoverSlot(null); });
  }
  for (const k of SPELL_SLOTS) {
    const sl = slots[k];
    sl.box.addEventListener('pointerenter', () => {
      const me = meRef, sp = sl.id && SPELLS[sl.id]; if (!sp) return;
      tooltip.show(spellCardHtml(sp, k, (me && me.level) || 1), sl.box, { above: true, color: hex(sp.color == null ? 0x0ac8b9 : sp.color) });
      setHoverSlot(k);
    });
    sl.box.addEventListener('pointerleave', () => { tooltip.hide(); setHoverSlot(null); });
  }
  if (rgStatEl) {
    rgStatEl.style.pointerEvents = 'auto';
    rgStatEl.style.cursor = 'crosshair';
    rgStatEl.addEventListener('pointerenter', () => { setHoverSlot('aa'); });
    rgStatEl.addEventListener('pointerleave', () => { setHoverSlot(null); });
  }
  who.style.pointerEvents = 'auto'; who.style.cursor = 'pointer';
  who.addEventListener('pointerenter', () => {
    const me = meRef, def = me && CHAMPIONS[me.champ]; if (!def) return;
    tooltip.show(champCardHtml(def, me), who, { above: true });
  });
  who.addEventListener('pointerleave', () => { tooltip.hide(); });
  items.forEach((d) => {
    d.style.pointerEvents = 'auto';
    d.addEventListener('pointerenter', () => {
      if (!d._id || !meRef) return;
      tooltip.show(shopItemCardHtml(d._id, toArr(meRef.items), meRef.gold | 0), d, { above: true });
    });
    d.addEventListener('pointerleave', () => { tooltip.hide(); });
    d.addEventListener('pointerdown', (e) => {
      e.preventDefault(); e.stopPropagation();
      const it = d._id && ITEMS[d._id];
      if (it && (it.active || it.consumable)) {
        try { source.send('active', {}); } catch (_) { /* closed */ }
        AudioManager.uiClick?.();
      } else {
        AudioManager.uiClick?.();
        extras.toggleShop();
      }
    });
  });
  goldEl.style.pointerEvents = 'auto'; goldEl.style.cursor = 'pointer'; goldEl.title = 'Open Shop (P)';
  goldEl.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); AudioManager.uiClick?.(); extras.toggleShop(); });

  const offs = [
    onLangChange(() => { lobbySig = ''; tooltip.hide(); if (helpOpen) renderHelpModal(); if (cachedRecap) renderRecap(); }),
    SaveManager.onSettingsChange(syncColorblind),
  ];
  const sub = (type, fn) => { const o = source.on(type, (m) => { if (disposed) return; fn(m); }); if (typeof o === 'function') offs.push(o); };
  sub('atk', (arr) => {
    if (!Array.isArray(arr) || !source || source.isSpectator) return;
    const myId = source.localId;
    if (!myId) return;
    const st = typeof source.state === 'function' ? source.state() : null;
    const structs = st && st.structures;
    if (!structs || !structs.get) return;
    const meCh = st.champions && st.champions.get ? st.champions.get(myId) : null;
    const myTeam = meCh && meCh.team;
    for (let i = 0; i < arr.length; i++) {
      const a = arr[i];
      if (!a || !a.f) continue;
      const s = structs.get(a.f);
      if (!s || s.alive === false || (s.kind !== 'tower' && s.kind !== 'core')) continue;
      if (myTeam && s.team === myTeam) continue;
      if (a.t === myId) {
        towerAtkUntil = Date.now() + 1450;
        towerAtkStructId = a.f;
        towerAtkKind = s.kind;
      } else if (a.f === towerAtkStructId) {
        towerAtkUntil = 0;
        towerAtkStructId = '';
      }
    }
  });
  sub('deathRecap', (m) => {
    if (!m || typeof m !== 'object' || (source && source.isSpectator)) return;
    cachedRecap = m;
    recapExpiresAt = 0;
    recapPostOpen = false;
    renderRecap();
  });
  sub('emote', (m) => {
    if (!m || m.denied || m.sid !== source.localId) return;
    emoteCdUntil = Date.now() + EMOTE_COOLDOWN_MS;
  });
  sub('banDeny', (m) => {
    const msg = m?.reason === 'team_duplicate' ? 'Already banned by a teammate'
      : (m?.reason === 'phase' ? 'Ban phase has ended' : 'Ban denied');
    if (cs && typeof cs.onBanDeny === 'function') cs.onBanDeny(m);
    else if (cs && typeof cs.showError === 'function') cs.showError(msg);
    else if (cs && typeof cs.flash === 'function') cs.flash(msg, true);
    else feeds.toast(msg, '#ff5e5e', 'warn');
  });
  sub('pickDeny', (m) => {
    const msg = m?.reason === 'banned' ? 'That champion was banned'
      : (m?.reason === 'enemy_locked' ? 'Locked by enemy team (Draft mode)'
        : (m?.reason === 'team_duplicate' ? 'Already picked by a teammate' : 'Champion unavailable'));
    if (cs && typeof cs.onPickDeny === 'function') cs.onPickDeny(m);
    else if (cs && typeof cs.showError === 'function') cs.showError(msg);
    else if (cs && typeof cs.flash === 'function') cs.flash(msg, true);
    else feeds.toast(msg, '#ff5e5e', 'warn');
  });

  // ---- per-update state ----
  let slowAt = 0, mmAt = 0, endClock = null, hpLag = 1, activeCdTotal = 60000, prevActiveReadyAt = 0;
  let prevBlueKills = -1, prevRedKills = -1, prevGoldVal = -1, prevKdaSig = '';
  let prevBlueSprints = -1, prevRedSprints = -1, lastObjRaw = null, lastObjParsed = parseObjectivesState('');
  function getObjectives(st) {
    const raw = typeof st?.objectivesJson === 'string' ? st.objectivesJson : '';
    if (raw !== lastObjRaw) {
      lastObjRaw = raw;
      lastObjParsed = parseObjectivesState(raw);
    }
    return lastObjParsed;
  }
  let kitBuffs = null, kitTags = {}, kitSince = {}, ccBuffs = null, ccList = [], ccSince = {}, ccIcons = [], kitNodes = [];
  const ccFx = {};
  sub('fx', (m) => {
    if (!m || !m.type || (m.k !== 'cc' && m.k !== 'ccBreak')) return;
    if (m.id && m.id !== source.localId && m.target !== source.localId) { if (m.id || m.target) return; }
    if (m.k === 'cc') ccFx[m.type] = { at: Date.now(), ms: Math.max(1, Number(m.ms) || (CC_TYPES[m.type] && CC_TYPES[m.type].typMs) || 1000) };
    else delete ccFx[m.type];
  });

  function applySpec(slot, sk, champId = '', stance = '') {
    const sl = slots[slot];
    sl.spec = sk;
    sl.champId = champId || '';
    sl.stance = stance || '';
    setHtml(sl.ic, skillIconHtml(sl.champId, slot, sk, 42, sl.stance));
    setText(sl.mana, String(sk.mana));
    setStyle(sl.box, '--c', hex(sk.color == null ? 0x0ac8b9 : sk.color));
    sl.box.title = '';
  }

  function updateKit(me, def, now) {
    const buffs = me.buffs || '';
    if (buffs !== kitBuffs) {
      kitBuffs = buffs; kitTags = parseKitTags(buffs);
      for (const k of Object.keys(kitSince)) if (!(k in kitTags)) delete kitSince[k];
      for (const k of Object.keys(kitTags)) if (!(k in kitSince)) kitSince[k] = now;
    }
    const chips = [];
    const kt = kitTags;
    const dur = (get) => { for (const s of Object.values((def && def.skills) || {})) { const v = get(s); if (v) return v; } return 0; };
    const timed = (tag, get) => { const d = dur(get); return d > 0 ? 1 - (now - (kitSince[tag] || now)) / d : undefined; };
    if (def) {
      if (kt.stance !== undefined) chips.push({ kind: 'badge', label: 'STANCE', val: String(kt.stance).toUpperCase(), color: 0x0ac8b9 });
      const rs = def.kit && def.kit.res;
      if (rs && kt[rs.key] !== undefined) {
        const v = Math.max(0, Math.min(rs.max, Number(kt[rs.key]) || 0));
        chips.push({ kind: 'pips', label: rs.key.toUpperCase(), cur: v, max: rs.max, color: rs.key === 'orbs' ? 0x6cffd6 : 0xff8ac8 });
      }
      if (def.kit && def.kit.mix) {
        const L = kt.mix || '';
        const arr = [];
        for (let i = 0; i < def.kit.mix.max; i++) arr.push(L[i] || '');
        chips.push({ kind: 'mix', label: 'MIX', slots: arr, color: 0xf0d58a });
      }
      if (kt.pkg !== undefined) { const p = Number(kt.pkg) || 0; chips.push({ kind: 'gauge', label: 'TIP', val: `${p}%`, color: 0xf0d58a, bar: p / 100 }); }
      if (kt.turrets) chips.push({ kind: 'badge', label: 'TURRETS', val: String(kt.turrets), color: 0x0ac8b9 });
      if (kt.pins) chips.push({ kind: 'badge', label: 'PINS', val: String(kt.pins), color: 0xff7675 });
      if (kt.shadow) chips.push({ kind: 'gauge', label: 'SHADOW', color: 0xb084ff, bar: timed('shadow', (s) => s.shadow && s.shadow.mode === 'place' && s.shadow.ms) });
      if (kt.echo) chips.push({ kind: 'gauge', label: 'ECHO ARMED', color: 0x91a7ff, bar: timed('echo', (s) => s.echo && s.echo.armMs) });
      if (kt.tbox) chips.push({ kind: 'gauge', label: 'TIMEBOX', color: 0xf0d58a, bar: timed('tbox', (s) => s.timebox && s.timebox.ms) });
      if (kt.tether) chips.push({ kind: 'gauge', label: 'TETHER', color: 0x52e07a, bar: timed('tether', (s) => s.tether && s.tether.durationMs) });
      if (kt.link) {
        const c = source.state() && source.state().champions && source.state().champions.get(kt.link);
        chips.push({ kind: 'gauge', label: `LINK: ${(c && c.name) || '?'}`, color: 0x52e07a, bar: timed('link', (s) => s.link && s.link.ms) });
      }
      if (kt.reload) {
        const sp = Object.values(def.skills).find((s) => s.reload);
        const rl = sp && sp.reload;
        chips.push({ kind: 'reload', label: 'RELOAD', color: 0x0ac8b9, bar: rl ? Math.min(1, (now - (kitSince.reload || now)) / rl.ms) : 0, win: rl && rl.perfect });
      }
    }

    while (kitNodes.length < chips.length) {
      const s = el(kit, 'div', 'kit-mod', '<span class="km-lab"></span><span class="km-body"></span><span class="kb"><i></i><u></u></span>');
      kitNodes.push(s);
    }
    kitNodes.forEach((n, i) => {
      const c = chips[i];
      setHidden(n, !c);
      if (!c) return;
      if (n.dataset.kind !== c.kind) n.dataset.kind = c.kind;
      const lab = n.children[0], body = n.children[1], kbar = n.children[2];
      setStyle(n, '--kc', hex(c.color));
      setText(lab, c.label);
      if (c.kind === 'pips') {
        let ph = '';
        for (let j = 0; j < c.max; j++) ph += `<i class="kit-led${j < c.cur ? ' on' : ''}"></i>`;
        setHtml(body, ph);
        setHidden(body, false);
        setHidden(kbar, true);
      } else if (c.kind === 'mix') {
        const mh = c.slots.map((ch) => {
          const cls = ch === 'S' ? 'shot' : ch === 'M' ? 'milk' : ch === 'G' ? 'syrup' : 'empty';
          return `<i class="kit-mix ${cls}">${ch || '-'}</i>`;
        }).join('');
        setHtml(body, mh);
        setHidden(body, false);
        setHidden(kbar, true);
      } else if (c.kind === 'reload') {
        setHidden(body, true);
        setHidden(kbar, false);
        setStyle(kbar.firstChild, 'width', `${Math.max(0, Math.min(1, c.bar)) * 100}%`);
        const w = c.win;
        setHidden(kbar.lastChild, !w);
        if (w) { setStyle(kbar.lastChild, 'left', `${w[0] * 100}%`); setStyle(kbar.lastChild, 'width', `${(w[1] - w[0]) * 100}%`); }
      } else {
        setText(body, c.val || '');
        setHidden(body, !c.val);
        setHidden(kbar, c.bar === undefined);
        if (c.bar !== undefined) {
          setStyle(kbar.firstChild, 'width', `${Math.max(0, Math.min(1, c.bar)) * 100}%`);
          setHidden(kbar.lastChild, true);
        }
      }
    });
  }

  function updateCc(me, now) {
    const buffs = me.buffs || '';
    if (buffs !== ccBuffs) {
      ccBuffs = buffs;
      const list = parseCcTags(buffs).slice(0, CC_ICONS_MAX);
      for (const k of Object.keys(ccSince)) if (!list.includes(k)) { delete ccSince[k]; delete ccFx[k]; }
      for (const k of list) if (!(k in ccSince)) ccSince[k] = now;
      ccList = list;
      while (ccIcons.length < CC_ICONS_MAX) ccIcons.push(el(ccRow, 'div', 'bsh-cc', '<div class="ci"></div><div class="cl"></div>'));
      ccIcons.forEach((n, i) => {
        const k = list[i];
        setHidden(n, !k);
        if (!k) return;
        const ty = CC_TYPES[k];
        const col = hex(ty.color);
        setStyle(n, '--c', col);
        setHtml(n.firstChild, iconHtml(CC_TRAY_SVG[k] || CC_TRAY_SVG.stun, 16, 'cc-ic', col));
        setText(n.lastChild, ty.label);
      });
    }
    ccList.forEach((k, i) => {
      const ty = CC_TYPES[k], fx = ccFx[k], since = ccSince[k] == null ? now : ccSince[k], useFx = fx && fx.at >= since - 600;
      const start = useFx ? fx.at : since, ms = useFx ? fx.ms : ty.typMs;
      setStyle(ccIcons[i], '--f', String(Math.round(Math.max(0, Math.min(1, 1 - (now - start) / ms)) * 100)));
    });
  }

  function triggerReadyFlash(box) {
    if (lowFx) return;
    box.classList.remove('bsh-ready-flash');
    void box.offsetWidth;
    box.classList.add('bsh-ready-flash');
  }

  function updateSlots(me, def, srvNow, ctx) {
    const lv = me.level || 1, stance = kitTags && kitTags.stance;
    const cid = (def && def.id) || me.champ || '';
    const stKey = stance || '';
    const hasRanks = !!me.ranks || Number.isFinite(me.rankQ);
    for (const slot of SLOTS) {
      const sl = slots[slot], sk = resolveSkill(def, slot, stance);
      if (!sk) continue;
      if (sl.spec !== sk || sl.champId !== cid || sl.stance !== stKey) applySpec(slot, sk, cid, stKey);
      const nxt = sk.type === 'stance' && stance ? nextStance(sk, stance) : '';
      setHidden(sl.sub, !nxt);
      if (nxt) setText(sl.sub, `> ${String(nxt).slice(0, 6)}`);

      const readyAt = me['cd' + slot.toUpperCase()] || 0;
      const left = readyAt > srvNow ? readyAt - srvNow : 0;
      if (readyAt !== sl.prev) { sl.prev = readyAt; if (left > 0) sl.cdTotal = Math.max(left, 300); }
      if (sl.prevLeft > 0 && left === 0 && !me.dead) triggerReadyFlash(sl.box);
      sl.prevLeft = left;

      const locked = slot === 'r' && lv < ULT_UNLOCK_LEVEL;
      const rank = me.ranks ? (me.ranks[slot] || 0) : (Number.isFinite(me.rankQ) ? (me[`rank${slot.toUpperCase()}`] || 0) : (locked ? 0 : 1));
      const maxR = slot === 'r' ? 3 : 5;
      const canUp = (me.skillPoints || 0) > 0 && !locked && rank < maxR && !me.dead;
      setHidden(sl.up, !canUp);

      if (hasRanks) {
        let ph = '';
        for (let r = 0; r < maxR; r++) ph += `<i class="pip${r < rank ? ' on' : ''}"></i>`;
        setHtml(sl.pips, ph);
      } else {
        setHtml(sl.pips, '');
      }

      const unlearned = hasRanks && rank <= 0 && !locked;
      const noMana = !locked && !unlearned && left <= 0 && (me.mana || 0) < sk.mana;
      setHidden(sl.lock, !(locked || unlearned));
      if (locked) setHtml(sl.lock, `${hudIconHtml('lock', 13, '#8ea3b0')}<span>Lv ${ULT_UNLOCK_LEVEL}</span>`);
      else if (unlearned) setHtml(sl.lock, '<span>Lv 0</span>');
      else setHtml(sl.lock, '');

      setHidden(sl.nm, !noMana);
      if (sl._oom !== noMana) { sl._oom = noMana; sl.box.classList.toggle('oom', noMana); }
      if (slot === 'r') {
        const ultReady = !locked && !unlearned && !me.dead && left <= 0;
        if (sl._ultReady !== ultReady) { sl._ultReady = ultReady; sl.box.classList.toggle('bsh-ult-ready', ultReady); }
      }
      setStyle(sl.ic, 'opacity', locked || unlearned ? '0.28' : '1');
      const dimSolid = locked || unlearned || !!me.dead;
      setHidden(sl.dim, !(dimSolid || left > 0));
      const isSolid = dimSolid && !(left > 0);
      if (sl._solid !== isSolid) { sl._solid = isSolid; sl.dim.classList.toggle('solid', isSolid); }
      setStyle(sl.dim, '--f', String(left > 0 ? Math.round(Math.min(1, left / sl.cdTotal) * 100) : 0));
      setText(sl.cd, left > 0 && !locked && !unlearned ? (left >= 1000 ? String(Math.ceil(left / 1000)) : (left / 1000).toFixed(1)) : '');

      const h = ctx.held && ctx.held.slot === slot && ctx.held.mode === 'hold' ? ctx.held : null;
      setHidden(sl.hold, !h);
      if (h) {
        const hd = h.spec.hold, el2 = ctx.now - h.since, f = Math.max(0, Math.min(1, el2 / hd.maxMs));
        setStyle(sl.hold, '--hf', String(Math.round(f * 100)));
        setStyle(sl.hold, '--hc', el2 < hd.minMs ? '#8ea3b0' : f >= 1 ? '#ff5e5e' : '#f0d58a');
      }
    }

    for (const slot of SPELL_SLOTS) {
      const sl = slots[slot], K = slot.toUpperCase(), id = me['spell' + K] || '', sp = SPELLS[id] || null;
      if (sl.id !== id) {
        sl.id = id;
        setHtml(sl.ic, sp ? spellIconHtml(id, 36) : '');
        setStyle(sl.box, '--c', hex(sp ? sp.color : 0x3a4a66));
        sl.box.title = '';
      }
      const readyAt = me['cd' + K] || 0, left = readyAt > srvNow ? readyAt - srvNow : 0;
      const hasCh = !!(sp && sp.maxCharges > 1);
      const chg = hasCh ? (me['charges' + K] == null ? sp.maxCharges : me['charges' + K]) : 0;
      setHidden(sl.chg, !hasCh);
      if (hasCh) { setText(sl.chg, String(chg)); setStyle(sl.chg, 'color', chg > 0 ? '#f0d58a' : '#ff5e5e'); }
      if (readyAt !== sl.prev) {
        sl.prev = readyAt;
        if (left > 0) sl.cdTotal = Math.max(left, sp ? (hasCh && chg > 0 ? (sp.castCd || 10) * 1000 : spellCooldownMs(sp, lv)) : 300);
      }
      if (sl.prevLeft > 0 && left === 0 && !me.dead) triggerReadyFlash(sl.box);
      sl.prevLeft = left;

      const dimSolid = !!me.dead || !sp;
      setHidden(sl.dim, !(dimSolid || left > 0));
      const isSolid = dimSolid && !(left > 0);
      if (sl._solid !== isSolid) { sl._solid = isSolid; sl.dim.classList.toggle('solid', isSolid); }
      setStyle(sl.dim, '--f', String(left > 0 ? Math.round(Math.min(1, left / sl.cdTotal) * 100) : 0));
      setText(sl.cd, left > 0 ? (left >= 1000 ? String(Math.ceil(left / 1000)) : (left / 1000).toFixed(1)) : '');
    }
  }

  function updatePanel(me, srvNow, ctx) {
    const def = CHAMPIONS[me.champ] || null;
    if (face._champ !== me.champ) {
      face._champ = me.champ;
      setHtml(face, champCrestSvg(me.champ, 68));
    }
    if (myMasteryChamp !== me.champ) {
      myMasteryChamp = me.champ || '';
      const info = SaveManager.getChampMastery ? SaveManager.getChampMastery(myMasteryChamp) : null;
      myMasteryLv = (info && info.level) || 1;
      emoteWheel.setMasteryLevel(myMasteryLv);
      const svgNode = bEmote.querySelector('svg');
      if (svgNode) svgNode.outerHTML = masteryCrestSvg(myMasteryLv, 16);
      bEmote.title = `Emote Wheel (Hold T) / Flash Mastery Lv ${myMasteryLv} Crest (Ctrl+6)`;
    }
    if (bEmoteCd) setHidden(bEmoteCd, (ctx.now || Date.now()) >= emoteCdUntil);
    updateKit(me, def, ctx.now);
    updateCc(me, ctx.now);

    // Segmented HP bar + damage-trail lag + overflow-safe shield
    const maxHp = Math.max(1, me.maxHp || 1), hp = Math.max(0, me.hp || 0), sh = Math.max(0, me.shield || 0), p = Math.min(1, hp / maxHp);
    if (p >= hpLag) hpLag = p;
    else hpLag = Math.max(p, hpLag - Math.max(0.015, (hpLag - p) * 0.22));
    setStyle(hpFill, 'width', `${(p * 100).toFixed(2)}%`);
    setStyle(hpLagFill, 'width', `${(hpLag * 100).toFixed(2)}%`);
    if (sh > 0) {
      const shFrac = Math.min(1, sh / maxHp);
      const ovf = p + shFrac > 1;
      if (shFill._ovf !== ovf) { shFill._ovf = ovf; shFill.classList.toggle('ovf', ovf); }
      if (ovf) {
        setStyle(shFill, 'left', 'auto');
        setStyle(shFill, 'right', '0px');
        setStyle(shFill, 'width', `${(shFrac * 100).toFixed(2)}%`);
      } else {
        setStyle(shFill, 'right', 'auto');
        setStyle(shFill, 'left', `${(p * 100).toFixed(2)}%`);
        setStyle(shFill, 'width', `${(shFrac * 100).toFixed(2)}%`);
      }
    } else {
      if (shFill._ovf) { shFill._ovf = false; shFill.classList.remove('ovf'); }
      setStyle(shFill, 'width', '0%');
    }
    setText(hpTxt, `${Math.round(hp)} / ${Math.round(maxHp)}${sh > 0 ? ` (+${Math.round(sh)})` : ''}`);

    if (!hpBarW) {
      const liveW = hpBar.clientWidth;
      if (liveW > 0) hpBarW = liveW;
    }
    const bw = hpBarW || 420;
    if (hpTicks._tw !== bw || hpTicks._tm !== maxHp) {
      hpTicks._tw = bw;
      hpTicks._tm = maxHp;
      const minorUnit = maxHp > 3500 ? 500 : maxHp > 1600 ? 250 : 100;
      const majorUnit = maxHp > 3500 ? 1000 : 500;
      const tk = Math.max(4, (bw * minorUnit) / maxHp);
      const tkMaj = Math.max(tk * 2, (bw * majorUnit) / maxHp);
      setStyle(hpTicks, '--tk', `${tk.toFixed(2)}px`);
      setStyle(hpTicks, '--tk-maj', `${tkMaj.toFixed(2)}px`);
    }

    const maxMp = Math.max(1, me.maxMana || 1), mp = Math.max(0, me.mana || 0);
    setStyle(mpFill, 'width', `${(Math.min(1, mp / maxMp) * 100).toFixed(2)}%`);
    setText(mpTxt, `${Math.round(mp)} / ${Math.round(maxMp)}`);

    const lv = me.level || 1, xp = me.xp || 0, lo = XP_TABLE[lv - 1] || 0, hi = XP_TABLE[lv] == null ? lo : XP_TABLE[lv];
    setText(lvEl, String(lv));
    setStyle(ring, '--p', String(lv >= MAX_LEVEL || hi <= lo ? 100 : Math.round(Math.max(0, Math.min(1, (xp - lo) / (hi - lo))) * 100)));

    if (def) updateSlots(me, def, srvNow, ctx);

    // 6-slot inventory tray with vector icons + active-item radial CD sweep
    const its = toArr(me.items);
    const actReadyAt = Number(me.activeCdUntil || me.cdActive || 0);
    const actLeft = actReadyAt > srvNow ? actReadyAt - srvNow : 0;
    if (actReadyAt !== prevActiveReadyAt) {
      prevActiveReadyAt = actReadyAt;
      if (actLeft > 0) activeCdTotal = Math.max(actLeft, 5000);
    }
    items.forEach((d, i) => {
      const id = its[i] || '';
      const it = id ? ITEMS[id] : null;
      if (d._id !== id) {
        d._id = id;
        setHtml(d._ic, id ? itemIconHtml(id, 24) : '');
        d.title = '';
        d.classList.toggle('on', !!id);
        d.classList.toggle('active-item', !!(it && it.active));
      }
      const hasActCd = !!(it && it.active && actLeft > 0);
      setHidden(d._dim, !hasActCd);
      setHidden(d._cd, !hasActCd);
      if (hasActCd) {
        const tot = (it.active.cd || 60) * 1000;
        setStyle(d._dim, '--f', String(Math.round(Math.min(1, actLeft / Math.max(tot, activeCdTotal)) * 100)));
        setText(d._cd, actLeft >= 1000 ? String(Math.ceil(actLeft / 1000)) : (actLeft / 1000).toFixed(1));
      }
      const actReady = !!(it && it.active && actLeft <= 0 && !me.dead);
      if (d._actReady !== actReady) { d._actReady = actReady; d.classList.toggle('active-ready', actReady); }
    });

    const gVal = me.gold | 0;
    if (prevGoldVal !== gVal) {
      prevGoldVal = gVal;
      setHtml(goldEl, `${hudIconHtml('shop', 13, '#f0d58a')}<span class="bsh-mono">${gVal}</span><kbd class="bsh-shop-kbd">P</kbd>`);
    }
    const canShopOn = !!ctx.canShop;
    if (goldEl._shop !== canShopOn) { goldEl._shop = canShopOn; goldEl.classList.toggle('shop', canShopOn); }
    const kdaSig = `${me.kills | 0}/${me.deaths | 0}/${me.assists | 0}|${me.cs | 0}`;
    if (prevKdaSig !== kdaSig) {
      prevKdaSig = kdaSig;
      setHtml(
        kdaEl,
        `${statIconHtml('kda', 13, '#8ea3b0')}<span class="bsh-mono">${me.kills | 0}/${me.deaths | 0}/${me.assists | 0}</span>`
        + `<span class="kda-gap"></span>`
        + `${statIconHtml('cs', 13, '#f0d58a')}<span class="bsh-mono">${me.cs | 0}</span>`,
      );
    }

    setText(statCells.ad, String(me.ad | 0));
    setText(statCells.ap, String(me.ap | 0));
    setText(statCells.ar, String(me.armor | 0));
    setText(statCells.as, Number(me.as || 0).toFixed(2));
    setText(statCells.rg, String(me.range | 0));
    setText(statCells.ms, String(me.ms | 0));

    const rec = (me.recallUntil || 0) > srvNow && !me.dead;
    setHidden(recallBox, !rec);
    if (rec) {
      const l = me.recallUntil - srvNow;
      setStyle(recallFill, 'width', `${(Math.max(0, 1 - l / RECALL_MS) * 100).toFixed(1)}%`);
      setHtml(recallTxt, `${hudIconHtml('recall', 14, '#0ac8b9')}<span>Recalling to break room... ${(l / 1000).toFixed(1)}s</span>`);
    }

    const isDead = !!me.dead;
    const nowMs = ctx.now || Date.now();
    if (prevMeDead && !isDead && cachedRecap) {
      recapExpiresAt = nowMs + 25000;
      recapPostOpen = false;
    }
    if (!isDead && cachedRecap && recapExpiresAt > 0 && nowMs >= recapExpiresAt) {
      cachedRecap = null;
      recapExpiresAt = 0;
      recapPostOpen = false;
      renderRecap();
    }
    prevMeDead = isDead;

    const dead = isDead && ctx.phase === 'playing';
    root.classList.toggle('bsx-dead', dead);
    setHidden(death, !dead);
    if (dead) {
      const l = Math.max(0, (me.respawnAt || 0) - srvNow);
      setText(deathC, l > 0 ? `${Math.ceil(l / 1000)}s` : '...');
    }
    syncRecapVisibility(nowMs);

    const hid = me.inBush && !me.dead && ctx.phase === 'playing' ? (ctx.hidden || 'hidden') : (ctx.hidden && !me.dead && ctx.phase === 'playing' ? ctx.hidden : null);
    setHidden(hidePill, !hid);
    if (hid) {
      const hHtml = hid === 'hidden'
        ? `${hudIconHtml('bush', 14, '#52e07a')}<span>HIDDEN: enemies cannot see you</span>`
        : hid === 'enemy'
          ? `${hudIconHtml('eye', 14, '#f59e0b')}<span>SPOTTED: enemy inside your bush</span>`
          : `${hudIconHtml('bush', 14, '#f59e0b')}<span>REVEALED: re-stealthing in 1.5s</span>`;
      setHtml(hidePill, hHtml);
      hidePill.classList.toggle('warn', hid !== 'hidden');
    }
  }

  function update(ctx = {}) {
    if (disposed) return;
    const st = ctx.st || source.state();
    const srvNow = ctx.srvNow == null ? source.srvNow() : ctx.srvNow;
    const now = ctx.now || Date.now();
    const myId = ctx.myId || source.localId;
    const phase = ctx.phase || (st && st.phase);
    const c2 = { ...ctx, st, srvNow, now, myId, phase };
    nameplates.setMePos(ctx.mePos || null);
    if (!fitted) { fitted = true; fit(); }
    feeds.update(phase, srvNow);
    if (!st) return;

    const me = ctx.me || (st.champions && st.champions.get && st.champions.get(myId)) || null;
    const myTeam = me && me.team;
    meRef = me;

    if (!isStory) {
      const bKills = st.blueKills | 0, rKills = st.redKills | 0;
      if (prevBlueKills !== bKills) {
        prevBlueKills = bKills;
        setHtml(kb, `${teamIconHtml('blue', 16)}<span class="bsh-mono">${bKills}</span>`);
      }
      if (prevRedKills !== rKills) {
        prevRedKills = rKills;
        setHtml(kr, `<span class="bsh-mono">${rKills}</span>${teamIconHtml('red', 16)}`);
      }
      const tMs = phase === 'playing' && st.startedAt ? srvNow - st.startedAt : (phase === 'ended' && st.startedAt ? (endClock == null ? (endClock = srvNow - st.startedAt) : endClock) : 0);
      setText(clockEl, fmtTime(tMs));

      if (now >= slowAt) {
        slowAt = now + 250;
        const obj = getObjectives(st);
        if (prevBlueSprints !== obj.b) {
          prevBlueSprints = obj.b;
          setHtml(sprintBlueEl, sprintPipsHtml('blue', obj.b));
          sprintBlueEl.title = `Blue Sprint Stacks (${obj.b}/${SPRINT_MAX_STACKS}): ${sprintSummaryTip(obj.b)}`;
        }
        if (prevRedSprints !== obj.r) {
          prevRedSprints = obj.r;
          setHtml(sprintRedEl, sprintPipsHtml('red', obj.r));
          sprintRedEl.title = `Red Sprint Stacks (${obj.r}/${SPRINT_MAX_STACKS}): ${sprintSummaryTip(obj.r)}`;
        }

        const ep = (at, icon, tip) => `<span class="ep-seg" title="${esc(tip)}">${icon}<span>${at > srvNow ? fmtTime(at - srvNow) : (phase === 'playing' ? 'UP' : '-')}</span></span>`;
        let ciHtml = '';
        if (phase === 'playing' && !obj.heraldDone && (obj.heraldUp || obj.heraldAt > 0)) {
          const ciLive = obj.heraldUp || obj.heraldAt <= srvNow;
          ciHtml = ciLive
            ? `<span class="ep-seg ci-up" title="CI Runner live in upper river pit - deploys Siege Bot">${hudIconHtml('bot', 13, '#ff9800')}<span>CI UP</span></span>`
            : `<span class="ep-seg ci-soon" title="CI Runner spawns in upper river pit (6:00-13:00)">${hudIconHtml('bot', 13, '#ff9800')}<span>${fmtTime(obj.heraldAt - srvNow)}</span></span>`;
        }
        let tb = 0, tr = 0;
        if (st.structures && st.structures.forEach) {
          st.structures.forEach((s) => { if (s.kind === 'tower' && s.alive !== false) { if (s.team === 'blue') tb++; else tr++; } });
        }
        setHtml(
          epicEl,
          `${ep(st.epicGoldenAt || 0, hudIconHtml('goldenBug', 13, '#f0d58a'), "The CEO's Golden Bug (Lower Pit) - Sprint Stacks")}`
          + ciHtml
          + `${ep(st.epicDeadlineAt || 0, hudIconHtml('deadlineClock', 13, '#ff5e5e'), 'THE DEADLINE (Upper Pit)')}`
          + `<span class="ep-seg" title="Standing Towers (Blue : Red)">${statIconHtml('tower', 13, '#8ea3b0')}<span>${tb}:${tr}</span></span>`,
        );

        const buffs = [];
        for (const team of ['blue', 'red']) {
          const id = team === 'blue' ? st.buffBlue : st.buffRed;
          const until = team === 'blue' ? st.buffBlueUntil : st.buffRedUntil;
          if (id && until > srvNow) {
            const label = id === 'deadline' ? 'THE DEADLINE buff' : id;
            const col = TEAM_INFO[team] ? TEAM_INFO[team].css : (team === 'red' ? '#ff5e5e' : '#39c2ff');
            buffs.push(`<span class="bf-seg" style="color:${col}">${teamIconHtml(team, 13)}<span>${esc(label)} ${fmtTime(until - srvNow)}</span></span>`);
          }
        }
        const myStacks = myTeam === 'blue' ? obj.b : (myTeam === 'red' ? obj.r : 0);
        if (myStacks > 0 && phase === 'playing') {
          const hasSoul = myStacks >= RELEASE_SOUL.stacksRequired;
          buffs.push(
            `<span class="bf-seg sprint-seg${hasSoul ? ' soul' : ''}" title="${esc(sprintSummaryTip(myStacks))}">`
            + `${hudIconHtml('goldenBug', 12, '#ffd700')}<span>${hasSoul ? 'RELEASE SOUL' : `SPRINT x${myStacks}`}</span>`
            + `</span>`,
          );
        }
        setHtml(buffEl, buffs.join(''));
      }
    }

    const isSpec = !!(source && source.isSpectator);
    lastPhase = phase || '';
    root.classList.toggle('bsh-is-spectator', isSpec);
    if (phase !== 'playing' && cachedRecap) {
      cachedRecap = null;
      recapExpiresAt = 0;
      recapPostOpen = false;
      renderRecap();
    }
    spectatorHud.update(st, srvNow, phase);

    if (now >= mmAt) { mmAt = now + (lowFx ? 160 : 100); mm.draw(st, myId, ctx.mePos || null, ctx.view || null); }
    updateAllyRail(st, myId, myTeam, srvNow, phase, isSpec);
    const selId = ctx.selectedId || (me && me.targetId) || null;
    target.update(st, selId, myTeam, srvNow);
    if (isSpec) {
      setHidden(top, isStory || phase === 'playing' || phase === 'ended');
      setHidden(panel, true);
      setHidden(recallBox, true);
      root.classList.remove('bsx-dead');
      setHidden(death, true);
      setHidden(recapEl, true);
      setHidden(lastRecapPill, true);
      setHidden(hidePill, true);
      setHidden(kit, true);
      setHidden(ccRow, true);
      setHidden(champOnlyPill, true);
      if (towerAggroOn) { towerAggroOn = false; towerAtkUntil = 0; setHidden(aggroPill, true); }
      if (lowHpOn) { lowHpOn = false; lowHpCrit = false; lowHpVig.classList.remove('on', 'crit'); }
      if (targetChampsOnly && extras && typeof extras.setTargetChampsOnly === 'function') extras.setTargetChampsOnly(false);
      tooltip.hide();
    } else {
      setHidden(top, isStory);
      setHidden(kit, false);
      setHidden(ccRow, false);
      const wasVisible = !panel.hidden;
      panel.hidden = !me;
      if (me) {
        updatePanel(me, srvNow, c2);
        const maxHp = Math.max(1, me.maxHp || 1);
        const hpFrac = Math.max(0, me.hp || 0) / maxHp;
        const isLow = phase === 'playing' && !me.dead && hpFrac < 0.25;
        const isCrit = isLow && hpFrac < 0.14;
        if (isLow !== lowHpOn) { lowHpOn = isLow; lowHpVig.classList.toggle('on', isLow); }
        if (isCrit !== lowHpCrit) { lowHpCrit = isCrit; lowHpVig.classList.toggle('crit', isCrit); }
        if (isLow && now >= lowHpPulseAt) {
          lowHpPulseAt = now + (isCrit ? 1150 : 1650);
          AudioManager.lowHpPulse?.(isCrit ? 1.0 : 0.55);
        }

        // Tower / Core Aggro Lock-On detection (offline s.targetId + online atk-batch fallback)
        let lockedByTower = false;
        let lockedKind = 'tower';
        if (phase === 'playing' && !me.dead && st.structures) {
          st.structures.forEach((s) => {
            if (lockedByTower || s.alive === false || s.team === myTeam) return;
            if ((s.kind === 'tower' || s.kind === 'core') && s.targetId === myId) {
              lockedByTower = true;
              lockedKind = s.kind;
            }
          });
          if (!lockedByTower && towerAtkUntil > now && towerAtkStructId && st.structures.get) {
            const trS = st.structures.get(towerAtkStructId);
            const rng = trS && trS.kind === 'core' ? 640 : 600;
            if (trS && trS.alive !== false && trS.team !== myTeam && Math.hypot((me.x || 0) - trS.x, (me.y || 0) - trS.y) <= rng + 120) {
              lockedByTower = true;
              lockedKind = trS.kind || towerAtkKind;
            } else {
              towerAtkUntil = 0;
              towerAtkStructId = '';
            }
          }
        } else {
          towerAtkUntil = 0;
          towerAtkStructId = '';
        }
        if (lockedByTower && !towerAggroOn) AudioManager.towerAggro?.();
        towerAggroOn = lockedByTower;
        setHidden(aggroPill, !lockedByTower);
        if (lockedByTower) {
          setText(aggroTxt, lockedKind === 'core' ? 'CORE LOCK-ON' : 'FIREWALL LOCK-ON');
          aggroPill.classList.toggle('is-core', lockedKind === 'core');
        }
      } else {
        setHidden(recallBox, true);
        root.classList.remove('bsx-dead');
        setHidden(death, true);
        setHidden(recapEl, true);
        setHidden(lastRecapPill, true);
        setHidden(hidePill, true);
        if (towerAggroOn) { towerAggroOn = false; towerAtkUntil = 0; setHidden(aggroPill, true); }
        if (wasVisible) tooltip.hide();
        if (lowHpOn) { lowHpOn = false; lowHpCrit = false; lowHpVig.classList.remove('on', 'crit'); }
      }
      setHidden(champOnlyPill, !(targetChampsOnly && me && phase === 'playing'));
    }
    extras.update(me, c2);
    shop.update(me, c2);
    const shopOpen = shop.isOpen();
    if (shopOpen !== lastShopOpen) {
      lastShopOpen = shopOpen;
      root.classList.toggle('bsx-shop-open', shopOpen);
      document.body.classList.toggle('bsx-shop-open', shopOpen);
    }
    augs.update(me, c2);
    sbd.update(now);
    endScr.update(st, phase, srvNow);
    nameplates.setHidden(modalOpen() || extras.panelOpen() || shopOpen || sbd.isOpen());
    updateLobby(st, phase, srvNow);
    tickCoach(me, st, srvNow, now, !!ctx.canShop, phase);
  }

  return {
    setScoreboard(on) { sbd.set(on); },
    scoreboardOpen: () => modalOpen(),
    blocked: modalOpen,
    onPlayAgain: (f) => { hooksOut.onPlayAgain = f; },
    onExit: (f) => { hooksOut.onExit = f; },
    toggleShop: extras.toggleShop,
    openShop: shop.open,
    toggleInfo: extras.toggleInfo,
    togglePause: extras.togglePause,
    pauseOpen: extras.pauseOpen,
    isPauseOpen: extras.pauseOpen,
    toggleHelp: () => setHelpOpen(!helpOpen),
    helpOpen: () => helpOpen,
    closePanels: () => { setHelpOpen(false); extras.closePanels(); },
    panelOpen: () => helpOpen || extras.panelOpen(),
    pingWheel,
    emoteWheel,
    minimapScreenToWorld: (cx, cy) => mm.screenToWorld(cx, cy),
    setTargetChampsOnly,
    update,
    syncFrame(st, mePos, nowPerfMs, dtSec) {
      if (!disposed) nameplates.syncFrame(st, mePos, nowPerfMs, dtSec);
    },
    toast: feeds.toast,
    tip: feeds.tip,
    setStatus: feeds.setStatus,
    setTarget: target.set,
    setMinimapAim: mm.setAim,
    setQuality,
    dispose() {
      if (disposed) return;
      disposed = true;
      clearAllyPeekTimer();
      removeEventListener('keydown', onAllyKeyDown);
      removeEventListener('keydown', onHelpKey, true);
      document.removeEventListener('fullscreenchange', syncFsBtn);
      document.removeEventListener('webkitfullscreenchange', syncFsBtn);
      helpEl.remove();
      aggroPill.remove();
      lastRecapPill.remove();
      recapEl.remove();
      allyRail.remove();
      if (hpBarObs) { try { hpBarObs.disconnect(); } catch (_) { /* ignore */ } hpBarObs = null; }
      document.body.classList.remove('bsx-shop-open');
      offs.forEach((o) => { try { o(); } catch (_) { /* ignore */ } });
      tooltip.hide();
      lobbyEl.remove();
      if (cs) { cs.destroy(); cs = null; }
      spectatorHud.dispose();
      pingWheel.dispose();
      emoteWheel.dispose();
      nameplates.dispose();
      removeEventListener('resize', fit);
      extras.dispose();
      shop.dispose();
      sbd.dispose();
      augs.dispose();
      endScr.dispose();
      tooltip.dispose();
      feeds.dispose();
      mm.dispose();
      target.dispose();
      root.remove();
    },
  };
}

export default createHud;
