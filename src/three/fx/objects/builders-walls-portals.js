/**
 * Sculpted, pooled 3D builders for deployed Walls, Barriers, Guides, Firewalls,
 * Portals (with paired 3D data-stream beams), and Beacons (Three.js r160).
 *
 * Each archetype renders in <= 3 draw calls and <= 300 triangles using
 * vertex-colored merged geometry, instanced sub-parts, and NaN-safe depth-faded
 * shaders with dynamic high/med <-> lite material swapping.
 *
 * Author: Duke Nguyen (duc.nguyen@onethesis.com)
 */

import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { DEPTH_FADE_GLSL, makeDepthUniforms } from '../vfx-kit/VfxShaders.js';

const SUPPORTED_KINDS = new Set(['wall', 'barrier', 'guide', 'firewall', 'portal', 'beacon']);
const OPEN_PORTAL_COL = 0x55efc4;
const ALLY_PORTAL_COL = 0x39c2ff;
const fin = Number.isFinite;

function createLocalCache(THREE) {
  const geoByKey = new Map();
  const matByKey = new Map();
  const geos = new Set();
  const mats = new Set();
  const texs = new Set();
  return {
    geo: (k, fn) => {
      let g = geoByKey.get(k);
      if (!g) { g = fn(); geoByKey.set(k, g); if (g) geos.add(g); }
      return g;
    },
    mat: (k, fn) => {
      let m = matByKey.get(k);
      if (!m) { m = fn(); matByKey.set(k, m); if (m) mats.add(m); }
      return m;
    },
    trackGeo: (g) => { if (g) geos.add(g); return g; },
    trackMat: (m) => { if (m) mats.add(m); return m; },
    trackTex: (t) => { if (t) texs.add(t); return t; },
    createScratchPrimitives() {
      const map = new Map();
      const get = (k, make) => {
        let g = map.get(k);
        if (!g) {
          const raw = make();
          g = raw.index ? raw.toNonIndexed() : raw;
          if (g !== raw) raw.dispose();
          if (!g.attributes.normal) g.computeVertexNormals();
          map.set(k, g);
        }
        return g;
      };
      const r = (v) => Math.round(v * 10000);
      return {
        box: (w, h, d) => get(`b:${r(w)},${r(h)},${r(d)}`, () => new THREE.BoxGeometry(w, h, d)),
        cyl: (rt, rb, h, seg = 8, openEnded = false) =>
          get(`c:${r(rt)},${r(rb)},${r(h)},${seg},${openEnded ? 1 : 0}`, () => new THREE.CylinderGeometry(rt, rb, h, seg, 1, openEnded)),
        oct: (rad, detail = 0) => get(`o:${r(rad)},${detail}`, () => new THREE.OctahedronGeometry(rad, detail)),
        torus: (R, tube, rSeg = 6, tSeg = 16, arc = Math.PI * 2) =>
          get(`t:${r(R)},${r(tube)},${rSeg},${tSeg},${r(arc)}`, () => new THREE.TorusGeometry(R, tube, rSeg, tSeg, arc)),
        plane: (w, h, ws = 1, hs = 1) => get(`p:${r(w)},${r(h)},${ws},${hs}`, () => new THREE.PlaneGeometry(w, h, ws, hs)),
        ring: (ri, ro, seg = 12) => get(`r:${r(ri)},${r(ro)},${seg}`, () => new THREE.RingGeometry(ri, ro, seg)),
        dispose() { for (const g of map.values()) g.dispose(); map.clear(); },
      };
    },
    dispose() {
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
      for (const t of texs) t.dispose();
      geos.clear();
      mats.clear();
      texs.clear();
      geoByKey.clear();
      matByKey.clear();
    },
  };
}

