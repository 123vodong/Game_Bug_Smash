import * as T from 'three';

import { CHAMPIONS, resolveSkill } from '../../../shared/moba/champions.js';
import { ChampView, loadChampionModels } from '../../../src/three/units/champions.js';
import { createFx } from '../../../src/three/fx/router.js';
import { createKitScenes } from './kit-scenes.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { COMBAT_CENTER, createCombatPreview } from './combat-preview.js';
import { loadPreviewAssets } from './preview-assets.js';
import { createAssetFx } from './downloaded-vfx.js';

const byId = id => document.getElementById(id);
const view = byId('viewport');
const renderer = new T.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
view.append(renderer.domElement);
const scene = new T.Scene();
scene.background = new T.Color(0x14202a);
scene.fog = new T.FogExp2(0x14202a, .048);
const camera = new T.PerspectiveCamera(36, 1, .1, 70);
let combatCamera = false;
function frameCamera(useCombat) {
  combatCamera = useCombat;
  if (useCombat) camera.position.set(COMBAT_CENTER.x + 2.4, 10.2, COMBAT_CENTER.z + 12.4);
  else camera.position.set(5.5, 7.2, 11.4);
  camera.lookAt(useCombat ? COMBAT_CENTER.x : .2, .55, useCombat ? COMBAT_CENTER.z : 0);
  camera.zoom = useCombat ? Math.min(1, camera.aspect / 1.12) : 1;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
}
frameCamera(false);
new ResizeObserver(() => {
  const { clientWidth: width, clientHeight: height } = view;
  if (!width || !height) return;
  camera.aspect = width / height;
  frameCamera(combatCamera);
  renderer.setSize(width, height, false);
}).observe(view);
scene.add(new T.HemisphereLight(0xe9fff6, 0x60798b, 2.1));
const key = new T.DirectionalLight(0xffe3ad, 2.5);
key.position.set(-4, 8, 5);
scene.add(key);
const grid = new T.GridHelper(60, 60, 0x415b6d, 0x293e4d);
scene.add(grid);
const kitScenes = createKitScenes(scene);

const sphere = new T.SphereGeometry(1, 24, 16);
const cube = new T.BoxGeometry(1, 1, 1);
const cylinder = new T.CylinderGeometry(1, 1, 1, 24);
const ringGeometry = new T.TorusGeometry(1, .029, 8, 80);
const arcGeometry = new T.TorusGeometry(1, .055, 8, 36, Math.PI / 2);
const disc = new T.CircleGeometry(1, 64);
const sector = new T.CircleGeometry(1, 32, -Math.PI / 4, Math.PI / 2);
const material = color => new T.MeshStandardMaterial({ color, roughness: .62 });
const flat = color => new T.MeshBasicMaterial({ color, side: T.DoubleSide });
const green = material(0x258065);
const gold = material(0xffce58);
const skin = material(0xeeb891);
const navy = material(0x222935);
const white = flat(0xf1fff9);
const aqua = flat(0x79fff0);
const blue = flat(0x3299ce);
const amber = flat(0xffcc76);
const wet = flat(0x1b586d);
const shadow = flat(0x10191f);
const bubbleMat = new T.MeshPhongMaterial({ color: 0x67eaff, transparent: true, opacity: .34, shininess: 100, depthWrite: false });

function mesh(parent, geometry, mat, x, y, z, sx, sy, sz) {
  const object = new T.Mesh(geometry, mat);
  object.position.set(x, y, z);
  object.scale.set(sx, sy, sz);
  parent.add(object);
  return object;
}

function ground(parent, geometry, mat, x, z, radius, height = .025) {
  const shape = mesh(parent, geometry, mat, x, height, z, radius, radius, radius);
  shape.rotation.x = -Math.PI / 2;
  return shape;
}

const origin = -2.65;
const mark = 2.1;
const mop = new T.Group();
const mopRigRoot = new T.Group();
const body = new T.Group();
const arm = new T.Group();
const handle = new T.Group();
const pail = new T.Group();
scene.add(mop);
mop.add(body);
mop.add(mopRigRoot);
body.add(arm);
arm.position.set(.43, .96, .18);
arm.add(handle, pail);
ground(mop, disc, shadow, 0, 0, .66);
const fallbackBoots = [-.23, .23].map(x => mesh(mop, cube, navy, x, .16, .10, .35, .32, .58));
mesh(body, sphere, green, 0, .74, 0, .53, .58, .38);
mesh(body, cube, gold, 0, .62, .31, .57, .52, .13);
mesh(body, sphere, skin, 0, 1.48, .08, .47, .44, .43);
mesh(body, sphere, green, 0, 1.75, .04, .49, .21, .44);
mesh(body, sphere, gold, -.45, 1.72, .08, .15, .08, .07);
for (const x of [-.16, .16]) {
  mesh(body, sphere, navy, x, 1.5, .474, .045, .064, .024);
}
mesh(body, sphere, navy, 0, 1.35, .483, .079, .021, .014);
mesh(arm, sphere, skin, 0, 0, 0, .17, .18, .17);
mesh(handle, cylinder, gold, .15, -.27, .23, .042, 1.7, .042);
mesh(handle, cube, green, .15, -1.04, .23, .53, .15, .27);
for (let i = 0; i < 7; i++) mesh(handle, sphere, white, -.06 + i * .07, -1.15, .23, .055, .16, .12);
function bucket(parent, x, y, z) {
  mesh(parent, cylinder, green, x, y, z, .25, .37, .25);
  mesh(parent, cylinder, aqua, x, y + .188, z, .25, .038, .25);
}
bucket(pail, .19, -.24, .23);

