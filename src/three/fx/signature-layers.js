import * as T from 'three';
import { getSkillIdentity } from './identity.js';

// Shape, count and spread for the supporting motion on each authored skill.
// The game renderer supplies the core projectile, field, cast and object.
const profiles = {
  pixel:    [['pixel', 8, .7], ['arc', 8, .7], ['pixel', 11, .9], ['pixel', 16, 1.3]],
  stack:    [['block', 7, .6], ['plate', 6, .85], ['arc', 9, .7], ['block', 12, 1.25]],
  ops:      [['arc', 9, .95], ['beam', 5, .55], ['plate', 6, .75], ['beam', 12, 1.2]],
  tester:   [['beam', 5, .65], ['arc', 8, .8], ['net', 8, .85], ['beam', 11, 1.45]],
  zero:     [['smoke', 14, 1.0], ['smoke', 11, .75], ['blade', 10, 1.05], ['blade', 15, 1.2]],
  model:    [['pixel', 12, 1.0], ['orb', 8, .85], ['leaf', 11, 1.15], ['orb', 15, 1.3]],
  guard:    [['plate', 7, .7], ['plate', 8, 1.0], ['block', 9, .85], ['plate', 15, 1.35]],
  cleaner:  [['water', 16, 1.1], ['water', 7, .65], ['water', 13, .9], ['water', 18, 1.25]],
  courier:  [['beam', 8, .7], ['parcel', 5, .65], ['parcel', 8, .95], ['beam', 14, 1.0]],
  embedded: [['block', 8, .75], ['beam', 11, .95], ['mist', 13, 1.25], ['block', 17, 1.4]],
  dev:      [['blade', 9, .92], ['pixel', 8, .65], ['beam', 10, .85], ['pixel', 13, 1.25]],
  appdev:   [['plate', 6, .73], ['plate', 9, .9], ['pixel', 7, .73], ['plate', 16, 1.15]],
  sprint:   [['beam', 7, .87], ['arc', 8, .75], ['plate', 10, 1.1], ['arc', 13, 1.27]],
  cache:    [['pixel', 8, .78], ['orb', 8, .82], ['pixel', 10, .92], ['beam', 15, 1.35]],
  hr:       [['parcel', 7, .66], ['arc', 8, .78], ['plate', 9, .95], ['parcel', 14, 1.3]],
  lint:     [['blade', 6, .58], ['plate', 8, .71], ['leaf', 7, .7], ['blade', 13, 1.1]],
  barista:  [['water', 11, .79], ['mist', 11, .89], ['water', 10, .92], ['water', 16, 1.23]],
  oncall:   [['beam', 7, .8], ['pixel', 9, .95], ['parcel', 12, .95], ['pixel', 15, 1.15]],
  lex: [['blade', 8, .8], ['plate', 8, .75], ['blade', 10, .95], ['plate', 14, 1.2]],
  closer: [['arc', 7, .72], ['parcel', 6, .7], ['arc', 9, .9], ['beam', 13, 1.1]],
  growth: [['leaf', 7, .7], ['pixel', 7, .7], ['leaf', 9, .9], ['beam', 14, 1.15]],
  wire: [['pixel', 7, .7], ['plate', 8, .8], ['pixel', 9, .9], ['plate', 15, 1.2]],
  indie: [['pixel', 7, .7], ['block', 8, .8], ['pixel', 9, .9], ['block', 14, 1.15]],
  mod: [['plate', 7, .7], ['block', 9, .9], ['plate', 8, .8], ['block', 15, 1.2]],
  ledger: [['plate', 7, .7], ['parcel', 7, .75], ['plate', 9, .9], ['block', 15, 1.2]],
  roadmap: [['plate', 7, .7], ['arc', 9, .85], ['beam', 10, .95], ['block', 16, 1.3]],
  recruiter: [['blade', 6, .6], ['parcel', 7, .7], ['blade', 8, .85], ['pixel', 13, 1.1]],
  arch: [['block', 8, .8], ['beam', 9, .9], ['plate', 9, .9], ['mist', 15, 1.25]],
  cloudy: [['mist', 8, .8], ['beam', 8, .8], ['orb', 9, .9], ['beam', 15, 1.3]],
  router: [['pixel', 7, .7], ['orb', 8, .8], ['pixel', 9, .9], ['beam', 14, 1.2]],
  em: [['plate', 7, .7], ['arc', 8, .8], ['plate', 9, .9], ['block', 15, 1.2]],
  cabler: [['beam', 8, .8], ['parcel', 6, .65], ['arc', 9, .9], ['beam', 14, 1.1]],
  viral: [['orb', 7, .7], ['pixel', 7, .7], ['orb', 9, .9], ['arc', 14, 1.2]],
  clip: [['arc', 7, .7], ['plate', 7, .7], ['beam', 9, .9], ['arc', 14, 1.2]],
  ticket: [['plate', 7, .7], ['arc', 8, .8], ['parcel', 8, .85], ['beam', 15, 1.2]],
  aide: [['plate', 6, .65], ['mist', 9, .9], ['arc', 8, .85], ['plate', 15, 1.2]]
};

