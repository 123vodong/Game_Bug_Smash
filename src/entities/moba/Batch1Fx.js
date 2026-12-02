// Batch1Fx — styles and one-shot fx for roster-expansion batch 1 (Lex, Closer, Growth, Wire, Indie, Mod).
// Registers into SkillFx's style tables through FXK; MobaFx.handle forwards unknown fx kinds to handleB1.
// Every function tolerates missing fields; unknown styles still fall back to the generic MobaFx look.
import { FXK, PROJ, CCFX, LIVE } from './SkillFx.js';
import { D, clamp } from './mobaGfx.js';

const { sp, gl, fb, fbx, N, TABLES, FBX, colOf, rnd, ang, TAU, GROUND, G, lineSteps, sector, teleG, toRad, alongAt } = FXK;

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
reg('objection', SELF, (f, c) => {
  const { x, y } = ptOf(c);
  sp(f, 'window_04', x, y - 110, { size: 120, size1: 50, life: 260, tint: 0xffe08a, ease: 'Quad.easeIn' });
  sp(f, 'circle_02', x, y, { size: 40, size1: 190, spin: Math.PI, life: 600, delay: 220, tint: 0xd4af37, depth: GROUND });
  FXK.fbx(f, 'ringGold', x, y, { size: 260, life: 600, delay: 240, depth: G });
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
});

// ───────────────────────── Closer ─────────────────────────
reg('lungeChain', ['dash'], (f, c) => {
  const { x0, y0, x1, y1 } = c, a = ang(x0, y0, x1, y1), len = Math.hypot(x1 - x0, y1 - y0), step = clamp(Number(c.step) || 1, 1, 3), mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
  if (step === 1) sp(f, 'trace_04', mx, my - 30, { size: len, sx: 0.25, rot: a - Math.PI / 2, life: 380, tint: 0x35e0c0 });
  else if (step === 2) { sp(f, 'trace_07', mx, my - 30, { size: len, sx: 0.12, rot: a - Math.PI / 2, life: 300, tint: 0xffffff }); fbx(f, 'vfHyperspeed', mx, my - 30, { size: len * 0.9, rot: a, life: 450, tint: 0x35e0c0 }); }
  else { FXK.fbx(f, 'impactAir', x1, y1 - 20, { size: 240, life: 500 }); for (let i = 0; i < N(f, 4); i++) sp(f, 'star_04', x1, y1 - 40, { size: 20, size1: 40, dx: rnd(-80, 80), dy: rnd(-90, -20), spin: rnd(-6, 6), life: 600, tint: 0xffe066 }); }
  gl(f, String(step), x0, y0 - 100, { size: 26, bold: true, color: '#35e0c0', dy: -30, life: 600 });
});
reg('quotaRush', SELF, (f, c) => {
  const { x, y } = ptOf(c);
  for (let i = 0; i < N(f, 8); i++) sp(f, 'star_06', x + rnd(-30, 30), y - 20, { size: 18, size1: 30, dy: -rnd(70, 150), spin: rnd(-4, 4), life: 700, delay: i * 50, tint: 0xffd23f });
  const gh = FXK.ghost(f, x, y, 0xff9a3a, 0.5); if (gh) f.scene.tweens.add({ targets: gh, alpha: 0, x: x - 40, duration: 500, onComplete: () => gh.destroy() });
});
reg('counteroffer', SELF, (f, c) => {
  const { x, y } = ptOf(c), r = c.r || 250, d = c.delay || 0;
  for (let i = 0; i < N(f, 8); i++) { const t = (i / 8) * TAU; sp(f, 'window_01', x, y - 20, { size: 20, size1: 30, dx: Math.cos(t) * r * 0.9, dy: Math.sin(t) * r * 0.9, spin: 3, life: 480, delay: d, tint: 0xffffff }); }
  FXK.fb(f, 'ringOrange', x, y, { size: r * 2.3, life: 500, delay: d, depth: G });
});
reg('hardClose', SELF, (f, c) => {
  const { x, y } = ptOf(c);
  sp(f, 'window_04', x, y - 40, { size: 40, size1: 170, spin: 1.2, life: 700, tint: 0xffd23f });
  fbx(f, 'vfAnima', x, y - 50, { size: 260, life: 900, tint: 0xffd23f });
  for (let i = 0; i < N(f, 6); i++) { const t = (i / 6) * TAU; sp(f, 'smoke_10', x + Math.cos(t) * 90, y - 40 + Math.sin(t) * 50, { size: 40, size1: 20, dx: -Math.cos(t) * 90, dy: -Math.sin(t) * 50, life: 600, delay: i * 40, tint: 0xd01f2a }); }
});

