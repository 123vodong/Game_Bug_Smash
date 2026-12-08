// src/ui/moba/ShopPanel.js — Team Mode 2D shop: LoL + AoV style "Office Supply Store".
// Author: Duke Nguyen <duc.nguyen@onethesis.com>
//
// Item behavior and shop rules: docs/03_ITEMS_AND_PASSIVES.md.
//   const shop = new ShopPanel(scene, { onBuy, onSell, onUndo });
//   shop.open(); shop.openTo(itemId); shop.close(); shop.toggle(); shop.isOpen
//   shop.update({ gold, items, canShop })          // every frame — cheap, re-renders only on change
//   shop.setChampion(champId)                      // drives Recommended view & strip
//   shop.setUndoCount(n)                           // shows/hides real LoL 100% Undo button
//   shop.getPinnedItem(); shop.clearPinned()       // queued item target id for HUD progress ring & quick-buy
//   shop.contains(x, y)                            // true while open and screen point is over panel
//   shop.root                                      // top-level container
//   shop.destroy()                                 // also runs automatically on scene shutdown
// Screen-pinned (scrollFactor 0), depth 86, hidden until open(); safe to construct before connecting.
import {
  ITEMS,
  SHOP_ORDER,
  MAX_ITEM_SET_SLOTS,
  buyBlocker,
  recipePlan,
  missingComponents,
  smartBuyPlan,
  itemMatchesFilter,
  situationalCountersFor,
  sanitizeItemSet,
  resolveBuildOrder,
} from '../../../shared/moba/items.js';
import { CHAMPIONS } from '../../../shared/moba/champions.js';
import { INVENTORY_SLOTS, sellValue } from '../../../shared/moba/rules.js';
import { AudioManager } from '../../core/AudioManager.js';
import { SaveManager } from '../../core/SaveManager.js';
import { t, tText, onLangChange } from '../../core/I18n.js';
import { ensureItemTextures, applyItemIcon } from './itemIcons2d.js';
import {
  FONT_TITLE, FONT_MONO, FONT_UI, NEON, hex, glow, pin, drawPanel, makeButton,
  fillRR, strokeRR, itemStatLine, slotAt, fmtGold, clipName,
} from './uiKit.js';

const DEPTH = 86;
const GRID_X = 16;
const FILTER_Y = 75, FILTER_H = 24;
const CATALOG_TOP = 104, CATALOG_BOTTOM = 668;
const VIEW_H = CATALOG_BOTTOM - CATALOG_TOP;
const HEAD_H = 20, SECTION_GAP = 10, REC_BANNER_H = 22;
const TILE_W = 164, TILE_H = 54, COL_GAP = 7, ROW_GAP = 6, COLS = 5;
const GRID_W = 862;                          // 5*164 + 4*7 = 848 + 14px scrollbar gutter
const SB_X = GRID_X + GRID_W - 10, SB_W = 10;
const RX = GRID_X + GRID_W + 16, RW = 264;   // right column: detail, inventory, recommended
const PW = RX + RW + 16, PH = 682;           // 1174 x 682
const RIGHT_Y = FILTER_Y;
const DETAIL_H = 410;
const INV_Y = RIGHT_Y + DETAIL_H + 14;
const REC_Y = INV_Y + 68;
const MAX_RECIPE_COMPONENTS = Math.max(3, ...Object.values(ITEMS).map((it) => it.recipe?.length || 0));
const MAX_BUILDS_INTO = 5;
const MAX_SECTIONS = 5;
const DOUBLE_CLICK_MS = 380;

const FILTERS = [
  { id: 'rec',    key: 'shop.tab.rec',    fallback: 'REC',    color: NEON.yellow, isTab: true },
  { id: 'all',    key: 'shop.tab.all',    fallback: 'ALL',    color: NEON.cyan,   isTab: true },
  { id: 'ad',     key: 'shop.flt.ad',     fallback: 'AD',     color: 0xff8a65 },
  { id: 'ap',     key: 'shop.flt.ap',     fallback: 'AP',     color: 0xb388ff },
  { id: 'as',     key: 'shop.flt.as',     fallback: 'AS',     color: 0xffd54f },
  { id: 'tank',   key: 'shop.flt.tank',   fallback: 'TANK',   color: 0x69f0ae },
  { id: 'util',   key: 'shop.flt.util',   fallback: 'CDR',    color: 0x64b5f6 },
  { id: 'boots',  key: 'shop.flt.boots',  fallback: 'BOOTS',  color: 0x80deea },
  { id: 'active', key: 'shop.flt.active', fallback: 'ACTIVE', color: 0x00e5ff },
];

const TIERS = [
  { id: 'consumable', key: 'shop.sec.snacks',   fallback: 'SNACKS',           color: 0x7ed957 },
  { id: 'basic',      key: 'shop.sec.basic',    fallback: 'BASIC COMPONENTS', color: 0x7ec8ff },
  { id: 'core',       key: 'shop.sec.coreGear', fallback: 'CORE GEAR',        color: 0xffd23f },
];

const TIER_COLOR = { consumable: 0x7ed957, basic: 0x7ec8ff, core: 0xffd23f };
const swallow = (p, x, y, ev) => ev?.stopPropagation?.();

/** Translate with fallback so UI never renders a raw key. */
function tr(key, fallback, vars = null) {
  const out = t(key, vars);
  if (out !== key) return out;
  if (!vars) return fallback;
  let s = fallback;
  for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, String(v));
  return s;
}

/** Localize buyBlocker() reasons via shop.block.* keys when present. */
function localizeBlocker(reason) {
  if (!reason) return tr('shop.cannotBuy', 'CANNOT BUY');
  if (reason === 'inventory full') return tr('shop.block.full', 'Inventory full');
  if (reason === 'already own boots') return tr('shop.block.boots', 'Already own boots');
  if (reason === 'already own active') return tr('shop.block.active', 'Already own active item');
  return reason.charAt(0).toUpperCase() + reason.slice(1);
}

/** Shrink a wrapped title (maxFs -> minFs) until it fits maxH; then ellipsize it. */
function fitTitle(txt, full, maxH, maxFs = 12, minFs = 10) {
  txt.setFontSize(maxFs).setText(full);
  for (let fs = maxFs; fs >= minFs && txt.height > maxH; fs--) txt.setFontSize(fs);
  if (txt.height <= maxH) return;
  const words = String(full).split(' ');
  while (words.length > 1 && txt.height > maxH) {
    words.pop();
    txt.setText(`${words.join(' ')}…`);
  }
}

/** Fit a single-line button label inside maxW without clipping. */
function fitButtonLabel(btn, text, maxW, maxFs = 14, minFs = 10) {
  btn.setLabel(text);
  const lbl = btn.label;
  if (!lbl) return;
  lbl.setFontSize(maxFs);
  for (let fs = maxFs - 1; fs >= minFs && lbl.width > maxW; fs--) lbl.setFontSize(fs);
}

export class ShopPanel {
  constructor(scene, { onBuy, onSell, onUndo } = {}) {
    this.scene = scene;
    this.onBuy = typeof onBuy === 'function' ? onBuy : null;
    this.onSell = typeof onSell === 'function' ? onSell : null;
    this.onUndo = typeof onUndo === 'function' ? onUndo : null;
    this._selSlot = null;
    this._undoCount = 0;
    this._undoHover = false;
    this._open = false;
    this._gold = 0;
    this._canShop = false;
    this._slots = new Array(INVENTORY_SLOTS).fill('');
    this._sel = null;
    this._hover = null;
    this._build = [];
    this._isCustomBuild = false;
    this._editBuild = false;
    this._editSelIdx = -1;
    this._customHover = false;
    this._resetHover = false;
    this._champ = null;
    this._filter = 'rec';
    this._pinned = '';
    this._scrollIdx = 0;
    this._scrollStops = [0];
    this._maxScroll = 0;
    this._totalContentH = 0;
    this._flashReason = null;
    this._dirty = true;
    this._last = { id: null, at: 0 };
    this._tiles = [];
    this._tileById = new Map();
    this._filterPills = [];
    this._secHeaders = [];
    this._inv = [];
    this._rec = [];

    const { width: W, height: H } = scene.scale;
    this._left = Math.round(W / 2 - PW / 2);
    this._top = Math.round(H / 2 - PH / 2);
    this.root = scene.add.container(this._left + PW / 2, this._top + PH / 2)
      .setDepth(DEPTH).setVisible(false);
    this._body = scene.add.container(-PW / 2, -PH / 2);
    this.root.add(this._body);

    this._buildFrame();
    this._buildFilterBar();
    this._buildGrid();
    this._buildDetail();
    this._buildInventory();
    this._buildRecommended();
    pin(this.root);

    this._onEsc = () => { if (this._open) scene.time.delayedCall(0, () => this.close()); };
    this._onWheel = (pointer, currentlyOver, deltaX, deltaY) => {
      if (!this._open || this._maxScroll <= 0 || !pointer) return;
      const px = pointer.x, py = pointer.y;
      if (px < this._left || px > this._left + RX || py < this._top + FILTER_Y || py > this._top + PH) return;
      const dir = deltaY > 0 ? 1 : (deltaY < 0 ? -1 : 0);
      if (dir) this._stepScroll(dir);
    };
    scene.input.keyboard?.on('keydown-ESC', this._onEsc);
    scene.input?.on('wheel', this._onWheel);
    this._unsubLang = onLangChange(() => {
      this._refreshLang();
      this._dirty = true;
      if (this._open) this._render();
    });
    this._unsubTex = ensureItemTextures(scene, () => {
      this._dirty = true;
      if (this._open) this._render();
    });
    this._unsubItemSet = SaveManager.onItemSetChange((cid) => {
      if (this._champ?.id === cid) {
        this._reloadBuild();
        this._dirty = true;
        if (this._open) this._render();
      }
    });
    scene.events.once('shutdown', () => this.destroy());
  }

  // ───────────────────────── public API ─────────────────────────
  get isOpen() { return this._open; }

  getPinnedItem() { return this._pinned || ''; }

  clearPinned() {
    if (!this._pinned) return;
    this._pinned = '';
    this._dirty = true;
    if (this._open) this._render();
  }

  setUndoCount(n) {
    const next = Math.max(0, Number(n) || 0);
    if (next === this._undoCount) return;
    this._undoCount = next;
    this._dirty = true;
    if (this._open) this._render();
  }

  openTo(itemId) {
    if (!this.root.scene) return;
    this._selSlot = null;
    if (itemId && ITEMS[itemId]) {
      if (this._sel !== itemId) this._flashReason = null;
      this._sel = itemId;
    } else if (!this._sel) {
      this._sel = this._defaultSelection();
    }
    this._dirty = true;
    if (!this._open) {
      this.open();
    } else {
      this._render();
      AudioManager.uiClick();
    }
  }

  open() {
    if (this._open || !this.root.scene) return;
    this._open = true;
    if (!this._sel) this._sel = this._defaultSelection();
    this._render();
    const r = this.root;
    this.scene.tweens.killTweensOf(r);
    r.setVisible(true).setAlpha(0).setScale(0.96);
    this.scene.tweens.add({ targets: r, alpha: 1, scale: 1, duration: 140, ease: 'Cubic.easeOut' });
    AudioManager.uiClick();
  }

  close() {
    if (!this._open) return;
    this._open = false;
    this._hover = null;
    this._treeHover = -1;
    this._intoHover = -1;
    this._pinHover = false;
    this._undoHover = false;
    this._editBuild = false;
    this._editSelIdx = -1;
    this._customHover = false;
    this._resetHover = false;
    this._flashReason = null;
    const r = this.root;
    if (!r.scene) return;
    this.scene.tweens.killTweensOf(r);
    this.scene.tweens.add({
      targets: r, alpha: 0, scale: 0.97, duration: 110, ease: 'Cubic.easeIn',
      onComplete: () => r.setVisible(false),
    });
  }

  toggle() { if (this._open) this.close(); else this.open(); }

  /** Feed live values. Allocation-free; marks dirty only when something changed. */
  update(s) {
    if (!s) return;
    const gold = Math.max(0, Math.floor(Number(s.gold) || 0));
    const canShop = !!s.canShop;
    let changed = false;
    if (gold !== this._gold) { this._gold = gold; changed = true; }
    if (canShop !== this._canShop) { this._canShop = canShop; changed = true; }
    for (let i = 0; i < INVENTORY_SLOTS; i++) {
      const v = slotAt(s.items, i);
      if (v !== this._slots[i]) {
        this._slots[i] = v;
        changed = true;
        if (!v && this._selSlot === i) this._selSlot = null;
      }
    }
    if (this._pinned && (this._slots.includes(this._pinned) || buyBlocker(this._slots, this._pinned)?.startsWith('already own'))) {
      this._pinned = '';
      changed = true;
    }
    if (this._flashReason && this.scene.time.now >= this._flashReason.until) {
      this._flashReason = null;
      changed = true;
    }
    if (changed) this._dirty = true;
    if (this._open && this._dirty) this._render();
  }

