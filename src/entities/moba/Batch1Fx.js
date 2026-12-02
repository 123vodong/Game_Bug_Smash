// Batch1Fx — styles and one-shot fx for roster-expansion batch 1 (Lex, Closer, Growth, Wire, Indie, Mod).
// Registers into SkillFx's style tables through FXK; MobaFx.handle forwards unknown fx kinds to handleB1.
// Every function tolerates missing fields; unknown styles still fall back to the generic MobaFx look.
import { FXK, PROJ, CCFX, LIVE } from './SkillFx.js';
import { D, clamp } from './mobaGfx.js';

const { sp, gl, fb, fbx, N, TABLES, FBX, colOf, champOf, rnd, ang, TAU, GROUND, G, lineSteps, sector, teleG, toRad, alongAt } = FXK;

/** Register one style for several fx kinds; fn gets normalised {x,y,x0,y0,x1,y1,r,delay,ms,a,len,...}. */
function reg(name, kinds, fn, layer) {
  for (const k of kinds) {
    TABLES[k][name] = fn;
    if (layer) FBX[k][name] = layer; else if (FBX[k]) delete FBX[k][name];
  }
}
const SELF = ['circle', 'zone', 'buff'];
const ptOf = (c) => ({ x: c.x ?? c.x1 ?? 0, y: c.y ?? c.y1 ?? 0 });

// ───────────────────────── Lex ─────────────────────────
reg('crossExam', ['area', 'circle', 'buff'], (f, c) => {
  const a = c.a ?? 0, len = c.len ?? c.r ?? 300, w = toRad(c.ang, 1.75), d = c.delay || 0;
  if (c.a !== undefined) teleG(f, d, 0xd4af37, [[c.x, c.y], ...Array.from({ length: 10 }, (_, i) => { const t = a - w / 2 + (w * i) / 9; return [c.x + Math.cos(t) * len, c.y + Math.sin(t) * len]; })]);
  ['slash_01', 'scratch_01', 'slash_01'].forEach((tx, i) => {
    const t = a + (i - 1) * w * 0.3, [px, py] = alongAt(c.x, c.y, t, len * 0.5);
    sp(f, tx, px, py, { size: len * 0.8, rot: t, life: 260, delay: d + i * 60, tint: i === 1 ? 0xff4d4d : 0xfff0b0 });
  });
  for (let i = 0; i < N(f, 4); i++) { const t = a + (i / 3 - 0.5) * w, [px, py] = alongAt(c.x, c.y, t, len * 0.4); sp(f, 'window_03', px, py, { size: 30, size1: 20, dx: Math.cos(t) * len * 0.5, dy: Math.sin(t) * len * 0.5 - 20, spin: rnd(-4, 4), life: 520, delay: d + 120 + i * 40, tint: 0xffffff }); }
  for (let i = 0; i < N(f, 5); i++) { const [px, py] = alongAt(c.x, c.y, a + rnd(-w / 2, w / 2), len * rnd(0.5, 0.95)); sp(f, 'circle_05', px, py, { size: 12, size1: 8, dy: 40, life: 520, delay: d + 200, tint: 0xd01f2a, add: false, a0: 0.9 }); }
});
reg('exhibitPin', SELF, (f, c) => { // fallback look for Exhibit A: an evidence sheet is stamped onto the floor
  const { x, y } = ptOf(c);
  sp(f, 'window_03', x, y - 90, { size: 60, size1: 40, dy: 90, life: 260, tint: 0xffffff, ease: 'Quad.easeIn' });
  sp(f, 'circle_02', x, y, { size: 30, size1: 150, spin: Math.PI, life: 600, delay: 240, tint: 0xd4af37, depth: GROUND });
  gl(f, 'A', x, y - 110, { size: 26, bold: true, color: '#ffe08a', dy: -20, life: 700, delay: 240 });
});
reg('subpoena', ['dash', 'tgt'], (f, c) => {
  const { x0, y0, x1, y1 } = c, a = ang(x0, y0, x1, y1), len = Math.hypot(x1 - x0, y1 - y0);
  sp(f, 'trace_04', (x0 + x1) / 2, (y0 + y1) / 2 - 30, { size: len, sx: 0.2, rot: a - Math.PI / 2, life: 360, tint: 0xf3dc8a });
  lineSteps(x0, y0, x1, y1, N(f, 4), (x, y, k) => sp(f, 'window_03', x, y - 40, { size: 26, size1: 14, spin: 3, life: 380, delay: k * 140, tint: 0xffffff }));
  sp(f, 'star_06', x1, y1 - 30, { size: 30, size1: 140, spin: 1, life: 420, delay: 120, tint: 0xd4af37 });
});
reg('closingArg', ['tgt', 'circle', 'buff'], (f, c) => {
  const { x, y } = ptOf(c);
  sp(f, 'magic_03', x, y - 40, { size: 260, size1: 70, spin: 1, life: 300, tint: 0xff5a5a, ease: 'Quad.easeIn' });
  sp(f, 'window_04', x, y - 70, { size: 130, size1: 60, life: 260, delay: 280, tint: 0xffe08a });
  fbx(f, 'vfBlood', x, y - 40, { size: 220, life: 650, delay: 300 }); fbx(f, 'bloodSlash', x, y - 40, { size: 220, life: 450, delay: 300 });
  for (let i = 0; i < N(f, 5); i++) sp(f, 'window_03', x + rnd(-40, 40), y - 150, { size: 26, size1: 16, dx: rnd(-90, 90), dy: 130 + rnd(0, 40), spin: rnd(-5, 5), life: 520, delay: 300 + i * 30, tint: 0xfff0b0 }); // exhibit pages rain down
});

