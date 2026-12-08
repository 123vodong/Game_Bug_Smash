// MobaFx — transient Team Mode visuals: skillshots, homing auto-attack shots,
// melee swings, ground telegraphs that fill over `delay` then burst, dash / blink
// trails, buff + heal bursts, hit sparks, death puffs, explosions, floating
// damage numbers and "+N gold" popups.
// v2: persistent zones (`fx zone`, pulse each tick), knockback dust trails +
// wall "BONK" impacts (`fx knock`), pet zap beams (`fx petatk`), textured
// skillshots (looks.js projectileKey -> phones / brooms / boxes, rotated to travel).
// v4: setQuality(low) — lower particle / number caps and half the sparks; an auto-attack
// shot whose target vanished (hidden in a bush / removed) fizzles instead of landing.
//
// Everything high-frequency (particles, numbers, projectile parts) comes from
// fixed-size pools — nothing grows without bound. Rare effects (telegraphs,
// skull popups) are created and destroyed.
import { D, FONT, clamp, LOOKS, shakeCam, calmPrefs } from './mobaGfx.js';
import { PROJ, LIVE, V6, SUPPRESS, CCFX, castFx, segDist } from './SkillFx.js';
import { handleB1 } from './Batch1Fx.js';
import { b2Fx } from './Batch2Fx.js';
import { handleB3, makeB3State } from './Batch3Fx.js';

const MAX_PARTS = 260, MAX_PARTS_LOW = 110;
const MAX_NUMS = 44, MAX_NUMS_LOW = 22;
const MAX_ZONES = 14;
const MAX_OBJ_PER_TEAM = 14; // V4: persistent fx-only objects (walls, portals, pins, beacons) per team
const ADD = 1; // Phaser.BlendModes.ADD
const NORMAL = 0;

const NUM_STYLE = {
  dealt: { color: '#ffffff', size: 20, stroke: '#000000', rise: 46, life: 0.85 },
  big:   { color: '#ffe08a', size: 25, stroke: '#3a2400', rise: 52, life: 0.95 },
  crit:  { color: '#ff5a1f', size: 28, stroke: '#2b0800', rise: 60, life: 1.05 },
  self:  { color: '#ff4d4d', size: 24, stroke: '#2a0000', rise: 50, life: 0.95 },
  ally:  { color: '#c3d2e8', size: 15, stroke: '#000000', rise: 36, life: 0.7 },
  heal:  { color: '#7ed957', size: 20, stroke: '#002a00', rise: 44, life: 0.95 },
  gold:  { color: '#ffd23f', size: 20, stroke: '#2a1c00', rise: 62, life: 1.2 },
  info:  { color: '#ffd23f', size: 22, stroke: '#000000', rise: 70, life: 1.5 },
};

export class MobaFx {
  /** posOf(id) → {x, y} aim point of a live entity, or null. */
  constructor(scene, posOf) {
    this.scene = scene;
    this.posOf = posOf;
    this.parts = []; this.pool = [];
    this.nums = []; this.numPool = [];
    this.shots = [];
    this.zones = [];
    this.coins = [];
    this.low = false; this._maxParts = MAX_PARTS; this._maxNums = MAX_NUMS; this._skip = 0;
    // v6 kit fx: persistent entities keyed by oid / tid / lid / sid (`obj:ob_3`, `tether:t1` ...)
    this.live = new Map();
    this.alias = new Map();      // oid / pair id -> live key (portal pairs share one entity)
    this.objState = new Map();   // turret oid -> { h (heat tenths), ang, kick } read by UnitView
    this.serveStyle = 'servePlain';
    this.b3 = makeB3State(); // batch 3 (arena / ticket / attach / ricochet / grapple) state read by the HUD and views
    // v6.1: CC bookkeeping. ccInfo `${id}|${type}` -> { sid, until, ms } (read by ChampionView for the charm / taunt line to the source);
    // ccFxAt / missAt throttle apply and MISS visuals; gpings = active global warning lines (the HUD may draw the minimap line from them);
    // ghostUntil = champion id -> scene time until which the body is drawn at 35% alpha (dash / blink `ghost:1`).
    this.ccInfo = new Map(); this.ccFxAt = new Map(); this.missAt = new Map(); this.gpings = []; this.ghostUntil = new Map();
    this._lastBoom = null; this._boomN = 0;
    scene.events?.once?.('shutdown', () => this.destroyAll());
    scene.events?.once?.('destroy', () => this.destroyAll());
  }

  /** v4 quality: low effects → smaller caps, every other spark / dust particle dropped. */
  setQuality(low) {
    this.low = !!low;
    this._maxParts = low ? MAX_PARTS_LOW : MAX_PARTS;
    this._maxNums = low ? MAX_NUMS_LOW : MAX_NUMS;
  }

  onScreen(x, y, m = 140) {
    const v = this.scene.cameras.main.worldView;
    return x > v.x - m && x < v.right + m && y > v.y - m && y < v.bottom + m;
  }

  // ───────────────────────── pooled images ─────────────────────────
  _img(tex, tint, blend, depth) {
    let img = this.pool.pop();
    if (!img) img = this.scene.add.image(0, 0, tex);
    else if (img.texture.key !== tex) img.setTexture(tex);
    img.setVisible(true).setTint(tint ?? 0xffffff).setBlendMode(blend || NORMAL).setDepth(depth ?? D.fx)
      .setOrigin(0.5).setRotation(0).setAlpha(1).setScale(1);
    return img;
  }
  _release(img) {
    if (!img || !img.scene) return;
    img.setVisible(false);
    this.pool.push(img);
  }

  /** One particle. Sizes in px (s0 → s1), alpha a0 → a1 over `life` seconds. */
  part(x, y, o) {
    if (this.parts.length >= this._maxParts) return null;
    if (this.low && o.tex === 'moba-spark' && (this._skip ^= 1)) return null;
    const img = this._img(o.tex || 'moba-glow', o.tint, o.add ? ADD : NORMAL, o.depth);
    if (o.rot) img.setRotation(o.rot);
    if (o.ox != null) img.setOrigin(o.ox, 0.5);
    const p = {
      img, x, y, vx: o.vx || 0, vy: o.vy || 0, g: o.g || 0, drag: o.drag || 0, t: -(o.delay || 0),
      life: o.life || 0.5, s0: o.s0 ?? 32, s1: o.s1 ?? 0, a0: o.a0 ?? 1, a1: o.a1 ?? 0,
      w: o.w || 1, h: o.h || 1, vr: o.vr || 0,
    };
    img.setPosition(x, y);
    this._applyPart(p, 0);
    if (p.t < 0) img.setVisible(false);
    this.parts.push(p);
    return p;
  }
  _applyPart(p, k) {
    const s = (p.s0 + (p.s1 - p.s0) * k) / (p.img.width || 64);
    p.img.setScale(s * p.w, s * p.h);
    p.img.setAlpha(Math.max(0, p.a0 + (p.a1 - p.a0) * k));
  }

  // ───────────────────────── numbers ─────────────────────────
  /** Floating text (damage, heal, gold). Culled when off-screen. */
  number(x, y, str, kind = 'dealt') {
    if (this.quiet || !this.onScreen(x, y, 40)) return;
    const st = NUM_STYLE[kind] || NUM_STYLE.dealt;
    if (this.nums.length >= this._maxNums) {
      const old = this.nums.shift();
      old.txt.setVisible(false); this.numPool.push(old.txt);
    }
    let txt = this.numPool.pop();
    if (!txt) {
      txt = this.scene.add.text(0, 0, '', {
        fontFamily: FONT, fontSize: 20, color: '#ffffff', stroke: '#000000', strokeThickness: 4,
      }).setOrigin(0.5);
    }
    if (txt._kind !== kind) {
      txt._kind = kind;
      txt.setStyle({ fontFamily: FONT, fontSize: `${st.size}px`, color: st.color, stroke: st.stroke, strokeThickness: 4 });
    }
    txt.setText(str);
    const jx = (Math.random() - 0.5) * 28;
    txt.setVisible(true).setDepth(D.numbers).setPosition(x + jx, y).setAlpha(1).setScale(0.5);
    this.nums.push({ txt, x: x + jx, y, t: 0, life: st.life, rise: st.rise });
  }

  /** Round 2: the end screen is up — drop floating numbers and stop new ones. */
  clearNumbers() {
    this.quiet = true;
    for (const n of this.nums) { n.txt.setVisible(false); this.numPool.push(n.txt); }
    this.nums.length = 0;
  }

  // ───────────────────────── projectiles ─────────────────────────
  /** Skillshot from `fx {k:'proj'}`. */
  skillshot(m, pierce = false, tex = null, style = null) {
    const L = style ? PROJ[style] : null;
    if (L && L.keepTex === undefined && L.head && !this.scene.textures.exists(`vfx-${L.head}`)) return this._skillshotBase(m, pierce, tex, null);
    return this._skillshotBase(m, pierce, L && L.keepTex ? tex : (L ? null : tex), L);
  }

