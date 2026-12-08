// BUG SMASH: Deadline Hunter — entry point.
// Author: Duke Nguyen (duc.nguyen@onethesis.com)
// Scenes from the old Pac-Man build are kept on disk but UNREGISTERED here.
// Smart 3D default: hardware WebGL2 devices boot into the Three.js 3D renderer
// (bs.renderer='auto'), with automatic Phaser 2D fallback and ?renderer=2d|3d overrides.
import MenuScene from './scenes/MenuScene.js';
import HuntScene from './scenes/HuntScene.js';
import MultiPlayScene from './scenes/MultiPlayScene.js';
import TeamLobbyScene from './scenes/TeamLobbyScene.js';
import TeamModeScene from './scenes/TeamModeScene.js';
import TeamSelectScene from './scenes/TeamSelectScene.js';
import TeamCustomScene from './scenes/TeamCustomScene.js';
import { t } from './core/I18n.js';
import {
  resolveRendererMode,
  THREE_SUPPORTED_SCENES,
  mark3dBootStart,
  mark3dBootHealthy,
  trip3dFallback,
  consumeFallbackToastReason,
} from './core/RendererPref.js';
import { mountPerfHud } from './ui/PerfHud.js';
import { mountVersionBadge } from './ui/VersionBadge.js';

mountPerfHud();
mountVersionBadge();

const FALLBACK_COPY = {
  fallback_no_webgl2: ['renderer.fallback.noWebgl2', 'WebGL2 unavailable - launched Classic 2D mode.'],
  fallback_software: ['renderer.fallback.software', 'Hardware WebGL2 unavailable - launched Classic 2D mode for smooth FPS.'],
  fallback_crashed: ['renderer.fallback.crashed', '3D startup recovered - switched to Classic 2D mode.'],
};

function getFallbackText(reason) {
  const pair = FALLBACK_COPY[reason] || FALLBACK_COPY.fallback_crashed;
  const localized = t(pair[0]);
  return (localized && localized !== pair[0]) ? localized : pair[1];
}

function showFallbackToast(reason) {
  const noticeReason = consumeFallbackToastReason(reason);
  if (!noticeReason || typeof document === 'undefined' || !document.body) return;
  const prev = document.getElementById('bs-fallback-toast');
  if (prev) prev.remove();

  const el = document.createElement('div');
  el.id = 'bs-fallback-toast';
  el.setAttribute('role', 'status');
  el.style.cssText = [
    'position:fixed',
    'top:16px',
    'left:50%',
    'transform:translateX(-50%)',
    'z-index:10000',
    'pointer-events:none',
    'display:flex',
    'align-items:center',
    'gap:10px',
    'max-width:min(540px,92vw)',
    'padding:10px 16px',
    'border-radius:8px',
    'background:rgba(11,18,34,0.94)',
    'border:1px solid #0ac8b9',
    'box-shadow:0 8px 24px rgba(0,0,0,0.48)',
    'color:#e6f1ff',
    'font:600 13px/1.35 Consolas,"Segoe UI",monospace',
    'letter-spacing:0.02em',
    'opacity:1',
    'transition:opacity 0.4s ease',
  ].join(';');

  const tag = document.createElement('span');
  tag.textContent = '2D FALLBACK';
  tag.style.cssText = 'padding:2px 6px;border-radius:4px;background:rgba(255,210,63,0.16);border:1px solid #ffd23f;color:#ffd23f;font-size:11px;flex-shrink:0';

  const msg = document.createElement('span');
  msg.textContent = getFallbackText(noticeReason);

  el.appendChild(tag);
  el.appendChild(msg);
  document.body.appendChild(el);

  setTimeout(() => { el.style.opacity = '0'; }, 4600);
  setTimeout(() => { el.remove(); }, 5050);
}

function cleanupFailed3dDom() {
  if (typeof document === 'undefined') return;
  for (const id of ['bs3d-loading', 'bs3d-canvas', 'bsh-root', 'bsm-root']) {
    const node = document.getElementById(id);
    if (node) node.remove();
  }
  const gameEl = document.getElementById('game');
  if (gameEl) gameEl.style.display = '';
}

const params = new URLSearchParams(window.location.search);
const resolved = resolveRendererMode({ search: window.location.search });
window.__rendererInfo = resolved;
window.__game = null;

const deepScene = params.get('scene');
const use3d = resolved.mode === '3d' && (!deepScene || THREE_SUPPORTED_SCENES.has(deepScene));

let phaserBooted = false;

