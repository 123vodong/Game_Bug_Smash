// Batch2Fx: skill visuals and fx handlers for Ledger, Roadmap, Recruiter, Arch, Cloudy and Router
// (docs/superpowers/specs/2026-12-01-new-champions-batch2-design.md section 4). Styles are registered into the
// SkillFx tables by name (unknown styles keep the generic MobaFx look); the new fx kinds go through b2Fx(), which
// MobaFx.handle calls first (true = consumed). Everything is a capped tween one-shot or a MobaFx live object.
import { FXK, PROJ, SHAPES } from './SkillFx.js';
import { D, clamp } from './mobaGfx.js';

const { sp, gl, fbx, N, rec, recAll, colOf, champOf, rnd, ang, TAU, GROUND, lineSteps, loop, teleG, sector, alongAt, toRad } = FXK;
const rectPts = (x, y, a, len, w) => { const nx = -Math.sin(a) * w / 2, ny = Math.cos(a) * w / 2, [ex, ey] = alongAt(x, y, a, len); return [[x + nx, y + ny], [ex + nx, ey + ny], [ex - nx, ey - ny], [x - nx, y - ny]]; };
const every = (s, key, dt, gap) => { s[key] = (s[key] || 0) + dt; if (s[key] < gap) return false; s[key] = 0; return true; };
const puff = (f, s, tex, tint, o = {}) => f.part(s.x + rnd(-8, 8), s.y + rnd(-8, 8), { tex: `vfx-${tex}`, tint, add: o.add ?? true, s0: o.s0 ?? 26, s1: o.s1 ?? 70, a0: o.a0 ?? 0.6, life: o.life ?? 0.4, vy: o.vy ?? 0, vx: o.vx ?? 0, vr: o.vr ?? 0 });
const cloud = (f, x, y, n = 6) => { for (let i = 0; i < N(f, n); i++) sp(f, 'smoke_03', x + rnd(-34, 34), y + rnd(-6, 14), { size: 40, size1: 100, dy: -rnd(20, 70), life: 640, delay: i * 45, tint: 0xf2f6ff, add: false, a0: 0.7 }); };

