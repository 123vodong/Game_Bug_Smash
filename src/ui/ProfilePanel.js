// ProfilePanel — CAREER: Overview (lifetime stats + Top 3 Mastery), Match History (last 20),
// Champion Mastery (all 36 champions, Lv 1-7), Hats collection, and Today's daily missions.
// Author: Duke Nguyen (duc.nguyen@onethesis.com)
//
//   import { ProfilePanel } from '../ui/ProfilePanel.js';
//   ProfilePanel.open(this, { tab: 'overview', onClose });   // tab: overview|stats|history|mastery|hats|today
import { SaveManager } from '../core/SaveManager.js';
import { Progress } from '../core/Progress.js';
import { HATS, hatById, isHatUnlocked, hatProgress, nextHat } from '../data/cosmetics.js';
import { MISSION_MODES, dayKey } from '../data/missions.js';
import { TOTAL_LEVELS } from '../data/levels.js';
import { CHAMPIONS, CHAMPION_IDS } from '../../shared/moba/champions.js';
import { ITEMS } from '../../shared/moba/items.js';
import {
  MAX_MATCH_HISTORY,
  GRADE_RANK,
  GRADE_STYLE,
  masteryLevelForPoints,
  laneToRoleTag,
} from '../../shared/moba/progression.js';
import { drawChampionPortrait } from '../entities/moba/looks.js';
import { ensureItemTextures, applyItemIcon } from './moba/itemIcons2d.js';
import { Modal, NEON, FONT_HEAD, FONT_MONO, label, tabs, bar, button, hex, pinTree } from './panelKit.js';

// Mirrors MultiPlayScene LEVEL_TITLES (server career ladder) — display only.
const LEVEL_TITLES = ['Intern', 'Fresher', 'Junior', 'Middle', 'Senior', 'Super Senior'];

function cssToInt(css, fallback = 0xf0d58a) {
  if (typeof css !== 'string' || !css.startsWith('#')) return fallback;
  const n = parseInt(css.slice(1, 7), 16);
  return Number.isFinite(n) ? n : fallback;
}

function masteryTierColor(level) {
  if (level >= 7) return 0xff3ef2;
  if (level === 6) return 0xd946ef;
  if (level === 5) return 0xf5b841;
  if (level === 4) return 0x0ac8b9;
  if (level === 3) return 0xcbd5e1;
  return 0xc99c6b;
}

function fmtTime(ms) {
  const m = Math.floor((ms || 0) / 60000);
  if (m < 60) return `${m} min`;
  return `${Math.floor(m / 60)} h ${m % 60} min`;
}

function fmtDurMs(ms) {
  const s = Math.max(0, Math.floor((Number(ms) || 0) / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function fmtRelativeTs(ts) {
  const n = Number(ts);
  if (!Number.isFinite(n) || n <= 0) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - n) / 1000));
  if (diffSec < 60) return 'just now';
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `${days}d ago`;
  return `${Math.floor(days / 30)}mo ago`;
}

function readMatchHistory() {
  try {
    if (typeof SaveManager.getMatchHistory === 'function') {
      const list = SaveManager.getMatchHistory();
      if (Array.isArray(list)) return list.slice(0, MAX_MATCH_HISTORY);
    }
    const raw = SaveManager.load?.()?.matchHistory;
    return Array.isArray(raw) ? raw.slice(0, MAX_MATCH_HISTORY) : [];
  } catch (_) {
    return [];
  }
}

function readAllChampMastery() {
  try {
    if (typeof SaveManager.getAllChampMastery === 'function') {
      const map = SaveManager.getAllChampMastery();
      if (map && typeof map === 'object') return map;
    }
    if (typeof SaveManager.getChampMastery === 'function') {
      const map = SaveManager.getChampMastery();
      if (map && typeof map === 'object' && !Number.isFinite(map.level)) return map;
    }
    const raw = SaveManager.load?.()?.champMastery;
    return (raw && typeof raw === 'object' && !Array.isArray(raw)) ? raw : {};
  } catch (_) {
    return {};
  }
}

function averageGrade(history) {
  if (!history.length) return '';
  let sum = 0, cnt = 0;
  for (const m of history) {
    const r = GRADE_RANK[m?.grade];
    if (r) { sum += r; cnt++; }
  }
  if (!cnt) return '';
  const tiers = ['', 'D', 'C', 'B', 'A', 'A+', 'S', 'S+'];
  return tiers[Math.max(1, Math.min(7, Math.round(sum / cnt)))] || 'B';
}

