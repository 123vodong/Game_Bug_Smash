// src/ui/moba/AugmentPanel.js — 3-card Code Augment picker overlay (Lv 5, 10, 15).
// Screen-pinned, depth 92, supports 1 free reroll per pick + synergy hints.
import { AUGMENTS, RARITY_COLOR, AUGMENT_SYNERGIES } from '../../../shared/moba/augments.js';
import { t, tText, onLangChange } from '../../core/I18n.js';
import { FONT_TITLE, FONT_MONO, FONT_UI, hex, pin, drawPanel, makeButton } from './uiKit.js';
import { ensureAugmentTextures, applyAugmentIcon } from './skillIcons2d.js';

const DEPTH = 92;

export class AugmentPanel {
  constructor(scene, { onPick, onReroll } = {}) {
    this.scene = scene;
    this.onPick = onPick;
    this.onReroll = onReroll;
    this.isOpen = false;
    this._sig = '';
    this._offer = null;
    this._cardIcons = [];
    this._unsubAugTex = null;
    this.root = scene.add.container(0, 0).setDepth(DEPTH).setVisible(false);
    pin(this.root);
    this._onKey = (ev) => {
      if (!this.isOpen || !this._offer || ev?.repeat) return;
      const choices = this._offer.choices || [];
      if (ev.code === 'Digit1' && choices[0]) { ev.preventDefault?.(); this.onPick?.(choices[0]); }
      else if (ev.code === 'Digit2' && choices[1]) { ev.preventDefault?.(); this.onPick?.(choices[1]); }
      else if (ev.code === 'Digit3' && choices[2]) { ev.preventDefault?.(); this.onPick?.(choices[2]); }
      else if (ev.code === 'KeyR' && !Array.isArray(this._offer.slotRerolls) && (this._offer.rerolls || 0) > 0) {
        ev.preventDefault?.();
        this.onReroll?.();
      }
    };
    scene.input.keyboard?.on('keydown', this._onKey);
    this._unsubLang = onLangChange(() => { if (this.isOpen && this._offer) this._render(this._offer, this._owned || []); });
    scene.events.once('shutdown', () => this.destroy());
  }

  update(offer, owned = []) {
    if (!offer || !Array.isArray(offer.choices) || !offer.choices.length) {
      if (this.isOpen) this.hide();
      return;
    }
    const sig = `${offer.level}:${offer.rerolls}:${(offer.slotRerolls || []).join(',')}:${offer.choices.join(',')}:${(owned || []).join(',')}`;
    if (sig === this._sig && this.isOpen) return;
    this._sig = sig;
    this._offer = offer;
    this._owned = owned || [];
    this._render(offer, this._owned);
    this.isOpen = true;
    this.root.setVisible(true);
  }

  hide() {
    this._clearAugTex();
    this.isOpen = false;
    this._sig = '';
    this._offer = null;
    this.root.setVisible(false);
    this.root.removeAll(true);
  }

  _clearAugTex() {
    if (this._unsubAugTex) { this._unsubAugTex(); this._unsubAugTex = null; }
    this._cardIcons = [];
  }

  _refreshIcons() {
    if (!this.isOpen || !this.root?.scene || !this.scene?.textures) return;
    for (let i = 0; i < this._cardIcons.length; i++) {
      const entry = this._cardIcons[i];
      if (!entry) continue;
      applyAugmentIcon(this.scene, entry.img, entry.txt, entry.id, 62, entry.fallback);
    }
  }

