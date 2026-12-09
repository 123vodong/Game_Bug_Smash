// world/vision.js - Adaptive 96x96 (desktop high/med) / 80x80 (low/mobile) tactical Fog of War DataTexture,
// static bush + solid wall DDA occlusion, temporal smoothing, shared world FoW shader injector,
// quality-tier upload cadence, and lazy minimap shroud mask.
// Author: Duke Nguyen (duc.nguyen@onethesis.com)
import * as THREE_NS from 'three';
import { MAP_W, MAP_H, BUSHES, WALLS, FOUNTAIN, bushAt, distToSeg } from '../../../shared/moba/map.js';
import { wallDist, wallBounds } from '../../../shared/moba/nav.js';
import * as R from '../../../shared/moba/rules.js';
import { IS_MOBILE } from '../core/Quality.js';

const GRID_LOW = 80;
const GRID_HIGH = 96;
const FEATHER_PX = 140;
const BUSH_UNREVEALED_CAP = 0.16;
const UPLOAD_DELTA_EPS = 0.003;
const SNAP_EPS = 0.004;
const SMOOTH_RATE = 9.5;
const LOW_LERP_ALPHA = 0.55;
const MINIMAP_MAX_ALPHA = 148; // ~0.58 opacity so blueprint lanes/walls remain legible
const WORLD_SCALE = 0.01;

// Authoritative sight radii (sim px, unified with shared/moba/rules.js VISION_RADIUS & TeamRoom.js canSee())
const VIS = R.VISION_RADIUS || { champ: 1150, tower: 850, inhib: 750, core: 1050, minion: 650, ward: 750 };
const R_CHAMP = VIS.champ || 1150;
const R_MINION = VIS.minion || 650;
const R_TOWER = VIS.tower || 850;
const R_TOWER_BUSH = (R.TOWER && R.TOWER.range) || 600;
const R_CORE = VIS.core || 1050;
const R_CORE_BUSH = (R.CORE && R.CORE.range) || 640;
const R_INHIBITOR = VIS.inhib || (R.INHIBITOR && R.INHIBITOR.sightRadius) || 750;
const R_FOUNTAIN = 900;
const R_WARD = VIS.ward || (R.WARD && R.WARD.sightRadius) || 750;
const R_DRONE_DEFAULT = VIS.ward || 750;
const R_PET = 420;

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

const FALLBACK_WORLD_VEC = new THREE_NS.Vector2(MAP_W * WORLD_SCALE, MAP_H * WORLD_SCALE);

/**
 * Inject world-space Fog of War shroud sampling into any Three.js built-in material
 * (MeshStandardMaterial, MeshLambertMaterial, MeshBasicMaterial; supports InstancedMesh
 * and chains cleanly with existing onBeforeCompile / customProgramCacheKey).
 *
 * opts:
 *   mode: 'solid' (opaque/lit props, walls, bushes) | 'emissive' (unlit screens, LED trims) | 'additive' (wireframe holos)
 *   dimMin: minimum multiplier in fog for emissive/additive modes (default 0.22; solid uses uVisionDark)
 *   alphaMin: optional alpha multiplier in fog (default 1.0)
 *   bushTint: true for foliage so unrevealed bushes gain matching cool tactical shroud depth
 */
