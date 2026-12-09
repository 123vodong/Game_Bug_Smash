// hud/augments.js - Code Augment picker (levels 5/10/15): 3 cards, per-card reroll, rarity colours, synergy hints, keys 1-3 / R / Esc.
// createAugments({root, source, toast}) -> {update(me, ctx), isOpen(), dispose()}
// Offer comes from me.augmentOffer (offline sim, object) or me.augmentOfferJson (server schema). Messages: 'augmentPick' {id}, 'augmentReroll' {slot} | {}.
// Opens automatically while dead and is safely clickable via the pending pill whenever at the allied fountain (ctx.canShop) or dead.
// While open isOpen() is true; hud.js exposes it through hud.blocked() / scoreboardOpen() so Input.isBlocked() pauses orders and hotkeys.
// Zero raw Unicode emojis anywhere. Author: Duke Nguyen <duc.nguyen@onethesis.com>
import { AUGMENTS, RARITY_COLOR, AUGMENT_SYNERGIES } from '../../../shared/moba/augments.js';
import { AudioManager } from '../../core/AudioManager.js';
import { t, tText, getLang, onLangChange } from '../../core/I18n.js';
import { esc } from './tooltip.js';
import { augmentIconHtml } from './augment-spell-icons.js';
import { hudIconHtml } from './shop.js';

const el = (parent, tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; if (parent) parent.appendChild(e); return e; };
const hex = (n) => '#' + ((n >>> 0) & 0xffffff).toString(16).padStart(6, '0');
const QUIPS = { 5: 'Merge request #1: approved without review.', 10: 'Senior engineer unlocked. Meetings +3.', 15: 'Principal level. Still debugging prod on Friday.' };

const AUG_CSS_ID = 'bsx-aug-v2-css';
const AUG_CSS = `
#bsh-root .bsx-augpill { display: inline-flex; align-items: center; gap: 6px; pointer-events: auto; cursor: pointer; transition: filter 0.14s ease, border-color 0.18s ease, box-shadow 0.18s ease; }
#bsh-root .bsx-augpill:hover { filter: brightness(1.08); }
#bsh-root .bsx-augpill.in-lane { opacity: 0.86; animation: none; border-color: rgba(240, 213, 138, 0.72); box-shadow: 0 3px 12px rgba(0, 0, 0, 0.55); }
#bsh-root .bsx-augpill.at-fountain {
  opacity: 1;
  background: linear-gradient(180deg, #ffe98a, #f5b841);
  border-color: #5ef2e6;
  box-shadow: 0 0 0 2px rgba(10, 200, 185, 0.35), 0 0 18px 3px rgba(255, 210, 63, 0.72);
  animation: bsx-aug-fountain-pulse 1.1s ease-in-out infinite alternate;
}
@keyframes bsx-aug-fountain-pulse {
  from { transform: translateX(-50%) scale(1); box-shadow: 0 0 0 2px rgba(10, 200, 185, 0.32), 0 0 14px 2px rgba(255, 210, 63, 0.65); }
  to { transform: translateX(-50%) scale(1.05); box-shadow: 0 0 0 3px rgba(94, 242, 230, 0.58), 0 0 22px 4px rgba(255, 210, 63, 0.9); }
}
#bsh-root .aug-t { display: inline-flex; align-items: center; justify-content: center; gap: 8px; }
#bsh-root .aug-pick .ico { display: inline-flex; align-items: center; justify-content: center; line-height: 0; }
#bsh-root .aug-pick .syn { display: inline-flex; align-items: center; justify-content: center; gap: 5px; }
#bsh-root .aug-rr { display: inline-flex; align-items: center; justify-content: center; gap: 5px; }
#bsh-root .aug-later { display: inline-flex; align-items: center; justify-content: center; gap: 5px; padding: 8px 14px; font-size: 12px; }
#bsh-root .aug-own { display: inline-flex; align-items: center; justify-content: center; flex-wrap: wrap; gap: 6px; }
#bsh-root .aug-own-ic { display: inline-flex; align-items: center; justify-content: center; line-height: 0; border-radius: 5px; overflow: hidden; }
@media (max-height: 460px), (pointer: coarse) {
  #bsh-root .aug-pick .ico .bsi-aug,
  #bsh-root .aug-pick .ico svg { width: 38px !important; height: 38px !important; }
}
`;

function ensureAugCss() {
  if (typeof document === 'undefined' || document.getElementById(AUG_CSS_ID)) return;
  const st = document.createElement('style');
  st.id = AUG_CSS_ID;
  st.textContent = AUG_CSS;
  document.head.appendChild(st);
}

