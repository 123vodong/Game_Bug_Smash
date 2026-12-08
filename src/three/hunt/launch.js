// Entry for the 3D SP campaign & Endless Waves mode. launchHunt({levelIndex, endless?, canvas?, onExit}) -> Promise<{stop(), view, sim}>.
// Author: Duke Nguyen (duc.nguyen@onethesis.com)
// Persistence mirrors HuntScene._commitWin (stars + dailies + hats, level best, high score, unlock next).
// Hook (coordinator adds to main.js / select.js, NOT here):
//   const { launchHunt } = await import('./three/hunt/launch.js'); launchHunt({ levelIndex, onExit: () => /* back to menu */ });
import { ensureImportMap } from '../vendor/importmap.js';
import { LEVELS, TOTAL_LEVELS } from '../../data/levels.js';
import { SaveManager } from '../../core/SaveManager.js';
import { Progress } from '../../core/Progress.js';
import { AudioManager } from '../../core/AudioManager.js';

function makeCanvas() {
  const c = document.createElement('canvas'); c.id = 'bs3d-hunt';
  c.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;display:block;background:#0b0c0f;touch-action:none;outline:none';
  c.oncontextmenu = (e) => e.preventDefault(); document.body.appendChild(c); return c;
}

export async function launchHunt({ levelIndex, endless = false, waveOffset = 0, canvas, onExit } = {}) {
  ensureImportMap();
  const [{ HuntSim, HUNT_PERKS, HUNT_PERK_IDS }, { createHuntView }] = await Promise.all([import('./sim.js'), import('./view.js')]);
  const own = !canvas; canvas = canvas || makeCanvas();
  const qs = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null;
  const qsEndless = qs ? (qs.get('endless') === '1' || qs.get('endless') === 'true') : false;
  const rawWave = qs ? Number(qs.get('wave')) : NaN;
  const initWaveOffset = Number.isFinite(rawWave) && rawWave >= 1 ? Math.floor(rawWave) - 1 : Math.max(0, waveOffset | 0);
  let idx = levelIndex ?? SaveManager.getUnlockedIndex?.() ?? 0, modeEndless = Boolean(endless || qsEndless), view = null, dead = false;
  let offSim = [];
  const runState = { wavesCleared: 0, perks: {} };
  const flags = { get: (k) => SaveManager.getFlag?.(k), set: (k, v) => SaveManager.setFlag?.(k, v) };
  const touch = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;

  function rollCampaignPerkChoices() {
    const eligible = HUNT_PERK_IDS.filter((id) => (runState.perks[id] || 0) < HUNT_PERKS[id].maxStacks);
    if (!eligible.length) return null;
    for (let i = eligible.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = eligible[i]; eligible[i] = eligible[j]; eligible[j] = tmp;
    }
    return eligible.slice(0, Math.min(3, eligible.length)).map((id) => ({
      ...HUNT_PERKS[id],
      stacks: runState.perks[id] || 0,
      nextStacks: (runState.perks[id] || 0) + 1,
    }));
  }

  function commitWin(sim, r) {
    const lvl = sim.level, prevBest = SaveManager.getLevelBest(lvl.id);
    let res = { prev: 0, best: r.stars, improved: false, missions: [], hats: [] };
    try { res = Progress.campaignClear(lvl.id, r.stars) || res; } catch (e) { console.warn('[Hunt3D] campaignClear failed', e); }
    const beat = SaveManager.setLevelBest(lvl.id, r.score);
    SaveManager.setHighScore(r.score);
    const next = sim.levelIndex + 1;
    SaveManager.setUnlockedIndex(next);
    if (next >= TOTAL_LEVELS) SaveManager.setCampaignCleared();
    runState.wavesCleared++;
    return { stars: r.stars, firstClear: !(res.prev > 0) && !(prevBest > 0), newBest: (!!res.improved && res.prev > 0) || (beat && prevBest > 0), missions: res.missions || [], hats: res.hats || [] };
  }

  function advanceCampaign() {
    const nextIdx = idx + 1;
    if (nextIdx >= TOTAL_LEVELS) {
      runState.wavesCleared = 0; runState.perks = {};
      boot(0, false);
      return;
    }
    if ((idx + 1) % 3 === 0) {
      const choices = rollCampaignPerkChoices();
      if (choices && view && view.openPerkPicker) {
        const worldNum = Math.floor((idx + 1) / 3);
        view.openPerkPicker(idx + 1, choices, (perkId) => {
          runState.perks[perkId] = (runState.perks[perkId] || 0) + 1;
          try { AudioManager.reward(); } catch (_) { /* optional */ }
          boot(nextIdx, false);
        }, { banner: `WORLD ${worldNum} CLEARED · BONUS PERK` });
        return;
      }
    }
    boot(nextIdx, false);
  }

  function boot(i, isEndless = modeEndless, nextWaveOffset = 0) {
    return (async () => {
      for (const f of offSim) { try { f(); } catch (_) { /* ignore */ } }
      offSim = [];
      if (view) view.stop();
      modeEndless = !!isEndless;
      idx = Math.max(0, Math.min(TOTAL_LEVELS - 1, i | 0));
      const sim = new HuntSim({
        levelIndex: idx, flags, touch, endless: modeEndless,
        waveOffset: modeEndless ? Math.max(0, nextWaveOffset | 0) : 0,
        initialPerks: modeEndless ? null : runState.perks,
      });
      const recordHuntWave = (wave) => {
        const w = Math.floor(Number(wave) || 0);
        if (w > 0) { try { SaveManager.maxCareer('huntBestWave', w); } catch (_) { /* ignore */ } }
      };
      if (typeof sim.on === 'function') {
        offSim.push(sim.on('waveClear', (e) => { if (e) recordHuntWave(e.wave); }));
        offSim.push(sim.on('bossDown', (e) => { if (e) recordHuntWave(e.wave); }));
      }
      view = await createHuntView({
        canvas, sim,
        hooks: {
          onWin: (r) => commitWin(sim, r),
          onLose: (r) => {
            if (r && r.endless) {
              SaveManager.setHighScore(r.score);
              const clearedWave = Math.max(
                Math.floor(Number(r.wavesCleared) || 0),
                Math.max(0, Math.floor(Number(r.wave) || 1) - 1),
              );
              if (clearedWave > 0) recordHuntWave(clearedWave);
            }
          },
          retry: () => {
            if (modeEndless) { runState.wavesCleared = 0; runState.perks = {}; boot(0, true, 0); }
            else boot(idx, false, 0);
          },
          next: () => advanceCampaign(),
          again: () => { runState.wavesCleared = 0; runState.perks = {}; boot(0, false, 0); },
          endless: () => { runState.wavesCleared = 0; runState.perks = {}; boot(0, true, 0); },
          campaign: () => { runState.wavesCleared = 0; runState.perks = {}; boot(idx, false, 0); },
          menu: () => { stop(); if (onExit) onExit(); },
        },
      });
      if (dead) { view.stop(); return; }
      view.start(); window.__huntView = view;
    })();
  }
  function stop() {
    if (dead) return;
    dead = true;
    for (const f of offSim) { try { f(); } catch (_) { /* ignore */ } }
    offSim = [];
    if (view) view.stop();
    if (own) canvas.remove();
    window.__huntView = null;
  }
  await boot(idx, modeEndless, initWaveOffset);
  return { stop, get view() { return view; }, get sim() { return view && view.sim; }, levels: LEVELS.length };
}