let mopRig;
new GLTFLoader().loadAsync(new URL('../../../src/three/assets/skill-presentation/mop.glb', import.meta.url).href).then(({ scene: model, animations }) => {
  const mower = model.getObjectByName('Tool_Mop');
  const pail = model.getObjectByName('Tool_Bucket');
  if (!mower || !pail || animations.length < 4) throw new Error('Incomplete Mop rig');
  mopRigRoot.add(model);
  const mixer = new T.AnimationMixer(model);
  const clips = new Map(animations.map(clip => [clip.name, mixer.clipAction(clip)]));
  const bucketProp = pail.clone(true);
  bucketProp.position.set(0, 0, 0);
  bucketProp.rotation.set(0, 0, 0);
  bucketProp.scale.setScalar(1);
  bucketProp.updateMatrixWorld(true);
  bucketProp.position.sub(new T.Box3().setFromObject(bucketProp).getCenter(new T.Vector3()));
  thrown.clear();
  thrown.add(bucketProp);
  body.visible = false;
  fallbackBoots.forEach(boot => { boot.visible = false; });
  mopRig = { mower, pail, mixer, clips };
  mop.userData.hasRig = true;
}).catch(error => console.warn('Mop rig fallback:', error));

function poseMop(name, seconds, withBucket, toolVisible) {
  if (!mopRig) return;
  const { mower, pail, mixer, clips } = mopRig;
  const action = clips.get(name);
  if (mopRig.action !== action) {
    mixer.stopAllAction();
    action.reset().play();
    mopRig.action = action;
  }
  const duration = action.getClip().duration;
  action.time = name === 'Mop_Idle' || name === 'Mop_Walk' ? seconds % duration : Math.min(seconds, duration - .001);
  mixer.update(0);
  mower.visible = !withBucket;
  pail.visible = withBucket && toolVisible;
}

const dummy = new T.Group();
scene.add(dummy);
ground(dummy, disc, shadow, 0, 0, .67);
const dummyMat = material(0x995c72);
mesh(dummy, sphere, dummyMat, 0, .59, 0, .46, .59, .45);
mesh(dummy, cube, navy, 0, .75, .4, .53, .18, .12);
for (const x of [-.12, .12]) mesh(dummy, sphere, amber, x, .76, .466, .043, .043, .023);

const stackFx = new T.Group();
scene.add(stackFx);
const ally = dummy.clone();
scene.add(ally);
const allyMat = material(0x4386ba);
ally.traverse(object => { if (object.material === dummyMat) object.material = allyMat; });
const portalMat = flat(0x7cffae);
const portalA = mesh(stackFx, ringGeometry, portalMat, -.65, .82, 0, .72, .82, 1);
const portalB = mesh(stackFx, ringGeometry, portalMat, 2.9, .82, 0, .72, .82, 1);
const hook = mesh(stackFx, arcGeometry, portalMat, origin, .7, 0, .24, .24, .24);
const chain = Array.from({ length: 14 }, () => mesh(stackFx, ringGeometry, portalMat, 0, .7, 0, .09, .12, .09));
const shield = mesh(stackFx, sphere, new T.MeshBasicMaterial({ color: 0x8effad, wireframe: true, transparent: true, opacity: .45 }), origin, .7, 0, .7, .9, .65);
let rosterSkill;

const layers = {};
for (const [id, label] of Object.entries({
  pose: 'Hoạt ảnh nhân vật', tell: 'Dấu báo trên sàn', core: 'Vệt / vật thể chính',
  spray: 'Giọt nước / tia', wave: 'Sóng lan', flash: 'Phản hồi trúng', details: 'VFX bổ sung'
})) {
  const row = document.createElement('label');
  const input = document.createElement('input');
  input.type = 'checkbox';
  input.checked = id !== 'details';
  row.append(label, input);
  byId('layers').append(row);
  layers[id] = input;
}
const fx = new T.Group();
scene.add(fx);
const splash = new T.Group();
const arc = ground(fx, arcGeometry, amber, 0, 0, 1, .48);
const tell = ground(fx, sector, wet, 0, 0, 1);
const zone = ground(fx, disc, wet, 0, 0, 1, .036);
const rim = ground(fx, ringGeometry, aqua, 0, 0, 1, .057);
const wave = ground(fx, ringGeometry, white, 0, 0, 1, .066);
const projectile = mesh(fx, sphere, aqua, 0, 0, 0, 1, 1, 1);
const thrown = new T.Group();
fx.add(thrown, splash);
bucket(thrown, 0, 0, 0);
const qFlash = mesh(fx, sphere, white, 0, .18, 0, .34, .12, .34);
const qWake = Array.from({ length: 6 }, () => mesh(fx, sphere, aqua, 0, 0, 0, .07, .105, .07));
const drops = Array.from({ length: 32 }, () => mesh(splash, sphere, blue, 0, 0, 0, 1, 1, 1));
const ticks = Array.from({ length: 12 }, (_, i) => {
  const tick = mesh(fx, cube, white, 0, 0, 0, .19, .025, .045);
  tick.rotation.y = i * Math.PI / 6;
  return tick;
});

const variants = {
  aa: [{ stance: 'mop', duration: .95 }, { stance: 'bucket', duration: .95 }],
  q: [{ stance: 'mop', duration: 1.1 }, { stance: 'bucket', duration: 1.1 }],
  w: [{ stance: 'bucket', duration: .8 }, { stance: 'mop', duration: .8 }],
  e: [{ stance: 'mop', duration: 3.4 }, { stance: 'bucket', duration: 1.3 }],
  r: [{ stance: 'mop', duration: 4.1 }, { stance: 'bucket', duration: 5.1 }]
};
const buttons = [...document.querySelectorAll('[data-move]')];
const picker = byId('champion');
for (const [id, def] of Object.entries(CHAMPIONS)) picker.add(new Option(def.name, id));
let champion = 'cleaner';
picker.value = champion;
let modelsPromise, rosterView, rosterFx, rosterState;
let combat, combatModels, combatDuration;
const listeners = new Map();
const rosterFxRoot = new T.Group();
scene.add(rosterFxRoot);
const target = { id: 'dummy', x: mark * 100, y: 0, team: 'red' };
const friendly = { id: 'ally', x: -90, y: -140, team: 'blue' };
const source = {
  localId: 'preview',
  state: () => ({ champions: new Map([['preview', rosterState]]), units: new Map([[target.id, target], [friendly.id, friendly]]) }),
  on(type, listener) {
    listeners.set(type, listener);
    return () => listeners.delete(type);
  }
};