  /** Optional: drive Recommended view and strip from SaveManager custom set or CHAMPIONS[champId].build. */
  setChampion(champId) {
    const c = CHAMPIONS[champId] || null;
    this._champ = c;
    this._editBuild = false;
    this._editSelIdx = -1;
    this._reloadBuild();
    if (!this._sel) this._sel = this._defaultSelection();
    this._dirty = true;
    if (this._open) this._render();
  }

  _reloadBuild() {
    const custom = this._champ ? SaveManager.getItemSet(this._champ.id) : null;
    this._isCustomBuild = !!(custom && custom.length);
    this._build = resolveBuildOrder(this._champ?.build, custom);
    if (this._editSelIdx >= this._build.length) this._editSelIdx = this._build.length - 1;
  }

  /** Active 6-slot build order (custom set override or champion default). */
  getBuild() {
    return this._build.slice();
  }

  /** True while open and the screen point (x, y) is over the panel. */
  contains(x, y) {
    return this._open && x >= this._left && x <= this._left + PW && y >= this._top && y <= this._top + PH;
  }

  destroy() {
    this.scene?.input?.keyboard?.off('keydown-ESC', this._onEsc);
    this.scene?.input?.off('wheel', this._onWheel);
    if (this._unsubLang) { this._unsubLang(); this._unsubLang = null; }
    if (this._unsubTex) { this._unsubTex(); this._unsubTex = null; }
    if (this._unsubItemSet) { this._unsubItemSet(); this._unsubItemSet = null; }
    if (this.root && this.root.scene) this.root.destroy();
    this._open = false;
  }

  _refreshLang() {
    this._titleText?.setText(`[SHOP] ${t('shop.title')}`);
    this._intoLabel?.setText(t('shop.buildsInto'));
    this._reqLabel?.setText(t('shop.requires'));
    this._reqHint?.setText(t('shop.reqHint'));
    this._hintText?.setText(t('shop.hint'));
    this._layoutFilterBar();
  }

  // ───────────────────────── build ─────────────────────────
  _buildFrame() {
    const s = this.scene, B = this._body;
    const blocker = s.add.rectangle(0, 0, PW, PH, 0x000000, 0).setOrigin(0).setInteractive();
    blocker.on('pointerdown', swallow);
    blocker.on('pointerup', swallow);
    const g = s.add.graphics();
    drawPanel(g, 0, 0, PW, PH, { color: NEON.yellow, radius: 18, halo: 0.14, fill: 0x070b16, fillAlpha: 1 });
    g.fillStyle(NEON.yellow, 0.07);
    fillRR(g, 8, 8, PW - 16, 38, 12);
    g.lineStyle(1, 0xffffff, 0.08);
    g.lineBetween(RX - 9, RIGHT_Y, RX - 9, PH - 14);

    const title = this._titleText = s.add.text(20, 27, `[SHOP] ${t('shop.title')}`, {
      fontFamily: FONT_TITLE, fontSize: 20, color: '#ffffff', stroke: '#000000', strokeThickness: 4,
    }).setOrigin(0, 0.5);
    title.x -= glow(title, NEON.yellow, 8);

    this._goldText = s.add.text(PW - 56, 27, '0 G', {
      fontFamily: FONT_TITLE, fontSize: 20, color: '#ffd23f', stroke: '#000000', strokeThickness: 4,
      padding: { y: 3 },
    }).setOrigin(1, 0.5);

    const cbg = s.add.circle(PW - 28, 27, 15, 0x1a0a10, 1).setStrokeStyle(2, NEON.red, 0.9);
    const cx = s.add.text(PW - 28, 27, 'X', {
      fontFamily: FONT_UI, fontSize: 16, fontStyle: 'bold', color: '#ff8a8a',
    }).setOrigin(0.5);
    const chit = s.add.rectangle(PW - 28, 27, 38, 38, 0xffffff, 0).setInteractive({ useHandCursor: true });
    chit.on('pointerover', () => cbg.setFillStyle(0x3a0a18, 1));
    chit.on('pointerout', () => cbg.setFillStyle(0x1a0a10, 1));
    chit.on('pointerdown', swallow);
    chit.on('pointerup', (p, x, y, ev) => { ev?.stopPropagation?.(); AudioManager.uiClick(); this.close(); });

    this._statusG = s.add.graphics();
    this._statusText = s.add.text(PW / 2, 60, '', {
      fontFamily: FONT_MONO, fontSize: 12, fontStyle: 'bold', color: '#7ed957', padding: { y: 1 },
    }).setOrigin(0.5);
    B.add([blocker, g, title, this._goldText, cbg, cx, chit, this._statusG, this._statusText]);
  }

  _buildFilterBar() {
    const s = this.scene, B = this._body;
    this._filterDivider = s.add.graphics();
    B.add(this._filterDivider);
    this._filterHover = null;

    for (const def of FILTERS) {
      const c = s.add.container(GRID_X, FILTER_Y);
      const bg = s.add.graphics();
      const txt = s.add.text(0, FILTER_H / 2, tr(def.key, def.fallback), {
        fontFamily: FONT_TITLE, fontSize: 11, color: '#cfe3f5',
      }).setOrigin(0.5);
      const hit = s.add.rectangle(0, FILTER_H / 2, 60, FILTER_H, 0xffffff, 0)
        .setInteractive({ useHandCursor: true });
      const pill = { def, c, bg, txt, hit, w: 60 };
      hit.on('pointerover', () => { this._filterHover = def.id; this._paintFilterBar(); });
      hit.on('pointerout', () => { if (this._filterHover === def.id) { this._filterHover = null; this._paintFilterBar(); } });
      hit.on('pointerdown', swallow);
      hit.on('pointerup', (p, lx, ly, ev) => {
        ev?.stopPropagation?.();
        if (!this._open) return;
        this._setFilter(def.id);
      });
      c.add([bg, txt, hit]);
      B.add(c);
      this._filterPills.push(pill);
    }
    this._layoutFilterBar();
  }

  _layoutFilterBar() {
    if (!this._filterPills.length) return;
    let fs = 11, padX = 10, gap = 6, divGap = 12;
    const measure = () => {
      let total = 0;
      for (let i = 0; i < this._filterPills.length; i++) {
        const p = this._filterPills[i];
        p.txt.setFontSize(fs).setText(tr(p.def.key, p.def.fallback));
        p.w = Math.max(42, Math.ceil(p.txt.width) + padX * 2);
        total += p.w;
        if (i < this._filterPills.length - 1) total += (i === 1 ? divGap : gap);
      }
      return total;
    };
    let total = measure();
    if (total > GRID_W) { fs = 10; padX = 7; gap = 4; divGap = 10; total = measure(); }
    if (total > GRID_W) { fs = 9; padX = 5; gap = 3; divGap = 8; total = measure(); }
    if (total > GRID_W) {
      const scale = (GRID_W - (this._filterPills.length - 2) * gap - divGap) / Math.max(1, total - (this._filterPills.length - 2) * gap - divGap);
      for (const p of this._filterPills) p.w = Math.max(36, Math.floor(p.w * scale));
    }

    let cx = GRID_X;
    this._filterDivider.clear();
    for (let i = 0; i < this._filterPills.length; i++) {
      const p = this._filterPills[i];
      p.c.setPosition(cx, FILTER_Y);
      p.txt.setPosition(p.w / 2, FILTER_H / 2);
      p.hit.setPosition(p.w / 2, FILTER_H / 2).setSize(p.w, FILTER_H);
      if (p.hit.input?.hitArea) p.hit.input.hitArea.setSize(p.w, FILTER_H);
      cx += p.w;
      if (i === 1) {
        const dx = cx + Math.floor(divGap / 2);
        this._filterDivider.lineStyle(1, 0xffffff, 0.16);
        this._filterDivider.lineBetween(dx, FILTER_Y + 4, dx, FILTER_Y + FILTER_H - 4);
        cx += divGap;
      } else if (i < this._filterPills.length - 1) {
        cx += gap;
      }
    }
    this._paintFilterBar();
  }

  _paintFilterBar() {
    for (const p of this._filterPills) {
      const active = this._filter === p.def.id;
      const hov = this._filterHover === p.def.id;
      const col = p.def.color;
      p.bg.clear();
      p.bg.fillStyle(active ? 0x182a45 : (hov ? 0x111d32 : 0x0a1120), 0.98);
      fillRR(p.bg, 0, 0, p.w, FILTER_H, 7);
      if (active) {
        p.bg.fillStyle(col, 0.16);
        fillRR(p.bg, 1, 1, p.w - 2, FILTER_H - 2, 6);
      }
      p.bg.lineStyle(active ? 1.8 : 1, active ? col : (hov ? 0x7ec8ff : 0x2c405c), active ? 0.98 : (hov ? 0.75 : 0.5));
      strokeRR(p.bg, 0, 0, p.w, FILTER_H, 7);
      p.txt.setColor(active ? '#ffffff' : (hov ? '#e5f2ff' : (p.def.isTab ? hex(col) : '#9fb6d4')));
    }
  }

  _setFilter(filterId) {
    if (this._filter === filterId) return;
    this._filter = filterId;
    this._scrollIdx = 0;
    AudioManager.uiClick();
    this._paintFilterBar();
    this._dirty = true;
    if (this._open) this._render();
  }

  _buildGrid() {
    const s = this.scene, B = this._body;
    // Compact recommended banner (shown at top of catalog in 'rec' mode)
    this._recBannerG = s.add.graphics();
    this._recBannerTitle = s.add.text(GRID_X + 8, CATALOG_TOP + REC_BANNER_H / 2, '', {
      fontFamily: FONT_TITLE, fontSize: 11, color: '#ffd23f',
    }).setOrigin(0, 0.5);
    this._recBannerTip = s.add.text(GRID_X + GRID_W - 18, CATALOG_TOP + REC_BANNER_H / 2, '', {
      fontFamily: FONT_MONO, fontSize: 10, color: '#9ab4d4',
    }).setOrigin(1, 0.5);
    B.add([this._recBannerG, this._recBannerTitle, this._recBannerTip]);

    // Section divider lines & reusable header labels
    this._secLinesG = s.add.graphics();
    B.add(this._secLinesG);
    for (let i = 0; i < MAX_SECTIONS; i++) {
      const head = s.add.text(GRID_X + 2, CATALOG_TOP, '', {
        fontFamily: FONT_TITLE, fontSize: 11, color: '#ffd23f',
      }).setOrigin(0, 0.5).setVisible(false);
      const sub = s.add.text(GRID_X + GRID_W - 18, CATALOG_TOP, '', {
        fontFamily: FONT_MONO, fontSize: 10, color: '#8fa6c4',
      }).setOrigin(1, 0.5).setVisible(false);
      B.add([head, sub]);
      this._secHeaders.push({ head, sub });
    }

    // Persistent catalog tile pool (one per item in SHOP_ORDER)
    for (const id of SHOP_ORDER) {
      if (!ITEMS[id]) continue;
      const tile = this._makeTile(id, GRID_X, CATALOG_TOP);
      this._tiles.push(tile);
      this._tileById.set(id, tile);
    }

    // Compact vertical scrollbar (only shown when content overflows)
    this._sbG = s.add.graphics();
    this._sbUp = s.add.text(SB_X + SB_W / 2, CATALOG_TOP + 8, '▲', {
      fontFamily: FONT_UI, fontSize: 10, color: '#9ab4d4',
    }).setOrigin(0.5).setVisible(false);
    this._sbDown = s.add.text(SB_X + SB_W / 2, CATALOG_BOTTOM - 8, '▼', {
      fontFamily: FONT_UI, fontSize: 10, color: '#9ab4d4',
    }).setOrigin(0.5).setVisible(false);
    this._sbUpHit = s.add.rectangle(SB_X + SB_W / 2, CATALOG_TOP + 9, 20, 20, 0xffffff, 0)
      .setInteractive({ useHandCursor: true }).setVisible(false);
    this._sbDownHit = s.add.rectangle(SB_X + SB_W / 2, CATALOG_BOTTOM - 9, 20, 20, 0xffffff, 0)
      .setInteractive({ useHandCursor: true }).setVisible(false);
    this._sbUpHit.on('pointerdown', swallow);
    this._sbUpHit.on('pointerup', (p, lx, ly, ev) => { ev?.stopPropagation?.(); this._stepScroll(-1); });
    this._sbDownHit.on('pointerdown', swallow);
    this._sbDownHit.on('pointerup', (p, lx, ly, ev) => { ev?.stopPropagation?.(); this._stepScroll(1); });
    B.add([this._sbG, this._sbUp, this._sbDown, this._sbUpHit, this._sbDownHit]);
  }

