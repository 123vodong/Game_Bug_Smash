// world/ground.js - layered Cyber-Office floor, sunken cooling-channel river,
// beveled Mid crosswalk cable trays, and merged architectural floor inlays.
// Author: Duke Nguyen (duc.nguyen@onethesis.com)
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MAP_W, LANES, LANE_WIDTH, BASE_RADIUS, CAMPS, EPIC_SPOTS, RIVER, RIVER_PATH, FOUNTAIN, distToSeg } from '../../../shared/moba/map.js';
import { IS_MOBILE } from '../core/Quality.js';
import { injectWorldFogOfWar } from './vision.js';

export const S = 0.01; // mirrors Renderer.js scale
export const TEAM_COL = { blue: 0x39a8ff, red: 0xff4d5e, neutral: 0xffd23f };
export const asset = (rel) => new URL('../../../three/assets/' + rel, import.meta.url).href;

export function disposeTree(obj) {
  const seenTex = new Set();
  const seenMat = new Set();
  const seenGeo = new Set();
  obj.traverse((o) => {
    if (o.geometry && !seenGeo.has(o.geometry)) {
      seenGeo.add(o.geometry);
      o.geometry.dispose();
    }
    const mats = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
    const alt = o.userData && Array.isArray(o.userData._altMaterials) ? o.userData._altMaterials : null;
    const allMats = alt ? mats.concat(alt) : mats;
    for (const m of allMats) {
      if (!m || seenMat.has(m)) continue;
      seenMat.add(m);
      for (const k of Object.keys(m)) {
        const v = m[k];
        if (v && v.isTexture && !seenTex.has(v)) { seenTex.add(v); v.dispose(); }
      }
      const uSets = [m.uniforms, m.userData && m.userData.uniforms];
      for (const us of uSets) {
        if (!us) continue;
        for (const u of Object.values(us)) {
          if (u && u.value && u.value.isTexture && !seenTex.has(u.value)) {
            seenTex.add(u.value);
            u.value.dispose();
          }
        }
      }
      m.dispose();
    }
  });
  if (obj.parent) obj.parent.remove(obj);
}

const loader = new THREE.TextureLoader();
function makeDummyTex() {
  const t = new THREE.DataTexture(new Uint8Array([128, 128, 255, 220]), 1, 1);
  t.colorSpace = THREE.NoColorSpace;
  t.needsUpdate = true;
  return t;
}

function makeWhiteVisionTex() {
  const t = new THREE.DataTexture(new Uint8Array([255, 255, 0, 255]), 1, 1, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.minFilter = THREE.LinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.wrapS = THREE.ClampToEdgeWrapping;
  t.wrapT = THREE.ClampToEdgeWrapping;
  t.generateMipmaps = false;
  t.flipY = false;
  t.colorSpace = THREE.NoColorSpace;
  t.needsUpdate = true;
  return t;
}

const NOOP_WATER_FX = Object.freeze({ update() {}, reset() {}, dispose() {} });

export function tex(rel, srgb, aniso) {
  const t = loader.load(asset(rel));
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = aniso;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const is5v5 = (world) => !world || world.id === '5v5';
const smoothstep = (e0, e1, x) => {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

function distToRiver(px, pz) {
  const pts = RIVER_PATH && RIVER_PATH.length >= 2 ? RIVER_PATH : [RIVER.from, RIVER.to];
  let best = 1e9;
  for (let i = 0; i < pts.length - 1; i++) {
    best = Math.min(best, distToSeg(px, pz, pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y));
  }
  return best;
}

/**
 * Deterministic terrain elevation at scene coordinates (wx, wz).
 * Walkable lanes/bases/jungle stay at y = 0 so raycasting and unit physics stay exact;
 * continuous curved river basin depresses to -0.32 (except Mid bridge) and outer abyss drops to -2.75.
 */
export function terrainHeight(wx, wz, world) {
  const W = ((world && world.w) || MAP_W) * S;
  const H = ((world && world.h) || MAP_W) * S;
  const outsideRect = Math.max(0, -wx, wx - W, -wz, wz - H);
  let outside = outsideRect;
  if (is5v5(world)) {
    const nwDist = Math.hypot(wx - 2.6, wz - 2.6);
    const seDist = Math.hypot(wx - (W - 2.6), wz - (H - 2.6));
    const alcoveOutside = Math.min(Math.max(0, nwDist - 3.3), Math.max(0, seDist - 3.3));
    outside = Math.min(outsideRect, alcoveOutside);
  }
  if (outside > 0.35) {
    return -smoothstep(0.35, 6.4, outside) * 2.75;
  }
  if (!is5v5(world)) return 0;

  const px = wx / S, pz = wz / S;
  const dRiver = distToRiver(px, pz) * S;
  const dDead = Math.hypot(wx - EPIC_SPOTS.deadline.x * S, wz - EPIC_SPOTS.deadline.y * S);
  const dGold = Math.hypot(wx - EPIC_SPOTS.golden.x * S, wz - EPIC_SPOTS.golden.y * S);
  const pitBoost = Math.max(Math.exp(-(dDead * dDead) / 14), Math.exp(-(dGold * dGold) / 14)) * 1.05;
  const riverR = RIVER.width * S * 0.58 + pitBoost;
  const inRiver = 1 - smoothstep(riverR - 0.95, riverR + 0.45, dRiver);
  const distMid = Math.abs(wx + wz - (W + H) * 0.5) * 0.7071;
  const midBridge = smoothstep(1.3, 2.85, distMid);
  const uDiag = (px + pz) * 0.5;
  const endFade = smoothstep(820, 1450, uDiag) * (1 - smoothstep(4550, 5180, uDiag));
  return -0.32 * inRiver * midBridge * endFade;
}

// ── Deterministic Procedural PBR Texture Baking (Zero Runtime Network Fetches) ──

function hash2i(ix, iy, seed) {
  let h = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 1442695041);
  h = (h ^ (h >>> 13)) | 0;
  h = Math.imul(h, 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function periodicNoise(u, v, period, seed) {
  const fx = u * period, fy = v * period;
  const x0 = Math.floor(fx), y0 = Math.floor(fy);
  const tx = fx - x0, ty = fy - y0;
  const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
  const ix0 = ((x0 % period) + period) % period;
  const iy0 = ((y0 % period) + period) % period;
  const ix1 = (ix0 + 1) % period;
  const iy1 = (iy0 + 1) % period;
  const a = hash2i(ix0, iy0, seed);
  const b = hash2i(ix1, iy0, seed);
  const c = hash2i(ix0, iy1, seed);
  const d = hash2i(ix1, iy1, seed);
  return (a + (b - a) * sx) + ((c + (d - c) * sx) - (a + (b - a) * sx)) * sy;
}

function periodicFbm(u, v, basePeriod, octaves, seed) {
  let sum = 0, amp = 0.5, norm = 0, per = basePeriod;
  for (let o = 0; o < octaves; o++) {
    sum += periodicNoise(u, v, per, seed + o * 31) * amp;
    norm += amp;
    amp *= 0.5;
    per *= 2;
  }
  return sum / norm;
}

function finalizeDataTex(data, size, srgb, aniso) {
  const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = aniso;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.needsUpdate = true;
  return t;
}

function bakeNormalRoughFromHeight(heights, roughs, size, strength, aniso) {
  const data = new Uint8Array(size * size * 4);
  const mask = size - 1;
  for (let y = 0; y < size; y++) {
    const ym = (y - 1) & mask, yp = (y + 1) & mask;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1) & mask, xp = (x + 1) & mask;
      const dx = (heights[y * size + xp] - heights[y * size + xm]) * strength;
      const dy = (heights[yp * size + x] - heights[ym * size + x]) * strength;
      let nx = -dx, ny = -dy, nz = 1.0;
      const inv = 1 / Math.hypot(nx, ny, nz);
      nx *= inv; ny *= inv; nz *= inv;
      const idx = (y * size + x) * 4;
      data[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      data[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      data[idx + 3] = Math.round(clamp01(roughs[y * size + x]) * 255);
    }
  }
  return finalizeDataTex(data, size, false, aniso);
}

/**
 * 2x2 raised-floor data-center server tiles: beveled seams, corner hex bolts,
 * cold-aisle vent sub-tile louvers, and anti-static micro-grain.
 */
function bakeRaisedTile(size, aniso, needNormal) {
  const diff = new Uint8Array(size * size * 4);
  const heights = needNormal ? new Float32Array(size * size) : null;
  const roughs = needNormal ? new Float32Array(size * size) : null;

  for (let y = 0; y < size; y++) {
    const v = y / size;
    const tv = (v * 2) % 1;
    const cellY = v < 0.5 ? 0 : 1;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const tu = (u * 2) % 1;
      const cellX = u < 0.5 ? 0 : 1;
      const edge = Math.min(tu, 1 - tu, tv, 1 - tv);
      const seam = 1 - smoothstep(0.012, 0.032, edge);
      const bevel = smoothstep(0.022, 0.038, edge) * (1 - smoothstep(0.038, 0.068, edge));

      // Corner hex-bolt dimples
      const bx = Math.min(Math.abs(tu - 0.085), Math.abs(tu - 0.915));
      const by = Math.min(Math.abs(tv - 0.085), Math.abs(tv - 0.915));
      const boltD = Math.hypot(bx, by);
      const bolt = 1 - smoothstep(0.016, 0.028, boltD);

      // Perforated cold-aisle vent grate in quadrant (1, 0)
      let vent = 0;
      if (cellX === 1 && cellY === 0 && tu > 0.20 && tu < 0.80 && tv > 0.20 && tv < 0.80) {
        const slot = Math.abs(((tv * 16) % 1) - 0.5);
        const rib = Math.abs(((tu * 4) % 1) - 0.5);
        if (slot < 0.24 && rib < 0.42) vent = 1;
      }

      const panelVar = ((cellX ^ cellY) ? 0.035 : -0.02);
      const grain = (periodicFbm(u, v, 8, 2, 101) - 0.5) * 0.08 + (hash2i(x, y, 7) - 0.5) * 0.03;
      const shade = clamp01(0.56 + panelVar + grain + bevel * 0.12 - seam * 0.34 - bolt * 0.18 - vent * 0.24);

      const idx = (y * size + x) * 4;
      diff[idx] = Math.round(shade * 224);
      diff[idx + 1] = Math.round(shade * 236);
      diff[idx + 2] = Math.round(shade * 250);
      diff[idx + 3] = 255;

      if (needNormal) {
        const p = y * size + x;
        heights[p] = 0.5 + grain * 0.22 + bevel * 0.18 - seam * 0.65 - bolt * 0.35 - vent * 0.38;
        roughs[p] = clamp01(0.84 - bevel * 0.34 - bolt * 0.22 + seam * 0.12 + grain * 0.18);
      }
    }
  }
  return {
    diff: finalizeDataTex(diff, size, true, aniso),
    norm: needNormal ? bakeNormalRoughFromHeight(heights, roughs, size, 2.2, aniso) : makeDummyTex(),
  };
}

/**
 * Brushed office corridor concrete & heavy server-bay deck plating:
 * offset architectural expansion slabs, subtle aggregate weave, and flush cable-grate ribs.
 */
function bakeDeckTile(size, aniso, needNormal) {
  const diff = new Uint8Array(size * size * 4);
  const heights = needNormal ? new Float32Array(size * size) : null;
  const roughs = needNormal ? new Float32Array(size * size) : null;

  for (let y = 0; y < size; y++) {
    const v = y / size;
    const row = Math.floor(v * 2);
    const tv = (v * 2) % 1;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const uOff = (u + row * 0.5) % 1;
      const tu = (uOff * 2) % 1;
      const edge = Math.min(tu, 1 - tu, tv, 1 - tv);
      const joint = 1 - smoothstep(0.010, 0.026, edge);
      const lip = smoothstep(0.018, 0.032, edge) * (1 - smoothstep(0.032, 0.056, edge));

      // Subtle directional brushed weave + concrete aggregate
      const macro = (periodicFbm(u, v, 6, 3, 211) - 0.5) * 0.12;
      const brush = (periodicNoise(u * 1.0, v * 0.25, 32, 307) - 0.5) * 0.04;
      const micro = (hash2i(x, y, 19) - 0.5) * 0.03;

      // Subtle recessed deck tread bar along slab center
      let rib = 0;
      if (tv > 0.44 && tv < 0.56 && tu > 0.14 && tu < 0.86) {
        const dash = ((tu * 14) % 1);
        if (dash > 0.22 && dash < 0.78) rib = 0.5;
      }

      const slabTint = ((row + Math.floor(uOff * 2)) & 1) ? 0.028 : -0.02;
      const shade = clamp01(0.60 + slabTint + macro + brush + micro + lip * 0.10 - joint * 0.32 + rib * 0.05);

      const idx = (y * size + x) * 4;
      diff[idx] = Math.round(shade * 238);
      diff[idx + 1] = Math.round(shade * 242);
      diff[idx + 2] = Math.round(shade * 248);
      diff[idx + 3] = 255;

      if (needNormal) {
        const p = y * size + x;
        heights[p] = 0.5 + macro * 0.24 + brush * 0.14 + lip * 0.14 - joint * 0.55 + rib * 0.18;
        roughs[p] = clamp01(0.80 - lip * 0.28 - rib * 0.16 + macro * 0.18);
      }
    }
  }
  return {
    diff: finalizeDataTex(diff, size, true, aniso),
    norm: needNormal ? bakeNormalRoughFromHeight(heights, roughs, size, 1.9, aniso) : makeDummyTex(),
  };
}

/**
 * Packed seamless water flow & ripple texture (256x256):
 * R = base fBm wave height, G/B = divergence-free curl flow XY, A = high-freq ripple/foam detail.
 */
function bakeFlowNoise(size = 256) {
  const pot = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      pot[y * size + x] = periodicFbm(x / size, v, 4, 3, 509);
    }
  }
  const data = new Uint8Array(size * size * 4);
  const mask = size - 1;
  for (let y = 0; y < size; y++) {
    const v = y / size;
    const ym = (y - 1) & mask, yp = (y + 1) & mask;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const xm = (x - 1) & mask, xp = (x + 1) & mask;
      const dPdx = (pot[y * size + xp] - pot[y * size + xm]) * 6.0;
      const dPdy = (pot[yp * size + x] - pot[ym * size + x]) * 6.0;
      const fx = clamp01(dPdy * 0.5 + 0.5);
      const fy = clamp01(-dPdx * 0.5 + 0.5);
      const wave = periodicFbm(u, v, 6, 3, 613);
      const ripple = periodicFbm(u, v, 14, 2, 719);
      const idx = (y * size + x) * 4;
      data[idx] = Math.round(clamp01(wave) * 255);
      data[idx + 1] = Math.round(fx * 255);
      data[idx + 2] = Math.round(fy * 255);
      data[idx + 3] = Math.round(clamp01(ripple) * 255);
    }
  }
  return finalizeDataTex(data, size, false, 1);
}

