// 3D effects for the 23 roster-expansion status and deployed fx kinds.
// Multi-beat programmer-office signatures built on pooled kit.* primitives (zero draw-call bloat).
// Author: Duke Nguyen (duc.nguyen@onethesis.com)
const DEFAULT_SH = { RING: 0, FLASH: 1, RAYS: 2, STREAK: 3, PLUS: 4, HEX: 5, CHEVRON: 6, BLOT: 7 };

export function createStatusFx({ pos, kit }) {
  const SH = (kit && kit.SH) || DEFAULT_SH;
  const fin2 = (a, b) => Number.isFinite(a) && Number.isFinite(b);
  const fin4 = (a, b, c, d) => Number.isFinite(a) && Number.isFinite(b) && Number.isFinite(c) && Number.isFinite(d);
  const arenas = new Map();

  const seg = (x0, y0, x1, y1, color, w = 16, dur = 0.25, alpha = 0.85) => {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const d = Math.hypot(dx, dy);
    if (d > 1) kit.line(x0, y0, dx / d, dy / d, d, w, color, dur, alpha);
  };

  const shape = (type, x, y, size, color, opts) => {
    if (typeof kit.shape === 'function') kit.shape(type, x, y, size, color, opts);
  };

  const pulseRim = (id, col, intensity, dur) => {
    if (typeof kit.pulseRim === 'function') kit.pulseRim(id, col, intensity, dur);
  };

  const light = (x, y, z, col, peak, dur) => {
    if (typeof kit.light === 'function') kit.light(x, y, z, col, peak, dur);
  };

  const shake = (amt) => {
    if (typeof kit.shake === 'function') kit.shake(amt);
  };

  const H = {
    // 1. Lex / crimson redline bleed stacks
    bleed(m) {
      const p = pos(m.id);
      if (!p || !(m.n > 0)) return;
      const stacks = Math.min(5, m.n);
      kit.drops(p.x, p.y, 44, 0xd92638, 2 + stacks);
      kit.ring(p.x, p.y, 38 + stacks * 7, 0xff3b4e, 0.28, 0, 0.75);
      if (stacks >= 3) {
        shape(SH.STREAK, p.x, p.y, 44, 0xff5a6a, { rot: 0.785, sz: 10, dur: 0.24, z: 0.45 });
        pulseRim(m.id, 0xd92638, 1.0, 0.22);
      }
    },

    // 2. Lex dramatic gold-crimson gavel verdict impact
    verdict(m) {
      if (!fin2(m.x, m.y)) return;
      const stacks = Math.min(6, m.n || 0);
      kit.flash(m.x, m.y, 132, 0xffe08a, 0.36);
      kit.cross(m.x, m.y, 88, 0xe02838, 0.62);
      kit.ring(m.x, m.y, 118, 0xd4af37, 0.48, 0.04, 0.92);
      kit.rays(m.x, m.y, 138, 0xffd25a, 0.46);
      kit.drops(m.x, m.y, 84, 0xd92638, 6 + stacks * 2);
      kit.sparks(m.x, m.y, 0xffd25a, 6, 3.6);
      light(m.x, m.y, 1.0, 0xffb830, 10, 0.26);
      shake(0.06);
    },

    // 3. Closer escalating multi-step teal-gold dash chain
    dashChain(m) {
      const p = pos(m.sid);
      if (!p) return;
      const step = Math.max(1, Math.min(4, m.step || 1));
      const r = 68 + 22 * step;
      kit.ring(p.x, p.y, r, 0x1fb5a8, 0.36, 0, 0.90);
      kit.ring(p.x, p.y, r * 0.66, 0xffd23f, 0.28, 0.06, 0.80);
      kit.ticks(p.x, p.y, r * 0.88, 0x7fffd4, 4 + step * 2, 0.32);
    },

    // 4. Growth ascending KPI metric chevrons
    growth(m) {
      const p = pos(m.sid);
      if (!p) return;
      kit.chev(p.x, p.y, -1.5708, 0x5fd35f, 3, 36, 40, 0.58);
      kit.ring(p.x, p.y, 66, 0x39ff9a, 0.40, 0, 0.78);
      kit.steam(p.x, p.y, 46, 0xb7ff9a, 5, 1.8);
    },

    // 5. Growth target lock acquisition ping
    track(m) {
      const p = pos(m.id);
      if (!p) return;
      kit.pin(p.x, p.y, 0xff8a1f, 58);
      kit.pings(p.x, p.y, 76, 0xffb74d, 2, 0.10);
      pulseRim(m.id, 0xff8a1f, 1.1, 0.30);
    },

    // 6. Indie violet crunch burst
    crunchHit(m) {
      if (!fin2(m.x, m.y)) return;
      kit.flash(m.x, m.y, 82, 0xffffff, 0.28);
      kit.shards(m.x, m.y, 0x9b6bff, 6, 62, 0.38);
      kit.ring(m.x, m.y, 78, 0x7cf7c8, 0.32, 0.03, 0.85);
      kit.sparks(m.x, m.y, 0xb084ff, 5, 3.2);
    },

    // 7. Firewall / structure hex-plate deflection
    objHit(m) {
      if (!fin2(m.x, m.y)) return;
      kit.sparks(m.x, m.y, 0x9fb4d0, 7, 3.4);
      kit.hex(m.x, m.y, 52, 0x74c0fc, 0.32, 0, 0.85);
      kit.flash(m.x, m.y, 38, 0xdbeafe, 0.18);
    },

    // 8. Grounded / access-denied lock cross
    deny(m) {
      const p = pos(m.id) || (fin2(m.x, m.y) ? { x: m.x, y: m.y } : null);
      if (!p) return;
      kit.cross(p.x, p.y, 58, 0xc8d3e0, 0.42);
      kit.ring(p.x, p.y, 68, 0xff5a5a, 0.34, 0, 0.76);
    },

    // 9. Ledger gold coin-hex vault break vs emerald audit-balanced restore
    budget(m) {
      const p = pos(m.id) || (fin2(m.x, m.y) ? { x: m.x, y: m.y } : null);
      if (!p) return;
      if (m.ev === 'break') {
        kit.hex(p.x, p.y, 132, 0xf4e04d, 0.58, 0, 0.95);
        kit.hex(p.x, p.y, 86, 0xfff1a8, 0.42, 0.05, 0.85);
        kit.flash(p.x, p.y, 90, 0xffe066, 0.28);
        kit.shards(p.x, p.y, 0xff4550, 7, 82, 0.44);
        kit.sparks(p.x, p.y, 0xff5a5a, 8, 4.0);
        pulseRim(m.id, 0xff4550, 1.1, 0.30);
      } else if (m.ev === 'restore') {
        kit.ring(p.x, p.y, 102, 0x39e58c, 0.54, 0, 0.92);
        kit.hex(p.x, p.y, 74, 0x7ed957, 0.48, 0.05, 0.85);
        kit.steam(p.x, p.y, 55, 0xb7ff9a, 6, 1.5);
        pulseRim(m.id, 0x39e58c, 1.0, 0.30);
      } else {
        kit.ring(p.x, p.y, 86, 0xf4e04d, 0.44, 0, 0.85);
        kit.hex(p.x, p.y, 56, 0xffe066, 0.36, 0.04, 0.72);
      }
    },

    // 10. Roadmap milestone runway corridor -> forward chevrons -> impact shockwave + rays
    rush(m) {
      const col = Number.isFinite(m.color) ? m.color : 0x3f8cff;
      if (m.phase === 'wind' && fin4(m.x0, m.y0, m.x1, m.y1)) {
        const w = m.w || 150;
        seg(m.x0, m.y0, m.x1, m.y1, col, w, 0.48, 0.24);
        seg(m.x0, m.y0, m.x1, m.y1, 0xfff1a8, Math.max(18, w * 0.16), 0.45, 0.58);
        kit.ring(m.x0, m.y0, w * 0.50, col, 0.40, 0, 0.78);
        kit.ring(m.x1, m.y1, w * 0.56, 0xfff1a8, 0.48, 0.04, 0.82);
      } else if (m.phase === 'go' && fin2(m.x0, m.y0)) {
        const ang = Math.atan2((m.y1 || 0) - m.y0, (m.x1 || 0) - m.x0);
        kit.chev(m.x0, m.y0, ang, col, 4, 72, 66, 0.42);
        kit.chev(m.x0, m.y0, ang, 0xfff1a8, 2, 68, 42, 0.32);
        kit.sparks(m.x0, m.y0, col, 5, 3.2);
      } else if (m.phase === 'land' && fin2(m.x1, m.y1)) {
        kit.ring(m.x1, m.y1, 210, col, 0.52, 0, 0.95);
        kit.ring(m.x1, m.y1, 145, 0xfff1a8, 0.42, 0.05, 0.85);
        kit.blot(m.x1, m.y1, 178, col, 0.65);
        kit.rays(m.x1, m.y1, 195, col, 0.46);
        kit.shards(m.x1, m.y1, 0xfff1a8, 6, 90, 0.42);
        light(m.x1, m.y1, 1.1, col, 12, 0.28);
        shake(0.08);
      }
    },

    // 11. Arch cloud-migration upward lift rings + crisp landing ring
    flight(m) {
      const p = pos(m.sid);
      if (!p) return;
      if (m.on) {
        kit.ring(p.x, p.y, 94, 0x8a6cff, 0.46, 0, 0.90);
        shape(SH.RING, p.x, p.y, 72, 0xe8e8ff, { dur: 0.48, delay: 0.07, z: 0.55, alpha: 0.85, prio: 1 });
        shape(SH.RING, p.x, p.y, 52, 0x9be7ff, { dur: 0.46, delay: 0.14, z: 1.05, alpha: 0.80, prio: 1 });
        kit.steam(p.x, p.y, 76, 0xe8e8ff, 8, 1.9);
      } else {
        kit.ring(p.x, p.y, 132, 0x8a6cff, 0.50, 0, 0.92);
        kit.hex(p.x, p.y, 92, 0xe8e8ff, 0.42, 0.04, 0.82);
        kit.steam(p.x, p.y, 64, 0xc5d0ff, 5, 1.0);
      }
    },

    // 12. Router electric packet bounce jump trail + impact spark burst
    hop(m) {
      if (!fin4(m.x0, m.y0, m.x1, m.y1)) return;
      const col = Number.isFinite(m.color) ? m.color : 0x2ee6a6;
      seg(m.x0, m.y0, m.x1, m.y1, col, 18, 0.24, 0.92);
      seg(m.x0, m.y0, m.x1, m.y1, 0xffffff, 8, 0.18, 0.85);
      kit.sparks(m.x1, m.y1, col, 5, 3.0);
      kit.ring(m.x1, m.y1, 46, col, 0.24, 0, 0.80);
    },

    // 13. Viral high-contrast ricochet packet trail + impact burst
    ricochetHop(m) {
      if (!fin4(m.x0, m.y0, m.x1, m.y1)) return;
      const col = Number.isFinite(m.color) ? m.color : 0xff4f8b;
      seg(m.x0, m.y0, m.x1, m.y1, col, 20, 0.28, 0.95);
      seg(m.x0, m.y0, m.x1, m.y1, 0xffe4f0, 9, 0.20, 0.85);
      kit.sparks(m.x1, m.y1, col, 6, 3.4);
      kit.flash(m.x1, m.y1, 46, 0xffffff, 0.20);
      kit.ring(m.x1, m.y1, 56, col, 0.28, 0, 0.85);
    },

    // 14. Viral ricochet activation halo
    ricochet(m) {
      const p = pos(m.sid);
      if (!p) return;
      const col = Number.isFinite(m.color) ? m.color : 0xff4f8b;
      kit.pings(p.x, p.y, 98, col, 2, 0.09);
      kit.spiral(p.x, p.y, 68, col, 8, false, 0.48);
    },

    // 15. Clip quick recoil step streak + footwork chevron
    step(m) {
      if (!fin4(m.x0, m.y0, m.x1, m.y1)) return;
      seg(m.x0, m.y0, m.x1, m.y1, 0xff6b35, 14, 0.22, 0.78);
      seg(m.x0, m.y0, m.x1, m.y1, 0xffd23f, 6, 0.16, 0.72);
      kit.chev(m.x1, m.y1, Math.atan2(m.y1 - m.y0, m.x1 - m.x0), 0xff9f43, 1, 0, 36, 0.24);
    },

    // 16. EM R octagonal 1-on-1 duel perimeter ring + corner anchor pulses
    arena(m) {
      if (!fin2(m.x, m.y)) return;
      const r = m.r || 340;
      const col = Number.isFinite(m.color) ? m.color : 0x4a7bd0;
      const dur = Math.max(0.6, ((m.delay || 400) + (m.ms || 0)) / 1000);
      if (m.oid !== undefined) {
        if (arenas.size > 16) arenas.clear();
        arenas.set(m.oid, { x: m.x, y: m.y, r, col });
      }
      kit.ring(m.x, m.y, r, col, dur, 0, 0.85);
      const sides = 8;
      const stepAng = (Math.PI * 2) / sides;
      const lite = !!kit.lite;
      for (let i = 0; i < sides; i++) {
        const a0 = i * stepAng + stepAng * 0.5;
        const a1 = a0 + stepAng;
        const vx = m.x + Math.cos(a0) * r;
        const vy = m.y + Math.sin(a0) * r;
        const nx = m.x + Math.cos(a1) * r;
        const ny = m.y + Math.sin(a1) * r;
        seg(vx, vy, nx, ny, col, 18, dur, 0.72);
        if (!lite || (i & 1) === 0) {
          shape(SH.PLUS, vx, vy, 30, 0xd8ecff, { rot: 0.785, dur: Math.min(dur, 1.4), z: 0.35, alpha: 0.90, prio: 1 });
          kit.ring(vx, vy, 36, 0x9be7ff, 0.52, i * 0.04, 0.82);
        }
      }
      kit.ticks(m.x, m.y, r, 0x9be7ff, 16, Math.min(dur, 1.0));
    },

    // 17. EM R rhythmic duel pulse ripples
    arenaPulse(m) {
      const p = pos(m.tid);
      if (!p) return;
      kit.pings(p.x, p.y, 72, 0x4a7bd0, 2, 0.10);
      kit.ring(p.x, p.y, 44, 0x9be7ff, 0.34, 0.04, 0.82);
      pulseRim(m.tid, 0x4a7bd0, 1.15, 0.26);
    },

    // 18. EM R duel perimeter shatter flash
    arenaEnd(m) {
      const cached = m.oid !== undefined ? arenas.get(m.oid) : null;
      if (m.oid !== undefined) arenas.delete(m.oid);
      const p = pos(m.oid) || (cached ? { x: cached.x, y: cached.y } : null);
      if (!p) return;
      const col = (cached && cached.col) || 0x4a7bd0;
      const r = (cached && cached.r) || 140;
      kit.flash(p.x, p.y, Math.min(180, r * 0.45), 0x9be7ff, 0.36);
      kit.ring(p.x, p.y, r, col, 0.44, 0, 0.90);
      kit.shards(p.x, p.y, col, 8, Math.min(110, r * 0.30), 0.42);
      kit.sparks(p.x, p.y, 0xd8ecff, 8, 3.8);
    },

    // 19. Cabler Q/R high-voltage amber Cat6 cable + anchor pin spark burst + pull snap streak
    grapple(m) {
      if (fin4(m.x0, m.y0, m.ax, m.ay)) {
        seg(m.x0, m.y0, m.ax, m.ay, 0xf2a900, 16, 0.52, 0.95);
        seg(m.x0, m.y0, m.ax, m.ay, 0xfff3a8, 7, 0.42, 0.88);
        kit.pin(m.ax, m.ay, 0xf2a900, 58);
        kit.sparks(m.ax, m.ay, 0xffe14d, 8, 3.8);
        kit.flash(m.ax, m.ay, 46, 0xfff3a8, 0.24);
        if (fin2(m.x1, m.y1)) {
          seg(m.ax, m.ay, m.x1, m.y1, 0xffd23f, 14, 0.42, 0.85);
          seg(m.ax, m.ay, m.x1, m.y1, 0xffffff, 6, 0.32, 0.80);
          kit.chev(m.x1, m.y1, Math.atan2(m.ay - m.y1, m.ax - m.x1), 0xf2a900, 2, 42, 40, 0.34);
        }
      } else if (fin4(m.x0, m.y0, m.x1, m.y1)) {
        seg(m.x0, m.y0, m.x1, m.y1, 0x4fc3f7, 16, 0.44, 0.94);
        seg(m.x0, m.y0, m.x1, m.y1, 0xffe14d, 7, 0.36, 0.86);
        kit.pin(m.x1, m.y1, 0x4fc3f7, 50);
        kit.sparks(m.x1, m.y1, 0xffe14d, 7, 3.4);
      }
    },

    // 20. Cabler loose cable miss sparks
    grappleMiss(m) {
      if (!fin2(m.x, m.y)) return;
      kit.sparks(m.x, m.y, 0xf2a900, 7, 3.2);
      kit.ring(m.x, m.y, 38, 0xffe14d, 0.26, 0, 0.72);
    },

    // 21. Ticket express gold-cyan pull zip-line + windup beacon ring
    ticketUse(m) {
      if (m.stage === 'go' && fin4(m.x0, m.y0, m.x1, m.y1)) {
        seg(m.x0, m.y0, m.x1, m.y1, 0xffd23f, 18, 0.52, 0.92);
        seg(m.x0, m.y0, m.x1, m.y1, 0x4fc3f7, 8, 0.46, 0.90);
        const ang = Math.atan2(m.y1 - m.y0, m.x1 - m.x0);
        kit.chev((m.x0 + m.x1) * 0.5, (m.y0 + m.y1) * 0.5, ang, 0x4fc3f7, 2, 48, 44, 0.38);
        kit.flash(m.x1, m.y1, 64, 0xfff3a8, 0.28);
        kit.ring(m.x1, m.y1, 78, 0x4fc3f7, 0.40, 0, 0.88);
      } else if (m.stage === 'wind') {
        const p = pos(m.id) || (fin2(m.x0, m.y0) ? { x: m.x0, y: m.y0 } : null);
        if (!p) return;
        const dur = Math.max(0.3, (m.ms || 700) / 1000);
        kit.ring(p.x, p.y, 78, 0xffd23f, dur, 0, 0.92);
        kit.pings(p.x, p.y, 58, 0x4fc3f7, 2, 0.12);
      } else {
        const p = pos(m.id) || (fin2(m.x0, m.y0) ? { x: m.x0, y: m.y0 } : null);
        if (p) kit.ring(p.x, p.y, 52, 0xb2ebf2, 0.28, 0, 0.65);
      }
    },

    // 22. Aide graceful lavender orbit link pulse
    attach(m) {
      const p = pos(m.id);
      if (!p) return;
      const col = Number.isFinite(m.color) ? m.color : 0xb39ddb;
      kit.ring(p.x, p.y, 88, col, 0.62, 0, 0.90);
      kit.ring(p.x, p.y, 62, 0xe1bee7, 0.52, 0.08, 0.82);
      kit.spiral(p.x, p.y, 68, 0xe1bee7, 8, true, 0.56);
      pulseRim(m.id, col, 1.0, 0.35);
      const sp = m.sid ? pos(m.sid) : null;
      if (sp) seg(sp.x, sp.y, p.x, p.y, 0xe1bee7, 10, 0.36, 0.72);
    },

    // 23. Aide graceful sparkle detach
    attachEnd(m) {
      const p = pos(m.id);
      if (!p) return;
      kit.sparks(p.x, p.y, 0xd1c4e9, 8, 3.0);
      kit.ring(p.x, p.y, 74, 0xb39ddb, 0.42, 0, 0.80);
      shape(SH.PLUS, p.x, p.y, 44, 0xf3e5f5, { rot: 0.785, dur: 0.36, z: 0.45, alpha: 0.85 });
    },
  };

  return {
    handle(m) {
      const h = H[m.k];
      if (!h) return false;
      try {
        h(m);
      } catch (_) {
        /* a status effect must never break fx */
      }
      return true;
    },
  };
}