function stickKeyFor(scene) {
  return scene?.textures?.exists?.('stick-idle') ? 'stick-idle' : 'menu-stick';
}

function drawGradeBadge(scene, parent, x, y, grade, w = 44, h = 26, fontSize = 14) {
  const gKey = GRADE_STYLE[grade] ? grade : '';
  const st = gKey ? GRADE_STYLE[gKey] : { css: '#94a3b8', border: '#64748b' };
  const borderCol = cssToInt(st.border, 0x64748b);
  const g = scene.add.graphics();
  g.fillStyle(borderCol, 0.2);
  g.fillRoundedRect(x - w / 2, y - h / 2, w, h, 6);
  g.lineStyle(1.5, borderCol, 0.95);
  g.strokeRoundedRect(x - w / 2, y - h / 2, w, h, 6);
  parent.add(g);
  parent.add(label(scene, x, y, gKey || '--', {
    fontSize,
    fontFamily: FONT_HEAD,
    color: st.css,
    stroke: '#000',
    strokeThickness: 2,
  }).setOrigin(0.5));
}

export const ProfilePanel = {
  open(scene, { tab = 'overview', onClose } = {}) {
    const initialTab = (!tab || tab === 'stats') ? 'overview' : tab;
    let tabCleanup = null;
    const clearTabCleanup = () => {
      if (typeof tabCleanup === 'function') {
        try { tabCleanup(); } catch (_) { /* ignore */ }
      }
      tabCleanup = null;
    };
    const m = new Modal(scene, {
      w: 1040,
      h: 640,
      title: 'CAREER',
      accent: NEON.yellow,
      onClose,
      onCleanup: clearTabCleanup,
    });
    const content = scene.add.container(0, 0);
    m.body.add(content);
    tabs(scene, m.body, -m.h / 2 + 84, [
      { id: 'overview', text: 'OVERVIEW' },
      { id: 'history', text: 'HISTORY' },
      { id: 'mastery', text: 'MASTERY' },
      { id: 'hats', text: 'HATS' },
      { id: 'today', text: 'TODAY' },
    ], initialTab, (id) => {
      clearTabCleanup();
      content.removeAll(true);
      if (id === 'overview' || id === 'stats') buildOverview(scene, content);
      else if (id === 'history') tabCleanup = buildHistory(scene, content, m);
      else if (id === 'mastery') buildMastery(scene, content, m);
      else if (id === 'hats') buildHats(scene, content);
      else buildToday(scene, content);
      m.pin();
    }, NEON.yellow, 176);
    return m;
  },
};

function header(scene, c, y) {
  const name = SaveManager.getPlayerName() || 'New hire';
  const hat = hatById(SaveManager.getHat());
  const streak = SaveManager.getLiveStreak(dayKey());
  const best = SaveManager.getCareer().bestStreak;
  c.add(label(scene, -480, y, `${hat.emoji ? hat.emoji + ' ' : ''}${name}`, {
    fontSize: 21, fontFamily: FONT_HEAD, color: '#ffffff', stroke: '#000', strokeThickness: 3,
  }).setOrigin(0, 0.5));
  c.add(label(scene, 480, y, `Streak ${streak} day${streak === 1 ? '' : 's'} · best ${best}`, {
    fontSize: 15, color: streak > 0 ? '#ffb347' : '#8fa8b8',
  }).setOrigin(1, 0.5));
}

function card(scene, c, x, y, w, h, title, rows, color, rowStep = 31) {
  const g = scene.add.graphics();
  g.fillStyle(0x0d1626, 1);
  g.fillRoundedRect(x - w / 2, y, w, h, 12);
  g.lineStyle(2, color, 0.7);
  g.strokeRoundedRect(x - w / 2, y, w, h, 12);
  c.add(g);
  c.add(scene.add.text(x, y + 20, title, {
    fontFamily: FONT_HEAD, fontSize: 16, color: hex(color), stroke: '#000', strokeThickness: 3,
  }).setOrigin(0.5));
  rows.forEach(([k, v], i) => {
    const yy = y + 50 + i * rowStep;
    c.add(label(scene, x - w / 2 + 16, yy, k, { fontSize: 14, color: '#aab8c8' }).setOrigin(0, 0.5));
    c.add(label(scene, x + w / 2 - 16, yy, String(v), { fontSize: 15, color: '#ffffff', fontFamily: FONT_HEAD }).setOrigin(1, 0.5));
  });
}

