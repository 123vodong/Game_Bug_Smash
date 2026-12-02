// Batch3Fx: renderers for EM (arena ring), Cabler (grapple), Viral (ricochet), Clip (step), Ticket (ticket object + useObj) and Aide (attach),
// plus the one-shot style recipes of docs/superpowers/specs/2026-12-01-new-champions-batch3-design.md section 4.
// Unknown styles or malformed messages never throw: MobaFx.handle wraps every call, styles fall back to the generic look.
import { D, clamp } from './mobaGfx.js';
import { LIVE, PROJ, FXK } from './SkillFx.js';

const { sp, gl, TABLES, FBX, rec, recAll, colOf, GROUND } = FXK;
const TAU = Math.PI * 2;
const fin = (...v) => v.every(Number.isFinite);
const now = (f) => f.scene.time.now;

/** Per-scene state read by the HUD, the input layer and ChampionView (created by MobaFx). */
export function makeB3State() {
  return { arenas: new Map(), tickets: new Map(), attach: new Map(), ricochet: new Map(), grapple: new Map() };
}

const feet = (f, id) => {
  const v = f.scene.views?.champs?.get(id);
  if (v) return { x: v.x, y: v.y };
  const p = f.posOf(id);
  return p ? { x: p.x, y: p.y + 46 } : null;
};
const slipId = (oid) => { let h = 0; for (const ch of String(oid)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return 1000 + (h % 9000); };
const zig = (g, ax, ay, bx, by, n, amp, t) => {
  const len = Math.hypot(bx - ax, by - ay) || 1, nx = -(by - ay) / len, ny = (bx - ax) / len;
  g.beginPath(); g.moveTo(ax, ay);
  for (let i = 1; i < n; i++) { const k = i / n, w = Math.sin(i * 1.7 + t) * amp; g.lineTo(ax + (bx - ax) * k + nx * w, ay + (by - ay) * k + ny * w); }
  g.lineTo(bx, by); g.strokePath();
};
const dashedArc = (g, x, y, r, a0, n, frac) => { for (let i = 0; i < n; i++) { const a = a0 + (i / n) * TAU; g.beginPath(); g.arc(x, y, r, a, a + (TAU / n) * frac, false); g.strokePath(); } };

// ───────────────────────── EM: duel ring ─────────────────────────
function startArena(f, m) {
  if (!m.oid || !fin(m.x, m.y, m.r)) return;
  const col = colOf(m.color, 0x4a7bd0), R = clamp(m.r, 60, 700), TH = clamp(m.thick || 40, 10, 90), D0 = Math.max(0, m.delay || 0), ms = Math.max(500, m.ms || 4500);
  const st = f.b3.arenas, t0 = now(f);
  st.set(m.oid, { oid: m.oid, sid: m.sid, tid: m.tid, x: m.x, y: m.y, r: R, delay: D0, ms, start: t0, formAt: t0 + D0, until: t0 + D0 + ms });
  if (st.size > 12) st.delete(st.keys().next().value);
  const e = f._mkLive(`arena:${m.oid}`, m, D0 + ms, false);
  e.fade = 400; e.ids.add(m.oid);
  const g = e.gfx(GROUND + 0.2, true), walls = e.gfx(D.ground + 0.6, false);
  e.upd = () => {
    g.clear(); walls.clear();
    if (!f.onScreen(m.x, m.y, R + 200)) return;
    if (e.t < D0) { // 400 ms telegraph: dashed outline, filling in
      const k = e.t / Math.max(1, D0);
      g.fillStyle(col, 0.04 + 0.1 * k); g.fillCircle(m.x, m.y, R);
      g.lineStyle(4, col, 0.35 + 0.6 * k); dashedArc(g, m.x, m.y, R, e.t / 700, 36, 0.55);
      return;
    }
    const rise = Math.min(1, (e.t - D0) / 300), th = TH * rise, left = e.ms - e.t, warn = left < 700 ? 0.55 + 0.45 * Math.sin(e.t / 60) : 1;
    g.fillStyle(col, 0.06 * e.vis); g.fillCircle(m.x, m.y, R);
    g.lineStyle(th, col, 0.3 * e.vis * warn); g.strokeCircle(m.x, m.y, R);
    g.lineStyle(3, 0xffffff, 0.85 * rise * e.vis * warn); g.strokeCircle(m.x, m.y, R + th / 2); g.strokeCircle(m.x, m.y, R - th / 2);
    // glass panels rising from the ring line (conference-room walls)
    walls.fillStyle(0xcfefff, 0.22 * e.vis * warn);
    for (let i = 0; i < 32; i++) { const a = (i / 32) * TAU, px = m.x + Math.cos(a) * R, py = m.y + Math.sin(a) * R, h = 26 * rise; walls.fillRect(px - 7, py - h, 14, h); }
    walls.lineStyle(2, 0xffffff, 0.5 * e.vis); walls.strokeRect(m.x - 18, m.y - 8, 36, 16); // the small desk in the centre
  };
  e.end = () => { const A = st.get(m.oid); if (A) A.until = Math.min(A.until, now(f)); };
}
function arenaPulse(f, m) {
  const p = f.posOf(m.tid);
  if (!p) return;
  gl(f, '?', p.x, p.y - 70, { size: 34, bold: true, color: '#ffd23f', life: 800, dy: -34 });
  sp(f, 'circle_03', p.x, p.y + 40, { size: 30, size1: 120, life: 400, tint: 0x4a7bd0, depth: GROUND });
}
function arenaEnd(f, m) {
  const A = f.b3.arenas.get(m.oid);
  f._endLive(`arena:${m.oid}`, false);
  if (!A) return;
  A.until = now(f);
  const col = 0x9fd8ff;
  if (m.why === 'whiff') { gl(f, 'NO SHOW', A.x, A.y - 40, { size: 20, bold: true, color: '#cfe3ff', life: 1000, dy: -24 }); return; }
  if (!f.onScreen(A.x, A.y, A.r + 200)) return;
  const n = f.low ? 10 : 22; // shards fly outward
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU; sp(f, 'star_04', A.x + Math.cos(a) * A.r, A.y + Math.sin(a) * A.r, { size: 34, size1: 8, dx: Math.cos(a) * 90, dy: Math.sin(a) * 90 + 30, life: 520, tint: col, spin: 3 }); }
  sp(f, 'circle_03', A.x, A.y, { size: A.r, size1: A.r * 2.2, life: 450, tint: col, depth: GROUND });
  if (m.why === 'low_hp') gl(f, 'EM called in sick', A.x, A.y - 60, { size: 16, bold: true, color: '#ffb0b0', life: 1300, dy: -26 });
}