  _makeTile(id, x, y) {
    const s = this.scene, it = ITEMS[id];
    const c = s.add.container(x, y);
    const bg = s.add.graphics();
    const img = s.add.image(22, 20, '__DEFAULT').setDisplaySize(32, 32).setVisible(false);
    const emoji = s.add.text(22, 20, it.emoji, { fontSize: 20, padding: { y: 2 } }).setOrigin(0.5);
    const pinMark = s.add.text(4, 2, '*', {
      fontFamily: FONT_UI, fontSize: 10, color: '#ffd23f', stroke: '#000000', strokeThickness: 3,
    }).setOrigin(0, 0).setVisible(false);
    const cost = s.add.text(22, 46, `${it.cost}g`, {
      fontFamily: FONT_MONO, fontSize: 10, fontStyle: 'bold', color: '#ffd23f',
    }).setOrigin(0.5);
    const name = s.add.text(45, 5, it.name, {
      fontFamily: FONT_UI, fontSize: 11.5, fontStyle: 'bold', color: '#ffffff', lineSpacing: -2,
      wordWrap: { width: TILE_W - 66, useAdvancedWrap: true },
    });
    fitTitle(name, it.name, 28, 12, 10);
    const stat = s.add.text(45, TILE_H - 5, itemStatLine(it, true), {
      fontFamily: FONT_MONO, fontSize: 9.5, color: '#8fd0ff',
    }).setOrigin(0, 1);
    if (stat.width > TILE_W - 50) stat.setText(stat.text.replace(/ {2}/g, ' '));
    for (let fs = 9; fs >= 7 && stat.width > TILE_W - 50; fs--) stat.setFontSize(fs);
    const badge = s.add.text(TILE_W - 4, 3, '', {
      fontFamily: FONT_TITLE, fontSize: 9, color: '#7ed957', stroke: '#000000', strokeThickness: 3,
    }).setOrigin(1, 0);
    const hit = s.add.rectangle(0, 0, TILE_W, TILE_H, 0xffffff, 0).setOrigin(0)
      .setInteractive({ useHandCursor: true });
    c.add([bg, img, emoji, pinMark, cost, name, stat, badge, hit]);
    this._body.add(c);
    hit.on('pointerover', () => this._setHover(id));
    hit.on('pointerout', () => { if (this._hover === id) this._setHover(null); });
    hit.on('pointerdown', swallow);
    hit.on('pointerup', (p, lx, ly, ev) => { ev?.stopPropagation?.(); if (this._open) this._clickItem(id, p); });
    return { id, it, c, bg, img, emoji, pinMark, cost, badge, _inView: false, _layoutX: x, _layoutY: 0 };
  }

  _buildDetail() {
    const s = this.scene, B = this._body;
    const x = RX, y = RIGHT_Y;
    this._treeHover = -1;
    this._intoHover = -1;
    this._pinHover = false;
    this._detailG = s.add.graphics();
    this._treeLines = s.add.graphics();

    // 1. Top strip: BUILDS INTO
    this._intoLabel = s.add.text(x + 12, y + 13, t('shop.buildsInto'), {
      fontFamily: FONT_TITLE, fontSize: 10, color: '#7ec8ff',
    }).setOrigin(0, 0.5);
    this._intoEmpty = s.add.text(x + 12, y + 41, t('shop.finalTier'), {
      fontFamily: FONT_MONO, fontSize: 11, color: '#8fa4c4',
    }).setOrigin(0, 0.5);
    B.add([this._detailG, this._treeLines, this._intoLabel, this._intoEmpty]);

    this._intoNodes = [];
    const iSz = 38, iGap = 10;
    for (let i = 0; i < MAX_BUILDS_INTO; i++) {
      const ix = x + 12 + i * (iSz + iGap) + iSz / 2;
      const iy = y + 41;
      const c = s.add.container(ix, iy);
      const bg = s.add.graphics();
      const img = s.add.image(0, 0, '__DEFAULT').setDisplaySize(28, 28).setVisible(false);
      const icon = s.add.text(0, 0, '', { fontSize: 19, padding: { y: 2 } }).setOrigin(0.5);
      const hit = s.add.rectangle(0, 0, iSz, iSz, 0xffffff, 0).setInteractive({ useHandCursor: true });
      const idx = i;
      hit.on('pointerover', () => { this._intoHover = idx; this._renderInlineRecipeTree(); });
      hit.on('pointerout', () => { if (this._intoHover === idx) { this._intoHover = -1; this._renderInlineRecipeTree(); } });
      hit.on('pointerdown', swallow);
      hit.on('pointerup', (p, lx, ly, ev) => {
        ev?.stopPropagation?.();
        const nd = this._intoNodes[idx];
        if (this._open && nd?.itemId) this._clickItem(nd.itemId, p);
      });
      c.add([bg, img, icon, hit]);
      B.add(c);
      this._intoNodes.push({ c, bg, img, icon, w: iSz, h: iSz, itemId: null });
    }

    // 2. Middle: REQUIRES / Recipe Tree
    this._reqLabel = s.add.text(x + 12, y + 80, t('shop.requires'), {
      fontFamily: FONT_TITLE, fontSize: 10, color: '#7ec8ff',
    }).setOrigin(0, 0.5);
    this._reqHint = s.add.text(x + RW - 12, y + 80, t('shop.reqHint'), {
      fontFamily: FONT_MONO, fontSize: 10, color: '#9ab0d0',
    }).setOrigin(1, 0.5);
    this._treeEmpty = s.add.text(x + RW / 2, y + 186, '', {
      fontFamily: FONT_MONO, fontSize: 11, color: '#8fa4c4', align: 'center',
    }).setOrigin(0.5);
    B.add([this._reqLabel, this._reqHint, this._treeEmpty]);

    // Root icon tile (selected item)
    const rSz = 42;
    const rc = s.add.container(x + RW / 2, y + 114);
    const rBg = s.add.graphics();
    const rImg = s.add.image(0, -1, '__DEFAULT').setDisplaySize(32, 32).setVisible(false);
    const rIcon = s.add.text(0, -1, '', { fontSize: 21, padding: { y: 2 } }).setOrigin(0.5);
    const rCost = s.add.text(0, rSz / 2 + 9, '', {
      fontFamily: FONT_MONO, fontSize: 10, fontStyle: 'bold', color: '#ffd23f',
    }).setOrigin(0.5);
    const rHit = s.add.rectangle(0, 0, rSz, rSz, 0xffffff, 0).setInteractive({ useHandCursor: true });
    rHit.on('pointerdown', swallow);
    rHit.on('pointerup', (p, lx, ly, ev) => {
      ev?.stopPropagation?.();
      if (this._open && this._treeRoot?.itemId) this._clickItem(this._treeRoot.itemId, p);
    });
    rc.add([rBg, rImg, rIcon, rCost, rHit]);
    B.add(rc);
    this._treeRoot = { c: rc, bg: rBg, img: rImg, icon: rIcon, cost: rCost, w: rSz, h: rSz, itemId: null };

    // Component icon tiles (below root)
    this._treeNodes = [];
    const cSz = 42;
    for (let i = 0; i < MAX_RECIPE_COMPONENTS; i++) {
      const c = s.add.container(x + RW / 2, y + 188);
      const bg = s.add.graphics();
      const img = s.add.image(0, -1, '__DEFAULT').setDisplaySize(32, 32).setVisible(false);
      const icon = s.add.text(0, -1, '', { fontSize: 21, padding: { y: 2 } }).setOrigin(0.5);
      const check = s.add.text(cSz / 2 - 2, -cSz / 2 + 1, '', {
        fontFamily: FONT_TITLE, fontSize: 10, color: '#7ed957', stroke: '#000000', strokeThickness: 3,
      }).setOrigin(1, 0);
      const cost = s.add.text(0, cSz / 2 + 9, '', {
        fontFamily: FONT_MONO, fontSize: 10, fontStyle: 'bold', color: '#ffd23f',
      }).setOrigin(0.5);
      const hit = s.add.rectangle(0, 0, cSz + 10, cSz + 16, 0xffffff, 0).setInteractive({ useHandCursor: true });
      const idx = i;
      hit.on('pointerover', () => { this._treeHover = idx; this._renderInlineRecipeTree(); });
      hit.on('pointerout', () => { if (this._treeHover === idx) { this._treeHover = -1; this._renderInlineRecipeTree(); } });
      hit.on('pointerdown', swallow);
      hit.on('pointerup', (p, lx, ly, ev) => {
        ev?.stopPropagation?.();
        const nd = this._treeNodes[idx];
        if (!this._open || !nd?.itemId) return;
        // Right-click component: buy that exact component without losing the parent build tree view
        if (p && p.button === 2) {
          this._selSlot = null;
          this._trySmartBuy(nd.itemId, true);
        } else {
          this._clickItem(nd.itemId, p);
        }
      });
      c.add([bg, img, icon, check, cost, hit]);
      B.add(c);
      this._treeNodes.push({ c, bg, img, icon, check, cost, w: cSz, h: cSz, itemId: null, owned: false });
    }

    // 3. Bottom: Selected Item Info + PIN Toggle + BUY / PART / SELL buttons
    const dy = y + 236;
    this._dImg = s.add.image(x + 34, dy + 25, '__DEFAULT').setDisplaySize(40, 40).setVisible(false);
    this._dEmoji = s.add.text(x + 34, dy + 25, '', { fontSize: 28, padding: { y: 4 } }).setOrigin(0.5);
    this._dName = s.add.text(x + 62, dy + 2, '', {
      fontFamily: FONT_TITLE, fontSize: 13, color: '#ffffff', stroke: '#000000', strokeThickness: 3,
      wordWrap: { width: RW - 122, useAdvancedWrap: true },
    });
    this._dMeta = s.add.text(x + 62, dy + 24, '', {
      fontFamily: FONT_MONO, fontSize: 10.5, fontStyle: 'bold', color: '#ffd23f', padding: { y: 1 },
    });

    // PIN TARGET toggle (top-right of detail section)
    const pinC = s.add.container(x + RW - 10, dy + 11);
    const pinBg = s.add.graphics();
    const pinTxt = s.add.text(0, 0, '', {
      fontFamily: FONT_TITLE, fontSize: 9.5, color: '#ffd23f',
    }).setOrigin(0.5);
    const pinHit = s.add.rectangle(0, 0, 56, 20, 0xffffff, 0).setInteractive({ useHandCursor: true });
    pinHit.on('pointerover', () => { this._pinHover = true; this._paintPinBtn(); });
    pinHit.on('pointerout', () => { this._pinHover = false; this._paintPinBtn(); });
    pinHit.on('pointerdown', swallow);
    pinHit.on('pointerup', (p, lx, ly, ev) => {
      ev?.stopPropagation?.();
      if (this._open && this._sel) this._togglePin(this._sel);
    });
    pinC.add([pinBg, pinTxt, pinHit]);
    this._pinBtn = { c: pinC, bg: pinBg, txt: pinTxt, hit: pinHit, w: 56, h: 20 };

    this._dStats = s.add.text(x + 12, dy + 51, '', {
      fontFamily: FONT_UI, fontSize: 11.5, fontStyle: 'bold', color: '#8fd0ff',
      wordWrap: { width: RW - 24, useAdvancedWrap: true },
    });
    this._dDesc = s.add.text(x + 12, dy + 70, '', {
      fontFamily: FONT_MONO, fontSize: 10.5, color: '#dce8f8', lineSpacing: 1,
      wordWrap: { width: RW - 24, useAdvancedWrap: true },
    });
    this._dReason = s.add.text(x + RW / 2, y + DETAIL_H - 52, '', {
      fontFamily: FONT_MONO, fontSize: 10.5, fontStyle: 'bold', color: '#ff8a8a',
      align: 'center', wordWrap: { width: RW - 16, useAdvancedWrap: true }, padding: { y: 1 },
    }).setOrigin(0.5);
    B.add([this._dImg, this._dEmoji, this._dName, this._dMeta, pinC, this._dStats, this._dDesc, this._dReason]);

    const btnY = y + DETAIL_H - 22;
    this._buyBtn = makeButton(s, {
      x: x + RW / 2, y: btnY, w: RW - 24, h: 34, label: 'BUY', color: NEON.green, fontSize: 14,
      onClick: () => { if (this._open) this._trySmartBuy(this._sel, false); },
    });
    this._partBtn = makeButton(s, {
      x: x + RW / 2, y: btnY, w: RW - 24, h: 34, label: 'BUY PART', color: NEON.cyan, fontSize: 13,
      onClick: () => { if (this._open) this._trySmartBuy(this._sel, false); },
    });
    this._sellBtn = makeButton(s, {
      x: x + RW / 2, y: btnY, w: RW - 24, h: 34, label: 'SELL', color: NEON.orange, fontSize: 14,
      onClick: () => { if (this._open && this._selSlot != null) this._trySell(this._selSlot); },
    });
    this._partBtn.root.setVisible(false);
    this._sellBtn.root.setVisible(false);
    B.add([this._buyBtn.root, this._partBtn.root, this._sellBtn.root]);
  }