export function createWallPortalBuilders({
  THREE,
  root,
  sh = null,
  SH = null,
  S = 0.01,
  depthShared = null,
  isLite = false,
  cache = null,
  groundY = null,
}) {
  let lite = Boolean(isLite);
  let disposed = false;
  const gyAt = (wx, wz) => {
    if (typeof groundY !== 'function') return 0;
    const h = groundY(wx, wz);
    return fin(h) ? h : 0;
  };

  const ownCache = !cache;
  const resCache = cache || createLocalCache(THREE);

  // Scratch math objects: zero per-frame heap allocations inside update().
  const _mat4 = new THREE.Matrix4();
  const _pos = new THREE.Vector3();
  const _quat = new THREE.Quaternion();
  const _scale = new THREE.Vector3();
  const _euler = new THREE.Euler();
  const _col = new THREE.Color();

  // Resource tracking for clean disposal & dynamic lite-mode swapping.
  const ownedRoots = [];
  const swappables = []; // { mesh, hiMat, liteMat } | { mesh, pair }
  const activeRecs = new Set();
  const activePortals = new Set();

  const trackGeo = (g) => resCache.trackGeo(g);
  const trackMat = (m) => resCache.trackMat(m);
  const trackTex = (t) => resCache.trackTex(t);

  function registerSwap(mesh, hiMat, liteMat) {
    swappables.push({ mesh, hiMat, liteMat });
    mesh.material = lite ? liteMat : hiMat;
    return mesh;
  }

  function registerSolidSwap(mesh, pair) {
    swappables.push({ mesh, pair });
    mesh.material = ensureSolidMat(pair, lite);
    return mesh;
  }

  function makePool(make) {
    const free = [];
    return {
      get: () => free.pop() || make(),
      put: (item) => {
        item.group.visible = false;
        free.push(item);
      },
      free,
    };
  }

  function shapeP(type, x, y, sx, color, o = {}) {
    if (!sh || !SH || type == null) return null;
    return sh.add({
      type,
      x: x * S,
      y: y * S,
      z: o.z === undefined ? 0.07 : o.z,
      rot: o.rot || 0,
      sx,
      sz: o.sz,
      color,
      alpha: o.alpha === undefined ? 0.7 : o.alpha,
      dur: 0,
      prio: 1,
    });
  }

  function killShapes(list) {
    if (!list || !sh) return;
    for (let i = 0; i < list.length; i++) {
      if (list[i]) sh.kill(list[i]);
    }
    list.length = 0;
  }

  // ---------- Geometry Painting & Merging Helpers ----------

  function paintPart(rawGeo, hex, aoStrength = 0.22) {
    const g = rawGeo.index ? rawGeo.toNonIndexed() : rawGeo;
    if (g !== rawGeo) rawGeo.dispose();
    if (g.attributes.uv) g.deleteAttribute('uv');
    if (!g.attributes.normal) g.computeVertexNormals();

    const pos = g.attributes.position;
    const nrm = g.attributes.normal;
    const count = pos.count;
    let yMin = Infinity;
    let yMax = -Infinity;
    for (let i = 0; i < count; i++) {
      const y = pos.getY(i);
      if (y < yMin) yMin = y;
      if (y > yMax) yMax = y;
    }
    const span = Math.max(0.001, yMax - yMin);
    _col.setHex(hex);
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const t = (pos.getY(i) - yMin) / span;
      const ny = nrm ? nrm.getY(i) : 0.4;
      const shade = 1.0 - aoStrength * (1.0 - t) * 0.65 + ny * 0.1;
      const f = Math.max(0.55, Math.min(1.12, shade));
      arr[i * 3] = Math.min(1, _col.r * f);
      arr[i * 3 + 1] = Math.min(1, _col.g * f);
      arr[i * 3 + 2] = Math.min(1, _col.b * f);
    }
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    return g;
  }

  function mergePainted(parts) {
    const merged = parts.length === 1 ? parts[0] : mergeGeometries(parts, false);
    if (parts.length > 1) {
      for (let i = 0; i < parts.length; i++) parts[i].dispose();
    }
    return trackGeo(merged);
  }

  // Init-time primitive cache shared across sculpted archetypes, disposed once geometries are merged.
  const prim = resCache.createScratchPrimitives();

  function boxP(w, h, d, x, y, z, hex, rx = 0, ry = 0, rz = 0, ao = 0.22) {
    const g = prim.box(w, h, d).clone();
    if (rx) g.rotateX(rx);
    if (ry) g.rotateY(ry);
    if (rz) g.rotateZ(rz);
    g.translate(x, y, z);
    return paintPart(g, hex, ao);
  }

  function cylP(rt, rb, h, seg, x, y, z, hex, rx = 0, ry = 0, rz = 0, openEnded = false, ao = 0.22) {
    const g = prim.cyl(rt, rb, h, seg, openEnded).clone();
    if (rx) g.rotateX(rx);
    if (ry) g.rotateY(ry);
    if (rz) g.rotateZ(rz);
    g.translate(x, y, z);
    return paintPart(g, hex, ao);
  }

  function octP(r, sx, sy, sz, x, y, z, hex, ao = 0.16) {
    const g = prim.oct(r, 0).clone();
    g.scale(sx, sy, sz);
    g.translate(x, y, z);
    return paintPart(g, hex, ao);
  }

  // ---------- Procedural Canvas Textures (Lite Fallbacks & Hazard Trim) ----------

  function mkCanvasTex(w, h, draw, repeatX = false) {
    if (typeof document === 'undefined') return null;
    const cv = document.createElement('canvas');
    cv.width = w;
    cv.height = h;
    const ctx = cv.getContext('2d');
    if (ctx) draw(ctx, w, h);
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    if (repeatX) {
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      tex.repeat.set(3, 1);
    }
    return trackTex(tex);
  }

  const hazardTex = mkCanvasTex(64, 32, (g, w, h) => {
    g.fillStyle = '#f2c230';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#1b1f28';
    for (let x = -h; x < w + h; x += 16) {
      g.beginPath();
      g.moveTo(x, h);
      g.lineTo(x + 8, h);
      g.lineTo(x + 8 + h, 0);
      g.lineTo(x + h, 0);
      g.closePath();
      g.fill();
    }
  }, true);

  const pixelLiteTex = mkCanvasTex(128, 64, (g, w, h) => {
    const bg = g.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, 'rgba(57,194,255,0.42)');
    bg.addColorStop(0.5, 'rgba(57,194,255,0.16)');
    bg.addColorStop(1, 'rgba(255,79,163,0.34)');
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(130,225,255,0.42)';
    g.lineWidth = 1;
    for (let x = 0; x <= w; x += 16) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
    for (let y = 0; y <= h; y += 16) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    const rails = [
      { y: h * 0.14, col: '#7ef3ff' },
      { y: h * 0.48, col: '#ff7bc4' },
      { y: h * 0.80, col: '#7ef3ff' },
    ];
    for (let i = 0; i < rails.length; i++) {
      g.fillStyle = rails[i].col;
      g.fillRect(0, rails[i].y - 2, w, 4);
    }
  });

  const wireLiteTex = mkCanvasTex(128, 48, (g, w, h) => {
    g.fillStyle = 'rgba(57,194,255,0.22)';
    g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(235,250,255,0.9)';
    g.fillRect(0, 1, w, 2);
    g.fillRect(0, h - 3, w, 2);
    g.strokeStyle = 'rgba(220,250,255,0.88)';
    g.lineWidth = 3;
    for (let x = 10; x < w; x += 24) {
      g.beginPath();
      g.moveTo(x, 10);
      g.lineTo(x + 10, h * 0.5);
      g.lineTo(x, h - 10);
      g.stroke();
    }
  });

  const hexLiteTex = mkCanvasTex(128, 64, (g, w, h) => {
    const bg = g.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, 'rgba(255,64,86,0.46)');
    bg.addColorStop(0.5, 'rgba(180,22,42,0.28)');
    bg.addColorStop(1, 'rgba(255,90,64,0.52)');
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(255,155,155,0.82)';
    g.lineWidth = 1.6;
    const r = 10;
    const dx = r * 1.5;
    const dy = r * Math.sqrt(3);
    for (let row = -1; row < 6; row++) {
      for (let col = -1; col < 10; col++) {
        const cx = col * dx;
        const cy = row * dy + (col & 1 ? dy * 0.5 : 0);
        g.beginPath();
        for (let k = 0; k < 6; k++) {
          const a = (k * Math.PI) / 3;
          const px = cx + Math.cos(a) * r;
          const py = cy + Math.sin(a) * r;
          if (k === 0) g.moveTo(px, py);
          else g.lineTo(px, py);
        }
        g.closePath();
        g.stroke();
      }
    }
  });

  const treeRootLiteTex = mkCanvasTex(128, 32, (g, w, h) => {
    const gr = g.createRadialGradient(w * 0.5, h * 0.5, 4, w * 0.5, h * 0.5, w * 0.5);
    gr.addColorStop(0, 'rgba(65,240,175,0.62)');
    gr.addColorStop(0.65, 'rgba(22,160,120,0.28)');
    gr.addColorStop(1, 'rgba(10,60,55,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(130,255,205,0.7)';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(10, h * 0.5);
    g.lineTo(w - 10, h * 0.5);
    g.stroke();
  });

  const sqlLiteTex = mkCanvasTex(128, 128, (g, w, h) => {
    const cx = w * 0.5;
    const cy = h * 0.5;
    const gr = g.createRadialGradient(cx, cy, 4, cx, cy, 58);
    gr.addColorStop(0, 'rgba(235,255,250,0.92)');
    gr.addColorStop(0.42, 'rgba(140,255,235,0.52)');
    gr.addColorStop(0.82, 'rgba(100,220,255,0.75)');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr;
    g.beginPath();
    g.arc(cx, cy, 58, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.9)';
    g.lineWidth = 3;
    for (const r of [24, 40, 52]) {
      g.beginPath();
      g.arc(cx, cy, r, 0.2, Math.PI * 1.65);
      g.stroke();
    }
  });

  const wifiLiteTex = mkCanvasTex(64, 128, (g, w, h) => {
    const bg = g.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, 'rgba(255,255,255,0)');
    bg.addColorStop(0.5, 'rgba(255,255,255,0.45)');
    bg.addColorStop(1, 'rgba(255,255,255,0.82)');
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,255,255,0.95)';
    for (let y = 18; y < h; y += 28) g.fillRect(0, y, w, 5);
  });

  const linkLiteTex = mkCanvasTex(128, 16, (g, w, h) => {
    const bg = g.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, 'rgba(255,255,255,0)');
    bg.addColorStop(0.5, 'rgba(255,255,255,0.55)');
    bg.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,255,255,0.95)';
    for (let x = 6; x < w; x += 22) g.fillRect(x, 4, 11, h - 8);
  });

  const flagLiteTex = mkCanvasTex(128, 64, (g, w, h) => {
    g.fillStyle = '#2556a8';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#f2c14e';
    g.fillRect(0, 0, w, 8);
    g.fillRect(0, h - 8, w, 8);
    g.beginPath();
    g.moveTo(0, h * 0.25);
    g.lineTo(w * 0.42, h * 0.5);
    g.lineTo(0, h * 0.75);
    g.closePath();
    g.fill();
  });

  // ---------- Shared Solid Material Pairs (Lazy Standard <-> Lambert) ----------

  function makeSolidMatPair({ metalness = 0.45, roughness = 0.42, emissive = 0x000000, emissiveIntensity = 0.0, map = null, vertexColors = true, side = THREE.FrontSide }) {
    const hiOpts = {
      vertexColors,
      map,
      metalness,
      roughness,
      emissive,
      emissiveIntensity,
      side,
    };
    const loOpts = {
      vertexColors,
      map,
      emissive,
      emissiveIntensity: emissiveIntensity * 0.8,
      side,
    };
    return {
      hiOpts,
      loOpts,
      hi: lite ? null : trackMat(new THREE.MeshStandardMaterial(hiOpts)),
      lo: lite ? trackMat(new THREE.MeshLambertMaterial(loOpts)) : null,
    };
  }

  function ensureSolidMat(pair, useLite) {
    if (useLite) {
      if (!pair.lo) pair.lo = trackMat(new THREE.MeshLambertMaterial(pair.loOpts));
      return pair.lo;
    }
    if (!pair.hi) pair.hi = trackMat(new THREE.MeshStandardMaterial(pair.hiOpts));
    return pair.hi;
  }

  const brushedSteelPair = makeSolidMatPair({ metalness: 0.68, roughness: 0.32, emissive: 0x0e2230, emissiveIntensity: 0.18 });
  const dataTreePair = makeSolidMatPair({ metalness: 0.18, roughness: 0.48, emissive: 0x0b4c3a, emissiveIntensity: 0.35 });
  const neuralStrutPair = makeSolidMatPair({ metalness: 0.25, roughness: 0.35, emissive: 0x1ee8a8, emissiveIntensity: 0.65 });
  const wireSteelPair = makeSolidMatPair({ metalness: 0.55, roughness: 0.28, emissive: 0x183c54, emissiveIntensity: 0.24 });
  const obsidianArmorPair = makeSolidMatPair({ metalness: 0.52, roughness: 0.38, emissive: 0x2b0a12, emissiveIntensity: 0.28 });
  const hazardCurbPair = makeSolidMatPair({ metalness: 0.25, roughness: 0.52, map: hazardTex, vertexColors: false });
  const routerChassisPair = makeSolidMatPair({ metalness: 0.58, roughness: 0.32, emissive: 0x093530, emissiveIntensity: 0.28 });
  const floppyPair = makeSolidMatPair({ metalness: 0.34, roughness: 0.36, emissive: 0x102848, emissiveIntensity: 0.24 });
  const obeliskPair = makeSolidMatPair({ metalness: 0.48, roughness: 0.34, emissive: 0x1e2b45, emissiveIntensity: 0.22 });
  const glowHandlePair = makeSolidMatPair({ metalness: 0.2, roughness: 0.25, emissive: 0x39c2ff, emissiveIntensity: 0.85 });
  const sparklePair = makeSolidMatPair({ metalness: 0.15, roughness: 0.2, emissive: 0x55efc4, emissiveIntensity: 0.9 });

  // ---------- Custom NaN-Safe Shader Material Factories ----------

  const COMMON_VS = /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `;

  function makePixelCurtainMat() {
    return trackMat(new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: {
        ...makeDepthUniforms(depthShared),
        uColor: { value: new THREE.Color(0x39c2ff) },
        uAccent: { value: new THREE.Color(0xff4fa3) },
        uLength: { value: 3.0 },
        uTime: { value: 0 },
        uOpacity: { value: 0.85 },
      },
      vertexShader: COMMON_VS,
      fragmentShader: /* glsl */ `
        precision highp float;
        ${DEPTH_FADE_GLSL}
        uniform vec3 uColor;
        uniform vec3 uAccent;
        uniform float uLength;
        uniform float uTime;
        uniform float uOpacity;
        varying vec2 vUv;
        void main() {
          if (uOpacity <= 0.002) discard;
          float len = max(0.5, uLength);
          vec2 g = vec2(vUv.x * len * 2.2 - uTime * 0.45, vUv.y * 2.6);
          vec2 f = abs(fract(g) - 0.5);
          float gridLine = smoothstep(0.46, 0.50, max(f.x, f.y));

          // Three crisp horizontal laser scan rails.
          float r1 = exp(-pow((vUv.y - 0.20) * 28.0, 2.0));
          float r2 = exp(-pow((vUv.y - 0.55) * 28.0, 2.0));
          float r3 = exp(-pow((vUv.y - 0.88) * 28.0, 2.0));
          float pkt1 = 0.72 + 0.28 * sin(vUv.x * len * 4.5 - uTime * 7.5);
          float pkt2 = 0.72 + 0.28 * sin(vUv.x * len * 4.5 + uTime * 6.2 + 2.1);
          float rails = r1 * pkt1 + r2 * pkt2 + r3 * pkt1;

          float depthDiff = getSceneDepthDiff();
          float softFade = uHasDepth > 0.5 ? smoothstep(0.0, 0.18, depthDiff) : 1.0;
          float contactRim = (1.0 - smoothstep(0.0, 0.42, depthDiff)) * step(0.5, uHasDepth);

          float edgeFade = smoothstep(0.0, 0.04, vUv.x) * smoothstep(1.0, 0.96, vUv.x);
          vec3 railCol = mix(uColor, uAccent, clamp(r2 * 0.85 + (1.0 - vUv.y) * 0.25, 0.0, 1.0));
          vec3 col = uColor * (0.24 + gridLine * 0.55) + railCol * rails * 1.35 + mix(uColor, vec3(1.0), 0.5) * contactRim * 0.95;
          col = clamp(col, vec3(0.0), vec3(1.75));
          float a = clamp((0.18 + gridLine * 0.28 + rails * 0.78 + contactRim * 0.45) * edgeFade * softFade * uOpacity, 0.0, 1.0);
          if (a < 0.006) discard;
          gl_FragColor = vec4(col, a);
        }
      `,
    }));
  }

  function makeTreeRootMat() {
    return trackMat(new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uColor: { value: new THREE.Color(0x2ce69b) },
        uLength: { value: 3.0 },
        uTime: { value: 0 },
        uOpacity: { value: 0.72 },
      },
      vertexShader: COMMON_VS,
      fragmentShader: /* glsl */ `
        precision highp float;
        uniform vec3 uColor;
        uniform float uLength;
        uniform float uTime;
        uniform float uOpacity;
        varying vec2 vUv;
        void main() {
          if (uOpacity <= 0.002) discard;
          vec2 p = (vUv - 0.5) * 2.0;
          float oval = 1.0 - smoothstep(0.55, 1.0, length(p));
          float rim = smoothstep(0.70, 0.88, length(p)) * (1.0 - smoothstep(0.88, 1.0, length(p)));
          float len = max(0.5, uLength);
          float vein = exp(-pow(abs(p.y + 0.25 * sin(vUv.x * len * 5.0 - uTime * 2.2)) * 6.0, 2.0));
          float pulse = 0.75 + 0.25 * sin(vUv.x * len * 4.0 - uTime * 5.0);
          vec3 col = uColor * (0.32 + vein * 0.95 * pulse + rim * 1.1);
          col = clamp(col, vec3(0.0), vec3(1.55));
          float a = clamp((oval * 0.34 + vein * 0.42 * oval + rim * 0.65) * uOpacity, 0.0, 1.0);
          if (a < 0.006) discard;
          gl_FragColor = vec4(col, a);
        }
      `,
    }));
  }

  function makeWireRibbonMat() {
    return trackMat(new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: {
        ...makeDepthUniforms(depthShared),
        uColor: { value: new THREE.Color(0x39c2ff) },
        uLength: { value: 3.0 },
        uTime: { value: 0 },
        uOpacity: { value: 0.85 },
      },
      vertexShader: COMMON_VS,
      fragmentShader: /* glsl */ `
        precision highp float;
        ${DEPTH_FADE_GLSL}
        uniform vec3 uColor;
        uniform float uLength;
        uniform float uTime;
        uniform float uOpacity;
        varying vec2 vUv;
        void main() {
          if (uOpacity <= 0.002) discard;
          float len = max(0.5, uLength);
          float border = smoothstep(0.41, 0.49, abs(vUv.y - 0.5));
          float cy = abs(vUv.y - 0.5) * 2.0;
          float chevPhase = fract(vUv.x * len * 1.85 - cy * 0.52 - uTime * 2.4);
          float chev = smoothstep(0.32, 0.42, chevPhase) * (1.0 - smoothstep(0.56, 0.66, chevPhase)) * (1.0 - smoothstep(0.75, 0.94, cy));
          float edgeFade = smoothstep(0.0, 0.03, vUv.x) * smoothstep(1.0, 0.97, vUv.x);
          float depthDiff = getSceneDepthDiff();
          float softFade = uHasDepth > 0.5 ? smoothstep(0.0, 0.15, depthDiff) : 1.0;

          vec3 white = vec3(0.92, 0.98, 1.0);
          vec3 col = mix(uColor, white, clamp(border * 0.75 + chev * 0.65, 0.0, 1.0)) * (0.35 + border * 0.95 + chev * 1.05);
          col = clamp(col, vec3(0.0), vec3(1.65));
          float a = clamp((0.20 + border * 0.68 + chev * 0.62) * edgeFade * softFade * uOpacity, 0.0, 1.0);
          if (a < 0.006) discard;
          gl_FragColor = vec4(col, a);
        }
      `,
    }));
  }

  function makeFirewallHexMat() {
    return trackMat(new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: {
        ...makeDepthUniforms(depthShared),
        uColor: { value: new THREE.Color(0xff384c) },
        uLength: { value: 3.0 },
        uTime: { value: 0 },
        uOpacity: { value: 0.9 },
      },
      vertexShader: COMMON_VS,
      fragmentShader: /* glsl */ `
        precision highp float;
        ${DEPTH_FADE_GLSL}
        uniform vec3 uColor;
        uniform float uLength;
        uniform float uTime;
        uniform float uOpacity;
        varying vec2 vUv;

        float hexDist(vec2 p) {
          p = abs(p);
          return max(dot(p, normalize(vec2(1.0, 1.7320508))), p.x);
        }

        float hexEdge(vec2 uv) {
          vec2 r = vec2(1.0, 1.7320508);
          vec2 h = r * 0.5;
          vec2 a = mod(uv, r) - h;
          vec2 b = mod(uv - h, r) - h;
          vec2 gv = dot(a, a) < dot(b, b) ? a : b;
          return 0.5 - hexDist(gv);
        }

        void main() {
          if (uOpacity <= 0.002) discard;
          float len = max(0.5, uLength);
          vec2 huv = vec2(vUv.x * len * 3.1, vUv.y * 3.9);
          float d = hexEdge(huv);
          float hexLine = 1.0 - smoothstep(0.03, 0.11, d);
          float scan = exp(-pow((fract(vUv.y - uTime * 0.55) - 0.5) * 7.0, 2.0));
          float alert = 0.78 + 0.22 * sin(uTime * 6.5 + vUv.x * 6.0);
          float frame = smoothstep(0.44, 0.50, abs(vUv.y - 0.5));

          float depthDiff = getSceneDepthDiff();
          float softFade = uHasDepth > 0.5 ? smoothstep(0.0, 0.16, depthDiff) : 1.0;
          float contactRim = (1.0 - smoothstep(0.0, 0.45, depthDiff)) * step(0.5, uHasDepth);

          vec3 hot = vec3(1.0, 0.52, 0.24);
          vec3 col = uColor * (0.28 + hexLine * 0.95 * alert + frame * 0.85) + hot * (scan * hexLine * 0.85 + contactRim * 0.9);
          col = clamp(col, vec3(0.0), vec3(1.75));
          float a = clamp((0.24 + hexLine * 0.58 + frame * 0.45 + contactRim * 0.42) * softFade * uOpacity, 0.0, 1.0);
          if (a < 0.006) discard;
          gl_FragColor = vec4(col, a);
        }
      `,
    }));
  }

  function makeSqlCoreMat() {
    return trackMat(new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uColor: { value: new THREE.Color(OPEN_PORTAL_COL) },
        uTime: { value: 0 },
        uOpacity: { value: 0.92 },
      },
      vertexShader: COMMON_VS,
      fragmentShader: /* glsl */ `
        precision highp float;
        uniform vec3 uColor;
        uniform float uTime;
        uniform float uOpacity;
        varying vec2 vUv;
        void main() {
          if (uOpacity <= 0.002) discard;
          vec2 p = (vUv - 0.5) * 2.0;
          float r = length(p);
          if (r > 0.98) discard;
          float ang = atan(p.y, p.x);
          float swirl = 0.5 + 0.5 * sin(ang * 3.0 + r * 9.5 - uTime * 4.4);
          float ring1 = exp(-pow((r - 0.78) * 14.0, 2.0)) * (0.55 + 0.45 * step(0.0, sin(ang * 6.0 - uTime * 3.0)));
          float ring2 = exp(-pow((r - 0.50) * 15.0, 2.0)) * (0.55 + 0.45 * step(0.0, sin(ang * 4.0 + uTime * 3.8)));
          float core = exp(-r * r * 5.2);
          float outerRim = smoothstep(0.84, 0.95, r) * (1.0 - smoothstep(0.95, 0.99, r));

          vec3 white = vec3(0.92, 1.0, 0.98);
          vec3 col = mix(uColor, white, clamp(core * 0.7 + outerRim * 0.65, 0.0, 1.0)) * (0.34 + swirl * 0.42 + ring1 * 0.95 + ring2 * 0.85 + core * 0.9 + outerRim * 1.15);
          col = clamp(col, vec3(0.0), vec3(1.7));
          float a = clamp((0.26 + swirl * 0.25 + ring1 * 0.52 + ring2 * 0.46 + core * 0.55 + outerRim * 0.75) * (1.0 - smoothstep(0.92, 0.99, r)) * uOpacity, 0.0, 1.0);
          if (a < 0.006) discard;
          gl_FragColor = vec4(col, a);
        }
      `,
    }));
  }

  function makeRouterCoreMat() {
    return trackMat(new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: {
        ...makeDepthUniforms(depthShared),
        uColor: { value: new THREE.Color(OPEN_PORTAL_COL) },
        uTime: { value: 0 },
        uOpacity: { value: 0.82 },
      },
      vertexShader: COMMON_VS,
      fragmentShader: /* glsl */ `
        precision highp float;
        ${DEPTH_FADE_GLSL}
        uniform vec3 uColor;
        uniform float uTime;
        uniform float uOpacity;
        varying vec2 vUv;
        void main() {
          if (uOpacity <= 0.002) discard;
          float wave = fract(vUv.y * 3.4 - uTime * 1.45);
          float band = exp(-pow((wave - 0.25) * 8.5, 2.0));
          float sector = 0.65 + 0.35 * sin(vUv.x * 25.13274 + uTime * 2.6);
          float vFade = smoothstep(0.0, 0.14, vUv.y) * smoothstep(1.0, 0.18, vUv.y);
          float depthDiff = getSceneDepthDiff();
          float softFade = uHasDepth > 0.5 ? smoothstep(0.0, 0.16, depthDiff) : 1.0;

          vec3 col = mix(uColor, vec3(0.9, 1.0, 0.98), band * 0.45) * (0.28 + band * 1.15) * sector;
          col = clamp(col, vec3(0.0), vec3(1.65));
          float a = clamp((0.18 + band * 0.68) * vFade * softFade * uOpacity, 0.0, 1.0);
          if (a < 0.006) discard;
          gl_FragColor = vec4(col, a);
        }
      `,
    }));
  }

  function makePortalLinkMat(isRouter) {
    return trackMat(new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uColor: { value: new THREE.Color(OPEN_PORTAL_COL) },
        uLength: { value: 4.0 },
        uTime: { value: 0 },
        uOpacity: { value: 0.82 },
        uMode: { value: isRouter ? 1.0 : 0.0 },
      },
      vertexShader: COMMON_VS,
      fragmentShader: /* glsl */ `
        precision highp float;
        uniform vec3 uColor;
        uniform float uLength;
        uniform float uTime;
        uniform float uOpacity;
        uniform float uMode;
        varying vec2 vUv;
        void main() {
          if (uOpacity <= 0.002) discard;
          float len = max(0.5, uLength);
          float core = 1.0 - abs(vUv.y * 2.0 - 1.0);
          core = pow(max(0.0, core), 1.6);
          float endFade = smoothstep(0.0, 0.07, vUv.x) * smoothstep(1.0, 0.93, vUv.x);

          // Stack: smooth bi-directional SQL stream; Router: crisp Cat6 Ethernet packets.
          float sqlFwd = 0.5 + 0.5 * sin(vUv.x * len * 3.8 - uTime * 8.0);
          float sqlRev = 0.5 + 0.5 * sin(vUv.x * len * 5.2 + uTime * 6.0);
          float sqlPulse = 0.35 + 0.65 * max(sqlFwd * sqlFwd, sqlRev * sqlRev * 0.75);

          float pktA = step(0.45, fract(vUv.x * len * 1.6 - uTime * 2.6));
          float pktB = step(0.70, fract(vUv.x * len * 2.4 + uTime * 1.9));
          float cat6Pulse = 0.25 + 0.85 * max(pktA, pktB);

          float stream = mix(sqlPulse, cat6Pulse, uMode);
          vec3 col = mix(uColor, vec3(0.95, 1.0, 1.0), core * stream * 0.45) * (0.45 + stream * 1.05);
          col = clamp(col, vec3(0.0), vec3(1.65));
          float a = clamp(core * stream * endFade * uOpacity, 0.0, 1.0);
          if (a < 0.006) discard;
          gl_FragColor = vec4(col, a);
        }
      `,
    }));
  }

  function makeFlagMat() {
    return trackMat(new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 },
        uPhase: { value: 0 },
      },
      vertexShader: /* glsl */ `
        uniform float uTime;
        uniform float uPhase;
        varying vec2 vUv;
        varying float vWave;
        void main() {
          vUv = uv;
          vec3 p = position;
          float amp = uv.x * uv.x * 0.095;
          float w = sin(uv.x * 8.5 - uTime * 6.8 + uPhase);
          p.z += w * amp;
          p.y += cos(uv.x * 5.0 - uTime * 5.4 + uPhase) * amp * 0.25;
          vWave = w;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        precision highp float;
        varying vec2 vUv;
        varying float vWave;
        void main() {
          vec3 navy = vec3(0.14, 0.35, 0.72);
          vec3 gold = vec3(0.97, 0.77, 0.26);
          float border = step(0.84, vUv.y) + step(vUv.y, 0.16);
          float chev = step(vUv.x, 0.42 - abs(vUv.y - 0.5) * 0.82);
          float stripe = step(0.45, vUv.y) * step(vUv.y, 0.55) * step(0.44, vUv.x);
          float isGold = clamp(border + chev + stripe * 0.6, 0.0, 1.0);
          vec3 base = mix(navy, gold, isGold);
          float shade = 0.88 + 0.14 * vWave;
          gl_FragColor = vec4(base * shade, 1.0);
        }
      `,
    }));
  }

  // ---------- Sculpted Shared Geometries (All <= 300 tris / archetype) ----------

  // 1. pixel.Q — CSS Laser Fence geometries.
  const pixelPylonGeo = mergePainted([
    boxP(0.22, 0.10, 0.26, 0, 0.05, 0, 0x3b4454), // beveled foot
    boxP(0.13, 1.04, 0.14, 0, 0.57, 0, 0xc8d4e3), // brushed aluminum caliper shaft
    boxP(0.17, 0.08, 0.18, 0, 1.10, 0, 0x455064), // top caliper cap
    boxP(0.12, 0.05, 0.06, 0.08, 0.98, 0, 0x39c2ff, 0, 0, 0, 0.05), // upper '[' bracket arm
    boxP(0.12, 0.05, 0.06, 0.08, 0.22, 0, 0xff4fa3, 0, 0, 0, 0.05), // lower '[' bracket arm
    boxP(0.05, 0.20, 0.05, 0.07, 0.60, 0, 0x7ef3ff, 0, 0, 0, 0.05), // mid laser emitter lens
  ]);
  const pixelHandleGeo = mergePainted([
    boxP(0.11, 0.11, 0.11, 0, 0, 0, 0xffffff, 0, Math.PI * 0.25, 0, 0.08),
  ]);
  const pixelCurtainGeo = trackGeo(new THREE.PlaneGeometry(1, 1.06).translate(0, 0.56, 0));

  // 2. model.E — Random Forest Decision-Tree Lattice geometries.
  const decisionTreeGeo = mergePainted([
    cylP(0.042, 0.085, 0.56, 4, 0, 0.28, 0, 0x1c4a46, 0, Math.PI * 0.25, 0, true), // tapered trunk
    cylP(0.028, 0.042, 0.42, 4, -0.14, 0.68, 0.02, 0x20685c, 0, 0, 0.55, true), // left branch
    cylP(0.028, 0.042, 0.42, 4, 0.14, 0.68, -0.02, 0x20685c, 0, 0, -0.55, true), // right branch
    octP(0.19, 1.15, 0.95, 1.15, 0, 1.02, 0, 0x2ee69a, 0.14), // crown leaf node
    octP(0.13, 1.05, 0.9, 1.05, -0.24, 0.84, 0.04, 0x45f7b8, 0.14), // left leaf node
    octP(0.13, 1.05, 0.9, 1.05, 0.24, 0.84, -0.04, 0x1ed48a, 0.14), // right leaf node
  ]);
  const neuralStrutsGeo = mergePainted([
    boxP(0.96, 0.036, 0.036, 0, 0.52, 0, 0x4ef7c2, 0, 0, 0.14, 0.06),
    boxP(0.96, 0.036, 0.036, 0, 0.72, 0, 0x2fdba4, 0, 0, -0.14, 0.06),
    boxP(0.98, 0.028, 0.028, 0, 0.92, 0, 0x7effd8, 0, 0, 0, 0.04),
  ]);
  const treeRootGeo = trackGeo(new THREE.PlaneGeometry(1, 0.88).rotateX(-Math.PI * 0.5).translate(0, 0.04, 0));

  // 3. wire.W — Auto Layout Alignment Guide geometries.
  const wireCaliperGeo = mergePainted([
    boxP(0.08, 0.10, 0.48, 0, 0.05, 0, 0xe8f1fa), // precision T-bar base
    boxP(0.07, 0.78, 0.10, 0, 0.42, 0, 0xd8e4f0), // vertical caliper stem
    boxP(0.16, 0.06, 0.12, 0.05, 0.78, 0, 0x39c2ff, 0, 0, 0, 0.06), // top cyan jaw
    octP(0.075, 1, 1, 1, 0, 0.90, 0, 0xff5fa2, 0.06), // Figma spacing anchor node
  ]);
  const wireNotchGeo = mergePainted([
    boxP(0.026, 0.48, 0.05, 0, 0.26, 0, 0xf2f8ff, 0, 0, 0, 0.08),
    octP(0.048, 1, 1.2, 1, 0, 0.56, 0, 0x5fe3ff, 0.05),
  ]);
  const wireRibbonGeo = (() => {
    const v = prim.plane(1, 0.56).clone().translate(0, 0.34, 0);
    const h = prim.plane(1, 0.42).clone().rotateX(-Math.PI * 0.5).translate(0, 0.05, 0);
    const merged = mergeGeometries([v, h], false);
    v.dispose();
    h.dispose();
    return trackGeo(merged);
  })();

  // 4. mod.W — Rules of Engagement Firewall Gate geometries.
  const firewallPylonGeo = mergePainted([
    boxP(0.32, 0.16, 0.38, 0, 0.08, 0, 0xf2c230), // yellow hazard foot trim
    boxP(0.24, 1.18, 0.28, -0.02, 0.68, 0, 0x1e222c, 0, 0, -0.08), // slanted obsidian armored pylon
    boxP(0.16, 0.72, 0.32, -0.10, 0.42, 0, 0x2a303e, 0, 0, -0.22), // outer armored buttress
    boxP(0.08, 0.12, 0.22, 0.08, 1.04, 0, 0xff384c, 0, 0, 0, 0.04), // crimson visor slit
    boxP(0.22, 0.10, 0.24, -0.04, 1.28, 0, 0x161922), // top armor cap
    boxP(0.10, 0.07, 0.10, -0.04, 1.36, 0, 0xff4f5f, 0, 0, 0, 0.04), // red alert beacon
  ]);
  const firewallCurbGeo = (() => {
    const curb = prim.box(1, 0.14, 0.24).clone().translate(0, 0.07, 0);
    const beam = prim.box(1, 0.09, 0.16).clone().translate(0, 1.24, 0);
    const merged = mergeGeometries([curb, beam], false);
    curb.dispose();
    beam.dispose();
    return trackGeo(merged);
  })();
  const firewallPanelGeo = trackGeo(new THREE.PlaneGeometry(1, 1.12).translate(0, 0.66, 0));

  // 5. stack.E — Database Server Gateway Arch geometries.
  const stackArchGeo = mergePainted([
    (() => {
      const g = prim.torus(0.68, 0.082, 5, 12, Math.PI).clone();
      g.translate(0, 0.52, 0);
      return paintPart(g, 0xc2cfde, 0.22);
    })(),
    boxP(0.28, 0.56, 0.34, -0.68, 0.28, 0, 0x2b3444), // left server rack plinth
    boxP(0.28, 0.56, 0.34, 0.68, 0.28, 0, 0x2b3444), // right server rack plinth
    boxP(0.06, 0.36, 0.36, -0.68, 0.30, 0, 0x55efc4, 0, 0, 0, 0.05), // left LED strip
    boxP(0.06, 0.36, 0.36, 0.68, 0.30, 0, 0x55efc4, 0, 0, 0, 0.05), // right LED strip
    boxP(0.26, 0.14, 0.22, 0, 1.24, 0, 0x3b485e), // top server keystone
    boxP(0.18, 0.05, 0.24, 0, 1.24, 0, 0x39c2ff, 0, 0, 0, 0.05), // keystone indicator
  ]);
  const stackCoreGeo = trackGeo(new THREE.CircleGeometry(0.62, 16).translate(0, 0.62, 0));
  const stackRingGeo = (() => {
    const ring = prim.ring(0.68, 0.78, 12).clone().rotateX(-Math.PI * 0.5).translate(0, 0.05, 0);
    if (ring.attributes.uv) ring.deleteAttribute('uv');
    const t1 = prim.box(0.16, 0.02, 0.06).clone().translate(0.78, 0.055, 0);
    const t2 = prim.box(0.16, 0.02, 0.06).clone().translate(-0.78, 0.055, 0);
    const t3 = prim.box(0.06, 0.02, 0.16).clone().translate(0, 0.055, 0.78);
    const t4 = prim.box(0.06, 0.02, 0.16).clone().translate(0, 0.055, -0.78);
    for (const part of [t1, t2, t3, t4]) if (part.attributes.uv) part.deleteAttribute('uv');
    const merged = mergeGeometries([ring, t1, t2, t3, t4], false);
    ring.dispose(); t1.dispose(); t2.dispose(); t3.dispose(); t4.dispose();
    return trackGeo(merged);
  })();

  // 6. router.E — Quad-Antenna Wi-Fi Wormhole geometries.
  const routerChassisGeo = (() => {
    const parts = [
      cylP(0.66, 0.76, 0.14, 10, 0, 0.07, 0, 0x232a38), // beveled router chassis ring
      cylP(0.56, 0.60, 0.05, 10, 0, 0.16, 0, 0x354156), // top bezel collar
    ];
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) * 0.5 + Math.PI * 0.25;
      const cx = Math.cos(a);
      const cz = Math.sin(a);
      // Angled Wi-Fi blade antenna tilted outward.
      const blade = prim.box(0.065, 0.78, 0.14).clone();
      blade.translate(0, 0.39, 0);
      blade.rotateZ(-0.24);
      blade.rotateY(-a);
      blade.translate(cx * 0.64, 0.14, cz * 0.64);
      parts.push(paintPart(blade, 0x1b212e, 0.22));

      // Silver antenna hinge joint.
      parts.push(boxP(0.11, 0.10, 0.11, cx * 0.64, 0.16, cz * 0.64, 0xc2d0df, 0, -a, 0, 0.16));
      // Glowing cyan/emerald tip beacon on antenna blade.
      parts.push(octP(0.065, 1, 1.3, 1, cx * 0.82, 0.90, cz * 0.82, 0x55efc4, 0.05));
      // Ethernet port LED block along chassis edge.
      const la = a + Math.PI * 0.25;
      parts.push(boxP(0.14, 0.04, 0.06, Math.cos(la) * 0.72, 0.09, Math.sin(la) * 0.72, 0x39c2ff, 0, -la, 0, 0.04));
    }
    return mergePainted(parts);
  })();
  const routerWaveRingGeo = trackGeo(new THREE.CylinderGeometry(0.56, 0.58, 0.055, 10, 1, true));
  const routerCoreGeo = trackGeo(new THREE.CylinderGeometry(0.46, 0.52, 1.48, 12, 1, true).translate(0, 0.78, 0));

  // Paired Portal Arched 3D Data-Stream Ribbon (crossed vertical + horizontal arch).
  const portalLinkGeo = (() => {
    const segs = 10;
    const hw = 0.13;
    const pos = [];
    const uv = [];
    const idx = [];
    const addRibbon = (vertical) => {
      const base = pos.length / 3;
      for (let i = 0; i <= segs; i++) {
        const t = i / segs;
        const y = 0.28 + Math.sin(t * Math.PI) * 0.56;
        if (vertical) {
          pos.push(t, y - hw, 0, t, y + hw, 0);
        } else {
          pos.push(t, y, -hw, t, y, hw);
        }
        uv.push(t, 0, t, 1);
      }
      for (let i = 0; i < segs; i++) {
        const a = base + i * 2;
        idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    };
    addRibbon(true);
    addRibbon(false);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return trackGeo(g);
  })();

  // 7. indie.E — Retro Floppy-Disk Save Point geometries.
  const indiePlinthGeo = mergePainted([
    cylP(0.56, 0.66, 0.14, 8, 0, 0.07, 0, 0x262c3b), // dark console octagonal plinth
    cylP(0.42, 0.48, 0.06, 8, 0, 0.16, 0, 0x55efc4, 0, 0, 0, false, 0.06), // glowing checkpoint pad
    boxP(0.14, 0.08, 0.14, 0.52, 0.04, 0.52, 0x3b4459),
    boxP(0.14, 0.08, 0.14, -0.52, 0.04, 0.52, 0x3b4459),
    boxP(0.14, 0.08, 0.14, 0.52, 0.04, -0.52, 0x3b4459),
    boxP(0.14, 0.08, 0.14, -0.52, 0.04, -0.52, 0x3b4459),
  ]);
  const indieFloppyGeo = mergePainted([
    boxP(0.60, 0.64, 0.09, 0, 0, 0, 0x3459d1), // classic 3.5-inch indigo body
    boxP(0.44, 0.25, 0.105, 0, 0.15, 0, 0xf5f2e6, 0, 0, 0, 0.08), // cream paper save label
    boxP(0.34, 0.035, 0.112, 0, 0.20, 0, 0x39c2ff, 0, 0, 0, 0.04), // label line 1
    boxP(0.28, 0.035, 0.112, -0.03, 0.12, 0, 0xff5f8f, 0, 0, 0, 0.04), // label line 2
    boxP(0.32, 0.23, 0.108, -0.04, -0.20, 0, 0xcad5e2), // brushed-silver sliding shutter
    boxP(0.08, 0.15, 0.116, 0.02, -0.20, 0, 0x1b2030), // dark shutter window slot
    boxP(0.11, 0.11, 0.098, 0.25, 0.27, 0, 0x1d2d6b, 0, 0, Math.PI * 0.25), // clipped corner bevel cue
  ]);
  const indieSparkleGeo = mergePainted([
    octP(0.075, 1, 1.35, 1, 0, 0, 0, 0x7effd4, 0.04),
  ]);

  // 8. roadmap.W — Quarter-Milestone Obelisk & Flag geometries.
  const roadmapObeliskGeo = mergePainted([
    boxP(0.56, 0.12, 0.56, 0, 0.06, 0, 0x2c3852), // base tier 1
    boxP(0.40, 0.10, 0.40, 0, 0.17, 0, 0xf0be4a), // gold plinth trim
    cylP(0.10, 0.20, 1.24, 4, 0, 0.84, 0, 0x36496b, 0, Math.PI * 0.25), // tapered slate obelisk spire
    boxP(0.27, 0.045, 0.27, 0, 0.54, 0, 0xf2c14e, 0, 0, 0, 0.06), // Q1 gold band
    boxP(0.23, 0.045, 0.23, 0, 0.88, 0, 0xf2c14e, 0, 0, 0, 0.06), // Q2 gold band
    boxP(0.19, 0.045, 0.19, 0, 1.22, 0, 0xf2c14e, 0, 0, 0, 0.06), // Q3 gold band
    octP(0.13, 0.85, 1.35, 0.85, 0, 1.56, 0, 0xffd564, 0.06), // gilded milestone finial
  ]);
  const roadmapFlagGeo = (() => {
    const g = new THREE.PlaneGeometry(0.76, 0.34, 8, 2);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i) + 0.38; // shift so hoist is at x = 0
      const t = x / 0.76;
      const y = pos.getY(i) * (1.0 - t * 0.78); // crisp tapered pennant silhouette
      pos.setXYZ(i, x, y, pos.getZ(i));
    }
    g.computeVertexNormals();
    return trackGeo(g);
  })();
  const roadmapCalRingGeo = mergePainted([
    (() => {
      const g = prim.ring(0.66, 0.74, 16).clone();
      g.rotateX(-Math.PI * 0.5);
      g.translate(0, 0.045, 0);
      return paintPart(g, 0x4ca6ff, 0.06);
    })(),
    boxP(0.16, 0.03, 0.06, 0.74, 0.055, 0, 0xf2c14e, 0, 0, 0, 0.05),
    boxP(0.16, 0.03, 0.06, -0.74, 0.055, 0, 0xf2c14e, 0, 0, 0, 0.05),
    boxP(0.06, 0.03, 0.16, 0, 0.055, 0.74, 0xf2c14e, 0, 0, 0, 0.05),
    boxP(0.06, 0.03, 0.16, 0, 0.055, -0.74, 0xf2c14e, 0, 0, 0, 0.05),
  ]);
  // All init-time merged wall/portal geometries are built; release scratch templates immediately.
  prim.dispose();

  // ---------- Pooled Archetype Factories ----------

  const pools = {
    pixel_wall: makePool(() => {
      const group = new THREE.Group();
      const pylons = registerSolidSwap(new THREE.InstancedMesh(pixelPylonGeo, ensureSolidMat(brushedSteelPair, lite), 2), brushedSteelPair);
      pylons.frustumCulled = false;
      const handles = registerSolidSwap(new THREE.InstancedMesh(pixelHandleGeo, ensureSolidMat(glowHandlePair, lite), 3), glowHandlePair);
      handles.frustumCulled = false;
      const hiCurtain = makePixelCurtainMat();
      const liteCurtain = trackMat(new THREE.MeshBasicMaterial({
        map: pixelLiteTex,
        color: 0xffffff,
        transparent: true,
        opacity: 0.78,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
      }));
      const curtain = registerSwap(new THREE.Mesh(pixelCurtainGeo, hiCurtain), hiCurtain, liteCurtain);
      curtain.renderOrder = 6;
      curtain.frustumCulled = false;
      group.add(pylons, handles, curtain);
      group.visible = false;
      root.add(group);
      ownedRoots.push(group);
      return { group, pylons, handles, curtain, hiCurtain, liteCurtain };
    }),

    model_barrier: makePool(() => {
      const group = new THREE.Group();
      const trees = registerSolidSwap(new THREE.InstancedMesh(decisionTreeGeo, ensureSolidMat(dataTreePair, lite), 5), dataTreePair);
      trees.frustumCulled = false;
      const struts = registerSolidSwap(new THREE.Mesh(neuralStrutsGeo, ensureSolidMat(neuralStrutPair, lite)), neuralStrutPair);
      struts.frustumCulled = false;
      const hiRoot = makeTreeRootMat();
      const liteRoot = trackMat(new THREE.MeshBasicMaterial({
        map: treeRootLiteTex,
        color: 0x35e8a2,
        transparent: true,
        opacity: 0.65,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
      }));
      const rootRing = registerSwap(new THREE.Mesh(treeRootGeo, hiRoot), hiRoot, liteRoot);
      rootRing.renderOrder = 5;
      rootRing.frustumCulled = false;
      group.add(trees, struts, rootRing);
      group.visible = false;
      root.add(group);
      ownedRoots.push(group);
      return { group, trees, struts, rootRing, hiRoot, liteRoot, treeCount: 4 };
    }),

    wire_guide: makePool(() => {
      const group = new THREE.Group();
      const calipers = registerSolidSwap(new THREE.InstancedMesh(wireCaliperGeo, ensureSolidMat(wireSteelPair, lite), 2), wireSteelPair);
      calipers.frustumCulled = false;
      const notches = registerSolidSwap(new THREE.InstancedMesh(wireNotchGeo, ensureSolidMat(wireSteelPair, lite), 7), wireSteelPair);
      notches.frustumCulled = false;
      const hiRibbon = makeWireRibbonMat();
      const liteRibbon = trackMat(new THREE.MeshBasicMaterial({
        map: wireLiteTex,
        color: 0x5fe3ff,
        transparent: true,
        opacity: 0.78,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
      }));
      const ribbon = registerSwap(new THREE.Mesh(wireRibbonGeo, hiRibbon), hiRibbon, liteRibbon);
      ribbon.renderOrder = 6;
      ribbon.frustumCulled = false;
      group.add(calipers, notches, ribbon);
      group.visible = false;
      root.add(group);
      ownedRoots.push(group);
      return { group, calipers, notches, ribbon, hiRibbon, liteRibbon, notchCount: 5 };
    }),

    mod_firewall: makePool(() => {
      const group = new THREE.Group();
      const pylons = registerSolidSwap(new THREE.InstancedMesh(firewallPylonGeo, ensureSolidMat(obsidianArmorPair, lite), 2), obsidianArmorPair);
      pylons.frustumCulled = false;
      const curb = registerSolidSwap(new THREE.Mesh(firewallCurbGeo, ensureSolidMat(hazardCurbPair, lite)), hazardCurbPair);
      curb.frustumCulled = false;
      const hiHex = makeFirewallHexMat();
      const liteHex = trackMat(new THREE.MeshBasicMaterial({
        map: hexLiteTex,
        color: 0xff4858,
        transparent: true,
        opacity: 0.76,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
      }));
      const panel = registerSwap(new THREE.Mesh(firewallPanelGeo, hiHex), hiHex, liteHex);
      panel.renderOrder = 6;
      panel.frustumCulled = false;
      group.add(pylons, curb, panel);
      group.visible = false;
      root.add(group);
      ownedRoots.push(group);
      return { group, pylons, curb, panel, hiHex, liteHex };
    }),

    stack_portal: makePool(() => {
      const group = new THREE.Group();
      const arch = registerSolidSwap(new THREE.Mesh(stackArchGeo, ensureSolidMat(brushedSteelPair, lite)), brushedSteelPair);
      const hiCore = makeSqlCoreMat();
      const liteCore = trackMat(new THREE.MeshBasicMaterial({
        map: sqlLiteTex,
        color: OPEN_PORTAL_COL,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
      }));
      const core = registerSwap(new THREE.Mesh(stackCoreGeo, hiCore), hiCore, liteCore);
      core.renderOrder = 7;
      const ringMat = trackMat(new THREE.MeshBasicMaterial({
        color: OPEN_PORTAL_COL,
        transparent: true,
        opacity: 0.82,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
      }));
      const statusRing = new THREE.Mesh(stackRingGeo, ringMat);
      statusRing.renderOrder = 5;
      group.add(arch, core, statusRing);
      group.visible = false;
      root.add(group);
      ownedRoots.push(group);
      return { group, arch, core, hiCore, liteCore, statusRing, ringMat };
    }),

    router_portal: makePool(() => {
      const group = new THREE.Group();
      const chassis = registerSolidSwap(new THREE.Mesh(routerChassisGeo, ensureSolidMat(routerChassisPair, lite)), routerChassisPair);
      const waveMat = trackMat(new THREE.MeshBasicMaterial({
        color: OPEN_PORTAL_COL,
        transparent: true,
        opacity: 0.82,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
      }));
      const waves = new THREE.InstancedMesh(routerWaveRingGeo, waveMat, 3);
      waves.renderOrder = 7;
      waves.frustumCulled = false;
      const hiCore = makeRouterCoreMat();
      const liteCore = trackMat(new THREE.MeshBasicMaterial({
        map: wifiLiteTex,
        color: OPEN_PORTAL_COL,
        transparent: true,
        opacity: 0.68,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
      }));
      const core = registerSwap(new THREE.Mesh(routerCoreGeo, hiCore), hiCore, liteCore);
      core.renderOrder = 6;
      group.add(chassis, waves, core);
      group.visible = false;
      root.add(group);
      ownedRoots.push(group);
      return { group, chassis, waves, waveMat, core, hiCore, liteCore };
    }),

    indie_beacon: makePool(() => {
      const group = new THREE.Group();
      const plinth = registerSolidSwap(new THREE.Mesh(indiePlinthGeo, ensureSolidMat(floppyPair, lite)), floppyPair);
      const floppy = registerSolidSwap(new THREE.Mesh(indieFloppyGeo, ensureSolidMat(floppyPair, lite)), floppyPair);
      floppy.position.y = 0.86;
      const sparkles = registerSolidSwap(new THREE.InstancedMesh(indieSparkleGeo, ensureSolidMat(sparklePair, lite), 3), sparklePair);
      sparkles.frustumCulled = false;
      group.add(plinth, floppy, sparkles);
      group.visible = false;
      root.add(group);
      ownedRoots.push(group);
      return { group, plinth, floppy, sparkles };
    }),

    roadmap_beacon: makePool(() => {
      const group = new THREE.Group();
      const obelisk = registerSolidSwap(new THREE.Mesh(roadmapObeliskGeo, ensureSolidMat(obeliskPair, lite)), obeliskPair);
      const hiFlag = makeFlagMat();
      const liteFlag = resCache.mat('wp:roadmapLiteFlag', () => new THREE.MeshBasicMaterial({
        map: flagLiteTex,
        side: THREE.DoubleSide,
      }));
      const flag = registerSwap(new THREE.Mesh(roadmapFlagGeo, hiFlag), hiFlag, liteFlag);
      flag.position.set(0.08, 1.28, 0);
      const calRing = registerSolidSwap(new THREE.Mesh(roadmapCalRingGeo, ensureSolidMat(obeliskPair, lite)), obeliskPair);
      group.add(obelisk, flag, calRing);
      group.visible = false;
      root.add(group);
      ownedRoots.push(group);
      return { group, obelisk, flag, hiFlag, liteFlag, calRing };
    }),
  };

  function makeLinkPool(isRouter) {
    return makePool(() => {
      const group = new THREE.Group();
      const hiMat = makePortalLinkMat(isRouter);
      const liteMat = trackMat(new THREE.MeshBasicMaterial({
        map: linkLiteTex,
        color: OPEN_PORTAL_COL,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
      }));
      const mesh = registerSwap(new THREE.Mesh(portalLinkGeo, hiMat), hiMat, liteMat);
      mesh.renderOrder = 7;
      mesh.frustumCulled = false;
      group.add(mesh);
      group.visible = false;
      root.add(group);
      ownedRoots.push(group);
      return { group, mesh, hiMat, liteMat, isRouter };
    });
  }

  const stackLinkPool = makeLinkPool(false);
  const routerLinkPool = makeLinkPool(true);

  // ---------- Portal Pairing Helpers ----------

  function clearPortalLink(rec) {
    const wp = rec && rec._wp;
    if (!wp) return;
    if (wp.link) {
      wp.linkPool.put(wp.link);
      wp.link = null;
      wp.linkPool = null;
    }
    if (wp.mateRec) {
      const mateWp = wp.mateRec._wp;
      if (mateWp) {
        if (mateWp.link && mateWp.mateRec === rec) {
          mateWp.linkPool.put(mateWp.link);
          mateWp.link = null;
          mateWp.linkPool = null;
        }
        if (mateWp.mateRec === rec) mateWp.mateRec = null;
      }
      wp.mateRec = null;
    }
  }

  function linkPair(rec, explicitMate = null) {
    const wp = rec && rec._wp;
    if (!wp || rec.kind !== 'portal') return false;

    let mate = explicitMate;
    if (!mate) {
      for (const other of activePortals) {
        if (other === rec || !other._wp) continue;
        const pairMatch =
          (rec.pair && (other.pair === rec.pair || other.oid === rec.pair || rec.oid === other.pair)) ||
          (other.pair && other.pair === rec.oid) ||
          (!rec.pair && !other.pair && rec.sid && other.sid === rec.sid);
        if (pairMatch) {
          mate = other;
          break;
        }
      }
    }
    if (!mate || !mate._wp) return false;

    const dx = (mate.x - rec.x) * S;
    const dz = (mate.y - rec.y) * S;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.2) return false;

    clearPortalLink(rec);
    clearPortalLink(mate);

    const isRouter = wp.subtype === 'router_portal' || mate._wp.subtype === 'router_portal';
    const lp = isRouter ? routerLinkPool : stackLinkPool;
    const link = lp.get();
    const gyLink = (gyAt(rec.x * S, rec.y * S) + gyAt(mate.x * S, mate.y * S)) * 0.5;
    link.group.visible = true;
    link.group.position.set(rec.x * S, gyLink, rec.y * S);
    link.group.rotation.set(0, -Math.atan2(dz, dx), 0);
    link.group.scale.set(dist, 1, 1);
    link.hiMat.uniforms.uLength.value = dist;
    link.hiMat.uniforms.uColor.value.set(wp.col);
    link.hiMat.uniforms.uOpacity.value = 0.82;
    link.liteMat.color.set(wp.col);
    link.liteMat.opacity = 0.72;

    // Face both portals subtly toward each other for dramatic gateway framing.
    const yaw = -Math.atan2(dz, dx);
    if (wp.subtype === 'stack_portal') wp.item.group.rotation.y = yaw + Math.PI * 0.5;
    if (mate._wp.subtype === 'stack_portal') mate._wp.item.group.rotation.y = yaw - Math.PI * 0.5;

    wp.link = link;
    wp.linkPool = lp;
    wp.mateRec = mate;
    mate._wp.mateRec = rec;
    return true;
  }

  // ---------- Archetype Subtype Selection ----------

  function resolveSubtype(kind, ownerChamp) {
    if (kind === 'wall') return 'pixel_wall';
    if (kind === 'barrier') return 'model_barrier';
    if (kind === 'guide') return 'wire_guide';
    if (kind === 'firewall') return 'mod_firewall';
    if (kind === 'portal') return ownerChamp === 'router' ? 'router_portal' : 'stack_portal';
    if (kind === 'beacon') return ownerChamp === 'roadmap' ? 'roadmap_beacon' : 'indie_beacon';
    return null;
  }

  function applyPortalColor(wp, hexCol) {
    wp.col = hexCol;
    const item = wp.item;
    if (wp.subtype === 'stack_portal') {
      item.hiCore.uniforms.uColor.value.set(hexCol);
      item.liteCore.color.set(hexCol);
      item.ringMat.color.set(hexCol);
    } else if (wp.subtype === 'router_portal') {
      item.hiCore.uniforms.uColor.value.set(hexCol);
      item.liteCore.color.set(hexCol);
      item.waveMat.color.set(hexCol);
    }
    _col.set(hexCol);
    for (let i = 0; i < wp.hs.length; i++) {
      const h = wp.hs[i];
      if (h) { h.r = _col.r; h.g = _col.g; h.b = _col.b; }
    }
    const activeLink = wp.link || (wp.mateRec && wp.mateRec._wp && wp.mateRec._wp.link);
    if (activeLink) {
      activeLink.hiMat.uniforms.uColor.value.set(hexCol);
      activeLink.liteMat.color.set(hexCol);
    }
  }

  // ---------- Public API ----------

  function supports(kind) {
    return SUPPORTED_KINDS.has(kind);
  }

  function build(rec, m, ownerChamp) {
    if (disposed || !rec || !supports(rec.kind)) return false;
    if (rec._wp) release(rec, false);

    const subtype = resolveSubtype(rec.kind, ownerChamp);
    if (!subtype) return false;

    const src = m || rec;
    const kind = rec.kind;
    const isLine = kind === 'wall' || kind === 'barrier' || kind === 'guide' || kind === 'firewall';
    const x1 = fin(src.x) ? src.x : rec.x;
    const y1 = fin(src.y) ? src.y : rec.y;
    if (!fin(x1) || !fin(y1)) return false;

    let L = 0;
    let rotY = 0;
    let mx = x1 * S;
    let mz = y1 * S;
    let aSim = 0;
    let x2 = x1;
    let y2 = y1;

    if (isLine) {
      x2 = fin(src.x2) ? src.x2 : rec.x2;
      y2 = fin(src.y2) ? src.y2 : rec.y2;
      if (!fin(x2) || !fin(y2)) return false;
      const dx = (x2 - x1) * S;
      const dz = (y2 - y1) * S;
      L = Math.max(0.45, Math.hypot(dx, dz));
      rotY = -Math.atan2(dz, dx);
      aSim = Math.atan2(y2 - y1, x2 - x1);
      mx = ((x1 + x2) * 0.5) * S;
      mz = ((y1 + y2) * 0.5) * S;
    }

    const pool = pools[subtype];
    const item = pool.get();
    const g = item.group;
    g.visible = true;
    g.scale.set(1, 1, 1);
    g.position.set(mx, gyAt(mx, mz), mz);
    g.rotation.set(0, isLine ? rotY : 0, 0);

    const access = src.access || src.filter || '';
    const baseCol =
      kind === 'portal'
        ? (access === 'open' ? OPEN_PORTAL_COL : access === 'allies' ? ALLY_PORTAL_COL : (fin(src.color) ? src.color : rec.col))
        : (fin(src.color) ? src.color : rec.col);
    rec.col = baseCol;

    const hs = [];
    const radius = Math.max(0.75, (src.r || rec.r || 70) * S);
    const seed = ((rec.born || 0) * 3.17) + (x1 * 0.013) + (y1 * 0.017);

    if (subtype === 'pixel_wall') {
      const half = L * 0.5;
      _scale.set(1, 1, 1);
      _quat.identity();
      _pos.set(-half, 0, 0);
      _mat4.compose(_pos, _quat, _scale);
      item.pylons.setMatrixAt(0, _mat4);

      _scale.set(-1, 1, 1);
      _pos.set(half, 0, 0);
      _mat4.compose(_pos, _quat, _scale);
      item.pylons.setMatrixAt(1, _mat4);
      item.pylons.instanceMatrix.needsUpdate = true;

      _scale.set(1, 1, 1);
      for (let i = 0; i < 3; i++) {
        const frac = (i + 1) * 0.25 - 0.5;
        _pos.set(frac * L, 1.14, 0);
        _mat4.compose(_pos, _quat, _scale);
        item.handles.setMatrixAt(i, _mat4);
      }
      item.handles.instanceMatrix.needsUpdate = true;

      item.curtain.scale.set(L, 1, 1);
      item.hiCurtain.uniforms.uLength.value = L;
      item.hiCurtain.uniforms.uColor.value.set(fin(baseCol) ? baseCol : 0x39c2ff);
      item.hiCurtain.uniforms.uOpacity.value = 0.85;
      item.liteCurtain.opacity = 0.78;

      const w = Math.max(0.18, (rec.thick || 46) * S * 0.42);
      const hBase = shapeP(SH && SH.STREAK, (x1 + x2) * 0.5, (y1 + y2) * 0.5, L * 0.5, baseCol, { rot: aSim, sz: w, z: 0.06, alpha: 0.55 });
      if (hBase) hs.push(hBase);
    } else if (subtype === 'model_barrier') {
      const treeCount = Math.max(3, Math.min(5, Math.round(L / 0.78)));
      item.treeCount = treeCount;
      item.trees.count = treeCount;
      const span = Math.max(0.2, L - 0.36);
      for (let i = 0; i < treeCount; i++) {
        const t = treeCount === 1 ? 0.5 : i / (treeCount - 1);
        const lx = (t - 0.5) * span;
        const sc = 0.92 + 0.18 * Math.sin(i * 1.9 + 0.6);
        _pos.set(lx, 0, (i % 2 ? 0.06 : -0.06));
        _euler.set(0, i * 1.15, 0);
        _quat.setFromEuler(_euler);
        _scale.set(sc, sc, sc);
        _mat4.compose(_pos, _quat, _scale);
        item.trees.setMatrixAt(i, _mat4);
      }
      item.trees.instanceMatrix.needsUpdate = true;
      item.struts.scale.set(L, 1, 1);
      item.rootRing.scale.set(L + 0.35, 1, 1);
      item.hiRoot.uniforms.uLength.value = L;
      item.hiRoot.uniforms.uColor.value.set(fin(baseCol) ? baseCol : 0x2ce69b);
      item.hiRoot.uniforms.uOpacity.value = 0.72;

      const hRoot = shapeP(SH && SH.STREAK, (x1 + x2) * 0.5, (y1 + y2) * 0.5, L * 0.5, 0x2ce69b, { rot: aSim, sz: Math.max(0.26, (rec.thick || 46) * S * 0.5), z: 0.05, alpha: 0.42 });
      if (hRoot) hs.push(hRoot);
    } else if (subtype === 'wire_guide') {
      const half = L * 0.5;
      _quat.identity();
      _scale.set(1, 1, 1);
      _pos.set(-half, 0, 0);
      _mat4.compose(_pos, _quat, _scale);
      item.calipers.setMatrixAt(0, _mat4);

      _scale.set(-1, 1, 1);
      _pos.set(half, 0, 0);
      _mat4.compose(_pos, _quat, _scale);
      item.calipers.setMatrixAt(1, _mat4);
      item.calipers.instanceMatrix.needsUpdate = true;

      const notchCount = Math.max(3, Math.min(7, Math.round(L / 0.55)));
      item.notchCount = notchCount;
      item.notches.count = notchCount;
      _scale.set(1, 1, 1);
      for (let i = 0; i < notchCount; i++) {
        const t = (i + 1) / (notchCount + 1);
        _pos.set((t - 0.5) * L, 0, 0);
        _mat4.compose(_pos, _quat, _scale);
        item.notches.setMatrixAt(i, _mat4);
      }
      item.notches.instanceMatrix.needsUpdate = true;

      item.ribbon.scale.set(L, 1, 1);
      item.hiRibbon.uniforms.uLength.value = L;
      item.hiRibbon.uniforms.uColor.value.set(fin(baseCol) ? baseCol : 0x39c2ff);
      item.hiRibbon.uniforms.uOpacity.value = 0.85;
    } else if (subtype === 'mod_firewall') {
      const half = L * 0.5;
      _quat.identity();
      _scale.set(1, 1, 1);
      _pos.set(-half, 0, 0);
      _mat4.compose(_pos, _quat, _scale);
      item.pylons.setMatrixAt(0, _mat4);

      _scale.set(-1, 1, 1);
      _pos.set(half, 0, 0);
      _mat4.compose(_pos, _quat, _scale);
      item.pylons.setMatrixAt(1, _mat4);
      item.pylons.instanceMatrix.needsUpdate = true;

      item.curb.scale.set(L, 1, 1);
      item.panel.scale.set(L, 1, 1);
      item.hiHex.uniforms.uLength.value = L;
      item.hiHex.uniforms.uColor.value.set(fin(baseCol) ? baseCol : 0xff384c);
      item.hiHex.uniforms.uOpacity.value = 0.9;

      const hWall = shapeP(SH && SH.STREAK, (x1 + x2) * 0.5, (y1 + y2) * 0.5, L * 0.5, 0xff384c, { rot: aSim, sz: Math.max(0.24, (rec.thick || 46) * S * 0.48), z: 0.05, alpha: 0.52 });
      if (hWall) hs.push(hWall);
    } else if (subtype === 'stack_portal') {
      const sc = Math.max(0.85, Math.min(1.45, radius * 1.12));
      g.scale.set(sc, sc, sc);
      const hRing = shapeP(SH && SH.RING, x1, y1, Math.max(0.95, radius * 1.25), baseCol, { z: 0.06, alpha: 0.78 });
      if (hRing) hs.push(hRing);
    } else if (subtype === 'router_portal') {
      const sc = Math.max(0.85, Math.min(1.45, radius * 1.1));
      g.scale.set(sc, sc, sc);
      _quat.identity();
      for (let i = 0; i < 3; i++) {
        const cyc = i / 3;
        _pos.set(0, 0.18 + cyc * 1.32, 0);
        const rad = 0.44 + cyc * 0.68;
        _scale.set(rad, Math.max(0.05, Math.sin(cyc * Math.PI)), rad);
        _mat4.compose(_pos, _quat, _scale);
        item.waves.setMatrixAt(i, _mat4);
      }
      item.waves.instanceMatrix.needsUpdate = true;
      const hRing = shapeP(SH && SH.RING, x1, y1, Math.max(0.95, radius * 1.25), baseCol, { z: 0.06, alpha: 0.78 });
      if (hRing) hs.push(hRing);
    } else if (subtype === 'indie_beacon') {
      _quat.identity();
      _scale.set(1, 1, 1);
      for (let i = 0; i < 3; i++) {
        const ang = i * 2.094 + seed;
        _pos.set(Math.cos(ang) * 0.56, 0.66 + i * 0.22, Math.sin(ang) * 0.56);
        _mat4.compose(_pos, _quat, _scale);
        item.sparkles.setMatrixAt(i, _mat4);
      }
      item.sparkles.instanceMatrix.needsUpdate = true;
      const hRing = shapeP(SH && SH.RING, x1, y1, Math.max(1.0, radius), fin(baseCol) ? baseCol : 0x55efc4, { z: 0.06, alpha: 0.72 });
      if (hRing) hs.push(hRing);
    } else if (subtype === 'roadmap_beacon') {
      item.hiFlag.uniforms.uPhase.value = seed;
      const hRing = shapeP(SH && SH.RING, x1, y1, Math.max(1.0, radius), fin(baseCol) ? baseCol : 0xf2c14e, { z: 0.06, alpha: 0.72 });
      if (hRing) hs.push(hRing);
    }

    const wp = {
      subtype,
      pool,
      item,
      group: g,
      len: L,
      radius,
      baseScale: g.scale.x,
      col: baseCol,
      access,
      seed,
      hs,
      link: null,
      linkPool: null,
      mateRec: null,
    };
    rec._wp = wp;
    activeRecs.add(rec);

    if (kind === 'portal') {
      applyPortalColor(wp, baseCol);
      activePortals.add(rec);
      linkPair(rec);
    }

    return true;
  }

  function update(rec, dt, time, k, pulse) {
    if (disposed || !rec || !rec._wp) return;
    const wp = rec._wp;
    const item = wp.item;

    if (rec.hid) {
      wp.group.visible = false;
      if (wp.link) wp.link.group.visible = false;
      for (let i = 0; i < wp.hs.length; i++) if (wp.hs[i]) wp.hs[i].a = 0;
      return;
    }

    wp.group.visible = true;
    const fadeY = k < 0.35 ? Math.max(0.05, k / 0.35) : 1.0;
    const bs = wp.baseScale;
    wp.group.scale.set(bs, bs * fadeY, bs);

    for (let i = 0; i < wp.hs.length; i++) {
      if (wp.hs[i]) wp.hs[i].a = 0.7 * k;
    }

    const sub = wp.subtype;
    if (sub === 'pixel_wall') {
      item.hiCurtain.uniforms.uTime.value = time;
      item.hiCurtain.uniforms.uOpacity.value = 0.85 * pulse * k;
      item.liteCurtain.opacity = 0.78 * pulse * k;

      const L = wp.len;
      _scale.set(1, 1, 1);
      for (let i = 0; i < 3; i++) {
        const frac = (i + 1) * 0.25 - 0.5;
        const bob = Math.sin(time * 4.2 + i * 2.094 + wp.seed) * 0.055;
        _pos.set(frac * L, 1.14 + bob, 0);
        _euler.set(0, time * 1.4 + i, 0);
        _quat.setFromEuler(_euler);
        _mat4.compose(_pos, _quat, _scale);
        item.handles.setMatrixAt(i, _mat4);
      }
      item.handles.instanceMatrix.needsUpdate = true;
    } else if (sub === 'model_barrier') {
      item.hiRoot.uniforms.uTime.value = time;
      item.hiRoot.uniforms.uOpacity.value = 0.72 * pulse * k;
      item.liteRoot.opacity = 0.65 * pulse * k;

      const count = item.treeCount;
      const span = Math.max(0.2, wp.len - 0.36);
      for (let i = 0; i < count; i++) {
        const t = count === 1 ? 0.5 : i / (count - 1);
        const lx = (t - 0.5) * span;
        const baseSc = 0.92 + 0.18 * Math.sin(i * 1.9 + 0.6);
        const breath = 1.0 + 0.04 * Math.sin(time * 3.1 + i * 1.4 + wp.seed);
        const sway = Math.sin(time * 2.3 + i * 1.7 + wp.seed) * 0.045;
        _pos.set(lx, 0, i % 2 ? 0.06 : -0.06);
        _euler.set(sway, i * 1.15, sway * 0.7);
        _quat.setFromEuler(_euler);
        _scale.set(baseSc, baseSc * breath, baseSc);
        _mat4.compose(_pos, _quat, _scale);
        item.trees.setMatrixAt(i, _mat4);
      }
      item.trees.instanceMatrix.needsUpdate = true;
    } else if (sub === 'wire_guide') {
      item.hiRibbon.uniforms.uTime.value = time;
      item.hiRibbon.uniforms.uOpacity.value = 0.85 * pulse * k;
      item.liteRibbon.opacity = 0.78 * pulse * k;

      const count = item.notchCount;
      const L = wp.len;
      _quat.identity();
      _scale.set(1, 1, 1);
      for (let i = 0; i < count; i++) {
        const t = (i + 1) / (count + 1);
        const lift = 0.025 * Math.sin(time * 5.0 - i * 0.85 + wp.seed);
        _pos.set((t - 0.5) * L, lift, 0);
        _mat4.compose(_pos, _quat, _scale);
        item.notches.setMatrixAt(i, _mat4);
      }
      item.notches.instanceMatrix.needsUpdate = true;
    } else if (sub === 'mod_firewall') {
      item.hiHex.uniforms.uTime.value = time;
      item.hiHex.uniforms.uOpacity.value = 0.92 * pulse * k;
      item.liteHex.opacity = 0.78 * pulse * k;
    } else if (sub === 'stack_portal') {
      item.hiCore.uniforms.uTime.value = time;
      item.hiCore.uniforms.uOpacity.value = 0.92 * pulse * k;
      item.liteCore.opacity = 0.85 * pulse * k;
      item.ringMat.opacity = 0.8 * pulse * k;
      item.statusRing.rotation.y = time * 1.15;
    } else if (sub === 'router_portal') {
      item.hiCore.uniforms.uTime.value = time;
      item.hiCore.uniforms.uOpacity.value = 0.82 * pulse * k;
      item.liteCore.opacity = 0.68 * pulse * k;
      item.waveMat.opacity = 0.8 * pulse * k;

      _quat.identity();
      for (let i = 0; i < 3; i++) {
        const cyc = (time * 0.78 + i / 3 + wp.seed * 0.1) % 1;
        const y = 0.18 + cyc * 1.32;
        const rad = 0.44 + cyc * 0.68;
        const thinY = Math.sin(cyc * Math.PI);
        _pos.set(0, y, 0);
        _scale.set(rad, Math.max(0.05, thinY), rad);
        _mat4.compose(_pos, _quat, _scale);
        item.waves.setMatrixAt(i, _mat4);
      }
      item.waves.instanceMatrix.needsUpdate = true;
    } else if (sub === 'indie_beacon') {
      item.floppy.rotation.y = time * 1.75 + wp.seed;
      item.floppy.position.y = 0.86 + Math.sin(time * 3.2 + wp.seed) * 0.085;

      for (let i = 0; i < 3; i++) {
        const ang = time * (2.1 + i * 0.35) + i * 2.094 + wp.seed;
        const orbR = 0.56 + (i % 2) * 0.08;
        const oy = 0.66 + i * 0.22 + Math.sin(time * 4.0 + i * 1.8) * 0.08;
        const s = 0.82 + 0.24 * Math.sin(time * 5.2 + i * 2.1);
        _pos.set(Math.cos(ang) * orbR, oy, Math.sin(ang) * orbR);
        _euler.set(time * 2.4, ang, time * 1.7);
        _quat.setFromEuler(_euler);
        _scale.set(s, s, s);
        _mat4.compose(_pos, _quat, _scale);
        item.sparkles.setMatrixAt(i, _mat4);
      }
      item.sparkles.instanceMatrix.needsUpdate = true;
    } else if (sub === 'roadmap_beacon') {
      item.hiFlag.uniforms.uTime.value = time;
      if (lite) {
        item.flag.rotation.y = Math.sin(time * 3.8 + wp.seed) * 0.16;
      } else {
        item.flag.rotation.y = 0;
      }
      item.calRing.rotation.y = time * 0.72;
    }

    if (wp.link) {
      wp.link.group.visible = true;
      wp.link.hiMat.uniforms.uTime.value = time;
      wp.link.hiMat.uniforms.uOpacity.value = 0.82 * pulse * k;
      wp.link.liteMat.opacity = 0.72 * pulse * k;
    }
  }

  function updateAccess(rec, access, color) {
    if (disposed || !rec || !rec._wp) return false;
    const wp = rec._wp;
    const pCol =
      access === 'open'
        ? OPEN_PORTAL_COL
        : access === 'allies'
          ? ALLY_PORTAL_COL
          : (fin(color) ? color : wp.col);
    wp.access = access || wp.access;
    rec.col = pCol;
    applyPortalColor(wp, pCol);
    return true;
  }

  function release(rec, boom) {
    if (!rec || !rec._wp) return;
    const wp = rec._wp;
    if (rec.kind === 'portal') {
      clearPortalLink(rec);
      activePortals.delete(rec);
    }
    killShapes(wp.hs);
    wp.pool.put(wp.item);
    activeRecs.delete(rec);
    rec._wp = null;
    // Reference boom intentionally preserved in signature for parity with objects.js callers.
    void boom;
  }

  function setLite(flag) {
    const next = Boolean(flag);
    if (next === lite || disposed) return;
    lite = next;
    for (let i = 0; i < swappables.length; i++) {
      const entry = swappables[i];
      entry.mesh.material = entry.pair
        ? ensureSolidMat(entry.pair, lite)
        : (lite ? entry.liteMat : entry.hiMat);
    }
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    for (const rec of [...activeRecs]) release(rec, false);
    activeRecs.clear();
    activePortals.clear();
    for (let i = 0; i < ownedRoots.length; i++) {
      const g = ownedRoots[i];
      if (g.parent) g.parent.remove(g);
    }
    ownedRoots.length = 0;
    swappables.length = 0;
    for (const k in pools) pools[k].free.length = 0;
    stackLinkPool.free.length = 0;
    routerLinkPool.free.length = 0;
    if (ownCache) resCache.dispose();
  }

  function prepareWarmup() {
    if (disposed) return () => {};
    const staged = [];
    const stagePool = (pool) => {
      const item = pool.get();
      item.group.position.set(0, -1000, 0);
      item.group.scale.set(1, 1, 1);
      item.group.visible = true;
      staged.push([pool, item]);
    };
    for (const k in pools) stagePool(pools[k]);
    stagePool(stackLinkPool);
    stagePool(routerLinkPool);
    return () => {
      for (let i = 0; i < staged.length; i++) {
        const [pool, item] = staged[i];
        item.group.position.set(0, 0, 0);
        pool.put(item);
      }
    };
  }

  return {
    supports,
    build,
    update,
    updateAccess,
    linkPair,
    release,
    prepareWarmup,
    setLite,
    dispose,
  };
}