// ───────────────────────── Cabler: grapple ─────────────────────────
function grapple(f, m) {
  if (!m.sid || !fin(m.x0, m.y0, m.ax, m.ay)) return;
  const col = colOf(m.color, 0xf2a900), champ = m.mode === 'champ';
  const hookMs = Math.max(120, Math.hypot(m.ax - m.x0, m.ay - m.y0) / 2.4), total = hookMs + Math.max(100, m.swingMs || 500) + 700;
  f.b3.grapple.set(m.sid, { n: m.n || 1, until: now(f) + total });
  const e = f._mkLive(`grapple:${m.sid}`, m, total, false);
  e.fade = 260;
  const g = e.gfx(D.fxTop - 0.4, true);
  let acc = 0;
  e.upd = (dt) => {
    g.clear();
    const a = f.posOf(m.sid);
    const tp = champ && m.tid ? f.posOf(m.tid) : null, end = tp ? { x: tp.x, y: tp.y } : { x: m.ax, y: m.ay - (champ ? 46 : 0) };
    if (!a || !f.onScreen(end.x, end.y, 1200)) return;
    const hk = Math.min(1, e.t / hookMs), px = a.x + (end.x - a.x) * hk, py = a.y + (end.y - a.y) * hk;
    const sag = (1 - hk) * 26 * Math.sin(hk * Math.PI), taut = hk >= 1;
    g.lineStyle(taut ? 5 : 3, col, 0.9 * e.vis); zig(g, a.x, a.y, px, py + sag, taut ? 12 : 6, taut ? 2 : 6, e.t / 90);
    if (taut) {
      g.lineStyle(1.5, 0xffffff, 0.9 * e.vis); zig(g, a.x, a.y, px, py, 12, 3, e.t / 60);
      acc += dt;
      if (acc > (f.low ? 0.2 : 0.07)) { acc = 0; const t = Math.random(); f.part(a.x + (end.x - a.x) * t, a.y + (end.y - a.y) * t, { tex: 'vfx-spark_05', tint: champ ? 0x7ec8ff : 0xffd23f, add: true, s0: 34, s1: 4, a0: 0.9, life: 0.2, depth: D.fxTop }); }
    }
    g.fillStyle(0xcfd8dc, e.vis); g.fillCircle(px, py, 6); // claw head
    if (!champ && fin(m.x1, m.y1) && e.t < hookMs + (m.swingMs || 500)) { g.lineStyle(2, col, 0.6 * e.vis); dashedArc(g, m.x1, m.y1, 24, e.t / 500, 10, 0.5); } // landing marker
  };
  e.end = () => { if (champ && fin(m.x1, m.y1)) { sp(f, 'star_09', m.x1, m.y1 - 40, { size: 30, size1: 190, life: 340, tint: 0x6cc8ff }); sp(f, 'spark_05', m.x1, m.y1 - 40, { size: 200, life: 300, tint: 0xffffff, rot: 0.6 }); } };
}
function grappleMiss(f, m) {
  const a = f.posOf(m.sid);
  if (!a || !fin(m.x, m.y)) return;
  const g = f.scene.add.graphics().setDepth(D.fxTop).setBlendMode(1);
  g.lineStyle(4, 0xf2a900, 0.9); g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(m.x, m.y - 20); g.strokePath();
  f.scene.tweens.add({ targets: g, alpha: 0, y: 24, duration: 380, onComplete: () => g.destroy() });
  gl(f, 'miss', m.x, m.y - 30, { size: 14, color: '#f2a900', bold: true, life: 600, dy: -14 });
}