const impactEvents = new Set(['hit', 'objEnd', 'cc', 'revive', 'knock', 'petatk']);
const setupEvents = new Set(['cast', 'obj', 'circle', 'zone', 'area', 'stance', 'buff', 'heal', 'blink', 'rewind', 'tp', 'dash', 'shot', 'tgt', 'zap', 'kit', 'shadow', 'tether', 'link', 'echo', 'timebox', 'pkg']);
const flightForms = new Set(['beam', 'blade', 'arc']);
const smokeForms = new Set(['smoke', 'mist']);
const liftedForms = new Set(['leaf', 'parcel', 'net', 'plate']);

export function createSignatureLayers(scene, champion, { compact = false } = {}) {
  const group = new T.Group();
  scene.add(group);
  const box = new T.BoxGeometry(1, 1, 1);
  const ball = new T.IcosahedronGeometry(1, 1);
  const ring = new T.RingGeometry(.88, 1, 36).rotateX(-Math.PI / 2);
  const square = new T.RingGeometry(.83, 1, 4).rotateZ(Math.PI / 4).rotateX(-Math.PI / 2);
  const hex = new T.RingGeometry(.86, 1, 6).rotateX(-Math.PI / 2);
  const crescent = new T.RingGeometry(.78, 1, 24, 1, 0, Math.PI * 1.15).rotateX(-Math.PI / 2);
  const trace = new T.RingGeometry(.985, 1, 40).rotateX(-Math.PI / 2);
  const holed = new T.ShaderMaterial({
    uniforms: { lightColor: { value: new T.Color(0xffffff) }, shadowColor: { value: new T.Color(0x756481) }, cut: { value: 0 } },
    vertexShader: 'varying vec3 n; varying vec3 p; void main(){p=position;n=normalize(normalMatrix*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec3 n; varying vec3 p; uniform vec3 lightColor; uniform vec3 shadowColor; uniform float cut; void main(){float h=fract(sin(dot(floor(p*13.),vec3(12.9898,78.233,39.346)))*43758.5453);if(h<cut)discard; float d=dot(normalize(n),normalize(vec3(-.4,.8,.6)));vec3 c=mix(shadowColor,lightColor,step(.15,d));c=mix(c,vec3(.12,.09,.22),1.-step(.26,abs(n.z)));gl_FragColor=vec4(c,1.); #include <colorspace_fragment> }'
      .replace('; #include', ';\n#include').replace('fragment> }','fragment>\n}')
  });
  const alive = [];
  const pool = [];
  const paint = (color, opacity = 1) => new T.MeshBasicMaterial({
    color, opacity, transparent: opacity < 1, depthWrite: opacity === 1,
    side: T.DoubleSide, toneMapped: false
  });

  function take(geometry, material) {
    const item = pool.pop() || new T.Mesh();
    item.geometry = geometry;
    item.material = material;
    item.visible = true;
    item.rotation.set(0, 0, 0);
    group.add(item);
    return item;
  }
  function release(fx) {
    for (const object of fx.objects) {
      group.remove(object);
      object.material.dispose();
      if (object === fx.rim && fx.annulus) object.geometry.dispose();
      pool.push(object);
    }
  }

  function trigger(event, fallbackSlot, actor, victim) {
    const slot = event.slot || fallbackSlot;
    const index = 'qwer'.indexOf(slot);
    if (index < 0 || !actor || alive.length >= (compact ? 4 : 14)) return false;
    const landed = impactEvents.has(event.k);
    if (!landed && !setupEvents.has(event.k)) return false;
    if (event.k === 'objEnd' && !event.boom) return false;
    const identity = getSkillIdentity(champion, slot);
    const [form, count, spread] = profiles[champion][index];
    const here = {
      x: landed ? victim?.x ?? event.x ?? event.x1 ?? actor.x : event.x ?? event.x1 ?? event.x0 ?? actor.x,
      y: landed ? victim?.y ?? event.y ?? event.y1 ?? actor.y : event.y ?? event.y1 ?? event.y0 ?? actor.y,
    };
    if (!Number.isFinite(here.x) || !Number.isFinite(here.y)) return false;
    const x = here.x / 100, z = here.y / 100;
    const color = identity?.primary ?? 0x59ddff;
    const accent = identity?.secondary ?? 0xf4faff;
    const duration = landed ? .58 : .48;
    const smoke = smokeForms.has(form);
    const objects = [];
    const annulus = Number.isFinite(event.inner) && event.inner > 0 && event.r > event.inner;
    const rimGeometry = annulus ? new T.RingGeometry(event.inner / event.r, 1, 48).rotateX(-Math.PI / 2) :
      form === 'pixel' || form === 'parcel' ? square :
      form === 'block' || form === 'plate' || form === 'net' ? hex :
      form === 'arc' || form === 'blade' ? crescent : ring;
    const rim = take(rimGeometry, paint(color, .78));
    rim.position.set(x, .047, z);
    objects.push(rim);
    const flash = take(ball, paint(0xffffff, .87));
    flash.position.set(x, landed ? .53 : .19, z);
    objects.push(flash);
    const outline = take(trace, paint(color, .42));
    const radius = (event.r || 0) / 100;
    outline.position.set(x, .031, z);
    outline.scale.set(radius, 1, radius);
    objects.push(outline);
    const pieces = Array.from({ length: compact && form !== 'smoke' ? Math.ceil(count * .54) : count }, (_, i) => {
      const geometry = smoke || form === 'water' || form === 'orb' ? ball : box;
      const material = form === 'smoke' ? holed.clone() : paint(i % 3 ? color : accent, smoke ? .46 : 1);
      const piece = take(geometry, material);
      objects.push(piece);
      return piece;
    });
    const direction = Number.isFinite(event.a) ? event.a : Number.isFinite(event.x1) && Number.isFinite(event.y1)
      ? Math.atan2(event.y1 - actor.y, event.x1 - actor.x) : 0;
    alive.push({ x, z, spread, form, pieces, objects, rim, flash, outline, radius, duration, t: 0, landed, direction, annulus });
    return true;
  }

  function update(dt, options) {
    for (let i = alive.length - 1; i >= 0; i--) {
      const fx = alive[i];
      fx.t += dt;
      const p = fx.t / fx.duration;
      if (p >= 1) { release(fx); alive.splice(i, 1); continue; }
      const out = 1 - (1 - p) ** 3;
      const scale = options.size || 1;
      const width = fx.annulus ? fx.radius : (.2 + out * fx.spread * 1.24) * scale;
      fx.rim.visible = options.wave;
      fx.rim.scale.set(width, 1, width);
      fx.rim.rotation.y = -fx.direction + p * (flightForms.has(fx.form) ? .85 : .25);
      fx.rim.material.opacity = (1 - p) * .72;
      fx.outline.visible = options.tell && fx.radius > 0;
      fx.outline.material.opacity = (1 - p) * .48;
      fx.flash.visible = !fx.annulus && (fx.landed ? options.flash && p < .19 : options.core && p < .13);
      fx.flash.scale.setScalar((fx.landed ? .28 : .16) * (1 - p) * scale);

      for (const [j, piece] of fx.pieces.entries()) {
        const a = flightForms.has(fx.form) ? fx.direction + (j / Math.max(1, fx.pieces.length - 1) - .5) * 2 : j * 2.39996;
        const stagger = Math.max(0, p - (j % 4) * .035);
        const radius = (j % 5 + 4) * .116;
        const ballistic = 4 * stagger * (1 - stagger);
        const stretch = flightForms.has(fx.form);
        const smoke = smokeForms.has(fx.form);
        const lifted = liftedForms.has(fx.form);
        const dist = fx.annulus ? fx.radius * (.57 + radius * .35) :
          fx.spread * radius * (smoke ? .24 + .46 * out : out) * scale;
        const y = smoke ? .29 + ballistic * .67 + (j % 4) * .073 : .09 + ballistic * (lifted ? .92 : .57);
        piece.visible = options.spray && p > 0 && j < Math.round(fx.pieces.length * (options.density || 18) / 18);
        piece.position.set(fx.x + Math.cos(a) * dist, y, fx.z + Math.sin(a) * dist);
        piece.rotation.set(stagger * (j % 4), -a, stagger * 4);
        const envelope = smoke ? (1 - (1 - Math.min(1, stagger * 4)) ** 3) * (1 - .48 * p) : (1 - .7 * p);
        const s = (smoke ? .26 : .104) * envelope * (.58 + radius * .5) * scale;
        piece.scale.set(s * (stretch ? 2.9 : 1), s * (lifted ? .44 : 1), s);
        if (fx.form === 'smoke') piece.material.uniforms.cut.value = Math.max(0, (p - .45) / .55);
      }
    }
  }

  return { trigger, update, get count() { return alive.length; }, dispose() {
    for (const fx of alive) release(fx);
    scene.remove(group);
    for (const geometry of [box, ball, ring, square, hex, crescent, trace]) geometry.dispose();
    holed.dispose();
  } };
}
