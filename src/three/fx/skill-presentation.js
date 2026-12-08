import { Group } from 'three';
import { CHAMPIONS } from '../../../shared/moba/champions.js';
import { loadSkillTextures } from '../assets/skill-assets.js';
import { createSignatureLayers } from './signature-layers.js';
import { createAssetFx } from './texture-bursts.js';

const slots = new Set(['q', 'w', 'e', 'r']);
const motions = { core: true, spray: true, wave: true, tell: false, flash: true, density: 13, size: 1.08 };
const precision = new Set(['hit', 'cc', 'blink', 'tp', 'rewind', 'shadow', 'obj', 'objEnd', 'knock']);
const objectEvents = new Set(['obj', 'shadow', 'tether', 'link', 'echo', 'timebox', 'pkg']);

export function createSkillPresentation(scene, source, opts = {}) {
  const isUpgraded = typeof opts.isUpgraded === 'function' ? opts.isUpgraded : null;
  const root = new Group();
  root.name = 'skill-presentation';
  scene.add(root);
  const effects = new Map();
  const seen = new Map();
  const recent = new Map();
  const triggered = new Set();
  let textures, ticking = 0, disposed = false, total = 0;
  loadSkillTextures().then(value => { if (!disposed) textures = value; })
    .catch(error => console.warn('[skill-presentation] texture fallback', error));

  function play(actor, slot, event, target) {
    if (!CHAMPIONS[actor?.champ] || !slots.has(slot)) return false;
    if (isUpgraded && isUpgraded(actor.champ, slot)) return false;
    if (actor.id !== source.localId && [...effects.values()].reduce((sum, layer) => sum + layer.shapes.count, 0) >= 14) return false;
    const previous = recent.get(actor.id);
    const x = event.x ?? event.x1 ?? actor.x;
    const y = event.y ?? event.y1 ?? actor.y;
    if (previous && previous.slot === slot && ticking - previous.at < .11 &&
        (event.k === 'cast' || (Math.hypot(x - previous.x, y - previous.y) < 24 &&
          !objectEvents.has(event.k) && !precision.has(event.k)))) return false;
    let layer = effects.get(actor.champ);
    if (!layer) {
      layer = { shapes: createSignatureLayers(root, actor.champ, { compact: true }) };
      effects.set(actor.champ, layer);
    }
    if (textures && !layer.texture) layer.texture = createAssetFx(root, actor.champ, textures);
    const activated = layer.shapes.trigger({ ...event, slot }, slot, actor, target);
    if (!activated) return false;
    // Small textured accents use the existing asset pack, with the silhouette handled by the dedicated layer.
    if (!(event.inner > 0) && (actor.champ !== 'zero' || !['q', 'w'].includes(slot))) {
      layer.texture?.play(event, slot, actor, target, motions);
    }
    recent.set(actor.id, { slot, at: ticking, x, y });
    triggered.add(actor.champ + ':' + slot);
    total++;
    return true;
  }

  return {
    event(event) {
      const casterId = event?.sid || event?.casterId;
      if (!casterId || event.turretCommand === 'r') return;
      const state = source.state();
      const actor = state?.champions?.get(casterId);
      if (!actor) return;
      const previous = recent.get(casterId);
      const slot = slots.has(event.slot) ? event.slot : slots.has(actor.action) &&
        (objectEvents.has(event.k) || precision.has(event.k)) ? actor.action :
        precision.has(event.k) && previous && ticking - previous.at < .72 ? previous.slot : '';
      if (!slot) return;
      if (event.k === 'hit' && !event.slot) return;
      const target = state.champions.get(event.id ?? event.t) || state.units?.get(event.id ?? event.t);
      play(actor, slot, event, target);
    },
    record(champion, slot) { triggered.add(champion + ':' + slot); },
    update(dt) {
      ticking += dt;
      const champions = source.state()?.champions;
      champions?.forEach((actor, key) => {
        const id = actor.id ?? key;
        const seq = actor.action_seq || 0;
        if (seen.get(id) === seq) return;
        const present = seen.has(id);
        seen.set(id, seq);
        if (!present || !slots.has(actor.action) || (actor.champ === 'embedded' && actor.action === 'r')) return;
        play(actor, actor.action, { k: 'cast', x: actor.x, y: actor.y });
      });
      for (const layer of effects.values()) {
        layer.shapes.update(dt, motions);
        layer.texture?.update(dt, motions);
      }
    },
    stats() {
      return { active: [...effects.values()].reduce((sum, layer) => sum + layer.shapes.count, 0), total, skills: [...triggered] };
    },
    dispose() {
      disposed = true;
      for (const layer of effects.values()) {
        layer.shapes.dispose();
        layer.texture?.dispose();
      }
      scene.remove(root);
    }
  };
}