// ───────────────────────── Viral: ricochet ─────────────────────────
function ricochet(f, m) {
  if (!m.sid) return;
  const col = colOf(m.color, 0xff4f8b), t0 = now(f);
  f.b3.ricochet.set(m.sid, { n: 0, start: t0, ms: m.ms || 2200 });
  const e = f._mkLive(`ricochet:${m.sid}`, m, (m.ms || 2200) + 600, false);
  e.hops = [];
  const g = e.gfx(D.fxTop - 0.3, true), ghostImg = f.scene.textures.exists('stick-idle') ? e.add(f.scene.add.image(0, 0, 'stick-idle').setOrigin(0.5, 0.85).setDisplaySize(78, 100).setTint(col).setDepth(D.fx)) : null;
  const phone = e.add(f.scene.add.text(0, 0, '📱', { fontSize: '22px' }).setOrigin(0.5).setDepth(D.fxTop));
  e.upd = () => {
    g.clear();
    const p = feet(f, m.sid);
    if (p) {
      const bob = Math.sin(e.t / 220) * 3;
      ghostImg?.setPosition(p.x, p.y + bob).setAlpha(0.22 * e.vis); // faded ghost outline: Viral is offline
      phone.setPosition(p.x + 26, p.y - 70 + bob).setAlpha(0.9 * e.vis);
    }
    for (const h of e.hops) {
      const el = e.t - h.t, k = Math.min(1, el / h.ms), fade = el > h.ms ? Math.max(0, 1 - (el - h.ms) / 450) : 1;
      if (fade <= 0) continue;
      g.lineStyle(5, col, 0.55 * fade); g.lineBetween(h.x0, h.y0, h.x0 + (h.x1 - h.x0) * k, h.y0 + (h.y1 - h.y0) * k);
      g.lineStyle(1.5, 0xffffff, 0.9 * fade); g.lineBetween(h.x0, h.y0, h.x0 + (h.x1 - h.x0) * k, h.y0 + (h.y1 - h.y0) * k);
      if (k < 1) { g.fillStyle(0xffffff, 0.95); g.fillCircle(h.x0 + (h.x1 - h.x0) * k, h.y0 + (h.y1 - h.y0) * k, 9); g.fillStyle(col, 1); g.fillCircle(h.x0 + (h.x1 - h.x0) * k, h.y0 + (h.y1 - h.y0) * k, 6); }
    }
  };
  gl(f, '📱', f.posOf(m.sid)?.x ?? 0, (f.posOf(m.sid)?.y ?? 0) - 90, { size: 26, life: 700, dy: -20 });
}
function ricochetHop(f, m) {
  const e = f.live.get(`ricochet:${m.sid}`), ms = m.ms > 0 ? m.ms : 260;
  const r = f.b3.ricochet.get(m.sid);
  if (r) r.n = Math.max(r.n, m.n | 0);
  if (!fin(m.x0, m.y0, m.x1, m.y1)) return;
  if (e?.hops) { e.hops.push({ x0: m.x0, y0: m.y0 - 40, x1: m.x1, y1: m.y1 - 40, ms, t: e.t }); if (e.hops.length > 8) e.hops.shift(); }
  const col = colOf(m.color, 0xff4f8b);
  gl(f, `+${m.n || 1}k`, m.x1, m.y1 - 80, { size: 18 + Math.min(10, (m.n || 1) * 2), bold: true, color: '#ffffff', stroke: '#ff4f8b', life: 800, delay: ms, dy: -36 });
  sp(f, 'star_06', m.x1, m.y1 - 40, { size: 20, size1: 120, life: 320, delay: ms, tint: col });
  gl(f, '🔔', m.x0, m.y0 - 50, { size: 22, life: ms + 100, dx: m.x1 - m.x0, dy: m.y1 - m.y0, ease: 'Linear' });
}
function ricochetEnd(f, m) {
  const p = feet(f, m.sid);
  f._endLive(`ricochet:${m.sid}`, false);
  f.b3.ricochet.delete(m.sid);
  if (!p) return;
  sp(f, 'circle_03', p.x, p.y, { size: 40, size1: 150, life: 420, tint: 0xff4f8b, depth: GROUND });
  if (m.why === 'no_target') gl(f, 'no more shares', p.x, p.y - 100, { size: 14, color: '#ffb0d0', bold: true, life: 900, dy: -18 });
  else if (m.why === 'blocked') gl(f, 'BLOCKED', p.x, p.y - 100, { size: 16, color: '#9fdcff', bold: true, life: 900, dy: -18 });
}