export function injectWorldFogOfWar(mat, visionUniforms, opts = {}) {
  if (!mat || !visionUniforms) return mat;
  mat.userData = mat.userData || {};
  if (mat.userData._hasWorldFow) return mat;

  const mode = opts.mode || 'solid';
  const dimMin = opts.dimMin != null ? opts.dimMin : (mode === 'solid' ? 1.0 : 0.22);
  const alphaMin = opts.alphaMin != null ? opts.alphaMin : 1.0;
  const useBushTint = !!opts.bushTint;
  const dimLit = Number(dimMin).toFixed(3);
  const alphaLit = Number(alphaMin).toFixed(3);
  const fowTag = `fow:${mode}:${dimLit}:${alphaLit}:${useBushTint ? 1 : 0}`;

  const prevCompile = mat.onBeforeCompile;
  const prevKeyFn = typeof mat.customProgramCacheKey === 'function' ? mat.customProgramCacheKey : null;
  mat.customProgramCacheKey = () => {
    const base = prevKeyFn ? prevKeyFn.call(mat) : '';
    return base ? `${base}|${fowTag}` : fowTag;
  };

  let fragBody;
  if (mode === 'additive') {
    fragBody = `
      vec2 fowUv = clamp(vFowWorldPos.xz / max(uFowWorld, vec2(0.0001)), vec2(0.0), vec2(1.0));
      float fowOn = clamp(uVisionOn, 0.0, 1.0);
      float fowVis = mix(1.0, clamp(texture2D(tVision, fowUv).r, 0.0, 1.0), fowOn);
      float fowClear = smoothstep(0.06, 0.92, fowVis);
      gl_FragColor.rgb *= mix(${dimLit}, 1.0, fowClear);
      gl_FragColor.a *= mix(${alphaLit}, 1.0, fowClear);
    `;
  } else if (mode === 'emissive') {
    fragBody = `
      vec2 fowUv = clamp(vFowWorldPos.xz / max(uFowWorld, vec2(0.0001)), vec2(0.0), vec2(1.0));
      float fowOn = clamp(uVisionOn, 0.0, 1.0);
      float fowVis = mix(1.0, clamp(texture2D(tVision, fowUv).r, 0.0, 1.0), fowOn);
      float fowClear = smoothstep(0.06, 0.92, fowVis);
      gl_FragColor.rgb = mix(gl_FragColor.rgb * ${dimLit} + uVisionTint * 0.14, gl_FragColor.rgb, fowClear);
      gl_FragColor.a *= mix(${alphaLit}, 1.0, fowClear);
    `;
  } else {
    fragBody = `
      vec2 fowUv = clamp(vFowWorldPos.xz / max(uFowWorld, vec2(0.0001)), vec2(0.0), vec2(1.0));
      vec4 fowSample = texture2D(tVision, fowUv);
      float fowOn = clamp(uVisionOn, 0.0, 1.0);
      float fowVis = mix(1.0, clamp(fowSample.r, 0.0, 1.0), fowOn);
      float fowExp = mix(1.0, clamp(fowSample.g, 0.0, 1.0), fowOn);
      float fowClear = smoothstep(0.06, 0.92, fowVis);
      float fowDark = mix(uVisionDark * mix(0.84, 1.0, fowExp), 1.0, fowClear);
      float fowLuma = dot(gl_FragColor.rgb, vec3(0.299, 0.587, 0.114));
      vec3 fowShroud = mix(gl_FragColor.rgb, uVisionTint + vec3(fowLuma * 0.36), 0.38);
      vec3 fowOut = mix(fowShroud * fowDark, gl_FragColor.rgb, fowClear);
      ${useBushTint ? `
      float fowBush = clamp(fowSample.b, 0.0, 1.0) * fowOn;
      vec3 bushDark = mix(fowOut * 0.62, vec3(0.022, 0.080, 0.090) + vec3(fowLuma * 0.14), 0.38);
      fowOut = mix(fowOut, bushDark, fowBush * 0.72);
      ` : ''}
      gl_FragColor.rgb = fowOut;
      ${alphaMin < 0.999 ? `gl_FragColor.a *= mix(${alphaLit}, 1.0, fowClear);` : ''}
    `;
  }

  mat.onBeforeCompile = (sh, renderer) => {
    if (typeof prevCompile === 'function') prevCompile.call(mat, sh, renderer);
    sh.uniforms.tVision = visionUniforms.tVision;
    sh.uniforms.uVisionOn = visionUniforms.uVisionOn;
    sh.uniforms.uVisionDark = visionUniforms.uVisionDark;
    sh.uniforms.uVisionTint = visionUniforms.uVisionTint;
    sh.uniforms.uFowWorld = visionUniforms.uWorld || { value: FALLBACK_WORLD_VEC };

    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vFowWorldPos;')
      .replace(
        '#include <project_vertex>',
        `vec4 fowWp = vec4( transformed, 1.0 );
        #ifdef USE_INSTANCING
          fowWp = instanceMatrix * fowWp;
        #endif
        fowWp = modelMatrix * fowWp;
        vFowWorldPos = fowWp.xyz;
        #include <project_vertex>`,
      );

    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying vec3 vFowWorldPos;\nuniform sampler2D tVision;\nuniform float uVisionOn;\nuniform float uVisionDark;\nuniform vec3 uVisionTint;\nuniform vec2 uFowWorld;',
      )
      .replace('#include <opaque_fragment>', `#include <opaque_fragment>\n{${fragBody}}`);
  };

  mat.userData._hasWorldFow = true;
  mat.userData._fowUniforms = visionUniforms;
  return mat;
}

