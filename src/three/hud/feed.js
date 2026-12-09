// hud/feed.js - Kill feed, tactical chat, announce banner, toasts, coaching tip and rollback vote prompt.
// Subscribes to source.on('feed'|'announce'|'chat'|'chatHistory'|'vote'|'voteEnd'|'voteDeny'|'dummyDps'|'ping'); sends 'chat' and 'vote'.
// Zero raw emoji characters anywhere; all badges render via inline SVG helpers.
// Author: Duke Nguyen <duc.nguyen@onethesis.com>
import { ROLLBACK_FROM_MS } from '../../../shared/moba/rules.js';
import { EPIC_SPOTS } from '../../../shared/moba/map.js';
import { t as tr } from '../../core/I18n.js';
import { champCrestSvg } from './select-icons.js';
import { HUD_ICONS, hudIconHtml } from './shop.js';
import { esc } from './tooltip.js';

const FEED_EXT_CSS_ID = 'bsx-feed-bounty-css';
const FEED_EXT_CSS = `
#bsh-root .bsh-feed > div.shutdown {
  border-left: 2px solid #f0d58a;
  padding-left: 6px;
  background: linear-gradient(90deg, rgba(74, 52, 8, 0.56), rgba(6, 11, 18, 0.22));
  border-radius: 2px;
}
#bsh-root .bsh-feed .feed-bounty {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  margin-left: 6px;
  padding: 1px 5px;
  border-radius: 3px;
  background: linear-gradient(180deg, #4a3408, #241703);
  border: 1px solid #f0d58a;
  color: #ffe89e;
  font: 800 10px/1.1 Consolas, "Courier New", monospace;
  font-variant-numeric: tabular-nums;
  vertical-align: middle;
}
`;

function ensureFeedExtCss() {
  if (typeof document === 'undefined' || document.getElementById(FEED_EXT_CSS_ID)) return;
  const st = document.createElement('style');
  st.id = FEED_EXT_CSS_ID;
  st.textContent = FEED_EXT_CSS;
  document.head.appendChild(st);
}

const FEED_MAX = 6, FEED_TTL = 10000, CHAT_MAX = 7, CHAT_TTL = 14000;
const VOTE_MS = 20000; // mirrors shared/moba/rules.js ROLLBACK_VOTE_MS (bar length only)
const VOTE_DENY = {
  early: 'Rollback opens at 12:00. Keep shipping, the sprint is not over.',
  cooldown: 'Rollback on cooldown. The last one was rejected, remember?',
  active: 'You already voted. This is not a democracy of one.',
  phase: 'Not now. The match is not running.',
};

const PING_META = {
  default: { tag: 'Ping', icon: 'pingDefault', color: '#38bdf8' },
  danger: { tag: 'Outage', icon: 'pingDanger', color: '#ff5e5e' },
  missing: { tag: '404', icon: 'pingMissing', color: '#f5b841' },
  omw: { tag: 'Deploy', icon: 'pingOmw', color: '#22d3ee' },
  assist: { tag: 'Review', icon: 'pingAssist', color: '#4ade80' },
  vision: { tag: 'Vision', icon: 'ward', color: '#c084fc' },
  push: { tag: 'Push', icon: 'target', color: '#fb923c' },
};

const BANNER_CUE_ICON = {
  first_blood: 'skull',
  double: 'sparkle',
  triple: 'sparkle',
  quadra: 'sparkle',
  penta: 'trophy',
  streak: 'sparkle',
  shutdown: 'target',
  ace: 'trophy',
  deadline: 'deadlineClock',
  golden: 'goldenBug',
  tower_down: 'tower',
  tower_respawn: 'tower',
  inhib_down: 'inhibitor',
  inhib_soon: 'hourglass',
  inhib_respawn: 'inhibitor',
  crunch: 'warn',
  rollback: 'flag',
  match_end: 'trophy',
};

const BANNER_CUE_I18N = {
  first_blood: 'ann.firstBlood',
  double: 'ann.double',
  triple: 'ann.triple',
  quadra: 'ann.quadra',
  penta: 'ann.penta',
  shutdown: 'ann.shutdown',
  ace: 'ann.ace',
};

function resolveBannerTitle(cue, fallbackTitle) {
  const key = BANNER_CUE_I18N[cue];
  if (key) {
    const loc = tr(key);
    if (loc && loc !== key) {
      const clean = stripAllEmojis(loc);
      if (clean) return clean;
    }
  }
  return fallbackTitle;
}

const BANNER_PRIO = {
  match_end: 100,
  penta: 90,
  ace: 85,
  quadra: 80,
  triple: 70,
  first_blood: 65,
  deadline: 60,
  golden: 60,
  crunch: 60,
  shutdown: 55,
  double: 40,
  streak: 35,
  tower_down: 30,
  inhib_down: 30,
  inhib_soon: 28,
  inhib_respawn: 28,
};