function updatePromptLink() {
  byId('prompt').href = '../prompts/' + champion + '.md';
}
updatePromptLink();
picker.onchange = async () => {
  const selected = champion = picker.value;
  byId('champion-name').textContent = CHAMPIONS[selected].name;
  updatePromptLink();
  rosterView?.dispose();
  rosterFx?.dispose();
  combat?.dispose();
  combat = null;
  rosterView = rosterFx = null;
  mop.visible = selected === 'cleaner';
  preview('idle');
  byId('variant').textContent = '· Đang tải';
  try {
    modelsPromise ??= loadPreviewAssets().catch(error => {
      console.warn('Lab asset fallback:', error);
      return loadChampionModels();
    });
    const models = await modelsPromise;
    if (champion !== selected || rosterView) return;
    combatModels = models;
    if (selected === 'cleaner') {
      play(move);
      return;
    }
    rosterState = { champ: selected, team: 'blue', x: origin * 100, y: 0, action_seq: 0 };
    rosterView = new ChampView(scene, rosterState, 'preview', models);
    rosterView.faceYaw = 1.25;
    rosterFx = createFx({ THREE: T, scene: rosterFxRoot, source, camera });
    play(move);
  } catch (error) {
    modelsPromise = undefined;
    if (champion === selected) byId('variant').textContent = '· Lỗi tải model';
    console.error(error);
  }
};
let stance = 'mop';
let move = 'idle';
let variant = 0;
let sequence;
let castStarted = false;
let encounter;
let aim;
let mopAim;
let mopAssetFx;
let time = 0;
let age = 0;
const pause = byId('pause');
pause.checked = false;

function preview(next) {
  pause.checked = false;
  play(next);
}

function play(next) {
  move = next;
  variant = 0;
  sequence = sequenceForMove();
  startVariant(0);
  byId('action').textContent = ({ idle: 'Idle', aa: 'Đánh thường' })[move] ?? move.toUpperCase();
  for (const button of buttons) {
    button.setAttribute('aria-pressed', String(button.dataset.move === move));
  }
}

function startVariant(elapsed) {
  age = elapsed;
  castStarted = false;
  aim = null;
  mopAim = null;
  if (champion === 'cleaner' && move === 'q' && combatModels?.lab?.effects) {
    mopAssetFx ??= createAssetFx(scene, 'cleaner', combatModels.lab.effects);
  } else if (mopAssetFx) {
    mopAssetFx.dispose();
    mopAssetFx = null;
  }
  encounter = createEncounter();
  combatDuration = null;
  if (combatModels && usesCombat()) {
    combat ??= createCombatPreview(scene, camera, combatModels, champion, champion === 'cleaner' && Boolean(mopRig), view);
    combatDuration = combat.start(move, sequence?.[variant]?.stance, variant);
  } else if (combat) {
    combat.dispose();
    combat = null;
  }
  if (champion !== 'cleaner') {
    rosterSkill = null;
    if (rosterView) {
      rosterState.x = origin * 100;
      rosterState.y = 0;
      rosterView.root.visible = true;
    }
    byId('variant').textContent = '';
    if (champion === 'pixel' || champion === 'zero') kitScenes.begin();
    return;
  }
  stance = variants[move]?.[variant].stance ?? 'mop';
  byId('variant').textContent = move === 'idle' ? '' : '· ' + (stance === 'mop' ? 'Chổi' : 'Xô');
}

function usesCombat() {
  return champion !== 'cleaner' || ['w', 'e', 'r'].includes(move);
}

function sequenceForMove() {
  if (champion === 'cleaner') return variants[move]?.map(entry => ({ ...entry, duration: entry.duration + .65 }));
  if (move === 'idle') return;
  if (champion === 'barista' && move === 'r') return Array.from({ length: 5 }, () => ({}));
  if (champion === 'pixel' && move === 'e') return [{ duration: 4.65 }];
  if (champion === 'zero' && move !== 'aa') return [{ duration: move === 'q' ? 6.75 : 3.9 }];
  if (champion === 'embedded' && move !== 'aa') return [{ duration: move === 'w' ? 6.3 : move === 'q' ? 4.3 : 4 }];
  if (champion === 'stack' && (move === 'w' || move === 'e')) {
    return ['open', 'allies'].map(stance => ({ stance, duration: 4.65 }));
  }
  if (champion === 'stack' && move === 'q') return [{ duration: 2.5 }];
  const def = CHAMPIONS[champion];
  const skill = def.skills[move];
  const forms = skill?.stances || skill?.cycle ? def.kit.stance.names : [def.kit?.stance?.default];
  return forms.map(form => {
    const spec = resolveSkill(def, move, form);
    const persistent = spec?.type === 'zone' ? spec.duration || 0 : 0;
    return { stance: form, duration: .85 + Math.max(1.2, ((spec?.delay || 0) + persistent) / 1000 + .85) };
  });
}