// ───────────── Ledger ─────────────
rec('area', 'auditLine', (f, { x, y, a, len, w, delay }) => {
  const ww = w || 130, [ex, ey] = alongAt(x, y, a, len);
  teleG(f, delay, 0xff4040, rectPts(x, y, a, len, ww));
  SHAPES.line(f, x, y, ex, ey, { tex: 'trace_03', w: ww / len, tint: 0x2e7d5b, a0: 0.85, life: 360, delay }); // strip slams down
  const n = Math.min(N(f, 6), Math.ceil(len / 90));
  for (let i = 0; i < n; i++) { const [px, py] = alongAt(x, y, a, (len * (i + 0.5)) / n); sp(f, 'window_04', px, py - 18, { size: 18, size1: 48, life: 380, delay: delay + i * 30, tint: 0xf4e04d, ease: 'Back.easeOut' }); }
});
rec('dash', 'writeOffDash', (f, { x0, y0, x1, y1 }) => {
  const a = ang(x0, y0, x1, y1);
  lineSteps(x0, y0, x1, y1, N(f, 5), (x, y, k) => { sp(f, 'scratch_01', x, y - 30, { size: 90, rot: a + 0.8, life: 280, delay: k * 120, tint: 0xff3b3b }); sp(f, 'smoke_07', x, y - 30, { size: 60, size1: 30, life: 420, delay: k * 120, tint: 0xff9a3a, a0: 0.5 }); });
  SHAPES.line(f, x0, y0, x1, y1, { tex: 'trace_03', w: 0.3, tint: 0xff9a3a, life: 300 });
});
rec('buff', 'ledgerClose', (f, { x, y }) => {
  sp(f, 'circle_03', x, y - 40, { size: 170, size1: 30, life: 420, tint: 0xf4e04d, ease: 'Quad.easeIn' });
  sp(f, 'star_06', x, y - 46, { size: 60, size1: 30, spin: TAU, life: 520, tint: 0xffe066 });
  gl(f, '$', x, y - 90, { size: 30, bold: true, color: '#ffe066', dy: -30, life: 600 });
});
rec('buff', 'bailout', (f, { x, y }) => {
  sp(f, 'symbol_01', x, y - 70, { size: 40, size1: 80, spin: Math.PI, life: 520, tint: 0xff4040 });
  sp(f, 'smoke_04', x, y - 40, { size: 40, size1: 150, life: 500, tint: 0x8a2a2a, add: false, a0: 0.7 });
  gl(f, '-12%', x, y - 110, { size: 22, bold: true, color: '#ff6a6a', dy: -40, life: 800 });
});
rec('zone', 'interestAura', (f, { x, y, r, ms }) => {
  sp(f, 'circle_03', x, y, { size: r * 1.6, size1: r * 2, spin: TAU / 2, life: Math.min(ms, 3000), tint: 0x2e7d5b, a0: 0.6, depth: GROUND });
  for (let i = 0; i < N(f, 9); i++) { const a = rnd(0, TAU), d = rnd(0.2, 0.9) * r; sp(f, 'star_06', x + Math.cos(a) * d, y + Math.sin(a) * d, { size: 24, size1: 14, dy: -80, spin: rnd(-3, 3), life: 1100, delay: i * (Math.min(ms, 3000) / 9), tint: 0xf4e04d, a0: 0.9 }); }
});
rec('tgt', 'foreclose', (f, { x0, y0, x1, y1 }) => {
  SHAPES.line(f, x0, y0 - 36, x1, y1 - 36, { tex: 'trace_04', w: 0.25, tint: 0xc9d1dc, life: 420 });
  sp(f, 'circle_03', x1, y1 - 46, { size: 150, size1: 60, life: 380, tint: 0xff4040 });
  sp(f, 'window_04', x1, y1 - 100, { size: 20, size1: 66, life: 520, tint: 0xf4e04d, ease: 'Back.easeOut' }); // padlock
  sp(f, 'scratch_01', x1, y1 - 46, { size: 90, rot: 0.8, life: 420, delay: 120, tint: 0xffa94d }); // disarm strike
});
rec('circle', 'liquidate', (f, { x, y, r, delay }) => {
  SHAPES.ring(f, x, y, r, { life: Math.max(delay, 200) + 200, tint: 0xff6a3a, depth: GROUND });
  for (let i = 0; i < N(f, 8); i++) { const t = (i / 8) * TAU; sp(f, 'symbol_01', x, y - 30, { size: 30, size1: 50, dx: Math.cos(t) * r * 0.8, dy: Math.sin(t) * r * 0.5 - 30, spin: rnd(-3, 3), life: 520, delay: delay + i * 15, tint: 0xf4e04d }); }
  sp(f, 'dirt_01', x, y, { size: r * 0.6, size1: r * 2, life: 480, delay, tint: 0xc8a165, add: false, a0: 0.6, depth: GROUND });
});