export function createAugments({ root, source, toast = () => {} }) {
  ensureAugCss();
  const pill = el(root, 'button', 'bsx-augpill bsh-pop', '');
  pill.type = 'button';
  pill.style.pointerEvents = 'auto';
  pill.hidden = true;
  const modal = el(root, 'div', 'bsx-aug bsh-pop'); modal.hidden = true;
  let offer = null, owned = [], shown = false, canShow = false, shownLv = 0, dismissedLv = 0, sig = '', lastJson = '', lastCsv = '', ownedCache = [], disposed = false, lastLevel = 0;
  let lastSafe = false, lastPhase = '', lastHoveredId = '';
  const send = (type, msg) => { try { source.send(type, msg || {}); } catch (_) { /* closed */ } };
  const playUiError = () => { if (AudioManager.uiError) AudioManager.uiError(); else AudioManager.uiClick?.(); };
  const pick = (id) => {
    if (!offer || !offer.choices.includes(id)) return;
    if (AudioManager.augProc) AudioManager.augProc();
    else AudioManager.uiClick?.();
    send('augmentPick', { id });
    toast(`[AUGMENT] Installed: ${AUGMENTS[id] ? AUGMENTS[id].name : id}`, '#ffd23f', 2000);
    close(true);
  };
  const reroll = (slot) => {
    if (!offer) return;
    AudioManager.uiClick?.();
    send('augmentReroll', Number.isInteger(slot) ? { slot } : {});
    sig = '';
  };
  function close(done) {
    shown = false;
    modal.hidden = true;
    sig = '';
    lastHoveredId = '';
    if (done) { offer = null; canShow = false; shownLv = 0; dismissedLv = 0; }
  }
  function dismissModal() {
    if (!shown) return;
    AudioManager.uiClick?.();
    if (offer) dismissedLv = offer.level;
    canShow = false;
    close(false);
    if (offer) pill.hidden = false;
  }

  pill.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (disposed || !offer || !offer.choices.length) return;
    if (lastSafe && lastPhase === 'playing') {
      AudioManager.uiClick?.();
      dismissedLv = 0;
      canShow = true;
      shownLv = offer.level;
      shown = true;
      sig = '';
      modal.hidden = false;
      pill.hidden = true;
      render();
    } else {
      playUiError();
      toast(`[AUGMENT] Return to allied fountain (B) or wait for respawn to pick Lv ${offer.level}`, '#ffd23f', 2200);
    }
  });

  modal.addEventListener('click', (e) => {
    const tgt = e.target.closest('[data-a]'); if (!tgt) return;
    if (tgt.dataset.a === 'pick') pick(tgt.dataset.v);
    else if (tgt.dataset.a === 'reroll') reroll(tgt.dataset.v === '' ? undefined : Number(tgt.dataset.v));
    else if (tgt.dataset.a === 'later') dismissModal();
  });
  modal.addEventListener('pointerover', (e) => {
    if (!shown) return;
    const btn = e.target.closest('.aug-pick[data-v]');
    const id = btn ? btn.dataset.v : '';
    if (id && id !== lastHoveredId) {
      lastHoveredId = id;
      if (AudioManager.uiHover) AudioManager.uiHover();
      else AudioManager.uiClick?.();
    } else if (!id) {
      lastHoveredId = '';
    }
  });
  const onKey = (e) => {
    if (!shown || !offer || e.repeat) return;
    if (e.code === 'Escape') { e.preventDefault(); e.stopPropagation(); dismissModal(); return; }
    const i = e.code === 'Digit1' ? 0 : e.code === 'Digit2' ? 1 : e.code === 'Digit3' ? 2 : -1;
    if (i >= 0 && offer.choices[i]) { e.preventDefault(); e.stopPropagation(); pick(offer.choices[i]); }
    else if (e.code === 'KeyR' && !Array.isArray(offer.slotRerolls) && (offer.rerolls || 0) > 0) { e.preventDefault(); e.stopPropagation(); reroll(); }
  };
  window.addEventListener('keydown', onKey, true);
  const offLang = onLangChange(() => { sig = ''; if (shown) render(); });

  function render() {
    if (!shown || !offer) return;
    const s = `${getLang()}:${offer.level}:${offer.rerolls}:${(offer.slotRerolls || []).join(',')}:${offer.choices.join(',')}:${owned.join(',')}`;
    if (s === sig) return; sig = s;
    const ownedSet = new Set(owned);
    const cards = offer.choices.map((id, i) => {
      const a = AUGMENTS[id]; if (!a) return '';
      const col = hex(RARITY_COLOR[a.rarity] || 0x39c2ff);
      const syn = AUGMENT_SYNERGIES.find((sy) => sy.requires.includes(id) && sy.requires.some((r) => r !== id && ownedSet.has(r)));
      const canRoll = Array.isArray(offer.slotRerolls) ? (offer.slotRerolls[i] || 0) > 0 : false;
      const desc = tText(`aug.${id}`, a.desc || '');
      const partnerId = syn ? syn.requires.find((r) => r !== id && ownedSet.has(r)) : '';
      const synHtml = syn
        ? `<div class="syn">${hudIconHtml('sparkle', 13, '#39ff14')}${partnerId ? augmentIconHtml(partnerId, 16) : ''}<span>${esc(t('aug.synergy', { name: syn.name }))}</span></div>`
        : '';
      const slotRrHtml = Array.isArray(offer.slotRerolls)
        ? `<button class="bsh-btn aug-rr${canRoll ? '' : ' off'}" ${canRoll ? `data-a="reroll" data-v="${i}"` : 'disabled'}>${canRoll ? `${hudIconHtml('swap', 13, '#7ec8ff')}<span>${esc(t('aug.reroll'))}</span>` : esc(t('aug.rerolled'))}</button>`
        : '';
      return `<div class="aug-card ${a.rarity}" style="--rc:${col}"><div class="rar">${esc(a.rarity.toUpperCase())} · ${esc(a.group.toUpperCase())}</div><button class="aug-pick" data-a="pick" data-v="${id}"><div class="ico">${augmentIconHtml(id, 56)}</div><div class="nm">${esc(a.name)}</div><div class="ds">${esc(desc)}</div>${synHtml}<div class="ph">${esc(t('aug.pickHint', { n: i + 1 }))}</div></button>${slotRrHtml}</div>`;
    }).join('');
    const global = !Array.isArray(offer.slotRerolls) && (offer.rerolls || 0) > 0
      ? `<button class="bsh-btn aug-rr big" data-a="reroll" data-v="">${hudIconHtml('swap', 13, '#7ec8ff')}<span>${esc(t('aug.reroll'))} [R] · ${offer.rerolls}</span></button>`
      : '';
    const laterBtn = `<button class="bsh-btn aug-later" data-a="later">${hudIconHtml('close', 12, '#8fa0c4')}<span>DECIDE LATER [ESC]</span></button>`;
    const ownedRow = owned.length
      ? `<div class="aug-own"><span class="aug-own-lb">INSTALLED:</span>${owned.map((id) => AUGMENTS[id] ? `<span class="aug-own-ic" title="${esc(AUGMENTS[id].name)}">${augmentIconHtml(id, 26)}</span>` : '').join('')}</div>`
      : '';
    modal.innerHTML = `<div class="aug-box"><div class="aug-t">${hudIconHtml('sparkle', 20, '#ffd23f')}<span>${esc(t('aug.title', { lv: offer.level }))}</span></div><div class="aug-s">${esc(t('aug.sub'))} (${esc(QUIPS[offer.level] || '')})</div><div class="aug-cards">${cards}</div><div class="aug-f">${global}${laterBtn}</div>${ownedRow}</div>`;
  }

  function parseOffer(me) {
    if (me.augmentOffer && Array.isArray(me.augmentOffer.choices)) return me.augmentOffer;
    const raw = me.augmentOfferJson || ''; if (raw !== lastJson) { lastJson = raw; ownedCache._o = null; if (raw) { try { ownedCache._o = JSON.parse(raw); } catch (_) { /* bad json */ } } }
    return ownedCache._o && Array.isArray(ownedCache._o.choices) ? ownedCache._o : null;
  }
  function parseOwned(me) {
    if (Array.isArray(me.augments)) return me.augments;
    const csv = me.augmentsCsv || ''; if (csv !== lastCsv) { lastCsv = csv; ownedCache._a = csv ? csv.split(',') : []; } return ownedCache._a || [];
  }
  return {
    update(me, ctx) {
      if (disposed) return;
      const o = me ? parseOffer(me) : null;
      if (!o || !o.choices.length) {
        offer = null; canShow = false; shownLv = 0; dismissedLv = 0; lastLevel = 0; lastSafe = false;
        if (shown) close(true);
        pill.hidden = true;
        return;
      }
      offer = o; owned = parseOwned(me);
      const isDead = !!me.dead;
      const atFountain = !isDead && !!(ctx && ctx.canShop);
      const safe = isDead || atFountain;
      const phase = (ctx && ctx.phase) || '';
      lastSafe = safe;
      lastPhase = phase;

      if (lastLevel !== o.level) {
        lastLevel = o.level;
        dismissedLv = 0;
        toast(`[AUGMENT] Augment Lv ${o.level} ready - open at allied fountain or on death`, '#ffd23f', 2400);
      }
      if (shownLv && shownLv !== o.level && !safe) { canShow = false; shownLv = 0; }
      if (!safe && !isDead && canShow) {
        // Player walked/teleported out of allied fountain while alive: close modal so combat inputs are never blocked.
        canShow = false;
      }
      if (isDead && phase === 'playing' && dismissedLv !== o.level) {
        canShow = true;
        shownLv = o.level;
      }
      if (canShow && phase === 'playing') {
        if (!shown) { shown = true; sig = ''; }
        modal.hidden = false; render();
      } else if (shown) {
        close(false);
      }
      const showPill = !shown && phase === 'playing';
      if (pill.hidden === showPill) pill.hidden = !showPill;
      if (showPill) {
        pill.classList.toggle('at-fountain', safe);
        pill.classList.toggle('in-lane', !safe);
        const txt = safe
          ? `Augment Lv ${o.level} ready - Click to choose`
          : `Augment Lv ${o.level} ready - Base (B) or death`;
        if (pill._t !== txt) {
          pill._t = txt;
          pill.innerHTML = `${hudIconHtml('sparkle', 13, '#1b1300')}<span>${esc(txt)}</span>`;
        }
      }
    },
    isOpen: () => shown,
    dispose() { disposed = true; offLang(); window.removeEventListener('keydown', onKey, true); pill.remove(); modal.remove(); },
  };
}
