// BUG SMASH: Deadline Hunter — main menu as a DOM/CSS screen over a light Three.js backdrop.
//   const handle = await startMenu({ params, navigate });   // handle.stop() removes everything
// navigate(target, opts) is supplied by the caller (routing lives outside). Targets:
//   campaign {levelIndex}   personal {}   team {rejoin?}   practice {offline,sandbox,champ,name}
//   story {}   lobby {}   custom {joinCode, name}
// The menu fades out, calls navigate(), then tears itself down (stop()). If navigate throws, the menu comes back.
// Keys: ENTER play · S story · L levels · C career · P practice · M mute. Ignored while a panel is open or an input has focus.
import { SaveManager } from '../../core/SaveManager.js';
import { AudioManager } from '../../core/AudioManager.js';
import { TOTAL_LEVELS } from '../../data/levels.js';
import { TIPS_DEFAULT, TIPS_REAL } from '../../data/tips.js';
import { MISSION_MODES, dayKey } from '../../data/missions.js';
import { HATS, isHatUnlocked } from '../../data/cosmetics.js';
import { Progress } from '../../core/Progress.js';
import { loadMatch, clearMatch, fetchMe, apiUrl } from '../../core/Identity.js';
import { CHAMPIONS, isChampionId } from '../../../shared/moba/champions.js';
import { STORY_FLOORS, STORY_DEFAULT_CHAMP, nextStoryFloor, fmtRunTime } from '../../story2/catalog.js';
import { t, onLangChange } from '../../core/I18n.js';
import { champCrestSvg } from '../hud/select-icons.js';
import { h, openLevels, openSettings, openCareer, openLeaderboard, openWelcome, modalOpen, toast, getMenu3d, switchRenderer } from './panels.js';