const MULTI_TIER_RANK = { double: 2, triple: 3, quadra: 4, penta: 5 };

function bannerPriority(cue, b) {
  if (cue && BANNER_PRIO[cue] != null) return BANNER_PRIO[cue];
  return (b && b.big) ? 50 : 20;
}

function resolveBannerTier(cue, b) {
  const mc = Number(b && b.multiCount) || 0;
  if (cue === 'penta' || mc >= 5) return 't5';
  if (cue === 'ace') return 'ace';
  if (cue === 'quadra' || mc === 4) return 't4';
  if (cue === 'triple' || mc === 3) return 't3';
  if (cue === 'double' || mc === 2) return 't2';
  if (cue === 'first_blood') return 'fb';
  if (cue === 'shutdown') return 'sd';
  if (cue === 'streak') {
    const st = Number(b && b.streak) || 0;
    return st >= 7 ? 't4' : st >= 5 ? 't3' : 't2';
  }
  return '';
}

const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
};

function isEmojiCodePoint(cp) {
  return (cp >= 0x1F000 && cp <= 0x1FFFF)
    || (cp >= 0x2300 && cp <= 0x27BF)
    || (cp >= 0x2B00 && cp <= 0x2BFF)
    || cp === 0xFE0F
    || cp === 0x200D;
}

function stripLeadingEmojis(str) {
  const chars = Array.from(String(str == null ? '' : str));
  let i = 0;
  while (i < chars.length) {
    const ch = chars[i];
    const cp = ch.codePointAt(0);
    if (ch === ' ' || ch === '\t' || isEmojiCodePoint(cp)) { i++; continue; }
    break;
  }
  return chars.slice(i).join('').trim();
}

function stripAllEmojis(str) {
  let out = '';
  for (const ch of String(str == null ? '' : str)) {
    if (!isEmojiCodePoint(ch.codePointAt(0))) out += ch;
  }
  return out.replace(/\s+/g, ' ').trim();
}

function inferBannerCue(b) {
  if (b && typeof b.cue === 'string' && b.cue) return b.cue;
  const t = String((b && b.title) || '').toUpperCase();
  if (!t) return '';
  if (t.includes('PENTA')) return 'penta';
  if (t.includes('QUADRA')) return 'quadra';
  if (t.includes('TRIPLE')) return 'triple';
  if (t.includes('DOUBLE')) return 'double';
  if (t.includes('FIRST BLOOD')) return 'first_blood';
  if (t.includes('SHUTDOWN')) return 'shutdown';
  if (t === 'ACE' || t.startsWith('ACE ')) return 'ace';
  if (t.includes('DEADLINE')) return 'deadline';
  if (t.includes('GOLDEN BUG')) return 'golden';
  if (t.includes('CRUNCH')) return 'crunch';
  if (t.includes('ROLLBACK')) return 'rollback';
  if (t.includes('DEPLOY GATE') || t.includes('INHIBITOR')) {
    if (t.includes('REBOOT') || t.includes('15S')) return 'inhib_soon';
    if (t.includes('ONLINE') || t.includes('RESPAWN')) return 'inhib_respawn';
    return 'inhib_down';
  }
  if (t.includes('TOWER') || t.includes('FIREWALL') || t.includes('RACK')) return 'tower_down';
  return '';
}

function inferZoneName(x, y) {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return 'Map';
  if (EPIC_SPOTS.deadline && Math.hypot(x - EPIC_SPOTS.deadline.x, y - EPIC_SPOTS.deadline.y) < 520) return 'Deadline Pit';
  if (EPIC_SPOTS.golden && Math.hypot(x - EPIC_SPOTS.golden.x, y - EPIC_SPOTS.golden.y) < 520) return 'Golden Pit';
  if (x < 1450 && y > 4550) return 'Startup Base';
  if (x > 4550 && y < 1450) return 'Enterprise Base';
  if (x < 1250 || y < 1250) return 'Top';
  if (x > 4750 || y > 4750) return 'Bot';
  if (Math.abs((x + y) - 6000) < 880) return 'Mid';
  if (Math.abs(x - y) < 760) return 'River';
  return 'Jungle';
}