  _render(offer, owned) {
    this._clearAugTex();
    this.root.removeAll(true);
    const s = this.scene;
    const { width: W, height: H } = s.scale;
    const ownedSet = new Set(owned);
    this._unsubAugTex = ensureAugmentTextures(s, offer.choices, () => this._refreshIcons());

    const dim = s.add.rectangle(0, 0, W, H, 0x050812, 0.72).setOrigin(0).setInteractive();
    dim.on('pointerdown', (p, lx, ly, ev) => ev?.stopPropagation?.());
    this.root.add(dim);

    const header = s.add.text(W / 2, 92, t('aug.title', { lv: offer.level }), {
      fontFamily: FONT_TITLE, fontSize: 28, color: '#ffd23f', stroke: '#000', strokeThickness: 5,
    }).setOrigin(0.5);
    const sub = s.add.text(W / 2, 128, t('aug.sub'), {
      fontFamily: FONT_MONO, fontSize: 13, color: '#bfd0ea',
    }).setOrigin(0.5);
    this.root.add([header, sub]);

    const cardW = 310, cardH = 340, gap = 28;
    const totalW = offer.choices.length * cardW + (offer.choices.length - 1) * gap;
    const x0 = W / 2 - totalW / 2;
    const cy = 160;

    offer.choices.forEach((id, i) => {
      const a = AUGMENTS[id];
      if (!a) return;
      const col = RARITY_COLOR[a.rarity] || 0x39c2ff;
      const cx = x0 + i * (cardW + gap);
      const card = s.add.container(cx, cy);
      const bg = s.add.rectangle(0, 0, cardW, cardH, 0x0d1424, 0.96).setOrigin(0).setStrokeStyle(2.5, col, 0.92);
      bg.setInteractive({ useHandCursor: true });
      bg.on('pointerover', () => bg.setFillStyle(0x16223d, 0.98).setStrokeStyle(3.5, 0xffffff, 1));
      bg.on('pointerout', () => bg.setFillStyle(0x0d1424, 0.96).setStrokeStyle(2.5, col, 0.92));
      bg.on('pointerdown', (p, lx, ly, ev) => {
        if (p.rightButtonDown?.()) return;
        ev?.stopPropagation?.();
        this.onPick?.(a.id);
      });

      const rar = s.add.text(14, 14, `${a.rarity.toUpperCase()} · ${a.group.toUpperCase()}`, {
        fontFamily: FONT_MONO, fontSize: 11, color: hex(col),
      });
      const icon = s.add.text(cardW / 2, 82, a.icon || '[+]', { fontSize: 44 }).setOrigin(0.5);
      const iconImg = s.add.image(cardW / 2, 82, '__DEFAULT').setVisible(false);
      this._cardIcons.push({ id: a.id, img: iconImg, txt: icon, fallback: a.icon || '' });
      applyAugmentIcon(s, iconImg, icon, a.id, 62, a.icon || '');
      const name = s.add.text(cardW / 2, 134, a.name, {
        fontFamily: FONT_TITLE, fontSize: 18, color: '#ffffff', stroke: '#000', strokeThickness: 3, align: 'center', wordWrap: { width: cardW - 24 },
      }).setOrigin(0.5);
      const desc = s.add.text(cardW / 2, 198, tText(`aug.${a.id}`, a.desc), {
        fontFamily: FONT_UI, fontSize: 13, color: '#d5e2f5', align: 'center', wordWrap: { width: cardW - 32 }, lineSpacing: 4,
      }).setOrigin(0.5);

      const syn = AUGMENT_SYNERGIES.find((sy) => sy.requires.includes(a.id) && sy.requires.some((r) => r !== a.id && ownedSet.has(r)));
      const synTxt = s.add.text(cardW / 2, 274, syn ? t('aug.synergy', { name: syn.name }) : '', {
        fontFamily: FONT_MONO, fontSize: 11, color: '#39ff14', align: 'center',
      }).setOrigin(0.5);

      const pickHint = s.add.text(cardW / 2, cardH - 22, t('aug.pickHint', { n: i + 1 }), {
        fontFamily: FONT_TITLE, fontSize: 12, color: hex(col),
      }).setOrigin(0.5);

      card.add([bg, rar, icon, iconImg, name, desc, synTxt, pickHint]);
      this.root.add(card);

      const canRoll = (offer.slotRerolls?.[i] || 0) > 0;
      const rrBg = s.add.rectangle(cx + cardW / 2, cy + cardH + 28, 176, 36, canRoll ? 0x102138 : 0x0b101b, 0.96)
        .setStrokeStyle(2, canRoll ? 0x39c2ff : 0x334155, canRoll ? 0.95 : 0.45);
      const rrTxt = s.add.text(cx + cardW / 2, cy + cardH + 28, canRoll ? t('aug.reroll') : t('aug.rerolled'), {
        fontFamily: FONT_TITLE, fontSize: 13, color: canRoll ? '#7ec8ff' : '#64748b', stroke: '#000', strokeThickness: 2,
      }).setOrigin(0.5);
      if (canRoll) {
        rrBg.setInteractive({ useHandCursor: true });
        rrBg.on('pointerover', () => { rrBg.setFillStyle(0x1a3558, 1).setStrokeStyle(2.5, 0xffffff, 1); rrTxt.setColor('#ffffff'); });
        rrBg.on('pointerout', () => { rrBg.setFillStyle(0x102138, 0.96).setStrokeStyle(2, 0x39c2ff, 0.95); rrTxt.setColor('#7ec8ff'); });
        rrBg.on('pointerdown', (p, lx, ly, ev) => {
          if (p.rightButtonDown?.()) return;
          ev?.stopPropagation?.();
          this.onReroll?.(i);
        });
      }
      this.root.add([rrBg, rrTxt]);
    });

    if (!Array.isArray(offer.slotRerolls) && (offer.rerolls || 0) > 0) {
      const rrBg = s.add.rectangle(W / 2, cy + cardH + 46, 220, 42, 0x102138, 0.96)
        .setStrokeStyle(2, 0x39c2ff, 0.95).setInteractive({ useHandCursor: true });
      const rrTxt = s.add.text(W / 2, cy + cardH + 46, t('aug.rerollFree', { n: offer.rerolls }), {
        fontFamily: FONT_TITLE, fontSize: 15, color: '#7ec8ff', stroke: '#000', strokeThickness: 2,
      }).setOrigin(0.5);
      rrBg.on('pointerover', () => { rrBg.setFillStyle(0x1a3558, 1).setStrokeStyle(2.5, 0xffffff, 1); rrTxt.setColor('#ffffff'); });
      rrBg.on('pointerout', () => { rrBg.setFillStyle(0x102138, 0.96).setStrokeStyle(2, 0x39c2ff, 0.95); rrTxt.setColor('#7ec8ff'); });
      rrBg.on('pointerdown', (p, lx, ly, ev) => {
        if (p.rightButtonDown?.()) return;
        ev?.stopPropagation?.();
        this.onReroll?.();
      });
      this.root.add([rrBg, rrTxt]);
    }
    pin(this.root);
  }

  destroy() {
    this._clearAugTex();
    if (this._onKey) { this.scene?.input?.keyboard?.off('keydown', this._onKey); this._onKey = null; }
    if (this._unsubLang) { this._unsubLang(); this._unsubLang = null; }
    this.root?.destroy();
    this.root = null;
  }
}