// ───────────── Roadmap ─────────────
PROJ.stickyNote = { head: 'window_01', core: 'flare_01', w: 1.1, h: 1.1, spin: 7, deco: (f, s, dt) => { if (every(s, '_d', dt, 0.05)) puff(f, s, 'star_04', 0xffe066, { s0: 22, s1: 6, life: 0.3 }); } };
rec('buff', 'milestoneFlag', (f, { x, y }) => { // fallback burst; the pole and pennant are the live beacon object
  sp(f, 'circle_03', x, y - 40, { size: 60, size1: 190, life: 520, tint: 0x3f8cff, a0: 0.8 });
  for (let i = 0; i < N(f, 6); i++) { const t = (i / 6) * TAU; sp(f, 'circle_02', x + Math.cos(t) * 54, y - 46 + Math.sin(t) * 40, { size: 26, size1: 34, life: 620, delay: i * 30, tint: 0x9fc8ff, a0: 0.9 }); }
  gl(f, '✓', x, y - 100, { size: 28, bold: true, color: '#fff1a8', dy: -30, life: 700 });
});
const pivot = (f, { x0, y0, x1, y1 }) => {
  SHAPES.line(f, x0, y0 - 30, x1, y1 - 30, { tex: 'trace_03', w: 0.3, tint: 0x3f8cff, life: 380 });
  lineSteps(x0, y0, x1, y1, N(f, 4), (x, y, k) => sp(f, 'star_04', x, y - 30, { size: 24, size1: 10, life: 360, delay: (1 - k) * 160, tint: 0xfff1a8 })); // reverse trail
  sp(f, 'circle_03', x1, y1, { size: 30, size1: 130, life: 320, tint: 0xfff1a8 });
};
rec('dash', 'pivotBack', pivot);
rec('blink', 'pivotBack', pivot); // recast: back to the origin, or to the Milestone flag

// ───────────── Recruiter ─────────────
PROJ.coldCall = { head: 'magic_01', core: 'star_09', w: 1.6, h: 1.6, spin: 9, deco: (f, s, dt) => { if (every(s, '_d', dt, 0.045)) puff(f, s, 'circle_05', 0xff6fae, { s0: 24, s1: 6, life: 0.3 }); } };
rec('circle', 'nonCompete', (f, { x, y, r, delay }) => {
  const d = Math.max(delay, 300);
  sp(f, 'circle_03', x, y, { size: r * 2.2, size1: r * 1.4, life: d, tint: 0xe0447c, a0: 0.6, depth: GROUND });
  sp(f, 'scratch_01', x, y - 120, { size: r * 1.1, rot: 0.4, dy: 120, life: d * 0.8, tint: 0xfff3f8 }); // the contract drops
  for (let i = 0; i < N(f, 6); i++) { const t = (i / 6) * TAU; sp(f, 'trace_06', x + Math.cos(t) * r * 0.5, y + Math.sin(t) * r * 0.3, { size: r * 0.9, sx: 0.07, rot: t, life: 520, delay: d + i * 30, tint: 0xff6fae }); } // root ropes grow
});
rec('dash', 'poach', (f, { x0, y0, x1, y1 }) => {
  sp(f, 'window_01', x0, y0 - 40, { size: 70, size1: 70, life: 420, tint: 0x222b3a, a0: 0.5, add: false }); // ghost at the origin
  SHAPES.line(f, x0, y0 - 30, x1, y1 - 30, { tex: 'trace_03', w: 0.3, tint: 0xe0447c, life: 300 });
  sp(f, 'flare_01', x1, y1 - 40, { size: 40, size1: 130, life: 280, tint: 0xffd0e4 });
  for (let i = 0; i < 2; i++) sp(f, 'symbol_01', x0 + (i ? 22 : -22), y0 - 70, { size: 28, size1: 28, dy: 70, rot: rnd(-0.4, 0.4), life: 600, delay: 120 + i * 120, tint: 0xff6fae, a0: 0.95 }); // 2 CV sheets fall
});
rec('tgt', 'headhunted', (f, { sid, x0, y0, x1, y1 }) => {
  let n = 0;
  for (const [, e] of f.live || []) {
    if (e.kind !== 'cv' || e.m.sid !== sid || n >= 6) continue;
    n++;
    SHAPES.line(f, e.m.x, e.m.y - 20, x0, y0 - 40, { tex: 'trace_04', w: 0.12, tint: 0xff6fae, life: 360 });
    sp(f, 'symbol_01', e.m.x, e.m.y - 20, { size: 30, size1: 16, dx: x0 - e.m.x, dy: y0 - 40 - (e.m.y - 20), life: 420, tint: 0xff6fae });
  }
  sp(f, 'circle_03', x1, y1 - 46, { size: 150, size1: 50, life: 360, tint: 0xe0447c });
  sp(f, 'star_09', x1, y1 - 46, { size: 30, size1: 160, life: 300, delay: 160, tint: 0xffffff });
});