// ───────────────────────── Closer ─────────────────────────
reg('lungeChain', ['dash'], (f, c) => {
  const { x0, y0, x1, y1 } = c, a = ang(x0, y0, x1, y1), len = Math.hypot(x1 - x0, y1 - y0), step = clamp(Number(c.step) || 1, 1, 3), mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
  if (step === 1) sp(f, 'trace_04', mx, my - 30, { size: len, sx: 0.25, rot: a - Math.PI / 2, life: 380, tint: 0x35e0c0 });
  else if (step === 2) { sp(f, 'trace_07', mx, my - 30, { size: len, sx: 0.12, rot: a - Math.PI / 2, life: 300, tint: 0xffffff }); fbx(f, 'vfHyperspeed', mx, my - 30, { size: len * 0.9, rot: a, life: 450, tint: 0x35e0c0 }); }
  else { FXK.fbx(f, 'impactAir', x1, y1 - 20, { size: 240, life: 500 }); for (let i = 0; i < N(f, 4); i++) sp(f, 'star_04', x1, y1 - 40, { size: 20, size1: 40, dx: rnd(-80, 80), dy: rnd(-90, -20), spin: rnd(-6, 6), life: 600, tint: 0xffe066 }); }
  gl(f, String(step), x0, y0 - 100, { size: 26, bold: true, color: '#35e0c0', dy: -30, life: 600 });
});
reg('leadSpend', SELF, (f, c) => { // leads are cashed in: coins fly up, the buff ghost trails off
  const { x, y } = ptOf(c);
  for (let i = 0; i < N(f, 8); i++) gl(f, '$', x + rnd(-30, 30), y - 30, { size: 20, bold: true, color: '#ffd23f', dy: -rnd(70, 150), life: 700, delay: i * 50 });
  sp(f, 'circle_03', x, y, { size: 40, size1: 170, life: 460, tint: 0xffa43a, depth: GROUND });
  const gh = FXK.ghost(f, x, y, 0xff9a3a, 0.5); if (gh) f.scene.tweens.add({ targets: gh, alpha: 0, x: x - 40, duration: 500, onComplete: () => gh.destroy() });
});
reg('counteroffer', SELF, (f, c) => {
  const { x, y } = ptOf(c), r = c.r || 250, d = c.delay || 0;
  for (let i = 0; i < N(f, 8); i++) { const t = (i / 8) * TAU; sp(f, 'window_01', x, y - 20, { size: 20, size1: 30, dx: Math.cos(t) * r * 0.9, dy: Math.sin(t) * r * 0.9, spin: 3, life: 480, delay: d, tint: 0xffffff }); }
  FXK.fb(f, 'ringOrange', x, y, { size: r * 2.3, life: 500, delay: d, depth: G });
});
reg('seasonClose', SELF, (f, c) => { // c.r is the lead-scaled radius: the quota ring slams out to it
  const { x, y } = ptOf(c), r = c.r || 300, d = c.delay || 0;
  FXK.fb(f, 'ringGold', x, y, { size: r * 2.3, life: 700, delay: d, depth: G });
  sp(f, 'window_04', x, y - 40, { size: 40, size1: r * 0.6, spin: 1.2, life: 700, delay: d, tint: 0xffd23f });
  fbx(f, 'vfAnima', x, y - 50, { size: r * 0.9, life: 900, delay: d, tint: 0xffd23f });
  for (let i = 0; i < N(f, 6); i++) { const t = (i / 6) * TAU; sp(f, 'smoke_10', x + Math.cos(t) * r * 0.3, y - 40 + Math.sin(t) * r * 0.2, { size: 40, size1: 20, dx: Math.cos(t) * r * 0.6, dy: Math.sin(t) * r * 0.4, life: 600, delay: d + i * 30, tint: 0xd01f2a }); }
  gl(f, 'CLOSED', x, y - 110, { size: 22, bold: true, color: '#ffd23f', dy: -30, life: 900, delay: d });
});