function buildOverview(scene, c) {
  header(scene, c, -196);
  const k = SaveManager.getCareer();
  const history = readMatchHistory();
  const masteryMap = readAllChampMastery();
  const avgGr = averageGrade(history);
  const lvl = Math.max(1, Math.min(6, k.maxLevel || 1));
  const winRate = k.teamGames ? `${Math.round((k.teamWins / k.teamGames) * 100)}%` : '--';

  // Top 3 Mastered Champions strip
  const topMastery = [];
  for (const id of CHAMPION_IDS) {
    const raw = masteryMap[id];
    if (!raw) continue;
    const points = Math.max(0, Math.floor(Number(raw.points) || 0));
    const games = Math.max(0, Math.floor(Number(raw.games) || 0));
    const wins = Math.max(0, Math.floor(Number(raw.wins) || 0));
    const bestGrade = typeof raw.bestGrade === 'string' && GRADE_RANK[raw.bestGrade] ? raw.bestGrade : '';
    if (points > 0 || games > 0) {
      topMastery.push({ id, points, games, wins, bestGrade, lv: masteryLevelForPoints(points) });
    }
  }
  topMastery.sort((a, b) => b.points - a.points || b.games - a.games || b.wins - a.wins);
  const top3 = topMastery.slice(0, 3);
  const stick = stickKeyFor(scene);

  const stripY = -172;
  if (top3.length > 0) {
    const podW = 310, podH = 84;
    const xs = [-325, 0, 325];
    const rankCols = [NEON.yellow, NEON.cyan, NEON.purple];
    top3.forEach((row, idx) => {
      const cx = xs[idx];
      const col = rankCols[idx] || NEON.cyan;
      const def = CHAMPIONS[row.id];
      const name = def?.name || row.id;
      const cWr = row.games ? `${Math.round((row.wins / row.games) * 100)}%` : '--';
      const g = scene.add.graphics();
      g.fillStyle(0x0d1626, 1);
      g.fillRoundedRect(cx - podW / 2, stripY, podW, podH, 10);
      g.lineStyle(idx === 0 ? 2 : 1.5, col, idx === 0 ? 0.95 : 0.65);
      g.strokeRoundedRect(cx - podW / 2, stripY, podW, podH, 10);
      c.add(g);
      c.add(drawChampionPortrait(scene, row.id, cx - podW / 2 + 30, stripY + 42, 42, stick));
      c.add(label(scene, cx - podW / 2 + 58, stripY + 18, `#${idx + 1} ${name}`, {
        fontSize: 14, fontFamily: FONT_HEAD, color: '#ffffff',
      }).setOrigin(0, 0.5));
      c.add(label(scene, cx - podW / 2 + 58, stripY + 38, `Lv ${row.lv.level} · ${row.lv.title}`, {
        fontSize: 12, color: hex(masteryTierColor(row.lv.level)),
      }).setOrigin(0, 0.5));
      c.add(label(scene, cx - podW / 2 + 58, stripY + 55, `${row.points.toLocaleString('en-US')} pts · ${row.games}G (${cWr})`, {
        fontSize: 11, color: '#9ab4c8',
      }).setOrigin(0, 0.5));
      c.add(bar(scene, cx - podW / 2 + 58, stripY + 69, podW - 72, 6, row.lv.progress, masteryTierColor(row.lv.level)));
      if (row.bestGrade) drawGradeBadge(scene, c, cx + podW / 2 - 28, stripY + 24, row.bestGrade, 38, 22, 12);
    });
  } else {
    const g = scene.add.graphics();
    g.fillStyle(0x0d1626, 0.92);
    g.fillRoundedRect(-480, stripY, 960, 62, 10);
    g.lineStyle(1.5, NEON.cyan, 0.45);
    g.strokeRoundedRect(-480, stripY, 960, 62, 10);
    c.add(g);
    c.add(label(scene, 0, stripY + 20, 'TOP MASTERED CHAMPIONS', {
      fontSize: 13, fontFamily: FONT_HEAD, color: '#ffd23f',
    }).setOrigin(0.5));
    c.add(label(scene, 0, stripY + 42, 'Complete a 5v5 Office Siege match to earn Champion Mastery (Lv 1-7) and Performance Grades.', {
      fontSize: 13, color: '#94afc2',
    }).setOrigin(0.5));
  }

  const w = 318;
  const y = top3.length > 0 ? -74 : -96;
  const cardH = 342;
  card(scene, c, -335, y, w, cardH, 'PERSONAL', [
    ['Bugs smashed', k.bugs],
    ['Laptops broken (KOs)', k.kos],
    ['Burnouts', k.deaths],
    ['Peak title', `Lv${lvl} ${LEVEL_TITLES[lvl - 1]}`],
    ['Best combo', `x${k.bestCombo}`],
    ['Best score', k.bestScore],
    ['Deadlines defeated', k.bosses],
    ['Time at the office', fmtTime(k.playMs)],
    ['Shifts', k.sessions],
  ], NEON.green, 31);

  card(scene, c, 0, y, w, cardH, 'TEAM 5v5', [
    ['Online matches', k.teamGames],
    ['Wins', k.teamWins],
    ['Win rate', winRate],
    ['Takedowns', k.teamTakedowns],
    ['Practice matches', k.teamPractice],
    ['Logged matches', `${history.length}/${MAX_MATCH_HISTORY}`],
    ['Avg recent grade', avgGr || '--'],
  ], NEON.purple, 34);

  card(scene, c, 335, y, w, cardH, 'CAMPAIGN', [
    ['Levels cleared', `${Math.min(k.campaignLevels, TOTAL_LEVELS)}/${TOTAL_LEVELS}`],
    ['Stars', `${k.campaignStars}/${TOTAL_LEVELS * 3}`],
    ['Best score', SaveManager.getHighScore()],
    ['Campaign beaten', SaveManager.isCampaignCleared() ? 'Yes' : 'Not yet'],
  ], NEON.cyan, 36);
}