// Crisp inline programmer-office vector icons (zero raw Unicode emojis).
const MENU_ICONS = {
  bug: '<svg viewBox="0 0 24 24" width="38" height="38" fill="none" aria-hidden="true"><circle cx="12" cy="13.5" r="6.8" fill="#182a20" stroke="#39ff14" stroke-width="1.8"/><path d="M12 6.8V20.2" stroke="#39ff14" stroke-width="1.6"/><circle cx="12" cy="5.6" r="2.6" fill="#0d1b14" stroke="#39ff14" stroke-width="1.6"/><path d="M9.8 3.6L7.4 1.8M14.2 3.6L16.6 1.8M5.2 10.6L2.4 9.4M5 14L2.2 14.4M5.6 17.2L3.2 19.2M18.8 10.6L21.6 9.4M19 14L21.8 14.4M18.4 17.2L20.8 19.2" stroke="#39ff14" stroke-width="1.6" stroke-linecap="round"/><circle cx="9.2" cy="11.6" r="1.2" fill="#ff5e5e"/><circle cx="14.8" cy="11.6" r="1.2" fill="#ff5e5e"/><circle cx="9.4" cy="15.8" r="1.1" fill="#ffd23f"/><circle cx="14.6" cy="15.8" r="1.1" fill="#ffd23f"/></svg>',
  play: '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true"><path d="M5.5 3.6L16.4 10L5.5 16.4V3.6Z" fill="currentColor" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/></svg>',
  arena: '<svg viewBox="0 0 20 20" width="17" height="17" fill="none" aria-hidden="true"><path d="M6.4 6.6C4.4 6.6 3 8.1 3 10C3 11.9 4.4 13.4 6.4 13.4C8.4 13.4 9.3 11.6 10 10C10.7 8.4 11.6 6.6 13.6 6.6C15.6 6.6 17 8.1 17 10C17 11.9 15.6 13.4 13.6 13.4C11.6 13.4 10.7 11.6 10 10C9.3 8.4 8.4 6.6 6.4 6.6Z" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  team: '<svg viewBox="0 0 20 20" width="17" height="17" fill="none" aria-hidden="true"><path d="M4 16L15.4 4.6M12.2 3.8H16.2V7.8M5.2 12.2L7.8 14.8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M16 16L4.6 4.6M7.8 3.8H3.8V7.8M14.8 12.2L12.2 14.8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  practice: '<svg viewBox="0 0 20 20" width="17" height="17" fill="none" aria-hidden="true"><circle cx="10" cy="10" r="6.4" stroke="currentColor" stroke-width="1.7"/><circle cx="10" cy="10" r="2.6" stroke="currentColor" stroke-width="1.6"/><path d="M10 1.8V4.2M10 15.8V18.2M1.8 10H4.2M15.8 10H18.2" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
  settings: '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true"><circle cx="10" cy="10" r="3.1" stroke="currentColor" stroke-width="1.7"/><path d="M10 2.4V4.5M10 15.5V17.6M2.4 10H4.5M15.5 10H17.6M4.6 4.6L6.1 6.1M13.9 13.9L15.4 15.4M15.4 4.6L13.9 6.1M6.1 13.9L4.6 15.4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
  career: '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true"><circle cx="10" cy="6.6" r="3.2" stroke="currentColor" stroke-width="1.7"/><path d="M4.2 16.6C4.9 13.5 7.1 12 10 12C12.9 12 15.1 13.5 15.8 16.6" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>',
  levels: '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true"><rect x="3" y="3" width="5.6" height="5.6" rx="1" stroke="currentColor" stroke-width="1.6"/><rect x="11.4" y="3" width="5.6" height="5.6" rx="1" stroke="currentColor" stroke-width="1.6"/><rect x="3" y="11.4" width="5.6" height="5.6" rx="1" stroke="currentColor" stroke-width="1.6"/><rect x="11.4" y="11.4" width="5.6" height="5.6" rx="1" stroke="currentColor" stroke-width="1.6"/></svg>',
  ranks: '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true"><path d="M6 3.5H14V8.5C14 10.9 12.2 12.6 10 12.6C7.8 12.6 6 10.9 6 8.5V3.5Z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M6 5.2H3.6V7.6C3.6 9 4.6 9.8 6 9.8M14 5.2H16.4V7.6C16.4 9 15.4 9.8 14 9.8M10 12.6V16.2M6.8 16.5H13.2" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  cube3d: '<svg viewBox="0 0 20 20" width="15" height="15" fill="none" aria-hidden="true"><path d="M10 2.5L16.6 6.2V13.8L10 17.5L3.4 13.8V6.2L10 2.5Z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M3.4 6.2L10 10L16.6 6.2M10 10V17.5" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>',
  soundOn: '<svg viewBox="0 0 20 20" width="17" height="17" fill="none" aria-hidden="true"><path d="M3.5 7.6H6.8L11 4.2V15.8L6.8 12.4H3.5V7.6Z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M13.8 7.2C14.8 8 15.4 9 15.4 10C15.4 11 14.8 12 13.8 12.8M15.8 5.2C17.2 6.5 18 8.1 18 10C18 11.9 17.2 13.5 15.8 14.8" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
  soundOff: '<svg viewBox="0 0 20 20" width="17" height="17" fill="none" aria-hidden="true"><path d="M3.5 7.6H6.8L11 4.2V15.8L6.8 12.4H3.5V7.6Z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M13.6 7.4L17.4 12.6M17.4 7.4L13.6 12.6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
  check: '<svg viewBox="0 0 16 16" width="13" height="13" fill="none" aria-hidden="true"><path d="M3 8.4L6.4 11.8L13.2 4.6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  circle: '<svg viewBox="0 0 16 16" width="13" height="13" fill="none" aria-hidden="true"><circle cx="8" cy="8" r="5" stroke="currentColor" stroke-width="1.6"/></svg>',
  flame: '<svg viewBox="0 0 16 16" width="13" height="13" fill="none" aria-hidden="true"><path d="M8.5 1.8C10.5 4.2 13 6.2 13 9.7C13 12.4 10.9 14.4 8 14.4C5.1 14.4 3.2 12.4 3.2 9.7C3.2 7.8 4.2 6.2 5.4 5C5.4 6.4 6 7.2 6.9 7.6C6.7 5.4 7.4 3.4 8.5 1.8Z" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/></svg>',
  star: '<svg viewBox="0 0 16 16" width="12" height="12" fill="none" aria-hidden="true"><polygon points="8,1.8 9.9,5.8 14.2,6.4 11.1,9.4 11.8,13.8 8,11.7 4.2,13.8 4.9,9.4 1.8,6.4 6.1,5.8" fill="currentColor"/></svg>',
  bulb: '<svg viewBox="0 0 16 16" width="13" height="13" fill="none" aria-hidden="true"><path d="M5.6 10.6C4.5 9.7 3.8 8.3 3.8 6.8C3.8 4.4 5.7 2.5 8 2.5C10.3 2.5 12.2 4.4 12.2 6.8C12.2 8.3 11.5 9.7 10.4 10.6L10 12.2H6L5.6 10.6Z" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/><path d="M6.4 14H9.6" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>',
  modeCampaign: '<svg viewBox="0 0 16 16" width="13" height="13" fill="none" aria-hidden="true"><rect x="2.2" y="3" width="11.6" height="8" rx="1.3" stroke="currentColor" stroke-width="1.4"/><path d="M5.2 13.2H10.8M8 11V13.2" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>',
};