// ───────────── Arch ─────────────
rec('circle', 'monolith', (f, { x, y, r, delay }) => {
  const d = Math.max(delay, 400);
  sp(f, 'window_01', x, y - 360, { size: r * 1.1, size1: r * 1.1, dy: 360, life: d, tint: 0x8a8a99, add: false, a0: 0.95, ease: 'Quad.easeIn' }); // stone block from above
  sp(f, 'dirt_01', x, y, { size: r * 0.5, size1: r * 2.2, life: 520, delay: d, tint: 0xc8a165, add: false, a0: 0.7, depth: GROUND });
  SHAPES.ring(f, x, y, r, { life: 360, delay: d, tint: 0x8a6cff, depth: GROUND });
});
rec('circle', 'bombard', (f, { x, y, r, delay }) => {
  const d = Math.max(delay, 250);
  for (let i = 0; i < N(f, 5); i++) { const [bx, by] = FXK.inDisc(x, y, r * 0.7); sp(f, 'window_03', bx, by - 200, { size: 20, size1: 20, dy: 200, life: d * 0.7, delay: i * 40, tint: 0xe8e8ff, ease: 'Quad.easeIn' }); sp(f, 'smoke_04', bx, by, { size: 20, size1: 70, life: 380, delay: d * 0.7 + i * 40, tint: 0x8a6cff, a0: 0.6 }); }
});
PROJ.eventBus = { head: 'trace_03', core: 'spark_05', w: 1.4, h: 2.4, orient: true, deco: (f, s, dt) => { if (every(s, '_d', dt, 0.04)) puff(f, s, 'spark_05', 0xe8e8ff, { s0: 36, s1: 8, life: 0.25 }); } };
rec('area', 'carpetRun', (f, { x, y, a, len, w, delay }) => {
  const ww = w || 140, n = Math.min(N(f, 7), Math.ceil(len / 100));
  teleG(f, delay, 0xff6a3a, rectPts(x, y, a, len, ww));
  for (let i = 0; i < n; i++) { const [px, py] = alongAt(x, y, a, (len * (i + 0.5)) / n); sp(f, 'flare_01', px, py, { size: ww * 0.4, size1: ww * 1.1, life: 360, delay: delay + i * 55, tint: 0xffb347 }); sp(f, 'smoke_04', px, py, { size: 30, size1: 90, life: 420, delay: delay + i * 55, tint: 0x8a6cff, a0: 0.5 }); } // blasts march
});
rec('buff', 'breaker', (f, { x, y }) => {
  sp(f, 'circle_03', x, y - 40, { size: 70, size1: 180, life: 420, tint: 0x8a6cff });
  sp(f, 'window_03', x, y - 100, { size: 20, size1: 44, rot: -0.6, spin: 1.2, life: 360, tint: 0xe8e8ff, ease: 'Back.easeOut' }); // switch flick
});
rec('circle', 'serverCrash', (f, { x, y, r, delay }) => {
  const d = Math.max(delay, 400);
  SHAPES.ring(f, x, y, r, { life: d, tint: 0x8a6cff, a0: 0.6, depth: GROUND });
  for (let i = 0; i < N(f, 8); i++) { const [bx, by] = FXK.inDisc(x, y, r * 0.9); sp(f, 'spark_05', bx, by, { size: 26, size1: 46, life: 160, delay: rnd(0, d), tint: 0xe8e8ff }); } // static
  sp(f, 'window_04', x, y - 20, { size: r * 1.6, size1: r * 0.4, life: 300, delay: d, tint: 0x8a6cff }); // glitch collapse
});
const migrate = (f, x, y) => { if (f.scene.time.now - (f._cmAt || -1e9) < 250) return; f._cmAt = f.scene.time.now; cloud(f, x, y + 14, 8); sp(f, 'circle_03', x, y, { size: 150, size1: 60, life: 520, tint: 0xe8e8ff, depth: GROUND }); };
rec('buff', 'cloudMigrate', (f, { x, y }) => migrate(f, x, y));
rec('circle', 'landSlam', (f, { x, y, r }) => {
  SHAPES.ring(f, x, y, r, { life: 360, tint: 0xffffff, depth: GROUND });
  sp(f, 'dirt_01', x, y, { size: r * 0.5, size1: r * 2.2, life: 480, tint: 0xc8a165, add: false, a0: 0.7, depth: GROUND });
  sp(f, 'star_09', x, y - 20, { size: 40, size1: r * 1.4, life: 300, tint: 0x8a6cff });
});

