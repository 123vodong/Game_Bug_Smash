// SettingsPanel — volume, mute, screen shake, flashes, Team FX quality, Renderer mode,
// "replay tutorials", a controls card per mode, and About/credits. Opens from the menu
// (SETTINGS / about link) and can be opened from any scene (e.g. a pause card):
//
//   import { SettingsPanel } from '../ui/SettingsPanel.js';
//   SettingsPanel.open(this, { tab: 'controls', onClose: () => … });   // tab: settings|controls|about
//
// Everything persists immediately (SaveManager settings / `muted` / bugsmash.team.fx / bs.renderer).
// Author: Duke Nguyen (duc.nguyen@onethesis.com)
import { SaveManager } from '../core/SaveManager.js';
import { AudioManager } from '../core/AudioManager.js';
import { fxPrefsChanged } from '../core/FxPrefs.js';
import {
  getRendererPref,
  setRendererPref,
  probeWebGL2Capability,
  buildRendererSwitchUrl,
} from '../core/RendererPref.js';
import { getLang, setLang, t } from '../core/I18n.js';
import { Modal, NEON, FONT_HEAD, FONT_MONO, label, toggle, slider, segmented, button, tabs, toast } from './panelKit.js';

const isTouch = () => (('ontouchstart' in window) || (navigator.maxTouchPoints > 0));

function tr(key, fallback, vars = null) {
  const s = t(key, vars);
  if (s && s !== key) return s;
  let out = fallback;
  if (vars && typeof vars === 'object') {
    for (const [k, v] of Object.entries(vars)) out = out.replaceAll(`{${k}}`, String(v));
  }
  return out;
}

// Controls per mode (kept in sync with each scene's own hint line).
const CONTROLS = {
  campaign: {
    title: '🎯 CAMPAIGN',
    keys: [
      ['Mouse', 'your stickman follows the cursor'],
      ['HOLD click', 'smash (one click is a code review, not a fix)'],
      ['P', 'pause'], ['H', 'skill guide'], ['M', 'mute'], ['ESC', 'back to menu'],
    ],
    touch: [['Drag', 'move'], ['Hold finger', 'smash'], ['⏸', 'pause']],
  },
  arena: {
    title: '🌐 PERSONAL (online)',
    keys: [
      ['Click / arrows', 'move'], ['SPACE / click bug', 'smash'],
      ['Q', 'dash'], ['W', 'shield'], ['E', 'jump'], ['R', 'ultimate'],
      ['ENTER', 'chat'], ['M', 'mute'], ['ESC', 'clock out'],
    ],
    touch: [['Left thumb', 'joystick'], ['Tap a bug', 'smash'], ['Buttons', 'skills (bottom-right)'], ['☰', 'break room']],
  },
  team: {
    title: '⚔️ TEAM 5v5 (Office Siege)',
    keys: [
      ['Right/left-click', 'move · click enemy = attack'], ['Q W E R', 'skills at cursor'],
      ['D F', 'summoner spells'], ['SPACE', 'attack nearest'], ['B', 'recall'],
      ['P', 'shop'], ['C', 'info'], ['TAB', 'scores'], ['Ctrl+6', 'mastery emote'],
    ],
    touch: [['Joystick', 'move'], ['⚔', 'attack'], ['Skill / D F', 'auto-aim'], ['🏠 🛒 ℹ', 'recall · shop · info']],
  },
};

const CREDITS = [
  'BUG SMASH — Save the Deadline',
  '',
  'A tiny office comedy about fixing bugs before Friday.',
  'Game design, code & art direction: the Bug Smash team',
  'Built with Phaser 3, Colyseus and WebAudio (every sound is synthesized).',
  'Stickmen animated with love and too much coffee.',
  '',
  'No bugs were harmed. Most of them were features.',
];

export const SettingsPanel = {
  /** Open the panel. Returns the Modal. */
  open(scene, { tab = 'settings', onClose } = {}) {
    let activeTab = tab;
    const m = new Modal(scene, { w: 960, h: 660, title: t('set.title'), accent: NEON.teal, onClose });
    const content = scene.add.container(0, 0);
    m.body.add(content);
    const renderTab = (id) => {
      activeTab = id;
      content.removeAll(true);
      if (id === 'settings') buildSettings(scene, content, m, () => {
        m.titleTxt?.setText(t('set.title'));
        buildTabs(activeTab); // tabs() re-renders the active tab itself
      });
      else if (id === 'controls') buildControls(scene, content, m);
      else buildAbout(scene, content, m);
      m.pin();
    };
    const buildTabs = (cur) => {
      activeTab = cur;
      const prev = m.body.list.filter((o) => o !== content);
      for (const o of prev) o.destroy();
      tabs(scene, m.body, -m.h / 2 + 84, [
        { id: 'settings', text: t('set.tab.settings') },
        { id: 'controls', text: t('set.tab.controls') },
        { id: 'about', text: t('set.tab.about') },
      ], cur, renderTab, NEON.teal);
    };
    buildTabs(activeTab);
    return m;
  },
};

