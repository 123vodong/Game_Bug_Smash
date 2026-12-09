// Kit objects + signature cast impact (3D parity with the 2D MobaFx LIVE objects / V6 fx).
// Renders every persistent kit object with bespoke sculpted 3D builder modules at TRUE sim size/position:
//   walls / barriers / guides / firewalls / paired portals / beacons (builders-walls-portals.js),
//   pins / traps / support tickets (builders-traps-pins.js),
//   turrets / barricades / CCTV wards / pets / Zero shadow clone / Courier package (builders-turrets-units.js),
//   tethers / links / timeboxes / echoes / suppress cages / reload rings / charge cones / zone plinths (builders-tethers-auras.js),
//   plus champion-attached shield bubbles, stance auras, marks, orbiting orbs, barista mix, and `cast()` signature impact.
// Pools only: shapes.js handles (1 instanced draw), sculpted builder pools, pooled sprites. No per-frame allocation except Map lookups.
// Scale: sim px * 0.01, sim y -> scene z.
// Author: Duke Nguyen (duc.nguyen@onethesis.com)
import { resolveSkill, parseKitTags } from '../../../shared/moba/champions.js';
import { createSeededRng } from './vfx-kit/VfxTimeline.js';
import { createEnergyDomeMaterial } from './vfx-kit/VfxShaders.js';
import { createWallPortalBuilders } from './objects/builders-walls-portals.js';
import { createTrapPinBuilders } from './objects/builders-traps-pins.js';
import { createTurretUnitBuilders } from './objects/builders-turrets-units.js';
import { createTetherAuraBuilders } from './objects/builders-tethers-auras.js';

const fin = Number.isFinite;
const STANCE_COLORS = {
  'dev.main': 0x5c7cfa, 'dev.hotfix': 0xff4f8b, 'dev.feature': 0x39ff9a,
  'cleaner.mop': 0x39c2ff, 'cleaner.bucket': 0xffd23f,
};
const MIX_COLORS = { S: 0x8d5524, M: 0xf5e6d3, G: 0xffb347 };
const hasBuff = (buffs, tok) => {
  if (!buffs) return false;
  const s = String(buffs);
  return s === tok || s.startsWith(tok + ',') || s.endsWith(',' + tok) || s.includes(',' + tok + ',');
};

/**
 * Scoped geometry, material, and texture cache for deployed FX objects.
 * Deduplicates shared runtime assets by key and guarantees single disposal per resource.
 */
export function createFxResourceCache(THREE) {
  const geoByKey = new Map();
  const matByKey = new Map();
  const ownedGeos = new Set();
  const ownedMats = new Set();
  const ownedTexs = new Set();
  let disposed = false;

  const trackGeo = (g) => { if (g) ownedGeos.add(g); return g; };
  const trackMat = (m) => { if (m) ownedMats.add(m); return m; };
  const trackTex = (t) => { if (t) ownedTexs.add(t); return t; };

  const geo = (key, factory) => {
    let g = geoByKey.get(key);
    if (!g) {
      g = factory();
      geoByKey.set(key, g);
      if (g) ownedGeos.add(g);
    }
    return g;
  };

  const mat = (key, factory) => {
    let m = matByKey.get(key);
    if (!m) {
      m = factory();
      matByKey.set(key, m);
      if (m) ownedMats.add(m);
    }
    return m;
  };

  /**
   * Init-time scratch primitive template cache for geometry sculpting/merging.
   * Caches non-indexed primitives with normals by parameter key; call `.dispose()`
   * after merged geometries are built so scratch buffers are freed immediately.
   */
  const createScratchPrimitives = () => {
    const prims = new Map();
    const get = (key, make) => {
      let g = prims.get(key);
      if (!g) {
        const raw = make();
        g = raw.index ? raw.toNonIndexed() : raw;
        if (g !== raw) raw.dispose();
        if (!g.attributes.normal) g.computeVertexNormals();
        prims.set(key, g);
      }
      return g;
    };
    const r = (v) => Math.round(v * 10000);
    return {
      box: (w, h, d) => get(`b:${r(w)},${r(h)},${r(d)}`, () => new THREE.BoxGeometry(w, h, d)),
      cyl: (rt, rb, h, seg = 8, openEnded = false) =>
        get(`c:${r(rt)},${r(rb)},${r(h)},${seg},${openEnded ? 1 : 0}`, () => new THREE.CylinderGeometry(rt, rb, h, seg, 1, openEnded)),
      cone: (rad, h, seg = 8, openEnded = false) =>
        get(`n:${r(rad)},${r(h)},${seg},${openEnded ? 1 : 0}`, () => new THREE.ConeGeometry(rad, h, seg, 1, openEnded)),
      oct: (rad, detail = 0) => get(`o:${r(rad)},${detail}`, () => new THREE.OctahedronGeometry(rad, detail)),
      ico: (rad, detail = 0) => get(`i:${r(rad)},${detail}`, () => new THREE.IcosahedronGeometry(rad, detail)),
      torus: (R, tube, rSeg = 6, tSeg = 16, arc = Math.PI * 2) =>
        get(`t:${r(R)},${r(tube)},${rSeg},${tSeg},${r(arc)}`, () => new THREE.TorusGeometry(R, tube, rSeg, tSeg, arc)),
      sphere: (rad, ws = 8, hs = 6) => get(`s:${r(rad)},${ws},${hs}`, () => new THREE.SphereGeometry(rad, ws, hs)),
      plane: (w, h, ws = 1, hs = 1) => get(`p:${r(w)},${r(h)},${ws},${hs}`, () => new THREE.PlaneGeometry(w, h, ws, hs)),
      ring: (ri, ro, seg = 12) => get(`r:${r(ri)},${r(ro)},${seg}`, () => new THREE.RingGeometry(ri, ro, seg)),
      get size() { return prims.size; },
      dispose() {
        for (const g of prims.values()) g.dispose();
        prims.clear();
      },
    };
  };

  return {
    geo,
    mat,
    trackGeo,
    trackMat,
    trackTex,
    createScratchPrimitives,
    stats: () => ({
      geos: ownedGeos.size,
      mats: ownedMats.size,
      texs: ownedTexs.size,
      cachedGeos: geoByKey.size,
      cachedMats: matByKey.size,
    }),
    dispose() {
      if (disposed) return;
      disposed = true;
      for (const g of ownedGeos) g.dispose();
      for (const m of ownedMats) m.dispose();
      for (const t of ownedTexs) t.dispose();
      ownedGeos.clear();
      ownedMats.clear();
      ownedTexs.clear();
      geoByKey.clear();
      matByKey.clear();
    },
  };
}

