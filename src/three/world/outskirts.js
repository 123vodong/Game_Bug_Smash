// world/outskirts.js - terraced Cyber-Office campus boundary, beveled retaining walls,
// fiber-optic aqueduct bridges, server cooling towers, distant lit skyscrapers, and chasm depth haze.
// Author: Duke Nguyen (duc.nguyen@onethesis.com)
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { S, terrainHeight } from './ground.js';

const PALETTE = {
  // Desaturated dark Tier-1 background architecture (sRGB 0.06-0.18, never competes with arena)
  concreteDark: 0x1a222c,
  concreteMid: 0x242f3c,
  concreteCap: 0x344354,
  steelTrim: 0x455668,
  chasmSteel: 0x151c24,
  blueBody0: 0x16212e,
  blueBody1: 0x1e2c3c,
  blueGlass: 0x101c28,
  blueFin: 0x2d4156,
  redBody0: 0x231b22,
  redBody1: 0x2f232c,
  redGlass: 0x19131a,
  redFin: 0x45353e,
  siloBody: 0x273340,
  siloCap: 0x3b4a5a,
  hvacDark: 0x1c2530,
  // Sub-threshold idle lights (max channel <= 0xc8 -> linear <= 0.58, strictly < 0.85 bloom guardrail)
  winBlue0: 0x6ba6c7,
  winBlue1: 0x89b7cc,
  winRed0: 0xc29258,
  winRed1: 0xb55963,
  fiberBlue: 0x3d94c4,
  fiberRed: 0xc0525e,
  beaconGreen: 0x52a86e,
  beaconAmber: 0xc48e46,
};

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashId(id) {
  let h = 2166136261;
  for (const c of String(id || '5v5')) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h >>> 0;
}

function prepGeo(geo, hex) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  if (g !== geo) geo.dispose();
  if (g.attributes.uv) g.deleteAttribute('uv');
  if (!g.attributes.normal) g.computeVertexNormals();
  const c = new THREE.Color(hex);
  const n = g.attributes.position.count;
  const data = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    data[i * 3] = c.r;
    data[i * 3 + 1] = c.g;
    data[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(data, 3));
  return g;
}

function addBox(out, w, h, d, x, y, z, hex, yaw = 0) {
  const g = new THREE.BoxGeometry(w, h, d);
  if (yaw) g.rotateY(yaw);
  g.translate(x, y, z);
  out.push(prepGeo(g, hex));
}

function addCyl(out, rTop, rBot, h, segs, x, y, z, hex, yaw = 0) {
  const g = new THREE.CylinderGeometry(rTop, rBot, h, segs);
  if (yaw) g.rotateY(yaw);
  g.translate(x, y, z);
  out.push(prepGeo(g, hex));
}

function isRedBiome(x, z, W, H, is5v5) {
  if (!is5v5) return false;
  return (x - z) > (W - H) * 0.5;
}

function nearAlcove(x, z, W, H, is5v5) {
  if (!is5v5) return false;
  return Math.hypot(x - 2.6, z - 2.6) < 4.1 || Math.hypot(x - (W - 2.6), z - (H - 2.6)) < 4.1;
}

// ── Terraced Retaining Walls & Sunken Server Courtyards (Inner Ring) ──