  _buildInventory() {
    const s = this.scene, B = this._body;
    const y0 = INV_Y;
    this._invLabel = s.add.text(RX + 2, y0, '', {
      fontFamily: FONT_TITLE, fontSize: 11, color: '#7ec8ff',
    }).setOrigin(0, 0.5);
    this._invG = s.add.graphics();

    // Compact LoL 100% UNDO button (right-aligned in the Inventory header row)
    const undoC = s.add.container(RX + RW - 36, y0).setVisible(false);
    const undoBg = s.add.graphics();
    const undoTxt = s.add.text(0, 0, '', {
      fontFamily: FONT_TITLE, fontSize: 9.5, color: '#ffd23f',
    }).setOrigin(0.5);
    const undoHit = s.add.rectangle(0, 0, 72, 20, 0xffffff, 0).setInteractive({ useHandCursor: true });
    undoHit.on('pointerover', () => { this._undoHover = true; this._paintUndoBtn(); });
    undoHit.on('pointerout', () => { this._undoHover = false; this._paintUndoBtn(); });
    undoHit.on('pointerdown', swallow);
    undoHit.on('pointerup', (p, lx, ly, ev) => {
      ev?.stopPropagation?.();
      if (!this._open || this._undoCount <= 0 || !this._canShop) return;
      AudioManager.shopSell?.() ?? AudioManager.uiClick?.();
      try { this.onUndo?.(); } catch (e) { console.warn('[ShopPanel] onUndo failed', e); }
    });
    undoC.add([undoBg, undoTxt, undoHit]);
    this._undoBtn = { c: undoC, bg: undoBg, txt: undoTxt, hit: undoHit, w: 72, h: 20 };

    B.add([this._invLabel, this._invG, undoC]);
    const size = 40, gap = (RW - size * INVENTORY_SLOTS) / Math.max(1, INVENTORY_SLOTS - 1);
    for (let i = 0; i < INVENTORY_SLOTS; i++) {
      const x = RX + i * (size + gap), y = y0 + 12;
      const img = s.add.image(x + size / 2, y + size / 2, '__DEFAULT').setDisplaySize(30, 30).setVisible(false);
      const tTxt = s.add.text(x + size / 2, y + size / 2, '', { fontSize: 20, padding: { y: 4 } }).setOrigin(0.5);
      const hit = s.add.rectangle(x, y, size, size, 0xffffff, 0).setOrigin(0).setInteractive({ useHandCursor: true });
      hit.on('pointerover', () => this._setHover(this._slots[i] || null));
      hit.on('pointerout', () => { if (this._hover && this._hover === this._slots[i]) this._setHover(null); });
      hit.on('pointerdown', swallow);
      hit.on('pointerup', (p, lx, ly, ev) => {
        ev?.stopPropagation?.();
        const id = this._slots[i];
        if (!id || !this._open) return;
        this._selSlot = i;
        this._select(id);
        if (p && p.button === 2) this._trySell(i);
        else AudioManager.uiClick();
      });
      B.add([img, tTxt, hit]);
      this._inv.push({ x, y, size, img, t: tTxt });
    }
  }

  _buildRecommended() {
    const s = this.scene, B = this._body;
    const y0 = REC_Y;
    this._recLabel = s.add.text(RX + 2, y0, `[REC] ${t('shop.recommended')}`, {
      fontFamily: FONT_TITLE, fontSize: 11, color: '#ffd23f', padding: { y: 3 },
    }).setOrigin(0, 0.5);
    this._recG = s.add.graphics();
    this._recRing = s.add.graphics();
    this._recNext = s.add.text(RX + RW / 2, y0 + 66, '', {
      fontFamily: FONT_MONO, fontSize: 10.5, color: '#cfe3f5', padding: { y: 2 },
    }).setOrigin(0.5);

    const makeMiniPill = (cx, cy, w, h, label, color, onClick, hoverFlag = null) => {
      const c = s.add.container(cx, cy);
      const bg = s.add.graphics();
      const txt = s.add.text(0, 0, label, {
        fontFamily: FONT_TITLE, fontSize: 9, color,
      }).setOrigin(0.5);
      const hit = s.add.rectangle(0, 0, w, h, 0xffffff, 0).setInteractive({ useHandCursor: true });
      const pill = { c, bg, txt, hit, w, h, hovered: false, dimmed: false };
      hit.on('pointerover', () => {
        pill.hovered = true;
        if (hoverFlag) this[hoverFlag] = true;
        this._dirty = true;
        if (this._open) this._renderRecommended();
      });
      hit.on('pointerout', () => {
        pill.hovered = false;
        if (hoverFlag) this[hoverFlag] = false;
        this._dirty = true;
        if (this._open) this._renderRecommended();
      });
      hit.on('pointerdown', swallow);
      hit.on('pointerup', (p, lx, ly, ev) => {
        ev?.stopPropagation?.();
        if (!this._open || pill.dimmed) return;
        onClick(p);
      });
      c.add([bg, txt, hit]);
      return pill;
    };

    // Compact [CUSTOM]/[DONE] and [RESET] header pills right-aligned on REC_Y
    this._customBtn = makeMiniPill(RX + RW - 29, y0, 58, 18, 'CUSTOM', '#00e5ff', () => {
      if (!this._champ) return;
      this._editBuild = !this._editBuild;
      if (this._editBuild) {
        this._editSelIdx = this._build.length > 0 ? Math.max(0, Math.min(this._editSelIdx, this._build.length - 1)) : -1;
      } else {
        this._editSelIdx = -1;
      }
      AudioManager.uiClick();
      this._dirty = true;
      this._render();
    }, '_customHover');

    this._resetBuildBtn = makeMiniPill(RX + RW - 86, y0, 50, 18, 'RESET', '#ffb347', () => {
      if (!this._champ || !this._isCustomBuild) return;
      SaveManager.resetItemSet(this._champ.id);
      this._reloadBuild();
      AudioManager.uiClick();
      this._flashFeedback(this._sel, `Restored default build for ${this._champ.name}`, '#7ed957', 2000);
      this._dirty = true;
      this._render();
    }, '_resetHover');
    this._resetBuildBtn.c.setVisible(false);

    // Inline 6-slot custom build control bar (replaces _recNext row while editing)
    const barY = y0 + 66;
    this._editBar = s.add.container(0, 0).setVisible(false);
    this._editMoveL = makeMiniPill(RX + 18, barY, 34, 18, '<', '#7ec8ff', () => this._moveCustomSlot(-1));
    this._editMoveR = makeMiniPill(RX + 56, barY, 34, 18, '>', '#7ec8ff', () => this._moveCustomSlot(1));
    this._editDelBtn = makeMiniPill(RX + 101, barY, 46, 18, 'DEL', '#ff8a8a', () => this._removeCustomSlot(this._editSelIdx));
    this._editAddBtn = makeMiniPill(RX + 195, barY, 134, 18, '+ ADD', '#7ed957', () => this._addItemToCustomBuild(this._sel));
    this._editBar.add([this._editMoveL.c, this._editMoveR.c, this._editDelBtn.c, this._editAddBtn.c]);

    const hint = this._hintText = s.add.text(RX + RW / 2, PH - 16, t('shop.hint'), {
      fontFamily: FONT_MONO, fontSize: 10, color: '#8fa4c4',
    }).setOrigin(0.5);
    B.add([
      this._recLabel, this._recG, this._recRing, this._recNext,
      this._customBtn.c, this._resetBuildBtn.c, this._editBar, hint,
    ]);
    const size = 40, gap = (RW - size * 6) / 5;
    for (let i = 0; i < 6; i++) {
      const x = RX + i * (size + gap), y = y0 + 12;
      const img = s.add.image(x + size / 2, y + size / 2, '__DEFAULT').setDisplaySize(30, 30).setVisible(false);
      const tTxt = s.add.text(x + size / 2, y + size / 2, '', { fontSize: 20, padding: { y: 4 } }).setOrigin(0.5);
      const check = s.add.text(x + size - 2, y + 1, '', {
        fontFamily: FONT_TITLE, fontSize: 10, color: '#7ed957', stroke: '#000000', strokeThickness: 3,
      }).setOrigin(1, 0);
      const hit = s.add.rectangle(x, y, size, size, 0xffffff, 0).setOrigin(0)
        .setInteractive({ useHandCursor: true });
      hit.on('pointerover', () => this._setHover(this._build[i] || null));
      hit.on('pointerout', () => { if (this._hover && this._hover === this._build[i]) this._setHover(null); });
      hit.on('pointerdown', swallow);
      hit.on('pointerup', (p, lx, ly, ev) => {
        ev?.stopPropagation?.();
        if (!this._open) return;
        const id = this._build[i];
        if (this._editBuild) {
          if (id) {
            if (p && p.button === 2) {
              this._removeCustomSlot(i);
            } else {
              this._editSelIdx = i;
              this._select(id);
              AudioManager.uiClick();
            }
          } else if (this._sel && ITEMS[this._sel] && !ITEMS[this._sel].consumable) {
            this._addItemToCustomBuild(this._sel);
          }
          return;
        }
        if (id) this._clickItem(id, p);
      });
      B.add([img, tTxt, check, hit]);
      this._rec.push({ x, y, size, img, t: tTxt, check, hit });
    }
    s.tweens.add({ targets: this._recRing, alpha: { from: 0.3, to: 1 }, duration: 650, yoyo: true, repeat: -1 });
  }

  _saveCustomBuild(nextIds) {
    if (!this._champ) return;
    const clean = sanitizeItemSet(nextIds);
    SaveManager.setItemSet(this._champ.id, clean);
    this._reloadBuild();
    this._dirty = true;
    if (this._open) this._render();
  }

  _addItemToCustomBuild(id) {
    const it = id ? ITEMS[id] : null;
    if (!this._champ || !it || it.consumable) {
      if (it?.consumable) this._flashFeedback(this._sel, 'Consumables cannot be added to build sets', '#ff9e9e', 1800);
      return false;
    }
    const next = this._build.slice();
    const existing = next.indexOf(id);
    if (existing >= 0) {
      this._editSelIdx = existing;
      this._flashFeedback(this._sel, `${it.name} is already in your build`, '#9fb6d4', 1600);
      AudioManager.uiClick();
      this._dirty = true;
      if (this._open) this._render();
      return false;
    }
    if (it.group === 'boots' || it.group === 'active') {
      const repIdx = next.findIndex((x) => ITEMS[x]?.group === it.group);
      if (repIdx >= 0) {
        next[repIdx] = id;
        this._editSelIdx = repIdx;
        this._saveCustomBuild(next);
        AudioManager.uiClick();
        this._flashFeedback(this._sel, `Replaced ${it.group} slot with ${it.name}`, '#5be9ff', 2000);
        return true;
      }
    }
    if (next.length >= MAX_ITEM_SET_SLOTS) {
      AudioManager.failure?.() ?? AudioManager.skillExpire?.();
      this._flashFeedback(this._sel, `Custom build full (${MAX_ITEM_SET_SLOTS}/${MAX_ITEM_SET_SLOTS}) - remove a slot first`, '#ff8a8a', 2000);
      return false;
    }
    next.push(id);
    this._editSelIdx = next.length - 1;
    this._saveCustomBuild(next);
    AudioManager.uiClick();
    this._flashFeedback(this._sel, `Added ${it.name} to custom build`, '#7ed957', 1800);
    return true;
  }

  _moveCustomSlot(dir) {
    if (!this._champ || this._editSelIdx < 0 || this._editSelIdx >= this._build.length) return;
    const to = this._editSelIdx + dir;
    if (to < 0 || to >= this._build.length) return;
    const next = this._build.slice();
    const tmp = next[this._editSelIdx];
    next[this._editSelIdx] = next[to];
    next[to] = tmp;
    this._editSelIdx = to;
    this._saveCustomBuild(next);
    AudioManager.uiClick();
  }

  _removeCustomSlot(idx) {
    if (!this._champ || idx < 0 || idx >= this._build.length) return;
    const next = this._build.slice();
    next.splice(idx, 1);
    if (this._editSelIdx >= next.length) this._editSelIdx = next.length - 1;
    this._saveCustomBuild(next);
    AudioManager.uiClick();
  }