export function createObjects({ THREE, scene, source, sh, SH, tg, S, ent, CHAMPIONS, addShake, isNearCam = null, flair, depthShared = null, atlas = null, rng = null, isLite = false, terrainHeight = null }) {
  const root = new THREE.Group(); root.name = 'fx-objects'; scene.add(root);
  const nearCam = (x, y) => (typeof isNearCam === 'function' ? isNearCam(x, y) : true);
  const tc = new THREE.Color(), whiteCol = new THREE.Color(1, 1, 1);
  const rngFn = typeof rng === 'function' ? rng : createSeededRng(2026);
  let disposed = false, time = 0, gen = 0;

  // ---------- terrain elevation & team relation helpers ----------
  const myTeam = () => { const me = ent(source && source.localId); return me ? me.team : 'blue'; };
  const groundY = (wx, wz) => {
    if (typeof terrainHeight !== 'function') return 0;
    const h = terrainHeight(wx, wz, source && source.world ? source.world : null);
    return fin(h) ? h : 0;
  };
  const relationOf = (sid, team) => {
    if (sid != null && source && sid === source.localId) return 'self';
    const t = team || (sid != null ? (ent(sid) && ent(sid).team) : null);
    if (!t) return 'enemy';
    return t === myTeam() ? 'ally' : 'enemy';
  };
  const isColorblind = () => {
    try {
      if (typeof document !== 'undefined' && document.body && document.body.classList.contains('bs-colorblind')) return true;
      return typeof localStorage !== 'undefined' && localStorage.getItem('bs.colorblind') === '1';
    } catch (_) { return false; }
  };
  const teamRingColor = (team) => {
    const ally = team === myTeam();
    if (isColorblind()) return ally ? 0x39a8ff : 0xffaa00;
    return ally ? 0x18e0d0 : 0xff3b52;
  };

  // ---------- shared scoped resource cache across all deployed-object builders ----------
  const fxCache = createFxResourceCache(THREE);

  // ---------- sculpted deployed-object builder modules ----------
  const wallPortals = createWallPortalBuilders({ THREE, root, sh, SH, S, depthShared, isLite, cache: fxCache, groundY });
  const trapPins = createTrapPinBuilders({ THREE, root, sh, SH, tg, S, isLite, cache: fxCache, groundY, relationOf });
  const turretUnits = createTurretUnitBuilders({ THREE, root, sh, SH, S, isLite, cache: fxCache });
  const tetherAuras = createTetherAuraBuilders({ THREE, root, sh, SH, S, isLite, cache: fxCache, groundY });

  // ---------- shared geometry / textures for champion attachments ----------
  const bubbleGeo = fxCache.geo('obj:bubble:0.85,14,10', () => new THREE.SphereGeometry(0.85, 14, 10));
  const orbGeo = fxCache.geo('obj:orb:0.11,8,6', () => new THREE.SphereGeometry(0.11, 8, 6));
  const orbMat = (col) => fxCache.mat('obj:orbMat:' + col, () => new THREE.MeshBasicMaterial({ color: col, toneMapped: false }));
  const mkTex = (w, h, draw) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d'), w, h); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t; };

  const addMat = (color, opacity, map) => fxCache.trackMat(new THREE.MeshBasicMaterial({ color, map: map || null, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
  const makeBubbleMat = () => {
    if (atlas && atlas.noise) {
      return fxCache.trackMat(createEnergyDomeMaterial(atlas.noise, {
        depthShared,
        colorBase: '#123e4a',
        colorRim: '#6cffd6',
        colorHot: '#f0fffb',
        fresnelPower: 2.35,
        contactWidth: 0.55,
        hdrBoost: 1.35,
      }));
    }
    return addMat(0x6cffd6, 0.22);
  };
  const setDomeColor = (mat, col) => {
    if (mat.uniforms && mat.uniforms.uColorRim) {
      tc.set(col);
      mat.uniforms.uColorRim.value.copy(tc);
      mat.uniforms.uColorBase.value.copy(tc).multiplyScalar(0.32);
      mat.uniforms.uColorHot.value.copy(tc).lerp(whiteCol, 0.65);
    } else if (mat.color) {
      mat.color.set(col);
    }
  };
  const setDomeOpacity = (mat, op) => {
    if (mat.uniforms && mat.uniforms.uOpacity) mat.uniforms.uOpacity.value = Math.min(1, op * 2.2);
    else mat.opacity = op;
  };
  const setMatTime = (mat, t) => {
    if (mat.uniforms && mat.uniforms.uTime) mat.uniforms.uTime.value = t;
  };
  const pool = (make, onPut = null) => { const free = []; return { get: () => free.pop() || make(), put: (o) => { o.visible = false; if (onPut) onPut(o); free.push(o); }, free }; };
  const orbs = pool(() => { const m = new THREE.Mesh(orbGeo, orbMat(0x6cffd6)); m.renderOrder = 9; root.add(m); return m; });
  const bubbles = pool(() => { const m = new THREE.Mesh(bubbleGeo, makeBubbleMat()); m.renderOrder = 8; m.frustumCulled = false; root.add(m); return m; });
  const sprites = pool(
    () => { const s = new THREE.Sprite(fxCache.trackMat(new THREE.SpriteMaterial({ transparent: true, depthTest: false, toneMapped: false }))); s.renderOrder = 61; root.add(s); return s; },
    (s) => { s.material.map = null; },
  );
  const glyphTex = new Map();
  const activeGlyphTex = new Set();
  function evictUnusedGlyphs() {
    activeGlyphTex.clear();
    for (const m of marks.values()) if (m.spr && m.spr.material && m.spr.material.map) activeGlyphTex.add(m.spr.material.map);
    for (const r of crec.values()) {
      if (r.stS && r.stS.material && r.stS.material.map) activeGlyphTex.add(r.stS.material.map);
      if (r.silS && r.silS.material && r.silS.material.map) activeGlyphTex.add(r.silS.material.map);
    }
    for (let i = 0; i < icons.length; i++) {
      const s = icons[i] && icons[i].s;
      if (s && s.material && s.material.map) activeGlyphTex.add(s.material.map);
    }
    for (const [k, tex] of glyphTex) {
      if (glyphTex.size <= 64) break;
      if (activeGlyphTex.has(tex)) continue;
      tex.dispose();
      glyphTex.delete(k);
    }
    activeGlyphTex.clear();
  }
  function glyph(text, color, w = 192, h = 64, font = 'bold 40px "Segoe UI", Arial') {
    const k = text + '|' + color; let t = glyphTex.get(k);
    if (t) {
      // Refresh LRU recency
      glyphTex.delete(k);
      glyphTex.set(k, t);
      return t;
    }
    if (glyphTex.size >= 90) evictUnusedGlyphs();
    t = mkTex(w, h, (g) => { g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 8; g.strokeStyle = 'rgba(0,0,0,.85)'; g.strokeText(text, w / 2, h / 2 + 2); g.fillStyle = '#' + tc.set(color).getHexString(); g.fillText(text, w / 2, h / 2 + 2); });
    glyphTex.set(k, t); // owned by glyphTex (disposed safely when inactive or on dispose)
    return t;
  }
  function sprite(text, color, sw, sh2, w, h, font) { const s = sprites.get(); s.material.map = glyph(text, color, w, h, font); s.material.opacity = 1; s.material.needsUpdate = true; s.scale.set(sw, sh2, 1); s.visible = true; return s; }

  // ---------- helpers ----------
  const colOf = (id, team, fallback) => { const o = id != null ? ent(id) : null; const d = o && o.champ && CHAMPIONS[o.champ]; return d && fin(d.color) ? d.color : fallback !== undefined ? fallback : team === myTeam() ? 0x5fe36a : 0xff4f5f; };
  const shapeP = (type, x, y, sx, color, o = {}) => sh.add({ type, x: x * S, y: y * S, z: o.z === undefined ? 0.08 : o.z, rot: o.rot || 0, sx, sz: o.sz, color, alpha: o.alpha === undefined ? 1 : o.alpha, dur: o.dur === undefined ? 0 : o.dur, prio: 1 });
  const kill = (h) => { if (h) sh.kill(h); };

  // ---------- fx-message objects (wall / barrier / guide / firewall / portal / beacon / pin / ticket / trap) ----------
  const objs = new Map(); // oid -> rec
  const MAX_OBJ = 20;
  function addObj(m) {
    if (!fin(m.x, m.y) || !m.oid) return false;
    const old = objs.get(m.oid); if (old) { old.left = Math.max(old.left, (m.ms || 3000) / 1000); return true; }
    if (objs.size >= MAX_OBJ) return false;
    const owner = m.sid ? ent(m.sid) : null;
    const ownerChamp = (owner && owner.champ) || m.champ || '';
    const team = m.team || (owner && owner.team) || 'blue';
    const col = fin(m.color) ? m.color : colOf(m.sid, team), life = Math.max(1, (m.ms || 6000) / 1000), kind = m.kind || 'pin';
    const rec = {
      oid: m.oid, kind, x: m.x, y: m.y, x2: m.x2, y2: m.y2,
      r: m.r || 70, thick: m.thick || 46, left: life, life, col,
      tid: null, pair: m.pair, sid: m.sid, team, slot: m.slot || '',
      ownerChamp, pin: m.pin || '', access: m.access || m.filter || '',
      hiddenAfterMs: m.hiddenAfterMs || 0, hid: false, born: time,
      builder: '',
    };
    const useWallPortal = wallPortals.supports(kind);
    const built = useWallPortal
      ? wallPortals.build(rec, m, ownerChamp)
      : trapPins.build(rec, m, ownerChamp);
    if (!built) return false;
    rec.builder = useWallPortal ? 'wp' : 'tp';
    // Team-coded ground base ring/border (cyan/teal ally vs crimson/amber enemy, colorblind-aware)
    const tCol = teamRingColor(team);
    const isLineObj = (kind === 'wall' || kind === 'barrier' || kind === 'guide' || kind === 'firewall') && fin(rec.x2, rec.y2);
    if (isLineObj) {
      const dx = (rec.x2 - rec.x) * S, dz = (rec.y2 - rec.y) * S;
      const len = Math.max(0.45, Math.hypot(dx, dz));
      const ang = Math.atan2(rec.y2 - rec.y, rec.x2 - rec.x);
      const thickW = Math.max(0.32, (rec.thick || 46) * S * 0.68);
      rec.teamRing = shapeP(SH.STREAK, (rec.x + rec.x2) * 0.5, (rec.y + rec.y2) * 0.5, len * 0.52, tCol, { rot: ang, sz: thickW, z: 0.045, alpha: 0.64 });
    } else {
      const trRad = Math.max(0.82, rec.r * S * (kind === 'portal' ? 1.32 : 1.06));
      rec.teamRing = shapeP(SH.RING, rec.x, rec.y, trRad, tCol, { z: 0.055, alpha: 0.78 });
    }
    const wx = m.x * S, wz = m.y * S;
    if (nearCam(m.x, m.y)) {
      sh.add({ type: SH.FLASH, x: wx, y: wz, z: 0.5, sx: 1.6, dur: 0.14, color: 0xffffff, prio: 1 });
      sh.add({ type: SH.RING, x: wx, y: wz, z: 0.08, sx: Math.max(1.8, rec.r * S * 2), dur: 0.5, color: rec.col, prio: 1 });
      addShake(0.03);
    }
    objs.set(m.oid, rec);
    if (kind === 'portal') {
      let mate = null;
      for (const o of objs.values()) {
        if (o.oid === rec.oid || o.kind !== 'portal') continue;
        if ((rec.pair && (o.pair === rec.pair || o.oid === rec.pair || rec.oid === o.pair)) || (o.pair && o.pair === rec.oid) || (!rec.pair && !o.pair && rec.sid && o.sid === rec.sid)) {
          mate = o;
          break;
        }
      }
      if (mate) wallPortals.linkPair(rec, mate);
    }
    return true;
  }
  function updObj(m) {
    const rec = m && m.oid ? objs.get(m.oid) : null;
    if (!rec) return false;
    const nextAccess = m.access || m.filter || '';
    if (nextAccess) rec.access = nextAccess;
    if (rec.builder === 'wp') {
      wallPortals.updateAccess(rec, rec.access, m.color);
    } else if (fin(m.color)) {
      rec.col = m.color;
    }
    const wx = rec.x * S, wz = rec.y * S;
    sh.add({ type: SH.RING, x: wx, y: wz, z: 0.08, sx: Math.max(1.2, rec.r * S * 1.4), dur: 0.35, color: rec.col, prio: 1 });
    return true;
  }
  function dropObj(rec, boom, by = '') {
    const near = nearCam(rec.x, rec.y);
    const wx = rec.x * S, wz = rec.y * S;
    if (rec.builder === 'wp') {
      if (boom && near) {
        sh.add({ type: SH.FLASH, x: wx, y: wz, z: 0.6, sx: 1.8, dur: 0.3, color: 0xffffff, prio: 1 });
        sh.add({ type: SH.RING, x: wx, y: wz, z: 0.08, sx: Math.max(1.8, rec.r * S * 1.6), dur: 0.4, color: rec.col, prio: 1 });
        addShake(0.05);
      }
      wallPortals.release(rec, !!(boom && near));
    } else {
      if (boom && near) addShake(0.05);
      trapPins.release(rec, !!(boom && near), near ? by : '');
    }
    kill(rec.teamRing); rec.teamRing = null;
    if (rec.tid) { tg.end(rec.tid); rec.tid = null; }
    objs.delete(rec.oid);
  }
  function stepObjs(dt) {
    const mine = myTeam();
    for (const rec of objs.values()) {
      rec.left -= dt; if (rec.left <= 0) { dropObj(rec, false); continue; }
      const ageMs = (time - rec.born) * 1000;
      const enemyStealthed = rec.hiddenAfterMs > 0 && ageMs >= rec.hiddenAfterMs && rec.team !== mine;
      if (enemyStealthed) {
        if (!rec.hid) {
          rec.hid = true;
          if (rec.teamRing) rec.teamRing.a = 0;
          if (rec.builder === 'wp') wallPortals.update(rec, dt, time, 0, 1);
          else trapPins.setStealthHidden(rec, true);
        }
        continue;
      }
      if (rec.hid) {
        rec.hid = false;
        if (rec.builder === 'tp') trapPins.setStealthHidden(rec, false);
      }
      const allyStealthed = rec.hiddenAfterMs > 0 && ageMs >= rec.hiddenAfterMs && rec.team === mine;
      const k = (rec.left < 0.5 ? rec.left / 0.5 : 1) * (allyStealthed ? 0.55 : 1), pulse = 0.75 + 0.25 * Math.sin(time * 9 + rec.born * 3);
      if (rec.teamRing) rec.teamRing.a = (allyStealthed ? 0.45 : 0.76) * k;
      if (rec.builder === 'wp') wallPortals.update(rec, dt, time, k, pulse);
      else trapPins.update(rec, dt, time, k, pulse, allyStealthed);
    }
  }

  // ---------- timed live records (tether / link / timebox / echo / charge / suppress / reload / zone plinth) ----------
  const live = new Map(); // key -> rec
  function addLive(key, kind, m, color) {
    const old = live.get(key); if (old) dropLive(old); if (live.size >= 24) return;
    const dur = Math.max(0.3, (m.ms || 3000) / 1000);
    const aId = (kind === 'suppress' ? m.tid : null) || m.sid || m.a || null;
    const ownerEnt = (m.sid ? ent(m.sid) : null) || (aId ? ent(aId) : null);
    const ownerChamp = (ownerEnt && ownerEnt.champ) || m.champ || '';
    const rec = { key, kind, a: aId, b: m.to || m.b || null, left: dur, dur, col: color, ph: rngFn() * 6, x: m.x, y: m.y, ownerChamp };
    tetherAuras.acquireLive(rec, m, ownerChamp);
    live.set(key, rec);
  }
  function dropLive(rec) { tetherAuras.releaseLive(rec); live.delete(rec.key); }
  const endLive = (key) => { const r = live.get(key); if (r) dropLive(r); };
  function stepLive(dt) {
    for (const rec of live.values()) {
      rec.left -= dt; if (rec.left <= 0 && rec.kind !== 'charge') { dropLive(rec); continue; }
      const A = rec.a ? ent(rec.a) : null;
      const B = rec.b ? ent(rec.b) : null;
      tetherAuras.updateLive(rec, A, B, dt, time);
    }
  }

  // ---------- Zero shadow clone ----------
  const shadowsLive = new Map(); // sid -> {g, left, x, y, gy, ring, hex, teamRing, tether, flash, col}
  function addShadow(m) {
    if (!m.sid || !fin(m.x, m.y)) return;
    let s = shadowsLive.get(m.sid); if (s) endShadow(m.sid, true);
    if (shadowsLive.size >= 6) return;
    const col = fin(m.color) ? m.color : 0xb084ff;
    const owner = ent(m.sid);
    const tCol = teamRingColor((owner && owner.team) || m.team || 'blue');
    const wx = m.x * S, wz = m.y * S, gy = groundY(wx, wz);
    const g = turretUnits.acquireShadow(col);
    g.userData.baseY = gy;
    g.position.set(wx, gy, wz);
    s = {
      g, left: Math.max(1, (m.ms || 6000) / 1000), x: m.x, y: m.y, gy,
      ring: shapeP(SH.RING, m.x, m.y, 1.0, col, { alpha: 0.9 }),
      hex: shapeP(SH.HEX, m.x, m.y, 0.7, 0x2b1a4a, { alpha: 0.9 }),
      teamRing: shapeP(SH.RING, m.x, m.y, 1.18, tCol, { z: 0.055, alpha: 0.78 }),
      tether: shapeP(SH.STREAK, 0, 0, 0.5, col, { sz: 0.07, z: 0.7, alpha: 0.6 }),
      flash: 0, col,
    };
    shadowsLive.set(m.sid, s);
    sh.add({ type: SH.FLASH, x: wx, y: wz, z: 0.9, sx: 2.2, dur: 0.16, color: 0xffffff, prio: 1 });
    sh.add({ type: SH.RING, x: wx, y: wz, z: 0.08, sx: 2.2, dur: 0.5, color: col, prio: 1 });
  }
  function endShadow(sid, quiet) {
    const s = shadowsLive.get(sid); if (!s) return; shadowsLive.delete(sid);
    if (!quiet) sh.add({ type: SH.RING, x: s.x * S, y: s.y * S, z: 0.08, sx: 1.8, dur: 0.45, color: s.col, prio: 1 });
    turretUnits.releaseShadow(s.g); kill(s.ring); kill(s.hex); kill(s.teamRing); kill(s.tether);
  }
  function stepShadows(dt) {
    for (const [sid, s] of shadowsLive) {
      s.left -= dt; if (s.left <= 0) { endShadow(sid, false); continue; }
      const o = ent(sid); s.flash = Math.max(0, s.flash - dt * 4);
      const k = s.left < 0.6 ? s.left / 0.6 : 1;
      const yaw = (o && fin(o.x, o.y)) ? -Math.atan2(o.y - s.y, o.x - s.x) + 1.5708 : undefined;
      turretUnits.updateShadow(s.g, dt, time, s.flash, k, yaw);
      s.hex.rot = time * 0.9; s.ring.a = k; s.hex.a = 0.8 * k;
      if (s.teamRing) s.teamRing.a = 0.76 * k;
      if (o && fin(o.x, o.y)) {
        const dx = (o.x - s.x) * S, dz = (o.y - s.y) * S, L = Math.hypot(dx, dz);
        const mx = (o.x + s.x) * 0.5 * S, mz = (o.y + s.y) * 0.5 * S;
        sh.set(s.tether, mx, mz, 0.7, Math.atan2(dz, dx));
        s.tether.sx = L / 2; s.tether.a = 0.35 * k;
      }
    }
  }
  const shadowFlash = (sid) => { const s = shadowsLive.get(sid); if (s) { s.flash = 1; sh.add({ type: SH.FLASH, x: s.x * S, y: s.y * S, z: 0.9, sx: 1.8, dur: 0.14, color: 0xffffff, prio: 1 }); } };

  // ---------- unit-backed objects: turret / barricade / ward / pet (from state.units) ----------
  const urec = new Map(); // unit id -> rec
  const heatOf = new Map(); // oid -> heat 0..10
  if (typeof window !== 'undefined') window.__threeObjHeat = heatOf;
  const angOf = new Map(); // oid -> aim angle
  const kickOf = new Map();
  function releaseUnitRec(r, withRing) {
    if (r.kind === 'turret') {
      turretUnits.releaseTurret(r.g);
      if (withRing && r.h) sh.add({ type: SH.RING, x: r.h.x, y: r.h.y, z: 0.08, sx: 1.4, dur: 0.35, color: r.col, prio: 1 });
    } else if (r.kind === 'barricade') {
      turretUnits.releaseBarricade(r.g);
    } else if (r.kind === 'ward') {
      turretUnits.releaseWard(r.g);
      if (withRing && fin(r.wx, r.wz) && nearCam(r.wx / S, r.wz / S)) {
        // CCTV Ward destruction shatter burst
        sh.add({ type: SH.FLASH, x: r.wx, y: r.wz, z: 0.72, sx: 1.45, dur: 0.22, color: 0xffe8ec, prio: 1 });
        sh.add({ type: SH.RING, x: r.wx, y: r.wz, z: 0.09, sx: 1.85, dur: 0.36, color: r.teamCol || 0xff4f5f, prio: 1 });
        sh.add({ type: SH.STREAK, x: r.wx, y: r.wz, z: 0.55, rot: 0.785, sx: 0.85, sz: 0.12, dur: 0.28, color: 0xd8f4ff, prio: 1 });
        sh.add({ type: SH.STREAK, x: r.wx, y: r.wz, z: 0.56, rot: -0.785, sx: 0.85, sz: 0.12, dur: 0.28, color: 0xd8f4ff, prio: 1 });
        sh.add({ type: SH.RAYS, x: r.wx, y: r.wz, z: 0.25, sx: 1.35, dur: 0.30, color: r.col, prio: 1 });
      }
    } else if (r.g) {
      turretUnits.releasePet(r.g);
    }
    r.g = null;
    kill(r.h); kill(r.h2); kill(r.teamRing); kill(r.visionH);
  }
  function unitPass(st, dt) {
    if (!st.units) return;
    st.units.forEach((u, key) => {
      if (u.alive === false || !fin(u.x, u.y)) return; const k = u.kind;
      if (k !== 'obj' && k !== 'pet' && k !== 'ward') return;
      const id = u.id || key; let r = urec.get(id);
      const owner = u.owner != null ? ent(u.owner) : null;
      const col = colOf(u.owner, u.team);
      const wx = u.x * S, wz = u.y * S, gy = groundY(wx, wz);
      if (!r) {
        if (urec.size >= 40) return;
        const tCol = teamRingColor(u.team || (owner && owner.team) || 'blue');
        r = { id, kind: k === 'obj' ? (u.campId === 'turret' ? 'turret' : 'barricade') : k, g: null, h: null, h2: null, teamRing: null, visionH: null, gen: 0, col, teamCol: tCol, wx, wz, gy };
        if (r.kind === 'turret') {
          r.g = turretUnits.acquireTurret(col);
          r.h = shapeP(SH.HEX, u.x, u.y, 0.7, col, { alpha: 0.9 });
          r.teamRing = shapeP(SH.RING, u.x, u.y, 1.05, tCol, { z: 0.055, alpha: 0.84 });
          sh.add({ type: SH.FLASH, x: wx, y: wz, z: 0.5, sx: 1.4, dur: 0.16, color: 0xffffff, prio: 1 });
          sh.add({ type: SH.RING, x: wx, y: wz, z: 0.08, sx: 1.8, dur: 0.5, color: col, prio: 1 });
        } else if (r.kind === 'barricade') {
          r.g = turretUnits.acquireBarricade(col);
          r.h = shapeP(SH.RING, u.x, u.y, 0.66, col, { alpha: 0.55 });
          r.teamRing = shapeP(SH.RING, u.x, u.y, 0.94, tCol, { z: 0.055, alpha: 0.82 });
          sh.add({ type: SH.FLASH, x: wx, y: wz, z: 0.5, sx: 1.4, dur: 0.16, color: 0xffffff, prio: 1 });
        } else if (r.kind === 'ward') {
          r.g = turretUnits.acquireWard(col);
          r.h = shapeP(SH.RING, u.x, u.y, 7.5, tCol, { z: 0.06, alpha: 0.30 });
          r.teamRing = shapeP(SH.RING, u.x, u.y, 0.68, tCol, { z: 0.055, alpha: 0.85 });
          // Ward placement drop-in radar scan pulse
          if (nearCam(u.x, u.y)) {
            sh.add({ type: SH.FLASH, x: wx, y: wz, z: 0.82, sx: 1.35, dur: 0.16, color: 0xffffff, prio: 1 });
            sh.add({ type: SH.HEX, x: wx, y: wz, z: 0.09, sx: 1.15, dur: 0.42, color: 0x38e8ff, alpha: 0.9, prio: 1 });
            sh.add({ type: SH.RING, x: wx, y: wz, z: 0.08, sx: 2.2, dur: 0.44, color: tCol, alpha: 0.9, prio: 1 });
            sh.add({ type: SH.RING, x: wx, y: wz, z: 0.07, sx: 6.4, dur: 0.72, delay: 0.08, color: tCol, alpha: 0.55, prio: 1 });
          }
        } else {
          r.g = turretUnits.acquirePet(owner && owner.champ, col);
          r.h = shapeP(SH.RING, u.x, u.y, 0.8, col, { alpha: 0.8 });
          r.h2 = shapeP(SH.HEX, u.x, u.y, 0.5, col, { alpha: 0.5 });
          r.teamRing = shapeP(SH.RING, u.x, u.y, 0.98, tCol, { z: 0.055, alpha: 0.80 });
          if (owner && owner.champ === 'tester') r.visionH = shapeP(SH.RING, u.x, u.y, 6.5, 0xff9800, { z: 0.06, alpha: 0.28 });
        }
        urec.set(id, r);
      }
      r.gen = gen; r.wx = wx; r.wz = wz; r.gy = gy;
      if (r.h) sh.set(r.h, wx, wz);
      if (r.h2) sh.set(r.h2, wx, wz);
      if (r.teamRing) sh.set(r.teamRing, wx, wz);
      if (r.visionH) sh.set(r.visionH, wx, wz);
      if (r.g) { r.g.position.set(wx, gy, wz); }
      if (r.kind === 'turret') {
        const ang = angOf.get(id), heat = heatOf.get(id) || 0, kick = kickOf.get(id) || 0;
        if (kick > 0) kickOf.set(id, Math.max(0, kick - 0.05));
        turretUnits.updateTurret(r.g, dt, time, ang, heat, kick, r.col);
        r.h.a = 0.7 + 0.3 * Math.sin(time * (3 + heat)); r.h.rot = time * 0.6;
      } else if (r.kind === 'barricade') {
        turretUnits.updateBarricade(r.g, dt, time, u.maxHp > 0 ? u.hp / u.maxHp : 1);
      } else if (r.kind === 'ward') {
        turretUnits.updateWard(r.g, dt, time);
        r.h.rot = 0;
      } else {
        turretUnits.updatePet(r.g, dt, time);
        if (r.h2) r.h2.rot = time * 1.3;
      }
    });
    for (const [id, r] of urec) {
      if (r.gen === gen) continue;
      releaseUnitRec(r, true);
      urec.delete(id); heatOf.delete(id); angOf.delete(id); kickOf.delete(id);
    }
  }

  // ---------- champion-attached: shield bubble, stance aura, marks, orbs, mix, spotted, status ----------
  const crec = new Map(); // champion id -> rec
  const stanceColor = {};
  function stanceCol(champ, nm) {
    const key = champ + '.' + (nm || '');
    if (STANCE_COLORS[key] !== undefined) return STANCE_COLORS[key];
    if (stanceColor[champ] !== undefined) return stanceColor[champ];
    const d = CHAMPIONS[champ]; let c = d && fin(d.color) ? d.color : 0xffffff;
    if (d) for (const k in d.skills) if (d.skills[k].type === 'stance') { c = d.skills[k].color; break; }
    return (stanceColor[champ] = c);
  }
  const markSpecs = [];
  for (const [champ, d] of Object.entries(CHAMPIONS)) for (const sl of 'qwer') { const sk = d.skills && d.skills[sl]; if (sk && sk.mark) markSpecs.push({ champ, slot: sl, color: sk.color, tag: sk.mark.tag, max: sk.mark.max || 1, ms: (sk.mark.ms || 5000) / 1000, type: sk.type }); }
  const marks = new Map(); // victim id -> {n, left, color, spr, key, lastAdd}
  function clearMark(victim, tag) {
    const m = marks.get(victim);
    if (m && (!tag || m.tag === tag)) { if (m.spr) { sprites.put(m.spr); m.spr = null; } marks.delete(victim); }
  }
  function clearMarksByTag(tag, enemyOfTeam) {
    for (const [id, m] of [...marks]) {
      if (m.tag !== tag) continue;
      if (enemyOfTeam) { const e = ent(id); if (e && e.team === enemyOfTeam) continue; }
      clearMark(id, tag);
    }
  }
  function addMark(victim, spec, color) {
    const v = ent(victim); if (!v || !(v.champ || v.kind === 'dummy')) return;
    let m = marks.get(victim); const keyNow = time;
    if (m && keyNow - m.lastAdd < 0.12) return;
    if (!m) { if (marks.size >= 14) return; m = { n: 0, left: 0, color, spr: null, key: '', lastAdd: -9, tag: spec.tag }; marks.set(victim, m); }
    m.n = Math.min(spec.max, (m.left > 0 ? m.n : 0) + 1); m.left = spec.ms; m.color = color; m.lastAdd = keyNow; m.tag = spec.tag;
    if (m.spr) m.key = ''; const p = v; sh.add({ type: SH.FLASH, x: p.x * S, y: p.y * S, z: 1.6, sx: 0.9, dur: 0.18, color, prio: 1 });
  }
  const MARK_GLYPH = { glitch: '<!>', vuln: '[X]', stale: '[T]', nit: '[!]', paged: '[P]' };
  function stepMarks(dt) {
    for (const [id, m] of marks) {
      m.left -= dt; const e = ent(id);
      if (m.left <= 0 || !e || e.dead || e.alive === false) { if (m.spr) { sprites.put(m.spr); m.spr = null; } marks.delete(id); continue; }
      const key = m.tag + m.n; if (!m.spr) { m.spr = sprites.get(); m.spr.visible = true; m.spr.renderOrder = 61; m.key = ''; }
      if (m.key !== key) { m.key = key; m.spr.material.map = glyph((MARK_GLYPH[m.tag] || '[*]') + (m.n > 1 ? ' x' + m.n : ''), m.color, 160, 64); m.spr.material.needsUpdate = true; m.spr.scale.set(0.9 + (m.n > 1 ? 0.3 : 0), 0.36, 1); }
      m.spr.position.set(e.x * S, groundY(e.x * S, e.y * S) + 2.05 + Math.sin(time * 4 + id.length) * 0.05, e.y * S); m.spr.material.opacity = m.left < 0.6 ? m.left / 0.6 : 1;
    }
  }
  function dropChampRec(r) {
    if (r.bub) bubbles.put(r.bub);
    if (r.ssBub) bubbles.put(r.ssBub);
    if (r.stS) sprites.put(r.stS);
    if (r.silS) sprites.put(r.silS);
    if (r.pkgMesh) turretUnits.releasePackage(r.pkgMesh);
    for (const o of r.orbs) orbs.put(o);
    for (const o of r.mixOrbs) orbs.put(o);
    kill(r.sh); kill(r.stH); kill(r.spRing); kill(r.spCross); kill(r.haloH);
  }
  function champPass(st) {
    if (!st.champions) return;
    const mine = myTeam();
    st.champions.forEach((c, key) => {
      if (!fin(c.x, c.y)) return; const id = c.id || key; let r = crec.get(id);
      const hid = c.dead || ((c.stealthed || hasBuff(c.buffs, 'stealth')) && c.team !== mine);
      if (!r) { if (!c.champ) return; r = { id, bub: null, sh: null, ssBub: null, st: '', stH: null, stS: null, silS: null, spRing: null, spCross: null, haloH: null, pkgMesh: null, orbs: [], mixOrbs: [], mixStr: '', orbN: 0, hasPkg: false, silenced: false, spellshield: false, spotted: false, revive: false, buffs: null, gen: 0 }; crec.set(id, r); }
      r.gen = gen; const wx = c.x * S, wz = c.y * S, gy = groundY(wx, wz);
      // shield bubble
      const sv = !hid && c.shield > 0;
      if (sv && !r.bub) { r.bub = bubbles.get(); r.bub.visible = true; setDomeColor(r.bub.material, colOf(id, c.team, 0x6cffd6)); r.sh = shapeP(SH.HEX, c.x, c.y, 1.0, 0xffffff, { alpha: 0.6 }); }
      else if (!sv && r.bub) { bubbles.put(r.bub); r.bub = null; kill(r.sh); r.sh = null; }
      if (r.bub) { r.bub.position.set(wx, gy + 0.7, wz); const k = 1 + 0.03 * Math.sin(time * 8); r.bub.scale.set(k, k * 1.05, k); setDomeOpacity(r.bub.material, 0.2 + 0.08 * Math.sin(time * 6)); setMatTime(r.bub.material, time); sh.set(r.sh, wx, wz); r.sh.rot = time * 0.5; }
      // parse buffs only when changed
      if (c.buffs !== r.buffs) {
        r.buffs = c.buffs;
        const tags = parseKitTags(c.buffs);
        // stance aura
        const nm = tags.stance || '';
        if (nm !== r.st) {
          r.st = nm; if (r.stS) { sprites.put(r.stS); r.stS = null; } kill(r.stH); r.stH = null;
          if (nm) {
            const col = stanceCol(c.champ, nm);
            r.stS = sprite(nm.toUpperCase().replace(/_/g, ' '), col, 1.5, 0.42, 192, 64, 'bold 34px "Segoe UI", Arial');
            r.stH = shapeP(SH.HEX, c.x, c.y, 1.0, col, { alpha: 0.55, z: 0.07 }); r.stCol = col;
            sh.add({ type: SH.RING, x: wx, y: wz, sx: 1.9, dur: 0.45, color: col, prio: 1 });
            sh.add({ type: SH.FLASH, x: wx, y: wz, z: 1.4, sx: 1.2, dur: 0.14, color: 0xffffff, prio: 1 });
          }
        }
        // Model kit:orbs:N
        r.orbN = Math.max(0, Math.min(3, parseInt(tags.orbs || '0', 10) || 0));
        while (r.orbs.length < r.orbN) { const o = orbs.get(); o.material = orbMat(0x6cffd6); o.scale.setScalar(1.0); o.visible = true; r.orbs.push(o); }
        while (r.orbs.length > r.orbN) orbs.put(r.orbs.pop());
        // Brew kit:mix:...
        const ms = (tags.mix || '').slice(0, 3);
        if (ms !== r.mixStr) {
          r.mixStr = ms;
          while (r.mixOrbs.length < ms.length) { const o = orbs.get(); o.scale.setScalar(0.9); o.visible = true; r.mixOrbs.push(o); }
          while (r.mixOrbs.length > ms.length) orbs.put(r.mixOrbs.pop());
          for (let i = 0; i < ms.length; i++) r.mixOrbs[i].material = orbMat(MIX_COLORS[ms[i]] ?? 0xffd27a);
        }
        // Rush kit:pkg
        r.hasPkg = !!(tags.pkg && tags.pkg !== '0' && tags.pkg !== 'false');
        // Status flags
        r.silenced = hasBuff(c.buffs, 'silenced');
        r.spellshield = hasBuff(c.buffs, 'spellshield');
        r.spotted = hasBuff(c.buffs, 'spotted');
        r.revive = hasBuff(c.buffs, 'cc:revive');
      }
      if (r.stH) { sh.set(r.stH, wx, wz); r.stH.rot = time * 0.8; r.stH.a = hid ? 0 : 0.5; r.stS.position.set(wx, gy + 2.3, wz); r.stS.visible = !hid; }
      // Model orbiting orbs
      for (let i = 0; i < r.orbs.length; i++) {
        const o = r.orbs[i], a = time * 2.6 + (i * Math.PI * 2) / Math.max(1, r.orbs.length);
        o.visible = !hid;
        if (!hid) o.position.set(wx + Math.cos(a) * 0.68, gy + 1.05 + Math.sin(time * 4 + i) * 0.1, wz + Math.sin(a) * 0.68);
      }
      // Brew floating mix dots
      for (let i = 0; i < r.mixOrbs.length; i++) {
        const o = r.mixOrbs[i], off = (i - (r.mixOrbs.length - 1) * 0.5) * 0.3;
        o.visible = !hid;
        if (!hid) o.position.set(wx + off, gy + 2.02 + Math.sin(time * 4.5 + i * 1.2) * 0.05, wz);
      }
      // Rush carried package (synced from kit:pkg, hidden when dead/stealthed)
      const showPkg = !hid && r.hasPkg;
      if (showPkg && !r.pkgMesh) { r.pkgMesh = turretUnits.acquirePackage(); }
      else if (!showPkg && r.pkgMesh) { turretUnits.releasePackage(r.pkgMesh); r.pkgMesh = null; }
      if (r.pkgMesh) { r.pkgMesh.position.set(wx, gy + 1.95 + Math.sin(time * 4) * 0.05, wz); r.pkgMesh.rotation.y = time * 2; }
      // Silenced overhead sprite
      const showSil = !hid && r.silenced;
      if (showSil && !r.silS) { r.silS = sprite('MUTE', 0xff6b6b, 1.05, 0.42, 160, 64, 'bold 38px "Segoe UI", Arial'); }
      else if (!showSil && r.silS) { sprites.put(r.silS); r.silS = null; }
      if (r.silS) { r.silS.position.set(wx, gy + 2.48 + Math.sin(time * 6) * 0.04, wz); r.silS.visible = true; }
      // Spellshield glowing sphere
      const showSS = !hid && r.spellshield;
      if (showSS && !r.ssBub) { r.ssBub = bubbles.get(); r.ssBub.visible = true; setDomeColor(r.ssBub.material, 0x48dbfb); }
      else if (!showSS && r.ssBub) { bubbles.put(r.ssBub); r.ssBub = null; }
      if (r.ssBub) { r.ssBub.position.set(wx, gy + 0.75, wz); const k = 1.12 + 0.04 * Math.sin(time * 9); r.ssBub.scale.set(k, k, k); setDomeOpacity(r.ssBub.material, 0.24 + 0.08 * Math.sin(time * 7)); setMatTime(r.ssBub.material, time); }
      // Tester spotted targeting reticle
      const showSp = !hid && r.spotted;
      if (showSp && !r.spRing) {
        r.spRing = shapeP(SH.RING, c.x, c.y, 1.05, 0xff3b3b, { z: 0.14, alpha: 0.9 });
        r.spCross = shapeP(SH.PLUS, c.x, c.y, 0.85, 0xff3b3b, { z: 0.15, alpha: 0.8 });
      } else if (!showSp && r.spRing) { kill(r.spRing); kill(r.spCross); r.spRing = null; r.spCross = null; }
      if (r.spRing) { sh.set(r.spRing, wx, wz); r.spRing.rot = time * 1.4; sh.set(r.spCross, wx, wz); r.spCross.rot = -time * 1.4; }
      // cc:revive golden halo above champion
      const showHalo = !hid && r.revive;
      if (showHalo && !r.haloH) { r.haloH = shapeP(SH.RING, c.x, c.y, 0.55, 0xffd23f, { z: 2.15, alpha: 0.95 }); }
      else if (!showHalo && r.haloH) { kill(r.haloH); r.haloH = null; }
      if (r.haloH) { sh.set(r.haloH, wx, wz, 2.15 + Math.sin(time * 5) * 0.04, time * 1.6); }
    });
    for (const [id, r] of crec) if (r.gen !== gen) { dropChampRec(r); crec.delete(id); }
  }

  // ---------- signature cast impact ----------
  const lastCast = new Map(); let edge = null, edgeT = 0;
  const icons = []; // {s, t}
  const ICON_MAX = 6;
  function edgeFlash(color) {
    try {
      if (!edge) {
        edge = document.createElement('div'); edge.style.cssText = 'position:fixed;pointer-events:none;z-index:40;opacity:0;transition:opacity .12s ease-out;';
        document.body.appendChild(edge);
      }
      const cv = document.querySelector('canvas'), r = cv ? cv.getBoundingClientRect() : { left: 0, top: 0, width: innerWidth, height: innerHeight };
      edge.style.left = r.left + 'px'; edge.style.top = r.top + 'px'; edge.style.width = r.width + 'px'; edge.style.height = r.height + 'px';
      const hex = '#' + tc.set(color).getHexString(); edge.style.background = `radial-gradient(ellipse at center, transparent 52%, ${hex}66 82%, ${hex}cc 100%)`;
      edge.style.transition = 'none'; edge.style.opacity = '0.9'; void edge.offsetWidth; edge.style.transition = 'opacity .5s ease-out'; edge.style.opacity = '0'; edgeT = 1;
    } catch (_) { /* no DOM */ }
  }
  const RAW_EMOJI_RE = /[\p{Extended_Pictographic}\uFE0F\u200D]/u;
  const NO_CAST = new Set([
    'hit', 'shot', 'petatk', 'obj', 'objEnd', 'objHeat', 'objUpd', 'pinBoom', 'trapEnd',
    'shadow', 'shadowEnd', 'tether', 'tetherEnd', 'link', 'linkEnd', 'linkShare',
    'timebox', 'timeboxEnd', 'echo', 'echoFire', 'charge', 'chargeEnd', 'pkg',
    'reload', 'reloadEnd', 'cc', 'ccBlock', 'ccBreak', 'miss', 'suppress', 'suppressEnd',
    'gping', 'stance', 'spell', 'itemAct', 'itemProc', 'augProc',
    'summon', 'dashChainEnd', 'grappleEnd', 'ricochetEnd', 'flight', 'ticketUse',
    'arena', 'arenaPulse', 'arenaEnd', 'attach', 'attachEnd', 'deny', 'track', 'objHit',
  ]);
  /** every skill cast: unmistakable moment (feet ring in champion colour + 1-frame flash + ASCII badge + shake by power; ult = big + edge flash). */
  function cast(m, col, skipGenericBurst = false) {
    if (!m || !m.sid || !m.slot || NO_CAST.has(m.k)) return;
    const posKey = m.k === 'circle' && fin(m.x, m.y) ? ':' + Math.round(m.x / 80) + ',' + Math.round(m.y / 80) : '';
    const key = m.sid + m.slot + posKey, now = time, last = lastCast.get(key);
    if (last !== undefined && now - last < 0.15) return; lastCast.set(key, now); if (lastCast.size > 80) lastCast.clear();
    const c = ent(m.sid); if (!c || !fin(c.x, c.y)) return;
    const def = CHAMPIONS[c.champ], stance = c.buffs ? parseKitTags(c.buffs).stance || '' : '';
    const sk = def ? resolveSkill(def, m.slot, stance) : null;
    const ult = m.slot === 'r', color = fin(col) ? col : (sk && fin(sk.color) ? sk.color : 0xffffff);
    if (!skipGenericBurst) {
      const size = ult ? 3.6 : 2.0, wx = c.x * S, wz = c.y * S, gy = groundY(wx, wz), local = m.sid === source.localId;
      sh.add({ type: SH.FLASH, x: wx, y: wz, z: 0.9, sx: size * 0.7, dur: 0.1, color: 0xffffff, alpha: 1, prio: 1 });
      sh.add({ type: SH.RING, x: wx, y: wz, sx: size, dur: ult ? 0.8 : 0.45, color, prio: 1 });
      if (ult) { sh.add({ type: SH.RAYS, x: wx, y: wz, z: 0.6, sx: size * 0.9, dur: 0.6, color, prio: 1 }); sh.add({ type: SH.RING, x: wx, y: wz, sx: size * 1.5, dur: 1.0, delay: 0.1, color: flair ? flair(m.sid) : 0xffffff, alpha: 0.7, prio: 1 }); }
      // windup marker at the TRUE radius for instant circles (delayed ones already get the router's own windup telegraph)
      if (m.k === 'circle' && fin(m.x, m.y) && !(m.delay > 40)) {
        const rel = relationOf(m.sid, c.team);
        tg.tele({ x: m.x, y: m.y, mode: 0, a: Math.max(0.8, (m.r || 100) * S), ext: Math.max(0.8, (m.r || 100) * S) * 1.1, color, delay: ult ? 0.3 : 0.2, relation: rel, teamRelation: rel });
      }
      // Never emit raw Unicode emoji cast sprites; allow clean ASCII badges only
      if (sk && typeof sk.icon === 'string' && sk.icon && !RAW_EMOJI_RE.test(sk.icon) && icons.length < ICON_MAX && (local || ult || size)) {
        const s = sprite(sk.icon, color, ult ? 1.5 : 1.0, ult ? 1.5 : 1.0, 96, 96, 'bold 48px Consolas, "Segoe UI", sans-serif');
        s.position.set(wx, gy + 2.4, wz);
        icons.push({ s, t: 0, dur: ult ? 1.0 : 0.7, base: ult ? 1.5 : 1.0 });
      }
      addShake(ult ? (local ? 0.16 : 0.04) : (local ? 0.04 : 0));
      if (ult && local) edgeFlash(color);
    }
    if (sk && sk.mark && m.k === 'circle' && fin(m.x, m.y)) { const st = source.state(); if (st && st.champions) st.champions.forEach((e, k) => { if (e.team !== c.team && !e.dead && Math.hypot(e.x - m.x, e.y - m.y) <= (m.r || 100) + 40) addMark(e.id || k, { tag: sk.mark.tag, max: sk.mark.max || 1, ms: (sk.mark.ms || 5000) / 1000 }, color); }); }
    // clear detonated marks (cache.r -> stale, oncall.q -> paged, lint.r -> nit)
    const detTag = (sk && sk.detonate && sk.detonate.tag) || (sk && sk.resolve && sk.resolve.detonate && sk.resolve.detonate.tag);
    if (detTag) {
      if (sk.resolve) clearMarksByTag(detTag, c.team);
      else if (m.tid || m.to) clearMark(m.tid || m.to, detTag);
      else if (m.k === 'circle' && fin(m.x, m.y)) { const st = source.state(); if (st && st.champions) st.champions.forEach((e, k) => { if (e.team !== c.team && Math.hypot(e.x - m.x, e.y - m.y) <= (m.r || 160) + 50) clearMark(e.id || k, detTag); }); }
      else if (m.k === 'dash' && fin(m.x1, m.y1)) { const st = source.state(); if (st && st.champions) st.champions.forEach((e, k) => { if (e.team !== c.team && Math.hypot(e.x - m.x1, e.y - m.y1) <= 130) clearMark(e.id || k, detTag); }); }
    }
    shadowFlash(m.sid);
  }
  function stepIcons(dt) {
    for (let i = icons.length - 1; i >= 0; i--) {
      const o = icons[i]; o.t += dt; const k = o.t / o.dur;
      if (k >= 1) { sprites.put(o.s); icons[i] = icons[icons.length - 1]; icons.pop(); continue; }
      o.s.position.y += dt * 0.8; o.s.material.opacity = k < 0.7 ? 1 : (1 - k) / 0.3; const sc = o.base * (1 + Math.max(0, 0.25 - o.t) * 3); o.s.scale.set(sc, sc, 1);
    }
  }

  // ---------- router hooks ----------
  /** returns true when the message was fully handled here (the router skips its own handling). */
  function onFx(m) {
    if (disposed || !m) return false;
    try {
      switch (m.k) {
        case 'obj': return addObj(m);
        case 'objUpd': return updObj(m);
        case 'objEnd': { const r = objs.get(m.oid); if (r) { dropObj(r, !!m.boom, m.by || ''); return true; } if (m.boom) { const u = ent(m.oid); if (u && nearCam(u.x, u.y)) { sh.add({ type: SH.FLASH, x: u.x * S, y: u.y * S, z: 0.6, sx: 2.0, dur: 0.3, color: 0xffb347, prio: 1 }); sh.add({ type: SH.RING, x: u.x * S, y: u.y * S, sx: 2.6, dur: 0.4, color: 0xff9800, prio: 1 }); addShake(0.06); } } return true; }
        case 'objHeat': heatOf.set(m.oid, m.h || 0); return true;
        case 'shot': if (m.oid) { if (fin(m.x, m.y, m.tx, m.ty)) angOf.set(m.oid, Math.atan2(m.ty - m.y, m.tx - m.x)); kickOf.set(m.oid, 1); if (fin(m.x, m.y)) sh.add({ type: SH.RING, x: m.x * S, y: m.y * S, sx: 1.1, dur: 0.25, color: fin(m.color) ? m.color : 0xff9800, alpha: 0.8, prio: 0 }); } return false;
        case 'shadow': addShadow(m); return true;
        case 'shadowEnd': endShadow(m.sid, false); return true;
        case 'tether': if (m.tid) addLive('t:' + m.tid, 'tether', m, fin(m.color) ? m.color : 0x7ed957); return true;
        case 'tetherEnd': endLive('t:' + m.tid); return true;
        case 'link': if (m.lid) addLive('l:' + m.lid, 'link', m, fin(m.color) ? m.color : 0x7ed957); return true;
        case 'linkEnd': endLive('l:' + m.lid); return true;
        case 'linkShare': { const a = ent(m.a), b = ent(m.b); if (a && b) sh.add({ type: SH.FLASH, x: b.x * S, y: b.y * S, z: 1.0, sx: 0.9, dur: 0.2, color: 0xffb088, prio: 1 }); return true; }
        case 'timebox': if (m.sid) addLive('tb:' + m.sid, 'timebox', m, fin(m.color) ? m.color : 0xffe066); return false;
        case 'timeboxEnd': endLive('tb:' + m.sid); return false;
        case 'echo': if (m.sid) addLive('e:' + m.sid, 'echo', m, 0x91a7ff); return true;
        case 'echoFire': endLive('e:' + m.sid); return false;
        case 'charge': if (m.sid) { m.ms = 6000; addLive('c:' + m.sid, 'charge', m, fin(m.color) ? m.color : 0xffffff); } return false;
        case 'chargeEnd': endLive('c:' + m.sid); return true;
        case 'suppress': if (m.tid || m.sid) addLive('sup:' + (m.tid || m.sid), 'suppress', m, 0xd63031); return false;
        case 'suppressEnd': endLive('sup:' + (m.tid || m.sid)); return false;
        case 'reload': if (m.sid) addLive('rl:' + m.sid, 'reload', m, 0xffd23f); return false;
        case 'reloadEnd': endLive('rl:' + m.sid); return false;
        case 'pkg': return true; // carried package is synced directly from kit:pkg in champPass (fog/death/stealth safe)
        case 'zone': if (fin(m.x, m.y) && m.tid) addLive('z:' + m.tid, 'zone', { x: m.x, y: m.y, ms: m.ms || 3000, sid: m.sid, champ: m.champ }, fin(m.color) ? m.color : 0xffffff); return false; // router still draws the true-radius zone
        case 'trapEnd': endLive('z:' + m.tid); return false;
        case 'pinBoom': {
          const r = objs.get(m.oid);
          if (r) {
            sh.add({ type: SH.RING, x: r.x * S, y: r.y * S, sx: Math.max(1.6, r.r * S * 1.4), dur: 0.4, color: r.col, prio: 1 });
            clearMarksByTag('nit', r.team);
          }
          return true;
        }
        case 'petatk': { const p = ent(m.id); if (p) sh.add({ type: SH.FLASH, x: p.x * S, y: p.y * S, z: 0.6, sx: 0.8, dur: 0.14, color: 0xffffff, prio: 0 }); return false; }
        case 'hit': {
          if (m.id && m.sid && m.slot) {
            const c = ent(m.sid), def = c && CHAMPIONS[c.champ], stance = c && c.buffs ? parseKitTags(c.buffs).stance || '' : '';
            const sk = def ? resolveSkill(def, m.slot, stance) : null;
            if (sk && sk.detonate && sk.detonate.tag) clearMark(m.id, sk.detonate.tag);
          }
          if (marks.size < 14 && fin(m.color)) { const v = ent(m.id); if (v) for (const sp of markSpecs) { if (sp.color !== m.color || sp.type === 'circle') continue; let own = false; const st = source.state(); if (st && st.champions) st.champions.forEach((c) => { if (c.champ === sp.champ && c.team !== v.team) own = true; }); if (own) { addMark(m.id, sp, m.color); break; } } }
          return false;
        }
        default: return false;
      }
    } catch (e) { console.warn('[fx] objects', e); return false; }
  }

  function update(dt) {
    if (disposed) return; time += dt; gen++;
    const st = source.state();
    if (st) { unitPass(st, dt); champPass(st); }
    stepObjs(dt); stepLive(dt); stepShadows(dt); stepMarks(dt); stepIcons(dt);
  }
  function warmup(gl, cam, sc) {
    if (disposed || !gl || typeof gl.compile !== 'function' || !cam) return;
    const restores = [
      wallPortals.prepareWarmup(),
      trapPins.prepareWarmup(),
      turretUnits.prepareWarmup(),
      tetherAuras.prepareWarmup(),
    ];
    const b = bubbles.get(); b.position.set(0, -1000, 0); b.visible = true;
    const o = orbs.get(); o.position.set(0, -1000, 0); o.visible = true;
    const sp = sprites.get();
    if (typeof document !== 'undefined') {
      sp.material.map = glyph('MUTE', 0xff6b6b, 160, 64, 'bold 38px "Segoe UI", Arial');
      sp.material.needsUpdate = true;
    }
    sp.position.set(0, -1000, 0); sp.visible = true;
    try { gl.compile(root, cam, sc || scene); } catch (_) { /* ignore */ }
    b.position.set(0, 0, 0); bubbles.put(b);
    o.position.set(0, 0, 0); orbs.put(o);
    sp.position.set(0, 0, 0); sprites.put(sp);
    for (let i = 0; i < restores.length; i++) restores[i]();
  }
  function setQuality(settings) {
    if (disposed || !settings || typeof settings !== 'object') return;
    const nextLite = settings.lite !== undefined ? !!settings.lite : settings.lodMode === 'low';
    wallPortals.setLite(nextLite);
    trapPins.setLite(nextLite);
    turretUnits.setLite(nextLite);
    tetherAuras.setLite(nextLite);
  }
  return {
    onFx, cast, update, warmup, setQuality,
    getHeat: (oid) => heatOf.get(oid) || 0,
    get count() { return objs.size + live.size + shadowsLive.size + urec.size + marks.size; },
    getCacheStats: () => fxCache.stats(),
    dispose() {
      if (disposed) return;
      disposed = true;
      for (const r of [...objs.values()]) dropObj(r, false);
      for (const r of [...live.values()]) dropLive(r);
      for (const k of [...shadowsLive.keys()]) endShadow(k, true);
      for (const r of urec.values()) releaseUnitRec(r, false);
      urec.clear(); heatOf.clear(); angOf.clear(); kickOf.clear();
      for (const r of crec.values()) dropChampRec(r);
      crec.clear(); marks.clear(); icons.length = 0;
      orbs.free.length = 0; bubbles.free.length = 0; sprites.free.length = 0;
      wallPortals.dispose();
      trapPins.dispose();
      turretUnits.dispose();
      tetherAuras.dispose();
      for (const o of glyphTex.values()) o.dispose(); glyphTex.clear();
      fxCache.dispose();
      scene.remove(root);
      if (edge && edge.parentNode) edge.parentNode.removeChild(edge);
      if (typeof window !== 'undefined' && window.__threeObjHeat === heatOf) delete window.__threeObjHeat;
    },
  };
}
export default createObjects;