function buildSettings(scene, c, m, onLangRefresh) {
  const s = SaveManager.getSettings();
  const colW = 800;
  const clampVol = (v, fb) => {
    const n = Number(v);
    return Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : fb;
  };
  const addBusSlider = (lx, sx, rowY, title, bus, key, val, fb, previewBus) => {
    c.add(label(scene, lx, rowY, title, { fontSize: 15 }).setOrigin(0, 0.5));
    c.add(slider(scene, sx, rowY, 190, clampVol(val, fb), (v, final) => {
      AudioManager.setBusVolume(bus, v);
      if (final) {
        SaveManager.setSettings({ [key]: v });
        AudioManager.volumePreview(previewBus);
      }
    }));
  };

  let y = -186;
  // 2x2 audio bus mixer: Master, SFX, Music, Announcer
  addBusSlider(-colW / 2, -175, y, t('set.volume'), 'master', 'volume', s.volume, 0.8, 'sfx');
  addBusSlider(20, 235, y, 'SFX', 'sfx', 'sfxVolume', s.sfxVolume, 1.0, 'sfx');
  y += 48;
  addBusSlider(-colW / 2, -175, y, 'Music', 'music', 'musicVolume', s.musicVolume, 0.55, 'music');
  addBusSlider(20, 235, y, 'Announcer', 'announcer', 'announcerVolume', s.announcerVolume, 0.9, 'announcer');
  y += 50;
  const mute = toggle(scene, 0, y, colW, t('set.sound'), !SaveManager.isMuted(), (on) => {
    SaveManager.setMuted(!on); AudioManager.setMuted(!on);
    if (on) AudioManager.volumePreview();
  }, { sub: t('set.soundSub') });
  c.add(mute);
  y += 50;
  c.add(toggle(scene, 0, y, colW, t('set.shake'), s.shake, (on) => {
    SaveManager.setSettings({ shake: on }); fxPrefsChanged();
    if (on) scene.cameras.main.shake(160, 0.006);
  }, { sub: t('set.shakeSub') }));
  y += 50;
  c.add(toggle(scene, 0, y, colW, t('set.flashes'), s.flashes, (on) => {
    SaveManager.setSettings({ flashes: on }); fxPrefsChanged();
  }, { sub: t('set.flashesSub') }));
  y += 52;
  c.add(label(scene, -colW / 2, y - 9, t('set.fx'), { fontSize: 18 }).setOrigin(0, 0.5));
  c.add(label(scene, -colW / 2, y + 13, t('set.fxSub'), { fontSize: 12, color: '#8fa8b8' }).setOrigin(0, 0.5));
  c.add(segmented(scene, colW / 2 - 165, y, 104, 36, [
    { id: 'auto', text: 'AUTO' }, { id: 'high', text: 'HIGH' }, { id: 'low', text: 'LOW' },
  ], SaveManager.getTeamFx(), (id) => SaveManager.setTeamFx(id), NEON.teal));
  y += 54;
  c.add(label(scene, -colW / 2, y - 9, tr('set.renderer', 'Renderer'), { fontSize: 18 }).setOrigin(0, 0.5));
  c.add(label(scene, -colW / 2, y + 13, tr('set.rendererSub', 'Auto uses 3D on WebGL2 devices; 2D for older GPUs'), { fontSize: 12, color: '#8fa8b8' }).setOrigin(0, 0.5));
  const modeLabels = {
    auto: tr('set.renderer.auto', 'AUTO (3D)'),
    '3d': tr('set.renderer.3d', '3D'),
    '2d': tr('set.renderer.2d', '2D'),
  };
  c.add(segmented(scene, colW / 2 - 170, y, 108, 36, [
    { id: 'auto', text: modeLabels.auto },
    { id: '3d', text: modeLabels['3d'] },
    { id: '2d', text: modeLabels['2d'] },
  ], getRendererPref(), (id) => {
    const saved = setRendererPref(id);
    const modeText = modeLabels[saved] || saved.toUpperCase();
    const shouldReload3d = saved === '3d' || (saved === 'auto' && probeWebGL2Capability().supported);
    if (shouldReload3d) {
      toast(scene, tr('set.renderer.reloadToast', 'Switching to {mode} renderer... reloading', { mode: modeText }), '#00d9ff');
      const nextUrl = buildRendererSwitchUrl(saved);
      setTimeout(() => { window.location.assign(nextUrl); }, 650);
    } else {
      toast(scene, tr('set.renderer.savedToast', 'Renderer preference saved: {mode}', { mode: modeText }), '#7ed957');
    }
  }, NEON.cyan));
  y += 54;
  c.add(label(scene, -colW / 2, y - 9, t('set.lang'), { fontSize: 18 }).setOrigin(0, 0.5));
  c.add(label(scene, -colW / 2, y + 13, t('set.langSub'), { fontSize: 12, color: '#8fa8b8' }).setOrigin(0, 0.5));
  c.add(segmented(scene, colW / 2 - 110, y, 104, 36, [
    { id: 'en', text: 'ENGLISH' }, { id: 'vi', text: 'TIẾNG VIỆT' },
  ], getLang(), (id) => {
    setLang(id);
    AudioManager.uiClick?.();
    onLangRefresh?.();
  }, NEON.cyan));
  y += 58;
  c.add(button(scene, -colW / 2 + 150, y, 300, 44, t('set.replay'), {
    color: NEON.yellow, fontSize: 15,
    onClick: () => {
      SaveManager.clearFlags();
      toast(scene, t('set.replayToast'), '#ffd23f');
    },
  }));
  c.add(label(scene, -colW / 2 + 320, y, t('set.replaySub'), { fontSize: 13, color: '#8fa8b8' }).setOrigin(0, 0.5));
}

