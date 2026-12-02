// Batch3View: ChampionView extras for batch 3 (kit tags kit:attach, kit:hosted, kit:arena, kit:live).
const SMALL = 0.6;

export class Batch3View {
  constructor(view, scene) {
    this.v = view;
    this.attached = '';
    const mk = (o) => { o.setVisible(false); view.c.add(o); return o; };
    this.ring = mk(scene.add.ellipse(0, 2, 130, 46).setStrokeStyle(4, 0xb39ddb, 0.95));         // Aide: lilac ring around the small figure
    this.hosted = mk(scene.add.text(34, -120, '🗂️', { fontSize: 20, padding: { y: 3 } }).setOrigin(0.5)); // host: "Aide is riding me"
    this.duel = mk(scene.add.ellipse(0, 2, 118, 42).setStrokeStyle(4, 0xffd23f, 0.95));           // EM / target: duel partner highlight
    this.live = mk(scene.add.text(0, -138, 'LIVE', { fontFamily: 'Arial', fontSize: 12, fontStyle: 'bold', color: '#ffffff', backgroundColor: '#d63031', padding: { x: 4, y: 1 } }).setOrigin(0.5));
  }

  apply(k) {
    this.attached = k.attach || '';
    const v = this.v;
    this.ring.setVisible(!!this.attached);
    this.hosted.setVisible(!!k.hosted);
    this.duel.setVisible(!!k.arena);
    this.live.setVisible(k.live === '1');
    v.c.setScale(this.attached ? SMALL : 1);
  }

  /** Called at the end of ChampionView.sync: an attached Aide rides on the host's back instead of the server's offset spot. */
  sync() {
    const v = this.v;
    if (!this.attached) return;
    const h = v.scene.views?.champs?.get(this.attached);
    if (!h || h.dead) return;
    v.tx = h.x - (h.facing < 0 ? -14 : 14); v.ty = h.y + 2;
  }

  frame(now) {
    if (this.ring.visible) this.ring.setAlpha(0.7 + 0.3 * Math.sin(now / 200));
    if (this.duel.visible) this.duel.setAlpha(0.6 + 0.4 * Math.sin(now / 150));
    if (this.hosted.visible) this.hosted.y = -120 + Math.sin(now / 300) * 2;
  }
}