function bootPhaser2D(qsParams, fallbackReason = null) {
  if (phaserBooted) return window.__game;
  phaserBooted = true;

  const gameEl = document.getElementById('game');
  if (gameEl) gameEl.style.display = '';

  const config = {
    type: Phaser.AUTO,
    parent: 'game',
    width: 1280,
    height: 720,
    backgroundColor: '#1e1e2e',
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
    },
    physics: {
      default: 'arcade',
      arcade: { gravity: { y: 1400 }, debug: false },
    },
    scene: [MenuScene, HuntScene, MultiPlayScene, TeamLobbyScene, TeamCustomScene, TeamSelectScene, TeamModeScene],
  };

  const game = new Phaser.Game(config);
  // Exposed for the playtest harness (tools/playtest) and console debugging.
  window.__game = game;

  const sc = qsParams.get('scene');
  // Custom-room invite link: ?join=<roomId> (or legacy ?room=<roomId>) -> rooms screen auto-join.
  const inviteRoom = qsParams.get('join') || qsParams.get('room') || '';
  if (inviteRoom && /^[A-Za-z0-9_-]{1,40}$/.test(inviteRoom) && !sc) {
    game.events.once('ready', () => {
      game.scene.stop('MenuScene');
      let name = '';
      try { name = window.localStorage && JSON.parse(localStorage.getItem('bugSmashHunter.save.v1') || '{}').playerName || ''; } catch (_) { /* no save */ }
      game.scene.start('TeamCustomScene', { joinCode: inviteRoom, autoJoin: true, name });
    });
  }
  // Story Mode 2.0 (lazy-loaded): ?scene=story -> champion pick; ?scene=story&champ=dev -> floor.
  if (sc === 'story') {
    game.events.once('ready', async () => {
      game.scene.stop('MenuScene');
      try {
        const { launchStory, openStoryPick } = await import('./story2/launch.js');
        if (qsParams.get('champ')) {
          launchStory(game, {
            champ: qsParams.get('champ'),
            name: qsParams.get('name') || 'Intern',
            floor: qsParams.get('floor') || 'f1',
          });
        } else {
          openStoryPick(game);
        }
      } catch (e) {
        console.error('[story] could not start Story Mode 2.0', e);
        game.scene.start('MenuScene');
      }
    });
  }
  if (sc === 'lobby' || sc === 'team' || sc === 'select') {
    game.events.once('ready', () => {
      game.scene.stop('MenuScene');
      if (sc === 'lobby') {
        game.scene.start('TeamLobbyScene');
      } else if (sc === 'select') {
        game.scene.start('TeamSelectScene', {
          offline: qsParams.get('offline') !== '0',
          champ: qsParams.get('champ') || undefined,
          name: qsParams.get('name') || 'Tester',
        });
      } else {
        game.scene.start('TeamModeScene', {
          champ: qsParams.get('champ') || 'pixel',
          name: qsParams.get('name') || 'Tester',
          offline: qsParams.get('offline') === '1',
          sandbox: qsParams.get('offline') === '1' && qsParams.get('sandbox') !== '0',
        });
      }
    });
  }

  showFallbackToast(fallbackReason || resolved.reason);
  return game;
}

if (use3d) {
  mark3dBootStart();
  let fellBack = false;
  const fallbackTo2d = (err) => {
    if (fellBack) return;
    fellBack = true;
    if (err) console.error('[three] 3D boot failed, falling back to 2D:', err);
    trip3dFallback('fallback_crashed');
    window.__rendererInfo = { ...resolved, mode: '2d', reason: 'fallback_crashed' };
    cleanupFailed3dDom();
    bootPhaser2D(params, 'fallback_crashed');
  };

  import('./three/boot.js')
    .then((m) => m.bootThree({
      scene: deepScene,
      params,
      onBootCrash: (reason) => fallbackTo2d(reason),
    }))
    .then((res) => {
      if (fellBack) return;
      if (!res || res.ready === false) {
        fallbackTo2d(res?.error || res?.missing || '3D boot returned not ready');
        return;
      }
      mark3dBootHealthy();
    })
    .catch((e) => fallbackTo2d(e));
} else {
  bootPhaser2D(params, resolved.reason);
}

// Global safety net: when a tab returns from background, Phaser can briefly
// hit null texture frames mid-frame and throw "Cannot read properties of null
// (reading 'cut')". That's a transient state — the very next render frame is
// fine. Swallow these specific errors so they don't lock the game.
window.addEventListener('error', (e) => {
  const msg = e?.error?.message || e?.message || '';
  if (msg.includes("'cut'") || msg.includes('reading \'cut\'')) {
    console.warn('[render] suppressed transient texture error after tab focus');
    e.preventDefault();
    return false;
  }
});