// ───────────────────────── Clip: step ─────────────────────────
function step(f, m) {
  if (!fin(m.x0, m.y0, m.x1, m.y1) || !f.onScreen(m.x0, m.y0, 200)) return;
  const live = !!f.scene.views?.champs?.get(m.sid)?._kit?.live, ang = Math.atan2(m.y1 - m.y0, m.x1 - m.x0);
  const n = (live ? 2 : 1) * (f.low ? 1 : 2);
  for (let i = 0; i < n; i++) sp(f, 'smoke_07', m.x0, m.y0 + 4, { size: 24, size1: 58, life: 300, delay: i * 30, tint: 0xcfcfcf, a0: 0.45, add: false, depth: GROUND });
  sp(f, 'trace_06', (m.x0 + m.x1) / 2, (m.y0 + m.y1) / 2, { size: Math.max(40, Math.hypot(m.x1 - m.x0, m.y1 - m.y0) * 1.4), sx: 0.12, rot: ang, life: 220, tint: live ? 0xff4d4d : 0xffd0b0, a0: 0.8, depth: GROUND });
  if (live) sp(f, 'trace_06', (m.x0 + m.x1) / 2, (m.y0 + m.y1) / 2 + 8, { size: 90, sx: 0.1, rot: ang, life: 260, tint: 0xff4d4d, a0: 0.6, depth: GROUND });
}