// ───────────────────────── Growth ─────────────────────────
reg('growthHack', ['tgt', 'circle', 'buff'], (f, c) => {
  const { x, y } = ptOf(c);
  sp(f, 'star_09', x, y - 40, { size: 40, size1: 170, life: 360, tint: 0x7ed957 });
  gl(f, '+1', x, y - 70, { size: 22, bold: true, color: '#7ed957', dy: -50, life: 800 });
  sp(f, 'symbol_01', x + 20, y - 60, { size: 30, size1: 60, dy: -40, life: 600, tint: 0xffa43a });
});
reg('viralCharge', SELF, (f, c) => { // c.r is the charge-scaled radius
  const { x, y } = ptOf(c), r = c.r || 260;
  FXK.fb(f, 'ringGreen', x, y, { size: r * 2.3, life: 500, depth: G }); fbx(f, 'vfPuffStars', x, y - 20, { size: r * 1.4, life: 650, tint: 0x7ed957 });
  sp(f, 'circle_03', x, y, { size: r * 0.4, size1: r * 2, life: 420, tint: 0xffa43a, depth: GROUND });
  if (r >= 330) gl(f, '🔥', x, y - 80, { size: 30, life: 700, dy: -30 }); // a big charge reads as "went viral"
});
reg('hockeyStick', ['dash'], (f, c) => {
  const { x0, y0, x1, y1 } = c, a = ang(x0, y0, x1, y1), len = Math.hypot(x1 - x0, y1 - y0);
  lineSteps(x0, y0, x1, y1, N(f, 8), (x, y, k) => sp(f, 'trace_07', x, y - 30 - Math.sin(k * Math.PI) * 40, { size: 90, sx: 0.12, rot: a - Math.PI / 2, life: 360, delay: k * 120, tint: 0x7ed957 }));
  fbx(f, 'vfHyperspeed', (x0 + x1) / 2, (y0 + y1) / 2 - 30, { size: len * 0.8, rot: a, life: 450, tint: 0xffa43a });
  sp(f, 'light_01', x1, y1 - 30, { size: 40, size1: 220, life: 340, delay: 100, tint: 0xffffff });
});
FXK.rec('tgt', 'trackTag', (f, { x1, y1 }) => { sp(f, 'muzzle_02', x1, y1 - 40, { size: 120, size1: 50, life: 260, tint: 0x7ed957 }); });
TABLES.proj.trackTag = (f, { x, y, dx, dy }) => { sp(f, 'muzzle_02', x + dx * 30, y + dy * 30 - 40, { size: 100, rot: Math.atan2(dy, dx) + Math.PI / 2, life: 200, tint: 0x7ed957 }); };
PROJ.trackTag = { head: 'muzzle_02', core: 'star_04', w: 1.4, h: 2.2, orient: true };

