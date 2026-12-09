// Flipbook pool: 8-column sprite sheets from assets/moba/fb/*.webp (rows = height/128, frames = rows*8).
// Ground decals (flat) or camera-facing billboards sharing a single Texture per sheet via shader UV rect
// (zero texture cloning or per-instance GPU uploads). Objects are pooled by (flat, blend) mode.
const BASE = new URL('../../../assets/moba/fb/', import.meta.url).href;
const RING_BY_HUE = [['Blue', 0x39c2ff], ['Gold', 0xffd23f], ['Green', 0x7ed957], ['Orange', 0xff9800], ['Purple', 0xb084ff], ['White', 0xffffff]];
const BURST_HAS = new Set(['Blood', 'Blue', 'Fire', 'Green', 'Orange', 'White']);

const FLAT_VERT = `
  uniform vec4 uUvRect;
  varying vec2 vUv;
  void main() {
    vUv = uv * uUvRect.xy + uUvRect.zw;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const BILL_VERT = `
  uniform vec4 uUvRect;
  uniform float uRot;
  varying vec2 vUv;
  void main() {
    vUv = uv * uUvRect.xy + uUvRect.zw;
    vec4 mvPos = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
    vec2 sc = vec2(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz));
    float c = cos(uRot);
    float s = sin(uRot);
    vec2 p = vec2(position.x * c - position.y * s, position.x * s + position.y * c) * sc;
    mvPos.xy += p;
    gl_Position = projectionMatrix * mvPos;
  }
`;

const FLIP_FRAG = `
  uniform sampler2D uMap;
  uniform vec3 uColor;
  uniform float uOpacity;
  varying vec2 vUv;
  void main() {
    vec4 tex = texture2D(uMap, vUv);
    float a = tex.a * uOpacity;
    if (a < 0.004) discard;
    gl_FragColor = vec4(tex.rgb * uColor, a);
    #include <colorspace_fragment>
  }