function buildHistory(scene, c, modalRef) {
  const history = readMatchHistory();
  if (!history.length) {
    const g = scene.add.graphics();
    g.fillStyle(0x0d1626, 0.96);
    g.fillRoundedRect(-440, -90, 880, 180, 12);
    g.lineStyle(2, NEON.cyan, 0.55);
    g.strokeRoundedRect(-440, -90, 880, 180, 12);
    c.add(g);
    c.add(label(scene, 0, -24, 'NO OFFICE SIEGE MATCHES RECORDED YET', {
      fontSize: 19, fontFamily: FONT_HEAD, color: '#ffd23f',
    }).setOrigin(0.5));
    c.add(label(scene, 0, 16, 'Complete a 5v5 match to log sprint telemetry, items, K/D/A, and performance grades.', {
      fontSize: 15, color: '#9ab4c8', align: 'center', wordWrap: { width: 760 },
    }).setOrigin(0.5));
    return null;
  }

  let wins = 0, kills = 0, deaths = 0, assists = 0, bestRank = 0, bestGrade = '';
  for (const rec of history) {
    if (rec.win) wins++;
    kills += (rec.kills | 0);
    deaths += (rec.deaths | 0);
    assists += (rec.assists | 0);
    const rk = GRADE_RANK[rec.grade] || 0;
    if (rk > bestRank) { bestRank = rk; bestGrade = rec.grade; }
  }
  const losses = history.length - wins;
  const wr = Math.round((wins / history.length) * 100);
  const avgKda = deaths === 0 ? 'PERFECT' : ((kills + assists) / deaths).toFixed(2);
  const avgGr = averageGrade(history);

  c.add(label(scene, -480, -192, `RECENT MATCHES (${history.length}/${MAX_MATCH_HISTORY}) · ${wins}W - ${losses}L (${wr}%) · Avg KDA ${avgKda}`, {
    fontSize: 15, fontFamily: FONT_HEAD, color: '#e6f1fa',
  }).setOrigin(0, 0.5));
  c.add(label(scene, 480, -192, `Avg ${avgGr || '--'} · Best ${bestGrade || '--'}`, {
    fontSize: 14, fontFamily: FONT_HEAD, color: '#ffd23f',
  }).setOrigin(1, 0.5));

  const listBox = scene.add.container(0, 0);
  c.add(listBox);

  const PAGE = 6;
  const pages = Math.max(1, Math.ceil(history.length / PAGE));
  let page = 0;
  const stick = stickKeyFor(scene);

  const drawPage = () => {
    if (!listBox.scene || modalRef.closed) return;
    listBox.removeAll(true);
    const slice = history.slice(page * PAGE, page * PAGE + PAGE);
    slice.forEach((rec, i) => {
      const y = -132 + i * 64;
      const winCol = rec.win ? 0x0ac8b9 : 0xff5e5e;
      const g = scene.add.graphics();
      g.fillStyle(rec.win ? 0x0b1f28 : 0x221018, 0.96);
      g.fillRoundedRect(-480, y - 28, 960, 56, 8);
      g.fillStyle(winCol, 1);
      g.fillRoundedRect(-480, y - 28, 6, 56, 3);
      g.lineStyle(1, winCol, 0.45);
      g.strokeRoundedRect(-480, y - 28, 960, 56, 8);
      listBox.add(g);

      listBox.add(drawChampionPortrait(scene, rec.champ, -446, y, 40, stick));

      const def = CHAMPIONS[rec.champ];
      const cname = def?.name || rec.champ || 'Unknown';
      const roleTag = (laneToRoleTag(rec.role || def?.lane) || 'mid').toUpperCase();
      const modeTag = rec.practice ? 'PRAC' : (rec.draftMode === 'draft' ? 'DRAFT' : 'BLIND');
      const rel = fmtRelativeTs(rec.ts);
      const scoreTxt = (rec.blueKills || rec.redKills) ? ` · ${rec.blueKills | 0}-${rec.redKills | 0}` : '';

      listBox.add(label(scene, -416, y - 11, `${rec.win ? 'WIN' : 'LOSS'}`, {
        fontSize: 12, fontFamily: FONT_HEAD, color: rec.win ? '#5ef2e6' : '#ff7b7b',
      }).setOrigin(0, 0.5));
      listBox.add(label(scene, -370, y - 11, `${cname} [${roleTag}]`, {
        fontSize: 14, fontFamily: FONT_HEAD, color: '#ffffff',
      }).setOrigin(0, 0.5));
      listBox.add(label(scene, -416, y + 12, `${modeTag} · Lv${rec.level || 1} · ${fmtDurMs(rec.durationMs)}${scoreTxt}${rel ? ` · ${rel}` : ''}`, {
        fontSize: 11.5, color: '#8fa8b8',
      }).setOrigin(0, 0.5));

      const kdaRatio = (rec.deaths | 0) === 0
        ? ((rec.kills | 0) + (rec.assists | 0) > 0 ? 'PERFECT' : '0.0')
        : (((rec.kills | 0) + (rec.assists | 0)) / (rec.deaths | 0)).toFixed(1);
      const dmgChamps = Math.round(Number(rec.dmgChamps) || 0);
      listBox.add(label(scene, -110, y - 11, `${rec.kills | 0} / ${rec.deaths | 0} / ${rec.assists | 0}  (${kdaRatio})`, {
        fontSize: 14, fontFamily: FONT_HEAD, color: '#f2f6fa',
      }).setOrigin(0, 0.5));
      listBox.add(label(scene, -110, y + 12, `${rec.cs | 0} CS · ${(rec.gold | 0).toLocaleString('en-US')}g · DMG ${dmgChamps.toLocaleString('en-US')}`, {
        fontSize: 11.5, color: '#9ab4c8',
      }).setOrigin(0, 0.5));

      // 6 compact item slots
      const items = Array.from({ length: 6 }, (_, idx) => String(rec.items?.[idx] || ''));
      for (let slot = 0; slot < 6; slot++) {
        const ix = 162 + slot * 34;
        const ig = scene.add.graphics();
        ig.fillStyle(0x060c14, 0.95);
        ig.fillRoundedRect(ix - 14, y - 14, 28, 28, 4);
        ig.lineStyle(1, items[slot] ? 0x487284 : 0x243444, items[slot] ? 0.9 : 0.5);
        ig.strokeRoundedRect(ix - 14, y - 14, 28, 28, 4);
        listBox.add(ig);
        if (items[slot]) {
          const itemDef = ITEMS[items[slot]];
          const img = scene.add.image(ix, y, '__DEFAULT').setVisible(false);
          const fb = label(scene, ix, y, String(itemDef?.name || items[slot]).slice(0, 2).toUpperCase(), {
            fontSize: 10, fontFamily: FONT_MONO, color: '#d0e2f0',
          }).setOrigin(0.5);
          applyItemIcon(scene, img, fb, items[slot], 22, String(itemDef?.name || items[slot]).slice(0, 2).toUpperCase());
          listBox.add([img, fb]);
        }
      }

      // Grade pill + XP delta
      drawGradeBadge(scene, listBox, 434, y - 7, rec.grade, 52, 26, 15);
      listBox.add(label(scene, 434, y + 16, `+${rec.masteryXp | 0} XP`, {
        fontSize: 11, fontFamily: FONT_HEAD, color: '#5ef2e6',
      }).setOrigin(0.5));
    });

    if (pages > 1) {
      listBox.add(button(scene, -110, 274, 110, 34, '< PREV', {
        color: NEON.yellow, fontSize: 13,
        onClick: () => { page = (page + pages - 1) % pages; drawPage(); },
      }));
      listBox.add(label(scene, 0, 274, `Page ${page + 1} / ${pages}`, {
        fontSize: 14, fontFamily: FONT_HEAD, color: '#ffd23f',
      }).setOrigin(0.5));
      listBox.add(button(scene, 110, 274, 110, 34, 'NEXT >', {
        color: NEON.yellow, fontSize: 13,
        onClick: () => { page = (page + 1) % pages; drawPage(); },
      }));
    }
    pinTree(listBox);
  };

  drawPage();
  const unsub = ensureItemTextures(scene, () => drawPage());
  return unsub;
}