// ── Region Splat Map ──

/**
 * Region masks:
 * R = lane corridor (0.0..0.82) + narrow recessed centerline conduit ridge (0.88..1.0)
 * G = base deck (0.0..0.82) + radial fountain-to-lane conduit spokes (0.88..1.0)
 * B = cooling-channel river + epic coves
 */
function makeSplat(world, W, H, lite) {
  const N = lite ? 512 : 1024;
  const kx = N / W, ky = N / H, k = Math.sqrt(kx * ky);
  const cv = document.createElement('canvas'); cv.width = cv.height = N;
  const g = cv.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, N, N);
  g.globalCompositeOperation = 'lighter';
  g.lineCap = 'round'; g.lineJoin = 'round';
  g.filter = lite ? 'blur(2px)' : 'blur(4px)';

  if (is5v5(world)) {
    const rPts = RIVER_PATH && RIVER_PATH.length >= 2 ? RIVER_PATH : [RIVER.from, RIVER.to];
    const grad = g.createLinearGradient(rPts[0].x * kx, rPts[0].y * ky, rPts[rPts.length - 1].x * kx, rPts[rPts.length - 1].y * ky);
    grad.addColorStop(0.0, 'rgba(0,0,255,0)');
    grad.addColorStop(0.14, 'rgba(0,0,255,1)');
    grad.addColorStop(0.45, 'rgba(0,0,255,0.92)');
    grad.addColorStop(0.50, 'rgba(0,0,255,0.20)');
    grad.addColorStop(0.55, 'rgba(0,0,255,0.92)');
    grad.addColorStop(0.86, 'rgba(0,0,255,1)');
    grad.addColorStop(1.0, 'rgba(0,0,255,0)');
    g.strokeStyle = grad; g.lineWidth = RIVER.width * k * 1.24;
    g.beginPath();
    rPts.forEach((p, i) => (i ? g.lineTo(p.x * kx, p.y * ky) : g.moveTo(p.x * kx, p.y * ky)));
    g.stroke();

    for (const ep of Object.values(EPIC_SPOTS)) {
      g.fillStyle = 'rgba(0,0,255,0.86)';
      g.beginPath(); g.arc(ep.x * kx, ep.y * ky, 275 * k, 0, Math.PI * 2); g.fill();
    }

    // Pass 1: lane corridor body (~0.80 red)
    g.strokeStyle = 'rgb(204,0,0)';
    g.lineWidth = LANE_WIDTH * k * 1.26;
    for (const pts of Object.values(LANES)) {
      g.beginPath();
      pts.forEach((p, i) => (i ? g.lineTo(p.x * kx, p.y * ky) : g.moveTo(p.x * kx, p.y * ky)));
      g.stroke();
    }
    // Pass 2: crisp narrow recessed centerline conduit (~+51 red -> 255)
    g.filter = lite ? 'blur(1px)' : 'blur(1.6px)';
    g.strokeStyle = 'rgb(56,0,0)';
    g.lineWidth = LANE_WIDTH * k * 0.16;
    for (const pts of Object.values(LANES)) {
      g.beginPath();
      pts.forEach((p, i) => (i ? g.lineTo(p.x * kx, p.y * ky) : g.moveTo(p.x * kx, p.y * ky)));
      g.stroke();
    }

    // Base decks (~0.80 green) + radial base-to-lane conduit spokes (~+55 green -> 255)
    g.filter = lite ? 'blur(3px)' : 'blur(6px)';
    for (const f of [FOUNTAIN.blue, FOUNTAIN.red]) {
      g.fillStyle = 'rgb(0,204,0)';
      g.beginPath(); g.arc(f.x * kx, f.y * ky, BASE_RADIUS * k * 0.92, 0, Math.PI * 2); g.fill();
    }
    g.filter = lite ? 'blur(1px)' : 'blur(1.8px)';
    g.strokeStyle = 'rgb(0,56,0)';
    g.lineWidth = 42 * k;
    for (const [f, laneEnds] of [
      [FOUNTAIN.blue, [LANES.top[0], LANES.mid[0], LANES.bot[0]]],
      [FOUNTAIN.red, [LANES.top[LANES.top.length - 1], LANES.mid[LANES.mid.length - 1], LANES.bot[LANES.bot.length - 1]]],
    ]) {
      for (const end of laneEnds) {
        g.beginPath();
        g.moveTo(f.x * kx, f.y * ky);
        g.lineTo(end.x * kx, end.y * ky);
        g.stroke();
      }
    }
  } else {
    g.fillStyle = 'rgb(196,0,0)'; g.fillRect(0, 0, N, N);
    g.filter = lite ? 'blur(3px)' : 'blur(6px)';
    const f = world.fountain && world.fountain.blue;
    if (f && f.x >= 0 && f.y >= 0) {
      g.fillStyle = 'rgb(0,204,0)';
      g.beginPath(); g.arc(f.x * kx, f.y * ky, 260 * k, 0, Math.PI * 2); g.fill();
    }
  }

  const t = new THREE.CanvasTexture(cv);
  t.flipY = false;
  t.colorSpace = THREE.NoColorSpace;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  return t;
}

