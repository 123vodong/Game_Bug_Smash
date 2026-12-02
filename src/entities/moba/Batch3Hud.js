// Batch3Hud: HUD pieces for batch 3 (kit chips, "Ticket ready" chip, Detach button, ticket icons on the minimap).
import { allyTickets, useTicket } from './Batch3Input.js';

const left = (A, now) => Math.max(0, Math.min(1, (A.until - now) / A.ms));

/** Kit chips from the synced tags + the fx state. `chip(str, color, bar?, barCol?)` is MobaHud's. */
export function b3Chips(def, kit, myId, fx, now, chip) {
  const b3 = fx?.b3;
  if (!b3) return;
  if (kit.arena) {
    for (const A of b3.arenas.values()) {
      if ((A.sid === myId || A.tid === myId) && now < A.until) { chip(now < A.formAt ? '1-on-1 forming' : '1-on-1', 0xffd23f, now < A.formAt ? 0 : (A.until - now) / A.ms, 0xffd23f); break; }
    }
  }
  if (kit.grapple !== undefined) { const n = Math.max(0, Math.min(3, parseInt(kit.grapple, 10) || 0)); chip(`Cable ${'●'.repeat(n)}${'○'.repeat(3 - n)}`, 0xf2a900); }
  if (kit.ricochet) {
    const R = b3.ricochet.get(myId), max = Object.values(def.skills || {}).find((s) => s.ricochet)?.ricochet?.hops || 5;
    chip(`Shares ${R?.n || 0}/${max}`, 0xff4f8b, (R?.n || 0) / max, 0xff4f8b);
  }
  if (kit.live) chip('LIVE', 0xff3b3b);
  if (kit.ticket) {
    const T = [...b3.tickets.values()].find((x) => x.sid === myId && now < x.until);
    chip('Ticket open', 0x4fc3f7, T ? (T.until - now) / (T.until - T.start) : undefined, 0x4fc3f7);
  }
  if (kit.attach) { const A = b3.attach.get(myId); chip('Plus One', 0xb39ddb, A ? left({ until: A.start + A.ms, ms: A.ms }, now) : undefined, 0xb39ddb); }
  if (kit.hosted) chip('Aide aboard', 0xb39ddb);
}

/** Tooltip lines for the batch 3 spec keys. */
export function b3Mechanics(sk, L) {
  if (sk.arena) L.push(`Builds a ${sk.arena.r}px duel ring for ${(sk.arena.ms / 1000).toFixed(1)}s: only you and your target stay inside. You gain bonus AD, armor and MR`);
  if (sk.grapple) L.push(sk.grapple.mode === 'champ' ? 'Hooks an enemy champion and flies to them, stunning on arrival' : `Hooks the first wall in range and swings past it (up to ${sk.grapple.crossMax}px). Recast up to ${sk.grapple.chain?.max || 1} times`);
  if (sk.ricochet) L.push(`Bounces between enemy champions up to ${sk.ricochet.hops} times. You are untargetable and locked until it ends`);
  if (sk.attach) L.push(`Ride an ally for ${(sk.attach.ms / 1000).toFixed(1)}s: untargetable, heals them. Press again to detach`);
}

/** Floating buttons: "Ticket ready" (allies, tap to use the nearest live ticket) and "Detach" (attached Aide). Created lazily. */
export function b3Buttons(hud, me, ctx) {
  const s = hud.s, st = hud._b3 || (hud._b3 = {});
  const mk = (label, color, fn, dx) => hud._button(hud.px + dx, hud.pt - 74, 150, 30, label, color, fn, 53, 14).setVisible(false);
  if (!st.tk) {
    st.tk = mk('Ticket ready', 0x4fc3f7, () => { const T = st.tkNow; if (T) useTicket(s, T); }, -240);
    st.dt = mk('Detach (E)', 0xb39ddb, () => s._tryCast?.('e', true), 240);
  }
  const kit = hud._kit || {}, tickets = me && !me.dead ? allyTickets(s) : [];
  let best = null, bd = Infinity;
  const pos = s._pred || me;
  for (const T of tickets) { const d = Math.hypot(T.x - pos.x, T.y - pos.y); if (d <= T.useRange + 40 && d < bd) { bd = d; best = T; } }
  st.tkNow = best;
  st.tk.setVisible(!!best);
  st.dt.setVisible(!!(me && !me.dead && kit.attach));
}

/** Ticket icons on the minimap (the click itself is handled by the scene through Batch3Input.minimap). */
export function b3Minimap(hud, g, x0, y0, k) {
  for (const T of allyTickets(hud.s)) {
    const x = x0 + T.x * k, y = y0 + T.y * k;
    g.fillStyle(0x000000, 1); g.fillRect(x - 5, y - 6, 10, 12);
    g.fillStyle(0x4fc3f7, 1); g.fillRect(x - 4, y - 5, 8, 10);
    g.fillStyle(0xffffff, 1); g.fillRect(x - 3, y - 1, 6, 1.5); g.fillRect(x - 3, y + 2, 4, 1.5);
  }
}