function buildRetainingWalls(solid, glow, W, H, is5v5) {
  const step = 6.0;
  const pushSegment = (cx, cz, len, yaw, sideSignX, sideSignZ) => {
    if (nearAlcove(cx, cz, W, H, is5v5)) return;
    const red = isRedBiome(cx, cz, W, H, is5v5);
    const bodyCol = red ? PALETTE.redBody1 : PALETTE.concreteMid;
    const capCol = red ? PALETTE.redFin : PALETTE.concreteCap;
    const beaconCol = red ? PALETTE.fiberRed : PALETTE.fiberBlue;

    // Upper beveled retaining wall descending from arena lip into chasm
    addBox(solid, len - 0.35, 2.4, 1.35, cx, -1.35, cz, bodyCol, yaw);
    // Chamfered coping cap flush below arena edge
    addBox(solid, len - 0.15, 0.24, 1.65, cx, -0.18, cz, capCol, yaw);
    // Lower terraced server-farm apron ledge at sunken courtyard level
    addBox(solid, len, 1.4, 2.8, cx + sideSignX * 1.9, -3.25, cz + sideSignZ * 1.9, PALETTE.concreteDark, yaw);
    // Vertical structural buttress pilaster
    addBox(solid, 0.72, 3.1, 1.85, cx + sideSignX * 0.45, -1.65, cz + sideSignZ * 0.45, PALETTE.steelTrim, yaw);
    // Subtle perimeter status beacon mounted on buttress cap
    addBox(glow, 0.48, 0.08, 0.16, cx + sideSignX * 0.55, -0.05, cz + sideSignZ * 0.55, beaconCol, yaw);
  };

  // West (x = -1.2) and East (x = W + 1.2) retaining walls
  for (let z = 3.0; z <= H - 3.0; z += step) {
    pushSegment(-1.25, z, step, Math.PI * 0.5, -1, 0);
    pushSegment(W + 1.25, z, step, Math.PI * 0.5, 1, 0);
  }
  // North (z = -1.2) and South (z = H + 1.2) retaining walls
  for (let x = 3.0; x <= W - 3.0; x += step) {
    pushSegment(x, -1.25, step, 0, 0, -1);
    pushSegment(x, H + 1.25, step, 0, 0, 1);
  }
}

// ── Glowing Fiber-Optic Aqueduct Bridges (Inner Ring) ──

function buildAqueductBridges(solid, glow, W, H, is5v5) {
  const bridges = [
    // West side
    { x: -1.0, z: H * 0.26, dx: -1, dz: 0, yaw: 0 },
    { x: -1.0, z: H * 0.74, dx: -1, dz: 0, yaw: 0 },
    // East side
    { x: W + 1.0, z: H * 0.26, dx: 1, dz: 0, yaw: 0 },
    { x: W + 1.0, z: H * 0.74, dx: 1, dz: 0, yaw: 0 },
    // North side
    { x: W * 0.28, z: -1.0, dx: 0, dz: -1, yaw: Math.PI * 0.5 },
    { x: W * 0.72, z: -1.0, dx: 0, dz: -1, yaw: Math.PI * 0.5 },
    // South side
    { x: W * 0.28, z: H + 1.0, dx: 0, dz: 1, yaw: Math.PI * 0.5 },
    { x: W * 0.72, z: H + 1.0, dx: 0, dz: 1, yaw: Math.PI * 0.5 },
  ];

  for (const b of bridges) {
    const span = 15.5;
    const mx = b.x + b.dx * (span * 0.5);
    const mz = b.z + b.dz * (span * 0.5);
    const red = isRedBiome(mx, mz, W, H, is5v5);
    const fiberCol = red ? PALETTE.fiberRed : PALETTE.fiberBlue;
    const sideAccent = red ? PALETTE.beaconAmber : PALETTE.winBlue0;

    // Main aqueduct concrete-steel girder deck spanning over sunken chasm
    addBox(solid, span, 0.42, 1.55, mx, -0.78, mz, PALETTE.concreteMid, b.yaw);
    // Twin side truss rails
    const ox = -b.dz * 0.68, oz = b.dx * 0.68;
    addBox(solid, span, 0.26, 0.18, mx + ox, -0.44, mz + oz, PALETTE.steelTrim, b.yaw);
    addBox(solid, span, 0.26, 0.18, mx - ox, -0.44, mz - oz, PALETTE.steelTrim, b.yaw);
    // Support pylons plunging into sunken courtyard
    for (const d of [4.2, 11.4]) {
      const px = b.x + b.dx * d, pz = b.z + b.dz * d;
      addBox(solid, 0.95, 3.8, 1.35, px, -2.7, pz, PALETTE.concreteDark, b.yaw);
      addBox(solid, 1.25, 0.25, 1.65, px, -0.95, pz, PALETTE.concreteCap, b.yaw);
    }
    // Glowing fiber-optic conduit bus lines riding the bridge top
    addBox(glow, span - 0.6, 0.08, 0.22, mx, -0.52, mz, fiberCol, b.yaw);
    addBox(glow, span - 0.6, 0.06, 0.10, mx + ox * 0.55, -0.53, mz + oz * 0.55, sideAccent, b.yaw);
    addBox(glow, span - 0.6, 0.06, 0.10, mx - ox * 0.55, -0.53, mz - oz * 0.55, sideAccent, b.yaw);
  }
}