function castRoster() {
  if (!rosterView) return;
  rosterSkill = null;
  const def = CHAMPIONS[champion];
  const form = sequence?.[variant].stance;
  byId('variant').textContent = form ? '· ' + form : '';
  if (move === 'idle') return;
  if (move === 'aa') {
    rosterView.attack(target.x, target.y);
    listeners.get('atk')?.([{ f: 'preview', t: target.id, r: def.ranged }]);
    return;
  }
  rosterState.action = move;
  rosterState.buffs = form ? 'kit:stance:' + form : '';
  rosterState.action_seq++;
  const s = resolveSkill(def, move, form);
  rosterSkill = s;
  if (champion === 'stack' && ['w', 'e'].includes(move)) return;
  const kinds = { projectile: 'proj', dash: 'dash', deliver: 'dash', blink: 'blink', rewind: 'rewind',
    place: 'obj', summon: 'obj', cone: 'area', arc: 'area', line: 'area', target: 'tgt',
    circle: 'circle', zone: 'zone' };
  const k = kinds[s.type] || 'buff';
  const x0 = rosterState.x, y0 = rosterState.y;
  const recipient = s.targets === 'ally' || s.type === 'swap' || s.type === 'deliver' || s.type === 'allies' ||
    s.type === 'link' || s.type === 'tether' ? friendly : target;
  const distance = Math.hypot(recipient.x - x0, recipient.y - y0) || 1;
  const dx = (recipient.x - x0) / distance, dy = (recipient.y - y0) / distance;
  const range = Math.min(s.range || distance, distance);
  const x1 = x0 + dx * range, y1 = y0 + dy * range;
  const self = s.range === 0 || k === 'buff' || k === 'area' || k === 'proj';
  aim = { x0, y0, x1, y1, dx, dy, range, locked: s.type === 'target', outcome: null,
    dodge: Math.random() < .55 ? (target.y < 50 ? 1 : -1) : 0 };
  rosterView.faceYaw = Math.atan2(dx, dy);
  listeners.get('fx')?.({
    sid: 'preview', id: recipient.id, slot: move, k, x: self ? x0 : x1, y: self ? y0 : y1,
    x0, y0, x1, y1, dx, dy, a: Math.atan2(dy, dx), shape: s.type,
    color: s.color, r: s.radius, range: s.range, len: s.range, width: s.width,
    delay: s.delay, speed: s.speed, ms: s.duration, tickMs: s.tickMs
  });
}

function createEncounter() {
  const random = (lo, hi) => lo + Math.random() * (hi - lo);
  const route = (x0, x1, z0, z1) => Array.from({ length: 8 }, () => [random(x0, x1), random(z0, z1)]);
  return {
    hero: route(-3.55, -.85, -1.3, 1.3),
    ally: route(-1.9, .6, -1.95, -.65),
    enemy: route(.15, 3.1, -.4, 1.9),
    cadence: random(.55, .82)
  };
}

function positionOnRoute(route, clock) {
  const step = clock / encounter.cadence;
  const i = Math.floor(step) % route.length;
  const next = route[(i + 1) % route.length];
  return route[i].map((coordinate, axis) => T.MathUtils.lerp(coordinate, next[axis], step % 1));
}

function walkEncounter(clock, walkHero, live) {
  let [enemyX, enemyZ] = positionOnRoute(encounter.enemy, clock);
  if (aim && !aim.locked && aim.dodge) {
    const offset = Math.min(1.2, Math.max(0, clock - .85) * 4.5) * aim.dodge;
    enemyX = T.MathUtils.clamp(enemyX - aim.dy * offset, .05, 3.25);
    enemyZ = T.MathUtils.clamp(enemyZ + aim.dx * offset, -.8, 2);
  }
  const [allyX, allyZ] = positionOnRoute(encounter.ally, clock);
  dummy.position.set(enemyX, 0, enemyZ);
  ally.position.set(allyX, 0, allyZ);
  ally.visible = true;
  target.x = enemyX * 100;
  target.y = enemyZ * 100;
  friendly.x = allyX * 100;
  friendly.y = allyZ * 100;
  if (walkHero && live) {
    const [x, z] = positionOnRoute(encounter.hero, clock);
    const melee = move === 'aa' && !CHAMPIONS[champion].ranged;
    const approach = melee ? clamp(clock / .85) : 0;
    rosterState.x = T.MathUtils.lerp(x, enemyX - .72, approach) * 100;
    rosterState.y = T.MathUtils.lerp(z, enemyZ, approach) * 100;
  }
}

function castOnce(ready, effect) {
  if (!ready || castStarted) return;
  castStarted = true;
  rosterState.action = move;
  rosterState.action_seq++;
  effect();
}

function previewKit() {
  const status = kitScenes.update({
    champion, move, age, state: rosterState, view: rosterView, dummy,
    emit: event => listeners.get('fx')?.({ sid: 'preview', slot: move, ...event }),
    cast: castOnce, visuals: enabled('core')
  });
  if (status !== byId('variant').textContent) byId('variant').textContent = status;
}

function stackPreview(t) {
  const show = enabled('core');
  const form = sequence?.[variant].stance;
  if (move === 'w' || move === 'e') {
    const placeB = move === 'w' ? 0 : .5;
    const switchAt = .65;
    const filter = move === 'w' && t < switchAt ? (form === 'open' ? 'allies' : 'open') : form;
    const blocked = filter === 'allies';
    const approach = clamp((t - .85) / .7);
    const entered = approach === 1;
    const leaving = clamp((t - 1.55) / .6);
    const entry = portalA.position.x, exit = portalB.position.x;
    ally.visible = true;
    ally.position.set(entered ? exit + leaving * 1.2 : T.MathUtils.lerp(entry - 1.3, entry, approach), 0, -.35);
    dummy.position.set(entered && !blocked ? exit + leaving * 1.2 : T.MathUtils.lerp(entry - 1.25, entry, approach) + (blocked ? leaving * .8 : 0), 0, .36);
    const flash = t >= 1.55 && t < 1.68;
    if (flash) {
      allyMat.emissive.setHex(0x72dfff);
      dummyMat.emissive.setHex(blocked ? 0xff533b : 0xddffce);
    }
    portalA.visible = show;
    portalB.visible = show && t >= placeB;
    portalMat.color.setHex(flash ? 0xf3ffeb : blocked ? 0xffbc66 : 0x7cffae);
    portalA.rotation.y = Math.PI / 4 + .14 * Math.sin(t * 3);
    portalB.rotation.y = Math.PI / 4 - .14 * Math.sin(t * 3);
    shield.visible = show && move === 'w' && t >= switchAt && t < switchAt + .4;
    const result = t < placeB ? 'Đặt cổng A' : t < 1.55 ? 'Đã nối A ↔ B' : blocked ? 'Đồng minh qua · địch bị chặn' : 'Đồng minh và địch đều qua';
    const status = '· ' + (blocked ? 'Chỉ đồng minh' : 'Mở cho tất cả') + ' · ' + result;
    if (byId('variant').textContent !== status) byId('variant').textContent = status;
  }
}