function parseFowQueryOverride() {
  try {
    if (typeof location !== 'undefined' && location.search) {
      const q = new URLSearchParams(location.search).get('fow');
      if (q === '0' || q === 'false') return false;
      if (q === '1' || q === 'true') return true;
    }
  } catch (_) { /* ignore */ }
  return null;
}

function bushOverlapsCircle(b, sx, sy, r) {
  if (!b) return false;
  if (b.kind === 'circle') {
    const reach = r + (b.r || 0);
    const dx = sx - b.x;
    const dy = sy - b.y;
    return dx * dx + dy * dy <= reach * reach;
  }
  const hw = (b.w || 74) * 0.5;
  const reach = r + hw;
  const minX = (b.x1 < b.x2 ? b.x1 : b.x2) - reach;
  const maxX = (b.x1 > b.x2 ? b.x1 : b.x2) + reach;
  const minY = (b.y1 < b.y2 ? b.y1 : b.y2) - reach;
  const maxY = (b.y1 > b.y2 ? b.y1 : b.y2) + reach;
  if (sx < minX || sx > maxX || sy < minY || sy > maxY) return false;
  return distToSeg(sx, sy, b.x1, b.y1, b.x2, b.y2) <= reach;
}

function resolveTier(settings) {
  if (!settings) return 'high';
  if (settings.lite || settings.lodMode === 'low' || settings.level === 'low') return 'low';
  if (settings.lodMode === 'med' || settings.level === 'med') return 'med';
  return 'high';
}