function buildControls(scene, c) {
  const touch = isTouch();
  const cols = ['campaign', 'arena', 'team'];
  const colW = 290;
  cols.forEach((id, i) => {
    const def = CONTROLS[id];
    const x = -colW - 10 + i * (colW + 10);
    const g = scene.add.graphics();
    g.fillStyle(0x0d1626, 1);
    g.fillRoundedRect(x - colW / 2, -160, colW, 400, 12);
    g.lineStyle(1, NEON.teal, 0.5);
    g.strokeRoundedRect(x - colW / 2, -160, colW, 400, 12);
    c.add(g);
    c.add(scene.add.text(x, -138, def.title, {
      fontFamily: FONT_HEAD, fontSize: 15, color: '#ffd23f', stroke: '#000', strokeThickness: 3,
    }).setOrigin(0.5));
    // Touch devices see their touch controls first, then the keyboard list.
    const rows = touch ? [...def.touch, ['—', ''], ...def.keys] : def.keys;
    const keyW = 118;
    let y = -116;
    for (const [k, v] of rows) {
      if (y > 222) break;
      if (k === '—') { c.add(label(scene, x, y + 6, '— keyboard —', { fontSize: 12, color: '#5a7a90' }).setOrigin(0.5, 0)); y += 26; continue; }
      const kt = label(scene, x - colW / 2 + 14, y, k, {
        fontSize: 13, color: '#00d9ff', fontFamily: FONT_HEAD, wordWrap: { width: keyW - 8 },
      });
      const vt = label(scene, x - colW / 2 + 14 + keyW, y + 1, v, {
        fontSize: 13, color: '#dfe8f0', wordWrap: { width: colW - keyW - 26, useAdvancedWrap: true },
      });
      c.add([kt, vt]);
      y += Math.max(kt.height, vt.height) + 10;
    }
  });
}

function buildAbout(scene, c) {
  c.add(scene.add.text(0, -150, '🐞', { fontSize: 54 }).setOrigin(0.5));
  CREDITS.forEach((line, i) => {
    c.add(label(scene, 0, -92 + i * 28, line, {
      fontSize: i === 0 ? 22 : 16, fontFamily: i === 0 ? FONT_HEAD : FONT_MONO,
      color: i === 0 ? '#39ff14' : '#dfe8f0', align: 'center',
    }).setOrigin(0.5));
  });
  c.add(label(scene, 0, 170, 'Tip: your settings, career and hats live in this browser.', {
    fontSize: 13, color: '#8fa8b8',
  }).setOrigin(0.5));
}