// ───────────────────────── Ticket: object + use ─────────────────────────
LIVE.ticket = (f, m, e) => {
  e.kind = 'ticket'; e.fade = 400;
  const enemy = !!m.team && m.team !== f.scene.myTeam, col = enemy ? 0xff6b6b : colOf(m.color, 0x4fc3f7), r = clamp(m.r || 70, 30, 160), id = `#${slipId(m.oid)}`;
  f.b3.tickets.set(m.oid, { oid: m.oid, sid: m.sid, team: m.team, x: m.x, y: m.y, r, useRange: m.useRange || 1500, start: now(f), until: now(f) + (m.ms || 9000) });
  if (f.b3.tickets.size > 12) f.b3.tickets.delete(f.b3.tickets.keys().next().value);
  const g = e.gfx(D.ground + 0.5, true);
  const slip = e.add(f.scene.add.graphics().setDepth(D.fxTop - 1));
  slip.fillStyle(0xffffff, 1); slip.lineStyle(2, 0x1a1a1a, 1);
  slip.beginPath(); slip.moveTo(-17, -56); slip.lineTo(17, -56); slip.lineTo(17, 0); for (let i = 0; i < 5; i++) { slip.lineTo(17 - i * 7 - 3.5, -5); slip.lineTo(17 - i * 7 - 7, 0); } slip.lineTo(-17, 0); slip.closePath(); slip.fillPath(); slip.strokePath();
  slip.fillStyle(col, 1); slip.fillRect(-17, -56, 34, 12);
  slip.fillStyle(0x9aa7b4, 1); for (let y = -38; y < -10; y += 7) slip.fillRect(-12, y, 24, 2);
  const label = e.add(f.scene.add.text(0, -50, id, { fontFamily: 'Arial', fontSize: '10px', fontStyle: 'bold', color: '#ffffff' }).setOrigin(0.5).setDepth(D.fxTop));
  const hint = e.add(f.scene.add.text(0, -74, enemy ? 'step on it' : 'click me', { fontFamily: 'Arial', fontSize: '12px', fontStyle: 'bold', color: enemy ? '#ffb0b0' : '#bfefff', stroke: '#000', strokeThickness: 3 }).setOrigin(0.5).setDepth(D.fxTop));
  e.upd = () => {
    const armed = e.t > 300, bob = Math.sin(e.t / 300) * 3, left = e.ms - e.t, blink = left < 1500 ? 0.5 + 0.5 * Math.sin(e.t / 80) : 1;
    slip.setPosition(m.x, m.y + bob).setAlpha(e.vis * blink); label.setPosition(m.x, m.y - 50 + bob).setAlpha(e.vis * blink); hint.setPosition(m.x, m.y - 74 + bob).setAlpha(e.vis * (armed ? 1 : 0.3));
    g.clear();
    g.lineStyle(3, col, 0.6 * e.vis); dashedArc(g, m.x, m.y, r, e.t / 900, 20, 0.5);
    if (!enemy) { const k = (e.t % 1200) / 1200; g.lineStyle(3, col, (1 - k) * 0.9 * e.vis); g.strokeCircle(m.x, m.y, r * (0.6 + 1.2 * k)); } // pulsing "click me" ring for allies
  };
  e.end = () => sp(f, 'star_04', m.x, m.y - 30, { size: 30, size1: 100, life: 300, tint: col });
};
function ticketUse(f, m) {
  const key = `ticketUse:${m.id}`, p = f.posOf(m.id), T = f.b3.tickets.get(m.oid), tx = fin(m.x1) ? m.x1 : T?.x, ty = fin(m.y1) ? m.y1 : T?.y;
  if (m.stage === 'wind' && p && fin(tx, ty)) {
    const ms = m.ms > 0 ? m.ms : 700, e = f._mkLive(key, m, ms, false);
    const g = e.gfx(D.fxTop - 0.5, true);
    e.upd = () => {
      g.clear();
      const a = f.posOf(m.id), k = e.t / ms;
      if (!a) return;
      g.lineStyle(3, 0x4fc3f7, 0.8 * e.vis); dashedArc(g, a.x, a.y + 46, 36 + 14 * (1 - k), e.t / 200, 14, 0.5);
      g.lineStyle(2, 0xbfefff, 0.5 * e.vis); g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(a.x + (tx - a.x) * k, a.y + (ty - 20 - a.y) * k); g.strokePath(); // tether fills toward the ticket
    };
  } else if (m.stage === 'go' && fin(m.x0, m.y0, tx, ty)) {
    f._endLive(key, true);
    const ang = Math.atan2(ty - m.y0, tx - m.x0), len = Math.hypot(tx - m.x0, ty - m.y0);
    sp(f, 'trace_06', (m.x0 + tx) / 2, (m.y0 + ty) / 2 - 40, { size: len, sx: 0.1, rot: ang, life: Math.max(300, m.ms || 400), tint: 0x4fc3f7, a0: 0.8 });
    for (let i = 0; i < 4; i++) sp(f, 'star_04', m.x0, m.y0 - 40, { size: 30, size1: 8, dx: tx - m.x0, dy: ty - m.y0, life: Math.max(240, m.ms || 400) * (0.5 + i * 0.15), tint: 0xbfefff });
    sp(f, 'circle_03', tx, ty, { size: 30, size1: 150, life: Math.max(300, m.ms || 400), delay: 100, tint: 0x4fc3f7, depth: GROUND });
  } else if (m.stage === 'closed') {
    if (T) gl(f, 'CLOSED', T.x, T.y - 70, { size: 16, bold: true, color: '#ff8a8a', life: 1000, dy: -20 });
    f._endLive(`obj:${m.oid}`, false);
  } else if (m.stage === 'cancel') {
    f._endLive(key, true);
    if (p) { sp(f, 'circle_03', p.x, p.y + 46, { size: 30, size1: 120, life: 360, tint: 0xff6b6b, depth: GROUND }); gl(f, '✖', p.x, p.y - 60, { size: 22, color: '#ff6b6b', life: 600, dy: -16 }); }
  }
}