// ───────────── Cloudy ─────────────
rec('area', 'autoscale', (f, { x, y, a, len, ang: wd, delay }) => {
  const w = toRad(wd, 1.2);
  teleG(f, delay, 0x3fc6ff, [[x, y], ...Array.from({ length: 8 }, (_, i) => { const t = a - w / 2 + (w * i) / 7; return [x + Math.cos(t) * len, y + Math.sin(t) * len]; })]);
  for (let i = 0; i < N(f, 7); i++) { const t = a + (i / 6 - 0.5) * w, [px, py] = alongAt(x, y, t, len * 0.3); sp(f, 'spark_05', px, py, { size: 36, rot: t, dx: Math.cos(t) * len * 0.6, dy: Math.sin(t) * len * 0.6, life: 260, delay: delay + i * 20, tint: 0x9fe8ff }); }
});
PROJ.coldStorage = { head: 'flare_01', core: 'star_08', w: 1.6, h: 1.6, spin: 3, deco: (f, s, dt) => { if (every(s, '_d', dt, 0.03)) puff(f, s, 'star_04', 0x8fd8ff, { s0: 28, s1: 6, life: 0.4 }); } };
rec('buff', 'regionSwitch', (f, { x, y, color }) => {
  sp(f, 'circle_03', x, y - 100, { size: 40, size1: 110, spin: TAU, life: 520, tint: color });
  sp(f, 'smoke_03', x, y - 100, { size: 20, size1: 60, life: 520, tint: color, a0: 0.9 }); // the cloud icon changes colour
});
rec('dash', 'spotHop', (f, { x0, y0, x1, y1 }) => { lineSteps(x0, y0, x1, y1, N(f, 4), (x, y, k) => sp(f, 'smoke_03', x, y - 20, { size: 30, size1: 80, life: 420, delay: k * 120, tint: 0xf2f6ff, add: false, a0: 0.7 })); sp(f, 'star_09', x1, y1 - 30, { size: 20, size1: 110, life: 260, tint: 0x3fc6ff }); });
rec('buff', 'loadSpike', (f, { x, y }) => {
  for (let i = 0; i < N(f, 6); i++) sp(f, 'trace_06', x + rnd(-40, 40), y - 20 - i * 16, { size: 90, sx: 0.06, rot: 0, dy: -50, life: 360, delay: i * 40, tint: 0x9fe8ff });
  for (let i = 0; i < 6; i++) sp(f, 'window_01', x + (i - 2.5) * 12, y - 66, { size: 8, size1: 8, life: 560, delay: i * 70, tint: i % 2 ? 0x59e08a : 0xff4040, a0: 0.9 }); // server LEDs flicker
});
rec('area', 'orbital', (f, { x, y, a, len, w, delay }) => {
  const ww = w || 140, [ex, ey] = alongAt(x, y, a, len);
  teleG(f, delay, 0x3fc6ff, rectPts(x, y, a, len, ww));
  const n = Math.min(N(f, 7), Math.ceil(len / 140));
  for (let i = 0; i < n; i++) { const [px, py] = alongAt(x, y, a, (len * (i + 0.5)) / n); sp(f, 'light_01', px, py - 260, { size: 120, sx: 0.5, sy: 3.4, life: 360, delay: delay + i * 40, tint: 0xbfeaff }); SHAPES.ring(f, px, py, ww * 0.8, { life: 360, delay: delay + i * 40, tint: 0x3fc6ff, depth: GROUND }); } // sky beams, impact rings
  sp(f, 'circle_03', ex, ey, { size: 40, size1: ww * 1.4, life: 420, delay: delay + n * 40, tint: 0xffffff });
});