// ───────────────────────── Wire ─────────────────────────
PROJ.sketchLine = { head: 'trace_03', core: 'flare_01', w: 0.6, h: 3, orient: true };
TABLES.proj.sketchLine = (f, { x, y, dx, dy }) => { sp(f, 'flare_01', x + dx * 30, y + dy * 30 - 40, { size: 70, life: 260, tint: 0xbff4ff }); };
reg('guideLine', SELF, (f, c) => { // fallback: a smart-guide grid flashes at the cast point (the lane itself is the live `guide` object)
  const { x, y } = ptOf(c);
  const g = f.scene.add.graphics().setDepth(GROUND + 0.2).setBlendMode(1);
  g.lineStyle(2, 0x35c8ff, 0.8);
  for (let i = -2; i <= 2; i++) { g.lineBetween(x + i * 36, y - 90, x + i * 36, y + 90); g.lineBetween(x - 90, y + i * 36, x + 90, y + i * 36); }
  f.scene.tweens.add({ targets: g, alpha: 0, scale: 0.6, duration: 600, onComplete: () => g.destroy() });
  fbx(f, 'vfElectricShield', x, y - 46, { size: 200, life: 700, tint: 0x35c8ff });
});
reg('loFiFilter', ['circle', 'zone', 'buff'], (f, c) => {
  const { x, y } = ptOf(c), r = c.r || 160, d = Math.max(c.delay || 0, 300);
  sp(f, 'circle_01', x, y, { size: r * 2, a0: 0.5, a1: 0.7, life: d, tint: 0x35e0c0, add: false, depth: GROUND });
  for (let i = -2; i <= 2; i++) sp(f, 'trace_03', x + i * r * 0.35, y, { size: r * 1.6, sx: 0.04, life: d, a0: 0.5, tint: 0xffffff, depth: GROUND });
  sp(f, 'smoke_10', x, y - 40, { size: 60, size1: 180, life: 500, delay: d, tint: 0xcfe9ee, add: false, a0: 0.6 });
});
reg('artboardDrop', ['area'], (f, c) => { // an artboard frame (point A to B) is drawn corner by corner, then slams down
  const { x, y, a, len, w } = c, d = Math.max(c.delay || 0, 500);
  if (![x, y, a, len].every(Number.isFinite)) return;
  const ww = w || 300, nx = -Math.sin(a) * ww / 2, ny = Math.cos(a) * ww / 2, [ex, ey] = alongAt(x, y, a, len);
  const P = [[x + nx, y + ny], [ex + nx, ey + ny], [ex - nx, ey - ny], [x - nx, y - ny], [x + nx, y + ny]];
  const g = f.scene.add.graphics().setDepth(GROUND + 0.3).setBlendMode(1);
  g.lineStyle(4, 0x35e0c0, 0.95);
  P.slice(1).forEach((p, i) => f.scene.time.delayedCall((d * i) / 4, () => { if (g.scene) g.lineBetween(P[i][0], P[i][1], p[0], p[1]); }));
  P.slice(0, 4).forEach((p) => g.strokeRect(p[0] - 6, p[1] - 6, 12, 12)); // corner handles
  f.scene.tweens.add({ targets: g, alpha: 0, delay: d, duration: 400, onComplete: () => g.destroy() });
  const n = Math.min(N(f, 5), Math.ceil(len / 140));
  for (let i = 0; i < n; i++) { const [px, py] = alongAt(x, y, a, (len * (i + 0.5)) / n); sp(f, 'window_04', px, py, { size: ww * 0.3, size1: ww * 0.9, life: 400, delay: d + i * 40, tint: 0xffffff }); }
  fbx(f, 'vfConstellation', (x + ex) / 2, (y + ey) / 2 - 20, { size: Math.max(len, ww) * 1.1, life: 800, delay: d, tint: 0x35e0c0 });
});

// ───────────────────────── Indie ─────────────────────────
reg('tumble', ['dash'], (f, c) => {
  const { x0, y0, x1, y1 } = c, a = ang(x0, y0, x1, y1), len = Math.hypot(x1 - x0, y1 - y0);
  sp(f, 'trace_04', (x0 + x1) / 2, (y0 + y1) / 2 - 20, { size: len, sx: 0.2, rot: a - Math.PI / 2, life: 340, tint: 0xb084ff });
  sp(f, 'dirt_02', x0, y0, { size: 40, size1: 120, life: 420, tint: 0xc8a165, add: false, a0: 0.6 });
  if (c.tumble) sp(f, 'star_06', x1, y1 - 50, { size: 20, size1: 70, life: 400, tint: 0xffd23f });
});
PROJ.crashReport = { head: 'window_04', core: 'scratch_01', w: 1.1, h: 1.1, orient: true, spin: 6 };
TABLES.proj.crashReport = (f, { x, y }) => { sp(f, 'scratch_01', x, y - 40, { size: 90, size1: 50, life: 240, tint: 0xff4d4d }); };
reg('savePoint', ['circle', 'zone', 'buff', 'blink'], (f, c) => { // floppy-disk save at the cast, load flash at both ends of the return
  if (c.x0 !== undefined) {
    for (const [x, y] of [[c.x0, c.y0], [c.x1, c.y1]]) { sp(f, 'circle_03', x, y, { size: 40, size1: 150, life: 420, tint: 0x9dffd8, depth: GROUND }); gl(f, '💾', x, y - 70, { size: 24, life: 600, dy: -16 }); }
    return;
  }
  const { x, y } = ptOf(c);
  FXK.fb(f, 'ringGreen', x, y, { size: 220, life: 500, depth: G });
  gl(f, '💾', x, y - 80, { size: 28, life: 800, dy: -24 });
  for (let i = 0; i < N(f, 6); i++) sp(f, 'spark_05', x + rnd(-30, 30), y - rnd(10, 80), { size: 40, size1: 20, life: 360, delay: i * 50, tint: 0x9dffd8 });
});
reg('goldMaster', SELF, (f, c) => {
  const { x, y } = ptOf(c);
  FXK.fb(f, 'ringGold', x, y, { size: 260, life: 600, depth: G }); fbx(f, 'vfAnima', x, y - 50, { size: 250, life: 900, tint: 0xffd23f });
  gl(f, 'GOLD', x, y - 110, { size: 24, bold: true, color: '#ffd23f', dy: -30, life: 900 });
});