function svgSpan(markup, cls = 'bsm-svg') {
  const s = document.createElement('span');
  s.className = cls;
  s.setAttribute('aria-hidden', 'true');
  s.innerHTML = markup;
  return s;
}

function missionModeIcon(mode) {
  const key = MISSION_MODES[mode]?.iconKey || mode;
  if (key === 'team' || key === 'siege') return svgSpan(MENU_ICONS.team, 'bsm-m-ic');
  if (key === 'campaign' || key === 'hunt') return svgSpan(MENU_ICONS.modeCampaign, 'bsm-m-ic');
  return svgSpan(MENU_ICONS.arena, 'bsm-m-ic');
}

let cssLoaded = false;
function loadCss() {
  if (cssLoaded) return; cssLoaded = true;
  document.head.append(h('link', { rel: 'stylesheet', href: new URL('./menu.css', import.meta.url).href }));
}

const shuffle = (a) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };

// Extra pure-ASCII office dev-tips surfacing newer 3D UX & discovery features.
const MENU_DISCOVERY_TIPS = [
  'Press ? or F1 in-match to open the Controls Cheatsheet.',
  'Open CAREER -> TROPHIES to track all 8 office milestones.',
  'Death Recap suggests counter-items: click one to jump straight to Shop.',
  'Hover your Range stat in the 5v5 HUD to project your 3D auto-attack ring.',
  '3D Champ Select: scroll to zoom the turntable, press Q/W/E/R to preview skills.',
];