  // ───────────────────────── interaction ─────────────────────────
  _setHover(id) {
    if (this._hover === id) return;
    this._hover = id;
    this._dirty = true;
    if (this._open) this._render();
  }

  _select(id) {
    if (this._sel !== id) this._flashReason = null;
    this._sel = id;
    this._dirty = true;
    if (this._open) this._render();
  }

  _togglePin(id) {
    const it = id ? ITEMS[id] : null;
    if (!it || it.consumable) return;
    if (this._pinned === id) {
      this._pinned = '';
      this._flashFeedback(this._sel, tr('shop.unqueueToast', 'Removed {item} from queue', { item: it.name }), '#9fb6d4', 1800);
    } else if (!this._slots.includes(id) && !buyBlocker(this._slots, id)?.startsWith('already own')) {
      this._pinned = id;
      this._flashFeedback(this._sel, `[PIN] ${tr('shop.queuedToast', 'Queued {item} on HUD', { item: it.name })}`, '#ffd23f', 2000);
    } else {
      this._pinned = '';
    }
    AudioManager.uiClick();
    this._dirty = true;
    if (this._open) this._render();
  }

  _stepScroll(dir) {
    if (this._scrollStops.length <= 1) return;
    const next = Math.max(0, Math.min(this._scrollStops.length - 1, this._scrollIdx + dir));
    if (next === this._scrollIdx) return;
    this._scrollIdx = next;
    this._dirty = true;
    if (this._open) this._render();
  }

  _clickItem(id, p) {
    this._selSlot = null;
    const now = this.scene.time.now;
    const dbl = this._last.id === id && now - this._last.at < DOUBLE_CLICK_MS;
    this._last.id = id;
    this._last.at = now;
    this._select(id);
    if (this._editBuild && dbl) {
      this._last.id = null;
      this._addItemToCustomBuild(id);
      return;
    }
    if ((p && p.button === 2) || dbl) {
      this._last.id = null;
      this._trySmartBuy(id, false);
    } else {
      AudioManager.uiClick();
    }
  }

  _ownedCount(id) {
    let n = 0;
    for (let i = 0; i < this._slots.length; i++) if (this._slots[i] === id) n++;
    return n;
  }

  _activeActionBtn() {
    if (this._sellBtn.root.visible) return this._sellBtn;
    if (this._partBtn.root.visible) return this._partBtn;
    return this._buyBtn;
  }

  _popIcon(img, fallback, size) {
    const target = img && img.visible ? img : fallback;
    if (!target || !target.scene) return;
    this.scene.tweens.killTweensOf(target);
    if (target === img && size) img.setDisplaySize(size, size);
    else target.setScale(1);
    const sx = target.scaleX || 1, sy = target.scaleY || 1;
    this.scene.tweens.add({
      targets: target,
      scaleX: { from: sx * 1.35, to: sx },
      scaleY: { from: sy * 1.35, to: sy },
      duration: 240,
      ease: 'Back.easeOut',
    });
  }

  _flashFeedback(itemId, text, color, durationMs = 2000) {
    this._flashReason = { itemId, text, color, until: this.scene.time.now + durationMs };
    const r = this._dReason;
    r.setVisible(true).setText(text).setColor(color);
    this.scene.tweens.killTweensOf(r);
    this.scene.tweens.add({ targets: r, scale: { from: 1.18, to: 1 }, duration: 200, ease: 'Back.easeOut' });
  }

  _trySmartBuy(id, exactSingle = false) {
    const it = id ? ITEMS[id] : null;
    if (!it) return;

    if (!this._canShop) {
      const blk = buyBlocker(this._slots, id);
      if (!it.consumable && !this._ownedCount(id) && !(blk && blk.startsWith('already own'))) {
        this._pinned = id;
        AudioManager.uiClick();
        const msg = tr('shop.queuedToast', 'Queued {item} on HUD', { item: it.name });
        this._flashFeedback(this._sel, `[PIN] ${msg}`, '#ffd23f', 2200);
        this._dirty = true;
        if (this._open) this._render();
        return;
      }
      AudioManager.failure?.() ?? AudioManager.skillExpire?.();
      this._activeActionBtn().shake();
      if (blk && blk.startsWith('already own')) {
        this._flashFeedback(this._sel, `[!] ${localizeBlocker(blk)}`, '#ff8a8a', 1800);
      } else {
        this._flashFeedback(this._sel, `[BASE] ${t('shop.returnShop')}`, '#ffcf8a', 1800);
      }
      return;
    }

    const sbp = smartBuyPlan(this._slots, this._gold, id);

    if (sbp.mode === 'full') {
      const useSmart = !exactSingle && !it.consumable;
      AudioManager.shopBuy?.() ?? AudioManager.skillPickup?.('buff');
      const tile = this._tileById.get(id);
      if (tile && tile.c.visible) this._popIcon(tile.img, tile.emoji, 32);
      if (this._sel === id) this._popIcon(this._dImg, this._dEmoji, 40);
      if (this._pinned === id || this._pinned === sbp.buyId) this._pinned = '';
      this._flashReason = null;
      try { this.onBuy?.(id, useSmart); } catch (e) { console.warn('[ShopPanel] onBuy failed', e); }
      this._dirty = true;
      if (this._open) this._render();
      return;
    }

    if (!exactSingle && sbp.mode === 'component' && Array.isArray(sbp.buyIds) && sbp.buyIds.length > 0) {
      AudioManager.shopBuy?.() ?? AudioManager.skillPickup?.('buff');
      const tile = this._tileById.get(id);
      if (tile && tile.c.visible) this._popIcon(tile.img, tile.emoji, 32);
      if (this._sel === id) this._popIcon(this._dImg, this._dEmoji, 40);
      if (!it.consumable && !this._ownedCount(id)) this._pinned = id;
      const partNames = sbp.buyIds.map((cid) => ITEMS[cid]?.name || cid).join(' + ');
      const msg = tr('shop.boughtPart', 'Bought {part} (-{cost}g) for {target}', {
        part: partNames, cost: fmtGold(sbp.cost), target: it.name,
      });
      this._flashFeedback(this._sel, `[BUILD] ${msg}`, '#5be9ff', 2400);
      try { this.onBuy?.(id, true); } catch (e) { console.warn('[ShopPanel] onBuy failed', e); }
      this._dirty = true;
      if (this._open) this._render();
      return;
    }

    if (sbp.mode === 'need_gold' && !it.consumable && !this._ownedCount(id)) {
      this._pinned = id;
      AudioManager.uiClick();
      const msg = tr('shop.queuedToast', 'Queued {item} on HUD', { item: it.name });
      this._flashFeedback(this._sel, `[PIN] ${msg}`, '#ffd23f', 2200);
      this._dirty = true;
      if (this._open) this._render();
      return;
    }

    AudioManager.failure?.() ?? AudioManager.skillExpire?.();
    this._activeActionBtn().shake();
    if (sbp.mode === 'blocked') {
      this._flashFeedback(this._sel, `[!] ${localizeBlocker(sbp.reason)}`, '#ff8a8a', 1800);
      return;
    }
    const needFull = Number.isFinite(sbp.goldShort) ? sbp.goldShort : Math.max(1, (sbp.fullCost || it.cost) - this._gold);
    this._flashFeedback(this._sel, `[GOLD] ${t('shop.needGold', { gold: fmtGold(needFull) })}`, '#ff8a8a', 1800);
  }

  _sellValue(i) {
    const it = ITEMS[this._slots[i]];
    return it ? sellValue(it.cost, 0, 1e15) : 0;
  }

  _trySell(i) {
    const it = ITEMS[this._slots[i]];
    if (!it) return;
    if (!this._canShop) {
      AudioManager.failure?.() ?? AudioManager.skillExpire?.();
      this._sellBtn.shake();
      this._flashFeedback(this._sel, `[BASE] ${t('shop.returnSell')}`, '#ffcf8a', 1800);
      return;
    }
    const sl = this._inv[i];
    if (sl) {
      const target = sl.img.visible ? sl.img : sl.t;
      this.scene.tweens.killTweensOf(target);
      this.scene.tweens.add({
        targets: target, alpha: { from: 1, to: 0.15 }, duration: 180, yoyo: true,
        onComplete: () => target.setAlpha(1),
      });
    }
    AudioManager.shopSell?.() ?? AudioManager.coin?.() ?? AudioManager.uiClick?.();
    try { this.onSell?.(i); } catch (e) { console.warn('[ShopPanel] onSell failed', e); }
  }

  _defaultSelection() {
    if (this._pinned && ITEMS[this._pinned]) return this._pinned;
    for (const id of this._build) if (!this._ownedCount(id)) return id;
    return SHOP_ORDER.find((id) => ITEMS[id]) || null;
  }

  // ───────────────────────── catalog sections & layout ─────────────────────────
  _computeSections() {
    if (this._filter === 'rec') {
      const starter = [];
      const addStarter = (id) => { if (ITEMS[id] && !starter.includes(id)) starter.push(id); };
      addStarter('coffee');
      let hasBoots = false;
      for (const id of this._build) {
        const it = ITEMS[id];
        if (!it) continue;
        if (it.group === 'boots') hasBoots = true;
        if (it.tier === 'basic' || it.group === 'boots') addStarter(id);
      }
      if (!hasBoots) addStarter('sneakers');
      if (!this._build.length) {
        for (const id of ['mouse', 'tech_book', 'chair']) addStarter(id);
      }

      let core = this._build.filter((id) => ITEMS[id] && !starter.includes(id));
      if (!core.length) {
        core = ['rgb_keyboard', 'headphones', 'standing_desk', 'rubber_duck', 'jetpack']
          .filter((id) => ITEMS[id] && !starter.includes(id));
      }

      const counters = (situationalCountersFor(this._champ) || [])
        .filter((id) => ITEMS[id] && !starter.includes(id) && !core.includes(id))
        .slice(0, 5);

      const sections = [];
      if (starter.length) {
        sections.push({
          title: tr('shop.sec.starter', 'STARTER & BOOTS'),
          sub: '',
          color: 0x7ed957,
          ids: starter,
        });
      }
      if (core.length) {
        sections.push({
          title: tr('shop.sec.core', 'CORE BUILD'),
          sub: tr('shop.coreSub', 'Auto-buys missing components on R-click'),
          color: 0xffd23f,
          ids: core,
        });
      }
      if (counters.length) {
        sections.push({
          title: tr('shop.sec.counters', 'SITUATIONAL COUNTERS'),
          sub: tr('shop.counterSub', 'Adapt to enemy team'),
          color: 0x00d9ff,
          ids: counters,
        });
      }
      return sections;
    }

    const matched = SHOP_ORDER.filter((id) => {
      const it = ITEMS[id];
      return it && itemMatchesFilter(it, this._filter);
    });
    const sections = [];
    for (const tier of TIERS) {
      const ids = matched.filter((id) => ITEMS[id].tier === tier.id);
      if (!ids.length) continue;
      sections.push({
        title: tr(tier.key, tier.fallback),
        sub: `${ids.length}`,
        color: tier.color,
        ids,
      });
    }
    return sections;
  }