  _skillshotBase(m, pierce, tex, L) {
    const len = Math.hypot(m.dx, m.dy) || 1;
    const ux = m.dx / len, uy = m.dy / len;
    const speed = Number.isFinite(m.speed) && m.speed > 0 ? m.speed : 1500;
    const range = clamp(Number.isFinite(m.range) ? m.range : 900, 50, 3000);
    // Cull shots whose whole flight is off-screen (bot fans across the map), cap the rest.
    const mid = range / 2;
    if (!this.onScreen(m.x, m.y, 300) && !this.onScreen(m.x + ux * range, m.y + uy * range, 300)
      && !this.onScreen(m.x + ux * mid, m.y + uy * mid, 300 + mid)) return;
    if (this._skillShots() >= 60) return;
    const width = clamp(Number.isFinite(m.width) ? m.width : 70, 20, 220);
    const color = Number.isFinite(m.color) ? m.color : 0x39c2ff;
    const ang = Math.atan2(uy, ux);
    let head, core, spin = 0;
    if (L && L.head) {
      // v5 styled head (Kenney sprite) — see SkillFx.PROJ
      head = this._img(`vfx-${L.head}`, color, ADD, D.fxTop);
      head.setDisplaySize(width * (L.w || 1.6), width * (L.h || 1.6)).setAlpha(0.95);
      if (L.orient) head.setRotation(ang);
      core = this._img(`vfx-${L.core || L.head}`, 0xffffff, ADD, D.fxTop);
      core.setDisplaySize(width * (L.w || 1.6) * 0.6, width * (L.h || 1.6) * 0.6);
      if (L.orient) core.setRotation(ang);
      spin = L.spin || 0;
    } else if (tex) {
      // Thrown object (phone, broom, parcel...) rotated to its travel direction over a soft colored glow.
      head = this._img('moba-glow', color, ADD, D.fxTop);
      head.setDisplaySize(width * 1.5, width * 1.5).setAlpha(0.8);
      const ps = LOOKS.mod?.PROJ_STYLE?.[tex];
      spin = Number.isFinite(ps?.spin) ? ps.spin : 0;
      core = this._img(tex, 0xffffff, NORMAL, D.fxTop + 0.1).setRotation(ps?.upright ? 0 : ang);
      const fw = core.frame?.width || 64, fh = core.frame?.height || 64;
      core.setScale(clamp(width * 1.05, 40, 96) / Math.max(1, fw, fh));
    } else {
      head = this._img('moba-glow', color, ADD, D.fxTop);
      head.setDisplaySize(width * 1.9, width * 1.9);
      core = this._img('moba-glow', 0xffffff, ADD, D.fxTop);
      core.setDisplaySize(width * 0.75, width * 0.75);
    }
    const trail = this._img('moba-glow', color, ADD, D.fx).setOrigin(0.92, 0.5).setRotation(ang);
    this.shots.push({
      kind: 'skill', head, core, trail, x0: m.x, y0: m.y, x: m.x, y: m.y, ux, uy, speed, range, dist: 0,
      width, color, pierce: !!(pierce || m.boomerang), boomerang: !!m.boomerang, sid: m.sid || '', returning: false, t: 0, spin,
      deco: L && L.deco ? L.deco : null, end: L && L.end ? L.end : null, headSpin: !!(L && L.head && L.spin), orient: !!(L && L.orient),
    });
  }

  /** Homing auto-attack shot toward entity `targetId`. */
  _skillShots() { let n = 0; for (const s of this.shots) if (s.kind === 'skill') n++; return n; }

  basic(x, y, targetId, color, size = 14, speed = 1250) {
    if (this.shots.length - this._skillShots() > 90) return;
    const head = this._img('moba-glow', color, ADD, D.fxTop);
    head.setDisplaySize(size * 2.4, size * 2.4);
    const core = this._img('moba-glow', 0xffffff, ADD, D.fxTop);
    core.setDisplaySize(size, size);
    this.shots.push({ kind: 'basic', head, core, x, y, target: targetId, tx: x, ty: y, speed, color, size, t: 0 });
  }

  /** A `hit` arrived near an in-flight skillshot of the same color → end it there. */
  endShotNear(x, y, color) {
    let best = null, bd = 190;
    for (const s of this.shots) {
      if (s.kind !== 'skill' || s.pierce || s.done) continue;
      if (Number.isFinite(color) && s.color !== color) continue;
      const d = Math.hypot(s.x - x, s.y - y);
      if (d < bd) { bd = d; best = s; }
    }
    if (best) { best.done = true; this._endShot(best, x, y); }
  }

  _endShot(s, x, y) {
    s.gfx?.destroy();
    this._release(s.head); this._release(s.core); this._release(s.trail);
    s.head = s.core = s.trail = null;
    if (s.end && this.onScreen(x, y)) s.end(this, s, x, y);
    if (this.onScreen(x, y)) {
      this.part(x, y, { tint: s.color, add: true, s0: (s.width || s.size * 2) * 1.4, s1: (s.width || s.size * 2) * 2.2, a0: 0.9, life: 0.18 });
      this.sparks(x, y, s.color, s.kind === 'skill' ? 6 : 3, s.kind === 'skill' ? 160 : 90);
    }
  }

