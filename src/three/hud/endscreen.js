// hud/endscreen.js - Post-match modal with SUMMARY & SPRINT TELEMETRY CHARTS tabs,
// MVP, YOUR SHIFT strip, career progress, neutral spectator banner, and clipboard export.
// Zero raw emoji characters anywhere.
// Author: Duke Nguyen (duc.nguyen@onethesis.com)
//
// createEndScreen({root, source, hooks:{onPlayAgain, onExit}, toast}) -> {
//   update(st, phase, srvNow), isOpen(), show(payload?), hide(), dispose()
// }
import { CHAMPIONS } from '../../../shared/moba/champions.js';
import { ITEMS } from '../../../shared/moba/items.js';
import { TEAM_INFO } from '../../../shared/moba/rules.js';
import { Progress } from '../../core/Progress.js';
import { SaveManager } from '../../core/SaveManager.js';
import { AudioManager } from '../../core/AudioManager.js';
import { HATS, hatProgress, isHatUnlocked } from '../../data/cosmetics.js';
import { esc } from './tooltip.js';
import { hudIconHtml, statIconHtml, itemIconHtml, teamIconHtml } from './shop.js';
import { champCrestSvg } from './select-icons.js';

const toArr = (a) => (!a ? [] : Array.isArray(a) ? a : Array.from(a));
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const WIN = ['Merged to main, CI is green. Go home early.', 'Shipped on a Friday. Nothing broke. Legendary.', 'Zero bugs in prod. (Theirs, on the other hand...)'];
const LOSE = ['Root cause: skill issue. Action items: 47.', 'It worked on your machine. It did not work in prod.', 'Your Production Server crashed. Post-mortem at 9am.'];
const SPEC_SUB = 'Spectator feed complete. Review full match telemetry below.';
const fmt = (ms) => { const s = Math.max(0, Math.floor(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const kda = (r) => ((r.kills + r.assists) / Math.max(1, r.deaths));
const kdaStr = (r) => (r.deaths === 0 ? (r.kills + r.assists > 0 ? 'PERFECT' : '0.0') : kda(r).toFixed(1));
const score = (r) => kda(r) * 10 + r.kills * 2 + (r.gold || 0) / 400 + r.cs / 25;

const STAR_FILLED_CH = String.fromCharCode(0x2605);
const STAR_EMPTY_CH = String.fromCharCode(0x2606);

function renderStarText(raw) {
  const s = String(raw || '');
  if (!s) return '';
  let out = '';
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch === STAR_FILLED_CH) out += hudIconHtml('starFilled', 12, '#f0d58a');
    else if (ch === STAR_EMPTY_CH) out += hudIconHtml('star', 12, '#64748b');
    else out += esc(ch);
  }
  return out;
}

const TELEMETRY_METRICS = [
  { id: 'dmgChamps', label: 'Damage to Champions', fmt: (v) => Math.round(v).toLocaleString('en-US') },
  { id: 'dmgStructs', label: 'Damage to Structures', fmt: (v) => Math.round(v).toLocaleString('en-US') },
  { id: 'dmgTaken', label: 'Damage Taken', fmt: (v) => Math.round(v).toLocaleString('en-US') },
  { id: 'healShield', label: 'Healing & Shielding', fmt: (v) => Math.round(v).toLocaleString('en-US') },
  { id: 'ccMs', label: 'CC Applied (s)', fmt: (v) => `${(v / 1000).toFixed(1)}s` },
  { id: 'wardsPlaced', label: 'CCTV Wards', fmt: (v) => Math.round(v).toLocaleString('en-US') },
];

const END_CSS_ID = 'bsx-end-v2-css';
const END_CSS = `
#bsh-root .end-box{
  width:min(960px,97vw);
  max-height:92vh;
  display:flex;
  flex-direction:column;
  overflow:hidden;
  padding:14px 18px;
  text-align:center;
  background:var(--panel-bg,linear-gradient(160deg,rgba(11,21,31,.97),rgba(6,11,18,.98)));
  border:2px solid #7ed957;
  border-radius:6px;
  box-shadow:0 24px 80px rgba(0,0,0,.85);
}
#bsh-root .end-box.lose{border-color:#ff6b6b}
#bsh-root .end-box.spec-blue{border-color:#38bdf8}
#bsh-root .end-box.spec-red{border-color:#f87171}
#bsh-root .end-t{
  display:inline-flex;align-items:center;justify-content:center;gap:10px;
  font:800 32px/1.1 "Segoe UI",system-ui,sans-serif;letter-spacing:.08em;text-transform:uppercase;
}
#bsh-root .end-box.spec-blue .end-t{color:#38bdf8}
#bsh-root .end-box.spec-red .end-t{color:#f87171}
#bsh-root .end-s{
  display:inline-flex;align-items:center;justify-content:center;gap:6px;flex-wrap:wrap;
  margin-top:5px;font-size:13px;color:#cfd8e8;
}
#bsh-root .end-mvp{
  margin:8px auto 6px;
  display:inline-flex;align-items:center;justify-content:center;gap:6px;flex-wrap:wrap;
  padding:4px 14px;font-size:13px;color:#ffd23f;
  border:1px solid #c89b3c;border-radius:4px;background:rgba(42,34,8,.85);
}
#bsh-root .end-tabs{
  display:flex;align-items:center;justify-content:center;gap:6px;
  margin:6px 0 8px;padding-bottom:8px;
  border-bottom:1px solid var(--steel-line,rgba(72,114,132,.42));
}
#bsh-root .end-tab{
  min-width:160px;min-height:32px;padding:5px 14px;
  display:inline-flex;align-items:center;justify-content:center;gap:6px;
  font:800 11.5px/1 Consolas,monospace;letter-spacing:.09em;text-transform:uppercase;
  color:#8ea3b0;background:rgba(10,20,30,.85);border:1px solid rgba(72,114,132,.42);border-radius:3px;cursor:pointer;
}
#bsh-root .end-tab:hover{color:#fff;border-color:#0ac8b9}
#bsh-root .end-tab.on{
  color:#060b12;background:linear-gradient(180deg,#f0d58a,#c89b3c);border-color:#fff5d1;
}
#bsh-root .end-scroll{
  flex:1;min-height:0;overflow-y:auto;overflow-x:hidden;padding-right:2px;
  scrollbar-width:thin;scrollbar-color:rgba(10,200,185,.45) rgba(6,11,18,.6);
}
#bsh-root .end-scroll::-webkit-scrollbar{display:block;width:6px}
#bsh-root .end-scroll::-webkit-scrollbar-thumb{background:rgba(10,200,185,.45);border-radius:3px}
#bsh-root .et b{display:inline-flex;align-items:center;gap:6px;font-size:12.5px;letter-spacing:.06em;text-transform:uppercase}
#bsh-root .er{
  display:grid;
  grid-template-columns:minmax(0,1fr) 36px 68px 54px 52px 62px 132px;
  gap:6px;align-items:center;padding:4px 6px;
  border-bottom:1px solid rgba(72,114,132,.2);font-size:12px;
}
#bsh-root .er .nm{display:inline-flex;align-items:center;gap:5px;min-width:0}
#bsh-root .er .nm .er-txt{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#bsh-root .er .er-stat{display:inline-flex;align-items:center;gap:3px;font-family:Consolas,monospace;font-variant-numeric:tabular-nums}
#bsh-root .er .it{display:inline-flex;align-items:center;gap:2px}
#bsh-root .er .it i{
  display:inline-flex;align-items:center;justify-content:center;
  width:20px;height:20px;background:#060b12;border:1px solid rgba(72,114,132,.4);border-radius:2px;font-style:normal;
}
#bsh-root .end-shift{
  display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap;
  margin:8px 0;padding:9px 12px;background:rgba(9,16,26,.9);border:1px solid rgba(72,114,132,.36);border-radius:4px;text-align:left;
}
#bsh-root .es-lab{font:800 10.5px/1 Consolas,monospace;letter-spacing:.1em;color:#f0d58a;margin-bottom:5px}
#bsh-root .es-badges{display:flex;gap:6px;flex-wrap:wrap}
#bsh-root .es-b{
  display:inline-flex;flex-direction:column;gap:2px;padding:4px 8px;border-radius:3px;
  background:rgba(16,32,43,.85);border:1px solid rgba(72,114,132,.36);
}
#bsh-root .es-b b{display:inline-flex;align-items:center;gap:4px;font-size:11px;color:#f2f6fa}
#bsh-root .es-b small{font-size:10px;color:#8ea3b0}
#bsh-root .es-r{display:flex;flex-direction:column;gap:4px}
#bsh-root .es-line{display:inline-flex;align-items:center;gap:5px;font-size:12px;color:#dce6f0}
#bsh-root .es-line.ok{color:#7ed957}
#bsh-root .es-line.gold{color:#f0d58a}
#bsh-root .es-line.dim{color:#8ea3b0}
#bsh-root .erank{
  display:flex;align-items:center;justify-content:center;gap:8px;flex-wrap:wrap;
  margin-top:8px;font-size:13px;color:#ffd23f;
}
#bsh-root .erank > span{display:inline-flex;align-items:center;gap:4px}
#bsh-root .end-charts{text-align:left;display:flex;flex-direction:column;gap:10px;padding:2px 0 4px}
#bsh-root .ec-head{
  display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;
}
#bsh-root .ec-title{
  display:inline-flex;align-items:center;gap:6px;
  font:800 12px/1 Consolas,monospace;letter-spacing:.1em;color:#7fe7de;text-transform:uppercase;
}
#bsh-root .ec-wait{font:600 11px/1 Consolas,monospace;color:#8ea3b0}
#bsh-root .ec-pills{display:flex;gap:5px;flex-wrap:wrap}
#bsh-root .ec-pill{
  min-height:28px;padding:4px 10px;border-radius:3px;cursor:pointer;
  font:750 11px/1 Consolas,monospace;letter-spacing:.03em;
  color:#9db4c4;background:rgba(10,20,30,.88);border:1px solid rgba(72,114,132,.4);
}
#bsh-root .ec-pill:hover{color:#fff;border-color:#0ac8b9}
#bsh-root .ec-pill.on{
  color:#060b12;font-weight:850;
  background:linear-gradient(180deg,#5ef2e6,#0ac8b9);border-color:#c6fff9;
}
#bsh-root .ec-cols{display:grid;grid-template-columns:1fr 1fr;gap:12px}
#bsh-root .ec-col{
  padding:9px 10px;border-radius:4px;
  background:rgba(8,15,24,.88);border:1px solid rgba(72,114,132,.3);
  display:flex;flex-direction:column;gap:7px;
}
#bsh-root .ec-col.blue{border-top:2px solid #38bdf8}
#bsh-root .ec-col.red{border-top:2px solid #f87171}
#bsh-root .ec-chdr{
  display:flex;align-items:center;justify-content:space-between;
  padding-bottom:5px;border-bottom:1px solid rgba(72,114,132,.22);
  font:800 11.5px/1 Consolas,monospace;letter-spacing:.08em;text-transform:uppercase;
}
#bsh-root .ec-chdr b{display:inline-flex;align-items:center;gap:5px}
#bsh-root .ec-row{
  display:grid;grid-template-columns:26px minmax(0,1fr) 62px;gap:8px;align-items:center;
  padding:3px 4px;border-radius:3px;
}
#bsh-root .ec-row.me{background:rgba(240,213,138,.12);box-shadow:inset 2px 0 0 #f0d58a}
#bsh-root .ec-mid{display:flex;flex-direction:column;gap:3px;min-width:0}
#bsh-root .ec-nm{
  display:flex;align-items:center;gap:5px;font-size:12px;color:#e9f1f5;
  white-space:nowrap;overflow:hidden;text-overflow:ellipsis;
}
#bsh-root .ec-nm small{color:#7f99ad;font-size:10.5px}
#bsh-root .ec-you{
  padding:1px 4px;border-radius:2px;font:800 9px/1 Consolas,monospace;
  color:#060b12;background:#f0d58a;flex-shrink:0;
}
#bsh-root .ec-track{
  height:9px;border-radius:2px;overflow:hidden;
  background:rgba(4,9,16,.92);border:1px solid rgba(72,114,132,.26);
}
#bsh-root .ec-fill{
  height:100%;border-radius:1px;
  transition:width .32s cubic-bezier(.2,.8,.2,1);
}
#bsh-root .end-charts.no-anim .ec-fill{transition:none !important}
#bsh-root .ec-col.blue .ec-fill{background:linear-gradient(90deg,#0284c7,#38bdf8)}
#bsh-root .ec-col.red .ec-fill{background:linear-gradient(90deg,#dc2626,#f87171)}
#bsh-root .ec-val{
  text-align:right;font:800 12px/1 Consolas,monospace;color:#f3f7fa;
  font-variant-numeric:tabular-nums;
}
#bsh-root .ec-foot{
  padding:9px 11px;border-radius:4px;
  background:rgba(8,15,24,.9);border:1px solid rgba(72,114,132,.32);
  display:flex;flex-direction:column;gap:6px;
}
#bsh-root .ec-flabels{
  display:flex;align-items:center;justify-content:space-between;gap:8px;
  font:800 11.5px/1 Consolas,monospace;font-variant-numeric:tabular-nums;
}
#bsh-root .ec-fbar{
  height:12px;border-radius:3px;overflow:hidden;display:flex;
  background:#060b12;border:1px solid rgba(72,114,132,.36);
}
#bsh-root .ec-fb{background:linear-gradient(90deg,#0284c7,#38bdf8);transition:width .32s ease}
#bsh-root .ec-fr{background:linear-gradient(90deg,#f87171,#dc2626);transition:width .32s ease}
#bsh-root .end-charts.no-anim .ec-fb,
#bsh-root .end-charts.no-anim .ec-fr{transition:none !important}
@media (max-width:760px){
  #bsh-root .ec-cols{grid-template-columns:1fr}
  #bsh-root .er{grid-template-columns:minmax(0,1fr) 32px 58px 46px 44px;font-size:11px}
  #bsh-root .er .er-gold, #bsh-root .er .it{display:none}
}
`;

function ensureEndCss() {
  if (typeof document === 'undefined' || document.getElementById(END_CSS_ID)) return;
  const st = document.createElement('style');
  st.id = END_CSS_ID;
  st.textContent = END_CSS;
  document.head.appendChild(st);
}

export function createEndScreen({ root, source, hooks = {}, toast = () => {} }) {
  ensureEndCss();
  const box = document.createElement('div'); box.className = 'bsx-end bsh-pop'; box.hidden = true; root.appendChild(box);
  let open = false, endedSince = 0, cached = null, rank = null, statsPayload = null;
  let activeTab = 'summary', activeMetric = 'dmgChamps';
  let disposed = false, fired = false, counted = false, gains = { missions: [], hats: [] }, subLine = '';

  const offRank = source.on ? source.on('rank', (m) => {
    if (disposed) return;
    rank = m && typeof m === 'object' ? m : null;
    if (open && cached) paint();
  }) : null;

  const offStats = source.on ? source.on('matchStats', (m) => {
    if (disposed || !m || !Array.isArray(m.rows)) return;
    statsPayload = m;
    if (open && cached) paint();
  }) : null;

  const call = (name, fallback) => {
    if (fired) return;
    fired = true;
    try { if (typeof hooks[name] === 'function') hooks[name](); else fallback(); }
    catch (e) { console.warn('[endscreen]', name, e); fired = false; }
  };

  box.addEventListener('wheel', (e) => e.stopPropagation(), { passive: true });

  function recordProgress(p) {
    const out = { missions: [], hats: [] };
    if (!p || p.spectator || !p.winner || !p.myTeam) return out;
    const won = p.winner === p.myTeam;
    const me = p.rows.find((r) => r.isMe) || null;
    const td = me ? (me.kills | 0) + (me.assists | 0) : 0;
    const merge = (r) => { if (r) { out.missions.push(...(r.missions || [])); out.hats.push(...(r.hats || [])); } };
    const step = (fn) => { try { merge(fn()); } catch (e) { console.warn('[endscreen] Progress step failed:', e?.message); } };
    if (p.practice) {
      step(() => Progress.add('teamPractice', 1, { daily: 'teamGames' }));
      if (won) step(() => Progress.track('teamWins', 1));
    } else {
      step(() => Progress.add('teamGames', 1, { daily: true }));
      if (won) step(() => Progress.add('teamWins', 1, { daily: true }));
    }
    if (td > 0) step(() => Progress.add('teamTakedowns', td, { daily: true }));
    const uniq = (arr) => arr.filter((x, i) => x && arr.findIndex((y) => y && y.id === x.id) === i);
    out.missions = uniq(out.missions);
    out.hats = uniq(out.hats);
    return out;
  }

  function resultText(p) {
    const won = !p.spectator && p.winner === p.myTeam;
    const kills = { blue: 0, red: 0 };
    for (const r of p.rows) if (kills[r.team] !== undefined) kills[r.team] += (r.kills | 0);
    const winTag = p.winner === 'red' ? '[Enterprise]' : '[Startup]';
    const word = p.spectator ? `${winTag} VICTORY` : (won ? '[VICTORY]' : '[DEFEAT]');
    const me = p.rows.find((r) => r.isMe);
    const champ = me ? CHAMPIONS[me.champ] : null;
    const mins = p.dur ? ` | ${fmt(p.dur)}` : '';
    const mine = me ? ` | ${champ ? champ.name : 'me'} ${me.kills}/${me.deaths}/${me.assists} (${kdaStr(me)} KDA) | ${me.cs} CS` : '';
    const rsn = p.reason === 'rollback' ? ' (rollback)' : p.reason === 'abandon' ? ' (abandoned)' : '';
    return `Bug Smash 5v5: ${word}${rsn}${p.practice ? ' (practice)' : ''} | [Startup] ${kills.blue} vs ${kills.red} [Enterprise]${mine}${mins} -- ${location.origin}${location.pathname}`;
  }

  async function copyResult(btn) {
    if (!cached) return;
    const text = resultText(cached);
    let ok = false;
    try { await navigator.clipboard.writeText(text); ok = true; } catch (_) {
      try {
        const ta = document.createElement('textarea');
        ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select();
        ok = document.execCommand('copy');
        ta.remove();
      } catch (_) { ok = false; }
    }
    AudioManager.uiClick?.();
    toast(ok ? 'Match result copied to clipboard!' : 'Could not copy result', ok ? '#7ed957' : '#ff8a8a', 2000);
    if (btn) {
      btn.innerHTML = ok
        ? `${hudIconHtml('check', 14, '#7ed957')}<span>COPIED</span>`
        : `${hudIconHtml('close', 14, '#ff8a8a')}<span>COPY FAILED</span>`;
      setTimeout(() => {
        if (!disposed && btn.isConnected) {
          btn.innerHTML = `${hudIconHtml('clipboard', 14)}<span>COPY RESULT</span>`;
        }
      }, 1800);
    }
  }

  box.addEventListener('click', (e) => {
    const tabBtn = e.target.closest('[data-tab]');
    if (tabBtn) {
      const next = tabBtn.dataset.tab;
      if (next && next !== activeTab) {
        activeTab = next;
        AudioManager.uiClick?.();
        if (cached) paint();
      }
      return;
    }
    const metBtn = e.target.closest('[data-metric]');
    if (metBtn) {
      const next = metBtn.dataset.metric;
      if (next && next !== activeMetric) {
        activeMetric = next;
        AudioManager.uiClick?.();
        if (cached) paint();
      }
      return;
    }
    const tgt = e.target.closest('[data-a]'); if (!tgt) return;
    if (tgt.dataset.a === 'again') { AudioManager.uiClick?.(); call('onPlayAgain', () => location.reload()); }
    else if (tgt.dataset.a === 'exit') { AudioManager.uiClick?.(); call('onExit', () => { location.href = location.pathname + '?scene=menu&renderer=3d'; }); }
    else if (tgt.dataset.a === 'copy') copyResult(tgt);
    else if (tgt.dataset.a === 'hide') { AudioManager.uiClick?.(); box.hidden = true; box.classList.add('min'); }
  });

  function collect(st, srvNow) {
    const rows = [], seen = new Set(), me = source.localId;
    const add = (c, id) => {
      if (seen.has(id)) return;
      seen.add(id);
      rows.push({
        id, team: c.team, name: c.name || id, champ: c.champ,
        level: c.level | 0, kills: c.kills | 0, deaths: c.deaths | 0, assists: c.assists | 0,
        cs: c.cs | 0, gold: c.gold | 0, items: toArr(c.items), isBot: !!c.isBot, isMe: id === me,
      });
    };
    st.champions.forEach(add);
    if (st.scores && st.scores.forEach) st.scores.forEach((c, id) => { if (!seen.has(id)) add({ ...c, items: [], gold: 0 }, id); });
    let mvp = null, best = -Infinity;
    for (const r of rows) { const s = score(r); if (s > best) { best = s; mvp = r; } }
    const mine = st.champions && st.champions.get ? st.champions.get(me) : null;
    const spectator = !!source.isSpectator || !mine;
    const myTeam = spectator ? '' : mine.team;
    return {
      rows, mvp: mvp && mvp.id, myTeam, spectator,
      winner: st.winner, reason: String(st.winReason || ''),
      dur: st.startedAt ? Math.max(0, srvNow - st.startedAt) : 0,
      practice: source.kind === 'offline',
    };
  }

  function buildShiftHtml(p) {
    if (p.spectator) return '';
    const me = p.rows.find((r) => r.isMe);
    const hl = [];
    if (me) {
      const team = p.rows.filter((r) => r.team === me.team);
      const td = (r) => (r.kills | 0) + (r.assists | 0);
      if (me.id === p.mvp) hl.push([hudIconHtml('star', 13, '#f0d58a'), 'MATCH MVP', 'the whole floor saw it']);
      if (td(me) > 0) {
        if (td(me) >= Math.max(...p.rows.map(td))) hl.push([statIconHtml('ad', 13, '#f0d58a'), 'MOST TAKEDOWNS', `${td(me)} in match`]);
        else if (td(me) >= Math.max(...team.map(td))) hl.push([statIconHtml('ad', 13, '#f0d58a'), 'TOP TEAM TAKEDOWNS', `${td(me)} K+A`]);
      }
      if ((me.cs | 0) > 0 && (me.cs | 0) >= Math.max(...team.map((r) => r.cs | 0))) hl.push([hudIconHtml('bug', 13, '#52e07a'), 'MOST CS ON TEAM', `${me.cs} bugs`]);
      if ((me.deaths | 0) === 0) hl.push([hudIconHtml('shield', 13, '#38bdf8'), 'DEATHLESS', 'zero incidents filed']);
      const kr = kda(me);
      if (kr >= 3) hl.push([hudIconHtml('target', 13, '#0ac8b9'), `KDA ${kdaStr(me)}`, 'clean commits only']);
      if (!hl.length) hl.push([hudIconHtml('chair', 13, '#8ea3b0'), 'SHOWED UP', "that's half the job"]);
    }
    const c = SaveManager.getCareer() || {};
    const rightLines = [];
    if (p.practice) {
      rightLines.push(`<div class="es-line dim">${hudIconHtml('bot', 13, '#8ea3b0')}<span>Practice · unranked (${c.teamPractice | 0} played)</span></div>`);
    } else {
      const w = c.teamWins | 0, g = c.teamGames | 0;
      rightLines.push(`<div class="es-line">${hudIconHtml('chart', 13, '#0ac8b9')}<span>Siege record: <b>${w}W - ${Math.max(0, g - w)}L</b></span></div>`);
    }
    for (const m of gains.missions || []) rightLines.push(`<div class="es-line ok">${hudIconHtml('check', 13, '#52e07a')}<span>Mission done: ${esc(m.text)}</span></div>`);
    for (const h of gains.hats || []) rightLines.push(`<div class="es-line gold">${hudIconHtml('sparkle', 13, '#f0d58a')}<span>New hat: ${esc(h.name)}</span></div>`);
    if (!(gains.hats && gains.hats.length)) {
      let best = null;
      for (const h of HATS) {
        if (h.mode !== 'team' || !h.unlock || isHatUnlocked(h, c)) continue;
        const pr = hatProgress(h, c);
        if (!best || pr.frac > best.frac) best = { h, ...pr };
      }
      if (best) rightLines.push(`<div class="es-line dim">${hudIconHtml('trophy', 13, '#8ea3b0')}<span>Next hat: ${esc(best.h.name)} (${best.cur}/${best.at}) · ${esc(best.h.unlock.label)}</span></div>`);
    }
    return `<div class="end-shift"><div class="es-l"><div class="es-lab">YOUR SHIFT</div><div class="es-badges">${hl.slice(0, 3).map(([ic, title, desc]) => `<span class="es-b"><b>${ic}<span>${esc(title)}</span></b><small>${esc(desc)}</small></span>`).join('')}</div></div><div class="es-r">${rightLines.slice(0, 4).join('')}</div></div>`;
  }

  function buildRankHtml(p) {
    if (p.practice || p.spectator || !rank) return '';
    const lp = (rank.delta | 0) * 2;
    const sign = lp >= 0 ? '+' : '';
    const parts = [];
    if (rank.justPlaced) parts.push(`<span class="rk-pop">${hudIconHtml('medal', 14, '#f0d58a')} PLACED: ${esc(rank.labelAfter || '')}!</span>`);
    else if (rank.promoted) parts.push(`<span class="rk-pop">${hudIconHtml('rankUp', 14, '#52e07a')} PROMOTED: ${esc(rank.labelAfter || '')}!</span>`);
    else if (rank.demoted) parts.push(`<span class="rk-dn">${hudIconHtml('rankDown', 14, '#ff5e5e')} Demoted: ${esc(rank.labelAfter || '')}</span>`);
    const tail = rank.placementLeft > 0 ? ` · placement ${Math.min(5, rank.games | 0)}/5` : (rank.place ? ` · #${rank.place}` : '');
    const sd = rank.starDelta | 0;
    const deltaHtml = Number.isFinite(rank.starDelta)
      ? `${sd > 0 ? '+' : ''}${sd} ${hudIconHtml('starFilled', 12, '#f0d58a')}`
      : `${sign}${lp} LP`;
    const col = lp >= 0 ? '#7ed957' : '#ff8a8a';
    parts.push(`<span>${hudIconHtml('trophy', 14, '#f0d58a')} <b>${esc(rank.labelAfter || '')}</b> ${renderStarText(rank.starText || '')} <b style="color:${col}">(${deltaHtml})</b>${rank.abandoned ? ' (left)' : ''}${esc(tail)}</span>`);
    if (rank.bonus === 'mvp') parts.push(`<span class="rk-pop">${hudIconHtml('star', 13, '#f0d58a')} Team MVP bonus: +1 ${hudIconHtml('starFilled', 12, '#f0d58a')}</span>`);
    else if (rank.bonus === 'svp') parts.push(`<span class="rk-svp">${hudIconHtml('shield', 13, '#38bdf8')} Best on team: half ${hudIconHtml('starFilled', 12, '#f0d58a')} lost</span>`);
    return `<div class="erank">${parts.join(' · ')}</div>`;
  }

  function buildTelemetryHtml(p) {
    const met = TELEMETRY_METRICS.find((m) => m.id === activeMetric) || TELEMETRY_METRICS[0];
    const statsMap = new Map();
    if (statsPayload && Array.isArray(statsPayload.rows)) {
      for (const r of statsPayload.rows) {
        if (r && r.id != null) statsMap.set(String(r.id), r);
      }
    }
    const merged = p.rows.map((r) => {
      const st = statsMap.get(String(r.id)) || {};
      const val = Math.max(0, Number(st[met.id]) || 0);
      return { ...r, val };
    });
    const maxVal = Math.max(1, ...merged.map((r) => r.val));
    const blueRows = merged.filter((r) => r.team === 'blue').sort((a, b) => b.val - a.val || b.kills - a.kills);
    const redRows = merged.filter((r) => r.team === 'red').sort((a, b) => b.val - a.val || b.kills - a.kills);
    const blueTot = blueRows.reduce((s, r) => s + r.val, 0);
    const redTot = redRows.reduce((s, r) => s + r.val, 0);
    const sumTot = blueTot + redTot;
    const bluePct = sumTot > 0 ? Math.round((blueTot / sumTot) * 100) : 50;
    const redPct = 100 - bluePct;
    const reducedMotion = !!SaveManager.getSettings?.().reducedMotion;

    const pillsHtml = TELEMETRY_METRICS.map((m) => (
      `<button type="button" class="ec-pill${m.id === met.id ? ' on' : ''}" data-metric="${m.id}">${esc(m.label)}</button>`
    )).join('');

    const renderCol = (team, label, colHex, list, total) => {
      const rowsHtml = list.map((r) => {
        const d = CHAMPIONS[r.champ];
        const pct = Math.max(0, Math.min(100, (r.val / maxVal) * 100));
        return `<div class="ec-row${r.isMe ? ' me' : ''}">`
          + `${d ? champCrestSvg(r.champ, 24) : hudIconHtml('bug', 20, '#8ea3b0')}`
          + `<div class="ec-mid">`
          + `<div class="ec-nm"><b>${esc(r.name)}</b>${r.isMe ? '<span class="ec-you">YOU</span>' : ''}<small>${d ? esc(d.name) : ''}</small></div>`
          + `<div class="ec-track"><div class="ec-fill" style="width:${pct.toFixed(1)}%"></div></div>`
          + `</div>`
          + `<div class="ec-val">${esc(met.fmt(r.val))}</div>`
          + `</div>`;
      }).join('');
      return `<div class="ec-col ${team}">`
        + `<div class="ec-chdr" style="color:${colHex}"><b>${teamIconHtml(team, 14)}<span>${esc(label)}</span></b><span>${esc(met.fmt(total))}</span></div>`
        + rowsHtml
        + `</div>`;
    };

    const waitHtml = statsPayload ? '' : '<span class="ec-wait">Awaiting telemetry snapshot...</span>';
    return `<div class="end-charts${reducedMotion ? ' no-anim' : ''}">`
      + `<div class="ec-head"><div class="ec-title">${hudIconHtml('chart', 15, '#0ac8b9')}<span>SPRINT TELEMETRY // DAMAGE &amp; UTILITY</span></div>${waitHtml}</div>`
      + `<div class="ec-pills">${pillsHtml}</div>`
      + `<div class="ec-cols">`
      + renderCol('blue', 'Startup', '#38bdf8', blueRows, blueTot)
      + renderCol('red', 'Enterprise', '#f87171', redRows, redTot)
      + `</div>`
      + `<div class="ec-foot">`
      + `<div class="ec-flabels">`
      + `<span style="color:#38bdf8">Startup: ${esc(met.fmt(blueTot))} (${bluePct}%)</span>`
      + `<span style="color:#8ea3b0">${esc(met.label.toUpperCase())}</span>`
      + `<span style="color:#f87171">(${redPct}%) ${esc(met.fmt(redTot))} :Enterprise</span>`
      + `</div>`
      + `<div class="ec-fbar"><div class="ec-fb" style="width:${bluePct}%"></div><div class="ec-fr" style="width:${redPct}%"></div></div>`
      + `</div>`
      + `</div>`;
  }

  function paint() {
    const p = cached;
    const won = !p.spectator && p.winner === p.myTeam;
    const info = TEAM_INFO[p.winner] || { name: p.winner || 'Startup' };
    const winLabel = String(info.name || p.winner || 'STARTUP').toUpperCase();
    const boxCls = p.spectator
      ? (p.winner === 'red' ? 'spec-red' : 'spec-blue')
      : (won ? 'win' : 'lose');
    const titleHtml = p.spectator
      ? `${teamIconHtml(p.winner, 28)}<span>${esc(winLabel)} DEPLOYED TO PRODUCTION</span>`
      : (won
        ? `${hudIconHtml('trophy', 28, '#7ed957')}<span>DEPLOYED TO PROD</span>`
        : `${hudIconHtml('retreat', 28, '#ff5e5e')}<span>ROLLED BACK</span>`);

    if (!subLine) {
      if (p.reason === 'abandon') subLine = `Abandoned -- nobody came back. ${info.name || p.winner} takes it.`;
      else if (p.reason === 'rollback') subLine = p.spectator ? 'Match concluded by team rollback vote.' : (won ? "They asked for last Friday's build. Granted." : 'Rollback approved. See you at the retro.');
      else if (p.spectator) subLine = SPEC_SUB;
      else subLine = won ? pick(WIN) : pick(LOSE);
    }

    const mk = (team) => {
      const ti = TEAM_INFO[team] || { name: team, css: '#fff' };
      const list = p.rows.filter((r) => r.team === team).sort((a, b) => b.kills - a.kills || a.deaths - b.deaths);
      return `<div class="et" style="--tc:${ti.css || '#fff'}"><b>${teamIconHtml(team, 14)}<span>${esc(ti.name || team)}${team === p.winner ? ' · SHIPPED' : ' · CRASHED'}</span></b></div>`
        + list.map((r) => {
          const d = CHAMPIONS[r.champ];
          const mvpStar = r.id === p.mvp ? hudIconHtml('star', 13, '#f0d58a') : '';
          const avatar = d ? champCrestSvg(r.champ, 22) : hudIconHtml('bug', 18, '#8ea3b0');
          const itemsHtml = r.items
            .filter((x) => x && ITEMS[x])
            .map((x) => `<i title="${esc(ITEMS[x].name)}">${itemIconHtml(x, 16)}</i>`)
            .join('');
          return `<div class="er${r.isMe ? ' me' : ''}${r.id === p.mvp ? ' mvp' : ''}" style="--tc:${ti.css || '#fff'}">`
            + `<span class="nm">${mvpStar}${avatar}<span class="er-txt">${esc(r.name)}${r.isBot ? ' <i>(bot)</i>' : ''}</span></span>`
            + `<span>Lv${r.level}</span>`
            + `<span class="k">${r.kills}/${r.deaths}/${r.assists}</span>`
            + `<span class="kr">${kdaStr(r)}</span>`
            + `<span class="er-stat">${hudIconHtml('bug', 12, '#8ea3b0')}${r.cs}</span>`
            + `<span class="er-stat er-gold">${hudIconHtml('gold', 12, '#f0d58a')}${r.gold}</span>`
            + `<span class="it">${itemsHtml}</span>`
            + `</div>`;
        }).join('');
    };

    const mvp = p.rows.find((r) => r.id === p.mvp);
    const firstTeam = p.myTeam || 'blue';
    const secondTeam = firstTeam === 'blue' ? 'red' : 'blue';

    const bodyHtml = activeTab === 'charts'
      ? buildTelemetryHtml(p)
      : `<div class="end-tbl">${mk(firstTeam)}${mk(secondTeam)}</div>${buildShiftHtml(p)}${buildRankHtml(p)}`;

    box.innerHTML = `<div class="end-box ${boxCls}">`
      + `<div class="end-t">${titleHtml}</div>`
      + `<div class="end-s">${teamIconHtml(p.winner, 15)}<span>${esc(info.name || '')} pushed to production · ${fmt(p.dur)} · ${esc(subLine)}</span></div>`
      + (mvp ? `<div class="end-mvp">${hudIconHtml('star', 14, '#f0d58a')}<span>MVP:</span> ${champCrestSvg(mvp.champ, 22)} <b>${esc(mvp.name)}</b> <span>${mvp.kills}/${mvp.deaths}/${mvp.assists} (${kdaStr(mvp)} KDA)</span> · ${hudIconHtml('bug', 13, '#f0d58a')}<span>${mvp.cs}</span></div>` : '')
      + `<div class="end-tabs" role="tablist">`
      + `<button type="button" class="end-tab${activeTab === 'summary' ? ' on' : ''}" data-tab="summary">${hudIconHtml('trophy', 13)}<span>SUMMARY</span></button>`
      + `<button type="button" class="end-tab${activeTab === 'charts' ? ' on' : ''}" data-tab="charts">${hudIconHtml('chart', 13)}<span>TELEMETRY CHARTS</span></button>`
      + `</div>`
      + `<div class="end-scroll bsx-pb">${bodyHtml}</div>`
      + `<div class="end-b">`
      + `<button type="button" class="bsh-btn yes" data-a="again">${hudIconHtml('play', 14)}<span>PLAY AGAIN</span></button>`
      + `<button type="button" class="bsh-btn" data-a="copy">${hudIconHtml('clipboard', 14)}<span>COPY RESULT</span></button>`
      + `<button type="button" class="bsh-btn" data-a="exit">${hudIconHtml('door', 14)}<span>BACK TO MENU</span></button>`
      + `<button type="button" class="bsh-btn" data-a="hide">${hudIconHtml('spectate', 14)}<span>VIEW MAP</span></button>`
      + `</div></div>`;
  }

  function openWith(st, srvNow) {
    cached = collect(st, srvNow);
    if (!counted) {
      counted = true;
      gains = cached.spectator ? { missions: [], hats: [] } : recordProgress(cached);
    }
    if (!statsPayload || !statsPayload.final) {
      try { source.send?.('statsReq', {}); } catch (_) { /* closed */ }
    }
    open = true;
    box.hidden = false;
    paint();
  }

  return {
    update(st, phase, srvNow) {
      if (disposed) return;
      if (phase !== 'ended' || !st || !st.winner) {
        if (open) {
          open = false; box.hidden = true; endedSince = 0; cached = null; fired = false;
          counted = false; gains = { missions: [], hats: [] }; subLine = '';
          activeTab = 'summary'; activeMetric = 'dmgChamps';
          box.classList.remove('min');
        } else {
          endedSince = 0;
        }
        return;
      }
      const now = Date.now(); if (!endedSince) endedSince = now;
      if (!open && now - endedSince >= 1800) openWith(st, srvNow || now);
    },
    isOpen: () => open && !box.hidden,
    show(st, srvNow) { openWith(st, srvNow || Date.now()); },
    hide() { open = false; box.hidden = true; },
    dispose() {
      disposed = true;
      try { offRank && offRank(); } catch (_) { /* ignore */ }
      try { offStats && offStats(); } catch (_) { /* ignore */ }
      box.remove();
    },
  };
}