  _layoutAndPaintCatalog() {
    const isRec = this._filter === 'rec';
    const sections = this._computeSections();

    for (const tile of this._tiles) tile._inView = false;

    const layoutSections = [];
    const candidateStops = [0];
    let y = isRec ? (REC_BANNER_H + 4) : 0;

    for (const sec of sections) {
      const secY = y;
      if (secY > 0) candidateStops.push(secY);
      const gridY = secY + HEAD_H;
      const rows = Math.ceil(sec.ids.length / COLS);
      for (let k = 0; k < sec.ids.length; k++) {
        const tile = this._tileById.get(sec.ids[k]);
        if (!tile) continue;
        const row = Math.floor(k / COLS);
        tile._inView = true;
        tile._layoutX = GRID_X + (k % COLS) * (TILE_W + COL_GAP);
        tile._layoutY = gridY + row * (TILE_H + ROW_GAP);
        if (row > 0 && k % COLS === 0) candidateStops.push(tile._layoutY);
      }
      layoutSections.push({ ...sec, y: secY });
      y = gridY + rows * TILE_H + Math.max(0, rows - 1) * ROW_GAP + SECTION_GAP;
    }

    const totalH = Math.max(0, y - SECTION_GAP);
    this._totalContentH = totalH;

    // Build discrete scroll stops so rows align cleanly inside [CATALOG_TOP, CATALOG_BOTTOM]
    const stops = [0];
    if (totalH > VIEW_H) {
      const uniq = Array.from(new Set(candidateStops)).sort((a, b) => a - b);
      for (let i = 1; i < uniq.length; i++) {
        stops.push(uniq[i]);
        if (totalH - uniq[i] <= VIEW_H) break;
      }
      if (totalH - stops[stops.length - 1] > VIEW_H) {
        stops.push(Math.ceil(totalH - VIEW_H));
      }
    }
    this._scrollStops = stops;
    this._maxScroll = stops[stops.length - 1];
    this._scrollIdx = Math.max(0, Math.min(this._scrollIdx, stops.length - 1));
    const scrollY = stops[this._scrollIdx] || 0;

    // Recommended header banner
    this._recBannerG.clear();
    const showBanner = isRec && scrollY === 0;
    this._recBannerTitle.setVisible(showBanner);
    this._recBannerTip.setVisible(showBanner);
    if (showBanner) {
      const c = this._champ;
      const bW = GRID_W - 14;
      this._recBannerG.fillStyle(0x101c31, 0.92);
      fillRR(this._recBannerG, GRID_X, CATALOG_TOP, bW, REC_BANNER_H, 6);
      this._recBannerG.lineStyle(1, this._isCustomBuild ? NEON.cyan : NEON.yellow, this._isCustomBuild ? 0.55 : 0.35);
      strokeRR(this._recBannerG, GRID_X, CATALOG_TOP, bW, REC_BANNER_H, 6);
      const customTag = this._isCustomBuild ? ` · ${tr('shop.customBuild', 'CUSTOM BUILD').toUpperCase()}` : '';
      const chLabel = c
        ? `${c.emoji || '[REC]'} ${c.name.toUpperCase()}${c.role ? ` · ${c.role.toUpperCase()}` : ''}${customTag}`
        : `[REC] ${t('shop.recommended')}${customTag}`;
      this._recBannerTitle.setText(chLabel);
      this._recBannerTip.setText(this._editBuild
        ? 'Dbl-click an item or use + ADD to customize build'
        : tr('shop.recTip', 'R-click / Dbl-click to smart-buy parts'));
    }

    // Section headers + horizontal accent lines
    this._secLinesG.clear();
    for (let i = 0; i < this._secHeaders.length; i++) {
      const slot = this._secHeaders[i];
      const sec = layoutSections[i];
      if (!sec) {
        slot.head.setVisible(false);
        slot.sub.setVisible(false);
        continue;
      }
      const sy = CATALOG_TOP + sec.y - scrollY;
      const vis = sy >= CATALOG_TOP - 2 && sy + HEAD_H <= CATALOG_BOTTOM + 2;
      slot.head.setVisible(vis);
      slot.sub.setVisible(vis && !!sec.sub);
      if (!vis) continue;
      const midY = sy + HEAD_H / 2;
      slot.head.setPosition(GRID_X + 2, midY).setText(sec.title).setColor(hex(sec.color));
      if (sec.sub) slot.sub.setPosition(GRID_X + GRID_W - 18, midY).setText(sec.sub);
      const lineX0 = GRID_X + slot.head.width + 12;
      const lineX1 = sec.sub ? (GRID_X + GRID_W - 24 - slot.sub.width) : (GRID_X + GRID_W - 16);
      if (lineX1 > lineX0 + 8) {
        this._secLinesG.lineStyle(1, sec.color, 0.32);
        this._secLinesG.lineBetween(lineX0, midY, lineX1, midY);
      }
    }

    // Position and paint visible tiles (hide anything outside [CATALOG_TOP, CATALOG_BOTTOM])
    for (const tile of this._tiles) {
      if (!tile._inView) {
        tile.c.setVisible(false);
        continue;
      }
      const ty = CATALOG_TOP + tile._layoutY - scrollY;
      const vis = ty >= CATALOG_TOP - 2 && ty + TILE_H <= CATALOG_BOTTOM + 2;
      tile.c.setVisible(vis);
      if (!vis) continue;
      tile.c.setPosition(tile._layoutX, ty);
      this._paintTile(tile);
    }

    this._paintScrollbar();
  }

  _paintScrollbar() {
    const g = this._sbG;
    g.clear();
    const scrollable = this._scrollStops.length > 1;
    this._sbUp.setVisible(scrollable);
    this._sbDown.setVisible(scrollable);
    this._sbUpHit.setVisible(scrollable);
    this._sbDownHit.setVisible(scrollable);
    if (!scrollable) return;

    const trackTop = CATALOG_TOP + 18;
    const trackBot = CATALOG_BOTTOM - 18;
    const trackH = Math.max(20, trackBot - trackTop);
    const ratio = Math.max(0.2, Math.min(0.88, VIEW_H / Math.max(VIEW_H, this._totalContentH)));
    const thumbH = Math.max(28, Math.round(trackH * ratio));
    const tFrac = this._scrollIdx / Math.max(1, this._scrollStops.length - 1);
    const thumbY = trackTop + Math.round((trackH - thumbH) * tFrac);

    g.fillStyle(0x0d1729, 0.9);
    fillRR(g, SB_X + 2, trackTop, SB_W - 4, trackH, 3);
    g.fillStyle(NEON.cyan, 0.72);
    fillRR(g, SB_X + 2, thumbY, SB_W - 4, thumbH, 3);

    this._sbUp.setColor(this._scrollIdx > 0 ? '#ffd23f' : '#3a4f6b');
    this._sbDown.setColor(this._scrollIdx < this._scrollStops.length - 1 ? '#ffd23f' : '#3a4f6b');
  }

  // ───────────────────────── render (on change only) ─────────────────────────
  _render() {
    if (!this.root.scene) return;
    this._dirty = false;
    this._goldText.setText(`${fmtGold(this._gold)} G`);
    this._paintStatus();
    this._paintFilterBar();
    this._layoutAndPaintCatalog();
    this._renderInventory();
    this._renderRecommended();
    this._renderDetail();
  }

  _paintStatus() {
    const g = this._statusG;
    g.clear();
    if (this._canShop) {
      g.fillStyle(0x0a2214, 0.72);
      fillRR(g, 16, 49, PW - 32, 22, 7);
      g.lineStyle(1, 0x7ed957, 0.35);
      strokeRR(g, 16, 49, PW - 32, 22, 7);
      this._statusText.setText(`[OK] ${t('shop.inBase')}`).setColor('#7ed957');
    } else {
      g.fillStyle(0x3a2006, 0.95);
      fillRR(g, 16, 49, PW - 32, 22, 7);
      g.lineStyle(1.5, NEON.orange, 0.95);
      strokeRR(g, 16, 49, PW - 32, 22, 7);
      this._statusText.setText(`[BASE] ${t('shop.outBase')}`).setColor('#ffcf8a');
    }
  }

  _paintTile(tile) {
    const { it, id } = tile;
    const owned = this._ownedCount(id);
    const sbp = smartBuyPlan(this._slots, this._gold, id);
    const plan = sbp.plan || recipePlan(this._slots, id);
    const cost = it.consumable ? it.cost : plan.cost;
    const sel = this._sel === id, hov = this._hover === id;
    const isPinned = this._pinned === id;
    const canFull = this._canShop && sbp.mode === 'full';
    const canPart = this._canShop && sbp.mode === 'component';
    const blocked = sbp.mode === 'blocked';
    const col = it.active ? NEON.cyan : (TIER_COLOR[it.tier] ?? 0x7ec8ff);

    const g = tile.bg;
    g.clear();

    // Tile fill
    let fillCol = 0x0b1322;
    if (sel) fillCol = 0x182944;
    else if (hov) fillCol = 0x121e33;
    else if (canFull) fillCol = 0x0c1f17;
    else if (canPart) fillCol = 0x0a1c29;
    g.fillStyle(fillCol, 0.97);
    fillRR(g, 0, 0, TILE_W, TILE_H, 8);

    // Subtle green glow halo when ready to buy full item
    if (canFull && !sel) {
      g.lineStyle(3.2, NEON.green, 0.2);
      strokeRR(g, 1, 1, TILE_W - 2, TILE_H - 2, 8);
    }

    // Tile border
    let borderCol = col, borderW = 1.2, borderA = hov ? 0.85 : 0.35;
    if (sel) { borderCol = 0xffffff; borderW = 2.4; borderA = 0.98; }
    else if (isPinned) { borderCol = NEON.yellow; borderW = 2; borderA = 0.95; }
    else if (canFull) { borderCol = NEON.green; borderW = 1.8; borderA = 0.88; }
    else if (canPart) { borderCol = NEON.cyan; borderW = 1.6; borderA = 0.88; }
    g.lineStyle(borderW, borderCol, borderA);
    strokeRR(g, 0, 0, TILE_W, TILE_H, 8);

    // Icon backing frame (36x36 centered at 22, 20)
    g.fillStyle(0x060b16, 0.95);
    fillRR(g, 4, 2, 36, 36, 6);
    g.lineStyle(1, col, 0.45);
    strokeRR(g, 4, 2, 36, 36, 6);

    // Gold corner indicator when pinned
    if (isPinned) {
      g.fillStyle(NEON.yellow, 0.95);
      g.fillTriangle(1, 1, 16, 1, 1, 16);
    }
    tile.pinMark.setVisible(isPinned);

    applyItemIcon(this.scene, tile.img, tile.emoji, id, 32, it.emoji || '');

    const dimAlpha = sel || hov ? 1 : (!this._canShop ? 0.56 : (blocked ? 0.48 : 1));
    tile.c.setAlpha(dimAlpha);

    tile.cost.setText(`${cost}g`)
      .setColor(this._gold >= cost ? (plan.discount > 0 ? '#7ed957' : '#ffd23f') : (canPart ? '#5be9ff' : '#ff5e5e'));

    // Top-right badge
    if (owned > 0 && (it.tier === 'core' || it.group === 'boots' || it.group === 'active')) {
      tile.badge.setText(owned > 1 ? `OK x${owned}` : 'OK').setColor('#7ed957');
    } else if (canPart) {
      const cnt = sbp.buyIds?.length || 1;
      tile.badge.setText(cnt > 1 ? `+${cnt} ${tr('shop.buyPartShort', 'PART')}` : `+${tr('shop.buyPartShort', 'PART')}`).setColor('#5be9ff');
    } else if (owned > 0) {
      tile.badge.setText(owned > 1 ? `×${owned}` : 'OK').setColor('#7ed957');
    } else if (blocked) {
      tile.badge.setText('[!]').setColor('#ff7b7b');
    } else if (it.active) {
      tile.badge.setText(tr('shop.actShort', 'ACT')).setColor('#00e5ff');
    } else if (plan.discount > 0) {
      tile.badge.setText('BUILD').setColor('#7ed957');
    } else {
      tile.badge.setText('');
    }
  }

  _paintPinBtn() {
    const pb = this._pinBtn;
    const id = this._sel;
    const it = id ? ITEMS[id] : null;
    const show = !!(it && !it.consumable && !this._slots.includes(id) && !buyBlocker(this._slots, id)?.startsWith('already own'));
    pb.c.setVisible(show);
    if (!show) return;

    const pinned = this._pinned === id;
    const label = pinned ? `[PIN] ${tr('shop.queued', 'QUEUED')}` : `[+] ${tr('shop.queue', 'QUEUE')}`;
    pb.txt.setText(label).setColor(pinned ? '#09101f' : (this._pinHover ? '#ffffff' : '#ffd23f'));
    const w = Math.max(46, Math.min(92, Math.ceil(pb.txt.width) + 12));
    const h = pb.h;
    pb.w = w;
    pb.c.setPosition(RX + RW - 10 - w / 2, RIGHT_Y + 236 + 11);
    pb.bg.clear();
    pb.bg.fillStyle(pinned ? NEON.yellow : (this._pinHover ? 0x22334f : 0x101c30), 0.98);
    fillRR(pb.bg, -w / 2, -h / 2, w, h, 6);
    pb.bg.lineStyle(1.4, NEON.yellow, pinned ? 1 : (this._pinHover ? 0.95 : 0.65));
    strokeRR(pb.bg, -w / 2, -h / 2, w, h, 6);
    pb.hit.setSize(w, h);
    if (pb.hit.input?.hitArea) pb.hit.input.hitArea.setSize(w, h);
  }