function applyRosterMotion(t, dt) {
  if (move === 'aa') {
    const def = CHAMPIONS[champion];
    const contact = def.ranged ? .24 : .16;
    if (t >= contact && t < contact + .12) dummyMat.emissive.setHex(0xffffff);
    return;
  }
  if (!rosterSkill || !aim) return;
  const s = rosterSkill;
  const { x0, y0, x1, y1, dx, dy } = aim;
  const dash = s.type === 'dash' || s.type === 'deliver';
  if (dash || s.type === 'blink' || s.type === 'swap') {
    const progress = dash ? ease(t / .35) : Number(t >= .14);
    rosterState.x = T.MathUtils.lerp(x0, x1, progress);
    rosterState.y = T.MathUtils.lerp(y0, y1, progress);
    if (s.type === 'swap' && progress) {
      ally.position.set(x0 / 100, 0, y0 / 100);
      friendly.x = x0;
      friendly.y = y0;
    }
  }
  const damage = s.dmg || s.type === 'projectile' || s.knockback || s.pull || s.pullIn;
  if (!damage) return;
  const projectile = s.type === 'projectile';
  const directional = projectile || dash || ['line', 'cone', 'arc'].includes(s.type);
  const range = s.range || aim.range;
  const speed = s.speed || 1200;
  const flightEnd = projectile ? range / speed : .35;
  const delay = (s.delay || 0) / 1000;
  const tx = target.x - x0, ty = target.y - y0;
  const along = tx * dx + ty * dy;
  const across = Math.abs(tx * dy - ty * dx);

  if (!aim.outcome && t >= delay) {
    let contact = false;
    let resolved = false;
    if (aim.locked) {
      resolved = true;
      contact = Math.hypot(tx, ty) <= range;
    } else if (projectile || dash) {
      const front = projectile ? speed * (t - delay) : aim.range * ease((t - delay) / .35);
      const previous = projectile ? speed * Math.max(0, t - delay - dt) : aim.range * ease((t - delay - dt) / .35);
      contact = along >= 0 && along <= (dash ? aim.range : range) &&
        across <= (s.width || s.hitRadius || 60) * .55 + 28 && along >= previous - 32 && along <= front + 32;
      resolved = t - delay >= flightEnd;
    } else if (directional) {
      const angle = Math.acos(T.MathUtils.clamp(along / (Math.hypot(tx, ty) || 1), -1, 1));
      contact = s.type === 'line' ? along >= 0 && along <= range && across <= (s.width || 90) / 2 + 28 :
        Math.hypot(tx, ty) <= range && angle <= (s.angle || 90) * Math.PI / 360;
      resolved = true;
    } else {
      const cx = s.range === 0 ? x0 : x1, cy = s.range === 0 ? y0 : y1;
      contact = Math.hypot(target.x - cx, target.y - cy) <= (s.radius || 100) + 28;
      resolved = s.type !== 'zone' || t >= delay + (s.duration || 1000) / 1000;
    }
    if (contact) aim.outcome = { at: t, x: target.x, y: target.y };
    else if (resolved) aim.outcome = 'miss';
    if (aim.outcome) {
      const form = sequence?.[variant].stance;
      byId('variant').textContent = (form ? '· ' + form + ' ' : '') + (contact ? '· Trúng' : '· Trượt');
    }
  }
  if (champion === 'stack' && move === 'q' && enabled('core') && aim.outcome !== 'miss') {
    const head = aim.outcome ? Math.max(70, Math.hypot(aim.outcome.x - x0, aim.outcome.y - y0) *
      (1 - ease((t - aim.outcome.at) / .36))) : Math.min(range, t * speed);
    hook.visible = !aim.outcome || t - aim.outcome.at < .42;
    hook.position.set((x0 + head * dx) / 100, .7, (y0 + head * dy) / 100);
    hook.rotation.y = Math.atan2(-dy, dx);
    chain.forEach((link, i) => {
      const distance = head * (i + 1) / (chain.length + 1);
      link.visible = hook.visible;
      link.position.set((x0 + distance * dx) / 100, .7, (y0 + distance * dy) / 100);
      link.rotation.set(i % 2 ? Math.PI / 3 : -Math.PI / 3, hook.rotation.y, 0);
    });
  }
  if (!aim.outcome || aim.outcome === 'miss') return;
  const reaction = t - aim.outcome.at;
  const pull = (s.pullDist || s.pullInDist || 0);
  const push = s.knockback?.dist || 0;
  if (reaction < .65 && (pull || push)) {
    const v = new T.Vector2(aim.outcome.x - x0, aim.outcome.y - y0);
    const displacement = (push - Math.min(pull, Math.max(0, v.length() - 70))) * ease(reaction / .36);
    v.normalize().multiplyScalar(displacement);
    dummy.position.x = T.MathUtils.clamp((aim.outcome.x + v.x) / 100, -3.6, 3.55);
    dummy.position.z = T.MathUtils.clamp((aim.outcome.y + v.y) / 100, -2, 2);
  }
  if (s.airborne) dummy.position.y = .9 * Math.sin(Math.PI * clamp(reaction / (s.airborne.ms / 1000)));
  if (reaction < .13) dummyMat.emissive.setHex(0xffffff);
}
for (const button of buttons) button.onclick = () => preview(button.dataset.move);
byId('reset').onclick = () => preview('idle');
window.addEventListener('keydown', event => {
  if (event.repeat || event.altKey || event.ctrlKey || event.metaKey || event.target.closest('input, select, button')) return;
  const next = { q: 'q', w: 'w', e: 'e', r: 'r', a: 'aa', i: 'idle' }[event.key.toLowerCase()];
  if (next) preview(next);
});