// ───────────────────────── Aide: attach ─────────────────────────
function attach(f, m) {
  if (!m.sid || !m.id) return;
  const col = colOf(m.color, 0xb39ddb), ms = m.ms > 0 ? m.ms : 3500;
  f.b3.attach.set(m.sid, { hostId: m.id, start: now(f), ms });
  const e = f._mkLive(`attach:${m.sid}`, m, ms + 300, false);
  const g = e.gfx(D.ground + 0.7, true);
  e.upd = () => {
    g.clear();
    const h = feet(f, m.id);
    if (!h || !f.onScreen(h.x, h.y, 200)) return;
    const left = Math.max(0, 1 - e.t / ms);
    g.lineStyle(4, col, 0.85 * e.vis); g.strokeEllipse(h.x, h.y + 2, 96, 34);
    g.lineStyle(3, 0xffffff, 0.6 * e.vis); g.beginPath(); g.arc(h.x, h.y + 2, 52, -Math.PI / 2, -Math.PI / 2 + left * TAU, false); g.strokePath();
  };
}
function attachEnd(f, m) {
  const A = f.b3.attach.get(m.sid), h = feet(f, m.id || A?.hostId);
  f._endLive(`attach:${m.sid}`, false);
  f.b3.attach.delete(m.sid);
  if (!h) return;
  gl(f, '📅', h.x, h.y - 100, { size: 30, life: 700, dy: -20, spin: 0.4 }); // calendar page flip
  sp(f, 'circle_03', h.x, h.y, { size: 40, size1: 130, life: 400, tint: 0xb39ddb, depth: GROUND });
  if (m.why === 'host_cc') gl(f, 'ejected!', h.x, h.y - 128, { size: 14, bold: true, color: '#d1c4e9', life: 900, dy: -14 });
}

const HANDLERS = { arena: startArena, arenaPulse: arenaPulse, arenaEnd, grapple, grappleMiss, grappleEnd: (f, m) => f._endLive(`grapple:${m.sid}`, false), ricochet, ricochetHop, ricochetEnd, step, ticketUse, attach, attachEnd };
/** MobaFx default-branch hook: true when `m.k` is a batch 3 kind. */
export function handleB3(f, m) {
  const fn = HANDLERS[m.k];
  if (!fn) return false;
  fn(f, m);
  return true;
}

// ───────────────────────── style recipes (section 4) ─────────────────────────
/** A generic stamp: ground ring, optional sprites, a glyph and a caption at (x, y). */
const stamp = ({ glyph, text, tint = 0xffffff, ring = 'circle_03', spr, n = 0, up = 60, color = '#ffffff' }) => (f, c) => {
  const x = c.x ?? c.x1, y = c.y ?? c.y1;
  if (!fin(x, y)) return;
  const R = clamp(c.r || 100, 60, 400);
  sp(f, ring, x, y, { size: R * 0.5, size1: R * 2, life: 520, tint, a0: 0.8, depth: GROUND });
  for (let i = 0; i < (spr ? (f.low ? Math.ceil(n / 2) : n) : 0); i++) { const a = (i / n) * TAU; sp(f, spr, x, y - 30, { size: 26, size1: 8, dx: Math.cos(a) * R * 0.7, dy: Math.sin(a) * R * 0.5 - 20, life: 520, tint, spin: 2 }); }
  if (glyph) gl(f, glyph, x, y - up, { size: 34, life: 900, dy: -30 });
  if (text) gl(f, text, x, y - up - 28, { size: 14, color, bold: true, life: 900, dy: -16 });
};
const muzzle = (glyph, text, tint) => (f, { x, y, dx = 1, dy = 0 }) => {
  sp(f, 'muzzle_01', x + dx * 30, y + dy * 30 - 40, { size: 100, rot: Math.atan2(dy, dx) + Math.PI / 2, life: 200, tint });
  if (glyph) gl(f, glyph, x + dx * 40, y + dy * 40 - 60, { size: 26, life: 500, dy: -14 });
  if (text) gl(f, text, x + dx * 40, y + dy * 40 - 86, { size: 12, color: '#ffffff', bold: true, life: 600, dy: -10 });
};
const head = (o) => ({ head: 'window_01', core: 'star_04', w: 1, h: 1, ...o });