// ── Server Cooling Towers & Chiller Pads (Inner Ring) ──

function addCoolingTowerCluster(solid, glow, x, z, yBase, red, random) {
  const s = 0.85 + random() * 0.55;
  const h = (3.4 + random() * 2.2) * s;
  const r = (1.15 + random() * 0.45) * s;

  // Concrete equipment pad
  addBox(solid, r * 3.0, 0.55, r * 2.6, x, yBase + 0.25, z, PALETTE.concreteDark, 0);
  // Primary industrial cooling-tower silo (8-sided cylinder)
  addCyl(solid, r * 0.84, r, h, 8, x - r * 0.35, yBase + 0.5 + h * 0.5, z, PALETTE.siloBody);
  // Louvered exhaust shroud ring on top
  addCyl(solid, r * 0.92, r * 0.86, 0.48 * s, 8, x - r * 0.35, yBase + 0.5 + h + 0.2 * s, z, PALETTE.siloCap);
  // Secondary chiller manifold box & vertical riser pipe
  addBox(solid, r * 1.15, h * 0.48, r * 1.25, x + r * 0.88, yBase + 0.5 + h * 0.24, z + r * 0.15, red ? PALETTE.redBody1 : PALETTE.blueBody1);
  addCyl(solid, 0.24 * s, 0.24 * s, h * 0.72, 6, x + r * 0.88, yBase + 0.5 + h * 0.62, z - r * 0.25, PALETTE.steelTrim);

  // Subtle status ring & telemetry LED bar (luminance < 0.65)
  const ledCol = red ? PALETTE.beaconAmber : PALETTE.beaconGreen;
  addBox(glow, r * 0.85, 0.12, 0.14, x + r * 0.88, yBase + 0.5 + h * 0.42, z + r * 0.80, ledCol);
  addBox(glow, 0.22, 0.18, 0.22, x - r * 0.35, yBase + 0.5 + h + 0.52 * s, z, red ? PALETTE.fiberRed : PALETTE.fiberBlue);
}

// ── Distant Glass-and-Steel Office Skyscrapers ──

