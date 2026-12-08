// src/story2/bugs.js — Story Mode 2.0 enemies (team 'red' units of StorySim) and their art hooks.
// Author: Duke Nguyen <duc.nguyen@onethesis.com>
//
// Stats are per unit, scaled against a level 3–6 champion (5v5 small camp ≈ 320 HP / 16 dmg):
//   hp · dmg · atkMs · range (> 200 = ranged) · speed · aggro (px: notices a champion) ·
//   leash (px from home: gives up + walks back healing) · gold · xp · size (render px)
// Nests never move or attack: they spawn `spawns` kinds every `everyMs` while a champion is within
// `aggro`, up to `cap` alive at once (StorySim._nestTick).
import { registerUnitKinds } from '../entities/moba/looks.js';

export const STORY_BUGS = {
  bug_null:    { sprite: 'bug-null',    name: 'Null Bug',       hp: 260,  dmg: 12, atkMs: 1300, range: 90,  speed: 220, aggro: 430, leash: 950,  gold: 12,  xp: 38,  size: 42 },
  bug_ladybug: { sprite: 'bug-ladybug', name: 'Ladybug',        hp: 200,  dmg: 10, atkMs: 1100, range: 80,  speed: 270, aggro: 470, leash: 950,  gold: 10,  xp: 32,  size: 40 },
  bug_beetle:  { sprite: 'bug-beetle',  name: 'Legacy Beetle',  hp: 620,  dmg: 22, atkMs: 1500, range: 95,  speed: 185, aggro: 400, leash: 900,  gold: 30,  xp: 75,  size: 54 },
  bug_race:    { sprite: 'bug-race',    name: 'Race Condition', hp: 380,  dmg: 24, atkMs: 1250, range: 330, speed: 240, aggro: 520, leash: 1000, gold: 26,  xp: 62,  size: 46 },
  nest:        { sprite: 'story-nest',  name: 'Bug Nest',       hp: 2400, dmg: 0,  atkMs: 1e9,  range: 0,   speed: 0,   aggro: 1100, leash: 0,   gold: 120, xp: 260, size: 92, external: true },
  boss_pm: {
    sprite: 'story-boss-pm', name: 'Product Manager', title: 'Scope Creep Overlord',
    hp: 1600, dmg: 26, atkMs: 1250, range: 310, speed: 175, aggro: 620, leash: 1200,
    gold: 160, xp: 320, size: 78, boss: true, phase2Pct: 0.5,
    phase2Label: 'SCOPE PIVOT', phase2Color: 0xb084ff, color: 0xb084ff, external: true,
  },
  boss_legacy: {
    sprite: 'story-boss-legacy', name: 'Legacy Boss', title: 'COBOL Monolith',
    hp: 2200, dmg: 36, atkMs: 1400, range: 135, speed: 155, aggro: 640, leash: 1200,
    gold: 240, xp: 420, size: 88, boss: true, phase2Pct: 0.5,
    phase2Label: 'UNHANDLED EXCEPTION', phase2Color: 0xff9800, color: 0xff9800, external: true,
  },
  boss_deadline: {
    sprite: 'story-boss-deadline', name: 'THE DEADLINE', title: 'Midnight Crunch Avatar',
    hp: 2600, dmg: 42, atkMs: 1200, range: 240, speed: 190, aggro: 680, leash: 1300,
    gold: 320, xp: 500, size: 92, boss: true, phase2Pct: 0.5,
    phase2Label: 'OVERTIME ENRAGE', phase2Color: 0xff3b3b, color: 0xff3b3b, external: true,
  },
};

registerUnitKinds(STORY_BUGS);

function makeCanvas(scene, key, W, H, draw) {
  if (scene.textures.exists(key)) return;
  const tex = scene.textures.createCanvas(key, W, H);
  if (!tex) return;
  draw(tex.getContext(), W, H);
  tex.refresh();
}