// ── Geometry Merge Helpers (for Pads & River Architecture) ──

function prepGeo(geo, hex) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  if (g !== geo) geo.dispose();
  if (g.attributes.uv) g.deleteAttribute('uv');
  if (!g.attributes.normal) g.computeVertexNormals();
  const c = new THREE.Color(hex);
  const n = g.attributes.position.count;
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    col[i * 3] = c.r;
    col[i * 3 + 1] = c.g;
    col[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

function makeBoxPart(w, h, d, x, y, z, hex, ry = 0, rx = 0, rz = 0) {
  const g = new THREE.BoxGeometry(w, h, d);
  if (rx) g.rotateX(rx);
  if (rz) g.rotateZ(rz);
  if (ry) g.rotateY(ry);
  g.translate(x, y, z);
  return prepGeo(g, hex);
}

function makeRingPart(rIn, rOut, segs, x, y, z, hex, ry = 0) {
  const g = new THREE.RingGeometry(rIn, rOut, segs);
  g.rotateX(-Math.PI / 2);
  if (ry) g.rotateY(ry);
  g.translate(x, y, z);
  return prepGeo(g, hex);
}

function makeCylPart(rTop, rBot, h, segs, x, y, z, hex, ry = 0) {
  const g = new THREE.CylinderGeometry(rTop, rBot, h, segs);
  if (ry) g.rotateY(ry);
  g.translate(x, y, z);
  return prepGeo(g, hex);
}

function mergeIntoMesh(parts, material, name) {
  if (!parts.length) return null;
  const geo = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  const m = new THREE.Mesh(geo, material);
  m.name = name;
  return m;
}

// ── Cooling-Channel River Water (1 Draw Call, 2-Phase Curl-Flowmap, NaN-Safe) ──

function makeRiverWater(world, uniforms, tFlowNoise, lite) {
  const W = ((world && world.w) || MAP_W) * S;
  const H = ((world && world.h) || MAP_W) * S;
  const pts = (RIVER_PATH && RIVER_PATH.length >= 2 ? RIVER_PATH : [RIVER.from, RIVER.to]).map((p) => [p.x * S, p.y * S]);
  const SEGS = lite ? 36 : 64;
  const COLS = lite ? 6 : 10;
  const WATER_Y = -0.09;
  const wid = RIVER.width * S * 1.56;

  const sampleAt = (u) => {
    const f = Math.max(0, Math.min(1, u)) * (pts.length - 1);
    const i = Math.min(pts.length - 2, Math.floor(f));
    const t = f - i;
    const x = pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t;
    const z = pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t;
    const tx = pts[i + 1][0] - pts[i][0], tz = pts[i + 1][1] - pts[i][1];
    const tl = Math.hypot(tx, tz) || 1;
    const dDead = Math.hypot(x - EPIC_SPOTS.deadline.x * S, z - EPIC_SPOTS.deadline.y * S);
    const dGold = Math.hypot(x - EPIC_SPOTS.golden.x * S, z - EPIC_SPOTS.golden.y * S);
    const hw = wid * 0.5 + Math.max(Math.exp(-(dDead * dDead) / 14), Math.exp(-(dGold * dGold) / 14)) * 1.05;
    return { x, z, nx: -tz / tl, nz: tx / tl, hw };
  };

  const pos = [], uvs = [], depths = [], idx = [];
  for (let i = 0; i <= SEGS; i++) {
    const u = i / SEGS;
    const s = sampleAt(u);
    for (let j = 0; j <= COLS; j++) {
      const v = j / COLS;
      const off = (v - 0.5) * 2 * s.hw;
      const wx = s.x + s.nx * off;
      const wz = s.z + s.nz * off;
      const bedY = terrainHeight(wx, wz, world);
      const normDepth = clamp01((WATER_Y - bedY) / 0.23);
      pos.push(wx, WATER_Y, wz);
      uvs.push(u, v);
      depths.push(normDepth);
    }
  }
  for (let i = 0; i < SEGS; i++) {
    for (let j = 0; j < COLS; j++) {
      const a = i * (COLS + 1) + j, b = a + 1, c = a + COLS + 1, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('aDepth', new THREE.Float32BufferAttribute(depths, 1));
  geo.setIndex(idx);
  geo.computeVertexNormals();

  const NR_WATER = 8;
  const uR = Array.from({ length: NR_WATER }, () => new THREE.Vector4(0, 0, 0, 0));
  const uRV = Array.from({ length: NR_WATER }, () => new THREE.Vector2(0, 0));

  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    toneMapped: true,
    uniforms: {
      uTime: uniforms.uTime,
      uLow: uniforms.uLow,
      tFlowNoise: { value: tFlowNoise },
      uCenter: { value: new THREE.Vector2(W * 0.5, H * 0.5) },
      uSunDir: { value: new THREE.Vector3(-9, 17, 6).normalize() },
      tVision: uniforms.tVision,
      uVisionOn: uniforms.uVisionOn,
      uVisionDark: uniforms.uVisionDark,
      uWorld: uniforms.uWorld,
      uR: { value: uR },
      uRV: { value: uRV },
    },
    vertexShader: `
      attribute float aDepth;
      varying vec2 vUv;
      varying vec3 vWPos;
      varying float vDepth;
      void main() {
        vUv = uv;
        vDepth = aDepth;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: `
      precision highp float;
      varying vec2 vUv;
      varying vec3 vWPos;
      varying float vDepth;
      uniform float uTime;
      uniform float uLow;
      uniform sampler2D tFlowNoise;
      uniform vec2 uCenter;
      uniform vec3 uSunDir;
      uniform sampler2D tVision;
      uniform float uVisionOn;
      uniform float uVisionDark;
      uniform vec2 uWorld;
      uniform vec4 uR[8];
      uniform vec2 uRV[8];

      void main() {
        float bankMask = smoothstep(0.0, 0.20, vUv.y) * (1.0 - smoothstep(0.80, 1.0, vUv.y));
        float endMask = smoothstep(0.0, 0.12, vUv.x) * (1.0 - smoothstep(0.88, 1.0, vUv.x));
        float distMid = abs((vWPos.x - uCenter.x) + (vWPos.z - uCenter.y)) * 0.7071;
        float bridgeMask = smoothstep(1.15, 2.65, distMid);
        float depth = clamp(vDepth, 0.0, 1.0);

        // Pillar 1: Fog of War coherence across cooling-channel river (also gates wakes so fogged enemies never leak ripples)
        vec2 suv = clamp(vWPos.xz / max(uWorld, vec2(0.0001)), vec2(0.0), vec2(1.0));
        float vRaw = mix(1.0, clamp(texture2D(tVision, suv).r, 0.0, 1.0), clamp(uVisionOn, 0.0, 1.0));
        float fow = smoothstep(0.06, 0.92, vRaw);

        vec2 rUv = vec2(vUv.x * 6.5, vUv.y * 1.65);
        float wave = 0.5;
        float ripple = 0.5;
        float spec = 0.0;
        float wakeFoam = 0.0;

        if (uLow > 0.5) {
          vec4 fn = texture2D(tFlowNoise, rUv + vec2(-uTime * 0.14, 0.0));
          wave = fn.r;
          ripple = fn.a;
        } else {
          // 2-phase curl-flowmap advection (seamless loop, zero stretch pop)
          float phase0 = fract(uTime * 0.18);
          float phase1 = fract(uTime * 0.18 + 0.5);
          float blend = abs(2.0 * phase0 - 1.0);

          vec2 flow = (texture2D(tFlowNoise, rUv * 0.45).gb * 2.0 - 1.0) * 0.20;
          vec2 dirUv0 = rUv + vec2(-uTime * 0.14, 0.0);
          vec2 dirUv1 = rUv * 1.42 + vec2(-uTime * 0.19, 0.07);

          vec4 s0 = texture2D(tFlowNoise, dirUv0 - flow * phase0);
          vec4 s1 = texture2D(tFlowNoise, dirUv0 - flow * phase1 + vec2(0.37, 0.19));
          wave = mix(s0.r, s1.r, blend);

          vec4 r0 = texture2D(tFlowNoise, dirUv1 + flow * phase0 * 0.65);
          vec4 r1 = texture2D(tFlowNoise, dirUv1 + flow * phase1 * 0.65 + vec2(0.23, 0.61));
          ripple = mix(r0.a, r1.a, blend);

          // Pillar 2: Interactive concentric footstep ripples & Kelvin V-wake chevrons (gated by FoW visibility)
          vec2 wakeSlope = vec2(0.0);
          if (fow > 0.02) {
            for (int i = 0; i < 8; i++) {
              vec4 rw = uR[i];
              if (rw.z + rw.w < 0.01) continue;
              vec2 dVec = vWPos.xz - rw.xy;
              float d2 = dot(dVec, dVec);
              if (d2 > 6.25) continue;
              float d = sqrt(max(1e-5, d2));
              vec2 radDir = dVec / d;

              // 1. Concentric footstep & entry splash rings
              float ringPhase = d * 13.5 - uTime * 7.2;
              float ringEnv = exp(-d * 1.45) * smoothstep(0.08, 0.32, d);
              float ringAmp = max(rw.z * 0.48, rw.w * 0.92);
              float ringCrest = (0.5 + 0.5 * sin(ringPhase)) * ringEnv * ringAmp;
              wakeSlope += radDir * (cos(ringPhase) * ringEnv * ringAmp * 0.95);
              wakeFoam += ringCrest * 0.42;

              // 2. Trailing Kelvin V-wake chevrons when moving
              vec2 fwd = uRV[i];
              float fwdLen = length(fwd);
              if (rw.z > 0.18 && fwdLen > 0.5) {
                vec2 dir = fwd / max(1e-5, fwdLen);
                float back = dot(-dVec, dir);
                if (back > 0.04 && back < 2.25) {
                  float lat = abs(dVec.x * (-dir.y) + dVec.y * dir.x);
                  float wakeEdge = 0.20 + back * 0.40;
                  float bandW = 0.13 + back * 0.08;
                  float diff = (lat - wakeEdge) / max(0.05, bandW);
                  float vArm = exp(-diff * diff);
                  float axialEnv = smoothstep(0.04, 0.30, back) * (1.0 - smoothstep(1.25, 2.25, back));
                  float vStrength = vArm * axialEnv * rw.z * (0.55 + 0.45 * ripple);
                  wakeFoam += vStrength * 0.85;
                  wakeSlope += radDir * (vStrength * 0.55);
                }
              }
            }
            wakeFoam = clamp(wakeFoam, 0.0, 1.0) * fow;
            wakeSlope *= fow;
          }

          // Procedural normal perturbation from dual-scrolling ripple gradients + wakeSlope (NaN-safe)
          float hX = texture2D(tFlowNoise, dirUv0 + vec2(0.03, 0.0) - flow * phase0).r;
          float hZ = texture2D(tFlowNoise, dirUv0 + vec2(0.0, 0.03) - flow * phase0).r;
          vec3 wNorm = normalize(vec3((wave - hX) * 1.45 + wakeSlope.x, 1.0, (wave - hZ) * 1.45 + wakeSlope.y) + vec3(1e-5));
          vec3 viewDir = normalize(cameraPosition - vWPos + vec3(1e-5));
          vec3 halfDir = normalize(uSunDir + viewDir + vec3(1e-5));
          float specDot = max(0.0, dot(wNorm, halfDir));
          spec = pow(max(0.0001, specDot), 28.0) * (0.28 + ripple * 0.24 + wakeFoam * 0.22);
        }

        // Depth-tinted cooling-channel gradient: shallow cyan-teal banks -> deep coolant channel
        vec3 shallowCol = vec3(0.09, 0.44, 0.54);
        vec3 deepCol = vec3(0.035, 0.19, 0.29);
        vec3 col = mix(shallowCol, deepCol, smoothstep(0.08, 0.85, depth));

        // Subsurface directional data-packet current shimmer + refractive caustic pulses (lite-gated, 0 extra calls)
        float across = abs(vUv.y - 0.5) * 2.0;
        float packetPhase = fract(vUv.x * 16.0 - uTime * 0.48 + across * 0.35 + (wave - 0.5) * 0.22);
        float packet = smoothstep(0.0, 0.06, packetPhase) * (1.0 - smoothstep(0.09, 0.24, packetPhase));
        float centerLane = 1.0 - smoothstep(0.20, 0.75, across);
        col += vec3(0.11, 0.46, 0.56) * (packet * 0.42 * centerLane + ripple * 0.08);
        if (uLow < 0.5) {
          // Twin flanking fiber-optic coolant bus streams carrying crisp telemetry packet dashes
          float sideLane = exp(-pow(max(0.0001, (across - 0.38) * 5.2), 2.0));
          float sidePhase = fract(vUv.x * 24.0 - uTime * 0.76 + (vUv.y > 0.5 ? 0.5 : 0.0) + (ripple - 0.5) * 0.14);
          float sidePacket = smoothstep(0.0, 0.05, sidePhase) * (1.0 - smoothstep(0.07, 0.20, sidePhase));
          // Counter-drifting refractive underwater caustic lattice across the submerged channel bed
          vec2 cUv = vec2(vUv.x * 14.0, vUv.y * 4.2);
          float ca = sin(cUv.x * 3.1 - uTime * 1.35 + wave * 3.8) * cos(cUv.y * 4.4 + uTime * 0.92 - ripple * 3.2);
          float cb = sin((cUv.x - cUv.y * 1.15) * 2.6 - uTime * 1.05 + ripple * 3.4);
          float causticWeb = pow(max(0.0001, 0.5 + 0.5 * (ca * 0.58 + cb * 0.42)), 3.2);
          float causticDepth = smoothstep(0.14, 0.78, depth) * (1.0 - smoothstep(0.70, 0.98, across));
          col += vec3(0.14, 0.56, 0.68) * (causticWeb * 0.34 * causticDepth + sidePacket * 0.36 * sideLane);
        }

        // Crisp animated shoreline foam hugging concrete banks & Mid bridge abutments + coolant wake foam
        float shoreZone = (1.0 - smoothstep(0.06, 0.36, depth)) * smoothstep(0.01, 0.07, depth);
        float bridgeShore = smoothstep(2.85, 1.55, distMid) * smoothstep(1.05, 1.65, distMid);
        float foamNoise = smoothstep(0.36, 0.68, wave * 0.65 + ripple * 0.35);
        float foam = clamp((shoreZone * 0.95 + bridgeShore * 0.65) * (0.45 + foamNoise * 0.75), 0.0, 1.0);
        col = mix(col, vec3(0.46, 0.74, 0.80), foam * 0.72);
        col = mix(col, vec3(0.54, 0.84, 0.90), wakeFoam * 0.68);

        // Controlled specular glint + strict HDR ceiling (< 0.82 so bloom never washes river)
        col += vec3(0.42, 0.68, 0.76) * spec * (0.4 + 0.6 * depth);
        col = min(col, vec3(0.82));
        col *= mix(min(0.42, uVisionDark), 1.0, fow);

        float baseAlpha = mix(0.48, 0.86, smoothstep(0.08, 0.85, depth));
        float alpha = bankMask * endMask * bridgeMask * clamp(baseAlpha + foam * 0.22 + wakeFoam * 0.14, 0.0, 0.92);
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });

  // Zero-allocation river wake tracker (disabled cleanly on low/lite tier or non-5v5 worlds)
  const track = new Map();
  let activeSlots = 0;
  let frameStamp = 0;
  let curDt = 0;
  let curLocalId = null;
  let curPred = null;

  const resetWaterFx = () => {
    track.clear();
    for (let i = 0; i < NR_WATER; i++) {
      if (uR[i].x !== 0 || uR[i].y !== 0 || uR[i].z !== 0 || uR[i].w !== 0) uR[i].set(0, 0, 0, 0);
      if (uRV[i].x !== 0 || uRV[i].y !== 0) uRV[i].set(0, 0);
    }
    activeSlots = 0;
  };

  const updateWaker = (cid, simX, simY, prio) => {
    const inBand = Math.abs(simX - simY) <= 1250;
    const wx = simX * S;
    const wz = simY * S;
    const nowInWater = inBand && terrainHeight(wx, wz, world) < -0.105;
    let r = track.get(cid);
    if (!r) {
      if (!nowInWater) return;
      track.set(cid, { x: wx, z: wz, dirX: 0, dirZ: 0, spd: 0, splash: 1.0, inWater: true, seen: frameStamp, prio });
      return;
    }
    r.seen = frameStamp;
    r.prio = prio;
    if (curDt > 0) {
      if (!r.inWater && nowInWater) {
        r.splash = 1.0;
        r.x = wx;
        r.z = wz;
        r.inWater = true;
      } else if (nowInWater) {
        const dx = wx - r.x;
        const dz = wz - r.z;
        const stepDist = Math.hypot(dx, dz);
        if (stepDist > 1.15) r.splash = 1.0;
        else r.splash = Math.max(0, r.splash - curDt * 1.65);

        const rawSpd = clamp01((stepDist / curDt) / 4.2);
        r.spd += (rawSpd - r.spd) * Math.min(1, curDt * 8.0);
        if (stepDist > 0.008) {
          const inv = 1 / stepDist;
          const tx = dx * inv;
          const tz = dz * inv;
          if (r.dirX === 0 && r.dirZ === 0) {
            r.dirX = tx;
            r.dirZ = tz;
          } else {
            const hRate = Math.min(1, curDt * 10.0);
            r.dirX += (tx - r.dirX) * hRate;
            r.dirZ += (tz - r.dirZ) * hRate;
            const hl = Math.hypot(r.dirX, r.dirZ);
            if (hl > 1e-5) {
              r.dirX /= hl;
              r.dirZ /= hl;
            }
          }
        }
        r.x = wx;
        r.z = wz;
        r.inWater = true;
      } else {
        r.inWater = false;
        r.splash = Math.max(0, r.splash - curDt * 1.65);
        r.spd += (0 - r.spd) * Math.min(1, curDt * 8.0);
      }
    } else {
      if (nowInWater) {
        r.x = wx;
        r.z = wz;
      }
      r.inWater = nowInWater;
    }
  };

  const onChamp = (ch, key) => {
    if (!ch || ch.dead) return;
    const cid = ch.id || key;
    const usePred = curLocalId && cid === curLocalId && curPred && Number.isFinite(curPred.x) && Number.isFinite(curPred.y);
    const sx = usePred ? curPred.x : ch.x;
    const sy = usePred ? curPred.y : ch.y;
    if (Number.isFinite(sx) && Number.isFinite(sy)) updateWaker(cid, sx, sy, 1);
  };

  const onUnit = (u, key) => {
    if (!u || u.alive === false || (u.hp != null && u.hp <= 0)) return;
    const k = u.kind;
    if (k !== 'deadline' && k !== 'golden' && k !== 'siege') return;
    if (Number.isFinite(u.x) && Number.isFinite(u.y)) updateWaker(u.id || key, u.x, u.y, 2);
  };

  const waterFx = {
    update(ctx, dt, localIdArg, predArg) {
      if (uniforms.uLow.value > 0.5 || !is5v5(world)) {
        if (activeSlots > 0 || track.size > 0) resetWaterFx();
        return;
      }
      const st = ctx && ctx.state;
      if (!st) return;
      curDt = (dt > 0 && dt < 0.25) ? dt : (dt >= 0.25 ? 0.25 : 0);
      curLocalId = localIdArg !== undefined
        ? localIdArg
        : ((ctx && ctx.localId) || (typeof window !== 'undefined' && window.__three && window.__three.source && window.__three.source.localId) || null);
      curPred = predArg !== undefined
        ? predArg
        : ((ctx && (ctx.pred || (ctx.camera && ctx.camera.userData && ctx.camera.userData.pred))) || null);
      frameStamp = (frameStamp + 1) | 0;

      if (st.champions && st.champions.forEach) st.champions.forEach(onChamp);
      if (st.units && st.units.forEach) st.units.forEach(onUnit);

      const decayRate = curDt > 0 ? Math.min(1, curDt * 8.0) : 0;
      for (const [id, r] of track) {
        if (r.seen !== frameStamp) {
          r.inWater = false;
          if (curDt > 0) {
            r.spd += (0 - r.spd) * decayRate;
            r.splash = Math.max(0, r.splash - curDt * 1.65);
          }
        }
        if (!r.inWater && r.spd < 0.015 && r.splash < 0.015) {
          track.delete(id);
        }
      }

      let n = 0;
      for (const r of track.values()) {
        if (r.prio !== 1) continue;
        if (n >= NR_WATER) break;
        const wSpeed = r.inWater ? Math.max(0.14, r.spd) : r.spd;
        uR[n].set(r.x, r.z, wSpeed, r.splash);
        uRV[n].set(r.dirX, r.dirZ);
        n++;
      }
      if (n < NR_WATER) {
        for (const r of track.values()) {
          if (r.prio !== 2) continue;
          if (n >= NR_WATER) break;
          const wSpeed = r.inWater ? Math.max(0.14, r.spd) : r.spd;
          uR[n].set(r.x, r.z, wSpeed, r.splash);
          uRV[n].set(r.dirX, r.dirZ);
          n++;
        }
      }
      for (let i = n; i < NR_WATER; i++) {
        if (uR[i].z !== 0 || uR[i].w !== 0) {
          uR[i].set(0, 0, 0, 0);
          uRV[i].set(0, 0);
        }
      }
      activeSlots = n;
    },
    reset: resetWaterFx,
    dispose: resetWaterFx,
  };

  const water = new THREE.Mesh(geo, mat);
  water.name = 'river-water';
  water.renderOrder = 2;
  water.matrixAutoUpdate = false;
  water.updateMatrix();
  water.userData.fx = waterFx;
  return water;
}

// ── Beveled Mid Crosswalk Cable Trays & Submerged River Conduits (1 Draw Call, High Only) ──

function makeRiverArchitecture(world, visionUniforms = null) {
  const W = ((world && world.w) || MAP_W) * S;
  const H = ((world && world.h) || MAP_W) * S;
  const cx = W * 0.5, cz = H * 0.5;
  const parts = [];

  const C_CONCRETE = 0x3b4856;
  const C_STEEL = 0x5c6e80;
  const C_DARK = 0x1d2630;
  const C_CYAN_CABLE = 0x2a7ea8;
  const C_AMBER_CABLE = 0xa87534;
  const C_SUB_PIPE = 0x203542;
  const C_SUB_RIB = 0x2f4e5e;

  // 1. Mid-lane crosswalk flanking curbs & low-profile perforated cable-tray rails
  // Mid lane runs SW->NE (dir (+0.707, -0.707)); river runs NW->SE (dir (+0.707, +0.707)).
  // Place curb rails outside LANE_WIDTH corridor (half-width = 1.60 + 0.36 clearance = 1.96 along river axis).
  const diag = Math.SQRT1_2;
  const railOffset = LANE_WIDTH * S * 0.5 + 0.36; // 1.96 units off Mid centerline
  const bridgeSpan = 6.2; // spans across river trough width
  const yawMid = Math.PI * 0.25; // +X local aligns with (+0.707, -0.707) SW->NE

  for (const side of [-1, 1]) {
    const rx = cx + side * railOffset * diag;
    const rz = cz + side * railOffset * diag;
    // Beveled concrete abutment curb (low profile: y <= 0.14 so champions are never occluded)
    parts.push(makeBoxPart(bridgeSpan, 0.14, 0.34, rx, 0.04, rz, C_CONCRETE, yawMid));
    parts.push(makeBoxPart(bridgeSpan + 0.16, 0.04, 0.22, rx, 0.13, rz, C_STEEL, yawMid));
    // Side-mounted cable tray rail facing the cooling channel
    const trayOff = railOffset + side * 0.24;
    const tx = cx + side * trayOff * diag;
    const tz = cz + side * trayOff * diag;
    parts.push(makeBoxPart(bridgeSpan - 0.4, 0.08, 0.18, tx, 0.06, tz, C_DARK, yawMid));
    // Bundled fiber-optic cables riding inside tray
    parts.push(makeBoxPart(bridgeSpan - 0.5, 0.04, 0.05, tx - side * 0.03 * diag, 0.11, tz - side * 0.03 * diag, C_CYAN_CABLE, yawMid));
    parts.push(makeBoxPart(bridgeSpan - 0.5, 0.04, 0.04, tx + side * 0.04 * diag, 0.11, tz + side * 0.04 * diag, C_AMBER_CABLE, yawMid));

    // Anchor stanchion piers at each end of the bridge curb
    for (const end of [-1, 1]) {
      const px = rx + end * (bridgeSpan * 0.46) * diag;
      const pz = rz - end * (bridgeSpan * 0.46) * diag;
      parts.push(makeBoxPart(0.36, 0.22, 0.42, px, 0.09, pz, C_STEEL, yawMid));
      parts.push(makeBoxPart(0.24, 0.05, 0.28, px, 0.21, pz, side < 0 ? C_CYAN_CABLE : C_AMBER_CABLE, yawMid));
    }
  }

  // 2. Submerged stepping-stone baffles & coolant conduit ribs along riverbed (below WATER_Y = -0.09)
  const pts = (RIVER_PATH && RIVER_PATH.length >= 2 ? RIVER_PATH : [RIVER.from, RIVER.to]).map((p) => [p.x * S, p.y * S]);
  for (let i = 1; i < pts.length - 1; i++) {
    const x = pts[i][0], z = pts[i][1];
    const distMid = Math.abs(x + z - (W + H) * 0.5) * diag;
    if (distMid < 3.4) continue; // skip under Mid bridge
    const bedY = terrainHeight(x, z, world);
    if (bedY > -0.18) continue;
    const tx = pts[i + 1][0] - pts[i - 1][0];
    const tz = pts[i + 1][1] - pts[i - 1][1];
    const yaw = Math.atan2(-tz, tx);
    // Submerged twin coolant pipes + transverse baffle stepping stones
    parts.push(makeBoxPart(2.2, 0.08, 0.24, x, bedY + 0.04, z, C_SUB_PIPE, yaw));
    parts.push(makeBoxPart(0.46, 0.10, 1.55, x, bedY + 0.05, z, C_SUB_RIB, yaw));
  }

  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.52,
    metalness: 0.42,
    flatShading: true,
  });
  injectWorldFogOfWar(mat, visionUniforms);
  const mesh = mergeIntoMesh(parts, mat, 'river-architecture');
  if (mesh) {
    mesh.receiveShadow = true;
    mesh.castShadow = false;
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
  }
  return mesh;
}