`;

export function createFlipbooks(THREE, scene, { cap = 70, S = 0.01 } = {}) {
  const root = new THREE.Group(); root.name = 'fx-flipbooks'; scene.add(root);
  const loader = new THREE.TextureLoader();
  const sheets = new Map(), free = new Map(), live = [];
  const planeGeo = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
  const billGeo = new THREE.PlaneGeometry(1, 1);
  const dummyTex = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1);
  dummyTex.needsUpdate = true;
  const ringColors = RING_BY_HUE.map(([n, h]) => [n, new THREE.Color(h)]);
  const tc = new THREE.Color();

  function nearest(color) {
    tc.set(color ?? 0xffffff); let best = 'White', bd = 9;
    for (let i = 0; i < ringColors.length; i++) {
      const [n, o] = ringColors[i];
      const d = Math.hypot(tc.r - o.r, tc.g - o.g, tc.b - o.b);
      if (d < bd) { bd = d; best = n; }
    }
    return best;
  }
  const ringKey = (c) => 'ring' + nearest(c);
  const burstKey = (c) => { const k = nearest(c); return 'burst' + (BURST_HAS.has(k) ? k : k === 'Gold' ? 'Orange' : k === 'Purple' ? 'Blue' : 'White'); };

  function sheet(key) {
    let s = sheets.get(key);
    if (!s) {
      s = { key, tex: null, rows: 4, frames: 32, ready: false };
      s.tex = loader.load(BASE + key + '.webp', (t) => { s.rows = Math.max(1, Math.round(t.image.height / 128)); s.frames = s.rows * 8; s.ready = true; });
      s.tex.colorSpace = THREE.SRGBColorSpace; sheets.set(key, s);
    }
    return s;
  }
  function makeHandle(flat, add, mapTex) {
    const k = (flat ? 'f' : 's') + (add ? 'a' : 'n');
    const uniforms = {
      uMap: { value: mapTex || dummyTex },
      uColor: { value: new THREE.Color(0xffffff) },
      uOpacity: { value: 1 },
      uUvRect: { value: new THREE.Vector4(1 / 8, 1 / 4, 0, 0) },
      uRot: { value: 0 },
    };
    const mat = new THREE.ShaderMaterial({
      uniforms,
      vertexShader: flat ? FLAT_VERT : BILL_VERT,
      fragmentShader: FLIP_FRAG,
      transparent: true,
      blending: add ? THREE.AdditiveBlending : THREE.NormalBlending,
      depthWrite: false,
      side: flat ? THREE.DoubleSide : THREE.FrontSide,
      toneMapped: false,
    });
    const obj = new THREE.Mesh(flat ? planeGeo : billGeo, mat);
    obj.renderOrder = flat ? 3 : 11;
    return { k, obj, mat, u: uniforms, flat };
  }
  function acquire(sh, flat, add) {
    const k = (flat ? 'f' : 's') + (add ? 'a' : 'n'); const fl = free.get(k);
    if (fl && fl.length) {
      const h = fl.pop();
      h.u.uMap.value = sh ? sh.tex : dummyTex;
      return h;
    }
    return makeHandle(flat, add, sh ? sh.tex : dummyTex);
  }
  function release(it) {
    root.remove(it.h.obj);
    it.h.u.uMap.value = dummyTex;
    let fl = free.get(it.h.k); if (!fl) free.set(it.h.k, fl = []);
    if (fl.length < 16) fl.push(it.h); else it.h.mat.dispose();
  }

  /** opts: x,y (scene units: x, z), z height, size, color, dur, flat, loops, alpha, follow()->{x,y} sim px, delay, rot. Returns null if capped. */
  function flip(key, { x, y, z = 0.05, size = 1, color = 0xffffff, dur = 0.6, flat = false, loops = 1, alpha = 1, follow = null, delay = 0, rot = 0, add = true }) {
    if (live.length >= cap) return null;
    const sh = sheet(key), h = acquire(sh, flat, add), obj = h.obj;
    h.u.uColor.value.set(color); h.u.uOpacity.value = alpha;
    if (flat) { obj.scale.setScalar(size / 2); obj.rotation.y = rot; h.u.uRot.value = 0; }
    else { obj.scale.setScalar(size); obj.rotation.y = 0; h.u.uRot.value = rot; }
    obj.position.set(x, z, y); obj.visible = false; root.add(obj);
    const it = { t: -delay, dur, sh, h, loops, follow, z, kill: false, a: alpha, fade: dur * loops > 1.2 }; live.push(it);
    return it;
  }
  function update(dt) {
    for (let i = live.length - 1; i >= 0; i--) {
      const it = live[i]; it.t += dt; let dead = false;
      if (it.t >= 0 && it.sh.ready) {
        if (it.kill || it.t >= it.dur * it.loops) dead = true;
        else {
          const sh = it.sh, k = (it.t / it.dur) % 1, f = Math.min(sh.frames - 1, Math.floor(k * sh.frames));
          it.h.obj.visible = true;
          if (it.fade) it.h.u.uOpacity.value = it.a * Math.min(1, (it.dur * it.loops - it.t) / 0.25, it.t / 0.15 + 0.2);
          it.h.u.uUvRect.value.set(1 / 8, 1 / sh.rows, (f % 8) / 8, 1 - (Math.floor(f / 8) + 1) / sh.rows);
          if (it.follow) { const p = it.follow(); if (p) it.h.obj.position.set(p.x * S, it.z, p.y * S); }
        }
      } else if (it.t >= 0 && !it.kill) { it.w = (it.w || 0) + dt; it.t -= dt; if (it.w > 2.5) dead = true; } // sheet still loading: hold the animation so the first cast shows when it arrives
      else if (it.kill || it.t > 8 + it.dur) dead = true;
      if (dead) { release(it); live[i] = live[live.length - 1]; live.pop(); }
    }
  }
  function warmup(gl, cam, sc) {
    if (!gl || typeof gl.compile !== 'function' || !cam) return;
    const staged = [];
    for (const [flat, add] of [[false, true], [false, false], [true, true]]) {
      const h = acquire(null, flat, add);
      h.obj.position.set(0, -1000, 0);
      h.obj.scale.setScalar(1);
      h.obj.visible = true;
      root.add(h.obj);
      staged.push(h);
    }
    try { gl.compile(root, cam, sc || scene); } catch (_) { /* ignore */ }
    for (let i = 0; i < staged.length; i++) {
      const h = staged[i];
      h.obj.visible = false;
      h.obj.position.set(0, 0, 0);
      root.remove(h.obj);
      let fl = free.get(h.k); if (!fl) free.set(h.k, fl = []);
      if (fl.length < 16) fl.push(h); else h.mat.dispose();
    }
  }
  return {
    flip, update, warmup, preload: (keys) => keys.forEach(sheet), isReady: (k) => !!(sheets.get(k) && sheets.get(k).ready), ringKey, burstKey, get count() { return live.length; },
    dispose() { for (const it of live) release(it); live.length = 0; for (const l of free.values()) for (const h of l) h.mat.dispose(); free.clear(); for (const s of sheets.values()) s.tex.dispose(); sheets.clear(); dummyTex.dispose(); planeGeo.dispose(); billGeo.dispose(); scene.remove(root); },
  };
}