// ───────────── Router ─────────────
PROJ.pingBurst = { head: 'window_01', core: 'star_09', w: 0.9, h: 0.9, spin: 4, deco: (f, s, dt) => { if (every(s, '_d', dt, 0.04)) puff(f, s, 'spark_05', 0x2ee6a6, { s0: 30, s1: 6, life: 0.3 }); } };
rec('circle', 'portScan', (f, { x, y, r, delay }) => {
  const d = Math.max(delay, 300);
  sp(f, 'twirl_01', x, y, { size: r * 2, size1: r * 2, spin: TAU, life: d + 200, tint: 0x2ee6a6, a0: 0.7, depth: GROUND }); // radar sweep
  SHAPES.ring(f, x, y, r, { life: d, tint: 0x2ee6a6, depth: GROUND });
  fbx(f, 'crosshair', x, y - 20, { size: r * 1.4, life: 450, delay: d, tint: 0x2ee6a6 });
});
rec('dash', 'networkPort', (f, { x0, y0, x1, y1 }) => { SHAPES.line(f, x0, y0 - 24, x1, y1 - 24, { tex: 'trace_03', w: 0.2, tint: 0x2ee6a6, life: 360 }); sp(f, 'spark_05', x1, y1 - 30, { size: 30, size1: 100, life: 240, tint: 0xffffff }); });
rec('buff', 'broadcast', (f, { x, y }) => { for (let i = 0; i < 3; i++) sp(f, 'circle_03', x, y - 60, { size: 40, size1: 220, life: 520, delay: i * 130, tint: 0x2ee6a6, a0: 0.8 }); gl(f, '📶', x, y - 120, { size: 26, dy: -20, life: 700 }); });

// ───────────── new fx kinds ─────────────
const at = (f, m) => (Number.isFinite(m.x) && Number.isFinite(m.y) ? { x: m.x, y: m.y } : f.posOf(m.id || m.sid));

function budget(f, m) {
  const p = at(f, m); if (!p || !f.onScreen(p.x, p.y, 200)) return;
  if (m.ev === 'break') { sp(f, 'star_09', p.x, p.y - 50, { size: 40, size1: 190, life: 360, tint: 0xff4040 }); sp(f, 'scratch_01', p.x, p.y - 50, { size: 110, rot: 0.7, life: 380, tint: 0xff9a3a }); f.number(p.x, p.y - 100, 'OVERDRAFT', 'self'); }
  else if (m.ev === 'restore') { sp(f, 'circle_03', p.x, p.y - 46, { size: 40, size1: 170, life: 460, tint: 0x2e7d5b }); f.number(p.x, p.y - 100, 'SOLVENT', 'heal'); }
  else sp(f, 'circle_03', p.x, p.y - 46, { size: 150, size1: 50, life: 340, tint: 0xf4e04d });
}