function addSkyscraper(solid, glow, x, z, yBase, w, d, h, red, yaw, random) {
  const body0 = red ? PALETTE.redBody0 : PALETTE.blueBody0;
  const body1 = red ? PALETTE.redBody1 : PALETTE.blueBody1;
  const glass = red ? PALETTE.redGlass : PALETTE.blueGlass;
  const fin = red ? PALETTE.redFin : PALETTE.blueFin;
  const winColA = red ? PALETTE.winRed0 : PALETTE.winBlue0;
  const winColB = red ? PALETTE.winRed1 : PALETTE.winBlue1;

  // Deep foundation plinth anchoring skyscraper into abyss
  const baseDrop = 4.2;
  const totalLowerH = h * 0.62 + baseDrop;
  const lowerY = yBase - baseDrop + totalLowerH * 0.5;
  addBox(solid, w, totalLowerH, d, x, lowerY, z, glass, yaw);

  // Structural corner & mid vertical steel fins for architectural silhouette
  const finW = Math.max(0.32, w * 0.12);
  const cos = Math.cos(yaw), sin = Math.sin(yaw);
  const placeLocal = (out, bw, bh, bd, lx, ly, lz, col) => {
    const wx = x + lx * cos + lz * sin;
    const wz = z - lx * sin + lz * cos;
    addBox(out, bw, bh, bd, wx, ly, wz, col, yaw);
  };

  placeLocal(solid, finW, totalLowerH + 0.15, d + 0.14, -w * 0.44, lowerY, 0, body1);
  placeLocal(solid, finW, totalLowerH + 0.15, d + 0.14, w * 0.44, lowerY, 0, body1);
  placeLocal(solid, w + 0.16, 0.32, d + 0.16, 0, yBase + h * 0.62, 0, fin);

  // Setback upper office tier
  const uw = w * 0.74, ud = d * 0.74, uh = h * 0.38;
  const upperY = yBase + h * 0.62 + uh * 0.5;
  placeLocal(solid, uw, uh, ud, 0, upperY, 0, body0);
  placeLocal(solid, uw + 0.14, 0.24, ud + 0.14, 0, yBase + h, 0, fin);

  // Rooftop HVAC chiller block + relay spire
  const roofY = yBase + h + 0.12;
  placeLocal(solid, uw * 0.48, 0.68, ud * 0.44, -uw * 0.14, roofY + 0.34, 0, PALETTE.hvacDark);
  if (random() < 0.65) {
    const mastH = 1.6 + random() * 2.2;
    placeLocal(solid, 0.16, mastH, 0.16, uw * 0.24, roofY + mastH * 0.5, ud * 0.18, PALETTE.steelTrim);
    // Subtle rooftop aviation/server beacon
    placeLocal(glow, 0.28, 0.24, 0.28, uw * 0.24, roofY + mastH + 0.10, ud * 0.18, red ? PALETTE.fiberRed : PALETTE.fiberBlue);
  }

  // Patterned horizontal lit office window bands (sparse deterministic floor occupancy)
  const floorStep = 1.35;
  const minWinY = Math.max(yBase + 0.8, -1.2);
  const maxWinY = yBase + h * 0.58;
  for (let wy = minWinY; wy < maxWinY; wy += floorStep) {
    if (random() < 0.42) continue; // unlit dark office floor for realistic rhythm
    const col = random() < 0.72 ? winColA : winColB;
    const bandW = w * (0.48 + random() * 0.34);
    const shift = (random() - 0.5) * (w * 0.82 - bandW);
    // Front & back window bands
    placeLocal(glow, bandW, 0.24, 0.08, shift, wy, d * 0.5 + 0.05, col);
    placeLocal(glow, bandW, 0.24, 0.08, -shift, wy, -d * 0.5 - 0.05, col);
  }
  // Upper setback executive-floor window bands
  for (let wy = yBase + h * 0.68; wy < yBase + h - 0.5; wy += floorStep * 1.1) {
    if (random() < 0.45) continue;
    const col = random() < 0.65 ? winColB : winColA;
    placeLocal(glow, uw * 0.76, 0.22, 0.08, 0, wy, ud * 0.5 + 0.05, col);
    placeLocal(glow, uw * 0.76, 0.22, 0.08, 0, wy, -ud * 0.5 - 0.05, col);
  }
}

// ── Soft Depth-Haze Chasm Skirt (1 Draw Call, High Only) ──

