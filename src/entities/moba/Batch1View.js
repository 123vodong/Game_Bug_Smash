// Batch1View — ChampionView overlays for the roster-expansion batch 1 kit tags (Bleed, dashChain, Crunch, Tumble,
// Tracked, poly wireframe, ground ring). ChampionView only calls applyB1 (buff string changed) and frameB1 (per frame).
// Everything is built lazily, once per view, and only toggled or redrawn when a tag changes.

const POLY_TINT = 0x35e0c0;
const PIP_Y = -97; // just under the HP bar (BAR_Y -114 + mana row)

function pips(g, n, max, color, y = PIP_Y, dot = 4, gap = 11) {
  const w = (max - 1) * gap, x0 = -w / 2;
  for (let i = 0; i < max; i++) {
    const on = i < n, x = x0 + i * gap;
    g.fillStyle(on ? color : 0x000000, on ? 1 : 0.55); g.fillCircle(x, y, dot);
    g.lineStyle(1.5, on ? 0xffffff : color, on ? 0.9 : 0.5); g.strokeCircle(x, y, dot);
  }
}

function build(v) {
  const sc = v.scene;
  const o = { key: '', pips: sc.add.graphics(), chev: sc.add.graphics().setVisible(false), wire: sc.add.graphics().setVisible(false), ring: sc.add.graphics().setVisible(false), poly: false, tracked: false };
  o.chev.lineStyle(4, 0xff3b3b, 1);
  for (const dy of [0, 9]) { o.chev.beginPath(); o.chev.moveTo(-9, dy); o.chev.lineTo(0, dy + 8); o.chev.lineTo(9, dy); o.chev.strokePath(); }
  // poly: cyan wireframe outline of the body + grid at 15% fill
  const w = o.wire;
  w.fillStyle(POLY_TINT, 0.15); w.fillRoundedRect(-24, -98, 48, 98, 6);
  w.lineStyle(2, POLY_TINT, 0.95); w.strokeRoundedRect(-24, -98, 48, 98, 6);
  w.lineStyle(1, POLY_TINT, 0.5);
  for (let x = -12; x < 24; x += 12) w.lineBetween(x, -98, x, 0);
  for (let y = -74; y < 0; y += 24) w.lineBetween(-24, y, 24, y);
  // ground: grey anchor ring at the feet
  o.ring.lineStyle(4, 0x9aa7b8, 0.9); o.ring.strokeEllipse(0, 2, 100, 36);
  o.ring.lineStyle(2, 0x9aa7b8, 0.6); o.ring.lineBetween(0, -10, 0, 14); o.ring.strokeCircle(0, -12, 4);
  v.c.add([o.wire, o.ring]);
  v.ov.add([o.pips, o.chev]); // chevrons ride the overlay so walls never hide them
  return o;
}

/** Called when the buffs string changed (after ChampionView parsed `kit` and `cc`). */
export function applyB1(v, kit, ccList) {
  const bleed = Math.max(0, Math.min(5, parseInt(kit.bleed, 10) || 0));
  const chain = Math.max(0, Math.min(2, parseInt(kit.dashchain, 10) || 0));
  const crunch = v.def.kit?.crunch ? Math.max(0, Math.min(2, parseInt(kit.crunch, 10) || 0)) : -1;
  const tumble = kit.tumble === '1';
  const poly = ccList.includes('poly'), ground = ccList.includes('ground');
  const tracked = !!kit.tracked;
  if (poly && v._ccTint == null) { v._ccTint = POLY_TINT; v._applyTint(); } // wireframe look: cyan body (ChampionView resets _ccTint on every cc change)
  else if (!poly && v._ccTint === POLY_TINT) { v._ccTint = null; v._applyTint(); }
  const key = `${bleed}|${chain}|${crunch}|${tumble}|${poly}|${ground}|${tracked}`;
  if (!v._b1 && key === '0|0|-1|false|false|false|false') return; // nothing to show: never build
  const o = v._b1 || (v._b1 = build(v));
  if (key === o.key) return;
  o.key = key;
  const g = o.pips; g.clear();
  if (bleed) pips(g, bleed, 5, 0xe0262c);
  else if (chain) pips(g, chain, 2, 0x35e0c0);
  else if (crunch >= 0) pips(g, crunch, 3, tumble ? 0xffd23f : 0x9dffd8);
  else if (tumble) pips(g, 1, 1, 0xffd23f);
  o.wire.setVisible(poly); o.ring.setVisible(ground); o.chev.setVisible(tracked);
  o.tracked = tracked; o.poly = poly;
}

/** Per frame: bob the Tracked chevrons (cheap, only when shown). */
export function frameB1(v, now) {
  const o = v._b1;
  if (!o) return;
  if (o.tracked) o.chev.setPosition(0, -196 + Math.sin(now / 120) * 3).setAlpha(0.7 + 0.3 * Math.sin(now / 90));
  if (o.poly) o.wire.setAlpha(0.8 + 0.2 * Math.sin(now / 140));
}