function rush(f, m) {
  if (![m.x0, m.y0, m.x1, m.y1].every(Number.isFinite)) return;
  if (!f.onScreen(m.x0, m.y0, 900) && !f.onScreen(m.x1, m.y1, 900)) return;
  const a = ang(m.x0, m.y0, m.x1, m.y1), len = Math.hypot(m.x1 - m.x0, m.y1 - m.y0), w = m.w || 150, ms = clamp(Number(m.ms) || 300, 100, 1500), col = colOf(m.color, 0x3f8cff);
  if (m.phase === 'wind') { teleG(f, Math.max(ms, 120), 0xff3b3b, rectPts(m.x0, m.y0, a, len, w)); return; } // red lane, shown to both teams
  if (m.phase === 'go') {
    const n = Math.min(N(f, 10), Math.ceil(len / 80));
    for (let i = 0; i < n; i++) {
      const k = (i + 0.5) / n, [px, py] = alongAt(m.x0, m.y0, a, len * k);
      sp(f, 'trace_06', px, py - 26, { size: 130, sx: 0.06, rot: a, life: 260, delay: ms * k, tint: 0xffffff, a0: 0.8 }); // speed lines and white wake
      sp(f, 'dirt_01', px, py, { size: 40, size1: 100, life: 420, delay: ms * k, tint: 0xc8a165, add: false, a0: 0.5, depth: GROUND });
      if (i % 2 === 0) sp(f, 'window_03', px, py - 60, { size: 26, size1: 34, rot: rnd(-0.3, 0.3), life: 520, delay: ms * k, tint: 0xfff1a8 }); // calendar pages
      sp(f, 'symbol_01', px, py, { size: 22, size1: 22, life: 700, delay: ms * k, tint: 0xff4a4a, a0: 0.9, depth: GROUND }); // trail of red date stamps
    }
    const ids = Array.isArray(m.ids) ? m.ids.slice(0, 6) : [];
    if (ids.length) loop(f, ms, 70, () => { for (const id of ids) { const q = f.posOf(id); if (q) sp(f, 'star_04', q.x, q.y - 40, { size: 24, size1: 8, life: 260, tint: col }); } }); // carried units in a tight fan
    return;
  }
  if (m.phase === 'land') {
    sp(f, 'circle_03', m.x1, m.y1, { size: 60, size1: 460, life: 420, tint: col, depth: GROUND });
    sp(f, 'star_09', m.x1, m.y1 - 30, { size: 40, size1: 300, life: 300, tint: 0xffffff });
    sp(f, 'dirt_01', m.x1, m.y1, { size: 80, size1: 360, life: 520, tint: 0xc8a165, add: false, a0: 0.7, depth: GROUND });
    for (const id of (Array.isArray(m.ids) ? m.ids.slice(0, 6) : [])) { const q = f.posOf(id); if (q) sp(f, 'flare_01', q.x, q.y - 40, { size: 30, size1: 110, life: 300, tint: 0xfff1a8 }); }
  }
}

function flight(f, m) {
  const p = f.posOf(m.sid); if (!p || !f.onScreen(p.x, p.y, 250)) return;
  if (m.on) migrate(f, p.x, p.y + 46);
  else if (m.why === 'downed') { cloud(f, p.x, p.y + 20, 5); sp(f, 'star_09', p.x, p.y - 40, { size: 30, size1: 150, life: 300, tint: 0xff4040 }); f.number(p.x, p.y - 100, 'GROUNDED', 'self'); }
  else cloud(f, p.x, p.y + 20, 3);
}

let hopWin = 0, hopN = 0;
function hop(f, m) {
  if (![m.x0, m.y0, m.x1, m.y1].every(Number.isFinite)) return;
  const now = f.scene.time.now;
  if (now - hopWin > 1000) { hopWin = now; hopN = 0; }
  if (++hopN > 12 || (!f.onScreen(m.x0, m.y0, 300) && !f.onScreen(m.x1, m.y1, 300))) return; // 12 per second client cap
  const d = ((clamp(m.n | 0, 1, 4)) - 1) * 40, col = colOf(m.color, 0x2ee6a6);
  SHAPES.line(f, m.x0, m.y0 - 40, m.x1, m.y1 - 40, { tex: 'trace_03', w: 0.1, life: 120, delay: d, tint: col, a0: 0.9 });
  sp(f, 'spark_05', m.x1, m.y1 - 40, { size: 20, size1: 60, life: 160, delay: d, tint: 0xffffff });
}