const clamp = x => Math.max(0, Math.min(1, x));
const ease = x => 1 - (1 - clamp(x)) ** 3;
const enabled = id => layers[id].checked;
const tau = 2 * Math.PI;
let size = 1;
function floorShape(object, x, radius) {
  object.visible = true;
  object.position.x = x;
  object.scale.setScalar(radius * size);
}

function burst(x, t, radius, height = 1.3) {
  if (t < 0 || t >= .55) return;
  const p = t / .55;
  if (enabled('wave')) floorShape(wave, x, .12 + radius * ease(p));
  if (!enabled('spray')) return;
  splash.visible = true;
  splash.position.x = x;
  splash.scale.setScalar(size);
  const count = +byId('density').value;
  for (const [i, drop] of drops.entries()) {
    drop.visible = i < count;
    const a = i * 2.39996;
    const distance = radius * (.35 + .63 * (i % 7) / 6) * ease(p);
    drop.position.set(Math.cos(a) * distance, .08 + 4 * p * (1 - p) * height * (.3 + .7 * (i % 5) / 4), Math.sin(a) * distance);
    drop.scale.set(.075, .16, .075).multiplyScalar(1 - .68 * p);
    drop.rotation.z = Math.sin(a) * p;
  }
}
function pool(x, radius, elapsed, pulse = true) {
  if (enabled('tell')) floorShape(zone, x, radius);
  if (enabled('core')) floorShape(rim, x, radius);
  if (pulse) burst(x, elapsed % .5, radius * .78, .65);
}
function shot(t, duration, lob) {
  if (!enabled('core') || t < 0 || t >= duration) return;
  const p = t / duration;
  const object = lob ? thrown : projectile;
  object.visible = true;
  object.position.set(T.MathUtils.lerp(origin + .65, mark, p), T.MathUtils.lerp(1.1, .35, p) + (lob ? 2.5 : .65) * Math.sin(Math.PI * p), 0);
  object.rotation.z = lob ? -p * tau : -p;
  object.scale.setScalar((lob ? 1 : .15) * size);
}

function bucketFlight(object, progress, target) {
  object.position.set(T.MathUtils.lerp(origin + .30, target, progress),
    T.MathUtils.lerp(1.48, .23, progress) + 1.45 * Math.sin(Math.PI * progress), 0);
}

function mopQ(t, enemyX, enemyZ, withBucket) {
  if (!mopAim) {
    const [walkX, walkZ] = positionOnRoute(encounter.hero, .65);
    const x = withBucket ? walkX : Math.max(walkX, enemyX - 3.15);
    const z = walkZ;
    const theta = Math.atan2(enemyZ - z, enemyX - x);
    mopAim = { x, z, theta, distance: Math.hypot(enemyX - x, enemyZ - z), hit: null,
      dodge: withBucket && Math.random() < .55 ? (enemyZ > 0 ? -1 : 1) : 0 };
  }
  const { x, z, theta, distance } = mopAim;
  const elapsed = t - (withBucket ? .45 : .12);
  const radius = withBucket ? 1.9 : 3.8;
  const landing = origin + Math.min(distance, 7.6);
  const dx = Math.cos(theta), dz = Math.sin(theta);
  const sidestep = Math.min(2.15, Math.max(0, t) * 4.55) * mopAim.dodge;
  enemyX = T.MathUtils.clamp(enemyX - dz * sidestep, -1.8, 3.55);
  enemyZ = T.MathUtils.clamp(enemyZ + dx * sidestep, -2.3, 2.3);
  fx.rotation.y = -theta;
  fx.position.set(x - origin * dx, 0, z - origin * dz);
  const forward = (enemyX - x) * dx + (enemyZ - z) * dz;
  const side = (enemyZ - z) * dx - (enemyX - x) * dz;
  const inside = withBucket ? Math.hypot(forward - (landing - origin), side) <= radius :
    forward >= 0 && Math.abs(side) <= forward && Math.hypot(forward, side) <= radius;

  if (elapsed >= 0 && mopAim.hit === null) {
    mopAim.hit = inside;
    mopAim.hitX = enemyX;
    mopAim.hitZ = enemyZ;
    byId('variant').textContent = '· ' + (withBucket ? 'Xô' : 'Chổi') + (inside ? ' · Trúng' : ' · Trượt');
    const impact = withBucket ? landing - origin : Math.min(radius, Math.max(.6, forward));
    const x = (mopAim.x + impact * dx) * 100;
    const y = (mopAim.z + impact * dz) * 100;
    mopAssetFx?.play({ k: withBucket ? 'circle' : 'hit', x, y }, 'q', { x, y }, null, assetControls());
  }
  if (t < (withBucket ? .45 : .23) && enabled('tell')) {
    floorShape(withBucket ? zone : tell, withBucket ? landing : origin, radius);
  }
  if (withBucket && t >= .1 && elapsed < 0 && enabled('core')) {
    const progress = clamp((t - .1) / .35);
    thrown.visible = true;
    bucketFlight(thrown, progress, landing);
    thrown.rotation.z = -progress * tau;
    thrown.scale.setScalar(size);
    if (enabled('spray')) qWake.forEach((drop, i) => {
      const behind = progress - (i + 1) * .072;
      drop.visible = behind >= 0;
      bucketFlight(drop, Math.max(0, behind), landing);
      drop.position.y -= .045 * i * i;
      drop.scale.setScalar((.088 - i * .01) * size);
    });
  }
  if (!withBucket && elapsed >= 0 && elapsed < .26 && enabled('core')) {
    const p = elapsed / .26;
    floorShape(arc, origin, 1.1 + (radius - 1.1) * ease(p));
    arc.scale.multiplyScalar(1 - .1 * p);
    arc.rotation.z = -Math.PI / 4;
    arc.position.y = .48 - .25 * p;
  }
  if (elapsed >= 0) {
    const impactX = withBucket ? landing : origin + (mopAim.hit ? Math.min(forward, radius) : radius * .68);
    burst(impactX, elapsed, withBucket ? radius : .86, withBucket ? 1.5 : .55);
    if (enabled('core') && elapsed < .07) {
      qFlash.visible = true;
      qFlash.position.x = impactX;
      qFlash.scale.set(.35, .09, .35).multiplyScalar(1 + .6 * ease(elapsed / .07));
    }
  }
  return { x, z, enemyX, enemyZ, yaw: Math.PI / 2 - theta, hit: mopAim.hit && elapsed < .11,
    push: !withBucket && mopAim.hit ? 1.6 * ease(elapsed / .28) : 0 };
}