  _renderInlineRecipeTree() {
    const id = this._sel;
    const it = id ? ITEMS[id] : null;
    const lines = this._treeLines;
    lines.clear();

    // 1. BUILDS INTO strip
    const upgrades = it ? SHOP_ORDER.filter((oid) => ITEMS[oid]?.recipe?.includes(id)).slice(0, MAX_BUILDS_INTO) : [];
    this._intoEmpty.setVisible(!upgrades.length).setText(it ? t('shop.finalTier') : '—');
    for (let i = 0; i < this._intoNodes.length; i++) {
      const nd = this._intoNodes[i];
      const oid = upgrades[i] || null;
      const target = oid ? ITEMS[oid] : null;
      nd.c.setVisible(!!target);
      nd.itemId = oid;
      if (!target) {
        applyItemIcon(this.scene, nd.img, nd.icon, '', 28, '');
        continue;
      }
      const hov = this._intoHover === i;
      const op = smartBuyPlan(this._slots, this._gold, oid);
      const borderCol = hov ? 0xffffff : (this._canShop && op.mode === 'full' ? NEON.green : (this._canShop && op.mode === 'component' ? NEON.cyan : NEON.yellow));
      nd.bg.clear();
      nd.bg.fillStyle(hov ? 0x1a2c4b : 0x0f192c, 0.98);
      fillRR(nd.bg, -nd.w / 2, -nd.h / 2, nd.w, nd.h, 6);
      nd.bg.lineStyle(hov ? 2 : 1.4, borderCol, hov || op.mode === 'full' || op.mode === 'component' ? 0.95 : 0.68);
      strokeRR(nd.bg, -nd.w / 2, -nd.h / 2, nd.w, nd.h, 6);
      applyItemIcon(this.scene, nd.img, nd.icon, oid, 28, target.emoji || '');
    }

    // 2. REQUIRES tree
    const root = this._treeRoot;
    if (!it) {
      root.c.setVisible(false);
      root.itemId = null;
      for (const nd of this._treeNodes) { nd.c.setVisible(false); nd.itemId = null; }
      this._treeEmpty.setText(t('shop.pickHint')).setVisible(true);
      return;
    }

    const plan = recipePlan(this._slots, id);
    const payCost = it.consumable ? it.cost : plan.cost;
    const hasComps = plan.components.length > 0;
    const rootY = hasComps ? (RIGHT_Y + 114) : (RIGHT_Y + 144);
    root.itemId = id;
    root.c.setPosition(RX + RW / 2, rootY).setVisible(true);
    const rCol = it.active ? NEON.cyan : (TIER_COLOR[it.tier] ?? NEON.yellow);
    root.bg.clear();
    root.bg.fillStyle(0x132038, 0.98);
    fillRR(root.bg, -root.w / 2, -root.h / 2, root.w, root.h, 7);
    root.bg.lineStyle(2, rCol, 0.95);
    strokeRR(root.bg, -root.w / 2, -root.h / 2, root.w, root.h, 7);
    applyItemIcon(this.scene, root.img, root.icon, id, 32, it.emoji || '');
    root.cost.setText(fmtGold(payCost))
      .setColor(this._gold >= payCost ? (plan.discount > 0 ? '#7ed957' : '#ffd23f') : '#ff6b6b');

    if (!hasComps) {
      for (const nd of this._treeNodes) { nd.c.setVisible(false); nd.itemId = null; }
      this._treeEmpty.setPosition(RX + RW / 2, RIGHT_Y + 202)
        .setText(it.consumable ? t('shop.consumable') : t('shop.baseItem'))
        .setVisible(true);
      return;
    }

    this._treeEmpty.setVisible(false);
    const mc = missingComponents(this._slots, id);
    const n = Math.min(plan.components.length, this._treeNodes.length);
    const compY = RIGHT_Y + 188;
    const spread = n === 1 ? 0 : (n === 2 ? 104 : 80);
    const startX = RX + RW / 2 - ((n - 1) * spread) / 2;
    const centers = [];

    for (let i = 0; i < this._treeNodes.length; i++) {
      const nd = this._treeNodes[i];
      const cid = i < n ? plan.components[i] : null;
      const comp = cid ? ITEMS[cid] : null;
      nd.c.setVisible(!!comp);
      nd.itemId = cid;
      if (!comp) {
        applyItemIcon(this.scene, nd.img, nd.icon, '', 32, '');
        continue;
      }
      const cx = startX + i * spread;
      nd.c.setPosition(cx, compY);

      const owned = !!mc.ownedFlags[i];
      nd.owned = owned;
      const hov = this._treeHover === i;
      const canBuy = !owned && this._canShop && !buyBlocker(this._slots, cid) && this._gold >= comp.cost;
      const col = owned ? NEON.green : (canBuy ? NEON.cyan : 0x3b5275);
      centers.push({ cx, owned, canBuy });

      nd.bg.clear();
      nd.bg.fillStyle(owned ? 0x0c2416 : (hov ? 0x1a2c4b : (canBuy ? 0x0b2030 : 0x0f192c)), 0.98);
      fillRR(nd.bg, -nd.w / 2, -nd.h / 2, nd.w, nd.h, 7);
      nd.bg.lineStyle(hov ? 2.2 : 1.6, hov ? 0xffffff : col, owned || canBuy || hov ? 0.95 : 0.75);
      strokeRR(nd.bg, -nd.w / 2, -nd.h / 2, nd.w, nd.h, 7);

      applyItemIcon(this.scene, nd.img, nd.icon, cid, 32, comp.emoji || '');
      const iconAlpha = owned ? 0.55 : 1;
      nd.img.setAlpha(iconAlpha);
      nd.icon.setAlpha(iconAlpha);
      nd.check.setText(owned ? 'OK' : '');
      nd.cost.setText(owned ? t('shop.owned') : fmtGold(comp.cost))
        .setColor(owned ? '#7ed957' : (this._gold >= comp.cost ? '#5be9ff' : '#ff6b6b'));
    }

    if (centers.length) {
      const rootBot = rootY + root.h / 2 + 16;
      const childTop = compY - 21;
      const midY = Math.round((rootBot + childTop) / 2);
      lines.lineStyle(1.8, 0x4b6a8e, 0.9);
      lines.lineBetween(RX + RW / 2, rootBot, RX + RW / 2, midY);
      if (centers.length > 1) lines.lineBetween(centers[0].cx, midY, centers[centers.length - 1].cx, midY);
      for (const ch of centers) {
        lines.lineStyle(1.8, ch.owned ? NEON.green : (ch.canBuy ? NEON.cyan : 0x4b6a8e), 0.92);
        lines.lineBetween(ch.cx, midY, ch.cx, childTop);
      }
    }
  }

  _renderInventory() {
    const g = this._invG;
    g.clear();
    let n = 0;
    this._inv.forEach((sl, i) => {
      const it = ITEMS[this._slots[i]];
      if (it) n++;
      g.fillStyle(it ? 0x111b2e : 0x080d18, 1);
      fillRR(g, sl.x, sl.y, sl.size, sl.size, 7);
      g.lineStyle(1.5, it ? (it.active ? NEON.cyan : (TIER_COLOR[it.tier] ?? 0x7ec8ff)) : 0x2a3850, 0.85);
      strokeRR(g, sl.x, sl.y, sl.size, sl.size, 7);
      if (it) {
        applyItemIcon(this.scene, sl.img, sl.t, it.id, 30, it.emoji || '');
      } else {
        applyItemIcon(this.scene, sl.img, sl.t, '', 30, '');
      }
      if (it && this._selSlot === i) {
        g.lineStyle(2.5, NEON.orange, 1);
        strokeRR(g, sl.x - 2, sl.y - 2, sl.size + 4, sl.size + 4, 8);
      }
    });
    this._invLabel.setText(`${t('shop.inventory')} ${n}/${INVENTORY_SLOTS}`);
    this._paintUndoBtn();
  }

  _paintUndoBtn() {
    const ub = this._undoBtn;
    if (!ub) return;
    const show = this._undoCount > 0 && this._canShop;
    ub.c.setVisible(show);
    if (!show) return;
    const raw = tr('shop.undoAction', 'UNDO');
    const base = raw.startsWith('<-') ? raw : `<- ${raw}`;
    const label = this._undoCount > 1 ? `${base} (${this._undoCount})` : base;
    ub.txt.setText(label).setColor(this._undoHover ? '#ffffff' : '#ffd23f');
    const w = Math.max(58, Math.min(118, Math.ceil(ub.txt.width) + 14));
    const h = ub.h;
    ub.w = w;
    ub.c.setPosition(RX + RW - w / 2, INV_Y);
    ub.bg.clear();
    ub.bg.fillStyle(this._undoHover ? 0x33260b : 0x1c1506, 0.98);
    fillRR(ub.bg, -w / 2, -h / 2, w, h, 6);
    ub.bg.lineStyle(1.4, NEON.yellow, this._undoHover ? 1 : 0.85);
    strokeRR(ub.bg, -w / 2, -h / 2, w, h, 6);
    ub.hit.setSize(w, h);
    if (ub.hit.input?.hitArea) ub.hit.input.hitArea.setSize(w, h);
  }

  _paintMiniPill(pill, { label, borderCol, fillCol, textCol, dimmed = false }) {
    pill.dimmed = !!dimmed;
    pill.txt.setText(label).setColor(dimmed ? '#5a6f8c' : textCol);
    const w = pill.w, h = pill.h;
    pill.bg.clear();
    pill.bg.fillStyle(dimmed ? 0x0c1322 : (pill.hovered ? fillCol : 0x101c31), dimmed ? 0.65 : 0.96);
    fillRR(pill.bg, -w / 2, -h / 2, w, h, 5);
    pill.bg.lineStyle(1.2, dimmed ? 0x2c3c55 : borderCol, dimmed ? 0.5 : (pill.hovered ? 1 : 0.85));
    strokeRR(pill.bg, -w / 2, -h / 2, w, h, 5);
  }

  _renderRecommended() {
    const g = this._recG, ring = this._recRing;
    g.clear();
    ring.clear();
    const c = this._champ;
    const labelBase = this._isCustomBuild
      ? tr('shop.customBuild', 'CUSTOM')
      : (c ? clipName(c.name.toUpperCase(), 11) : t('shop.recommended'));
    this._recLabel.setText(this._editBuild ? 'EDIT BUILD' : `[REC] ${labelBase}`)
      .setColor(this._editBuild ? '#00e5ff' : (this._isCustomBuild ? '#7ec8ff' : '#ffd23f'));

    this._customBtn.c.setVisible(!!c);
    if (c) {
      this._paintMiniPill(this._customBtn, {
        label: this._editBuild ? tr('shop.customDone', 'DONE') : 'CUSTOM',
        borderCol: this._editBuild ? NEON.cyan : 0xffd23f,
        fillCol: this._editBuild ? 0x0f3244 : 0x2a230d,
        textCol: this._editBuild ? '#00e5ff' : '#ffd23f',
      });
    }
    const showReset = !!(c && this._isCustomBuild);
    this._resetBuildBtn.c.setVisible(showReset);
    if (showReset) {
      this._paintMiniPill(this._resetBuildBtn, {
        label: 'RESET',
        borderCol: 0xffb347,
        fillCol: 0x33200a,
        textCol: '#ffb347',
      });
    }

    let next = null;
    this._rec.forEach((r, i) => {
      const it = ITEMS[this._build[i]];
      if (this._editBuild) {
        r.hit.setVisible(true);
        const sel = i === this._editSelIdx;
        g.fillStyle(sel ? 0x162b44 : 0x0e1829, 1);
        fillRR(g, r.x, r.y, r.size, r.size, 7);
        g.lineStyle(sel ? 2 : 1.3, sel ? NEON.yellow : NEON.cyan, sel ? 1 : (it ? 0.72 : 0.35));
        strokeRR(g, r.x, r.y, r.size, r.size, 7);
        if (it) {
          applyItemIcon(this.scene, r.img, r.t, it.id, 30, it.emoji || '');
          r.img.setAlpha(1);
          r.t.setAlpha(1);
          r.check.setText(String(i + 1)).setColor(sel ? '#ffd23f' : '#7ec8ff');
          r.id = it.id;
        } else {
          applyItemIcon(this.scene, r.img, r.t, '', 30, '');
          r.t.setText('+').setColor('#4d6b8a').setAlpha(0.9).setVisible(true);
          r.check.setText('');
          r.id = '';
        }
        return;
      }

      r.hit.setVisible(!!it);
      if (!it) {
        applyItemIcon(this.scene, r.img, r.t, '', 30, '');
        r.check.setText('');
        r.id = '';
        return;
      }
      const have = this._ownedCount(it.id) > 0;
      if (!have && !next) next = r;
      const isPinned = this._pinned === it.id;
      g.fillStyle(have ? 0x0c2414 : 0x111b2e, 1);
      fillRR(g, r.x, r.y, r.size, r.size, 7);
      g.lineStyle(1.5, have ? 0x7ed957 : (isPinned ? NEON.yellow : (TIER_COLOR[it.tier] ?? 0x7ec8ff)), have || isPinned ? 0.92 : 0.55);
      strokeRR(g, r.x, r.y, r.size, r.size, 7);
      applyItemIcon(this.scene, r.img, r.t, it.id, 30, it.emoji || '');
      const a = have ? 0.5 : 1;
      r.img.setAlpha(a);
      r.t.setAlpha(a);
      r.check.setText(have ? 'OK' : (isPinned ? '*' : '')).setColor(have ? '#7ed957' : '#ffd23f');
      r.id = it.id;
    });

    if (this._editBuild) {
      this._recNext.setVisible(false);
      this._editBar.setVisible(true);
      const hasSel = this._editSelIdx >= 0 && this._editSelIdx < this._build.length;
      const selIt = this._sel ? ITEMS[this._sel] : null;
      const canAdd = !!(selIt && !selIt.consumable && !this._build.includes(selIt.id));
      const addLabel = canAdd ? `+ ADD ${clipName(selIt.name.toUpperCase(), 11)}` : '+ PICK ITEM';
      this._paintMiniPill(this._editMoveL, { label: '<', borderCol: 0x7ec8ff, fillCol: 0x17314a, textCol: '#7ec8ff', dimmed: !hasSel || this._editSelIdx <= 0 });
      this._paintMiniPill(this._editMoveR, { label: '>', borderCol: 0x7ec8ff, fillCol: 0x17314a, textCol: '#7ec8ff', dimmed: !hasSel || this._editSelIdx >= this._build.length - 1 });
      this._paintMiniPill(this._editDelBtn, { label: 'DEL', borderCol: 0xff6b6b, fillCol: 0x3b131c, textCol: '#ff8a8a', dimmed: !hasSel });
      this._paintMiniPill(this._editAddBtn, { label: addLabel, borderCol: 0x7ed957, fillCol: 0x13361c, textCol: '#7ed957', dimmed: !canAdd });
      return;
    }

    this._editBar.setVisible(false);
    this._recNext.setVisible(true);
    if (this._pinned && ITEMS[this._pinned]) {
      const pit = ITEMS[this._pinned];
      const pCost = pit.consumable ? pit.cost : recipePlan(this._slots, pit.id).cost;
      this._recNext.setText(`[PIN] ${tr('shop.queued', 'QUEUED')}: ${clipName(pit.name, 15)} · ${fmtGold(pCost)}g`)
        .setColor(this._gold >= pCost ? '#ffd23f' : '#9fb3c8');
    } else if (next) {
      const it = ITEMS[next.id];
      const cost = it.consumable ? it.cost : recipePlan(this._slots, it.id).cost;
      ring.lineStyle(2.5, NEON.yellow, 1);
      strokeRR(ring, next.x - 3, next.y - 3, next.size + 6, next.size + 6, 9);
      this._recNext.setText(`> ${clipName(it.name, 19)} · ${fmtGold(cost)}g`)
        .setColor(this._gold >= cost ? '#ffd23f' : '#9fb3c8');
    } else if (this._build.length) {
      this._recNext.setText(`[OK] ${t('shop.complete')}`).setColor('#7ed957');
    } else {
      this._recNext.setText('').setColor('#5a6f8c');
    }
  }