/** Draws the procedural textures Story Mode units use (idempotent, once per page). */
export function ensureStoryTextures(scene) {
  // 3:4 like the bug PNGs (UnitView sizes unregistered-meta sprites as w × 4/3 w).
  makeCanvas(scene, 'story-nest', 96, 128, (ctx, W, H) => {
    const cx = W / 2, base = H - 18;
    const grd = ctx.createRadialGradient(cx, base - 30, 6, cx, base - 20, 52);
    grd.addColorStop(0, '#5b2a6e'); grd.addColorStop(1, '#22102b');
    ctx.fillStyle = grd;
    ctx.beginPath(); ctx.ellipse(cx, base - 22, 44, 34, 0, Math.PI, 0); ctx.lineTo(cx + 44, base); ctx.lineTo(cx - 44, base); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#120818'; ctx.lineWidth = 3; ctx.stroke();
    const cables = ['#ff5e5e', '#39c2ff', '#ffd23f', '#7ed957', '#b084ff'];
    for (let i = 0; i < 9; i++) {
      ctx.strokeStyle = cables[i % cables.length]; ctx.lineWidth = 2.4; ctx.globalAlpha = 0.85;
      ctx.beginPath();
      const a = -Math.PI + (i / 8) * Math.PI;
      ctx.moveTo(cx + Math.cos(a) * 40, base - 6);
      ctx.bezierCurveTo(cx + Math.cos(a) * 10, base - 70 + i * 3, cx - Math.cos(a) * 26, base - 40, cx - Math.cos(a) * 36, base - 4);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    for (const [x, y] of [[cx - 16, base - 30], [cx + 12, base - 36], [cx - 2, base - 16], [cx + 24, base - 14]]) {
      ctx.fillStyle = '#000000'; ctx.beginPath(); ctx.ellipse(x, y, 7, 5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.shadowColor = '#ff3b3b'; ctx.shadowBlur = 8; ctx.fillStyle = '#ff5e5e';
      ctx.beginPath(); ctx.arc(x - 2, y, 1.8, 0, Math.PI * 2); ctx.arc(x + 2.5, y, 1.8, 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 0;
    }
    ctx.fillStyle = '#8a8a8a'; ctx.fillRect(cx + 22, base - 86, 3, 40);
    ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.moveTo(cx + 23.5, base - 100); ctx.lineTo(cx + 38, base - 76); ctx.lineTo(cx + 9, base - 76); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#000'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = '#000'; ctx.font = 'bold 16px Arial'; ctx.textAlign = 'center'; ctx.fillText('!', cx + 23.5, base - 79);
  });

  // Product Manager: violet blazer silhouette, glowing tie, orbiting Kanban priority cards.
  makeCanvas(scene, 'story-boss-pm', 96, 128, (ctx, W, H) => {
    const cx = W / 2, base = H - 14;
    ctx.fillStyle = 'rgba(176,132,255,0.22)';
    ctx.beginPath(); ctx.ellipse(cx, base - 4, 34, 11, 0, 0, Math.PI * 2); ctx.fill();
    // Suit torso
    const coat = ctx.createLinearGradient(cx, 44, cx, base - 8);
    coat.addColorStop(0, '#46266e'); coat.addColorStop(1, '#1d1033');
    ctx.fillStyle = coat;
    ctx.beginPath();
    ctx.moveTo(cx - 26, base - 8); ctx.lineTo(cx - 32, 52); ctx.lineTo(cx - 12, 42);
    ctx.lineTo(cx + 12, 42); ctx.lineTo(cx + 32, 52); ctx.lineTo(cx + 26, base - 8);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#b084ff'; ctx.lineWidth = 2.5; ctx.stroke();
    // Tie
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath(); ctx.moveTo(cx, 46); ctx.lineTo(cx + 6, 58); ctx.lineTo(cx, 88); ctx.lineTo(cx - 6, 58); ctx.closePath(); ctx.fill();
    // Head + visor
    ctx.fillStyle = '#2a1844';
    ctx.beginPath(); ctx.arc(cx, 28, 17, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#d3b8ff'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#b084ff';
    ctx.fillRect(cx - 12, 23, 24, 8);
    // Floating P0 Kanban sticky cards
    const cards = [[10, 44, '#ff5e5e'], [72, 38, '#ffd23f'], [74, 72, '#39c2ff']];
    for (const [x, y, col] of cards) {
      ctx.fillStyle = col; ctx.fillRect(x, y, 14, 16);
      ctx.strokeStyle = '#120818'; ctx.lineWidth = 1.5; ctx.strokeRect(x, y, 14, 16);
      ctx.fillStyle = '#120818'; ctx.fillRect(x + 3, y + 4, 8, 2); ctx.fillRect(x + 3, y + 9, 6, 2);
    }
  });

  // Legacy Boss: COBOL armored server-monolith beetle with green CRT visor & tape horns.
  makeCanvas(scene, 'story-boss-legacy', 96, 128, (ctx, W, H) => {
    const cx = W / 2, base = H - 14;
    ctx.fillStyle = 'rgba(255,152,0,0.24)';
    ctx.beginPath(); ctx.ellipse(cx, base - 4, 38, 12, 0, 0, Math.PI * 2); ctx.fill();
    // Armored server chassis
    const body = ctx.createLinearGradient(cx, 28, cx, base - 10);
    body.addColorStop(0, '#5a3918'); body.addColorStop(1, '#26180a');
    ctx.fillStyle = body;
    const rx = 14, ry = 30, rw = W - 28, rh = base - 38, rr = 12;
    ctx.beginPath();
    ctx.moveTo(rx + rr, ry);
    ctx.lineTo(rx + rw - rr, ry); ctx.quadraticCurveTo(rx + rw, ry, rx + rw, ry + rr);
    ctx.lineTo(rx + rw, ry + rh - rr); ctx.quadraticCurveTo(rx + rw, ry + rh, rx + rw - rr, ry + rh);
    ctx.lineTo(rx + rr, ry + rh); ctx.quadraticCurveTo(rx, ry + rh, rx, ry + rh - rr);
    ctx.lineTo(rx, ry + rr); ctx.quadraticCurveTo(rx, ry, rx + rr, ry);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#ff9800'; ctx.lineWidth = 3; ctx.stroke();
    // Tape reel horns
    ctx.strokeStyle = '#ffb74d'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(24, 24, 10, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(W - 24, 24, 10, 0, Math.PI * 2); ctx.stroke();
    // Green phosphor CRT visor
    ctx.fillStyle = '#091b10'; ctx.fillRect(24, 42, W - 48, 24);
    ctx.strokeStyle = '#7ed957'; ctx.lineWidth = 2; ctx.strokeRect(24, 42, W - 48, 24);
    ctx.fillStyle = '#7ed957'; ctx.font = 'bold 10px Consolas, monospace'; ctx.textAlign = 'center';
    ctx.fillText('COBOL', cx, 58);
    // Server rack vent slats + warning LEDs
    for (let i = 0; i < 3; i++) {
      const y = 76 + i * 11;
      ctx.fillStyle = '#120b04'; ctx.fillRect(24, y, W - 48, 6);
      ctx.fillStyle = i === 1 ? '#ff3b3b' : '#ff9800';
      ctx.fillRect(26, y + 1, 6, 4);
    }
  });

  // THE DEADLINE: crimson obsidian midnight clock-monolith with golden hands at 11:59.
  makeCanvas(scene, 'story-boss-deadline', 96, 128, (ctx, W, H) => {
    const cx = W / 2, base = H - 14;
    ctx.fillStyle = 'rgba(255,59,59,0.28)';
    ctx.beginPath(); ctx.ellipse(cx, base - 4, 40, 12, 0, 0, Math.PI * 2); ctx.fill();
    // Jagged monolith silhouette
    const grd = ctx.createLinearGradient(cx, 12, cx, base - 6);
    grd.addColorStop(0, '#5c1018'); grd.addColorStop(1, '#1c060a');
    ctx.fillStyle = grd;
    ctx.beginPath();
    ctx.moveTo(cx, 10); ctx.lineTo(W - 14, 34); ctx.lineTo(W - 18, base - 8);
    ctx.lineTo(18, base - 8); ctx.lineTo(14, 34); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#ff3b3b'; ctx.lineWidth = 3; ctx.stroke();
    // Glowing midnight clock dial
    const cy = 58, r = 24;
    ctx.fillStyle = '#120408';
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 2.6; ctx.stroke();
    // Clock hands near midnight
    ctx.strokeStyle = '#ff5e5e'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx, cy - 17); ctx.stroke();
    ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx - 8, cy - 12); ctx.stroke();
    // Crimson core eyes below dial
    ctx.fillStyle = '#ff3b3b';
    ctx.fillRect(cx - 14, 92, 28, 6);
  });
}
