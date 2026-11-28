import * as T from 'three';
import {
  BatchedRenderer, ParticleSystem, ConstantValue, IntervalValue, ConstantColor,
  SphereEmitter, RenderMode
} from '../assets/skill-presentation/quarks/three.quarks.mjs';
import { getSkillIdentity } from './identity.js';

const assetsByChampion = {
  pixel: 'burst', stack: 'burst', ops: 'burst', tester: 'burst', zero: 'mist',
  model: 'burst', guard: 'burst', cleaner: 'splash', courier: 'burst',
  embedded: 'burst', dev: 'burst', appdev: 'burst', sprint: 'burst',
  cache: 'burst', hr: 'burst', lint: 'burst', barista: 'splash', oncall: 'mist'
};
const waves = new Set(['hit', 'circle', 'objEnd', 'knock', 'blink', 'tp', 'revive']);
const windups = new Set([
  'cast', 'area', 'proj', 'dash', 'shot', 'obj', 'objUpd', 'zone', 'tgt', 'heal', 'buff', 'rewind', 'kit',
  'shadow', 'shadowSwap', 'objCmd', 'turretCmd', 'objEnd', 'tether', 'link', 'revive', 'serve'
]);

export function createAssetFx(scene, champion, textures) {
  const renderer = new BatchedRenderer();
  const rings = new T.Group();
  const systems = [];
  const materialCache = new Map();
  const circle = new T.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
  let last = -Infinity;
  let t = 0;
  let bursts = 0;
  let peakParticles = 0;
  scene.add(renderer, rings);

  function materialFor(name) {
    if (!materialCache.has(name)) materialCache.set(name, new T.MeshBasicMaterial({
      map: textures.get(name), transparent: true, depthWrite: false,
      blending: name === 'mist' ? T.NormalBlending : T.AdditiveBlending,
      toneMapped: false
    }));
    return materialCache.get(name);
  }

  function play(event, slot, actor, target, controls) {
    if (!actor || t - last < .09 || systems.length >= 10) return;
    if (!waves.has(event.k) && !windups.has(event.k)) return;
    if (event.k === 'objEnd' && !event.boom) return;
    const impact = waves.has(event.k);
    const x = (event.k === 'hit' ? target?.x : undefined) ?? event.x ?? event.x1 ?? actor.x;
    const z = (event.k === 'hit' ? target?.y : undefined) ?? event.y ?? event.y1 ?? actor.y;
    if (!Number.isFinite(x) || !Number.isFinite(z)) return;
    const identity = getSkillIdentity(champion, String(slot || '').toLowerCase());
    const color = new T.Color(identity?.primary ?? 0x85e9ef);
    const intensity = controls.size ?? 1;
    const strength = slot === 'r' ? 1.18 : 1;
    const asset = champion === 'embedded' && slot === 'e' ? 'mist' : assetsByChampion[champion];
    const count = Math.round((impact ? 7 : 4) * (controls.density ?? 18) / 18);
    let system;
    if (controls.spray) {
      system = new ParticleSystem({
        duration: .09, looping: false, worldSpace: true,
        shape: new SphereEmitter({ radius: .07, thickness: 1 }),
        startLife: new IntervalValue(.18, .37),
        startSpeed: new IntervalValue(.6 * strength, 2.0 * strength),
        startSize: new IntervalValue(.10 * intensity, .25 * intensity),
        startRotation: new IntervalValue(0, Math.PI * 2),
        startColor: new ConstantColor(new T.Vector4(color.r, color.g, color.b, .72)),
        emissionOverTime: new ConstantValue(0),
        emissionBursts: [{ time: 0, count: new ConstantValue(Math.max(1, count)), cycle: 1, interval: .01, probability: 1 }],
        renderMode: RenderMode.BillBoard, material: materialFor(asset)
      });
      system.emitter.position.set(x / 100, impact ? .55 : .2, z / 100);
      scene.add(system.emitter);
      renderer.addSystem(system);
    }
    let ring;
    if (impact && controls.wave && !['proj', 'tp'].includes(event.k)) {
      ring = new T.Mesh(circle, new T.MeshBasicMaterial({
        map: textures.get('shockwave'), color, transparent: true, opacity: .28,
        blending: T.AdditiveBlending, depthWrite: false, toneMapped: false
      }));
      ring.position.set(x / 100, .045, z / 100);
      rings.add(ring);
    }
    if (system || ring) {
      systems.push({ system, ring, start: t, strength: strength * intensity });
      bursts++;
      last = t;
    }
  }

  function release(effect) {
    effect.system?.emitter.removeFromParent();
    effect.system?.dispose();
    if (effect.ring) {
      rings.remove(effect.ring);
      effect.ring.material.dispose();
    }
  }

  return {
    play,
    update(dt, controls) {
      t += dt;
      renderer.visible = controls.spray;
      rings.visible = controls.wave;
      let particles = 0;
      for (let i = systems.length - 1; i >= 0; i--) {
        const fx = systems[i];
        const age = t - fx.start;
        if (age > .48) {
          release(fx);
          systems.splice(i, 1);
          continue;
        }
        if (fx.ring) {
          const p = Math.min(1, age / .38);
          fx.ring.scale.setScalar((.16 + (1 - (1 - p) ** 3) * .95) * fx.strength);
          fx.ring.material.opacity = .28 * (1 - p);
        }
        particles += fx.system?.particleNum || 0;
      }
      renderer.update(dt);
      peakParticles = Math.max(peakParticles, particles);
    },
    stats: () => ({ bursts, peakParticles }),
    dispose() {
      systems.forEach(release);
      for (const batched of renderer.batches) {
        batched.geometry?.dispose();
        batched.material?.dispose();
      }
      for (const material of materialCache.values()) material.dispose();
      circle.dispose();
      scene.remove(renderer, rings);
    }
  };
}