function buildMastery(scene, c, modalRef) {
  const masteryMap = readAllChampMastery();
  let totalLevel = 0;
  let totalPoints = 0;
  const rows = CHAMPION_IDS.map((id) => {
    const def = CHAMPIONS[id] || { name: id, lane: 'mid' };
    const raw = masteryMap[id] || {};
    const points = Math.max(0, Math.floor(Number(raw.points) || 0));
    const games = Math.max(0, Math.floor(Number(raw.games) || 0));
    const wins = Math.max(0, Math.floor(Number(raw.wins) || 0));
    const sCount = Math.max(0, Math.floor(Number(raw.sCount) || 0));
    const bestGrade = typeof raw.bestGrade === 'string' && GRADE_RANK[raw.bestGrade] ? raw.bestGrade : '';
    const lv = masteryLevelForPoints(points);
    totalLevel += lv.level;
    totalPoints += points;
    return {
      id,
      name: def.name || id,
      roleTag: (laneToRoleTag(def.lane) || 'mid').toUpperCase(),
      points,
      games,
      wins,
      winRate: games > 0 ? wins / games : -1,
      sCount,
      bestGrade,
      lv,
    };
  });

  c.add(label(scene, -480, -194, `TOTAL MASTERY: Lv ${totalLevel} / ${CHAMPION_IDS.length * 7} · ${totalPoints.toLocaleString('en-US')} PTS`, {
    fontSize: 14, fontFamily: FONT_HEAD, color: '#ffd23f',
  }).setOrigin(0, 0.5));

  let sortBy = 'points';
  let page = 0;
  const PAGE = 12;
  const pages = Math.max(1, Math.ceil(rows.length / PAGE));
  const stick = stickKeyFor(scene);

  const gridBox = scene.add.container(0, 0);
  c.add(gridBox);

  const sortDefs = [
    ['points', 'POINTS'],
    ['level', 'LEVEL'],
    ['winrate', 'WIN%'],
    ['name', 'NAME'],
  ];
  const sortBtns = [];
  sortDefs.forEach(([id, txt], idx) => {
    const b = button(scene, 198 + idx * 82, -194, 76, 28, txt, {
      color: NEON.cyan,
      fontSize: 11,
      filled: id === sortBy,
      onClick: () => {
        sortBy = id;
        page = 0;
        sortBtns.forEach((bb, j) => bb.setOn(j === idx));
        drawGrid();
      },
    });
    sortBtns.push(b);
    c.add(b);
  });

  const drawGrid = () => {
    if (!gridBox.scene || modalRef.closed) return;
    gridBox.removeAll(true);
    const sorted = [...rows].sort((a, b) => {
      if (sortBy === 'level') return b.lv.level - a.lv.level || b.points - a.points || a.name.localeCompare(b.name);
      if (sortBy === 'winrate') return b.winRate - a.winRate || b.games - a.games || b.points - a.points;
      if (sortBy === 'name') return a.name.localeCompare(b.name);
      return b.points - a.points || b.games - a.games || a.name.localeCompare(b.name);
    });
    const slice = sorted.slice(page * PAGE, page * PAGE + PAGE);
    const cols = 3, cw = 310, ch = 92, gapX = 14, gapY = 10;

    slice.forEach((r, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const cx = -((cols * cw + (cols - 1) * gapX) / 2) + cw / 2 + col * (cw + gapX);
      const cy = -120 + row * (ch + gapY);
      const played = r.games > 0 || r.points > 0;
      const tierCol = masteryTierColor(r.lv.level);

      const cell = scene.add.container(cx, cy);
      const g = scene.add.graphics();
      g.fillStyle(played ? 0x0e1a2c : 0x0a111e, played ? 0.98 : 0.85);
      g.fillRoundedRect(-cw / 2, -ch / 2, cw, ch, 10);
      g.lineStyle(r.lv.level >= 5 ? 2 : 1.2, played ? tierCol : NEON.grey, played ? 0.78 : 0.4);
      g.strokeRoundedRect(-cw / 2, -ch / 2, cw, ch, 10);
      cell.add(g);

      const portrait = drawChampionPortrait(scene, r.id, -cw / 2 + 32, 0, 46, stick);
      if (!played) portrait.setAlpha(0.65);
      cell.add(portrait);

      cell.add(label(scene, -cw / 2 + 64, -27, `${r.name} [${r.roleTag}]`, {
        fontSize: 13.5, fontFamily: FONT_HEAD, color: played ? '#ffffff' : '#8fa8b8',
      }).setOrigin(0, 0.5));
      cell.add(label(scene, -cw / 2 + 64, -7, `Lv ${r.lv.level} · ${r.lv.title}`, {
        fontSize: 12, color: played ? hex(tierCol) : '#6b7e92',
      }).setOrigin(0, 0.5));
      cell.add(bar(scene, -cw / 2 + 64, 8, 174, 7, r.lv.progress, tierCol));
      const ptsNext = r.lv.next != null ? r.lv.next.toLocaleString('en-US') : 'MAX';
      const wrTxt = r.games > 0 ? `${Math.round((r.wins / r.games) * 100)}%` : '--';
      cell.add(label(scene, -cw / 2 + 64, 29, `${r.points.toLocaleString('en-US')}/${ptsNext} · ${r.games}G (${wrTxt})`, {
        fontSize: 11, color: '#93adc2',
      }).setOrigin(0, 0.5));

      if (r.bestGrade) {
        drawGradeBadge(scene, cell, cw / 2 - 28, -14, r.bestGrade, 40, 22, 12);
      }
      if (r.sCount > 0) {
        cell.add(label(scene, cw / 2 - 28, 12, `S x${r.sCount}`, {
          fontSize: 10.5, fontFamily: FONT_HEAD, color: '#ffe394',
        }).setOrigin(0.5));
      }

      gridBox.add(cell);
    });

    if (pages > 1) {
      gridBox.add(button(scene, -110, 276, 110, 34, '< PREV', {
        color: NEON.yellow, fontSize: 13,
        onClick: () => { page = (page + pages - 1) % pages; drawGrid(); },
      }));
      gridBox.add(label(scene, 0, 276, `Page ${page + 1} / ${pages}`, {
        fontSize: 14, fontFamily: FONT_HEAD, color: '#ffd23f',
      }).setOrigin(0.5));
      gridBox.add(button(scene, 110, 276, 110, 34, 'NEXT >', {
        color: NEON.yellow, fontSize: 13,
        onClick: () => { page = (page + 1) % pages; drawGrid(); },
      }));
    }
    pinTree(gridBox);
  };

  drawGrid();
}