// ───────────────────────── Mod ─────────────────────────
reg('flagPin', ['tgt', 'circle', 'buff'], (f, c) => { // the pin is the live pin object; this is the trigger flourish
  const { x, y } = ptOf(c);
  sp(f, 'trace_03', x, y - 40, { size: 120, sx: 0.08, rot: 0, dy: 30, life: 300, tint: 0xd01f2a, ease: 'Quad.easeIn' });
  sp(f, 'window_04', x + 16, y - 100, { size: 50, size1: 70, life: 500, delay: 200, tint: 0xff5a5a });
  fbx(f, 'crosshair', x, y - 46, { size: 130, life: 600, tint: 0xff4040 });
});
reg('ruleWall', SELF, (f, c) => { const { x, y } = ptOf(c); sp(f, 'circle_03', x, y, { size: 30, size1: 140, life: 360, tint: 0xcfd8e6, depth: GROUND }); });
reg('muteHammer', ['tgt', 'circle', 'buff'], (f, c) => {
  const { x, y } = ptOf(c);
  sp(f, 'star_08', x, y - 50, { size: 30, size1: 150, life: 300, tint: 0xffffff });
  sp(f, 'symbol_01', x, y - 90, { size: 40, size1: 60, dy: -30, life: 700, tint: 0xff5a5a });
  sp(f, 'smoke_07', x, y - 40, { size: 40, size1: 120, life: 520, tint: 0x8a93a0, add: false, a0: 0.6 });
});
reg('noFlyZone', ['zone', 'circle', 'buff'], (f, c) => {
  const { x, y } = ptOf(c), r = c.r || 360, ms = c.ms || 1500;
  const g = f.scene.add.graphics().setDepth(GROUND + 0.2);
  g.lineStyle(4, 0xe0262c, 0.9);
  for (let i = 0; i < 36; i += 2) { const a0 = (i / 36) * TAU, a1 = ((i + 1) / 36) * TAU; g.beginPath(); g.arc(x, y, r, a0, a1); g.strokePath(); }
  f.scene.tweens.add({ targets: g, alpha: 0, delay: Math.max(300, ms - 400), duration: 400, onComplete: () => g.destroy() });
  for (let i = 0; i < 4; i++) { const t = (i / 4) * TAU + 0.4; sp(f, 'window_04', x + Math.cos(t) * r * 0.9, y + Math.sin(t) * r * 0.9, { size: 36, life: Math.min(ms, 1200), a0: 0.8, tint: 0xff5a5a }); }
  for (let i = 0; i < 3; i++) FXK.fb(f, 'ringPurple', x, y, { size: r * 2.1, life: 700, delay: i * 400, depth: G });
});

// ───────────────────────── firewall object (Mod W) ─────────────────────────
LIVE.firewall = function firewall(f, m, e) {
  e.kind = 'firewall'; e.fade = 300; e.crack = 100; e.flash = 0;
  const A = { x: m.x, y: m.y }, B = { x: Number.isFinite(m.x2) ? m.x2 : m.x + 200, y: Number.isFinite(m.y2) ? m.y2 : m.y };
  const a = ang(A.x, A.y, B.x, B.y), len = Math.hypot(B.x - A.x, B.y - A.y) || 1, th = clamp(m.thick || 28, 12, 60), col = colOf(m.color, 0xcfd8e6);
  const nx = -Math.sin(a), ny = Math.cos(a), hw = th / 2, g = e.gfx(D.ground + 0.6, false);
  e.hit = (pct, x, y) => { e.crack = clamp(Number(pct), 0, 100); e.flash = 1; if (Number.isFinite(x)) sp(f, 'circle_03', x, y, { size: 30, size1: 120, life: 300, tint: 0xffffff }); };
  e.upd = (dt) => {
    e.flash = Math.max(0, e.flash - dt * 4);
    g.clear();
    const v = e.vis;
    g.fillStyle(col, (0.16 + 0.25 * e.flash) * v); g.fillPoints([{ x: A.x + nx * hw, y: A.y + ny * hw }, { x: B.x + nx * hw, y: B.y + ny * hw }, { x: B.x - nx * hw, y: B.y - ny * hw }, { x: A.x - nx * hw, y: A.y - ny * hw }], true);
    g.lineStyle(3, col, 0.9 * v); g.lineBetween(A.x + nx * hw, A.y + ny * hw, B.x + nx * hw, B.y + ny * hw); g.lineBetween(A.x - nx * hw, A.y - ny * hw, B.x - nx * hw, B.y - ny * hw);
    const cracks = Math.floor((100 - e.crack) / 20); // one crack stroke per 20% of integrity lost
    g.lineStyle(2, 0xff6a6a, 0.9 * v);
    for (let i = 0; i < cracks; i++) { const t = (i + 0.5) / 5, px = A.x + (B.x - A.x) * t, py = A.y + (B.y - A.y) * t; g.lineBetween(px - nx * hw, py - ny * hw, px + nx * hw * 0.3 + 6, py + ny * hw * 0.3 + 6); g.lineBetween(px + nx * hw * 0.3 + 6, py + ny * hw * 0.3 + 6, px + nx * hw + 10, py + ny * hw - 4); }
  };
  e.end = (boom) => { if (boom) { const mx = (A.x + B.x) / 2, my = (A.y + B.y) / 2; sp(f, 'star_08', mx, my, { size: len * 0.3, size1: len * 0.9, life: 340, tint: col }); } };
};