// projectiles: heads (PROJ) + muzzle flashes (proj table)
Object.assign(PROJ, {
  actionItem: head({ head: 'window_01', core: 'star_04', w: 1.1, h: 1.1, spin: 2 }),
  zipTie: head({ head: 'trace_03', core: 'flare_01', w: 0.6, h: 2.2, orient: true }),
  hotTakeCharge: head({ head: 'flame_05', core: 'fire_01', w: 1.6, h: 1.6, orient: true }),
  coldOpen: head({ head: 'trace_07', core: 'flare_01', w: 0.5, h: 3, orient: true }),
  escalateHook: { ...PROJ.hook },
  oooReply: head({ head: 'window_03', core: 'star_09', w: 1.3, h: 1, spin: 4 }),
});
rec('proj', 'actionItem', muzzle('📝', '', 0xffe066));
rec('proj', 'zipTie', muzzle('', '', 0xffffff));
rec('proj', 'hotTakeCharge', (f, c) => { // muzzle flash grows with the charge-scaled range (base 780, full charge ~1010)
  muzzle('🔥', 'hot take', 0xff7a1a)(f, c);
  if (fin(c.x, c.y) && (c.range || 0) > 800) sp(f, 'flare_01', c.x, c.y - 40, { size: 60, size1: 200, life: 260, tint: 0xff7a1a });
});
rec('proj', 'coldOpen', muzzle('🎬', '', 0xffffff));
rec('proj', 'escalateHook', muzzle('🎧', 'ESCALATED', 0x4fc3f7));
rec('proj', 'oooReply', muzzle('✉', 'Out of Office', 0xb39ddb));

// self / allies / ring styles shared by circle, zone and buff
recAll('pepTalk', stamp({ glyph: '📣', text: '👍', tint: 0x4a7bd0, spr: 'star_08', n: 6 }));
recAll('staticShock', stamp({ glyph: '⚡', tint: 0xffd23f, ring: 'spark_05', spr: 'spark_06', n: 8, up: 40 }));
recAll('remoteSession', stamp({ glyph: '📖', text: 'KB', tint: 0x4fc3f7, spr: 'window_01', n: 5, color: '#a8e0ff' })); // tether beam itself is the live `tether` fx
recAll('coffeeRun', stamp({ glyph: '☕', tint: 0xc8864a, spr: 'smoke_07', n: 4 }));
recAll('clearSchedule', stamp({ glyph: '📅', text: 'Blocked', tint: 0xb39ddb, spr: 'window_01', n: 8, color: '#d1c4e9' }));
recAll('majorIncident', stamp({ glyph: '🚨', text: 'P1', tint: 0xff3b3b, ring: 'circle_05', spr: 'trace_03', n: 8, color: '#ff8a8a' }));
recAll('raiseTicket', stamp({ glyph: '🎫', text: '#4821', tint: 0x4fc3f7, up: 70 }));
recAll('oneOnOneRing', stamp({ glyph: '🧑‍💼', tint: 0x4a7bd0 }));
recAll('plusOne', stamp({ glyph: '➕', tint: 0xb39ddb }));
recAll('grappleLine', stamp({ glyph: '🪝', tint: 0xf2a900 }));
recAll('liveWire', stamp({ glyph: '⚡', tint: 0x6cc8ff, ring: 'spark_05' }));
recAll('goingViral', stamp({ glyph: '📱', text: '+1k', tint: 0xff4f8b, color: '#ffb0d0' }));
recAll('ringLightPet', (f, c) => { // fallback cast flash; the pet halo + aura ring are the live `summon` fx
  const x = c.x, y = c.y;
  if (!fin(x, y)) return;
  sp(f, 'circle_03', x, y - 120, { size: 90, size1: 110, life: 700, tint: 0xffffff, a0: 0.9, depth: D.fxTop });
  sp(f, 'star_09', x + 26, y - 70, { size: 20, size1: 130, life: 260, tint: 0xffffff });
  gl(f, '📸', x + 30, y - 80, { size: 22, life: 500, dy: -10 });
});
recAll('goLive', (f, c) => { // red LIVE badge with hearts
  const x = c.x, y = c.y;
  if (!fin(x, y)) return;
  gl(f, 'LIVE', x, y - 130, { size: 18, bold: true, color: '#ffffff', stroke: '#d63031', thick: 6, life: 1400, dy: -12 });
  for (let i = 0; i < (f.low ? 3 : 6); i++) gl(f, '♥', x + 30, y - 70, { size: 18, color: '#ff4d6d', life: 900, delay: i * 120, dx: 20 + i * 8, dy: -60 - i * 6 });
  sp(f, 'circle_03', x, y, { size: 40, size1: 150, life: 450, tint: 0xff3b3b, depth: GROUND });
});