// ── Layered Cyber-Office Ground Mesh ──

const GROUND_FRAG_HEAD = `
varying vec3 vWPos;
uniform sampler2D tSplat, tTile, tDeck, nTile, nDeck, tFlowNoise, tVision;
uniform float uTime, uTeamSplit, uLow, uVisionOn, uVisionDark;
uniform vec2 uWorld;
uniform vec3 uVisionTint;
float gLane, gJ, gBase, gRiver, gLaneEdge, gConduit, gBaseSpoke, gWet, gRedSide, gEdgeBlend, gFow, gVisEdge, gBushFog;
vec2 gUv;
`;

const GROUND_LITE_FRAG_HEAD = `
varying vec3 vWPos;
uniform sampler2D tSplat, tTile, tVision;
uniform float uTeamSplit, uVisionOn, uVisionDark;
uniform vec2 uWorld;
uniform vec3 uVisionTint;
`;

/** -> Mesh; mesh.userData.uniforms.uTime and .uLow are updated by world/index.js. */
export function makeGround(world, aniso = 8, lite = false, highDetail = !lite && !IS_MOBILE, visionUniforms = null) {
  const W = (world && world.w) || MAP_W;
  const H = (world && world.h) || MAP_W;
  const apron = is5v5(world) ? 48 : 24;
  // Bake 512 textures only on desktop high; med/low/mobile use 256 to cut CPU startup cost 4x
  const texSize = (!lite && highDetail && !IS_MOBILE) ? 512 : 256;

  const tileSet = bakeRaisedTile(texSize, aniso, !lite);
  const deckSet = bakeDeckTile(texSize, aniso, !lite);
  const flowNoise = bakeFlowNoise(lite ? 128 : 256);

  const vUni = visionUniforms || {
    tVision: { value: makeWhiteVisionTex() },
    uVisionOn: { value: 0.0 },
    uVisionDark: { value: 0.44 },
    uVisionTint: { value: new THREE.Color(0x091622) },
  };

  const uniforms = {
    tSplat: { value: makeSplat(world, W, H, lite) },
    tTile: { value: tileSet.diff },
    tDeck: { value: deckSet.diff },
    nTile: { value: tileSet.norm },
    nDeck: { value: deckSet.norm },
    tFlowNoise: { value: flowNoise },
    tVision: vUni.tVision,
    uVisionOn: vUni.uVisionOn,
    uVisionDark: vUni.uVisionDark,
    uVisionTint: vUni.uVisionTint,
    uLow: { value: lite ? 1 : 0 },
    uTime: { value: 0 },
    uWorld: { value: new THREE.Vector2(W * S, H * S) },
    uTeamSplit: { value: is5v5(world) ? 1 : 0 },
  };

  const stdMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.86, metalness: 0.04 });
  stdMat.userData.uniforms = uniforms;
  stdMat.customProgramCacheKey = () => 'ground-std-v4';

  stdMat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWPos;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');

    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\n' + GROUND_FRAG_HEAD)
      .replace('#include <map_fragment>', `
        vec2 suv = clamp(vWPos.xz / max(uWorld, vec2(0.0001)), vec2(0.0), vec2(1.0));
        vec4 sp = texture2D(tSplat, suv);
        vec2 edgeDelta = max(max(-vWPos.xz, vWPos.xz - uWorld), vec2(0.0));
        float outside = max(edgeDelta.x, edgeDelta.y);
        gEdgeBlend = smoothstep(0.0, 4.2, outside);

        // Decode splat channels: R = lane + centerline ridge, G = base + radial spokes, B = river
        gBase = smoothstep(0.04, 0.72, sp.g);
        gBaseSpoke = smoothstep(0.84, 0.96, sp.g) * (1.0 - gEdgeBlend);
        float rawLane = sp.r * (1.0 - gBase);
        gLane = smoothstep(0.05, 0.68, rawLane);
        float laneCenter = smoothstep(0.85, 0.96, sp.r) * (1.0 - gBase) * (1.0 - gEdgeBlend);
        gConduit = max(laneCenter, gBaseSpoke);
        gLaneEdge = smoothstep(0.08, 0.28, rawLane) * (1.0 - smoothstep(0.48, 0.76, rawLane)) * (1.0 - gEdgeBlend);
        gRiver = sp.b * (1.0 - gBase) * (1.0 - gLane);
        gJ = clamp(1.0 - gBase - gLane - gRiver, 0.0, 1.0);
        gRedSide = smoothstep(-2.0, 2.0, vWPos.x - vWPos.z) * uTeamSplit;
        gWet = smoothstep(-0.015, -0.24, vWPos.y) * (1.0 - gEdgeBlend);
        gUv = vec2(vWPos.x, -vWPos.z);

        // Dual-scale procedural sampling (desktop) vs single-tap (low)
        vec3 sTile, sDeck;
        if (uLow > 0.5) {
          sTile = texture2D(tTile, gUv * 0.36).rgb;
          sDeck = texture2D(tDeck, gUv * 0.32).rgb;
        } else {
          sTile = mix(texture2D(tTile, gUv * 0.36).rgb, texture2D(tTile, gUv * 0.09 + vec2(0.23, 0.17)).rgb, 0.32);
          sDeck = mix(texture2D(tDeck, gUv * 0.32).rgb, texture2D(tDeck, gUv * 0.082 + vec2(0.31, 0.19)).rgb, 0.38);
        }

        // Biome linear albedo calibration (grounded slate-cool contrast so abilities, telegraphs & silhouettes pop)
        // 1. Dark Server-Room Jungle: deep charcoal-slate anti-static raised floor tiles
        vec3 cJungle = sTile * vec3(0.35, 0.41, 0.48) + vec3(0.015, 0.021, 0.029);
        float aisleVar = 0.94 + 0.06 * sin(gUv.x * 0.42) * sin(gUv.y * 0.38);
        cJungle *= aisleVar;

        // 2. Brushed Office Corridor Lanes: grounded slate-cool office tiles (~15% deeper vs VFX)
        vec3 laneTone = mix(vec3(0.55, 0.62, 0.70), vec3(0.63, 0.55, 0.59), gRedSide * 0.55);
        vec3 cLane = sDeck * laneTone + vec3(0.040, 0.048, 0.058);

        // 3. Blue Startup Campus vs Red Legacy Wing Base Decks
        vec3 baseTint = mix(vec3(0.43, 0.58, 0.75), vec3(0.69, 0.43, 0.47), gRedSide);
        vec3 cBase = mix(sDeck, sTile, 0.35) * baseTint + vec3(0.024, 0.031, 0.042);

        // 4. Sunken Cooling-Channel Basalt Bed
        vec3 cRiverBed = sTile * vec3(0.15, 0.29, 0.38) + vec3(0.016, 0.050, 0.072);

        vec3 albedo = cLane * gLane + cJungle * gJ + cBase * gBase + cRiverBed * gRiver;

        // Brushed-metal lane curbs with subtle dashed routing ticks
        float dashTick = smoothstep(0.35, 0.46, abs(fract((vWPos.x + vWPos.z) * 0.45) - 0.5));
        vec3 curbCol = mix(vec3(0.24, 0.31, 0.39), vec3(0.37, 0.43, 0.51), dashTick);
        albedo = mix(albedo, curbCol, gLaneEdge * 0.80);

        // Recessed glass floor-conduit cavity along lane centerlines & base spokes
        albedo = mix(albedo, albedo * 0.44 + vec3(0.02, 0.03, 0.04), gConduit * 0.85);

        // Wet embankment ambient-occlusion darkening along sunken river drop-off
        albedo *= 1.0 - gWet * 0.24;

        // Outer sunken server-courtyard drop-off (desaturated deep slate-navy into fog)
        float chasmShade = 0.92 + 0.08 * sin(vWPos.x * 0.48 + sin(vWPos.z * 0.31));
        vec3 outskirtsCol = (sTile * vec3(0.15, 0.19, 0.24) + vec3(0.015, 0.022, 0.030)) * chasmShade;
        outskirtsCol *= 1.0 - smoothstep(6.0, 42.0, outside) * 0.48;
        albedo = mix(albedo, outskirtsCol, gEdgeBlend);

        gLane *= 1.0 - gEdgeBlend;
        gBase *= 1.0 - gEdgeBlend;
        gRiver *= 1.0 - gEdgeBlend;
        gJ = mix(gJ, 1.0, gEdgeBlend);
        diffuseColor.rgb = albedo;

        // Pillar 1: Fog of War shroud + unrevealed-bush shroud (tVision.b) + cyan vision-frontier rim (0 extra draws)
        vec4 vSample = texture2D(tVision, suv);
        float vOn = clamp(uVisionOn, 0.0, 1.0);
        float vRaw = mix(1.0, clamp(vSample.r, 0.0, 1.0), vOn);
        float vExplored = mix(1.0, clamp(vSample.g, 0.0, 1.0), vOn);
        float vBushUnrev = clamp(vSample.b, 0.0, 1.0) * vOn;
        float vClear = smoothstep(0.06, 0.92, vRaw);
        gFow = mix(uVisionDark * mix(0.84, 1.0, vExplored), 1.0, vClear);
        gBushFog = vBushUnrev * (1.0 - gEdgeBlend);
        gVisEdge = smoothstep(0.12, 0.42, vRaw) * (1.0 - smoothstep(0.46, 0.80, vRaw)) * vOn * (1.0 - gEdgeBlend) * (1.0 - gBushFog * 0.65);
        float vLuma = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
        vec3 shrouded = mix(diffuseColor.rgb, uVisionTint + vec3(vLuma * 0.42), 0.36);
        float outMask = mix(gFow, min(gFow, 0.72), gEdgeBlend * vOn);
        vec3 litOrFog = mix(shrouded * outMask, diffuseColor.rgb, vClear);
        vec3 bushShroud = mix(litOrFog * 0.52, vec3(0.024, 0.086, 0.096) + vec3(vLuma * 0.14), 0.44);
        diffuseColor.rgb = mix(litOrFog, bushShroud, gBushFog * 0.78);
      `)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        if (uLow < 0.5) {
          float rTile = texture2D(nTile, gUv * 0.36).a;
          float rDeck = texture2D(nDeck, gUv * 0.32).a;
          float sampledR = mix(rTile, rDeck, clamp(gLane + gBase, 0.0, 1.0));
          roughnessFactor = mix(0.76, 0.90, sampledR);
          roughnessFactor = mix(roughnessFactor, 0.42, gLaneEdge);
          roughnessFactor = mix(roughnessFactor, 0.20, gConduit);
          roughnessFactor = mix(roughnessFactor, 0.54, gBase * 0.6);
          roughnessFactor = mix(roughnessFactor, 0.32, gWet);
          roughnessFactor = mix(roughnessFactor, 0.88, gEdgeBlend);
        }
      `)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
        metalnessFactor = clamp(0.04 + gLaneEdge * 0.46 + gBase * 0.16 + gConduit * 0.20, 0.0, 0.65) * (1.0 - gEdgeBlend);
      `)
      .replace('#include <normal_fragment_maps>', `
        if (uLow < 0.5) {
          vec3 nT = texture2D(nTile, gUv * 0.36).xyz * 2.0 - 1.0;
          vec3 nD = texture2D(nDeck, gUv * 0.32).xyz * 2.0 - 1.0;
          vec3 nm = nD * (gLane + gBase) + nT * gJ + vec3(0.0, 0.0, 1.0) * (gRiver + gEdgeBlend * 0.35);
          nm.xy *= 0.82 * (1.0 - gEdgeBlend * 0.65);
          nm = normalize(nm + vec3(0.0, 0.0, 1e-4));
          vec3 vT = normalize((viewMatrix * vec4(1.0, 0.0, 0.0, 0.0)).xyz + vec3(1e-5));
          vec3 vB = normalize((viewMatrix * vec4(0.0, 0.0, -1.0, 0.0)).xyz + vec3(1e-5));
          normal = normalize(normal + (vT * nm.x + vB * nm.y) * 0.68 + vec3(1e-5));
        }
      `)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        {
          // Recessed lane & base conduit scrolling data-packet dashes (clamped <= 0.38 linear)
          vec3 teamTint = mix(vec3(0.14, 0.56, 0.90), vec3(0.90, 0.24, 0.30), gRedSide);
          float flowCoord = (vWPos.x - vWPos.z) * 0.7071;
          float dirSign = mix(1.0, -1.0, gRedSide);
          float pkt = fract(flowCoord * 0.58 - uTime * 0.44 * dirSign);
          float dash = smoothstep(0.0, 0.08, pkt) * (1.0 - smoothstep(0.16, 0.36, pkt));
          vec3 conduitGlow = teamTint * gConduit * (0.14 + dash * 0.32);

          // Subtle server-deck circuit grid seams in Blue/Red bases
          vec2 gp = abs(fract(gUv * 0.5) - 0.5);
          float gridLine = 1.0 - smoothstep(0.0, 0.018, min(gp.x, gp.y));
          vec3 baseGrid = teamTint * gridLine * gBase * 0.10;

          // Subtle submerged cooling-trough guide pulse visible under water
          float rAlong = (vWPos.x + vWPos.z) * 0.7071;
          float rAcross = (vWPos.z - vWPos.x) * 0.7071;
          float rf = fract(rAlong * 0.45 - uTime * 0.36 + abs(rAcross) * 0.22);
          float rPulse = smoothstep(0.0, 0.08, rf) * (1.0 - smoothstep(0.14, 0.32, rf));
          vec3 riverBedGlow = vec3(0.06, 0.36, 0.52) * gRiver * (0.07 + rPulse * 0.18);

          vec3 floorEmit = min(conduitGlow + baseGrid + riverBedGlow, vec3(0.45));
          totalEmissiveRadiance += floorEmit * (1.0 - gEdgeBlend) * mix(0.24, 1.0, gFow);

          // Subtle Cyber-IDE cyan vision-frontier rim along live FoW boundary (0 extra draw calls)
          if (gVisEdge > 0.001) {
            float edgePulse = 0.84 + 0.16 * sin((vWPos.x + vWPos.z) * 0.65 - uTime * 1.8);
            totalEmissiveRadiance += vec3(0.05, 0.44, 0.52) * (gVisEdge * 0.18 * edgePulse);
          }
        }
      `);
  };

  // Ultra-fast Lambert shader for low/mobile: 1-tap tSplat + 1-tap tTile, zero normal/PBR/emissive scroll
  const liteUniforms = {
    tSplat: uniforms.tSplat,
    tTile: uniforms.tTile,
    tVision: uniforms.tVision,
    uVisionOn: uniforms.uVisionOn,
    uVisionDark: uniforms.uVisionDark,
    uVisionTint: uniforms.uVisionTint,
    uWorld: uniforms.uWorld,
    uTeamSplit: uniforms.uTeamSplit,
  };
  const liteMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
  liteMat.userData.uniforms = liteUniforms;
  liteMat.customProgramCacheKey = () => 'ground-lite-v4';

  liteMat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, liteUniforms);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWPos;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');

    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\n' + GROUND_LITE_FRAG_HEAD)
      .replace('#include <map_fragment>', `
        vec2 suv = clamp(vWPos.xz / max(uWorld, vec2(0.0001)), vec2(0.0), vec2(1.0));
        vec4 sp = texture2D(tSplat, suv);
        vec2 edgeDelta = max(max(-vWPos.xz, vWPos.xz - uWorld), vec2(0.0));
        float outside = max(edgeDelta.x, edgeDelta.y);
        float edgeBlend = smoothstep(0.0, 4.2, outside);

        float gBase = smoothstep(0.04, 0.72, sp.g);
        float rawLane = sp.r * (1.0 - gBase);
        float gLane = smoothstep(0.05, 0.68, rawLane);
        float gConduit = max(smoothstep(0.85, 0.96, sp.r) * (1.0 - gBase), smoothstep(0.84, 0.96, sp.g)) * (1.0 - edgeBlend);
        float gLaneEdge = smoothstep(0.08, 0.28, rawLane) * (1.0 - smoothstep(0.48, 0.76, rawLane)) * (1.0 - edgeBlend);
        float gRiver = sp.b * (1.0 - gBase) * (1.0 - gLane);
        float gJ = clamp(1.0 - gBase - gLane - gRiver, 0.0, 1.0);
        float gRedSide = smoothstep(-2.0, 2.0, vWPos.x - vWPos.z) * uTeamSplit;

        vec3 sTile = texture2D(tTile, vec2(vWPos.x, -vWPos.z) * 0.34).rgb;

        vec3 cJungle = sTile * vec3(0.35, 0.41, 0.48) + vec3(0.015, 0.021, 0.029);
        vec3 laneTone = mix(vec3(0.56, 0.63, 0.71), vec3(0.64, 0.56, 0.60), gRedSide * 0.55);
        vec3 cLane = sTile * laneTone + vec3(0.044, 0.051, 0.060);
        vec3 baseTint = mix(vec3(0.43, 0.59, 0.76), vec3(0.70, 0.43, 0.47), gRedSide);
        vec3 cBase = sTile * baseTint + vec3(0.026, 0.033, 0.042);
        vec3 cRiverBed = sTile * vec3(0.15, 0.29, 0.38) + vec3(0.016, 0.050, 0.072);

        vec3 albedo = cLane * gLane + cJungle * gJ + cBase * gBase + cRiverBed * gRiver;
        albedo = mix(albedo, vec3(0.25, 0.32, 0.39), gLaneEdge * 0.68);
        vec3 conduitTint = mix(vec3(0.16, 0.54, 0.84), vec3(0.84, 0.28, 0.34), gRedSide);
        albedo = mix(albedo, conduitTint * 0.55, gConduit * 0.65);

        vec3 outskirtsCol = (sTile * vec3(0.15, 0.19, 0.24) + vec3(0.015, 0.022, 0.030))
          * (1.0 - smoothstep(6.0, 42.0, outside) * 0.48);
        diffuseColor.rgb = mix(albedo, outskirtsCol, edgeBlend);

        vec4 vSample = texture2D(tVision, suv);
        float vOn = clamp(uVisionOn, 0.0, 1.0);
        float vRaw = mix(1.0, clamp(vSample.r, 0.0, 1.0), vOn);
        float vBushUnrev = clamp(vSample.b, 0.0, 1.0) * vOn * (1.0 - edgeBlend);
        float vClear = smoothstep(0.08, 0.90, vRaw);
        float fow = mix(uVisionDark, 1.0, vClear);
        diffuseColor.rgb = mix(uVisionTint * 0.65, diffuseColor.rgb, fow);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.028, 0.088, 0.098), vBushUnrev * 0.56);
        float vEdge = smoothstep(0.14, 0.44, vRaw) * (1.0 - smoothstep(0.48, 0.80, vRaw)) * vOn * (1.0 - edgeBlend) * (1.0 - vBushUnrev * 0.65);
        diffuseColor.rgb += vec3(0.04, 0.24, 0.28) * (vEdge * 0.42);
      `);
  };

  const segs = is5v5(world) ? (lite ? 48 : 92) : 24;
  const geo = new THREE.PlaneGeometry(W * S + apron * 2, H * S + apron * 2, segs, segs);
  geo.rotateX(-Math.PI / 2);
  geo.translate(W * S * 0.5, 0, H * S * 0.5);
  const posAttr = geo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const wx = posAttr.getX(i), wz = posAttr.getZ(i);
    posAttr.setY(i, terrainHeight(wx, wz, world));
  }
  geo.computeVertexNormals();

  const m = new THREE.Mesh(geo, lite ? liteMat : stdMat);
  m.name = 'ground-terrain';
  m.receiveShadow = !lite;
  m.matrixAutoUpdate = false;
  m.updateMatrix();
  m.userData.uniforms = uniforms;
  m.userData._altMaterials = [stdMat, liteMat];

  let arch = null;
  let waterFx = NOOP_WATER_FX;
  if (is5v5(world)) {
    const water = makeRiverWater(world, uniforms, flowNoise, lite);
    m.add(water);
    m.userData.water = water;
    waterFx = water.userData.fx || NOOP_WATER_FX;
    if (!lite) {
      arch = makeRiverArchitecture(world, vUni);
      if (arch) m.add(arch);
    }
  }
  m.userData.waterFx = waterFx;

  m.userData.setLite = (isLite) => {
    const flag = !!isLite;
    m.material = flag ? liteMat : stdMat;
    uniforms.uLow.value = flag ? 1 : 0;
    m.receiveShadow = !flag;
    if (flag && waterFx && waterFx.reset) waterFx.reset();
    if (is5v5(world)) {
      if (!flag && !arch) {
        arch = makeRiverArchitecture(world, vUni);
        if (arch) m.add(arch);
      }
      if (arch) arch.visible = !flag;
    }
  };
  return m;
}

// ── Merged Architectural Fountain Platforms, Camp Grates & Circuit Inlays (2 Draw Calls) ──

function appendFountain(solid, glow, fx, fz, team) {
  const isRed = team === 'red';
  const deckCol = isRed ? 0x33272d : 0x263240;
  const trimCol = isRed ? 0x625058 : 0x52657a;
  const innerCol = isRed ? 0x241c21 : 0x1b242f;
  // Idle luminance strictly < 0.80 linear so fountains never blow out champions
  const emitMain = isRed ? 0xc43a49 : 0x2d86cc;
  const emitSub = isRed ? 0xc27b35 : 0x2fa8b8;

  // Low-profile chamfered 16-sided stepped platform (y <= 0.032)
  solid.push(makeCylPart(3.16, 3.36, 0.026, 16, fx, 0.013, fz, trimCol, Math.PI / 16));
  solid.push(makeCylPart(2.88, 2.98, 0.032, 16, fx, 0.016, fz, deckCol, Math.PI / 16));
  solid.push(makeCylPart(1.88, 1.96, 0.024, 16, fx, 0.022, fz, innerCol, Math.PI / 16));

  // 8 radial brushed-metal server-conduit spokes & perimeter anchor lugs
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const ca = Math.cos(a), sa = Math.sin(a);
    solid.push(makeBoxPart(1.16, 0.028, 0.14, fx + ca * 2.42, 0.020, fz + sa * 2.42, trimCol, -a));
    solid.push(makeBoxPart(0.28, 0.048, 0.24, fx + ca * 3.18, 0.024, fz + sa * 3.18, trimCol, -a));
    // Glowing circuit trace inlaid into each spoke
    glow.push(makeBoxPart(1.06, 0.008, 0.045, fx + ca * 2.42, 0.036, fz + sa * 2.42, i % 2 === 0 ? emitMain : emitSub, -a));
  }

  // Concentric circuit-board status rings on fountain deck
  glow.push(makeRingPart(2.86, 3.00, 32, fx, 0.037, fz, emitMain));
  glow.push(makeRingPart(1.82, 1.92, 24, fx, 0.037, fz, emitSub));
  glow.push(makeRingPart(0.84, 0.92, 16, fx, 0.037, fz, emitMain));

  // Outer base architectural perimeter curb ring
  if (BASE_RADIUS) {
    const baseR = BASE_RADIUS * S * 0.82;
    glow.push(makeRingPart(baseR - 0.10, baseR, 48, fx, 0.018, fz, isRed ? 0x6b2832 : 0x225680));
  }
}

function appendOctagonPad(solid, glow, x, z, r, y, rimCol, emitCol, innerEmitCol) {
  // Flush recessed octagonal steel floor grate
  solid.push(makeRingPart(r * 0.84, r, 8, x, y, z, rimCol, Math.PI / 8));
  solid.push(makeRingPart(r * 0.56, r * 0.62, 8, x, y, z, 0x2a3542, Math.PI / 8));
  // 4 cardinal conduit cross-bars
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI + Math.PI / 4;
    solid.push(makeBoxPart(r * 0.28, 0.014, 0.09, x + Math.cos(a) * r * 0.72, y + 0.004, z + Math.sin(a) * r * 0.72, rimCol, -a));
  }
  glow.push(makeRingPart(r * 0.88, r * 0.94, 8, x, y + 0.010, z, emitCol, Math.PI / 8));
  if (innerEmitCol) {
    glow.push(makeRingPart(r * 0.58, r * 0.63, 8, x, y + 0.010, z, innerEmitCol, Math.PI / 8));
  }
}

function conformPartsToTerrain(parts, startIdx, world) {
  for (let i = startIdx; i < parts.length; i++) {
    const pos = parts[i].attributes.position;
    for (let v = 0; v < pos.count; v++) {
      const wx = pos.getX(v);
      const wz = pos.getZ(v);
      pos.setY(v, pos.getY(v) + terrainHeight(wx, wz, world));
    }
    pos.needsUpdate = true;
    parts[i].computeVertexNormals();
  }
}

/** Merged architectural floor inlays: fountains, jungle camp grates, and epic pit bezels (2 draw calls). */
export function makePads(world, lite = false, visionUniforms = null) {
  const g = new THREE.Group();
  g.name = 'floor-pads';
  const solid = [];
  const glow = [];

  if (is5v5(world)) {
    for (const c of CAMPS) {
      const r = (c.type === 'big' ? 130 : c.type === 'medium' ? 105 : 85) * S;
      const emit = c.type === 'big' ? 0xb38a3b : 0x7e6d42;
      appendOctagonPad(solid, glow, c.x * S, c.y * S, r, 0.012, 0x3b4856, emit, 0);
    }
    for (const [key, e] of Object.entries(EPIC_SPOTS)) {
      const isDeadline = key === 'deadline';
      const rimCol = isDeadline ? 0x583b46 : 0x5e5339;
      const emitOuter = isDeadline ? 0xb84672 : 0xc49a38;
      const emitInner = isDeadline ? 0x99384a : 0x9e7d34;
      const sStart = solid.length;
      const gStart = glow.length;
      appendOctagonPad(solid, glow, e.x * S, e.y * S, 2.10, 0.014, rimCol, emitOuter, emitInner);
      conformPartsToTerrain(solid, sStart, world);
      conformPartsToTerrain(glow, gStart, world);
    }
    appendFountain(solid, glow, FOUNTAIN.blue.x * S, FOUNTAIN.blue.y * S, 'blue');
    appendFountain(solid, glow, FOUNTAIN.red.x * S, FOUNTAIN.red.y * S, 'red');
  } else {
    const f = world && world.fountain && world.fountain.blue;
    if (f && f.x >= 0 && f.y >= 0) {
      appendFountain(solid, glow, f.x * S, f.y * S, 'blue');
    }
  }

  const solidStdMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.48,
    metalness: 0.45,
    flatShading: true,
  });
  const solidLiteMat = new THREE.MeshLambertMaterial({
    vertexColors: true,
    flatShading: true,
  });
  const glowMat = new THREE.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    toneMapped: true,
  });
  injectWorldFogOfWar(solidStdMat, visionUniforms);
  injectWorldFogOfWar(solidLiteMat, visionUniforms);
  injectWorldFogOfWar(glowMat, visionUniforms, { mode: 'emissive', dimMin: 0.24, alphaMin: 0.45 });

  const solidMesh = mergeIntoMesh(solid, lite ? solidLiteMat : solidStdMat, 'pads-solid');
  const glowMesh = mergeIntoMesh(glow, glowMat, 'pads-inlay');
  if (solidMesh) {
    solidMesh.receiveShadow = !lite;
    solidMesh.matrixAutoUpdate = false;
    solidMesh.updateMatrix();
    solidMesh.userData._altMaterials = [solidStdMat, solidLiteMat];
    g.add(solidMesh);
  } else {
    solidStdMat.dispose();
    solidLiteMat.dispose();
  }
  if (glowMesh) {
    glowMesh.renderOrder = 1;
    glowMesh.matrixAutoUpdate = false;
    glowMesh.updateMatrix();
    g.add(glowMesh);
  } else {
    glowMat.dispose();
  }
  g.matrixAutoUpdate = false;
  g.updateMatrix();

  g.userData.setLite = (isLite) => {
    const flag = !!isLite;
    if (solidMesh) {
      solidMesh.material = flag ? solidLiteMat : solidStdMat;
      solidMesh.receiveShadow = !flag;
    }
  };
  return g;
}