// ───────────────────────── guide object (Wire W): a smart-guide lane with chevrons flowing along it ─────────────────────────
LIVE.guide = function guide(f, m, e) {
  e.kind = 'guide'; e.fade = 300;
  const A = { x: m.x, y: m.y }, B = { x: Number.isFinite(m.x2) ? m.x2 : m.x + 200, y: Number.isFinite(m.y2) ? m.y2 : m.y };
  const a = ang(A.x, A.y, B.x, B.y), len = Math.hypot(B.x - A.x, B.y - A.y) || 1, th = clamp(m.thick || 40, 12, 90), col = colOf(m.color, 0x35c8ff);
  const ux = Math.cos(a), uy = Math.sin(a), nx = -uy, ny = ux, hw = th / 2, g = e.gfx(D.ground + 0.6, true);
  const nCh = clamp(Math.round(len / 70), 3, 12);
  let acc = 0;
  e.upd = (dt) => {
    const v = e.vis, ph = (e.t / 700) % 1;
    g.clear();
    g.fillStyle(col, 0.14 * v); g.fillPoints([{ x: A.x + nx * hw, y: A.y + ny * hw }, { x: B.x + nx * hw, y: B.y + ny * hw }, { x: B.x - nx * hw, y: B.y - ny * hw }, { x: A.x - nx * hw, y: A.y - ny * hw }], true);
    g.lineStyle(2, col, 0.85 * v); g.lineBetween(A.x + nx * hw, A.y + ny * hw, B.x + nx * hw, B.y + ny * hw); g.lineBetween(A.x - nx * hw, A.y - ny * hw, B.x - nx * hw, B.y - ny * hw);
    g.lineStyle(1, 0xffffff, 0.5 * v); g.lineBetween(A.x, A.y, B.x, B.y); // the guide hairline
    for (let i = 0; i < nCh; i++) { // chevrons point along A to B (the haste direction)
      const t = ((i + ph) / nCh) % 1, cx = A.x + ux * len * t, cy = A.y + uy * len * t, k = hw * 0.5;
      g.lineStyle(3, 0xffffff, 0.7 * v * Math.sin(t * Math.PI));
      g.lineBetween(cx - ux * k + nx * k, cy - uy * k + ny * k, cx, cy); g.lineBetween(cx - ux * k - nx * k, cy - uy * k - ny * k, cx, cy);
    }
    g.fillStyle(col, 0.9 * v); g.fillCircle(A.x, A.y, 6); g.fillCircle(B.x, B.y, 6);
    acc += dt;
    if (acc > (f.low ? 0.3 : 0.12) && f.onScreen(A.x, A.y, len)) { // haste trail behind allies standing in the lane
      acc = 0;
      for (const c of f.scene.views?.champs?.values?.() || []) {
        if (c.dead || c.team !== m.team) continue;
        const t = clamp(((c.x - A.x) * ux + (c.y - A.y) * uy) / len, 0, 1);
        if (Math.hypot(c.x - (A.x + ux * len * t), c.y - (A.y + uy * len * t)) < hw + 20) sp(f, 'trace_06', c.x - ux * 20, c.y - 20, { size: 80, sx: 0.08, rot: a, life: 260, tint: 0xffffff, a0: 0.7 });
      }
    }
  };
  e.end = () => { sp(f, 'circle_03', A.x, A.y, { size: 20, size1: 90, life: 300, tint: col }); sp(f, 'circle_03', B.x, B.y, { size: 20, size1: 90, life: 300, tint: col }); };
};