function frame(dt) {
  if (combatCamera !== Boolean(combat)) frameCamera(Boolean(combat));
  kitScenes.reset();
  ally.visible = false;
  for (const object of stackFx.children) object.visible = false;
  portalMat.color.setHex(0x7cffae);
  allyMat.emissive.setHex(0);
  if (combat) {
    mop.visible = champion === 'cleaner' && Boolean(mopRig);
    dummy.visible = false;
    fx.visible = false;
    if (rosterView) rosterView.root.visible = false;
    const status = combat.update(dt, {
      pose: enabled('pose'), core: enabled('core'), tell: enabled('tell'), flash: enabled('flash'),
      spray: enabled('spray'), wave: enabled('wave'), details: enabled('details'),
      density: +byId('density').value, size: +byId('size').value
    });
    if (mop.visible) {
      const actor = combat.actor();
      mop.visible = !actor.dead;
      mop.position.set(actor.worldX, 0, actor.worldZ);
      const pail = actor.stance === 'bucket';
      const clip = actor.elapsed < .75 ? ({
        w: 'Mop_Switch', e: pail ? 'Mop_Bubble' : 'Mop_Slide', r: pail ? 'Mop_Flood' : 'Mop_Spin'
      })[actor.action] : null;
      const animate = enabled('pose');
      mopRigRoot.rotation.set(0, actor.yaw + (clip === 'Mop_Spin' && animate ? actor.elapsed * 8 : 0), 0);
      mopRigRoot.position.y = 0;
      poseMop(animate && clip ? clip : animate && actor.moving ? 'Mop_Walk' : 'Mop_Idle',
        animate ? clip ? actor.elapsed : time : 0, pail, true);
    }
    if (byId('variant').textContent !== status) byId('variant').textContent = status;
    renderer.render(scene, camera);
    return;
  }
  dummy.visible = true;
  mop.visible = champion === 'cleaner';
  if (champion !== 'cleaner') {
    fx.visible = false;
    dummy.position.set(mark, 0, 0);
    dummy.rotation.z = 0;
    dummyMat.emissive.setHex(0);
    const stackScenario = champion === 'stack' && ['w', 'e'].includes(move);
    const kitScenario = move !== 'idle' && move !== 'aa' &&
      ((champion === 'pixel' && move === 'e') || champion === 'zero' || champion === 'embedded');
    const prep = .85;
    const scripted = stackScenario || kitScenario;
    const clock = move === 'idle' ? time : age;
    walkEncounter(clock, !scripted && move !== 'idle' && age < prep, Boolean(rosterView));
    if (rosterView && kitScenario) previewKit();
    else if (rosterView && move !== 'idle') {
      if (age < prep) {
        if (stackScenario) {
          const progress = clamp(age / prep);
          const [x, z] = encounter.hero[0];
          rosterState.x = T.MathUtils.lerp(x, origin, progress) * 100;
          rosterState.y = z * (1 - progress) * 100;
        }
        if (byId('variant').textContent !== '· Đi bộ vào tầm') byId('variant').textContent = '· Đi bộ vào tầm';
      } else {
        if (!castStarted) {
          castStarted = true;
          if (!stackScenario) walkEncounter(age, true, true);
          castRoster();
        }
        if (stackScenario) {
          rosterState.x = origin * 100;
          rosterState.y = 0;
          stackPreview(age - prep);
        } else applyRosterMotion(age - prep, dt);
      }
    }
    rosterFxRoot.visible = enabled('core');
    rosterView?.update(rosterState, enabled('pose') ? dt : 0);
    rosterFx?.update(dt);
    renderer.render(scene, camera);
    return;
  }
  fx.visible = true;
  fx.position.set(0, 0, 0);
  fx.rotation.y = 0;
  arc.position.y = .48;
  const [friendX, friendZ] = positionOnRoute(encounter.ally, age);
  const [enemyX, enemyZ] = positionOnRoute(encounter.enemy, age);
  ally.visible = true;
  ally.position.set(friendX, 0, friendZ);
  const prep = move === 'idle' ? 0 : .65;
  const t = age - prep;
  const bucketStance = stance === 'bucket';
  size = +byId('size').value;
  for (const object of fx.children) object.visible = false;
  let lean = 0;
  let swing = -.24;
  let turn = .36;
  let x = origin;
  let jump = 0;
  let hit = false;
  let push = 0;
  let qState;
  const windup = Math.sin(Math.PI * clamp(t / .44));
  projectile.material = aqua;
  if (t < 0) {
    const stride = clamp(age / prep);
    x = T.MathUtils.lerp(encounter.hero[0][0], origin, stride);
    jump = .11 * Math.abs(Math.sin(age * 21));
    swing += .38 * Math.sin(age * 21);
    if (move === 'q') [x] = positionOnRoute(encounter.hero, age);
  }
  switch (t < 0 ? 'approach' : move) {
    case 'aa':
      swing -= 1.4 * windup;
      lean = -.23 * windup;
      shot(t - .15, .26, false);
      hit = t >= .41 && t < .50;
      burst(mark, t - .41, .65, .45);
      break;
    case 'q':
      qState = mopQ(t, enemyX, enemyZ, bucketStance);
      ({ x, hit, push } = qState);
      turn = qState.yaw;
      break;
    case 'w':
      jump = .28 * windup;
      turn += ease(t / .45) * tau;
      swing += 1.5 * windup;
      burst(origin, t - .15, 1.3, .9);
      break;
    case 'e':
      if (bucketStance) {
        swing -= 1.7 * windup;
        if (enabled('tell') && t < .7) floorShape(zone, mark, 1.7);
        if (enabled('core') && t < .7) {
          projectile.material = bubbleMat;
          projectile.visible = true;
          projectile.position.set(mark, .69, 0);
          projectile.scale.setScalar((.14 + .87 * ease(t / .7)) * size);
        }
        hit = t >= .7 && t < .8;
        burst(mark, t - .7, 1.8, 1.5);
      } else {
        x += 4.4 * ease(t / .39);
        lean = -.48 * Math.sin(Math.PI * clamp(t / .48));
        swing += .48 * windup;
        if (t > .08 && t < 3.39) {
          pool((origin + x) / 2, 1.0 + 1.55 * ease(t / .4), t - .08, false);
          zone.scale.x *= 1.23;
          zone.scale.y *= .57;
          rim.scale.x *= 1.23;
          rim.scale.y *= .57;
        }
        burst(x, t - .12, 1.45, .85);
        hit = t >= .27 && t < .37;
      }
      break;
    case 'r': {
      const active = bucketStance ? 4.5 : 3.5;
      const center = bucketStance ? mark : origin;
      const radius = bucketStance ? 2.65 : 2.55;
      const elapsed = t - .3;
      if (enabled('tell') && elapsed < 0) floorShape(zone, center, radius);
      if (elapsed >= 0 && elapsed < active) {
        pool(center, radius, elapsed);
        hit = bucketStance && elapsed % .5 < .085;
        if (enabled('spray')) for (const [i, tick] of ticks.entries()) {
          const angle = elapsed * (bucketStance ? 2 : 5) + i * tau / ticks.length;
          tick.visible = i < +byId('density').value;
          tick.position.set(center + Math.cos(angle) * radius * size, .10, Math.sin(angle) * radius * size);
          tick.rotation.y = -angle + Math.PI / 2;
        }
      }
      turn += bucketStance ? .3 * windup : clamp(elapsed / active) * tau * 4;
      swing += bucketStance ? 1.8 * windup : 1.04 * (ease(elapsed / .25) - ease((elapsed - active) / .25));
      break;
    }
  }

  const pose = enabled('pose');
  mop.position.x = x;
  mop.position.z = qState?.z ?? (t < 0 ? move === 'q' ? positionOnRoute(encounter.hero, age)[1] :
    encounter.hero[0][1] * (1 - age / prep) : 0);
  body.position.y = pose ? jump + (.07 + .07 * Math.sin(time * 4)) : 0;
  body.rotation.z = pose ? lean : 0;
  body.rotation.y = pose ? turn : .36;
  const breath = pose ? Math.sin(time * 4) * .025 : 0;
  body.scale.set(1 - breath * .5, 1 + breath, 1 - breath * .5);
  arm.rotation.z = pose ? swing : -.24;
  const showBucket = move === 'w' && t < .15 ? !bucketStance : bucketStance;
  handle.visible = !showBucket;
  pail.visible = showBucket;
  if (mopRig) {
    const clip = pose && t < 0 ? 'Mop_Walk' : pose && move === 'q' && t >= 0 ?
      (bucketStance ? 'Mop_Toss' : 'Mop_Sweep') : 'Mop_Idle';
    mopRigRoot.rotation.set(0, turn, pose ? lean : 0);
    mopRigRoot.position.y = pose ? jump * .4 : 0;
    poseMop(clip, pose ? (move === 'q' && t >= 0 ? t : time) : 0, showBucket,
      move !== 'q' || t < .1 || t > .72);
  }
  const inZone = bucketStance ? Math.hypot(enemyX - mark, enemyZ) <= (move === 'r' ? 2.65 : 1.7) :
    move === 'r' ? Math.hypot(enemyX - origin, enemyZ) <= 2.55 :
    move === 'q' ? Math.hypot(enemyX - origin, enemyZ) <= 4.8 && Math.abs(enemyZ) <= enemyX - origin :
    Math.abs(enemyZ) <= .7;
  if (move !== 'aa' && !qState) hit &&= inZone;
  if (qState && push) {
    dummy.position.set(T.MathUtils.clamp(mopAim.hitX + push * Math.cos(mopAim.theta), -3.7, 3.7), 0,
      T.MathUtils.clamp(mopAim.hitZ + push * Math.sin(mopAim.theta), -2.3, 2.3));
  } else dummy.position.set(qState?.enemyX ?? enemyX, 0, qState?.enemyZ ?? enemyZ);
  dummy.rotation.z = enabled('flash') && hit ? -.12 : 0;
  dummyMat.emissive.setHex(enabled('flash') && hit ? 0xffffff : 0x000000);
  dummyMat.emissiveIntensity = .9;
  mopAssetFx?.update(dt, assetControls());

  renderer.render(scene, camera);
}

function assetControls() {
  return { spray: enabled('spray'), wave: enabled('wave'),
    density: +byId('density').value, size: +byId('size').value };
}

play('idle');
modelsPromise ??= loadPreviewAssets().catch(error => {
  console.warn('Lab asset fallback:', error);
  return loadChampionModels();
});
modelsPromise.then(models => {
  combatModels = models;
  if (!combat && usesCombat()) play(move);
}).catch(() => { modelsPromise = undefined; });
let previous = performance.now();
renderer.setAnimationLoop(now => {
  const dt = pause.checked ? 0 : Math.max(0, Math.min(.05, (now - previous) / 1000)) * +byId('speed').value;
  previous = now;
  age += dt;
  time += dt;
  const duration = combatDuration ?? sequence?.[variant]?.duration;
  if (duration && age >= duration) {
    variant = (variant + 1) % (sequence?.length || 1);
    startVariant(age - duration);
  }
  frame(dt);
});