export function createVisionGrid({ THREE = THREE_NS, world, source, quality } = {}) {
  const T = THREE || THREE_NS;
  const initTier = resolveTier(quality);
  const GRID = (initTier === 'low' || IS_MOBILE) ? GRID_LOW : GRID_HIGH;
  const CELLS = GRID * GRID;
  const worldId = (world && world.id) || '5v5';
  const is5v5World = worldId === '5v5';
  const worldW = (world && world.w) || MAP_W;
  const worldH = (world && world.h) || MAP_H;
  const bushesList = is5v5World ? BUSHES : ((world && world.bushes) || []);
  const lookupBush = (world && typeof world.bushAt === 'function')
    ? world.bushAt
    : (is5v5World ? bushAt : null);

  // Precomputed cell center world coordinates (sim px)
  const cellX = new Float32Array(GRID);
  const cellY = new Float32Array(GRID);
  for (let i = 0; i < GRID; i++) {
    cellX[i] = ((i + 0.5) / GRID) * worldW;
    cellY[i] = ((i + 0.5) / GRID) * worldH;
  }

  // Startup pre-bake: 1-based bush index per grid cell + sparse list of bush cells
  const bushIdToIndex = new Map();
  for (let i = 0; i < bushesList.length; i++) {
    const b = bushesList[i];
    if (b && b.id) bushIdToIndex.set(b.id, i + 1);
  }
  const bushCellMap = new Uint8Array(CELLS);
  const tmpBushCells = [];
  if (lookupBush && bushesList.length > 0) {
    for (let iy = 0; iy < GRID; iy++) {
      const cy = cellY[iy];
      const row = iy * GRID;
      for (let ix = 0; ix < GRID; ix++) {
        const bid = lookupBush(cellX[ix], cy);
        if (!bid) continue;
        const bIdx = bushIdToIndex.get(bid) || 0;
        if (bIdx > 0) {
          const idx = row + ix;
          bushCellMap[idx] = bIdx;
          tmpBushCells.push(idx);
        }
      }
    }
  }
  const bushCellIndices = new Uint16Array(tmpBushCells);
  const allyBushMask = new Uint8Array(bushesList.length + 1);
  const prevAllyBushMask = new Uint8Array(bushesList.length + 1);

  // Startup pre-bake: solid wall occlusion grid (AABB-culled, zero runtime allocations)
  const wallCellMap = new Uint8Array(CELLS);
  const wallsList = is5v5World ? WALLS : ((world && world.walls) || []);
  let hasWalls = false;
  for (let wi = 0; wi < wallsList.length; wi++) {
    const w = wallsList[wi];
    if (!w) continue;
    const b = wallBounds(w);
    const minX = Math.max(0, Math.floor((b[0] / worldW) * GRID));
    const maxX = Math.min(GRID - 1, Math.ceil((b[2] / worldW) * GRID));
    const minY = Math.max(0, Math.floor((b[1] / worldH) * GRID));
    const maxY = Math.min(GRID - 1, Math.ceil((b[3] / worldH) * GRID));
    const inset = w.kind === 'poly' ? -6 : 0;
    for (let iy = minY; iy <= maxY; iy++) {
      const cy = cellY[iy];
      const row = iy * GRID;
      for (let ix = minX; ix <= maxX; ix++) {
        if (wallCellMap[row + ix]) continue;
        if (wallDist(cellX[ix], cy, w) <= inset) {
          wallCellMap[row + ix] = 1;
          hasWalls = true;
        }
      }
    }
  }

  // Zero-allocation simulation & upload buffers
  const targetBuf = new Float32Array(CELLS);
  const smoothBuf = new Float32Array(CELLS);
  const exploredBuf = new Float32Array(CELLS);
  const bushShroudBuf = new Float32Array(CELLS);
  const texData = new Uint8Array(CELLS * 4);
  for (let i = 0; i < CELLS; i++) {
    texData[i * 4 + 3] = 255;
  }

  // Live RGBA DataTexture (96x96 on desktop high/med, 80x80 on low/mobile)
  const texture = new T.DataTexture(texData, GRID, GRID, T.RGBAFormat, T.UnsignedByteType);
  texture.minFilter = T.LinearFilter;
  texture.magFilter = T.LinearFilter;
  texture.wrapS = T.ClampToEdgeWrapping;
  texture.wrapT = T.ClampToEdgeWrapping;
  texture.generateMipmaps = false;
  texture.flipY = false;
  texture.colorSpace = T.NoColorSpace;
  texture.needsUpdate = true;

  // 1x1 fallback DataTexture when Fog of War is disabled (r=seen, g=explored, b=0 unrevealed-bush off)
  const dummyTex = new T.DataTexture(new Uint8Array([255, 255, 0, 255]), 1, 1, T.RGBAFormat, T.UnsignedByteType);
  dummyTex.minFilter = T.LinearFilter;
  dummyTex.magFilter = T.LinearFilter;
  dummyTex.wrapS = T.ClampToEdgeWrapping;
  dummyTex.wrapT = T.ClampToEdgeWrapping;
  dummyTex.generateMipmaps = false;
  dummyTex.flipY = false;
  dummyTex.colorSpace = T.NoColorSpace;
  dummyTex.needsUpdate = true;

  const uniforms = {
    tVision: { value: dummyTex },
    uVisionOn: { value: 0.0 },
    uVisionDark: { value: 0.44 },
    uVisionTint: { value: new T.Color(0x091622) },
    uWorld: { value: new T.Vector2(worldW * WORLD_SCALE, worldH * WORLD_SCALE) },
  };

  // Lazy offscreen 64x64 minimap shroud canvas & reused ImageData
  let mmCanvas = null;
  let mmCtx = null;
  let mmImgData = null;
  let minimapDirty = true;

  // Quality tier cadence state
  let tier = 'high';
  let rebuildInterval = 0.100;
  let uploadInterval = 1 / 30;
  let rebuildAcc = 999;
  let uploadAcc = 999;

  // Mode, override & transition state
  let override = parseFowQueryOverride();
  let enabled = override === true;
  let visionOnAmt = 0.0;
  let hasInitialBake = false;
  let forceUpload = false;
  let lastTeam = '';
  let lastPhase = '';
  let disposed = false;

  // Hoisted iteration state (zero closures allocated per tick)
  let curTeam = '';
  let curLocalId = null;
  let curPred = null;

  function markBushesOverlapped(sx, sy, radius) {
    for (let i = 0; i < bushesList.length; i++) {
      if (allyBushMask[i + 1]) continue;
      if (bushOverlapsCircle(bushesList[i], sx, sy, radius)) {
        allyBushMask[i + 1] = 1;
      }
    }
  }

  function hasLineOfSight(gx0, gy0, ix, iy, srcInWall) {
    const dx = ix - gx0;
    const dy = iy - gy0;
    const ax = dx < 0 ? -dx : dx;
    const ay = dy < 0 ? -dy : dy;
    const steps = ax > ay ? ax : ay;
    if (steps <= 1) return true;
    const inv = 1 / steps;
    const stepX = dx * inv;
    const stepY = dy * inv;
    const startK = srcInWall ? 2 : 1;
    let fx = gx0 + 0.5 + stepX * startK;
    let fy = gy0 + 0.5 + stepY * startK;
    for (let k = startK; k < steps; k++) {
      const cx = fx | 0;
      const cy = fy | 0;
      if (wallCellMap[cy * GRID + cx]) return false;
      fx += stepX;
      fy += stepY;
    }
    return true;
  }

  function stampDisc(sx, sy, radius, occlude = true) {
    if (!Number.isFinite(sx) || !Number.isFinite(sy) || !(radius > 0)) return;
    const minX = Math.max(0, Math.floor(((sx - radius) / worldW) * GRID - 0.5));
    const maxX = Math.min(GRID - 1, Math.ceil(((sx + radius) / worldW) * GRID - 0.5));
    const minY = Math.max(0, Math.floor(((sy - radius) / worldH) * GRID - 0.5));
    const maxY = Math.min(GRID - 1, Math.ceil(((sy + radius) / worldH) * GRID - 0.5));
    if (minX > maxX || minY > maxY) return;

    const doOcclude = occlude && hasWalls;
    let gx0 = 0;
    let gy0 = 0;
    let srcInWall = false;
    if (doOcclude) {
      gx0 = Math.max(0, Math.min(GRID - 1, Math.floor((sx / worldW) * GRID)));
      gy0 = Math.max(0, Math.min(GRID - 1, Math.floor((sy / worldH) * GRID)));
      srcInWall = wallCellMap[gy0 * GRID + gx0] === 1;
    }

    const r2 = radius * radius;
    const innerR = radius > FEATHER_PX ? radius - FEATHER_PX : 0;
    const innerR2 = innerR * innerR;
    const invFeather = 1 / Math.max(1, radius - innerR);

    for (let iy = minY; iy <= maxY; iy++) {
      const dy = cellY[iy] - sy;
      const dy2 = dy * dy;
      const row = iy * GRID;
      for (let ix = minX; ix <= maxX; ix++) {
        const dx = cellX[ix] - sx;
        const d2 = dx * dx + dy2;
        if (d2 >= r2) continue;
        let v = 1.0;
        if (d2 > innerR2) {
          const d = Math.sqrt(d2);
          const t = (radius - d) * invFeather;
          v = t * t * (3 - 2 * t);
        }
        const idx = row + ix;
        if (v <= targetBuf[idx]) continue;
        if (doOcclude && !hasLineOfSight(gx0, gy0, ix, iy, srcInWall)) continue;
        targetBuf[idx] = v;
      }
    }
  }

  const onChamp = (ch, key) => {
    if (!ch || ch.dead || ch.team !== curTeam) return;
    const cid = ch.id || key;
    const usePred = curLocalId && cid === curLocalId && curPred && Number.isFinite(curPred.x) && Number.isFinite(curPred.y);
    const px = usePred ? curPred.x : ch.x;
    const py = usePred ? curPred.y : ch.y;
    stampDisc(px, py, R_CHAMP, true);

    if (bushesList.length > 0) {
      let bIdx = (typeof ch.inBush === 'string' && ch.inBush) ? (bushIdToIndex.get(ch.inBush) || 0) : 0;
      if (!bIdx && (ch.inBush || usePred) && lookupBush) {
        const pb = lookupBush(px, py);
        if (pb) bIdx = bushIdToIndex.get(pb) || 0;
      }
      if (bIdx > 0) allyBushMask[bIdx] = 1;
    }
  };

  const onUnit = (u) => {
    if (!u || u.team !== curTeam) return;
    if (u.alive === false || (u.hp != null && u.hp <= 0)) return;
    const k = u.kind;
    if (k === 'melee' || k === 'ranged' || k === 'siege' || k === 'super' || k === 'siege_bot') {
      stampDisc(u.x, u.y, R_MINION, true);
      return;
    }
    if (k === 'ward') {
      stampDisc(u.x, u.y, R_WARD, true);
      if (lookupBush && bushesList.length > 0) {
        const wb = lookupBush(u.x, u.y);
        if (wb) {
          const bIdx = bushIdToIndex.get(wb) || 0;
          if (bIdx > 0) allyBushMask[bIdx] = 1;
        }
      }
      return;
    }
    const hasDroneObj = u._drone && (u._drone.vision == null || u._drone.vision > 0);
    const isDrone = !!(u.drone || hasDroneObj || (k === 'pet' && u.owner === 'tester'));
    if (isDrone) {
      const dr = (u._drone && u._drone.vision > 0) ? u._drone.vision : (u.sightRadius || R_DRONE_DEFAULT);
      stampDisc(u.x, u.y, dr, false);
      if (bushesList.length > 0) markBushesOverlapped(u.x, u.y, dr);
      return;
    }
    if (k === 'pet') {
      stampDisc(u.x, u.y, R_PET, true);
    }
  };

  const onStruct = (s) => {
    if (!s || s.team !== curTeam) return;
    if (s.alive === false || (s.hp != null && s.hp <= 0)) return;
    if (s.kind === 'tower') {
      stampDisc(s.x, s.y, R_TOWER, true);
      if (bushesList.length > 0) markBushesOverlapped(s.x, s.y, R_TOWER_BUSH);
    } else if (s.kind === 'core') {
      stampDisc(s.x, s.y, R_CORE, true);
      if (bushesList.length > 0) markBushesOverlapped(s.x, s.y, R_CORE_BUSH);
    } else if (s.kind === 'inhibitor') {
      stampDisc(s.x, s.y, R_INHIBITOR, true);
      if (bushesList.length > 0) markBushesOverlapped(s.x, s.y, R_INHIBITOR * 0.75);
    }
  };

  function rebuildGrid(st, team, localId, pred) {
    targetBuf.fill(0);
    allyBushMask.fill(0);

    // Allied fountain baseline (keeps base deck lit even while dead)
    const f = (world && world.fountain && world.fountain[team]) || FOUNTAIN[team];
    if (f && Number.isFinite(f.x) && Number.isFinite(f.y) && f.x >= 0 && f.y >= 0 && f.x <= worldW && f.y <= worldH) {
      stampDisc(f.x, f.y, R_FOUNTAIN, false);
    }

    curTeam = team;
    curLocalId = localId;
    curPred = pred;

    if (st) {
      if (st.champions && st.champions.forEach) st.champions.forEach(onChamp);
      if (st.units && st.units.forEach) st.units.forEach(onUnit);
      if (st.structures && st.structures.forEach) st.structures.forEach(onStruct);
    }

    // Post-pass over sparse bush cells: cap unrevealed bushes to tactical ambush shroud
    for (let i = 0; i < bushCellIndices.length; i++) {
      const idx = bushCellIndices[i];
      const bIdx = bushCellMap[idx];
      if (allyBushMask[bIdx] === 0 && targetBuf[idx] > BUSH_UNREVEALED_CAP) {
        targetBuf[idx] = BUSH_UNREVEALED_CAP;
      }
    }

    // Track whether any bush reveal state flipped since last upload
    for (let i = 1; i < allyBushMask.length; i++) {
      if (allyBushMask[i] !== prevAllyBushMask[i]) {
        prevAllyBushMask[i] = allyBushMask[i];
        forceUpload = true;
      }
    }
  }

  function stepSmoothingAndUpload(stepDt, snapImmediate) {
    const isLow = tier === 'low';
    const k = isLow ? LOW_LERP_ALPHA : (1 - Math.exp(-stepDt * SMOOTH_RATE));
    let maxDelta = 0;

    for (let i = 0; i < CELLS; i++) {
      const tgt = targetBuf[i];
      let next;
      if (snapImmediate) {
        next = tgt;
      } else {
        const cur = smoothBuf[i];
        const diff = tgt - cur;
        const ad = diff < 0 ? -diff : diff;
        next = ad < SNAP_EPS ? tgt : (cur + diff * k);
      }
      smoothBuf[i] = next;

      // Explored memory updates only when cell is genuinely seen above bush ambush cap
      if (next > 0.25 && next > exploredBuf[i]) {
        exploredBuf[i] = next;
      }

      // Smooth unrevealed-bush shroud channel (tVision.b) for crisp bush-pocket transitions
      const bIdx = bushCellMap[i];
      const bushTgt = (bIdx > 0 && allyBushMask[bIdx] === 0) ? 1.0 : 0.0;
      let bushNext;
      if (snapImmediate) {
        bushNext = bushTgt;
      } else {
        const bCur = bushShroudBuf[i];
        const bDiff = bushTgt - bCur;
        const bAd = bDiff < 0 ? -bDiff : bDiff;
        bushNext = bAd < SNAP_EPS ? bushTgt : (bCur + bDiff * k);
      }
      bushShroudBuf[i] = bushNext;

      const prevR = texData[i * 4] * (1 / 255);
      const d = next - prevR;
      const ad = d < 0 ? -d : d;
      if (ad > maxDelta) maxDelta = ad;

      const prevB = texData[i * 4 + 2] * (1 / 255);
      const db = bushNext - prevB;
      const adb = db < 0 ? -db : db;
      if (adb > maxDelta) maxDelta = adb;
    }

    if (maxDelta > UPLOAD_DELTA_EPS || forceUpload || snapImmediate) {
      for (let i = 0; i < CELLS; i++) {
        const o = i * 4;
        texData[o] = Math.round(clamp01(smoothBuf[i]) * 255);
        texData[o + 1] = Math.round(clamp01(exploredBuf[i]) * 255);
        texData[o + 2] = Math.round(clamp01(bushShroudBuf[i]) * 255);
        texData[o + 3] = 255;
      }
      texture.needsUpdate = true;
      minimapDirty = true;
      forceUpload = false;
    }
  }

  function syncMinimapCanvas() {
    if (disposed || typeof document === 'undefined') return null;
    if (!mmCanvas) {
      mmCanvas = document.createElement('canvas');
      mmCanvas.width = GRID;
      mmCanvas.height = GRID;
      mmCtx = mmCanvas.getContext('2d');
      if (!mmCtx) return null;
      mmImgData = mmCtx.createImageData(GRID, GRID);
      const d = mmImgData.data;
      for (let i = 0; i < CELLS; i++) {
        const o = i * 4;
        d[o] = 4;
        d[o + 1] = 11;
        d[o + 2] = 20;
        d[o + 3] = MINIMAP_MAX_ALPHA;
      }
      minimapDirty = true;
    }
    if (minimapDirty && mmCtx && mmImgData) {
      const d = mmImgData.data;
      for (let i = 0; i < CELLS; i++) {
        const v = clamp01(smoothBuf[i]);
        d[i * 4 + 3] = Math.round((1 - v) * MINIMAP_MAX_ALPHA);
      }
      mmCtx.putImageData(mmImgData, 0, 0);
      minimapDirty = false;
    }
    return mmCanvas;
  }

  function resetMemory() {
    targetBuf.fill(0);
    smoothBuf.fill(0);
    exploredBuf.fill(0);
    bushShroudBuf.fill(0);
    allyBushMask.fill(0);
    prevAllyBushMask.fill(0);
    hasInitialBake = false;
    forceUpload = true;
    minimapDirty = true;
  }

  function setQuality(s) {
    tier = resolveTier(s);
    if (tier === 'low') {
      rebuildInterval = 0.200;
      uploadInterval = 0.200;
    } else if (tier === 'med') {
      rebuildInterval = 0.125;
      uploadInterval = 1 / 15;
    } else {
      rebuildInterval = 0.100;
      uploadInterval = 1 / 30;
    }
  }

  function setOverride(val) {
    override = val === true ? true : (val === false ? false : null);
    if (override === false) {
      enabled = false;
      visionOnAmt = 0.0;
      uniforms.uVisionOn.value = 0.0;
      uniforms.tVision.value = dummyTex;
    } else if (override === true) {
      enabled = true;
      if (visionOnAmt <= 0.005) hasInitialBake = false;
      rebuildAcc = rebuildInterval;
      uploadAcc = uploadInterval;
      forceUpload = true;
    } else {
      rebuildAcc = rebuildInterval;
      uploadAcc = uploadInterval;
    }
  }

  function update(ctx, dt, predArg) {
    if (disposed) return;
    const stepDt = (dt > 0 && dt < 0.25) ? dt : (dt >= 0.25 ? 0.25 : 0);
    const st = ctx && ctx.state;
    const phase = (st && st.phase) || '';
    const localId = (source && source.localId) || (ctx && ctx.localId) || null;
    const me = (localId && st && st.champions && st.champions.get) ? st.champions.get(localId) : null;
    const myTeam = (me && (me.team === 'blue' || me.team === 'red')) ? me.team : null;

    if (phase !== lastPhase) {
      if (phase === 'lobby' || phase === 'select' || phase === 'loading') {
        resetMemory();
      }
      lastPhase = phase;
    }

    const isSandbox = !!(source && source.sim && source.sim.sandbox);
    const autoEnable = !!(
      is5v5World
      && !isSandbox
      && phase === 'playing'
      && (myTeam === 'blue' || myTeam === 'red')
    );
    const wantOn = override !== null ? override : autoEnable;
    enabled = wantOn;

    if (!wantOn) {
      if (visionOnAmt > 0.0) {
        visionOnAmt = stepDt > 0 ? visionOnAmt * Math.exp(-stepDt * 4.5) : 0.0;
        if (visionOnAmt < 0.005) visionOnAmt = 0.0;
        uniforms.uVisionOn.value = visionOnAmt;
      }
      if (visionOnAmt === 0.0 && uniforms.tVision.value !== dummyTex) {
        uniforms.tVision.value = dummyTex;
      }
      return;
    }

    const effTeam = myTeam || 'blue';
    if (effTeam !== lastTeam) {
      lastTeam = effTeam;
      resetMemory();
    }

    const rawPred = predArg !== undefined
      ? predArg
      : ((ctx && (ctx.pred || (ctx.camera && ctx.camera.userData && ctx.camera.userData.pred))) || null);
    const pred = (!source || source.kind === 'online' || (ctx && ctx.pred) || predArg) ? rawPred : null;

    if (uniforms.tVision.value !== texture) {
      uniforms.tVision.value = texture;
    }

    const firstBake = !hasInitialBake;
    rebuildAcc += stepDt;
    uploadAcc += stepDt;

    if (firstBake || rebuildAcc >= rebuildInterval) {
      rebuildAcc = 0;
      rebuildGrid(st, effTeam, localId, pred);
    }

    if (firstBake) {
      hasInitialBake = true;
      uploadAcc = 0;
      stepSmoothingAndUpload(0, true);
      visionOnAmt = override === true ? 1.0 : Math.max(visionOnAmt, 0.25);
    } else if (uploadAcc >= uploadInterval) {
      const accDt = uploadAcc;
      uploadAcc = 0;
      stepSmoothingAndUpload(accDt, false);
    }

    if (visionOnAmt < 1.0) {
      visionOnAmt = stepDt > 0 ? (1.0 - (1.0 - visionOnAmt) * Math.exp(-stepDt * 6.0)) : 1.0;
      if (visionOnAmt > 0.995) visionOnAmt = 1.0;
    }
    uniforms.uVisionOn.value = visionOnAmt;
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    enabled = false;
    uniforms.uVisionOn.value = 0.0;
    uniforms.tVision.value = dummyTex;
    texture.dispose();
    dummyTex.dispose();
    mmCanvas = null;
    mmCtx = null;
    mmImgData = null;
  }

  function sample(simX, simY) {
    if (!enabled) return 1.0;
    if (!Number.isFinite(simX) || !Number.isFinite(simY)) return 0.0;
    const ix = Math.max(0, Math.min(GRID - 1, Math.floor((simX / worldW) * GRID)));
    const iy = Math.max(0, Math.min(GRID - 1, Math.floor((simY / worldH) * GRID)));
    return targetBuf[iy * GRID + ix];
  }

  function isVisible(simX, simY, threshold = 0.25) {
    return !enabled || sample(simX, simY) >= threshold;
  }

  function isBushRevealed(simX, simY, bushId) {
    if (!enabled) return true;
    let bIdx = (typeof bushId === 'string' && bushId) ? (bushIdToIndex.get(bushId) || 0) : 0;
    if (!bIdx && lookupBush && Number.isFinite(simX) && Number.isFinite(simY)) {
      const bid = lookupBush(simX, simY);
      if (bid) bIdx = bushIdToIndex.get(bid) || 0;
    }
    if (bIdx > 0) return allyBushMask[bIdx] === 1;
    return sample(simX, simY) >= 0.25;
  }

  if (quality) setQuality(quality);

  return {
    texture,
    uniforms,
    gridSize: GRID,
    get minimapCanvas() {
      return syncMinimapCanvas();
    },
    isEnabled: () => enabled,
    sample,
    isVisible,
    isBushRevealed,
    setOverride,
    setQuality,
    update,
    dispose,
  };
}