function makeChasmHaze(W, H) {
  const pad = 3.2;
  const topY = -0.35, botY = -4.2;
  const h = topY - botY;
  const midY = (topY + botY) * 0.5;
  const spanX = W + pad * 2;
  const spanZ = H + pad * 2;

  const planes = [];
  const pushPlane = (len, x, z, ry) => {
    const g = new THREE.PlaneGeometry(len, h);
    g.rotateY(ry);
    g.translate(x, midY, z);
    planes.push(g.index ? g.toNonIndexed() : g);
    if (g.index) g.dispose();
  };
  pushPlane(spanX, W * 0.5, -pad, 0);
  pushPlane(spanX, W * 0.5, H + pad, Math.PI);
  pushPlane(spanZ, -pad, H * 0.5, Math.PI * 0.5);
  pushPlane(spanZ, W + pad, H * 0.5, -Math.PI * 0.5);

  const geo = mergeGeometries(planes, false);
  for (const p of planes) p.dispose();

  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: true,
    uniforms: {
      uMistCol: { value: new THREE.Color(0x0d151d) },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      precision highp float;
      varying vec2 vUv;
      uniform vec3 uMistCol;
      void main() {
        float fade = pow(max(0.0001, 1.0 - clamp(vUv.y, 0.0, 1.0)), 1.65);
        float alpha = fade * 0.76;
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(uMistCol, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'outskirts-haze';
  mesh.renderOrder = 1;
  mesh.frustumCulled = false;
  mesh.matrixAutoUpdate = false;
  mesh.userData.skipDepthPrepass = true;
  mesh.layers.set(0);
  mesh.updateMatrix();
  return mesh;
}

let pooledLiteCampusMat = null;
function getPooledLiteCampusMat() {
  if (!pooledLiteCampusMat) {
    pooledLiteCampusMat = new THREE.MeshLambertMaterial({
      vertexColors: true,
      flatShading: true,
    });
    pooledLiteCampusMat.addEventListener('dispose', () => {
      pooledLiteCampusMat = null;
    });
  }
  return pooledLiteCampusMat;
}

function sumVerts(parts) {
  let n = 0;
  for (const p of parts) n += p.attributes.position.count;
  return n;
}

function mergeBatch(parts, material, name) {
  if (!parts.length) return null;
  const geo = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  const mesh = new THREE.Mesh(geo, material);
  mesh.name = name;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.frustumCulled = false;
  mesh.matrixAutoUpdate = false;
  mesh.userData.skipDepthPrepass = true;
  mesh.layers.set(0);
  mesh.updateMatrix();
  return mesh;
}

export function makeOutskirts(world, lite = false) {
  const is5v5 = !world || world.id === '5v5';
  const W = ((world && world.w) || 6000) * S;
  const H = ((world && world.h) || 6000) * S;
  const random = rng(hashId(world && world.id));

  // Partition into inner ring (always drawn, even in lite mode) and outer detail ring (high only)
  const solidInner = [], glowInner = [];
  const solidOuter = [], glowOuter = [];

  // 1. Terraced retaining walls & sunken courtyard ledges around arena perimeter (always visible)
  buildRetainingWalls(solidInner, glowInner, W, H, is5v5);

  // 2. Glowing fiber-optic aqueduct bridges spanning chasm (non-essential on lite)
  buildAqueductBridges(solidOuter, glowOuter, W, H, is5v5);

  // Helper to sample non-overlapping perimeter slots around all 4 sides + corners
  const placed = [];
  const sampleBand = (dMin, dMax, includeCorners) => {
    const side = (random() * (includeCorners ? 5 : 4)) | 0;
    const depth = dMin + Math.pow(random(), 0.82) * (dMax - dMin);
    if (side === 0) return [-depth, random() * H];
    if (side === 1) return [W + depth, random() * H];
    if (side === 2) return [random() * W, -depth];
    if (side === 3) return [random() * W, H + depth];
    // Corner diagonal sector
    const cx = random() < 0.5 ? -depth * 0.85 : W + depth * 0.85;
    const cz = random() < 0.5 ? -depth * 0.85 : H + depth * 0.85;
    return [cx, cz];
  };

  // 3. Server cooling-tower & HVAC chiller courtyard clusters (mid-depth 7..16)
  const siloTarget = is5v5 ? 24 : 12;
  const siloLiteCap = Math.ceil(siloTarget * 0.35);
  for (let i = 0, made = 0; i < siloTarget * 6 && made < siloTarget; i++) {
    const [x, z] = sampleBand(7.2, 15.8, true);
    if (placed.some((p) => Math.hypot(p[0] - x, p[1] - z) < 5.6)) continue;
    placed.push([x, z]);
    made++;
    const yBase = terrainHeight(x, z, world);
    const red = isRedBiome(x, z, W, H, is5v5);
    const dstS = made <= siloLiteCap ? solidInner : solidOuter;
    const dstG = made <= siloLiteCap ? glowInner : glowOuter;
    addCoolingTowerCluster(dstS, dstG, x, z, yBase, red, random);
  }

  // 4. Inner skyline office towers (sparse silhouettes kept on lite; rest hidden on lite)
  const innerTowers = is5v5 ? 40 : 22;
  const innerLiteCap = Math.ceil(innerTowers * 0.25);
  for (let i = 0, made = 0; i < innerTowers * 6 && made < innerTowers; i++) {
    const [x, z] = sampleBand(14.5, 26.5, true);
    if (placed.some((p) => Math.hypot(p[0] - x, p[1] - z) < 5.4)) continue;
    placed.push([x, z]);
    made++;
    const yBase = terrainHeight(x, z, world);
    const red = isRedBiome(x, z, W, H, is5v5);
    const w = 3.2 + random() * 2.8;
    const d = 3.0 + random() * 2.6;
    const h = 5.5 + random() * 8.5;
    const yaw = ((random() * 4) | 0) * (Math.PI * 0.5) + (random() - 0.5) * 0.08;
    const dstS = made <= innerLiteCap ? solidInner : solidOuter;
    const dstG = made <= innerLiteCap ? glowInner : glowOuter;
    addSkyscraper(dstS, dstG, x, z, yBase, w, d, h, red, yaw, random);
  }

  // 5. Outer tall tech-campus skyline skyscrapers (offset 25..43, high quality parallax depth)
  const outerTowers = is5v5 ? 44 : 18;
  for (let i = 0, made = 0; i < outerTowers * 6 && made < outerTowers; i++) {
    const [x, z] = sampleBand(25.5, 43.0, true);
    if (placed.some((p) => Math.hypot(p[0] - x, p[1] - z) < 6.0)) continue;
    placed.push([x, z]);
    made++;
    const yBase = terrainHeight(x, z, world);
    const red = isRedBiome(x, z, W, H, is5v5);
    const w = 4.2 + random() * 3.8;
    const d = 3.8 + random() * 3.4;
    const h = 9.5 + random() * 12.5;
    const yaw = ((random() * 4) | 0) * (Math.PI * 0.5) + (random() - 0.5) * 0.12;
    addSkyscraper(solidOuter, glowOuter, x, z, yBase, w, d, h, red, yaw, random);
  }

  const liteSolidVerts = sumVerts(solidInner);
  const liteGlowVerts = sumVerts(glowInner);
  const allSolid = solidInner.concat(solidOuter);
  const allGlow = glowInner.concat(glowOuter);

  const root = new THREE.Group();
  root.name = 'outskirts';
  root.userData.skipDepthPrepass = true;
  root.layers.set(0);
  root.matrixAutoUpdate = false;
  root.updateMatrix();

  const campusMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.74,
    metalness: 0.24,
    flatShading: true,
  });
  const lightsMat = new THREE.MeshBasicMaterial({
    vertexColors: true,
    toneMapped: true,
  });

  const solidMesh = mergeBatch(allSolid, lite ? getPooledLiteCampusMat() : campusMat, 'outskirts-campus');
  const glowMesh = mergeBatch(allGlow, lightsMat, 'outskirts-lights');
  const hazeMesh = makeChasmHaze(W, H);

  if (solidMesh) {
    solidMesh.userData._altMaterials = [campusMat];
    root.add(solidMesh);
  } else {
    campusMat.dispose();
  }
  if (glowMesh) root.add(glowMesh);
  else lightsMat.dispose();
  if (hazeMesh) root.add(hazeMesh);

  const fullSolidVerts = solidMesh ? solidMesh.geometry.attributes.position.count : 0;
  const fullGlowVerts = glowMesh ? glowMesh.geometry.attributes.position.count : 0;

  root.userData.setLite = (isLite) => {
    const flag = !!isLite;
    if (solidMesh) {
      solidMesh.material = flag ? getPooledLiteCampusMat() : campusMat;
      solidMesh.geometry.setDrawRange(0, flag ? liteSolidVerts : fullSolidVerts);
    }
    if (glowMesh) glowMesh.geometry.setDrawRange(0, flag ? liteGlowVerts : fullGlowVerts);
    if (hazeMesh) hazeMesh.visible = !flag;
  };
  root.userData.setLite(lite);
  return root;
}