// ───────────────────────── Growth ─────────────────────────
reg('growthHack', ['tgt', 'circle', 'buff'], (f, c) => {
  const { x, y } = ptOf(c);
  sp(f, 'star_09', x, y - 40, { size: 40, size1: 170, life: 360, tint: 0x7ed957 });
  gl(f, '+1', x, y - 70, { size: 22, bold: true, color: '#7ed957', dy: -50, life: 800 });
  sp(f, 'symbol_01', x + 20, y - 60, { size: 30, size1: 60, dy: -40, life: 600, tint: 0xffa43a });
});
reg('viralBurst', SELF, (f, c) => {
  const { x, y } = ptOf(c), r = c.r || 260;
  FXK.fb(f, 'ringGreen', x, y, { size: r * 2.3, life: 500, depth: G }); fbx(f, 'vfPuffStars', x, y - 20, { size: r * 1.4, life: 650, tint: 0x7ed957 });
  sp(f, 'circle_03', x, y, { size: r * 0.4, size1: r * 2, life: 420, tint: 0xffa43a, depth: GROUND });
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
reg('autoLayout', SELF, (f, c) => {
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
reg('finalMockup', ['circle', 'zone', 'buff'], (f, c) => {
  const { x, y } = ptOf(c), r = c.r || 300, d = Math.max(c.delay || 0, 500), s = r * 0.9;
  const g = f.scene.add.graphics().setDepth(GROUND + 0.3).setBlendMode(1);
  const P = [[-s, -s], [s, -s], [s, s], [-s, s], [-s, -s]];
  g.lineStyle(4, 0x35e0c0, 0.95);
  P.slice(1).forEach((p, i) => f.scene.time.delayedCall((d * i) / 4, () => { if (g.scene) g.lineBetween(x + P[i][0], y + P[i][1], x + p[0], y + p[1]); }));
  f.scene.tweens.add({ targets: g, alpha: 0, delay: d, duration: 400, onComplete: () => g.destroy() });
  sp(f, 'window_04', x, y - 20, { size: 40, size1: r * 1.4, life: 400, delay: d, tint: 0xffffff });
  fbx(f, 'vfConstellation', x, y - 20, { size: r * 1.8, life: 800, delay: d, tint: 0x35e0c0 });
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
reg('crunchTime', SELF, (f, c) => {
  const { x, y } = ptOf(c);
  FXK.fb(f, 'ringGreen', x, y, { size: 220, life: 500, depth: G });
  for (let i = 0; i < N(f, 6); i++) sp(f, 'spark_05', x + rnd(-30, 30), y - rnd(10, 80), { size: 40, size1: 20, life: 360, delay: i * 50, tint: 0x9dffd8 });
});
reg('goldMaster', SELF, (f, c) => {
  const { x, y } = ptOf(c);
  FXK.fb(f, 'ringGold', x, y, { size: 260, life: 600, depth: G }); fbx(f, 'vfAnima', x, y - 50, { size: 250, life: 900, tint: 0xffd23f });
  gl(f, 'GOLD', x, y - 110, { size: 24, bold: true, color: '#ffd23f', dy: -30, life: 900 });
});

// ───────────────────────── Mod ─────────────────────────
reg('flagPost', ['tgt', 'circle', 'buff'], (f, c) => {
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
  deny(f, m) {
    const p = f.posOf(m.id) || (Number.isFinite(m.x) ? { x: m.x, y: m.y } : null);
    if (!p || !f.onScreen(p.x, p.y, 200)) return;
    sp(f, 'spark_07', p.x, p.y - 50, { size: 40, size1: 140, life: 300, tint: 0xff5a5a });
    f.number(p.x, p.y - 100, 'DENIED', 'info');
  },
};
export function handleB1(f, m) { B1[m.k]?.(f, m); }
export const B1_KINDS = Object.keys(B1);