  _renderDetail() {
    const id = this._sel;
    const it = id ? ITEMS[id] : null;
    const g = this._detailG;
    g.clear();
    const col = it ? (it.active ? NEON.cyan : (TIER_COLOR[it.tier] ?? 0x7ec8ff)) : 0x2a3850;
    g.fillStyle(0x0b1322, 0.96);
    fillRR(g, RX, RIGHT_Y, RW, DETAIL_H, 12);
    g.lineStyle(1.5, col, 0.75);
    strokeRR(g, RX, RIGHT_Y, RW, DETAIL_H, 12);

    // Horizontal dividers (Builds Into | Requires | Item Detail)
    g.lineStyle(1, 0xffffff, 0.1);
    g.lineBetween(RX + 10, RIGHT_Y + 68, RX + RW - 10, RIGHT_Y + 68);
    g.lineBetween(RX + 10, RIGHT_Y + 230, RX + RW - 10, RIGHT_Y + 230);

    const dy = RIGHT_Y + 236;
    // Hero icon backing frame
    g.fillStyle(0x060b16, 0.95);
    fillRR(g, RX + 11, dy + 2, 46, 46, 8);
    g.lineStyle(1.5, col, 0.65);
    strokeRR(g, RX + 11, dy + 2, 46, 46, 8);

    this._paintPinBtn();

    if (!it) {
      applyItemIcon(this.scene, this._dImg, this._dEmoji, '', 40, '');
      this._dEmoji.setText('[+]').setVisible(true);
      this._dName.setWordWrapWidth(RW - 72, true).setFontSize(13).setText(t('shop.pickItem'));
      this._dMeta.setText('');
      this._dStats.setText('');
      this._dDesc.setFontSize(10.5).setText(t('shop.pickHint')).setY(dy + 60);
      this._dReason.setText('');
      this._partBtn.root.setVisible(false);
      this._sellBtn.root.setVisible(false);
      this._buyBtn.root.setVisible(true);
      fitButtonLabel(this._buyBtn, t('shop.buy'), RW - 30, 14, 10);
      this._buyBtn.setDimmed(true);
      this._renderInlineRecipeTree();
      return;
    }

    const sbp = smartBuyPlan(this._slots, this._gold, id);
    const plan = sbp.plan || recipePlan(this._slots, id);
    const payCost = it.consumable ? it.cost : plan.cost;

    applyItemIcon(this.scene, this._dImg, this._dEmoji, id, 40, it.emoji || '');
    const nameWrapW = this._pinBtn.c.visible ? (RW - 74 - this._pinBtn.w) : (RW - 72);
    this._dName.setWordWrapWidth(Math.max(88, nameWrapW), true);
    fitTitle(this._dName, it.name, 30, 13, 10);

    const activeBadge = it.active ? ` · ${tr('shop.activeTag', 'ACTIVE [1]')}` : '';
    const metaStr = plan.discount > 0
      ? `${fmtGold(payCost)}g (-${fmtGold(plan.discount)}g)${activeBadge}`
      : `${it.tier.toUpperCase()} · ${fmtGold(it.cost)}g${activeBadge}`;
    this._dMeta.setText(metaStr)
      .setColor(this._gold >= payCost ? (plan.discount > 0 ? '#7ed957' : '#ffd23f') : '#ff6b6b')
      .setY(Math.max(dy + 22, this._dName.y + this._dName.height + 2));

    this._dStats.setText(itemStatLine(it))
      .setY(Math.max(dy + 52, this._dMeta.y + this._dMeta.height + 4));

    const descY = this._dStats.y + (this._dStats.text ? this._dStats.height + 3 : 0);
    const maxDescH = Math.max(24, (RIGHT_Y + DETAIL_H - 64) - descY);
    this._dDesc.setFontSize(10.5).setText(tText(`item.${id}`, it.desc || '')).setY(descY);
    for (let fs = 10; fs >= 8.5 && this._dDesc.height > maxDescH; fs -= 0.5) this._dDesc.setFontSize(fs);

    const flashValid = this._flashReason && this._flashReason.itemId === id && this.scene.time.now < this._flashReason.until;

    // Owned slot selected -> SELL mode (honest 75% sell refund; 100% Undo is in the Inventory header)
    const sellSlot = this._selSlot != null && this._slots[this._selSlot] === id ? this._selSlot : null;
    if (sellSlot != null) {
      this._buyBtn.root.setVisible(false);
      this._partBtn.root.setVisible(false);
      this._sellBtn.root.setVisible(true);
      const v = this._sellValue(sellSlot);
      fitButtonLabel(this._sellBtn, `${t('shop.sell')} · +${fmtGold(v)}g`, RW - 30, 14, 10);
      this._sellBtn.setDimmed(!this._canShop);
      if (flashValid) {
        this._dReason.setText(this._flashReason.text).setColor(this._flashReason.color);
      } else {
        this._dReason.setText(!this._canShop ? `[BASE] ${t('shop.returnSell')}` : `[SELL] ${t('shop.sellHint')}`)
          .setColor(!this._canShop ? '#ffcf8a' : '#ffb347');
      }
      this._renderInlineRecipeTree();
      return;
    }

    this._sellBtn.root.setVisible(false);

    if (!this._canShop) {
      this._partBtn.root.setVisible(false);
      this._buyBtn.root.setVisible(true);
      fitButtonLabel(this._buyBtn, tr('shop.returnBtn', 'RETURN TO BASE'), RW - 30, 13, 9.5);
      this._buyBtn.setDimmed(true);
      if (flashValid) {
        this._dReason.setText(this._flashReason.text).setColor(this._flashReason.color);
      } else {
        this._dReason.setText(`[BASE] ${t('shop.returnShop')}`).setColor('#ffcf8a');
      }
      this._renderInlineRecipeTree();
      return;
    }

    if (sbp.mode === 'full') {
      this._partBtn.root.setVisible(false);
      this._buyBtn.root.setVisible(true);
      const lbl = `${plan.discount > 0 ? t('shop.upgrade') : t('shop.buy')} · ${fmtGold(sbp.cost)}g`;
      fitButtonLabel(this._buyBtn, lbl, RW - 30, 14, 10);
      this._buyBtn.setDimmed(false);
      if (flashValid) {
        this._dReason.setText(this._flashReason.text).setColor(this._flashReason.color);
      } else {
        this._dReason.setText(it.consumable ? `[USE] ${t('shop.instant')}` : (plan.discount > 0 ? `[BUILD] ${t('shop.combines')}` : `[OK] ${t('shop.ready')}`))
          .setColor('#7ed957');
      }
    } else if (sbp.mode === 'component' && Array.isArray(sbp.buyIds) && sbp.buyIds.length > 0 && ITEMS[sbp.buyId]) {
      const comp = ITEMS[sbp.buyId];
      const cnt = sbp.buyIds.length;
      this._buyBtn.root.setVisible(false);
      this._partBtn.root.setVisible(true);
      const costTag = `${fmtGold(sbp.cost)}g`;
      const lbl = cnt > 1
        ? `${tr('shop.buyParts', 'BUY {n} PARTS', { n: cnt })} · ${costTag}`
        : `${tr('shop.buyPartShort', 'PART')}: ${comp.name} · ${costTag}`;
      fitButtonLabel(this._partBtn, lbl, RW - 28, 13, 8.5);
      this._partBtn.setDimmed(false);
      if (flashValid) {
        this._dReason.setText(this._flashReason.text).setColor(this._flashReason.color);
      } else if (cnt > 1) {
        const partNames = sbp.buyIds.map((cid) => ITEMS[cid]?.name || cid).join(' + ');
        this._dReason.setText(`[BUILD] ${partNames} (-${costTag})`).setColor('#5be9ff');
      } else {
        const partHint = tr('shop.buyPart', 'BUY PART: {item}', { item: comp.name });
        this._dReason.setText(`[BUILD] ${partHint} (-${costTag})`).setColor('#5be9ff');
      }
    } else if (sbp.mode === 'blocked') {
      this._partBtn.root.setVisible(false);
      this._buyBtn.root.setVisible(true);
      fitButtonLabel(this._buyBtn, localizeBlocker(sbp.reason).toUpperCase(), RW - 30, 13, 9.5);
      this._buyBtn.setDimmed(true);
      if (flashValid) {
        this._dReason.setText(this._flashReason.text).setColor(this._flashReason.color);
      } else {
        this._dReason.setText(`[!] ${localizeBlocker(sbp.reason)}`).setColor('#ff8a8a');
      }
    } else {
      this._partBtn.root.setVisible(false);
      this._buyBtn.root.setVisible(true);
      const needFull = Number.isFinite(sbp.goldShort) ? sbp.goldShort : Math.max(1, payCost - this._gold);
      const needShortRaw = tr('shop.needShort', 'NEED +{gold}g', { gold: fmtGold(needFull) });
      const needLbl = needShortRaw.includes(fmtGold(needFull)) ? needShortRaw : `${needShortRaw} +${fmtGold(needFull)}g`;
      fitButtonLabel(this._buyBtn, needLbl, RW - 30, 14, 10);
      this._buyBtn.setDimmed(true);
      if (flashValid) {
        this._dReason.setText(this._flashReason.text).setColor(this._flashReason.color);
      } else {
        const nextComp = sbp.nextComponentId && ITEMS[sbp.nextComponentId] ? ITEMS[sbp.nextComponentId] : null;
        if (nextComp && sbp.nextComponentCost > this._gold) {
          const needPart = sbp.nextComponentCost - this._gold;
          const msg = tr('shop.needPartToast', 'Need +{partGold}g for {part} (+{fullGold}g full)', {
            partGold: fmtGold(needPart), part: nextComp.name, fullGold: fmtGold(needFull),
          });
          this._dReason.setText(`[GOLD] ${msg}`).setColor('#ff9e9e');
        } else {
          this._dReason.setText(`[GOLD] ${t('shop.needGold', { gold: fmtGold(needFull) })}`).setColor('#ff8a8a');
        }
      }
    }

    this._renderInlineRecipeTree();
  }
}