// ───────────────────────── beacon looks: Roadmap Milestone flag, Indie Save Point pad (other owners keep the gold pillar) ─────────────────────────
const beacon0 = LIVE.beacon;
LIVE.beacon = function beacon(f, m, e) {
  const who = champOf(f, m.sid);
  if (who !== 'roadmap' && who !== 'indie') return beacon0(f, m, e);
  e.kind = 'beacon'; e.fade = 300;
  const x = m.x, y = m.y, r = clamp(m.r || 60, 30, 200), flag = who === 'roadmap', col = flag ? 0x3f8cff : 0x59e08a;
  const ring = e.img('circle_03', col, true, D.ground + 0.5), g = e.gfx(D.fx, false);
  ring.setPosition(x, y);
  const txt = flag ? null : e.add(f.scene.add.text(x, y - 40, '💾', { fontFamily: 'Arial, sans-serif', fontSize: '30px' }).setOrigin(0.5).setDepth(D.fxTop));
  e.upd = () => {
    const v = e.vis, p = 0.5 + 0.5 * Math.sin(e.t / 260), raise = clamp(e.t / 300, 0, 1);
    ring.setDisplaySize(r * (2 + 0.3 * p), r * (2 + 0.3 * p)).setAlpha((0.35 + 0.25 * p) * v);
    g.clear();
    if (flag) { // pole + waving pennant, raised on placement
      const top = y - 120 * raise, w = Math.sin(e.t / 160) * 5;
      g.lineStyle(4, 0xe8e8e8, v); g.lineBetween(x, y, x, top);
      g.fillStyle(col, 0.95 * v); g.fillTriangle(x, top, x + 52 + w, top + 14 + w * 0.4, x, top + 30);
      g.fillStyle(0xffffff, 0.9 * v); g.fillCircle(x, top, 4);
    } else { // glowing save pad with a rising pulse ring
      const k = (e.t % 1000) / 1000;
      g.lineStyle(3, col, (1 - k) * 0.8 * v); g.strokeCircle(x, y, r * (0.4 + k));
      g.lineStyle(2, 0xffffff, 0.6 * v); g.strokeCircle(x, y, r * 0.5);
      txt.setPosition(x, y - 40 - 4 * p).setAlpha(v);
    }
  };
  e.end = () => { if (e.t < e.ms - 400) { sp(f, 'star_09', x, y - 30, { size: 40, size1: 220, life: 380, tint: col }); sp(f, 'circle_03', x, y, { size: 40, size1: r * 3, life: 480, tint: col, depth: GROUND }); } };
};

// ───────────────────────── cc poly / ground ─────────────────────────
const apply0 = CCFX.apply, end0 = CCFX.end;
CCFX.apply = (f, m, p, src) => {
  if (m.type === 'poly' && p && f.onScreen(p.x, p.y, 250)) {
    sp(f, 'smoke_10', p.x, p.y - 50, { size: 40, size1: 150, life: 520, tint: 0x9fe9dc, add: false, a0: 0.6 });
    sp(f, 'window_01', p.x, p.y - 46, { size: 40, size1: 130, life: 420, tint: 0x35e0c0 });
    f.number(p.x, p.y - 100, 'WIREFRAME', 'info');
  } else if (m.type === 'ground' && p && f.onScreen(p.x, p.y, 250)) {
    sp(f, 'circle_03', p.x, p.y, { size: 40, size1: 130, life: 340, tint: 0x9aa7b8, depth: GROUND });
    f.number(p.x, p.y - 80, 'GROUNDED', 'info');
  } else apply0(f, m, p, src);
};
CCFX.end = (f, m, p) => {
  if (m.type === 'poly' && p && f.onScreen(p.x, p.y, 250)) { sp(f, 'star_09', p.x, p.y - 50, { size: 30, size1: 150, life: 320, tint: 0xffffff }); sp(f, 'circle_03', p.x, p.y, { size: 30, size1: 130, life: 360, tint: 0x35e0c0 }); }
  else if (m.type === 'ground') return;
  else end0(f, m, p);
};