function buildHats(scene, c) {
  const career = SaveManager.getCareer();
  const owned = HATS.filter((h) => h.unlock && isHatUnlocked(h, career)).length;
  c.add(label(scene, 0, -192, `${owned}/${HATS.length - 1} hats unlocked · cosmetic only · worn in Personal and Team 5v5`, {
    fontSize: 15, color: '#ffd23f',
  }).setOrigin(0.5));
  const grid = scene.add.container(0, 0);
  c.add(grid);
  const info = label(scene, 0, 262, 'Tap a hat to wear it. Locked hats show how to earn them.', {
    fontSize: 15, color: '#aab8c8', align: 'center',
  }).setOrigin(0.5);
  c.add(info);

  const cols = 6, cw = 156, ch = 124, gap = 8;
  const draw = () => {
    grid.removeAll(true);
    const equipped = SaveManager.getHat();
    HATS.forEach((h, i) => {
      const col = i % cols, row = Math.floor(i / cols);
      const x = -((cols * cw + (cols - 1) * gap) / 2) + cw / 2 + col * (cw + gap);
      const y = -160 + ch / 2 + row * (ch + gap);
      const ok = isHatUnlocked(h, career);
      const on = (h.id || '') === (equipped || '');
      const cell = scene.add.container(x, y);
      const g = scene.add.graphics();
      g.fillStyle(on ? 0x2a2410 : 0x0d1626, 1);
      g.fillRoundedRect(-cw / 2, -ch / 2, cw, ch, 10);
      g.lineStyle(on ? 3 : 1, on ? NEON.yellow : (ok ? NEON.cyan : NEON.grey), on ? 1 : 0.6);
      g.strokeRoundedRect(-cw / 2, -ch / 2, cw, ch, 10);
      cell.add(g);
      const emo = scene.add.text(0, -30, h.emoji || '🚫', { fontSize: 32 }).setOrigin(0.5).setAlpha(ok ? 1 : 0.35);
      cell.add(emo);
      if (!ok) cell.add(scene.add.text(cw / 2 - 18, -ch / 2 + 16, '🔒', { fontSize: 15 }).setOrigin(0.5));
      cell.add(label(scene, 0, 8, h.name, { fontSize: 13, color: ok ? '#ffffff' : '#8a94a8', fontFamily: FONT_HEAD }).setOrigin(0.5));
      if (h.unlock) {
        const p = hatProgress(h, career);
        cell.add(bar(scene, -cw / 2 + 14, 24, cw - 28, 8, p.frac, ok ? NEON.green : NEON.cyan));
        cell.add(label(scene, 0, 44, on ? 'WEARING' : ok ? 'tap to wear' : `${p.cur}/${p.at}`, {
          fontSize: 13, color: on ? '#ffd23f' : ok ? '#7ed957' : '#00cfff',
        }).setOrigin(0.5));
      } else {
        cell.add(label(scene, 0, 36, on ? 'WEARING' : 'tap to wear', { fontSize: 13, color: on ? '#ffd23f' : '#7ed957' }).setOrigin(0.5));
      }
      const hit = scene.add.rectangle(0, 0, cw, ch, 0xffffff, 0).setInteractive({ useHandCursor: true });
      hit.on('pointerup', () => {
        if (!ok) {
          const p = hatProgress(h, career);
          info.setText(`Locked · ${h.name}: ${h.unlock.label} (${p.cur}/${p.at})`).setColor('#00cfff');
          return;
        }
        SaveManager.setHat(h.id);
        info.setText(h.id ? `${h.name} equipped -- you'll wear it in Personal and Team 5v5.` : 'Hat off. Bold.')
          .setColor('#7ed957');
        draw();
      });
      cell.add(hit);
      grid.add(cell);
    });
    pinTree(grid);
  };
  draw();
}

