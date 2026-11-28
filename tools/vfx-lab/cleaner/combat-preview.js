import { Group, MathUtils } from 'three';
import * as THREE from 'three';
import { CHAMPIONS, resolveSkill } from '../../../shared/moba/champions.js';
import { OfflineSim } from '../../../src/entities/moba/OfflineSim.js';
import { makeWorld } from '../../../src/entities/moba/world.js';
import { createUnits } from '../../../src/three/units/index.js';
import { createFx } from '../../../src/three/fx/router.js';
import { createPromptFx } from './prompt-fx.js';
import { createAssetFx, createSparringView } from './downloaded-vfx.js';

const CENTER = { x: 700, y: 470 };
export const COMBAT_CENTER = { x: CENTER.x / 100, z: CENTER.y / 100 };
const TARGETED = new Set(['target', 'swap', 'deliver', 'link', 'tether']);
const SUPPORT = new Set(['swap', 'deliver', 'link', 'tether', 'allies']);

class LabSim extends OfflineSim {
  _hiddenFrom() { return false; }
}

export function createCombatPreview(scene, camera, models, champion, hideLocal = false, viewport = null) {
  const root = new Group();
  scene.add(root);
  const world = makeWorld({ id: 'lab', w: 1400, h: 940,
    fountain: { blue: { x: -2000, y: -2000 }, red: { x: 3000, y: 3000 } } });
  const listeners = new Map();
  const def = CHAMPIONS[champion];
  let sim, fx, fxRoot, promptFx, me, allies, foes, slot, form, clock, queue, nextWalk, result, firedAt, baseline, observed;
  let actionAt, lastAction, moving, yaw;
  let extraFx = false, controls = {}, assetFx, sparring;
  const labels = new Map();
  const labelRoot = viewport && document.createElement('div');
  if (labelRoot) {
    labelRoot.className = 'combat-labels';
    labelRoot.setAttribute('aria-hidden', 'true');
    viewport.append(labelRoot);
  }
  const projected = new THREE.Vector3();
  const source = {
    localId: 'me',
    state: () => sim.state,
    srvNow: () => sim.t,
    on(type, fn) {
      listeners.set(type, fn);
      return () => listeners.delete(type);
    }
  };
  const units = createUnits({ scene: root, source, models, hideLocal, showIcons: false,
    hideActor: id => id === 'enemy' && Boolean(models.lab?.sparring)
  });
  if (models.lab?.sparring) sparring = createSparringView(root, models.lab.sparring);
  function handle(type, event) {
    if (type === 'atk') {
      for (const hit of event) {
        units.attack(hit.f, hit.t);
        if (hit.f === 'enemy') sparring?.attack();
      }
    }
    listeners.get(type)?.(event);
    if (type !== 'fx') return;
    if (event.k === 'hit' && event.id) {
      units.flash(event.id);
      if (event.id === 'enemy') sparring?.hit();
    }
    if (!event.sid || event.sid === 'me' || sim._ent(event.sid)?._owner === 'me') {
      const target = sim._ent(event.id ?? event.t);
      assetFx?.play(event, event.slot || slot, me, target, controls);
      if (extraFx) promptFx?.trigger(event, slot, me, target);
    }
  }

  function positionLabels() {
    if (!labelRoot) return;
    const { clientWidth: width, clientHeight: height } = viewport;
    const seen = new Set();
    const points = [];
    function place(id, entity, label, role, y) {
      projected.set(entity.x / 100, y, entity.y / 100).project(camera);
      if (Math.abs(projected.x) > 1 || Math.abs(projected.y) > 1) return;
      let node = labels.get(id);
      if (!node) {
        node = document.createElement('span');
        node.className = role;
        labels.set(id, node);
        labelRoot.append(node);
      }
      if (node.textContent !== label) node.textContent = label;
      const x = MathUtils.clamp((projected.x + 1) * width / 2, 42, width - 42);
      let top = (1 - projected.y) * height / 2;
      for (const point of points) {
        if (Math.abs(point.x - x) < 85 && Math.abs(point.top - top) < 23) top = point.top - 23;
      }
      top = Math.max(22, top);
      node.style.left = x + 'px';
      node.style.top = top + 'px';
      points.push({ x, top });
      seen.add(id);
    }
    if (!me.dead) place(me.id, me, def.name, 'player', 1.92);
    for (const ally of allies) if (!ally.dead) place(ally.id, ally, 'Đồng minh', 'ally', 1.92);
    for (const foe of foes) if (!foe.dead) place(foe.id, foe, 'Địch', 'enemy', 1.92);
    for (const [i, turret] of sim._objs.filter(o => o.kind === 'turret').entries()) {
      place(turret.oid, turret, 'Trụ ' + (i + 1), 'prop', 1.25);
    }
    for (const [id, node] of labels) if (!seen.has(id)) { node.remove(); labels.delete(id); }
  }

  function add(id, team, champ, x, y) {
    const unit = id === 'me' ? sim.state.champions.get(id) : sim._addChamp(id, team, champ, id, false);
    Object.assign(unit, { x, y, level: 9, ranks: { q: 3, w: 2, e: 2, r: 1 } });
    sim._recalc(unit, true);
    return unit;
  }

  function cast(key, victim, override = {}) {
    const s = resolveSkill(def, key, me._stance);
    const isFriendly = s.targets === 'ally' || SUPPORT.has(s.type);
    const target = victim || (isFriendly ? allies[0] : foes[0]);
    const args = { slot: key, x: target.x, y: target.y, ...override };
    if (TARGETED.has(s.type) || s.targets) args.id = target.id;
    // Drag input uses perpendicular endpoints, with the enemy route crossing between them.
    if (s.input === 'drag' && !Number.isFinite(args.x2)) {
      const reach = s.range || 560;
      args.x = MathUtils.lerp(me.x, args.x, .68);
      args.y = MathUtils.lerp(me.y, args.y, .68) - Math.min(125, reach * .23);
      args.x2 = args.x + 55;
      args.y2 = args.y + 250;
    }
    if (Math.hypot(args.x - me.x, args.y - me.y) > 5) yaw = Math.atan2(args.x - me.x, args.y - me.y);
    sim.receive('cast', args);
  }

  function at(seconds, fn) { queue.push({ seconds, fn }); }
  function main(key, victim, args) {
    firedAt = clock;
    baseline = new Map(foes.map(e => [e.id, e.hp]));
    const before = me.action_seq;
    cast(key, victim, args);
    observed = me.action_seq !== before;
    if (observed) assetFx?.play({ k: 'cast' }, key, me, victim, controls);
    result = observed ? 'Đã tung chiêu' : 'Chờ điều kiện';
  }

  function prepare() {
    const ally = allies[0], enemy = foes[0];
    let fire = .85;
    if (slot === 'idle') return 6;
    if (slot === 'aa') {
      at(.72, () => { firedAt = clock; result = 'Đánh thường'; sim.receive('order', { type: 'attack', id: enemy.id }); });
      return 4;
    }
    if (def.kit?.res && champion === 'model') {
      const { key, max } = def.kit.res;
      me._res[key] = max;
    }
    if (champion === 'appdev' && slot === 'e') me._res.ammo = 2;
    if ((champion === 'pixel' && slot === 'e') || (champion === 'oncall' && slot === 'r')) fire = 3.35;
    if (champion === 'embedded') {
      const spots = [{ x: 735, y: 330 }, { x: 725, y: 625 }, { x: 925, y: 430 }];
      spots.forEach((spot, i) => at(.45 + i * .48, () => cast('q', enemy, spot)));
      if (slot === 'q') {
        at(1.55, () => { result = 'Ba trụ đã vào sân'; });
        return 6;
      }
      fire = 2.15;
    }
    if (champion === 'zero' && ['w', 'e'].includes(slot)) {
      at(.48, () => cast('q', enemy, { x: 790, y: 325 }));
      fire = 1.4;
    }
    if (champion === 'zero' && slot === 'r') {
      at(.48, () => cast('q', enemy, { x: 790, y: 325 }));
      at(1.08, () => cast('e'));
      fire = 1.65;
    }
    if (champion === 'stack' && ['w', 'e'].includes(slot)) {
      const a = { x: 640, y: 405 }, b = { x: 895, y: 575 };
      at(.35, () => cast('e', null, a));
      at(.85, () => cast('e', null, b));
      if (slot === 'w') at(1.15, () => main('w'));
      at(1.5, () => {
        ally._order = { type: 'move', ...a };
        enemy._order = { type: 'move', ...a };
        nextWalk = 4;
        result = me._stance === 'allies' ? 'Cổng chỉ đồng minh' : 'Cổng mở cho cả hai phe';
      });
      return 5;
    }
    if (champion === 'courier' && slot === 'e') { at(.35, () => cast('w')); fire = 1.7; }
    if (champion === 'barista' && slot === 'r') {
      const recipe = ['q', 'w', 'e', 'qwe', ''][form ?? 0];
      Array.from(recipe).forEach((key, i) => at(.35 + i * .35, () => cast(key)));
      fire = 1.6;
    }
    if (champion === 'lint' && slot === 'r') {
      ['q', 'w', 'e'].forEach((key, i) => at(.3 + i * .28, () => cast(key, i === 2 ? ally : enemy,
        { x: 640 + i * 100, y: i === 2 ? 560 : 400 })));
      fire = 1.4;
    }
    if (champion === 'cache' && slot === 'r') {
      at(.38, () => cast('q'));
      at(.92, () => cast('q'));
      fire = 1.8;
    }
    if (champion === 'oncall' && slot === 'q') { at(.35, () => cast('w')); fire = 1.15; }
    if (champion === 'tester' && slot === 'r') { at(.35, () => cast('w')); fire = 1.1; }
    const s = resolveSkill(def, slot, me._stance);
    if (s.input === 'hold') {
      at(fire - .35, () => cast(slot, null, { ph: 'down' }));
      at(fire, () => main(slot, null, { ph: 'up' }));
    } else at(fire, () => main(slot));
    if (champion === 'cache' && slot === 'w') at(fire + .42, () => cast('q'));
    if (champion === 'ops' && slot === 'r') at(fire + .9, () => {
      sim._damage(ally, ally.maxHp * 2, enemy, false, true, 'true');
      if (!ally.dead) result = 'Đồng minh đã Failover';
    });
    if (champion === 'hr' && slot === 'w') at(fire + .75, () => {
      enemy._order = { type: 'attack', id: ally.id };
      nextWalk = clock + 1.4;
    });
    if (champion === 'appdev' && slot === 'e') {
      const reload = def.skills.e.reload;
      if (reload?.perfect) {
        const midpoint = (reload.perfect[0] + reload.perfect[1]) / 2;
        at(fire + reload.ms * midpoint / 1000, () => cast('e'));
      }
    }
    if (champion === 'lint' && ['q', 'w', 'e'].includes(slot)) at(fire + .18, () => {
      const pin = sim._objs.find(o => o.kind === 'pin' && o.owner === me.id);
      if (pin) (slot === 'e' ? ally : enemy)._order = { type: 'move', x: pin.x, y: pin.y };
      nextWalk = clock + 1.3;
    });
    if (champion === 'sprint' && slot === 'w') {
      at(fire + .48, () => cast('q'));
      at(fire + 1.02, () => cast('e'));
    }
    if (champion === 'dev' && slot === 'e' && me._stance === 'main') at(fire + .7, () => cast('e', foes[1]));
    return fire + Math.max(2.4, (s.delay || 0) / 1000 + (s.duration || 0) / 1000 + .55);
  }

  function start(next, stance, recipe) {
    fx?.dispose();
    if (fxRoot) root.remove(fxRoot);
    promptFx?.dispose();
    assetFx?.dispose();
    assetFx = null;
    slot = next;
    form = recipe;
    clock = 0;
    nextWalk = 0;
    firedAt = null;
    baseline = null;
    actionAt = -Infinity;
    lastAction = 0;
    moving = false;
    yaw = .85;
    observed = false;
    result = slot === 'idle' ? '' : 'Chuẩn bị';
    queue = [];
    sim = new LabSim({ champ: champion, name: def.name, sandbox: true, world, emit: handle });
    sim.godMode = false;
    sim.state.structures.clear();
    sim.state.relics = [];
    sim.state.phase = 'playing';
    sim.state.startedAt = sim.t;
    sim._waveAt = Infinity;
    me = add('me', 'blue', champion, 525, 465);
    allies = [add('ally', 'blue', 'ops', 615, champion === 'embedded' ? 225 : 275)];
    foes = [add('enemy', 'red', 'guard', champion === 'embedded' ? 1030 : 875, 495)];
    if ((champion === 'hr' && slot === 'w') || (['ops', 'oncall', 'sprint'].includes(champion) && slot === 'r')) {
      allies.push(add('buddy', 'blue', 'guard', 570, 620));
    }
    if ((champion === 'pixel' && slot === 'w') || (champion === 'dev' && slot === 'e') ||
        (champion === 'tester' && ['q', 'r'].includes(slot)) || (champion === 'zero' && slot === 'e')) {
      foes.push(add('flank', 'red', 'tester', 1000, 625));
    }
    for (const ally of allies) ally.hp *= .7;
    if (stance) me._stance = stance;
    fxRoot = new Group();
    root.add(fxRoot);
    fx = createFx({ THREE, scene: fxRoot, source, camera, quality: { lite: true, particles: 360 } });
    promptFx = createPromptFx(root, champion);
    if (models.lab?.effects) assetFx = createAssetFx(fxRoot, champion, models.lab.effects);
    const duration = prepare();
    queue.sort((a, b) => a.seconds - b.seconds);
    return duration;
  }

  function moveUnits() {
    for (const c of [me, ...allies, ...foes]) {
      if (c.dead || c === me && (slot === 'idle' || slot === 'aa' && clock > .7)) continue;
      const isMe = c === me;
      const red = c.team === 'red';
      const x = (red ? (c.id === 'flank' ? 995 : champion === 'embedded' ? 1030 : 880) : isMe ? 530 : 610) + (Math.random() - .5) * 110;
      const lane = isMe ? 475 : c.id === 'ally' ? (champion === 'embedded' ? 225 : 280) : c.id === 'enemy' ? 490 : 645;
      const y = lane + (Math.random() - .5) * 90;
      c._order = { type: 'move', x, y };
    }
  }

  function update(dt, options) {
    if (!sim) return '';
    controls = options;
    extraFx = options.details;
    if (dt > 0) {
      clock += dt;
      if (clock >= nextWalk) {
        moveUnits();
        nextWalk = clock + .45 + Math.random() * .45;
      }
      while (queue.length && queue[0].seconds <= clock) queue.shift().fn();
      const beforeX = me.x, beforeY = me.y;
      sim.update(dt * 1000, sim.t + dt * 1000);
      if (me.action_seq !== lastAction) {
        lastAction = me.action_seq;
        actionAt = clock;
      }
      const dx = me.x - beforeX, dy = me.y - beforeY;
      moving = Math.hypot(dx, dy) > 1;
      if (moving) yaw = Math.atan2(dx, dy);
      if (baseline && firedAt !== null && foes.some(e => e.hp < baseline.get(e.id) - 1)) result = 'Trúng';
      else if (firedAt !== null && !observed && clock - firedAt > .3 && slot !== 'aa') result = 'Chưa đủ điều kiện';
    }
    units.sync(sim.state, options.pose ? dt : 0, clock);
    sparring?.update(foes[0], options.pose ? dt : 0);
    fx.update(dt);
    assetFx?.update(dt, options);
    fxRoot.visible = options.core;
    promptFx.update(dt, { ...options, spray: options.spray && extraFx, tell: options.tell && extraFx,
      wave: options.wave && extraFx, flash: options.flash && extraFx, core: options.core && extraFx });
    positionLabels();
    if (champion === 'embedded' && 'qwer'.includes(slot) && result === 'Chuẩn bị') {
      const count = sim._objs.filter(object => object.kind === 'turret').length;
      return 'Đặt trụ · ' + count + '/3';
    }
    return result;
  }

  return {
    start, update, assetStats: () => assetFx?.stats(), actor: () => me && {
      worldX: me.x / 100, worldZ: me.y / 100,
      stance: me._stance, action: me.action, elapsed: clock - actionAt, moving, yaw, dead: me.dead
    },
    dispose() {
      units.dispose();
      fx?.dispose();
      promptFx?.dispose();
      assetFx?.dispose();
      sparring?.dispose();
      labelRoot?.remove();
      scene.remove(root);
    }
  };
}