// blink / tgt / area styles
rec('blink', 'jumpCut', (f, { x0, y0, x1, y1 }) => { // film strip frames at both ends
  for (const [x, y] of [[x0, y0], [x1, y1]]) { if (!fin(x, y)) continue; sp(f, 'window_03', x, y - 40, { size: 70, size1: 40, life: 420, tint: 0xffffff, a0: 0.8 }); gl(f, '🎞', x, y - 80, { size: 22, life: 500, dy: -10 }); }
  if (fin(x0, y0, x1, y1)) sp(f, 'trace_06', (x0 + x1) / 2, (y0 + y1) / 2 - 40, { size: Math.hypot(x1 - x0, y1 - y0), sx: 0.1, rot: Math.atan2(y1 - y0, x1 - x0), life: 240, tint: 0xff6b35 });
});
rec('tgt', 'hashtag', (f, { x1, y1 }) => { gl(f, '#', x1, y1 - 100, { size: 40, bold: true, color: '#ff4f8b', life: 1200, s0: 0.4, s1: 1.2, dy: -8 }); sp(f, 'circle_03', x1, y1, { size: 30, size1: 110, life: 380, tint: 0xff4f8b, depth: GROUND }); });
rec('tgt', 'goingViral', (f, { x0, y0, x1, y1 }) => { if (fin(x0, y0, x1, y1)) { gl(f, '🔔', x0, y0 - 60, { size: 26, life: 300, dx: x1 - x0, dy: y1 - y0, ease: 'Linear' }); gl(f, '+1k', x1, y1 - 100, { size: 18, bold: true, color: '#ffffff', stroke: '#ff4f8b', life: 800, delay: 300, dy: -30 }); } });
rec('tgt', 'liveWire', (f, { x1, y1 }) => { sp(f, 'spark_05', x1, y1 - 40, { size: 220, life: 300, tint: 0x6cc8ff, rot: 0.5 }); sp(f, 'star_09', x1, y1 - 40, { size: 30, size1: 180, life: 340, tint: 0x6cc8ff }); });
rec('area', 'reviewCharge', (f, { x, y, a, len, w }) => { // clipboard slams down at the charge-scaled len / w, red N/A stamp
  if (!fin(x, y, a, len)) return;
  const ex = x + Math.cos(a) * len * 0.6, ey = y + Math.sin(a) * len * 0.6;
  sp(f, 'window_01', ex, ey, { size: Math.min(220, w || 110) * 1.4, size1: Math.min(220, w || 110), life: 260, delay: 250, tint: 0xffffff, a0: 0.8, depth: GROUND });
  gl(f, 'N/A', ex, ey - 20, { size: 26, bold: true, color: '#ff4d4d', life: 900, delay: 250, s0: 1.8, s1: 1, rot: -0.2, dy: -8 });
  gl(f, '📋', ex, ey - 60, { size: 30, life: 700, delay: 200 });
});
rec('area', 'clickbait', (f, { x, y, a, len, ang }) => { // thumbnails fan out in a cone
  if (!fin(x, y, a, len)) return;
  const half = (ang > 6.4 ? (ang * Math.PI) / 180 : ang || 1.2) / 2;
  for (let i = 0; i < (f.low ? 3 : 5); i++) { const an = a - half + (half * 2 * i) / 4; sp(f, 'window_01', x, y - 30, { size: 40, size1: 60, dx: Math.cos(an) * len * 0.85, dy: Math.sin(an) * len * 0.85, life: 350, delay: 200, tint: 0xff4f8b, rot: an }); }
  gl(f, '▶', x + Math.cos(a) * len * 0.5, y + Math.sin(a) * len * 0.5 - 30, { size: 26, color: '#ff3b3b', life: 600, delay: 200 });
});
void TABLES; void FBX;