function buildToday(scene, c) {
  header(scene, c, -190);
  const missions = Progress.today();
  const done = missions.filter((x) => x.done).length;
  c.add(label(scene, -480, -142, `TODAY'S MISSIONS · ${done}/${missions.length}`, {
    fontSize: 17, fontFamily: FONT_HEAD, color: '#ffd23f',
  }).setOrigin(0, 0.5));
  missions.forEach((ms, i) => {
    const y = -96 + i * 66;
    const mode = MISSION_MODES[ms.mode] || MISSION_MODES.arena;
    const g = scene.add.graphics();
    g.fillStyle(0x0d1626, 1);
    g.fillRoundedRect(-480, y - 26, 960, 56, 10);
    g.lineStyle(1, ms.done ? NEON.green : NEON.cyan, 0.6);
    g.strokeRoundedRect(-480, y - 26, 960, 56, 10);
    c.add(g);
    c.add(scene.add.text(-450, y, mode.icon, { fontSize: 24 }).setOrigin(0.5));
    c.add(label(scene, -420, y - 8, ms.text, { fontSize: 17, color: ms.done ? '#8fa8b8' : '#ffffff' }).setOrigin(0, 0.5));
    c.add(label(scene, -420, y + 14, mode.label, { fontSize: 12, color: '#5a7a90' }).setOrigin(0, 0.5));
    c.add(bar(scene, 160, y - 5, 200, 10, ms.progress / ms.goal, ms.done ? NEON.green : NEON.cyan));
    c.add(label(scene, 460, y, ms.done ? 'DONE' : `${ms.progress}/${ms.goal}`, {
      fontSize: 17, color: ms.done ? '#7ed957' : '#00cfff', fontFamily: FONT_HEAD,
    }).setOrigin(1, 0.5));
  });
  const streak = SaveManager.getLiveStreak(dayKey());
  c.add(label(scene, 0, 112, done === missions.length
    ? `All done today! Come back tomorrow to keep the ${streak}-day streak.`
    : `Finish all ${missions.length} today to ${streak > 0 ? `extend your ${streak}-day streak` : 'start a streak'}. 3-day and 7-day streaks unlock hats.`, {
    fontSize: 15, color: '#ffb347', align: 'center', wordWrap: { width: 900 },
  }).setOrigin(0.5));
  const nh = nextHat(SaveManager.getCareer());
  if (nh) {
    c.add(label(scene, 0, 170, `Next hat: ${nh.hat.name} -- ${nh.hat.unlock.label} (${nh.cur}/${nh.at})`, {
      fontSize: 16, color: '#ffd23f', align: 'center', wordWrap: { width: 900 },
    }).setOrigin(0.5));
    c.add(bar(scene, -200, 196, 400, 10, nh.frac, NEON.yellow));
  } else {
    c.add(label(scene, 0, 170, 'Every hat unlocked. HR is concerned.', { fontSize: 16, color: '#ffd23f' }).setOrigin(0.5));
  }
}
