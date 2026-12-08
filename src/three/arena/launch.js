// launchArena({canvas?, onExit, params}) -> { source, view, input, hud, dispose() }
// Author: Duke Nguyen (duc.nguyen@onethesis.com)
// Entry for the 3D Personal arena. Hook (to be added by the router owner, e.g. in screens/select.js or main.js):
//   const { launchArena } = await import('./arena/launch.js');  await launchArena({ onExit: () => location.reload(), params });
// params: { name, hat, server (ws url override), q ('low'|'med'|'high') }. Needs window.Colyseus (index.html loads it).
import { ensureImportMap } from '../vendor/importmap.js';
import { SaveManager } from '../../core/SaveManager.js';
import { AudioManager } from '../../core/AudioManager.js';
import { Progress } from '../../core/Progress.js';
import { hatById, isHatUnlocked } from '../../data/cosmetics.js';
import { joinError } from '../../core/Identity.js';
import { t } from '../../core/I18n.js';

const tr = (key, fb) => { const v = t(key); return v && v !== key ? v : fb; };

export async function launchArena({ canvas = null, onExit = null, params = {} } = {}) {
  ensureImportMap();
  try { AudioManager.applySaved?.(); } catch (_) { /* audio optional */ }
  const [{ createArenaSource }, { createArenaView }, { createArenaInput }, { createArenaHud }] = await Promise.all([
    import('./source.js'), import('./view.js'), import('./input.js'), import('./hud.js'),
  ]);
  const own = !canvas;
  if (own) {
    canvas = document.createElement('canvas'); canvas.id = 'arena3d';
    canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;display:block;z-index:1;background:#0a0e16;touch-action:none';
    document.body.appendChild(canvas);
  }
  const pGet = (k) => (params && typeof params.get === 'function' ? params.get(k) : params?.[k]);
  const pName = pGet('name'), pHat = pGet('hat'), pServer = pGet('server'), pQ = pGet('q');
  const name = (pName || SaveManager.getPlayerName?.() || `Guest-${1000 + Math.floor(Math.random() * 9000)}`).slice(0, 16);
  let hat = pHat != null ? pHat : (SaveManager.getHat?.() || '');
  if (hat && !isHatUnlocked(hatById(hat), SaveManager.getCareer?.() || {})) hat = '';
  const source = createArenaSource({ name, hat, url: pServer || '' });
  const view = createArenaView({ canvas, source, quality: pQ || undefined });
  const applySettings = (s) => {
    try { view.setReducedMotion?.(!!(s && s.reducedMotion)); } catch (_) { /* ignore */ }
  };
  try { applySettings(SaveManager.getSettings?.()); } catch (_) { /* ignore */ }
  let bgmState = 'skirmish', bgmStarted = false, lastBrokenMuffle = false;
  const startArenaBgm = () => {
    if (disposed || bgmStarted) return;
    bgmStarted = true;
    try { AudioManager.music?.start?.(bgmState); } catch (_) { /* audio optional */ }
  };
  let hud = null, raf = 0, disposed = false, lastT = performance.now(), joined = false, recorded = false;
  const offs = [
    source.on('welcome', () => { joined = true; startArenaBgm(); }),
    source.on('kill', (m) => {
      try { Progress.add('bugsSmashed', 1, { daily: 'bugsSmashed' }); } catch (_) { /* ignore */ }
      const combo = Math.max(0, Math.floor(Number(m && m.combo) || 0));
      if (combo > 0) {
        try { SaveManager.maxCareer('bestCombo', combo); } catch (_) { /* ignore */ }
      }
    }),
  ];
  const offSettings = SaveManager.onSettingsChange?.((s) => applySettings(s));
  if (typeof offSettings === 'function') offs.push(offSettings);
  startArenaBgm();
  function recordSession() {
    if (recorded || !joined) return;
    recorded = true;
    try { Progress.add('mpGames', 1, { daily: 'mpGames' }); } catch (_) { /* ignore */ }
  }
  const input = createArenaInput({
    canvas, source, view, hudRoot: document.body,
    onMenu: () => hud && hud.showModal(
      tr('arena.breakRoom', 'Break room'),
      'Clock out and leave the arena?',
      [
        { label: tr('arena.keepSmashing', 'KEEP SMASHING'), fn: () => hud.closeModal() },
        { label: tr('arena.clockOut', 'CLOCK OUT'), fn: () => { hud.closeModal(); exit(); } },
      ],
    ),
    onChatFocus: () => hud && hud.openChat(),
  });
  hud = createArenaHud({ source, view, input, root: document.body, onExit: () => exit() });

  let exiting = false;
  function exit() {
    if (exiting) return;
    exiting = true;
    recordSession();
    dispose();
    if (onExit) onExit();
    else location.href = location.pathname + '?scene=menu&renderer=3d';
  }
  const onResize = () => view.resize();
  window.addEventListener('resize', onResize);
  function loop(t) {
    if (disposed) return;
    raf = requestAnimationFrame(loop);
    if (document.hidden) { lastT = t; return; }
    const dt = Math.min(0.1, (t - lastT) / 1000); lastT = t;
    try {
      input.update(dt);
      view.update(dt, t);
      hud.update(dt, t);
      const nextBgm = (view.boss && view.boss.alive) ? 'boss' : 'skirmish';
      if (nextBgm !== bgmState) {
        bgmState = nextBgm;
        try { AudioManager.music?.setState?.(nextBgm); } catch (_) { /* audio optional */ }
      }
      const st = source.state();
      const brokenNow = !!(st && st.me && st.me.broken);
      if (brokenNow !== lastBrokenMuffle) {
        lastBrokenMuffle = brokenNow;
        try { AudioManager.music?.setDeadMuffle?.(brokenNow); } catch (_) { /* audio optional */ }
      }
    } catch (e) { console.error('[arena] frame', e); }
  }
  raf = requestAnimationFrame(loop);

  const api = { source, view, input, hud, dispose, canvas };
  window.__arena = api;

  async function join() {
    try { await source.connect(); } catch (e) {
      if (disposed) return;
      console.warn('[arena] join failed:', e && e.message || e);
      if (joinError(e).code === 'DUP_TAB') {
        hud.showModal('Already playing in another tab', 'This player is already in the arena in another tab or window.', [
          { label: 'PLAY HERE', fn: async () => { const { takeover } = await import('../../core/Identity.js'); await takeover(); setTimeout(() => { hud.closeModal(); join(); }, 400); } },
          { label: 'MENU', fn: () => { hud.closeModal(); exit(); } }]);
      } else {
        hud.showModal('Could not join the arena', String(e && e.message || e), [{ label: 'RETRY', fn: () => { hud.closeModal(); join(); } }, { label: 'MENU', fn: () => { hud.closeModal(); exit(); } }]);
      }
    }
  }
  function dispose() {
    if (disposed) return; disposed = true; recordSession(); cancelAnimationFrame(raf); window.removeEventListener('resize', onResize);
    offs.forEach((f) => { try { f(); } catch (_) { /* ignore */ } });
    try { AudioManager.music?.setDeadMuffle?.(false); AudioManager.music?.stop?.(); } catch (_) { /* audio optional */ }
    try { input.dispose(); hud.dispose(); source.dispose(); view.dispose(); } catch (e) { console.error(e); }
    if (own) canvas.remove();
    if (window.__arena === api) window.__arena = null;
  }
  join();
  return api;
}