// CV pickups: live fx-only objects (own cap per champion on the server, so not counted in MAX_OBJ_PER_TEAM).
function cvObj(f, m) {
  if (!m.oid || ![m.x, m.y].every(Number.isFinite)) return;
  const e = f._mkLive(`cv:${m.oid}`, m, m.ms > 0 ? m.ms : 12000, false);
  e.kind = 'cv'; e.fade = 1500;
  const mine = m.team === f.scene.myTeam, col = mine ? 0xff6fae : 0xc9d1dc;
  const glow = e.img('moba-glow', col, true, D.fx - 0.2), paper = e.img('symbol_01', 0xffffff, false, D.fx), ring = e.img('circle_03', col, true, GROUND);
  const ph = rnd(0, TAU);
  glow.setDisplaySize(70, 70);
  e.upd = (dt) => {
    const bob = Math.sin(e.t / 300 + ph) * 4;
    paper.setPosition(m.x, m.y - 26 + bob).setDisplaySize(34, 34).setRotation(Math.sin(e.t / 500 + ph) * 0.2).setAlpha(e.vis);
    glow.setPosition(m.x, m.y - 26 + bob).setAlpha(0.45 * e.vis);
    ring.setPosition(m.x, m.y).setDisplaySize(64 + 6 * Math.sin(e.t / 400 + ph), 64 + 6 * Math.sin(e.t / 400 + ph)).setAlpha(0.7 * e.vis);
  };
  e.end = () => {
    if (e.by === 'take') {
      const q = f.posOf(e.who);
      sp(f, 'star_09', m.x, m.y - 26, { size: 20, size1: 120, life: 300, tint: 0xffe0ef });
      sp(f, 'symbol_01', m.x, m.y - 26, { size: 34, size1: 12, dx: q ? q.x - m.x : 0, dy: q ? q.y - 40 - (m.y - 26) : -50, life: 360, tint: 0xff6fae });
    } else if (e.by === 'deny') {
      sp(f, 'symbol_01', m.x, m.y - 26, { size: 34, size1: 8, spin: 3, life: 420, tint: 0xff4040, a0: 0.9 }); // crumple
      sp(f, 'smoke_04', m.x, m.y - 10, { size: 20, size1: 80, life: 380, tint: 0x555566, add: false, a0: 0.6 });
    }
  };
}

/** Called first by MobaFx.handle; true = consumed, false = let the default handler run. */
export function b2Fx(f, m) {
  switch (m.k) {
    case 'budget': budget(f, m); return true;
    case 'rush': rush(f, m); return true;
    case 'flight': flight(f, m); return true;
    case 'hop': hop(f, m); return true;
    case 'obj': if (m.kind === 'cv') { cvObj(f, m); return true; } return false;
    case 'objEnd': { const e = f.live.get(`cv:${m.oid}`); if (!e) return false; e.by = m.by || 'expire'; e.who = m.id; if (e.by === 'expire') f._drop(e); else f._endLive(e.key, false); return true; }
    case 'ccBlock':
      if (m.why !== 'unstoppable') return false;
      if (Number.isFinite(m.x) && f.onScreen(m.x, m.y, 200)) { f.number(m.x, m.y - 70, 'UNSTOPPABLE', 'info'); sp(f, 'circle_03', m.x, m.y - 40, { size: 40, size1: 150, life: 340, tint: 0xffffff }); }
      return true;
    case 'stance': {
      if (champOf(f, m.sid) !== 'cloudy') return false;
      const p = f.posOf(m.sid);
      if (p) STANCE_CLOUDY(f, p, m.name);
      return true;
    }
    default: return false;
  }
}
const STANCE_CLOUDY = (f, p, name) => { if (f.onScreen(p.x, p.y, 200)) FXK.TABLES.buff.regionSwitch(f, { x: p.x, y: p.y, color: name === 'core' ? 0x2a5cff : 0x3fc6ff }); };