export async function startMenu({ params = new URLSearchParams(location.search), navigate } = {}) {
  loadCss();
  document.getElementById('bs3d-menu')?.remove();
  AudioManager.applySaved();
  let dead = false, starting = false, backdrop = null, onlineCtrl = null;
  const timers = [], timeouts = new Set(), unsubs = [];
  const later = (fn, ms) => {
    const id = setTimeout(() => {
      timeouts.delete(id);
      if (!dead) fn();
    }, ms);
    timeouts.add(id);
    return id;
  };

  // ---------------------------------------------------------------- DOM
  const i18n = []; // [el, key] pairs refreshed on language change
  const L = (el, key) => { el.textContent = t(key); i18n.push([el, key]); return el; };
  const btn = (cls, color, icMarkup, key, fn, extra) => {
    const label = h('span', null);
    const b = h('button', { class: `bsm-btn ${cls}`, style: `--c:${color}`, onclick: () => { AudioManager.uiClick?.(); fn(); } }, icMarkup ? svgSpan(icMarkup, 'ic') : null, L(label, key), extra);
    b.addEventListener('pointerenter', () => AudioManager.uiHover?.());
    return b;
  };
  const newTag = () => h('span', { class: 'bsm-new' }, 'NEW');

  const root = h('div', { class: 'bsm-root', id: 'bs3d-menu' });
  const vig = h('div', { class: 'bsm-vig' }), scan = h('div', { class: 'bsm-scan' });
  root.style.background = 'radial-gradient(ellipse at 50% 30%,#10243a,#070b14 70%)';

  // title block
  const term = h('div', { class: 'bsm-term' }, '$ ', h('b', null, 'git blame'), ' deadline ', h('span', { class: 'bsm-cur' }));
  const title = h('h1', { class: 'bsm-title', 'aria-label': 'BUG SMASH: Deadline Hunter' },
    h('span', { class: 'a' }, svgSpan(MENU_ICONS.bug, 'bsm-logo-ic'), h('span', null, 'BUG SMASH')), h('span', { class: 'b' }, h('i', null, ':'), ' Deadline Hunter'));
  const tagline = h('div', { class: 'bsm-tag' }, '// the bugs ate the sprint. you have a laptop.');

  const playBtn = btn('bsm-play', '#39ff14', MENU_ICONS.play, 'main.play', () => playGame());
  const onlineDot = h('span', { class: 'bsm-dot', 'aria-hidden': 'true' });
  const onlineTxt = h('span', null, "checking who's online...");
  const onlineEl = h('div', { class: 'bsm-online' }, onlineDot, onlineTxt);
  const personal = btn('', '#39ff14', MENU_ICONS.arena, 'main.personal', () => go('personal'));
  const team = btn('', '#c44dff', MENU_ICONS.team, 'main.team', () => go('team'), newTag());
  const practice = btn('', '#ffb347', MENU_ICONS.practice, 'main.practice', () => practiceGo());
  const mpCap = L(h('span', { class: 'cap' }), 'main.multiplayer');
  const frame = h('div', { class: 'bsm-frame' }, mpCap, personal, team, practice);
  const settings = btn('', '#00d9c2', MENU_ICONS.settings, 'main.settings', () => panel(() => openSettings({ onClose: after, onBackdrop: setBackdrop })));
  const careerBadge = h('span', { class: 'bsm-career-badge', style: 'display:none', 'aria-hidden': 'true' });
  const career = btn('', '#ffd23f', MENU_ICONS.career, 'main.career', () => panel(() => openCareer({ onClose: after })), careerBadge);
  const levels = btn('', '#00d9c2', MENU_ICONS.levels, 'main.levels', () => panel(() => openLevels({ onClose: after, onPlay: (i) => go('campaign', { levelIndex: i }) })));
  const ranks = h('button', { class: 'bsm-btn', style: '--c:#ffd23f', onclick: () => { AudioManager.uiClick?.(); panel(() => openLeaderboard({ onClose: after })); } }, svgSpan(MENU_ICONS.ranks, 'ic'), h('span', null, 'RANKS'));
  const subRow = h('div', { class: 'bsm-row' }, settings, career, levels, ranks);
  const main = h('div', { class: 'bsm-main' }, term, title, tagline, playBtn, frame, onlineEl, subRow);

  // cards
  const storyTitle = L(h('h3', null), 'main.story');
  const storyCard = h('button', { class: 'bsm-card bsm-story-card', onclick: () => { AudioManager.uiClick?.(); go('story'); } });
  const dailyCard = h('button', { class: 'bsm-card', onclick: () => { AudioManager.uiClick?.(); panel(() => openCareer({ tab: 'today', onClose: after })); } });
  const tipP = h('p', null);
  const tipTitle = L(h('span', { class: 'ttl' }), 'main.devTip');
  const tipCard = h('div', { class: 'bsm-card bsm-tip' }, h('h3', null, tipTitle), h('div', { class: 'code' }, '</>'), tipP);
  const dailyTitle = h('h3', null);
  L(dailyTitle, 'main.daily');

  const rendBtn = h('button', {
    class: 'bsm-icobtn',
    id: 'bsm-renderer',
    title: '3D renderer active. Click to switch to classic 2D.',
    'aria-label': 'Switch to classic 2D renderer',
    style: 'padding:0 12px;font:900 12px "Arial Black",sans-serif;border-color:#00d9ff88;color:#7ec8ff;display:inline-flex;align-items:center;gap:6px',
    onclick: () => { AudioManager.uiClick?.(); switchRenderer('2d'); },
  }, svgSpan(MENU_ICONS.cube3d, 'bsm-svg'), h('span', null, '3D'));
  const muteBtn = h('button', { class: 'bsm-icobtn', 'aria-label': 'Mute', id: 'bsm-mute', onclick: () => toggleMute() }, svgSpan(AudioManager.isMuted?.() ? MENU_ICONS.soundOff : MENU_ICONS.soundOn, 'bsm-svg'));
  const top = h('div', { class: 'bsm-top' }, rendBtn, muteBtn);
  const careerLine = h('button', { class: 'bsm-link bsm-career', onclick: () => panel(() => openCareer({ onClose: after })) });
  const nameBtn = h('button', { class: 'bsm-link', style: 'color:#aab0c0', onclick: () => rename() });
  const about = L(h('button', { class: 'bsm-link', onclick: () => panel(() => openSettings({ tab: 'about', onClose: after, onBackdrop: setBackdrop })) }), 'main.about');
  const keysEl = h('div', { class: 'bsm-keys' });
  const foot = h('div', { class: 'bsm-foot' }, h('div', null, careerLine, h('br'), keysEl, h('br'), about), nameBtn);
  const wrap = h('div', { class: 'bsm-wrap' }, top, h('div', { class: 'bsm-story' }, storyCard), main,
    h('div', { class: 'bsm-side' }, dailyCard, tipCard), foot);
  const fade = h('div', { class: 'bsm-fade' });
  root.append(vig, scan, h('div', { class: 'bsm-scroll' }, wrap), fade);
  document.body.append(root);

  // ---------------------------------------------------------------- data views
  function renderStory() {
    const save = SaveManager.getStory2(), floor = nextStoryFloor(save.floors), tc = SaveManager.getTeamChamp();
    const champ = isChampionId(save.champ) ? save.champ : (isChampionId(tc) ? tc : STORY_DEFAULT_CHAMP);
    const totalFloors = STORY_FLOORS.length;
    const cleared = STORY_FLOORS.filter((f) => save.floors[f.id]?.clears > 0).length, rec = save.floors[floor.id];
    const left = Math.max(0, totalFloors - cleared);
    const face = h('div', { class: 'face' });
    face.innerHTML = champCrestSvg(champ, 44);
    const statusLine = cleared >= totalFloors
      ? `Campaign complete (${cleared}/${totalFloors} floors)${rec?.bestMs ? ` · Best ${fmtRunTime(rec.bestMs)}` : ''}. Replay any floor with all 36 heroes.`
      : (rec?.clears > 0
        ? `Best ${fmtRunTime(rec.bestMs)} on Floor ${floor.n} · ${left} ${left === 1 ? 'floor' : 'floors'} left to ship Aurora.`
        : (cleared > 0
          ? `Floor ${floor.n} ready (${left} ${left === 1 ? 'floor' : 'floors'} left). Climb to the Rooftop Finale.`
          : 'Climb all 5 office floors by midnight. Smash bug nests, recruit coworkers.'));
    storyCard.replaceChildren(
      newTag(),
      storyTitle,
      h('div', { class: 'who' }, face,
        h('div', null, h('div', { class: 'fl' }, `FLOOR ${floor.n}`), h('div', { class: 'fs' }, `${floor.name} · ${floor.clock}`), h('div', null, floor.sub))),
      h('div', { class: 'pips' }, STORY_FLOORS.map((f) => h('i', { class: save.floors[f.id]?.clears > 0 ? 'd' : f.id === floor.id ? 'n' : '' })), h('span', { style: 'color:#ffcf8a;font-size:11px;margin-left:4px' }, `${cleared}/${totalFloors} floors`)),
      h('div', { style: 'color:#e6dccb' }, statusLine),
      h('span', { class: 'go' }, svgSpan(MENU_ICONS.play, 'bsm-svg'), h('span', null, 'PLAY STORY')),
    );
  }

  function renderDaily() {
    const day = dayKey(), ms = Progress.today(), doneN = ms.filter((m) => m.done).length, streak = SaveManager.getLiveStreak(day);
    const allDone = ms.length > 0 && doneN >= ms.length;
    dailyCard.classList.toggle('bsm-daily-done', allDone);
    dailyCard.replaceChildren(dailyTitle,
      ...ms.map((m) => h('div', { class: 'bsm-m' + (m.done ? ' done' : '') },
        svgSpan(m.done ? MENU_ICONS.check : MENU_ICONS.circle, 'ck'),
        missionModeIcon(m.mode),
        h('span', null, m.text), h('span', { class: 'pr' }, m.done ? 'done' : `${m.progress}/${m.goal}`))),
      h('div', { class: 'bsm-bar' }, h('i', { style: `width:${ms.length ? (doneN / ms.length) * 100 : 0}%` })),
      h('div', { class: 'bsm-cardfoot' },
        h('span', { class: 'bsm-streak', style: `color:${streak > 0 ? '#ffb347' : '#5a7a90'}` },
          streak > 0 ? svgSpan(MENU_ICONS.flame, 'bsm-svg') : null,
          h('span', null, streak > 0 ? `${streak}-day streak` : 'finish all 3 to start a streak')),
        h('span', { class: 'bsm-daily-stat' },
          allDone ? h('span', { class: 'bsm-daily-clear' }, 'ALL CLEAR') : null,
          h('span', { style: `color:${allDone ? '#7ed957' : '#00cfff'}` }, `${doneN}/${ms.length}`))));
  }

  const nameText = () => { const n = SaveManager.getPlayerName(); return n ? `name: ${n} (edit)` : 'name: (click to set)'; };
  function readTrophies() {
    try {
      const tr = SaveManager.getTrophies?.();
      if (tr && typeof tr === 'object') return { unlocked: tr.unlocked | 0, total: Math.max(1, tr.total | 0 || 8) };
    } catch (_) { /* ignore */ }
    return { unlocked: 0, total: 8 };
  }
  function careerText(tr) {
    const c = SaveManager.getCareer(), hats = HATS.filter((x) => x.unlock && isHatUnlocked(x, c)).length, total = HATS.length - 1;
    const huntWave = c.huntBestWave | 0, bestCombo = c.bestCombo | 0;
    const played = c.bugs > 0 || c.sessions > 0 || c.teamGames > 0 || c.teamPractice > 0 || c.campaignLevels > 0 || huntWave > 0 || bestCombo > 0 || tr.unlocked > 0;
    if (!played) return `career · trophies 0/${tr.total} · ${total} hats to unlock across every mode`;
    const p = [];
    if (c.bugs || c.sessions) p.push(`${c.bugs} bugs`);
    if (c.teamGames) p.push(`siege ${c.teamWins}W/${c.teamGames}`);
    if (huntWave > 0) p.push(`wave ${huntWave}`);
    if (bestCombo > 1) p.push(`${bestCombo}x combo`);
    p.push(`trophies ${tr.unlocked}/${tr.total}`);
    p.push(`hats ${hats}/${total}`);
    return `career · ${p.join(' · ')}`;
  }
  function renderBits() {
    const c = SaveManager.getCareer();
    const tr = readTrophies();
    nameBtn.textContent = nameText();
    careerLine.textContent = careerText(tr);
    if (tr.unlocked > 0) {
      careerBadge.textContent = `${tr.unlocked}/${tr.total}`;
      careerBadge.style.display = '';
      careerBadge.classList.toggle('all', tr.unlocked >= tr.total);
    } else {
      careerBadge.style.display = 'none';
      careerBadge.classList.remove('all');
    }
    keysEl.replaceChildren(
      document.createTextNode(`levels ${Math.min(c.campaignLevels, TOTAL_LEVELS)}/${TOTAL_LEVELS} `),
      h('span', { class: 'bsm-star-ct' }, svgSpan(MENU_ICONS.star, 'bsm-svg'), document.createTextNode(String(c.campaignStars))),
      document.createTextNode('   [S] story  [L] levels  [C] career  [P] practice  [M] mute  [ENTER] play'),
    );
    renderStory();
    renderDaily();
  }
  const after = () => { if (!dead) renderBits(); };
  renderBits();

  // dev tips: real tips and jokes alternate 1:1, each pool shuffled
  const pools = { real: shuffle([...TIPS_REAL, ...MENU_DISCOVERY_TIPS]), joke: shuffle(TIPS_DEFAULT) }, idx = { real: 0, joke: 0 };
  let useReal = true;
  const renderTip = () => {
    const k = useReal ? 'real' : 'joke'; useReal = !useReal;
    const p = pools[k], v = p[idx[k]++ % p.length];
    if (k === 'real') tipP.replaceChildren(svgSpan(MENU_ICONS.bulb, 'bsm-tip-ic'), document.createTextNode(` ${v}`));
    else tipP.textContent = `"${v}"`;
  };
  renderTip();
  timers.push(setInterval(() => {
    if (dead || document.hidden) return;
    tipP.style.opacity = '0';
    later(() => { renderTip(); tipP.style.opacity = '1'; }, 300);
  }, 6000));

  // online count (Presence = GET /api/stats), polled every 10 s, paused when hidden
  async function refreshOnline() {
    if (dead || document.hidden) return;
    if (onlineCtrl) { try { onlineCtrl.abort(); } catch (_) { /* ignore */ } onlineCtrl = null; }
    const ctrl = new AbortController();
    onlineCtrl = ctrl;
    const tm = later(() => ctrl.abort(), 3000);
    try {
      const res = await fetch(apiUrl('/api/stats'), { signal: ctrl.signal, cache: 'no-store' });
      clearTimeout(tm); timeouts.delete(tm);
      if (onlineCtrl === ctrl) onlineCtrl = null;
      const s = await res.json(); if (dead) return;
      const n = s.online | 0;
      onlineEl.className = 'bsm-online ' + (n > 0 ? 'ok' : '');
      onlineTxt.textContent = n > 0 ? `${n === 1 ? '1 dev' : `${n} devs`} online now · AI coworkers on duty` : 'arena is open · AI coworkers waiting for you';
    } catch (_) {
      clearTimeout(tm); timeouts.delete(tm);
      if (onlineCtrl === ctrl) onlineCtrl = null;
      if (dead) return;
      onlineEl.className = 'bsm-online off'; onlineTxt.textContent = 'multiplayer server offline (start: node server/index.js)';
    }
  }
  refreshOnline(); timers.push(setInterval(refreshOnline, 10000));

  // rejoin banner for an open team match
  (async () => {
    const saved = loadMatch(); if (!saved) return;
    const me = await fetchMe(); if (dead) return;
    const m = me?.match;
    if (!m || m.roomId !== saved.roomId) { if (me) clearMatch(); return; }
    const b = h('button', { class: 'bsm-rejoin', onclick: () => { AudioManager.uiClick?.(); go('team', { rejoin: true }); } },
      svgSpan(MENU_ICONS.team, 'bsm-svg'),
      h('span', null, m.connected ? 'Your Team match is open in another tab. Tap to play it here' : 'Your Team match is still running. Tap to REJOIN'));
    root.append(b);
  })();

  // language
  unsubs.push(onLangChange(() => { for (const [el, key] of i18n) el.textContent = t(key); }));

  // ---------------------------------------------------------------- actions
  const panel = (make) => { if (modalOpen() || starting) return null; return make(); };
  function setMute(m) { const e = document.getElementById('bsm-mute'); if (e) e.replaceChildren(svgSpan(m ? MENU_ICONS.soundOff : MENU_ICONS.soundOn, 'bsm-svg')); }
  function toggleMute() { const m = AudioManager.toggleMute(); SaveManager.setMuted(m); setMute(m); toast(m ? 'Audio muted' : 'Sound on'); }
  function go(target, opts = {}) {
    if (starting || dead) return;
    if (modalOpen() && target !== 'campaign') return;
    starting = true; AudioManager.uiClick?.();
    fade.classList.add('on');
    later(() => {
      try { navigate?.(target, opts); } catch (e) {
        console.error('[menu] navigate failed', e); starting = false; fade.classList.remove('on'); toast('Could not start. Try again.'); return;
      }
      stop();
    }, 300);
  }
  function playGame() {
    let i = SaveManager.getUnlockedIndex(); if (i >= TOTAL_LEVELS) i = 0;   // PLAY = next unplayed level (or 1-1 once beaten)
    go('campaign', { levelIndex: Math.max(0, Math.min(TOTAL_LEVELS - 1, i)) });
  }
  function practiceGo() {
    const saved = SaveManager.getTeamChamp();
    go('practice', { offline: true, sandbox: true, champ: isChampionId(saved) ? saved : 'pixel', name: SaveManager.getPlayerName() || 'Tester' });
  }
  function rename() { panel(() => openWelcome({ mode: 'rename', onClose: after, onDone: after })); }

  function setBackdrop(q) {
    if (q === 'off') { backdrop?.stop(); backdrop = null; return; }
    if (backdrop) backdrop.setQuality(q); else mountBackdrop(q);
  }
  async function mountBackdrop(q) {
    try {
      const { ensureImportMap } = await import('../vendor/importmap.js'); ensureImportMap();
      const m = await import('./backdrop.js'); if (dead) return;
      const qq = params.get('q') === 'med' ? 'med' : q;
      backdrop = m.createBackdrop(root, { quality: qq });
    } catch (e) { console.warn('[menu] 3D backdrop unavailable, using the plain gradient', e); }
  }
  const q0 = getMenu3d();
  if (q0 !== 'off' && params.get('backdrop') !== '0') mountBackdrop(q0);

  // keyboard
  const onKey = (e) => {
    if (dead || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    const tg = e.target; if (tg && (tg.tagName === 'INPUT' || tg.tagName === 'TEXTAREA' || tg.isContentEditable)) return;
    if (modalOpen() || starting) return;
    const k = e.key.toLowerCase();
    if (k === 'enter' && !(tg && tg.tagName === 'BUTTON')) { e.preventDefault(); playGame(); }
    else if (k === 'm') toggleMute();
    else if (k === 'l') panel(() => openLevels({ onClose: after, onPlay: (i) => go('campaign', { levelIndex: i }) }));
    else if (k === 'c') panel(() => openCareer({ onClose: after }));
    else if (k === 'p') practiceGo();
    else if (k === 's') go('story');
  };
  window.addEventListener('keydown', onKey);

  function stop() {
    if (dead) return; dead = true;
    window.removeEventListener('keydown', onKey);
    timers.forEach(clearInterval); timers.length = 0;
    timeouts.forEach(clearTimeout); timeouts.clear();
    if (onlineCtrl) { try { onlineCtrl.abort(); } catch (_) { /* ignore */ } onlineCtrl = null; }
    unsubs.forEach((u) => u()); unsubs.length = 0;
    backdrop?.stop(); backdrop = null; root.remove(); fade.remove();
  }

  // first run: welcome card (veterans skip it)
  if (!SaveManager.getFlag('welcomeSeen')) {
    const c = SaveManager.getCareer();
    const veteran = SaveManager.getPlayerName() || c.sessions > 0 || c.teamGames > 0 || c.teamPractice > 0 || SaveManager.getUnlockedIndex() > 0;
    if (veteran) SaveManager.setFlag('welcomeSeen', true);
    else later(() => {
      if (starting) return;
      openWelcome({ mode: 'welcome', onClose: after, onChoice: (choice) => { after(); if (choice === 'campaign') go('campaign', { levelIndex: 0 }); else if (choice === 'online') go('personal'); } });
    }, 350);
  }

  // deep links: ?room=<id> -> custom room join
  const room = params.get('room');
  if (room && /^[A-Za-z0-9_-]{1,32}$/.test(room)) later(() => go('custom', { joinCode: room, name: SaveManager.getPlayerName() || '' }), 0);

  return { stop, root, get backdrop() { return backdrop; } };
}

export default startMenu;