export function createFeed({ source, root, left, onBannerShow = null, now: clock = () => Date.now() }) {
  ensureFeedExtCss();
  const offs = [], timers = new Set();
  const later = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); fn(); }, ms); timers.add(t); return t; };
  let dead = false;
  const isSpec = () => !!(source && source.isSpectator);

  // ---- kill feed (crisp crest cards + team color border accents) ----
  const feedEl = el('div', 'bsh-feed bsh-mono bsh-stroke'); root.appendChild(feedEl);
  const feed = [];
  function lookupParticipant(id) {
    if (!id || !source || typeof source.state !== 'function') return null;
    const st = source.state();
    if (!st) return null;
    const fromCh = st.champions && st.champions.get ? st.champions.get(id) : null;
    if (fromCh && fromCh.champ) return fromCh;
    const fromSc = st.scores && st.scores.get ? st.scores.get(id) : null;
    if (fromSc && fromSc.champ) return fromSc;
    return fromCh || fromSc || null;
  }
  function addFeed(m) {
    if (!m || !m.text) return;
    const me = source.localId;
    const clean = stripAllEmojis(String(m.text)).slice(0, 120);
    if (!clean) return;
    const matchB = clean.match(/\s*\[SHUTDOWN\s+\+(\d+)g\]/i);
    const bounty = (Number(m.bounty) > 0 ? Math.floor(Number(m.bounty)) : (matchB ? Number(matchB[1]) : 0));
    const baseText = (matchB ? clean.replace(/\s*\[SHUTDOWN\s+\+\d+g\]/i, '').trim() : clean).slice(0, 96);
    if (!baseText && !(bounty > 0)) return;

    const killer = m.a ? lookupParticipant(m.a) : null;
    const victim = m.b ? lookupParticipant(m.b) : null;
    const isMine = !!(me && (m.a === me || m.b === me));
    const teamCls = killer && killer.team === 'blue' ? 'team-blue'
      : killer && killer.team === 'red' ? 'team-red'
        : victim && victim.team === 'blue' ? 'team-red'
          : victim && victim.team === 'red' ? 'team-blue' : '';
    const isKillCard = !!(killer && killer.champ && victim && victim.champ);
    const isExecCard = !!(!killer && victim && victim.champ);
    const isActorCard = !!(killer && killer.champ && !victim);
    const cls = [
      isKillCard || isExecCard || isActorCard ? 'feed-card' : 'feed-sys',
      isKillCard ? 'feed-kill' : '',
      isExecCard ? 'feed-exec' : '',
      teamCls,
      isMine ? 'mine' : '',
      bounty > 0 ? 'shutdown' : '',
    ].filter(Boolean).join(' ');

    const d = el('div', cls);
    d.title = baseText;
    const bountyHtml = bounty > 0
      ? `<span class="feed-bounty">${hudIconHtml('gold', 10, '#ffd23f')}+${bounty}g</span>`
      : '';

    if (isKillCard) {
      const kName = String(killer.name || killer.champ).slice(0, 14);
      const vName = String(victim.name || victim.champ).slice(0, 14);
      const kCol = killer.team === 'red' ? 'foe-red' : 'foe-blue';
      const vCol = victim.team === 'red' ? 'foe-red' : 'foe-blue';
      const midIcon = hudIconHtml(bounty > 0 ? 'target' : 'skull', 12, bounty > 0 ? '#ffd23f' : '#ff6b6b');
      d.innerHTML = `<span class="fc-crest killer ${kCol}">${champCrestSvg(killer.champ, 20)}</span>`
        + `<span class="fc-nm killer ${kCol}">${esc(kName)}</span>`
        + `<span class="fc-ic">${midIcon}</span>`
        + `<span class="fc-crest victim ${vCol}">${champCrestSvg(victim.champ, 20)}</span>`
        + `<span class="fc-nm victim ${vCol}">${esc(vName)}</span>`
        + bountyHtml;
    } else if (isExecCard) {
      const vName = String(victim.name || victim.champ).slice(0, 14);
      const vCol = victim.team === 'red' ? 'foe-red' : 'foe-blue';
      const execIcon = /tower|firewall|rack|server|core/i.test(baseText)
        ? hudIconHtml('tower', 13, '#ffb347')
        : /deadline/i.test(baseText)
          ? hudIconHtml('deadlineClock', 13, '#ff5e5e')
          : hudIconHtml('bug', 13, '#f5b841');
      d.innerHTML = `<span class="fc-exec-tag">${execIcon}<span>EXEC</span></span>`
        + `<span class="fc-ic">${hudIconHtml('skull', 11, '#ff6b6b')}</span>`
        + `<span class="fc-crest victim ${vCol}">${champCrestSvg(victim.champ, 20)}</span>`
        + `<span class="fc-nm victim ${vCol}">${esc(vName)}</span>`;
    } else if (isActorCard) {
      const kCol = killer.team === 'red' ? 'foe-red' : 'foe-blue';
      d.innerHTML = `<span class="fc-crest killer ${kCol}">${champCrestSvg(killer.champ, 18)}</span>`
        + `<span class="fc-txt">${esc(baseText)}</span>`
        + bountyHtml;
      if (m.color) d.style.setProperty('--fc-accent', m.color);
    } else {
      if (bounty > 0) {
        d.innerHTML = `<span class="fc-txt">${esc(baseText)}</span>${bountyHtml}`;
      } else {
        d.textContent = baseText;
      }
      if (m.color) {
        d.style.color = m.color;
        d.style.setProperty('--fc-accent', m.color);
      }
    }
    d._born = clock(); feed.push(d); feedEl.appendChild(d);
    while (feed.length > FEED_MAX) feed.shift().remove();
  }

  // ---- chat ----
  const chatEl = el('div', 'bsh-chat bsh-mono bsh-stroke'); root.appendChild(chatEl);
  const chatLog = el('div'); chatLog.style.cssText = 'display:flex;flex-direction:column;gap:2px';
  const input = el('input'); input.type = 'text'; input.maxLength = 120;
  input.placeholder = 'Say something (Enter sends, Esc cancels). HR is watching.';
  input.hidden = true;
  chatEl.append(chatLog, input);
  const chat = [];
  function pushChatNode(node) {
    node._born = clock();
    chat.push(node);
    chatLog.appendChild(node);
    while (chat.length > CHAT_MAX) chat.shift().remove();
  }
  function addChat(m, mine) {
    if (!m || !m.text) return;
    const d = el('div', mine ? 'mine' : '');
    const specBadge = m.spectator === true
      ? `<span class="chat-spec">${hudIconHtml('spectate', 12, '#38bdf8')}<span>SPEC</span></span> `
      : '';
    const whoHtml = m.kind === 'bot'
      ? `<span class="chat-bot">${hudIconHtml('bot', 12, '#8ea3b0')}<span>${esc(m.name || 'bot')}</span></span>`
      : `<span>${esc(m.name || '?')}</span>`;
    d.innerHTML = `${specBadge}${whoHtml}: ${esc(String(m.text).slice(0, 140))}`;
    pushChatNode(d);
  }
  function addPingLog(m) {
    const kind = PING_META[m.kind] ? m.kind : 'default';
    const meta = PING_META[kind];
    const sender = esc(String(m.name || 'Teammate').slice(0, 18));
    const dest = m.targetName ? esc(String(m.targetName).slice(0, 24)) : inferZoneName(m.x, m.y);
    const teamCss = isSpec() && (m.team === 'blue' || m.team === 'red')
      ? (m.team === 'blue' ? '#38bdf8' : '#f87171')
      : '';
    const senderHtml = teamCss ? `<b style="color:${teamCss}">${sender}</b>` : `<b>${sender}</b>`;
    const d = el('div', 'chat-ping');
    d.innerHTML = `${hudIconHtml(meta.icon, 13, meta.color)}`
      + `<span class="chat-ping-tag" style="color:${meta.color};border-color:${meta.color}">[${meta.tag}]</span>`
      + `<span>${senderHtml} -&gt; ${dest}</span>`;
    pushChatNode(d);
  }
  const openChat = () => {
    input.placeholder = isSpec()
      ? 'Spectator chat only (Enter sends, Esc cancels).'
      : 'Say something (Enter sends, Esc cancels). HR is watching.';
    input.hidden = false; input.value = ''; input.focus();
  };
  const closeChat = () => { input.hidden = true; input.blur(); };
  const onInputKey = (e) => {
    e.stopPropagation(); // typing must not trigger Q/W/E/R etc. in Input.js (window listeners)
    if (e.key === 'Enter') {
      const text = input.value.trim();
      if (text) {
        if (!isSpec() && /^\/(rollback|ff|surrender)$/i.test(text)) startVote();
        else if (!isSpec() && /^\/(yes|no)$/i.test(text)) castVote(/yes/i.test(text));
        else source.send('chat', { text: text.slice(0, 120) });
      }
      closeChat();
    } else if (e.key === 'Escape') closeChat();
  };
  input.addEventListener('keydown', onInputKey);
  input.addEventListener('keyup', (e) => e.stopPropagation());
  const onGlobalKey = (e) => {
    if (dead || e.key !== 'Enter' || !input.hidden || e.repeat) return;
    const t = e.target;
    if (t && /^(INPUT|TEXTAREA)$/.test(t.tagName)) return;
    openChat();
  };
  addEventListener('keydown', onGlobalKey);

  // ---- announce banner (smart priority queue) ----
  const bannerEl = el('div', 'bsh-banner bsh-stroke'); bannerEl.hidden = true; root.appendChild(bannerEl);
  const bq = [];
  let bcur = false, bTimer = 0, bShowAt = 0, bEndsAt = 0;

  function scheduleBannerHide(ms) {
    if (bTimer) { clearTimeout(bTimer); timers.delete(bTimer); bTimer = 0; }
    bEndsAt = clock() + ms;
    bTimer = later(() => {
      bTimer = 0;
      bannerEl.classList.remove('show');
      bannerEl.classList.add('out');
      later(nextBanner, 280);
    }, ms);
  }

  function banner(b) {
    if (!b || (!b.title && !BANNER_CUE_I18N[b.cue])) return;
    const cue = inferBannerCue(b);
    const isHighMulti = cue === 'triple' || cue === 'quadra' || cue === 'penta' || cue === 'ace';
    const newMultiRank = MULTI_TIER_RANK[cue] || 0;

    // Higher-tier multikills & Ace supersede queued lower-tier double/streak/earlier multikill banners
    if (isHighMulti && bq.length > 0) {
      for (let i = bq.length - 1; i >= 0; i--) {
        const qCue = inferBannerCue(bq[i]);
        if (qCue === 'double' || qCue === 'streak') {
          bq.splice(i, 1);
          continue;
        }
        const qRank = MULTI_TIER_RANK[qCue] || 0;
        if (newMultiRank > 0 && qRank > 0 && qRank < newMultiRank) {
          bq.splice(i, 1);
        }
      }
    }

    bq.push(b);
    while (bq.length > 4) {
      let dropIdx = 0;
      let lowPrio = Infinity;
      for (let i = 0; i < bq.length; i++) {
        const pr = bannerPriority(inferBannerCue(bq[i]), bq[i]);
        if (pr < lowPrio) { lowPrio = pr; dropIdx = i; }
      }
      bq.splice(dropIdx, 1);
    }

    if (!bcur) {
      nextBanner();
    } else if (bTimer && bq.length > 0) {
      // Queue depth > 1: compress currently active banner hold down to 1450ms so high-tier banners aren't delayed
      const now = clock();
      const targetEnd = bShowAt + 1450;
      if (bEndsAt > targetEnd + 40) {
        scheduleBannerHide(Math.max(120, targetEnd - now));
      }
    }
  }
  function nextBanner() {
    const b = bq.shift();
    if (!b || dead) {
      bcur = false;
      bTimer = 0;
      bShowAt = 0;
      bEndsAt = 0;
      bannerEl.hidden = true;
      delete bannerEl.dataset.cue;
      delete bannerEl.dataset.tier;
      return;
    }
    bcur = true;
    bShowAt = clock();
    bannerEl.hidden = false;
    const cue = inferBannerCue(b);
    const tier = resolveBannerTier(cue, b);
    const col = b.color || (tier === 't5' || tier === 'ace' || tier === 'sd' ? '#f0d58a' : '#ffd23f');
    const teamCol = b.team === 'blue' ? '#39c2ff' : b.team === 'red' ? '#ff5e5e' : col;
    const fallbackTitle = stripLeadingEmojis(b.title) || stripAllEmojis(b.title) || String(b.title || '');
    const displayTitle = resolveBannerTitle(cue, fallbackTitle) || fallbackTitle;
    const isBig = !!(b.big || tier === 't4' || tier === 't5' || tier === 'ace' || tier === 'fb');

    // Resolve champion crests from structured metadata (with live state lookup fallback by killerId)
    let killerChamp = typeof b.killerChamp === 'string' && b.killerChamp ? b.killerChamp : '';
    if (!killerChamp && b.killerId && source && typeof source.state === 'function') {
      const st = source.state();
      const ch = st && st.champions && st.champions.get && st.champions.get(b.killerId);
      if (ch && ch.champ) killerChamp = ch.champ;
    }
    const victimChamp = typeof b.victimChamp === 'string' && b.victimChamp ? b.victimChamp : '';
    const isDuel = (cue === 'first_blood' || cue === 'shutdown') && !!killerChamp && !!victimChamp;
    const hasCrests = !!killerChamp;

    bannerEl.className = `bsh-banner bsh-stroke show${isBig ? ' big' : ''}${tier ? ' hype' : ''}${hasCrests ? ' has-crest' : ''}`;
    if (cue) bannerEl.dataset.cue = cue; else delete bannerEl.dataset.cue;
    if (tier) bannerEl.dataset.tier = tier; else delete bannerEl.dataset.tier;
    bannerEl.style.setProperty('--bn-col', col);
    bannerEl.style.setProperty('--bn-team', teamCol);

    const rawIconKey = BANNER_CUE_ICON[cue] || '';
    const iconKey = rawIconKey ? (HUD_ICONS[rawIconKey] ? rawIconKey : 'tower') : '';
    const iconSize = isBig ? 22 : 18;
    const crestSize = (tier === 't5' || tier === 'ace' || isBig) ? 42 : 34;

    let crestsHtml = '';
    if (isDuel) {
      const vsIcon = hudIconHtml(cue === 'shutdown' ? 'target' : 'skull', 15, col);
      crestsHtml = `<div class="bn-crests duel">`
        + `<span class="bn-crest killer">${champCrestSvg(killerChamp, crestSize)}</span>`
        + `<span class="bn-vs">${vsIcon}</span>`
        + `<span class="bn-crest victim">${champCrestSvg(victimChamp, Math.max(26, crestSize - 6))}</span>`
        + `</div>`;
    } else if (killerChamp) {
      crestsHtml = `<div class="bn-crests single"><span class="bn-crest killer">${champCrestSvg(killerChamp, crestSize)}</span></div>`;
    }

    const chips = [];
    const bountyAmt = Number(b.bounty) > 0 ? Math.floor(Number(b.bounty)) : 0;
    const multiCount = Number(b.multiCount) >= 2 ? Math.floor(Number(b.multiCount)) : 0;
    const streakCount = Number(b.streak) >= 3 ? Math.floor(Number(b.streak)) : 0;
    if (bountyAmt > 0) {
      chips.push(`<span class="bn-chip bounty">${hudIconHtml('gold', 11, '#ffd23f')}+${bountyAmt}g</span>`);
    }
    if (multiCount >= 2) {
      chips.push(`<span class="bn-chip multi">x${multiCount}</span>`);
    } else if (cue === 'streak' && streakCount >= 3) {
      chips.push(`<span class="bn-chip streak">${streakCount}x</span>`);
    }
    const chipsHtml = chips.length ? `<span class="bn-chips">${chips.join('')}</span>` : '';

    let cleanSub = b.sub ? stripAllEmojis(b.sub) : '';
    if (!cleanSub && b.killerName) {
      const kn = stripAllEmojis(b.killerName);
      const vn = b.victimName ? stripAllEmojis(b.victimName) : '';
      cleanSub = vn ? `${kn} -> ${vn}` : kn;
    }

    const titleBadgeHtml = iconKey
      ? `<span class="bt-badge">${hudIconHtml(iconKey, iconSize, col)}</span>`
      : '';
    const subHtml = cleanSub ? `<div class="bs bsh-mono">${esc(cleanSub)}</div>` : '';

    bannerEl.innerHTML = `<div class="bn-plate">`
      + crestsHtml
      + `<div class="bn-body">`
      + `<div class="bt" style="color:${esc(col)}">${titleBadgeHtml}<span>${esc(displayTitle)}</span>${chipsHtml}</div>`
      + subHtml
      + `</div></div>`;

    try { if (typeof onBannerShow === 'function') onBannerShow({ ...b, cue, tier, title: displayTitle }); } catch (_) { /* ignore */ }
    const baseHold = (tier === 't5' || tier === 'ace') ? 3200 : isBig ? 2800 : 2100;
    const holdMs = bq.length > 0 ? Math.min(baseHold, 1450) : baseHold;
    scheduleBannerHide(holdMs);
  }

  // ---- toasts (max 2 visible, queue 4, dupes dropped) ----
  const toastEl = el('div', 'bsh-toasts bsh-stroke'); root.appendChild(toastEl);
  const tq = [], tvis = []; let lastT = '', lastTAt = 0;
  function toast(msgOrObj, color, iconOrMs, msArg) {
    let text = '', icon = '', col = color, ms = 1600;
    if (msgOrObj && typeof msgOrObj === 'object') {
      text = String(msgOrObj.text || '');
      icon = typeof msgOrObj.icon === 'string' ? msgOrObj.icon : '';
      if (col == null && msgOrObj.color) col = msgOrObj.color;
      if (typeof iconOrMs === 'number') ms = iconOrMs;
      else if (typeof msArg === 'number') ms = msArg;
      else if (typeof msgOrObj.ms === 'number') ms = msgOrObj.ms;
    } else {
      text = String(msgOrObj == null ? '' : msgOrObj);
      if (typeof iconOrMs === 'string') {
        icon = iconOrMs;
        if (typeof msArg === 'number') ms = msArg;
      } else if (typeof iconOrMs === 'number') {
        ms = iconOrMs;
      }
    }
    text = stripAllEmojis(text);
    if (!text) return;
    col = col || '#ffffff';
    const n = clock();
    if (lastT === text && n - lastTAt < 700) return;
    if (tvis.some((x) => x._text === text) || tq.some((q) => q.text === text)) return;
    lastT = text; lastTAt = n;
    tq.push({ text, color: col, icon, ms });
    while (tq.length > 4) tq.shift();
    pump();
  }
  function pump() {
    while (!dead && tvis.length < 2 && tq.length) {
      const q = tq.shift();
      const d = el('div', 'bsh-toast-item');
      d.style.color = q.color;
      d._text = q.text;
      if (q.icon) {
        d.innerHTML = `${hudIconHtml(q.icon, 14, q.color)}<span>${esc(q.text)}</span>`;
      } else {
        d.textContent = q.text;
      }
      tvis.push(d); toastEl.appendChild(d);
      later(() => {
        d.style.opacity = '0';
        later(() => {
          const i = tvis.indexOf(d);
          if (i >= 0) tvis.splice(i, 1);
          d.remove();
          pump();
        }, 220);
      }, tq.length ? Math.min(q.ms, 1100) : q.ms);
    }
  }

  // ---- coaching tip + status line ----
  const status = el('div', 'bsh-status bsh-mono'); left.appendChild(status);
  const tipEl = el('div', 'bsh-card bsh-tip'); tipEl.hidden = true; left.appendChild(tipEl);
  let tipTimer = 0;
  function tip(text, ms = 7000) {
    if (!text) return;
    tipEl.textContent = stripAllEmojis(text);
    tipEl.hidden = !!(vote && !voteEl.hidden);
    tipEl._want = true; clearTimeout(tipTimer); timers.delete(tipTimer);
    tipTimer = later(() => { tipEl._want = false; tipEl.hidden = true; }, ms);
  }
  function setStatus(text, color) { status.textContent = text ? stripAllEmojis(text) : ''; if (color) status.style.color = color; }

  // ---- vote prompt ----
  const voteEl = el('div', 'bsh-card bsh-vote'); voteEl.hidden = true;
  voteEl.innerHTML = `<div class="vby"></div><div class="vcount bsh-mono"></div><div class="bsh-vbar"><i></i></div>`
    + `<div class="bsh-vbtns">`
    + `<button class="bsh-btn yes" title="Vote Yes (F9 or Alt+Y)">${hudIconHtml('check', 13, '#7ed957')}<span>YES (F9)</span></button>`
    + `<button class="bsh-btn no" title="Vote No (F10 or Alt+N)">${hudIconHtml('close', 13, '#ff6b6b')}<span>NO (F10)</span></button>`
    + `</div><div class="bsh-vmine"></div>`;
  left.appendChild(voteEl);
  const vby = voteEl.querySelector('.vby'), vcount = voteEl.querySelector('.vcount'), vbar = voteEl.querySelector('.bsh-vbar > i'), vmine = voteEl.querySelector('.bsh-vmine');
  const btnYes = voteEl.querySelector('.yes'), btnNo = voteEl.querySelector('.no');
  const rbBtn = el('button', 'bsh-btn bsh-rollback');
  rbBtn.innerHTML = `${hudIconHtml('flag', 13, '#ffb347')}<span>ROLLBACK</span>`;
  rbBtn.title = "Ask the team to roll back to last Friday's build";
  rbBtn.hidden = true; left.appendChild(rbBtn);
  let vote = null, mine = null, reqAt = 0;
  function castVote(yes) {
    if (!vote || mine != null || source.kind === 'offline' || isSpec()) return;
    mine = !!yes; source.send('vote', { yes: !!yes }); renderVote();
  }
  function startVote() {
    if (isSpec()) return;
    if (source.kind === 'offline') { toast('No rollbacks in practice. The bots never give up.', '#ffb347', 'flag'); return; }
    if (vote) { if (mine == null) castVote(true); else toast('You already voted', '#ffb347', 'flag'); return; }
    reqAt = Date.now(); mine = true; source.send('vote', { yes: true });
  }
  btnYes.onclick = () => castVote(true); btnNo.onclick = () => castVote(false); rbBtn.onclick = startVote;
  function renderVote() {
    const open = !!vote; voteEl.hidden = !open; if (open) tipEl.hidden = true;
    if (!open) { if (tipEl._want) tipEl.hidden = false; return; }
    const can = mine == null && !isSpec();
    btnYes.hidden = btnNo.hidden = !can;
    vby.innerHTML = `${hudIconHtml('flag', 13, '#ffb347')}<span>${esc(String(vote.by || 'Someone').slice(0, 18))} wants last Friday's build back</span>`;
    vcount.innerHTML = `${hudIconHtml('check', 12, '#7ed957')}<span>${vote.yes | 0} / ${vote.need | 0} needed</span>`
      + `<span class="vsep"></span>${hudIconHtml('close', 12, '#ff6b6b')}<span>${vote.no | 0}</span>`;
    const lm = Math.max(0, vote.endsAt - source.srvNow());
    vbar.style.width = `${Math.max(0, Math.min(1, lm / VOTE_MS)) * 100}%`;
    if (isSpec() || mine == null) {
      vmine.textContent = isSpec() ? `${Math.ceil(lm / 1000)}s left` : '';
    } else if (mine === 'voted') {
      vmine.textContent = `you already voted · ${Math.ceil(lm / 1000)}s left`;
    } else {
      const ic = mine ? hudIconHtml('check', 11, '#7ed957') : hudIconHtml('close', 11, '#ff6b6b');
      vmine.innerHTML = `you voted ${ic} ${mine ? 'yes' : 'no'} · ${Math.ceil(lm / 1000)}s left`;
    }
  }
  const onVoteKey = (e) => {
    if (dead || !vote || isSpec() || (e.target && /^(INPUT|TEXTAREA)$/.test(e.target.tagName))) return;
    const isYes = e.code === 'F9' || (e.altKey && !e.ctrlKey && !e.metaKey && e.code === 'KeyY');
    const isNo = e.code === 'F10' || (e.altKey && !e.ctrlKey && !e.metaKey && e.code === 'KeyN');
    if (isYes || isNo) {
      e.preventDefault();
      e.stopPropagation();
      if (mine == null) castVote(isYes);
    }
  };
  addEventListener('keydown', onVoteKey, true);

  // ---- source subscriptions (every callback guarded) ----
  const sub = (type, fn) => { const off = source.on(type, (m) => { if (dead) return; fn(m); }); if (typeof off === 'function') offs.push(off); };
  sub('feed', addFeed);
  sub('announce', (m) => banner({
    title: m && m.title,
    sub: m && m.sub,
    color: m && m.color,
    big: !!(m && m.big),
    cue: m && m.cue,
    team: m && m.team,
    killerId: m && m.killerId,
    killerName: m && m.killerName,
    killerChamp: m && m.killerChamp,
    victimName: m && m.victimName,
    victimChamp: m && m.victimChamp,
    multiCount: m && m.multiCount,
    streak: m && m.streak,
    bounty: m && m.bounty,
  }));
  sub('chat', (m) => addChat(m, !!source.localId && m && m.sid === source.localId));
  sub('chatHistory', (m) => { if (Array.isArray(m)) for (const c of m.slice(-5)) addChat(c); });
  sub('ping', (m) => {
    if (!m) return;
    if (m.denied === true) {
      toast('Ping throttled -- wait 1.5s', '#f5b841', 'warn', 1700);
      return;
    }
    if (Number.isFinite(m.x) && Number.isFinite(m.y)) addPingLog(m);
  });
  sub('dummyDps', (m) => {
    if (!m) return;
    const peak = Number.isFinite(m.peakBurst) ? ` · Peak 3s: ${m.peakBurst}` : '';
    setStatus(`DUMMY · Hit: ${m.dmg | 0} · 3s: ${m.total | 0} · DPS: ${m.dps | 0}${peak}`, '#7ed957');
  });
  sub('vote', (m) => {
    if (!m || !Number.isFinite(m.endsAt)) return;
    const fresh = !vote || vote.endsAt !== m.endsAt;
    if (m.mine === true) mine = typeof mine === 'boolean' ? mine : 'voted';
    else if (m.mine === false) mine = null;
    else if (fresh) mine = Date.now() - reqAt < 4000 ? true : null;
    if (fresh && !(Date.now() - reqAt < 4000 || m.mine === true)) {
      banner({
        cue: 'rollback',
        title: 'ROLLBACK THE RELEASE?',
        sub: `${String(m.by || 'A teammate').slice(0, 18)} wants last Friday's build back (${m.yes | 0}/${m.need | 0})`,
        color: '#ffb347',
      });
    }
    vote = { yes: m.yes | 0, no: m.no | 0, need: m.need | 0 || 4, endsAt: m.endsAt, by: m.by };
    renderVote();
  });
  sub('voteEnd', (m) => {
    const was = vote; vote = null; mine = null; renderVote();
    if (m && m.passed) toast("Rollback approved. Shipping last Friday's build.", '#ffb347', 'swap', 2400);
    else if (was) toast('Rollback rejected. The sprint continues.', '#ffd23f', 'flag', 2400);
  });
  sub('voteDeny', (m) => {
    toast(VOTE_DENY[m && m.reason] || 'Rollback not possible right now', '#ffb347', 'flag', 2200);
    if (!vote) mine = null;
  });

  return {
    toast, tip, setStatus, banner, castVote, startVote,
    /** per-update tick: expire feed/chat, refresh vote timer, show the ROLLBACK button (online, playing, no vote, non-spectator) */
    update(phase, srvNow) {
      const n = clock();
      while (feed.length && n - feed[0]._born > FEED_TTL) { const d = feed.shift(); d.classList.add('bsh-fade'); later(() => d.remove(), 300); }
      while (chat.length && n - chat[0]._born > CHAT_TTL) { const d = chat.shift(); d.classList.add('bsh-fade'); later(() => d.remove(), 300); }
      if (vote) { if (srvNow > vote.endsAt + 2500 || phase !== 'playing') { vote = null; mine = null; } renderVote(); }
      const st = source.state && source.state();
      const elapsed = st && st.startedAt ? (srvNow - st.startedAt) : 0;
      rbBtn.hidden = !(phase === 'playing' && source.kind !== 'offline' && !isSpec() && !vote && elapsed >= ROLLBACK_FROM_MS);
    },
    dispose() {
      dead = true; offs.forEach((o) => { try { o(); } catch (_) { /* ignore */ } }); offs.length = 0;
      timers.forEach(clearTimeout); timers.clear();
      removeEventListener('keydown', onGlobalKey); removeEventListener('keydown', onVoteKey, true);
      for (const e of [feedEl, chatEl, bannerEl, toastEl, status, tipEl, voteEl, rbBtn]) e.remove();
    },
  };
}