// ───────────────────────── one-shot fx kinds (forwarded by MobaFx._v6 default branch) ─────────────────────────
const B1 = {
  bleed(f, m) {
    const p = f.posOf(m.id);
    if (!p || !f.onScreen(p.x, p.y, 200)) return;
    sp(f, 'circle_05', p.x + rnd(-10, 10), p.y - 60, { size: 14, size1: 8, dy: 50, life: 520, tint: 0xd01f2a, add: false, a0: 0.9 });
  },
  verdict(f, m) {
    if (!Number.isFinite(m.x) || !Number.isFinite(m.y) || !f.onScreen(m.x, m.y, 250)) return;
    const n = clamp(Number(m.n) || 0, 0, 5);
    for (let i = 0; i < n; i++) sp(f, 'circle_05', m.x + (i - 2) * 30, m.y - 160, { size: 16, size1: 10, dx: -(i - 2) * 30, dy: 110, life: 400, delay: i * 40, tint: 0xd01f2a, add: false, a0: 0.9, ease: 'Quad.easeIn' });
    f.number(m.x, m.y - 90, m.kill ? 'SETTLED' : 'GUILTY', 'big');
  },
  dashChain(f, m) {
    const p = f.posOf(m.sid);
    if (p && f.onScreen(p.x, p.y, 200)) gl(f, String(clamp(Number(m.step) || 1, 1, 3)), p.x, p.y - 120, { size: 24, bold: true, color: '#35e0c0', dy: -20, life: 500 });
  },
  dashChainEnd(f, m) {
    const p = f.posOf(m.sid);
    if (p && m.why === 'cancel' && f.onScreen(p.x, p.y, 200)) sp(f, 'star_08', p.x, p.y - 60, { size: 30, size1: 110, life: 280, tint: 0xff4040 });
  },
  growth(f, m) {
    const p = f.posOf(m.sid);
    if (!p || !f.onScreen(p.x, p.y, 200)) return;
    gl(f, `+${Number(m.d) || 1}`, p.x, p.y - 110, { size: 22, bold: true, color: '#7ed957', dy: -40, life: 800 });
    sp(f, 'star_09', p.x, p.y - 60, { size: 30, size1: 120, life: 320, tint: 0x7ed957 });
  },
  track(f, m) {
    const p = f.posOf(m.id);
    if (!p || !f.onScreen(p.x, p.y, 200)) return;
    if (m.sid || m.ms) { fbx(f, 'crosshair', p.x, p.y - 46, { size: 140, life: 600, tint: 0xff4040 }); f.number(p.x, p.y - 100, 'TRACKED', 'info'); }
    else sp(f, 'star_08', p.x, p.y - 50, { size: 30, size1: 130, life: 300, tint: 0xff4040 });
  },
  crunchHit(f, m) {
    if (!Number.isFinite(m.x) || !Number.isFinite(m.y) || !f.onScreen(m.x, m.y, 200)) return;
    fbx(f, 'vfSmallHit', m.x, m.y - 40, { size: 130, life: 420, tint: 0x9dffd8 });
    if (Number.isFinite(m.dmg)) f.number(m.x, m.y - 70, String(Math.round(m.dmg)), 'dealt');
  },
  objHit(f, m) {
    const key = f.alias.get(m.oid), e = key && f.live.get(key);
    if (e?.hit) e.hit(m.pct, m.x, m.y);
  },
  summon(f, m) { // Clip W: the Ring Light pet flies to the target point; a lit aura ring follows the pet for its lifetime
    if (!m.id || !Number.isFinite(m.x) || !Number.isFinite(m.y)) return;
    const e = f._mkLive(`summon:${m.id}`, m, m.ms > 0 ? m.ms : 6000, false);
    e.fade = 300;
    const col = colOf(m.color, 0xfff1a8), R = clamp(m.r || 400, 100, 600), g = e.gfx(D.ground + 0.45, true);
    const halo = e.img('circle_05', 0xffffff, true, D.fxTop), glow = e.img('light_02', col, true, D.fx);
    sp(f, 'star_09', m.x, m.y - 50, { size: 20, size1: 130, life: 260, delay: 300, tint: 0xffffff }); // camera flash on arrival
    e.upd = () => {
      const p = f.posOf(m.id) || { x: m.x, y: m.y - 40 }, v = e.vis, pu = 0.5 + 0.5 * Math.sin(e.t / 220);
      g.clear();
      g.fillStyle(col, 0.05 * v); g.fillCircle(p.x, p.y + 40, R);
      g.lineStyle(2, col, (0.25 + 0.15 * pu) * v); g.strokeCircle(p.x, p.y + 40, R);
      halo.setPosition(p.x, p.y - 30).setDisplaySize(56 + 6 * pu, 56 + 6 * pu).setRotation(e.t / 500).setAlpha(0.9 * v);
      glow.setPosition(p.x, p.y - 30).setDisplaySize(120 + 30 * pu, 120 + 30 * pu).setAlpha(0.5 * v);
    };
    e.end = () => { const p = f.posOf(m.id) || { x: m.x, y: m.y - 40 }; sp(f, 'circle_03', p.x, p.y + 40, { size: R, size1: R * 1.2, life: 300, tint: col, a0: 0.5, depth: GROUND }); };
  },
  deny(f, m) {
    const p = f.posOf(m.id) || (Number.isFinite(m.x) ? { x: m.x, y: m.y } : null);
    if (!p || !f.onScreen(p.x, p.y, 200)) return;
    sp(f, 'spark_07', p.x, p.y - 50, { size: 40, size1: 140, life: 300, tint: 0xff5a5a });
    f.number(p.x, p.y - 100, 'DENIED', 'info');
  },
};
export function handleB1(f, m) { B1[m.k]?.(f, m); }
export const B1_KINDS = Object.keys(B1);
