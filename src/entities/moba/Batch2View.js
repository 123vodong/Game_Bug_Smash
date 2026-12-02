// Batch2View: ChampionView extras for the batch 2 roster (docs/superpowers/specs/2026-12-01-new-champions-batch2-design.md).
// Everything is driven by synced `kit:` tags and built lazily, so champions without these tags pay nothing.
//   kit:budget:<0-100>  Ledger budget bar above the HP bar (cracked red in Overdraft)
//   kit:stance:flight   Arch body lift with a shrinking ground shadow
//   kit:cv:<0-6>        Recruiter CV counter beside the level badge
//   kit:charge:1        Roadmap white pulsing outline (windup and go)
import { approach } from './mobaGfx.js';
import { CC_TUNING } from '../../../shared/moba/champions.js';

const BAR_W = 76, BAR_Y = -114;
const LIFT_PX = CC_TUNING.AIR_LIFT_PX || 70;

export class Batch2View {
  constructor(view, scene) {
    this.v = view; this.s = scene;
    this.lift = 0; this._want = 0;
    this._pct = -1; this._od = false; this._flashT = 0;
    this._bar = null; this._cvT = null; this._ring = null; this._chargeOn = false;
  }

  _buildBar() {
    const s = this.s, v = this.v;
    this._bg = s.add.rectangle(0, BAR_Y - 9, BAR_W + 4, 7, 0x000000, 0.82);
    this._fill = s.add.rectangle(-BAR_W / 2, BAR_Y - 9, BAR_W, 4, 0xb8c0cc, 1).setOrigin(0, 0.5);
    this._crack = s.add.graphics().setVisible(false);
    this._crack.lineStyle(1.5, 0x1a0000, 0.9);
    this._crack.beginPath();
    for (let i = 0; i <= 8; i++) { const x = -BAR_W / 2 + (BAR_W * i) / 8, y = BAR_Y - 9 + (i % 2 ? 2 : -2); if (i) this._crack.lineTo(x, y); else this._crack.moveTo(x, y); }
    this._crack.strokePath();
    v.ov.add([this._bg, this._fill, this._crack]);
    this._bar = true;
  }

  /** Re-read the kit tags (called by ChampionView._applyKit when the buffs string changed). */
  apply(k) {
    const v = this.v;
    if (k.budget !== undefined) {
      if (!this._bar) this._buildBar();
      const pct = Math.max(0, Math.min(100, Number(k.budget) || 0)), od = k.stance === 'overdraft';
      if (pct !== this._pct || od !== this._od) {
        if (this._pct >= 0 && pct > this._pct + 15) this._flashT = 220; // refill swipe (Quarterly Close / Bailout)
        this._pct = pct; this._od = od;
        this._fill.width = Math.max(0, BAR_W * (pct / 100));
        this._fill.setFillStyle(od ? 0xff5a5a : 0xb8c0cc, 1);
        this._crack.setVisible(od);
        this._bg.setFillStyle(od ? 0x3a0a0a : 0x000000, 0.82);
      }
    } else if (this._bar && this._bg.visible) { this._bg.setVisible(false); this._fill.setVisible(false); this._crack.setVisible(false); this._pct = -1; }
    if (this._bar && k.budget !== undefined && !this._bg.visible) { this._bg.setVisible(true); this._fill.setVisible(true); }
    this._want = k.stance === 'flight' ? LIFT_PX : 0;
    if (k.cv !== undefined) {
      if (!this._cvT) {
        this._cvT = this.s.add.text(-BAR_W / 2 - 13, BAR_Y + 17, '', { fontSize: 11, fontFamily: 'Arial, sans-serif', color: '#ff9ec4', stroke: '#000', strokeThickness: 3 }).setOrigin(0.5);
        v.ov.add(this._cvT);
      }
      const n = Math.max(0, Math.min(9, parseInt(k.cv, 10) || 0));
      this._cvT.setText(n ? `CV ${n}` : '').setVisible(n > 0);
    } else if (this._cvT) this._cvT.setVisible(false);
    const ch = k.charge === '1';
    if (ch !== this._chargeOn) {
      this._chargeOn = ch;
      if (ch && !this._ring) { this._ring = this.s.add.ellipse(0, -46, 70, 112).setStrokeStyle(4, 0xffffff, 0.95); v.c.add(this._ring); }
      this._ring?.setVisible(ch);
    }
  }

  /** Per-frame: flight lift easing (+ shadow shrink), budget flash, charge pulse. */
  frame(dt, now) {
    const v = this.v;
    if (this.lift !== this._want) {
      this.lift += (this._want - this.lift) * approach(dt, 14);
      if (Math.abs(this._want - this.lift) < 0.5) this.lift = this._want;
      v.shadow.setScale(1 - 0.4 * (this.lift / LIFT_PX));
    }
    if (this._flashT > 0 && this._bar) { this._flashT -= dt * 1000; this._fill.setAlpha(this._flashT > 0 ? 0.5 + 0.5 * Math.sin(now / 25) : 1); }
    if (this._chargeOn && this._ring) this._ring.setAlpha(0.55 + 0.45 * Math.sin(now / 70)).setPosition(0, -46 - this.lift);
  }
}