  // ───────────────────────── one-shot effects ─────────────────────────
  sparks(x, y, color, n = 6, speed = 140) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = speed * (0.5 + Math.random() * 0.7);
      this.part(x, y, {
        tex: 'moba-spark', tint: color, add: true, vx: Math.cos(a) * v, vy: Math.sin(a) * v, drag: 4,
        s0: 16 + Math.random() * 6, s1: 3, life: 0.28 + Math.random() * 0.15, vr: (Math.random() - 0.5) * 12,
      });
    }
  }

  hit(x, y, color) {
    if (this.live.size) this._wallHit(x, y);
    if (!this.onScreen(x, y)) return;
    this.part(x, y, { tint: color ?? 0xffffff, add: true, s0: 46, s1: 70, a0: 0.85, life: 0.16 });
    this.sparks(x, y, color ?? 0xffffff, 6, 150);
  }

  slash(fx, fy, tx, ty, color) {
    if (!this.onScreen(tx, ty)) return;
    const ang = Math.atan2(ty - fy, tx - fx);
    this.part(tx - Math.cos(ang) * 10, ty - Math.sin(ang) * 10, {
      tex: 'moba-slash', tint: color ?? 0xffffff, add: true, rot: ang, s0: 64, s1: 92, a0: 1, life: 0.17,
    });
    this.sparks(tx, ty, color ?? 0xffffff, 3, 110);
  }

  /** Ground telegraph that fills over `delay` ms, then bursts. */
  telegraph(m, noBurst = false) {
    const r = clamp(Number.isFinite(m.r) ? m.r : 200, 20, 1000);
    const delay = clamp(Number.isFinite(m.delay) ? m.delay : 0, 0, 5000);
    const color = Number.isFinite(m.color) ? m.color : 0xff5e5e;
    if (!this.onScreen(m.x, m.y, r + 200)) return;
    if (delay <= 30) { if (!noBurst) this.burst(m.x, m.y, r, color); return; }
    const s = this.scene;
    const g = s.add.graphics().setDepth(D.ground + 0.3);
    g.fillStyle(color, 0.1); g.fillCircle(m.x, m.y, r);
    g.lineStyle(4, color, 0.95); g.strokeCircle(m.x, m.y, r);
    const inner = Number.isFinite(m.inner) && m.inner > 0 ? clamp(m.inner, 10, r - 10) : 0; // v6.1 donut: dashed inner outline, centre is safe
    if (inner) { g.lineStyle(3, color, 0.9); for (let i = 0; i < 24; i += 2) { g.beginPath(); g.arc(m.x, m.y, inner, (i / 24) * Math.PI * 2, ((i + 1) / 24) * Math.PI * 2); g.strokePath(); } }
    const fill = s.add.image(m.x, m.y, 'moba-disc').setTint(color).setDepth(D.ground + 0.4).setAlpha(inner ? 0.16 : 0.3).setScale(0.01);
    s.tweens.add({
      targets: fill, scale: (2 * r) / 128, duration: delay, ease: 'Linear',
      onComplete: () => { fill.destroy(); g.destroy(); if (!noBurst) this.burst(m.x, m.y, r, color); },
    });
  }

  burst(x, y, r, color) {
    if (!this.onScreen(x, y, r + 100)) return;
    this.part(x, y, { tex: 'moba-disc', tint: color, s0: r * 2, s1: r * 2.06, a0: 0.5, a1: 0, life: 0.32, depth: D.ground + 0.5 });
    this.part(x, y, { tex: 'moba-ring', tint: color, add: true, s0: r * 1.8, s1: r * 2.35, a0: 1, life: 0.38 });
    this.part(x, y, { tint: 0xffffff, add: true, s0: r * 0.5, s1: r * 1.2, a0: 0.6, life: 0.2 });
    const n = Math.min(16, 6 + Math.round(r / 40));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.3, v = r * (1.6 + Math.random());
      this.part(x, y, {
        tex: 'moba-spark', tint: color, add: true, vx: Math.cos(a) * v, vy: Math.sin(a) * v, drag: 3,
        s0: 22, s1: 4, life: 0.42,
      });
    }
  }

  dash(m) {
    this.markGhost(m);
    const { x0, y0, x1, y1 } = m;
    if (![x0, y0, x1, y1].every(Number.isFinite)) return;
    if (!this.onScreen(x0, y0, 400) && !this.onScreen(x1, y1, 400)) return;
    const color = Number.isFinite(m.color) ? m.color : 0xffffff;
    const len = Math.hypot(x1 - x0, y1 - y0), ang = Math.atan2(y1 - y0, x1 - x0);
    this.part((x0 + x1) / 2, (y0 + y1) / 2 - 40, {
      tint: color, add: true, rot: ang, s0: 46, s1: 30, w: Math.max(1, len / 46), a0: 0.75, life: 0.32,
    });
    for (let i = 0; i <= 5; i++) {
      const k = i / 5;
      this.part(x0 + (x1 - x0) * k, y0 + (y1 - y0) * k - 44, {
        tint: color, add: true, s0: 64, s1: 20, a0: 0.55, life: 0.22 + k * 0.2,
      });
    }
    this.part(x0, y0, { tex: 'moba-ring', tint: color, add: true, s0: 40, s1: 110, a0: 0.9, life: 0.3 });
  }

  blink(m) {
    this.markGhost(m);
    const { x0, y0, x1, y1 } = m;
    if (![x0, y0, x1, y1].every(Number.isFinite)) return;
    for (const [x, y, big] of [[x0, y0, false], [x1, y1, true]]) {
      if (!this.onScreen(x, y)) continue;
      this.part(x, y - 44, { tint: 0xd8f0ff, add: true, s0: big ? 70 : 110, s1: big ? 150 : 20, a0: 0.9, life: 0.3 });
      this.part(x, y - 44, { tex: 'moba-ring', tint: 0x9fdcff, add: true, s0: 30, s1: 140, a0: 1, life: 0.32 });
      this.sparks(x, y - 44, 0xbfe6ff, 8, 220);
    }
  }

  buff(x, y, color) {
    if (!this.onScreen(x, y)) return;
    this.part(x, y, { tex: 'moba-ring', tint: color, add: true, s0: 40, s1: 170, h: 0.4, a0: 1, life: 0.42, depth: D.ground + 0.6 });
    for (let i = 0; i < 8; i++) {
      this.part(x + (Math.random() - 0.5) * 70, y - Math.random() * 60, {
        tex: 'moba-spark', tint: color, add: true, vy: -90 - Math.random() * 80, s0: 16, s1: 4,
        life: 0.6 + Math.random() * 0.3, delay: Math.random() * 0.15,
      });
    }
  }

  heal(m) {
    const r = clamp(Number.isFinite(m.r) ? m.r : 200, 30, 1200);
    if (!this.onScreen(m.x, m.y, r)) return;
    const color = Number.isFinite(m.color) ? m.color : 0x7ed957;
    this.part(m.x, m.y, { tex: 'moba-ring', tint: color, add: true, s0: r * 0.4, s1: r * 2, h: 0.45, a0: 0.9, life: 0.5, depth: D.ground + 0.6 });
    this.part(m.x, m.y, { tex: 'moba-disc', tint: color, s0: r * 2, s1: r * 2, h: 0.45, a0: 0.18, life: 0.45, depth: D.ground + 0.5 });
    for (let i = 0; i < 10; i++) {
      const a = Math.random() * Math.PI * 2, d = Math.random() * r * 0.8;
      this.part(m.x + Math.cos(a) * d, m.y + Math.sin(a) * d * 0.5 - 30, {
        tex: 'moba-plus', tint: color, vy: -70 - Math.random() * 50, s0: 20, s1: 8, life: 0.7, delay: Math.random() * 0.2,
      });
    }
  }

  /** Small "your order" marker on the floor. */
  clickMark(x, y, attack) {
    const c = attack ? 0xff4a4a : 0x7ed957;
    this.part(x, y, { tex: 'moba-ring', tint: c, s0: 54, s1: 14, h: 0.45, a0: 1, life: 0.32, depth: D.ground + 0.7 });
  }

  unitDeath(x, y, size = 44, color = 0xcfd6e0) {
    if (!this.onScreen(x, y)) return;
    const n = size > 100 ? 14 : 7;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = 30 + Math.random() * 60;
      this.part(x, y, {
        tint: 0x9aa4b4, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.6 - 20, s0: size * 0.5, s1: size * 1.1,
        a0: 0.55, life: 0.45 + Math.random() * 0.2,
      });
    }
    this.sparks(x, y, color, size > 100 ? 14 : 5, 160 + size);
  }

  champDeath(x, y, color) {
    if (!this.onScreen(x, y)) return;
    this.unitDeath(x, y - 40, 70, color);
    const s = this.scene;
    const t = s.add.text(x, y - 60, '💀', { fontSize: 38 }).setOrigin(0.5).setDepth(D.numbers);
    s.tweens.add({ targets: t, y: y - 150, alpha: 0, duration: 1300, ease: 'Cubic.easeOut', onComplete: () => t.destroy() });
  }

  explosion(x, y, big) {
    if (!this.onScreen(x, y, 300)) return;
    const R = big ? 240 : 150;
    const calm = !calmPrefs().flashes; // EP-10: settings.flashes off → no white-out burst
    this.part(x, y, { tint: 0xffe2a0, add: true, s0: R, s1: R * 2.4, a0: calm ? 0.3 : 1, life: 0.35 });
    for (let i = 0; i < 3; i++) {
      this.part(x, y, { tex: 'moba-ring', tint: i || calm ? 0xff9a3c : 0xffffff, add: true, s0: 40, s1: R * (2 + i * 0.6), a0: 1, life: 0.45 + i * 0.12, delay: i * 0.06 });
    }
    for (let i = 0; i < (big ? 30 : 20); i++) {
      const a = Math.random() * Math.PI * 2, v = 200 + Math.random() * 380;
      this.part(x, y, {
        tex: 'moba-spark', tint: Math.random() < 0.5 ? 0xffb347 : 0xffe08a, add: true,
        vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120, g: 520, s0: 26, s1: 6, life: 0.7 + Math.random() * 0.4,
      });
    }
    for (let i = 0; i < (big ? 14 : 8); i++) {
      this.part(x + (Math.random() - 0.5) * R * 0.6, y - Math.random() * 40, {
        tint: 0x55595f, vy: -40 - Math.random() * 50, vx: (Math.random() - 0.5) * 40, s0: 60, s1: 150,
        a0: 0.5, life: 1.4 + Math.random() * 0.6, delay: 0.1 + Math.random() * 0.3,
      });
    }
  }

  levelUp(x, y, mine) {
    if (!this.onScreen(x, y)) return;
    this.part(x, y, { tex: 'moba-ring', tint: 0xffd23f, add: true, s0: 40, s1: 190, h: 0.42, a0: 1, life: 0.55, depth: D.ground + 0.6 });
    for (let i = 0; i < 10; i++) {
      this.part(x + (Math.random() - 0.5) * 80, y - Math.random() * 90, {
        tex: 'moba-spark', tint: 0xffd23f, add: true, vy: -120 - Math.random() * 60, s0: 18, s1: 4,
        life: 0.7, delay: Math.random() * 0.2,
      });
    }
    if (mine) this.number(x, y - 150, 'LEVEL UP!', 'info');
  }

  gold(x, y, n, targetId = null) {
    this.number(x, y - 60, `+${n}g`, 'gold');
    if (this.onScreen(x, y)) this.sparks(x, y - 50, 0xffd23f, 4, 90);
    if (targetId == null || !this.posOf) return;
    const tp = this.posOf(targetId);
    if (!tp) return;
    const dist = Math.hypot(tp.x - x, tp.y - y);
    if (dist < 30 || dist > 1650) return;
    const count = this.low ? 1 : (n >= 120 ? 3 : (n >= 45 ? 2 : 1));
    for (let i = 0; i < count; i++) {
      if (this.coins.length >= 16) break;
      const img = this._img('moba-disc', 0xffd23f, ADD, D.fxTop);
      img.setDisplaySize(14, 14).setAlpha(0.95).setPosition(x, y - 36);
      this.coins.push({
        img, sx: x, sy: y - 36, ex: tp.x, ey: tp.y - 38, targetId,
        t: -(i * 0.05), dur: 0.42 + i * 0.04, apex: 54 + i * 16,
        lat: (i - (count - 1) * 0.5) * 34,
      });
    }
  }

  /** 2D parity VFX for active [1] items (`stasis`, `cleanse`, `veil`). */
  itemAct(m) {
    const p = (m.id != null ? this.posOf(m.id) : null) || (Number.isFinite(m.x) && Number.isFinite(m.y) ? { x: m.x, y: m.y } : null);
    if (!p || !this.onScreen(p.x, p.y, 200)) return;
    if (m.item === 'stasis') {
      this.part(p.x, p.y - 24, { tex: 'moba-ring', tint: 0xffd23f, add: true, s0: 40, s1: 145, a0: 1, life: 0.45 });
      this.sparks(p.x, p.y - 28, 0xfff3a8, 10, 170);
      this.number(p.x, p.y - 104, 'STASIS', 'info');
    } else if (m.item === 'cleanse') {
      this.part(p.x, p.y, { tex: 'moba-ring', tint: 0x39ff14, add: true, s0: 36, s1: 175, h: 0.45, a0: 1, life: 0.42, depth: D.ground + 0.6 });
      this.sparks(p.x, p.y - 30, 0x6cffd6, 10, 190);
      this.number(p.x, p.y - 104, 'CLEANSED', 'heal');
    } else if (m.item === 'veil') {
      this.part(p.x, p.y - 24, { tex: 'moba-ring', tint: 0xb084ff, add: true, s0: 45, s1: 155, a0: 0.9, life: 0.40 });
      this.sparks(p.x, p.y - 30, 0xb084ff, 10, 160);
    }
  }

  /** 2D parity VFX for core item passives (`crit`/`crit3`/`lifeline`/`thorns`/`frost`/`grievous`/`execute`/`anti_shield`/`overclock`). */
  itemProc(m) {
    const p = (m.id != null ? this.posOf(m.id) : null) || (Number.isFinite(m.x) && Number.isFinite(m.y) ? { x: m.x, y: m.y } : null);
    if (!p) return;
    switch (m.proc) {
      case 'crit':
      case 'crit3':
        if (this.onScreen(p.x, p.y, 160)) {
          this.part(p.x, p.y - 30, { tex: 'moba-slash', tint: 0xff5a1f, add: true, rot: 0.65, s0: 72, s1: 108, a0: 1, life: 0.22 });
          this.sparks(p.x, p.y - 30, 0xff9800, 8, 210);
          if (Number.isFinite(m.dmg) && m.dmg >= 1) this.number(p.x, p.y - 54, `${Math.round(m.dmg)}!`, 'crit');
        }
        break;
      case 'lifeline':
        this.burst(p.x, p.y - 24, 96, 0xffd23f);
        break;
      case 'thorns':
        if (Number.isFinite(m.x0) && Number.isFinite(m.y0)) {
          const x1 = Number.isFinite(m.x1) ? m.x1 : p.x;
          const y1 = Number.isFinite(m.y1) ? m.y1 : p.y;
          this.zap(m.x0, m.y0 - 30, x1, y1 - 30, 0xffb833);
        }
        if (this.onScreen(p.x, p.y, 160)) this.sparks(p.x, p.y - 30, 0xffb833, 6, 160);
        break;
      case 'frost':
        if (this.onScreen(p.x, p.y, 160)) {
          this.part(p.x, p.y, { tex: 'moba-ring', tint: 0x38bdf8, add: true, s0: 45, s1: 130, h: 0.45, a0: 0.95, life: 0.42, depth: D.ground + 0.6 });
          this.sparks(p.x, p.y - 24, 0x72f6ff, 6, 150);
        }
        break;
      case 'grievous':
        if (this.onScreen(p.x, p.y, 160)) this.sparks(p.x, p.y - 36, 0xff2e4c, 6, 140);
        break;
      case 'execute':
        if (this.onScreen(p.x, p.y, 160)) {
          this.part(p.x, p.y - 32, { tex: 'moba-slash', tint: 0xff1e3c, add: true, rot: 0.72, s0: 84, s1: 122, a0: 1, life: 0.24 });
          this.sparks(p.x, p.y - 32, 0xff1e3c, 8, 190);
        }
        break;
      case 'anti_shield':
        if (this.onScreen(p.x, p.y, 160)) {
          this.sparks(p.x, p.y - 32, 0x38e8ff, 6, 180);
          this.sparks(p.x, p.y - 32, 0xff4fa3, 6, 190);
          if (m.broke) {
            this.part(p.x, p.y - 26, { tex: 'moba-ring', tint: 0xff4fa3, add: true, s0: 45, s1: 155, a0: 0.95, life: 0.36 });
            this.number(p.x, p.y - 102, 'SHIELD BREAK', 'info');
          }
        }
        break;
      case 'overclock':
        if (this.onScreen(p.x, p.y, 160)) {
          this.part(p.x, p.y - 24, { tex: 'moba-ring', tint: 0xc44dff, add: true, s0: 40, s1: 115, a0: 0.9, life: 0.30 });
          this.sparks(p.x, p.y - 24, 0xe879f9, 5, 140);
        }
        break;
      default:
        break;
    }
  }

  /** 2D parity VFX for Code Augment procs (`chain_reaction`, `overload`/`overclock`, `last_stand`). */
  augProc(m) {
    const p = (m.id != null ? this.posOf(m.id) : (m.sid != null ? this.posOf(m.sid) : null))
      || (Number.isFinite(m.x) && Number.isFinite(m.y) ? { x: m.x, y: m.y } : null);
    if (!p) return;
    if (m.aug === 'chain_reaction') {
      const r = Number.isFinite(m.r) ? m.r : 140;
      this.burst(p.x, p.y, r, m.cascade ? 0xc44dff : 0x00e5ff);
      const targets = Array.isArray(m.targets) ? m.targets : [];
      let prev = p;
      for (let i = 0; i < targets.length && i < 4; i++) {
        const t = targets[i];
        if (!t) continue;
        const tp = (t.id != null ? this.posOf(t.id) : null) || (Number.isFinite(t.x) && Number.isFinite(t.y) ? { x: t.x, y: t.y } : null);
        if (!tp) continue;
        this.zap(prev.x, prev.y - 30, tp.x, tp.y - 30, 0x00e5ff);
        prev = tp;
      }
    } else if (m.aug === 'overload' || m.aug === 'overclock') {
      if (this.onScreen(p.x, p.y, 180)) {
        this.part(p.x, p.y, { tex: 'moba-ring', tint: 0xc44dff, add: true, s0: 45, s1: 165, h: 0.45, a0: 1, life: 0.44, depth: D.ground + 0.6 });
        this.sparks(p.x, p.y - 36, 0xe879f9, 10, 190);
      }
    } else if (m.aug === 'last_stand') {
      if (this.onScreen(p.x, p.y, 180)) {
        this.part(p.x, p.y, { tex: 'moba-ring', tint: 0xff9800, add: true, s0: 48, s1: 155, h: 0.45, a0: 1, life: 0.45, depth: D.ground + 0.6 });
        this.sparks(p.x, p.y - 32, 0xffd23f, 8, 170);
      }
    }
  }

  // ───────────────────────── v2: zones, knockbacks, pet zaps ─────────────────────────
  /** Persistent area `fx {k:'zone', x, y, r, ms, tickMs, color}` — puddle + pulse each tick. */
  zone(m, icon) {
    const r = clamp(Number.isFinite(m.r) ? m.r : 200, 20, 1000);
    const ms = clamp(Number.isFinite(m.ms) ? m.ms : 3000, 100, 30000);
    const tick = clamp(Number.isFinite(m.tickMs) && m.tickMs > 0 ? m.tickMs : 500, 100, 5000);
    const color = Number.isFinite(m.color) ? m.color : 0x7ec8ff;
    while (this.zones.length >= MAX_ZONES) this._endZone(this.zones.shift(), true);
    const s = this.scene, dep = D.ground + 0.2;
    const disc = s.add.image(m.x, m.y, 'moba-disc').setTint(color).setDepth(dep).setAlpha(0).setDisplaySize(r * 2, r * 2);
    const ring = s.add.image(m.x, m.y, 'moba-ring').setTint(color).setDepth(dep + 0.05).setAlpha(0).setDisplaySize(r * 2.02, r * 2.02);
    const inner = s.add.image(m.x, m.y, 'moba-ring').setTint(0xffffff).setDepth(dep + 0.05).setAlpha(0).setDisplaySize(r * 1.4, r * 1.4);
    const sign = icon ? s.add.text(m.x, m.y, icon, { fontSize: Math.round(clamp(r * 0.28, 24, 64)) }).setOrigin(0.5).setDepth(dep + 0.1).setAlpha(0) : null;
    this.zones.push({
      disc, ring, inner, sign, x: m.x, y: m.y, r, ms, tick, color, t: 0, nextTick: 0,
      tid: m.tid || null, stealthAfterMs: m.stealthAfterMs || 0, fadingStealth: !!m.fadingStealth,
    });
  }
  endZoneByTid(tid) {
    if (!tid) return;
    for (let i = this.zones.length - 1; i >= 0; i--) {
      if (this.zones[i].tid === tid) {
        this._endZone(this.zones[i], false);
        this.zones.splice(i, 1);
      }
    }
  }
  _endZone(z, now) {
    if (!z || z.done) return;
    z.done = true;
    const objs = [z.disc, z.ring, z.inner, z.sign].filter(Boolean);
    if (now) { for (const o of objs) o.destroy(); return; }
    this.scene.tweens.add({ targets: objs, alpha: 0, duration: 260, onComplete: () => objs.forEach((o) => o.destroy()) });
  }
  _zoneTick(z) {
    if (!this.onScreen(z.x, z.y, z.r + 100)) return;
    this.part(z.x, z.y, { tex: 'moba-ring', tint: z.color, add: true, s0: z.r * 0.5, s1: z.r * 2, a0: 0.7, life: 0.45, depth: D.ground + 0.35 });
    const n = Math.min(8, 3 + Math.round(z.r / 80));
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * z.r * 0.9;
      this.part(z.x + Math.cos(a) * d, z.y + Math.sin(a) * d, {
        tint: i % 2 ? 0xffffff : z.color, add: true, vy: -30 - Math.random() * 40, s0: 14 + Math.random() * 10, s1: 4,
        a0: 0.8, life: 0.5 + Math.random() * 0.3, depth: D.fx,
      });
    }
  }

  /** Displacement `fx {k:'knock', x0,y0,x1,y1, ms, wall}`: dust trail; wall → impact burst + BONK. */
  knock(m, mine) {
    const { x0, y0, x1, y1 } = m;
    if (![x0, y0, x1, y1].every(Number.isFinite)) return;
    const ms = clamp(Number.isFinite(m.ms) ? m.ms : 200, 50, 1500) / 1000;
    const vis = this.onScreen(x0, y0, 300) || this.onScreen(x1, y1, 300);
    if (vis) {
      const len = Math.hypot(x1 - x0, y1 - y0), ang = Math.atan2(y1 - y0, x1 - x0);
      if (len > 8) {
        this.part((x0 + x1) / 2, (y0 + y1) / 2 - 30, {
          tint: 0xd9cdb0, add: true, rot: ang, s0: 34, s1: 20, w: Math.max(1, len / 34), a0: 0.45, life: ms + 0.15,
        });
      }
      const n = Math.max(3, Math.min(9, Math.round(len / 45)));
      for (let i = 0; i <= n; i++) {
        const k = i / n;
        this.part(x0 + (x1 - x0) * k + (Math.random() - 0.5) * 18, y0 + (y1 - y0) * k + 4, {
          tint: 0xb9ab8c, vx: (Math.random() - 0.5) * 50, vy: -20 - Math.random() * 30, drag: 2,
          s0: 22 + Math.random() * 14, s1: 60 + Math.random() * 20, a0: 0.5, life: 0.5, delay: k * ms,
        });
      }
    }
    if (!m.wall) return;
    if (vis) {
      const ix = x1, iy = y1 - 40;
      if (calmPrefs().flashes) this.part(ix, iy, { tint: 0xffffff, add: true, s0: 50, s1: 150, a0: 0.95, life: 0.22, delay: ms });
      this.part(ix, iy, { tex: 'moba-ring', tint: 0xffd23f, add: true, s0: 30, s1: 170, a0: 1, life: 0.35, delay: ms });
      for (let i = 0; i < 10; i++) {
        const a = Math.random() * Math.PI * 2, v = 160 + Math.random() * 200;
        this.part(ix, iy, {
          tex: 'moba-spark', tint: i % 2 ? 0xffd23f : 0xffffff, add: true, vx: Math.cos(a) * v, vy: Math.sin(a) * v, drag: 3,
          s0: 20, s1: 4, life: 0.4, delay: ms, vr: (Math.random() - 0.5) * 14,
        });
      }
    }
    const s = this.scene;
    s.time.delayedCall(ms * 1000, () => {
      if (!s.sys?.isActive?.() || s._shuttingDown || !this.onScreen(x1, y1, 200)) return;
      const t = s.add.text(x1, y1 - 120, 'BONK!', {
        fontFamily: FONT, fontSize: mine ? 34 : 26, color: '#ffd23f', stroke: '#3a2400', strokeThickness: 7,
      }).setOrigin(0.5).setDepth(D.numbers).setScale(0.4).setAngle((Math.random() - 0.5) * 24);
      s.tweens.add({ targets: t, scale: 1, duration: 140, ease: 'Back.easeOut' });
      s.tweens.add({ targets: t, y: t.y - 50, alpha: 0, delay: 520, duration: 420, onComplete: () => t.destroy() });
      if (mine) shakeCam(s, 180, 0.007);
    });
  }

  /** Pet attack `fx {k:'petatk'}`: jagged zap beam from the pet to its target. */
  zap(x0, y0, x1, y1, color = 0x00e5ff) {
    if (!this.onScreen(x0, y0, 200) && !this.onScreen(x1, y1, 200)) return;
    const len = Math.hypot(x1 - x0, y1 - y0);
    if (len < 4) return;
    const nx = -(y1 - y0) / len, ny = (x1 - x0) / len;
    const pts = [[x0, y0]];
    const segs = Math.max(2, Math.min(5, Math.round(len / 70)));
    for (let i = 1; i < segs; i++) {
      const k = i / segs, j = (Math.random() - 0.5) * Math.min(40, len * 0.25);
      pts.push([x0 + (x1 - x0) * k + nx * j, y0 + (y1 - y0) * k + ny * j]);
    }
    pts.push([x1, y1]);
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
      const l = Math.hypot(bx - ax, by - ay), a = Math.atan2(by - ay, bx - ax);
      this.part((ax + bx) / 2, (ay + by) / 2, { tint: color, add: true, rot: a, s0: 16, s1: 10, w: Math.max(1, l / 16), a0: 0.9, life: 0.16, depth: D.fxTop });
      this.part((ax + bx) / 2, (ay + by) / 2, { tint: 0xffffff, add: true, rot: a, s0: 6, s1: 4, w: Math.max(1, l / 6), a0: 1, life: 0.12, depth: D.fxTop });
    }
    this.part(x0, y0, { tint: color, add: true, s0: 30, s1: 10, a0: 0.9, life: 0.18 });
    this.part(x1, y1, { tint: color, add: true, s0: 36, s1: 60, a0: 0.8, life: 0.16 });
    this.sparks(x1, y1, color, 3, 120);
  }

  // ───────────────────────── v3: summoner spells (`fx {k:'spell', spell, x0,y0,x1,y1}`) ─────────────────────────
  /** Per-spell effect. color = SPELLS[spell].color. */
  spell(m, color) {
    const { x0, y0 } = m;
    const x1 = Number.isFinite(m.x1) ? m.x1 : x0, y1 = Number.isFinite(m.y1) ? m.y1 : y0;
    if (![x0, y0].every(Number.isFinite)) return;
    switch (m.spell) {
      case 'flash': { // "Alt+Tab": window-switch burst at both ends + a faint streak
        for (const [x, y, end] of [[x0, y0, false], [x1, y1, true]]) {
          if (!this.onScreen(x, y)) continue;
          this.part(x, y - 44, { tint: 0xffffff, add: true, s0: end ? 60 : 120, s1: end ? 160 : 16, a0: 1, life: 0.28 });
          this.part(x, y - 44, { tint: color, add: true, s0: end ? 40 : 90, s1: end ? 190 : 30, a0: 0.9, life: 0.36 });
          this.part(x, y - 44, { tex: 'moba-ring', tint: color, add: true, s0: 30, s1: 170, a0: 1, life: 0.34 });
          this.part(x, y, { tex: 'moba-ring', tint: color, add: true, s0: 140, s1: 30, h: 0.42, a0: 0.9, life: 0.3, depth: D.ground + 0.6 });
          this.sparks(x, y - 44, color, 10, 260);
        }
        const len = Math.hypot(x1 - x0, y1 - y0);
        if (len > 10 && (this.onScreen(x0, y0, 300) || this.onScreen(x1, y1, 300))) {
          this.part((x0 + x1) / 2, (y0 + y1) / 2 - 44, {
            tint: color, add: true, rot: Math.atan2(y1 - y0, x1 - x0), s0: 22, s1: 6, w: Math.max(1, len / 22), a0: 0.55, life: 0.22,
          });
        }
        break;
      }
      case 'heal': { // "Coffee Break": on the caster and the healed ally (x1,y1)
        this.heal({ x: x0, y: y0, r: 130, color });
        if (Math.hypot(x1 - x0, y1 - y0) > 20) {
          this.heal({ x: x1, y: y1, r: 110, color });
          if (this.onScreen(x0, y0, 400) || this.onScreen(x1, y1, 400)) this.zap(x0, y0 - 46, x1, y1 - 46, color);
        }
        if (this.onScreen(x0, y0)) this.number(x0, y0 - 130, '☕', 'heal');
        break;
      }
      case 'barrier': { // "Ctrl+Z": a bubble that snaps around the caster
        if (!this.onScreen(x0, y0)) return;
        this.part(x0, y0 - 46, { tex: 'moba-ring', tint: color, add: true, s0: 200, s1: 110, a0: 0.2, a1: 1, life: 0.22 });
        this.part(x0, y0 - 46, { tex: 'moba-ring', tint: 0xffffff, add: true, s0: 110, s1: 120, a0: 1, life: 0.5, delay: 0.2 });
        this.part(x0, y0 - 46, { tex: 'moba-disc', tint: color, s0: 110, s1: 116, a0: 0.28, life: 0.6, delay: 0.2 });
        this.number(x0, y0 - 140, 'Ctrl+Z', 'ally');
        break;
      }
      case 'ghost': { // "Overtime": speed burst; the trail continues while the buff lasts (ghostTrail)
        if (!this.onScreen(x0, y0)) return;
        this.part(x0, y0, { tex: 'moba-ring', tint: color, add: true, s0: 40, s1: 200, h: 0.42, a0: 1, life: 0.4, depth: D.ground + 0.6 });
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * Math.PI * 2;
          this.part(x0 + Math.cos(a) * 30, y0 - 40 + Math.sin(a) * 20, {
            tint: color, add: true, rot: a, vx: Math.cos(a) * 260, vy: Math.sin(a) * 160, drag: 3, s0: 26, s1: 8, w: 2.4, a0: 0.8, life: 0.35,
          });
        }
        break;
      }
      case 'ignite': { // "Escalate": a fireball from the caster, flames burst on the target (x1, y1)
        if (this.onScreen(x0, y0, 400) || this.onScreen(x1, y1, 400)) this.zap(x0, y0 - 50, x1, y1 - 50, color);
        if (!this.onScreen(x1, y1)) return;
        this.part(x1, y1 - 46, { tint: 0xffd23f, add: true, s0: 60, s1: 140, a0: 0.9, life: 0.25 });
        for (let i = 0; i < 10; i++) this.flames(x1 + (Math.random() - 0.5) * 50, y1 - Math.random() * 60, color);
        this.number(x1, y1 - 140, '🔥 ESCALATED', 'big');
        break;
      }
      case 'smite': { // "kill -9": lightning strike from the sky onto the target (x1, y1)
        if (!this.onScreen(x1, y1, 300)) return;
        this.zap(x1 + (Math.random() - 0.5) * 60, y1 - 520, x1, y1 - 30, color);
        this.zap(x1 + (Math.random() - 0.5) * 80, y1 - 480, x1, y1 - 30, 0xffffff);
        this.part(x1, y1 - 30, { tint: 0xffffff, add: true, s0: 80, s1: 220, a0: 1, life: 0.22 });
        this.part(x1, y1, { tex: 'moba-ring', tint: color, add: true, s0: 40, s1: 260, h: 0.45, a0: 1, life: 0.45, depth: D.ground + 0.6 });
        this.sparks(x1, y1 - 30, color, 12, 300);
        this.number(x1, y1 - 120, 'kill -9', 'big');
        break;
      }
      default:
        this.burst(x0, y0, 80, color ?? 0xffffff);
    }
  }

  /** Overtime (ghost) afterimage puff — called by the scene while a champion has the `ghost` buff. */
  ghostTrail(x, y, color = 0x39c2ff) {
    if (!this.onScreen(x, y)) return;
    this.part(x, y - 46, { tint: color, add: true, s0: 70, s1: 40, w: 0.55, h: 1.3, a0: 0.35, life: 0.35 });
    this.part(x + (Math.random() - 0.5) * 30, y - 10, { tex: 'moba-spark', tint: color, add: true, vy: -30, s0: 12, s1: 3, a0: 0.8, life: 0.3 });
  }

  /** One rising flame lick — Escalate (ignite) ticks while the target has the `ignited` buff. */
  flames(x, y, color = 0xff7a1a) {
    if (!this.onScreen(x, y)) return;
    this.part(x, y, {
      tint: Math.random() < 0.5 ? color : 0xffd23f, add: true, vx: (Math.random() - 0.5) * 30, vy: -90 - Math.random() * 60,
      s0: 26 + Math.random() * 12, s1: 4, a0: 0.9, life: 0.45 + Math.random() * 0.2, depth: D.fxTop,
    });
  }

  respawn(x, y, color) {
    if (!this.onScreen(x, y)) return;
    this.part(x, y, { tex: 'moba-ring', tint: color, add: true, s0: 180, s1: 30, h: 0.42, a0: 0.2, a1: 1, life: 0.4, depth: D.ground + 0.6 });
    this.part(x, y - 50, { tint: color, add: true, s0: 40, s1: 160, w: 0.45, h: 1.4, a0: 0.9, life: 0.5 });
  }


  // ───────────────────────── v6 kit fx (section 3.4 of docs/02_CHAMPIONS_AND_SKILLS.md [v6 numbering]) ─────────────────────────
  /** Entry point for every fx kind the scene does not know. Unknown kinds / malformed fields never throw. */
  handle(m) {
    if (!m || typeof m.k !== 'string' || this.scene._shuttingDown) return;
    try { if (b2Fx(this, m)) return; this._v6(m); } catch (_) { /* a bad fx message must never break the frame */ }
  }

  _mkLive(key, m, ms, capped) {
    this._endLive(key, true);
    if (capped) {
      let n = 0;
      for (const e of this.live.values()) if (e.capped && e.team === (m.team || '')) n++;
      for (const e of [...this.live.values()]) { if (n < MAX_OBJ_PER_TEAM) break; if (e.capped && e.team === (m.team || '')) { this._drop(e); n--; } }
    }
    const e = { key, m, team: m.team || '', ms: ms > 0 ? ms : 0, t: 0, vis: 0, endT: -1, fade: 300, capped: !!capped, imgs: [], objs: [], ids: new Set(), upd: null, end: null };
    e.img = (name, tint = 0xffffff, add = true, depth = D.fx) => {
      const k = `vfx-${name}`, img = this._img(this.scene.textures.exists(k) ? k : 'moba-glow', tint, add ? ADD : NORMAL, depth);
      e.imgs.push(img); return img;
    };
    e.gfx = (depth = D.fx, add = true) => { const g = this.scene.add.graphics().setDepth(depth); if (add) g.setBlendMode(ADD); e.objs.push(g); return g; };
    e.add = (o) => { e.objs.push(o); return o; };
    this.live.set(key, e);
    return e;
  }
  /** Graceful end: fade 260 ms (the builder's e.end(boom) may add a one-shot burst). instant = drop now. */
  _endLive(key, instant, boom) {
    const e = this.live.get(key);
    if (!e) return null;
    if (instant) { this._drop(e); return e; }
    if (e.endT < 0) { e.endT = 0; try { e.end?.(!!boom); } catch (_) { /* ignore */ } }
    return e;
  }
  _drop(e) {
    if (e.dropped) return;
    e.dropped = true;
    for (const o of e.objs) o.destroy();
    for (const i of e.imgs) this._release(i);
    for (const id of e.ids) if (this.alias.get(id) === e.key) this.alias.delete(id);
    e.objs.length = 0; e.imgs.length = 0;
    if (this.live.get(e.key) === e) this.live.delete(e.key);
  }
  _updateLive(dt) {
    if (!this.live.size) return;
    for (const e of [...this.live.values()]) {
      e.t += dt * 1000;
      if (e.endT >= 0) e.endT += dt * 1000;
      if ((e.ms && e.t >= e.ms) || e.endT >= 260) { this._drop(e); continue; }
      e.vis = Math.min(1, e.t / 160) * (e.ms ? Math.min(1, (e.ms - e.t) / e.fade) : 1) * (e.endT >= 0 ? Math.max(0, 1 - e.endT / 260) : 1);
      try { e.upd?.(dt); } catch (_) { this._drop(e); }
    }
  }
  /** Scene shutdown / match end: every persistent v6 fx, alias and turret state goes away. */
  destroyAll() {
    for (const e of [...this.live.values()]) this._drop(e);
    this.live.clear(); this.alias.clear(); this.objState.clear();
    this._clearGpings(true);
    for (const ev of this._loops || []) ev.remove(false); // style loops (SkillFx.loop) still running
    this._loops = [];
    for (const c of this.coins) this._release(c.img);
    this.coins.length = 0;
    this.ccInfo.clear(); this.ccFxAt.clear(); this.missAt.clear(); this.ghostUntil.clear();
  }

  _clearGpings(all) {
    const now = this.scene.time?.now ?? 0;
    for (let i = this.gpings.length - 1; i >= 0; i--) {
      const gp = this.gpings[i];
      if (!all && gp.until > now) continue;
      try { gp.g._tw?.remove?.(); gp.g.destroy(); } catch (_) { /* already gone */ }
      this.gpings.splice(i, 1);
    }
  }

  /** v6.1: a CC was applied: remember the source (for the line to it) and play the apply VFX (max one per target per 300 ms). */
  _cc(m) {
    if (!m.id || typeof m.type !== 'string') return;
    const now = this.scene.time.now, ms = Number.isFinite(m.ms) ? clamp(m.ms, 0, 5000) : 1000;
    this.ccInfo.set(`${m.id}|${m.type}`, { sid: m.sid || '', until: now + ms, ms });
    if (this.ccInfo.size > 80) this.ccInfo.delete(this.ccInfo.keys().next().value);
    if (now - (this.ccFxAt.get(m.id) || -1e9) < 300) return;
    this.ccFxAt.set(m.id, now);
    if (this.ccFxAt.size > 80) this.ccFxAt.delete(this.ccFxAt.keys().next().value);
    const p = this.posOf(m.id) || (Number.isFinite(m.x) && Number.isFinite(m.y) ? { x: m.x, y: m.y } : null);
    CCFX.apply(this, m, p, m.sid ? this.posOf(m.sid) : null);
  }

  /** v6.1 `area` (cone / line / arc telegraph + hit moment): the named style, else a generic shape look. */
  _area(m) {
    if (![m.x, m.y, m.a, m.len].every(Number.isFinite) || !(m.len > 0)) return;
    const c = { x: m.x, y: m.y, a: m.a, len: m.len, w: m.w, ang: m.ang, inner: m.inner, delay: Number.isFinite(m.delay) ? m.delay : 0, sweep: m.sweep, color: Number.isFinite(m.color) ? m.color : 0xffffff, r: m.len };
    if (!(m.fx && castFx(this, 'area', m.fx, c))) castFx(this, 'area', `_${m.shape}`, c);
  }

  /** v6.1: `dash` / `blink` with ghost:1 render the champion at 35% alpha for the travel (ChampionView reads ghostUntil). */
  markGhost(m) {
    if (!m || !m.ghost || !m.sid) return;
    this.ghostUntil.set(m.sid, this.scene.time.now + 700);
    if (this.ghostUntil.size > 40) this.ghostUntil.delete(this.ghostUntil.keys().next().value);
  }

  /** A `hit` landed: brighten any live laser wall it overlaps. */
  _wallHit(x, y) {
    for (const e of this.live.values()) if (e.kind === 'wall' && segDist(x, y, e.A.x, e.A.y, e.B.x, e.B.y) < 90) e.flash = 1;
  }

  _obj(m) {
    if (!['wall', 'portal', 'beacon', 'pin', 'barrier', 'firewall', 'ticket', 'guide'].includes(m.kind) || !LIVE[m.kind]) return; // barricade / turret are units
    if (![m.x, m.y].every(Number.isFinite) || !m.oid) return;
    const prev = this.alias.get(m.oid) || (m.pair && this.alias.get(m.pair)) || null;
    const old = prev && this.live.get(prev);
    if (m.kind === 'portal' && old && old.kind === 'portal') {
      old.setB?.(m);
      old.ids.add(m.oid); this.alias.set(m.oid, old.key);
      if (m.pair) { old.ids.add(m.pair); this.alias.set(m.pair, old.key); }
      return;
    }
    const e = this._mkLive(`obj:${m.oid}`, m, m.ms > 0 ? m.ms : 30000, true);
    e.ids.add(m.oid); this.alias.set(m.oid, e.key);
    if (m.pair) { e.ids.add(m.pair); this.alias.set(m.pair, e.key); }
    LIVE[m.kind](this, m, e);
  }

  _v6(m) {
    switch (m.k) {
      case 'obj': this._obj(m); break;
      case 'objUpd': { const e = this.live.get(this.alias.get(m.oid)); if (e && m.filter) e.filter = m.filter; break; }
      case 'objEnd': {
        const key = this.alias.get(m.oid);
        if (key) { this._endLive(key, false, !!m.boom); break; }
        const p = this.posOf(m.oid); // a unit-backed object (barricade / turret) that blew up
        if (m.boom && p) { this.explosion(p.x, p.y, false); this.sparks(p.x, p.y, 0xffb347, 10, 260); }
        this.objState.delete(m.oid);
        break;
      }
      case 'objHeat': {
        if (!m.oid) break;
        const s = this.objState.get(m.oid) || { h: 0, ang: 0, kick: 0 };
        s.h = clamp(Number(m.h) || 0, 0, 10); this.objState.set(m.oid, s);
        if (this.objState.size > 80) this.objState.delete(this.objState.keys().next().value);
        break;
      }
      case 'shot': {
        const s = this.objState.get(m.oid) || { h: 0, ang: 0, kick: 0 };
        if ([m.x, m.y, m.tx, m.ty].every(Number.isFinite)) s.ang = Math.atan2(m.ty - m.y, m.tx - m.x);
        s.kick = 1; this.objState.set(m.oid, s);
        V6.shot(this, m); break;
      }
      case 'tp': V6.tp(this, m); break;
      case 'charge': if (m.sid) { const e = this._mkLive(`charge:${m.sid}`, m, 0, false); LIVE.charge(this, m, e); } break;
      case 'chargeEnd': { const e = this.live.get(`charge:${m.sid}`); if (e) { e.rel?.(); this._endLive(e.key, false); } break; }
      case 'tether': if (m.tid) { const e = this._mkLive(`tether:${m.tid}`, m, m.ms, false); LIVE.tether(this, m, e); } break;
      case 'tetherEnd': this._endLive(`tether:${m.tid}`, false); break;
      case 'link': if (m.lid) { const e = this._mkLive(`link:${m.lid}`, m, m.ms, false); LIVE.link(this, m, e); } break;
      case 'linkEnd': this._endLive(`link:${m.lid}`, false); break;
      case 'linkShare': {
        const e = this.live.get(`link:${m.lid}`);
        if (e) e.pulse = 1;
        const a = this.posOf(m.a), b = this.posOf(m.b);
        if (a && b && this.onScreen(a.x, a.y, 400)) this.part(a.x, a.y, { tint: 0xffb088, add: true, vx: (b.x - a.x) * 4, vy: (b.y - a.y) * 4, s0: 18, s1: 8, a0: 0.9, life: 0.25, depth: D.fxTop });
        break;
      }
      case 'shadow': if (m.sid && Number.isFinite(m.x) && Number.isFinite(m.y)) { const e = this._mkLive(`shadow:${m.sid}`, m, m.ms, false); LIVE.shadow(this, m, e); } break;
      case 'shadowEnd': this._endLive(`shadow:${m.sid}`, false); break;
      case 'rewind': V6.rewind(this, m); break;
      case 'timebox': if (m.sid) { const e = this._mkLive(`timebox:${m.sid}`, m, m.ms, false); LIVE.timebox(this, m, e); } break;
      case 'timeboxEnd': this._endLive(`timebox:${m.sid}`, false); V6.timeboxEnd(this, m); break;
      case 'echo': if (m.sid) { const e = this._mkLive(`echo:${m.sid}`, m, m.ms, false); LIVE.echo(this, m, e); } break;
      case 'echoFire': this._endLive(`echo:${m.sid}`, false); V6.echoFire(this, m); break;
      case 'reload': if (m.sid) { const e = this._mkLive(`reload:${m.sid}`, m, m.ms, false); LIVE.reload(this, m, e); } break;
      case 'reloadEnd': { const e = this.live.get(`reload:${m.sid}`); if (e) { e.endMsg?.(m); this._endLive(e.key, false); } break; }
      case 'pkg': V6.pkg(this, m); break;
      case 'deliver': V6.deliver(this, m); break;
      case 'serve': V6.serve(this, m); break;
      case 'stance': V6.stance(this, m); break;
      // ── v6.1 ──
      case 'cc': this._cc(m); break;
      case 'ccBlock': CCFX.block(this, m); break;
      case 'ccBreak': {
        this.ccInfo.delete(`${m.id}|${m.type}`);
        if (m.type === 'suppress') this._endLive(`suppress:${m.id}`, false);
        if (m.why !== 'revive') CCFX.end(this, m, this.posOf(m.id)); // 'revive' is shown by the `revive` fx itself
        break;
      }
      case 'miss': {
        const now = this.scene.time.now;
        if (m.id && now - (this.missAt.get(m.id) || -1e9) < 350) break;
        if (m.id) { this.missAt.set(m.id, now); if (this.missAt.size > 60) this.missAt.delete(this.missAt.keys().next().value); }
        CCFX.miss(this, m); break;
      }
      case 'suppress': if (m.tid) { const e = this._mkLive(`suppress:${m.tid}`, m, Number.isFinite(m.ms) ? m.ms + 300 : 2300, false); SUPPRESS.live(this, m, e); } break;
      case 'suppressEnd': { const p = this.posOf(m.tid); this._endLive(`suppress:${m.tid}`, false); SUPPRESS.end(this, m, p, m.why !== 'cancel'); break; }
      case 'revive': CCFX.revive(this, m, this.posOf(m.id) || (Number.isFinite(m.x) ? { x: m.x, y: m.y } : null)); break;
      case 'untarget': CCFX.untarget(this, m, this.posOf(m.id) || (Number.isFinite(m.x) ? { x: m.x, y: m.y } : null)); break;
      case 'area': this._area(m); break;
      case 'gping': {
        if (![m.x0, m.y0, m.x1, m.y1].every(Number.isFinite)) break;
        this._clearGpings(false);
        while (this.gpings.length >= 4) { const o = this.gpings.shift(); try { o.g._tw?.remove?.(); o.g.destroy(); } catch (_) { /* gone */ } }
        const ms = Number.isFinite(m.ms) ? clamp(m.ms, 100, 2000) : 450;
        this.gpings.push({ x0: m.x0, y0: m.y0, x1: m.x1, y1: m.y1, until: this.scene.time.now + ms, g: CCFX.gping(this, m) });
        break;
      }
      case 'pinBoom': {
        const e = this.live.get(this.alias.get(m.oid));
        const p = e ? { x: e.m.x, y: e.m.y } : null, now = this.scene.time.now;
        if (!this._lastBoom || now - this._lastBoom.t > 400) this._boomN = 0; else this._boomN++;
        V6.pinBoom(this, m, p, this._boomN, this._lastBoom && now - this._lastBoom.t <= 400 ? this._lastBoom.p : null);
        if (p) this._lastBoom = { t: now, p };
        if (e) this._endLive(e.key, false);
        break;
      }
      case 'itemAct': this.itemAct(m); break;
      case 'itemProc': this.itemProc(m); break;
      case 'augProc': this.augProc(m); break;
      default: if (!handleB3(this, m)) handleB1(this, m); break; // roster batch 1 kinds; anything else is ignored on purpose
    }
  }

  // ───────────────────────── per frame ─────────────────────────
  update(dt) {
    this._updateLive(dt);
    if (this.gpings.length) this._clearGpings(false);
    if (this.ccInfo.size) { const now = this.scene.time.now; for (const [k, v] of this.ccInfo) if (v.until < now - 200) this.ccInfo.delete(k); }
    const zones = this.zones;
    for (let i = zones.length - 1; i >= 0; i--) {
      const z = zones[i];
      z.t += dt * 1000;
      if (z.t >= z.ms) { this._endZone(z, false); zones.splice(i, 1); continue; }
      const fadeIn = Math.min(1, z.t / 180);
      let vis = fadeIn;
      if (z.fadingStealth && z.ms > 600 && z.t > z.ms - 600) {
        vis *= Math.max(0, (z.ms - z.t) / 600);
      } else if (z.stealthAfterMs > 0 && z.t >= z.stealthAfterMs) {
        vis *= Math.max(0.52, 1 - ((z.t - z.stealthAfterMs) / 400) * 0.48);
      }
      const k = (z.t % z.tick) / z.tick;
      z.disc.setAlpha((0.2 + 0.06 * (1 - k)) * vis);
      z.ring.setAlpha(0.85 * vis);
      z.inner.setAlpha(0.35 * vis * (1 - k)).setDisplaySize(z.r * (1.1 + 0.8 * k), z.r * (1.1 + 0.8 * k));
      if (z.sign) z.sign.setAlpha(0.75 * vis);
      if (z.t >= z.nextTick) { z.nextTick += z.tick; this._zoneTick(z); }
    }
    const parts = this.parts;
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      const wasWaiting = p.t < 0;
      p.t += dt;
      if (p.t < 0) continue;
      if (wasWaiting) p.img.setVisible(true);
      const k = p.t / p.life;
      if (k >= 1) {
        this._release(p.img);
        parts[i] = parts[parts.length - 1]; parts.pop();
        continue;
      }
      if (p.drag) { const f = Math.max(0, 1 - p.drag * dt); p.vx *= f; p.vy *= f; }
      p.vy += p.g * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.img.setPosition(p.x, p.y);
      if (p.vr) p.img.rotation += p.vr * dt;
      this._applyPart(p, k);
    }

    const nums = this.nums;
    for (let i = nums.length - 1; i >= 0; i--) {
      const n = nums[i];
      n.t += dt;
      const k = n.t / n.life;
      if (k >= 1) {
        n.txt.setVisible(false); this.numPool.push(n.txt);
        nums.splice(i, 1);
        continue;
      }
      const pop = n.t < 0.1 ? 0.5 + (n.t / 0.1) * 0.75 : Math.max(1, 1.25 - (n.t - 0.1) * 2.5);
      n.txt.setScale(pop);
      n.txt.setPosition(n.x, n.y - n.rise * (1 - (1 - k) * (1 - k)));
      n.txt.setAlpha(k < 0.6 ? 1 : 1 - (k - 0.6) / 0.4);
    }

    const coins = this.coins;
    for (let i = coins.length - 1; i >= 0; i--) {
      const c = coins[i];
      c.t += dt;
      if (c.t < 0) { c.img.setVisible(false); continue; }
      c.img.setVisible(true);
      const tp = c.targetId != null && this.posOf ? this.posOf(c.targetId) : null;
      if (tp) { c.ex = tp.x; c.ey = tp.y - 38; }
      const u = clamp(c.t / Math.max(0.05, c.dur), 0, 1);
      if (u >= 1) {
        this._release(c.img);
        if (this.onScreen(c.ex, c.ey)) this.sparks(c.ex, c.ey, 0xffd23f, 2, 85);
        coins[i] = coins[coins.length - 1];
        coins.pop();
        continue;
      }
      const e = u * u * (3 - 2 * u);
      const sArc = Math.sin(u * Math.PI);
      const cx = c.sx + (c.ex - c.sx) * e + c.lat * sArc;
      const cy = c.sy + (c.ey - c.sy) * e - sArc * c.apex;
      c.img.setPosition(cx, cy).setAlpha(1 - u * 0.25);
    }

    const shots = this.shots;
    for (let i = shots.length - 1; i >= 0; i--) {
      const s = shots[i];
      if (s.done) { shots.splice(i, 1); continue; }
      s.t += dt;
      if (s.kind === 'skill') {
        s.dist += s.speed * dt;
        if (s.boomerang && !s.returning && s.dist >= s.range) {
          s.returning = true;
          s.dist = 0;
          s.x0 = s.x; s.y0 = s.y;
          s.range = s.range + 400;
          s.ux = -s.ux; s.uy = -s.uy;
        }
        if (s.returning && s.sid) {
          const op = this.posOf(s.sid);
          if (op) {
            const rdx = op.x - s.x, rdy = op.y - s.y, rd = Math.hypot(rdx, rdy);
            if (rd <= 42) s.dist = s.range;
            else { s.ux = rdx / rd; s.uy = rdy / rd; }
          }
        }
        if (s.dist >= s.range) {
          s.done = true;
          const ex = s.x, ey = s.y;
          s.gfx?.destroy();
          this._release(s.head); this._release(s.core); this._release(s.trail);
          if (s.end && this.onScreen(ex, ey)) s.end(this, s, ex, ey);
          if (this.onScreen(ex, ey)) this.part(ex, ey, { tint: s.color, add: true, s0: s.width * 1.6, s1: s.width * 0.4, a0: 0.8, life: 0.2 });
          shots.splice(i, 1);
          continue;
        }
        s.x += s.ux * s.speed * dt; s.y += s.uy * s.speed * dt;
        s.head.setPosition(s.x, s.y); s.core.setPosition(s.x, s.y);
        if (s.spin) s.core.rotation += s.spin * dt;
        if (s.headSpin) s.head.rotation -= s.spin * 0.6 * dt;
        if (s.orient && s.returning) { const ra = Math.atan2(s.uy, s.ux); s.head.setRotation(ra); s.core.setRotation(ra); } // boomerang heads follow the return leg
        if (s.deco && this.onScreen(s.x, s.y, 200)) s.deco(this, s, dt);
        const tl = Math.min(s.dist, 150 + s.width * 1.5);
        s.trail.setPosition(s.x, s.y).setRotation(Math.atan2(s.uy, s.ux)).setDisplaySize(Math.max(8, tl), s.width * 0.85).setAlpha(0.75);
      } else {
        const p = this.posOf(s.target);
        if (p) { s.tx = p.x; s.ty = p.y; s.seen = true; }
        else if (s.seen) { // target vanished mid-flight (bush / removed): fizzle, no impact
          s.done = true;
          this._release(s.head); this._release(s.core);
          if (this.onScreen(s.x, s.y)) this.part(s.x, s.y, { tint: s.color, add: true, s0: s.size * 1.6, s1: 2, a0: 0.5, life: 0.16 });
          shots.splice(i, 1);
          continue;
        }
        const dx = s.tx - s.x, dy = s.ty - s.y, d = Math.hypot(dx, dy), step = s.speed * dt;
        if (d <= step + 6 || s.t > 1.6) {
          s.done = true;
          this._endShot(s, s.tx, s.ty);
          shots.splice(i, 1);
          continue;
        }
        s.x += (dx / d) * step; s.y += (dy / d) * step;
        s.head.setPosition(s.x, s.y); s.core.setPosition(s.x, s.y);
      }
    }
  }

  /** Textured skill/combat burst from assets/moba/vfx-*.png (CC0 Kenney particle pack). */
  burstTex(x, y, key, size = 96, tint = 0x39c2ff, duration = 360, spin = 60) {
    if (this.low || !this.scene?.textures?.exists(key) || !this.onScreen(x, y, size)) return;
    const im = this.scene.add.image(x, y, key)
      .setDisplaySize(size * 0.4, size * 0.4)
      .setTint(tint)
      .setBlendMode(ADD)
      .setDepth(D.fx)
      .setAlpha(0.9);
    this.scene.tweens.add({
      targets: im,
      displayWidth: size,
      displayHeight: size,
      angle: spin,
      alpha: 0,
      duration,
      ease: 'Cubic.easeOut',
      onComplete: () => im.destroy(),
    });
  }
}
