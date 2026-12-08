/**
 * Parametric, motion-aligned VFX geometries, 12-topology procedural builders,
 * shared static geometry cache, and zero-allocation dynamic camera-facing strips
 * (fractal lightning & ring-buffer weapon/socket trails).
 *
 * Author: Duke Nguyen (duc.nguyen@onethesis.com)
 */

import * as THREE from 'three';

/**
 * Polar-mapped flat or cupped disc/ring.
 * U = normalized angle [0..1] (seamless), V = normalized radius [0..1].
 */
export function createPolarRingGeometry(
  innerR,
  outerR,
  thetaSegs = 96,
  radSegs = 12,
  cupHeight = 0,
) {
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let ir = 0; ir <= radSegs; ir += 1) {
    const v = ir / radSegs;
    const r = innerR + (outerR - innerR) * v;
    const y = cupHeight * v * v;
    for (let it = 0; it <= thetaSegs; it += 1) {
      const u = it / thetaSegs;
      const ang = u * Math.PI * 2;
      positions.push(Math.cos(ang) * r, y, Math.sin(ang) * r);
      uvs.push(u, v);
    }
  }

  const stride = thetaSegs + 1;
  for (let ir = 0; ir < radSegs; ir += 1) {
    for (let it = 0; it < thetaSegs; it += 1) {
      const a = ir * stride + it;
      const b = a + 1;
      const c = (ir + 1) * stride + it;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Sweeping 3D slash / helical energy ribbon with calligraphic width tapering and banking.
 * U runs [0..1] along arc length; V runs [0..1] across width.
 */
export function createArcRibbonGeometry({
  radiusStart = 2.0,
  radiusEnd = 2.0,
  width = 0.55,
  arcAngle = Math.PI * 1.65,
  yStart = 0.0,
  yEnd = 0.0,
  yArch = 0.0,
  bankAngle = 0.35,
  bankTwist = 0.0,
  segsU = 72,
  segsV = 4,
  widthTaper = 0.55,
} = {}) {
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let iu = 0; iu <= segsU; iu += 1) {
    const u = iu / segsU;
    const theta = u * arcAngle;
    const r = radiusStart + (radiusEnd - radiusStart) * u;
    const cy = yStart + (yEnd - yStart) * u + Math.sin(u * Math.PI) * yArch;
    const cx = Math.cos(theta) * r;
    const cz = Math.sin(theta) * r;

    const radX = Math.cos(theta);
    const radZ = Math.sin(theta);
    const taper = 1.0 - widthTaper * Math.pow(Math.abs(u * 2.0 - 1.0), 2.2);
    const halfW = width * 0.5 * taper;

    const bank = bankAngle + bankTwist * (u - 0.5);
    const cosB = Math.cos(bank);
    const sinB = Math.sin(bank);
    const dirX = radX * cosB;
    const dirY = sinB;
    const dirZ = radZ * cosB;

    for (let iv = 0; iv <= segsV; iv += 1) {
      const v = iv / segsV;
      const offset = (v - 0.5) * 2.0 * halfW;
      positions.push(cx + dirX * offset, cy + dirY * offset, cz + dirZ * offset);
      uvs.push(u, v);
    }
  }

  const stride = segsV + 1;
  for (let iu = 0; iu < segsU; iu += 1) {
    for (let iv = 0; iv < segsV; iv += 1) {
      const a = iu * stride + iv;
      const b = a + 1;
      const c = (iu + 1) * stride + iv;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Conically flared shockwave ring oriented perpendicular to +Z (muzzle/thruster axis).
 */
export function createMuzzleRingGeometry(
  radius = 1.0,
  width = 0.42,
  arcAngle = Math.PI * 1.85,
  segsU = 64,
) {
  const geo = createArcRibbonGeometry({
    radiusStart: radius,
    radiusEnd: radius * 1.04,
    width,
    arcAngle,
    bankAngle: 0.95,
    segsU,
    segsV: 3,
    widthTaper: 0.72,
  });
  geo.rotateX(Math.PI / 2);
  return geo;
}

/**
 * Open-bottom cupola energy dome with slight base flare for depth-softened contact rims.
 */
export function createEnergyDomeGeometry(radius = 3.5, segsW = 64, segsH = 32) {
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];

  for (let ih = 0; ih <= segsH; ih += 1) {
    const v = ih / segsH;
    const phi = (1.0 - v) * (Math.PI * 0.495);
    const sinP = Math.sin(phi);
    const cosP = Math.cos(phi);
    const r = radius * (sinP * (1.0 + 0.05 * Math.pow(1.0 - v, 3.0)));
    const y = radius * 0.98 * cosP;

    for (let iw = 0; iw <= segsW; iw += 1) {
      const u = iw / segsW;
      const theta = u * Math.PI * 2;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);

      positions.push(cosT * r, y, sinT * r);
      normals.push(cosT * sinP, cosP, sinT * sinP);
      uvs.push(u, v);
    }
  }

  const stride = segsW + 1;
  for (let ih = 0; ih < segsH; ih += 1) {
    for (let iw = 0; iw < segsW; iw += 1) {
      const a = ih * stride + iw;
      const b = a + 1;
      const c = (ih + 1) * stride + iw;
      const d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

/**
 * Tapered open cylinder oriented from z=0 to z=+length for lasers, lances, and railguns.
 */
export function createBeamGeometry(
  length = 1.0,
  radiusStart = 0.09,
  radiusEnd = 0.16,
  radialSegs = 16,
  heightSegs = 20,
) {
  const geo = new THREE.CylinderGeometry(radiusEnd, radiusStart, length, radialSegs, heightSegs, true);
  geo.rotateX(Math.PI / 2);
  geo.translate(0, 0, length * 0.5);
  return geo;
}

/**
 * Twisting 3D helical energy ribbon wrapping around a beam along +Z.
 */
export function createBeamHelixGeometry(
  length = 1.0,
  radius = 0.24,
  turns = 3.2,
  width = 0.14,
  segsU = 64,
) {
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let iu = 0; iu <= segsU; iu += 1) {
    const u = iu / segsU;
    const z = u * length;
    const ang = u * Math.PI * 2 * turns;
    const r = radius * (0.45 + 0.75 * Math.sin(u * Math.PI));
    const cx = Math.cos(ang) * r;
    const cy = Math.sin(ang) * r;
    const nx = Math.cos(ang);
    const ny = Math.sin(ang);
    const hw = width * 0.5 * Math.sin(u * Math.PI);

    positions.push(cx - nx * hw, cy - ny * hw, z);
    uvs.push(u, 0);
    positions.push(cx + nx * hw, cy + ny * hw, z);
    uvs.push(u, 1);
  }

  for (let iu = 0; iu < segsU; iu += 1) {
    const a = iu * 2;
    indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Flat-shaded razor shard geometry for crystal shatters, glass bursts, and sparks.
 */
export function createShardGeometry() {
  const geo = new THREE.OctahedronGeometry(0.5, 0);
  geo.scale(0.38, 1.0, 0.22);
  let flat = geo;
  if (geo.index) {
    flat = geo.toNonIndexed();
    geo.dispose();
  }
  flat.computeVertexNormals();
  return flat;
}

/**
 * Flat-shaded rugged angular rock/debris chunk geometry for impacts and orbiters.
 */
export function createDebrisChunkGeometry() {
  const geo = new THREE.DodecahedronGeometry(0.45, 0);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const n = 0.78 + 0.34 * Math.abs(Math.sin(x * 7.3 + y * 11.1 + z * 5.7));
    pos.setXYZ(i, x * n * 1.15, y * n * 0.62, z * n * 0.95);
  }
  let flat = geo;
  if (geo.index) {
    flat = geo.toNonIndexed();
    geo.dispose();
  }
  flat.computeVertexNormals();
  return flat;
}

/**
 * Topology #2: Volumetric 3D angular cone / wedge fan along +Z (45-75 deg).
 * U runs across fan angle [0..1]; V runs from apex (0) to outer sweep rim (1).
 */
export function createConeWedgeGeometry(
  radius = 1.0,
  angle = Math.PI * 0.38,
  height = 0.28,
  radialSegs = 20,
  depthSegs = 6,
) {
  const positions = [];
  const uvs = [];
  const indices = [];
  const halfAng = angle * 0.5;

  for (let id = 0; id <= depthSegs; id += 1) {
    const v = id / depthSegs;
    const r = 0.06 + (radius - 0.06) * v;
    const archY = Math.sin(v * Math.PI) * height;
    for (let ir = 0; ir <= radialSegs; ir += 1) {
      const u = ir / radialSegs;
      const theta = -halfAng + u * angle;
      const sideArch = Math.sin(u * Math.PI);
      const x = Math.sin(theta) * r;
      const z = Math.cos(theta) * r;
      const y = archY * (0.35 + 0.65 * sideArch);
      positions.push(x, y, z);
      uvs.push(u, v);
    }
  }

  const stride = radialSegs + 1;
  for (let id = 0; id < depthSegs; id += 1) {
    for (let ir = 0; ir < radialSegs; ir += 1) {
      const a = id * stride + ir;
      const b = a + 1;
      const c = (id + 1) * stride + ir;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Topology #3: 90-degree orthogonal cage / rectilinear firewall frame.
 * Base sits at y=0, centered in XZ. Built as 12 merged rectangular struts.
 */
export function createCageFrameGeometry(
  width = 1.0,
  height = 1.0,
  depth = 1.0,
  barThickness = 0.075,
) {
  const hw = width * 0.5;
  const hd = depth * 0.5;
  const t = barThickness;

  const struts = [
    // 4 vertical corner posts
    [-hw, height * 0.5, -hd, t, height, t],
    [hw, height * 0.5, -hd, t, height, t],
    [-hw, height * 0.5, hd, t, height, t],
    [hw, height * 0.5, hd, t, height, t],
    // 4 bottom rails
    [0, t * 0.5, -hd, width + t, t, t],
    [0, t * 0.5, hd, width + t, t, t],
    [-hw, t * 0.5, 0, t, t, depth + t],
    [hw, t * 0.5, 0, t, t, depth + t],
    // 4 top rails
    [0, height - t * 0.5, -hd, width + t, t, t],
    [0, height - t * 0.5, hd, width + t, t, t],
    [-hw, height - t * 0.5, 0, t, t, depth + t],
    [hw, height - t * 0.5, 0, t, t, depth + t],
  ];

  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  const srcPos = unitBox.attributes.position;
  const srcNorm = unitBox.attributes.normal;
  const srcUv = unitBox.attributes.uv;
  const srcIdx = unitBox.index;

  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];

  for (let s = 0; s < struts.length; s += 1) {
    const [cx, cy, cz, sx, sy, sz] = struts[s];
    const baseVertex = s * srcPos.count;
    for (let i = 0; i < srcPos.count; i += 1) {
      positions.push(
        srcPos.getX(i) * sx + cx,
        srcPos.getY(i) * sy + cy,
        srcPos.getZ(i) * sz + cz,
      );
      normals.push(srcNorm.getX(i), srcNorm.getY(i), srcNorm.getZ(i));
      uvs.push(srcUv.getX(i), srcUv.getY(i));
    }
    for (let i = 0; i < srcIdx.count; i += 1) {
      indices.push(baseVertex + srcIdx.getX(i));
    }
  }

  unitBox.dispose();
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

/**
 * Topology #6: Sculpted cresting fluid wave facing +Z with curling lip and foam ramp.
 * U runs across width [0..1]; V runs from trailing ramp (0) to curling lip (1).
 */
export function createWaveCrestGeometry(
  width = 1.5,
  depth = 1.15,
  height = 0.85,
  segsX = 22,
  segsZ = 14,
) {
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let iz = 0; iz <= segsZ; iz += 1) {
    const v = iz / segsZ;
    // Parametric wave profile curving up and curling forward over +Z
    const curl = Math.max(0, v - 0.65) / 0.35;
    const baseZ = (v - 0.45) * depth + Math.sin(curl * Math.PI * 0.85) * depth * 0.24;
    const baseY = Math.sin(Math.min(1, v * 1.15) * Math.PI * 0.62) * height - curl * curl * height * 0.32;

    for (let ix = 0; ix <= segsX; ix += 1) {
      const u = ix / segsX;
      const side = Math.sin(u * Math.PI);
      const x = (u - 0.5) * width;
      const bowZ = (side - 0.5) * depth * 0.28;
      const y = Math.max(0, baseY * (0.25 + 0.75 * side));
      positions.push(x, y, baseZ + bowZ);
      uvs.push(u, v);
    }
  }

  const stride = segsX + 1;
  for (let iz = 0; iz < segsZ; iz += 1) {
    for (let ix = 0; ix < segsX; ix += 1) {
      const a = iz * stride + ix;
      const b = a + 1;
      const c = (iz + 1) * stride + ix;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Topology #11: Zigzag erupted fault-line slab / fractured PCB ridge along +Z.
 * Flat-shaded angular crest for crisp faceted rim highlights.
 */
export function createFaultSlabGeometry(
  length = 1.0,
  width = 0.32,
  height = 0.55,
  teeth = 7,
) {
  const segs = Math.max(3, teeth);
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i <= segs; i += 1) {
    const v = i / segs;
    const z = v * length;
    const env = Math.sin(v * Math.PI);
    const zig = (i % 2 === 0 ? 1 : -1) * width * 0.28 * env;
    const peakH = height * (0.35 + 0.65 * env) * (i % 2 === 0 ? 1.0 : 0.62);
    const halfW = width * 0.5 * (0.35 + 0.65 * env);

    // 3 vertices across cross-section: left base, jagged crest, right base
    positions.push(zig - halfW, 0, z);
    uvs.push(0, v);
    positions.push(zig * 1.15, peakH, z);
    uvs.push(0.5, v);
    positions.push(zig + halfW, 0, z);
    uvs.push(1, v);
  }

  for (let i = 0; i < segs; i += 1) {
    const a = i * 3;
    const b = (i + 1) * 3;
    // Left slope
    indices.push(a, b, a + 1, a + 1, b, b + 1);
    // Right slope
    indices.push(a + 1, b + 1, a + 2, a + 2, b + 1, b + 2);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  indexed.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  indexed.setIndex(indices);
  let flat = indexed;
  if (indexed.index) {
    flat = indexed.toNonIndexed();
    indexed.dispose();
  }
  flat.computeVertexNormals();
  return flat;
}

/**
 * Topology #10: Warped gravitational singularity accretion / photon disc.
 * Outer skirt sits horizontally while inner throat funnels downward.
 */
export function createSingularityDiscGeometry(
  innerR = 0.32,
  outerR = 1.0,
  thetaSegs = 56,
  radSegs = 10,
) {
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let ir = 0; ir <= radSegs; ir += 1) {
    const v = ir / radSegs;
    const r = innerR + (outerR - innerR) * v;
    const funnel = -0.34 * Math.pow(1.0 - v, 2.4);
    for (let it = 0; it <= thetaSegs; it += 1) {
      const u = it / thetaSegs;
      const ang = u * Math.PI * 2;
      positions.push(Math.cos(ang) * r, funnel, Math.sin(ang) * r);
      uvs.push(u, v);
    }
  }

  const stride = thetaSegs + 1;
  for (let ir = 0; ir < radSegs; ir += 1) {
    for (let it = 0; it < thetaSegs; it += 1) {
      const a = ir * stride + it;
      const b = a + 1;
      const c = (ir + 1) * stride + it;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Topology #8: Sculpted beveled architectural monolith / server-rack stamp drop.
 * Flared base at y=0, chamfered body, notched crown cap. Flat-shaded normals.
 */
export function createArchitecturalDropGeometry(
  width = 0.9,
  height = 1.6,
  depth = 0.9,
) {
  const profile = [
    [0.0, 1.08],
    [0.14, 1.0],
    [0.78, 0.86],
    [0.88, 0.94],
    [1.0, 0.68],
  ];
  const sides = 8;
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let ip = 0; ip < profile.length; ip += 1) {
    const [vy, scale] = profile[ip];
    const y = vy * height;
    for (let is = 0; is <= sides; is += 1) {
      const u = is / sides;
      const ang = u * Math.PI * 2 + Math.PI / 8;
      // Chamfered square profile (octagonal superellipse feel)
      const cx = Math.cos(ang);
      const sz = Math.sin(ang);
      const sq = 1.0 / Math.max(Math.abs(cx), Math.abs(sz), 0.78);
      const rMix = 0.58 + 0.42 * sq;
      positions.push(cx * width * 0.5 * scale * rMix, y, sz * depth * 0.5 * scale * rMix);
      uvs.push(u, vy);
    }
  }

  const stride = sides + 1;
  for (let ip = 0; ip < profile.length - 1; ip += 1) {
    for (let is = 0; is < sides; is += 1) {
      const a = ip * stride + is;
      const b = a + 1;
      const c = (ip + 1) * stride + is;
      const d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }

  // Top cap center vertex
  const topCenterIdx = positions.length / 3;
  positions.push(0, height, 0);
  uvs.push(0.5, 1.0);
  const topRow = (profile.length - 1) * stride;
  for (let is = 0; is < sides; is += 1) {
    indices.push(topRow + is, topRow + is + 1, topCenterIdx);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  indexed.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  indexed.setIndex(indices);
  let flat = indexed;
  if (indexed.index) {
    flat = indexed.toNonIndexed();
    indexed.dispose();
  }
  flat.computeVertexNormals();
  return flat;
}

/**
 * Shared static geometry library built once at startup and reused across all
 * 36 champions via pooled meshes and instanced banks. Call dispose() on teardown.
 */
export function createSharedGeometryLibrary() {
  const domeHalf = createEnergyDomeGeometry(1.0, 36, 14);
  domeHalf.scale(1.0, 0.58, 1.0);

  const lib = {
    polarRing: createPolarRingGeometry(0.18, 1.0, 64, 10, 0.05),
    arcRibbon: createArcRibbonGeometry({
      radiusStart: 1.0,
      radiusEnd: 1.0,
      width: 0.42,
      arcAngle: Math.PI * 1.35,
      bankAngle: 0.32,
      segsU: 48,
      segsV: 3,
    }),
    arcRibbonWide: createArcRibbonGeometry({
      radiusStart: 1.0,
      radiusEnd: 1.06,
      width: 0.68,
      arcAngle: Math.PI * 1.75,
      bankAngle: 0.22,
      segsU: 56,
      segsV: 4,
    }),
    muzzleRing: createMuzzleRingGeometry(1.0, 0.42, Math.PI * 1.85, 48),
    energyDome: createEnergyDomeGeometry(1.0, 48, 22),
    domeHalf,
    beam: createBeamGeometry(1.0, 0.14, 0.20, 16, 16),
    beamHelix: createBeamHelixGeometry(1.0, 0.30, 3.0, 0.15, 56),
    shard: createShardGeometry(),
    debris: createDebrisChunkGeometry(),
    coneWedge: createConeWedgeGeometry(1.0, Math.PI * 0.38, 0.28, 20, 6),
    cageFrame: createCageFrameGeometry(1.0, 1.0, 1.0, 0.075),
    waveCrest: createWaveCrestGeometry(1.5, 1.15, 0.85, 22, 14),
    faultSlab: createFaultSlabGeometry(1.0, 0.32, 0.55, 7),
    singularityDisc: createSingularityDiscGeometry(0.32, 1.0, 56, 10),
    dropMonolith: createArchitecturalDropGeometry(0.9, 1.6, 0.9),
    box: new THREE.BoxGeometry(1, 1, 1),
    cylinder: new THREE.CylinderGeometry(0.5, 0.5, 1, 16, 1, false),
    plane: new THREE.PlaneGeometry(1, 1),
    icosahedron: new THREE.IcosahedronGeometry(0.5, 1),
    ring: new THREE.RingGeometry(0.65, 1.0, 40),
  };

  lib.dispose = () => {
    const keys = Object.keys(lib);
    for (let i = 0; i < keys.length; i += 1) {
      const val = lib[keys[i]];
      if (val && typeof val.dispose === 'function') {
        val.dispose();
      }
    }
  };

  return lib;
}

/**
 * Zero-allocation camera-facing jagged fractal lightning ribbon strip.
 * Pass quantized time `Math.floor(t * 24)` into `seed` for crisp 24fps stepped arcs.
 */
export function createLightningStrip(segments = 20, material) {
  const vertCount = (segments + 1) * 2;
  const positions = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const indices = [];

  for (let i = 0; i <= segments; i += 1) {
    const u = i / segments;
    uvs[i * 4 + 0] = u;
    uvs[i * 4 + 1] = 0;
    uvs[i * 4 + 2] = u;
    uvs[i * 4 + 3] = 1;
    if (i < segments) {
      const a = i * 2;
      indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  }

  const geo = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(positions, 3);
  posAttr.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', posAttr);
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);

  const mesh = new THREE.Mesh(geo, material);
  mesh.frustumCulled = false;

  const pts = Array.from({ length: segments + 1 }, () => new THREE.Vector3());
  const tmpDir = new THREE.Vector3();
  const tmpRight = new THREE.Vector3();
  const tmpUp = new THREE.Vector3();
  const tmpSeg = new THREE.Vector3();
  const tmpToCam = new THREE.Vector3();
  const tmpSide = new THREE.Vector3();

  function update(start, end, opts) {
    const cameraPos = opts.cameraPos;
    const seed = opts.seed !== undefined ? opts.seed : 1;
    const jitter = opts.jitter !== undefined ? opts.jitter : 0.55;
    const widthStart = opts.widthStart !== undefined ? opts.widthStart : 0.14;
    const widthEnd = opts.widthEnd !== undefined ? opts.widthEnd : 0.04;
    const archY = opts.archY !== undefined ? opts.archY : 0.0;

    tmpDir.subVectors(end, start);
    const len = tmpDir.length();
    if (len < 1e-4) {
      mesh.visible = false;
      return;
    }
    mesh.visible = true;
    tmpDir.divideScalar(len);

    if (Math.abs(tmpDir.y) < 0.92) {
      tmpRight.set(0, 1, 0).cross(tmpDir).normalize();
    } else {
      tmpRight.set(1, 0, 0).cross(tmpDir).normalize();
    }
    tmpUp.crossVectors(tmpDir, tmpRight).normalize();

    // Inline deterministic LCG (zero closure allocation per frame)
    let state = seed | 0;
    let driftR = 0;
    let driftU = 0;

    for (let i = 0; i <= segments; i += 1) {
      const u = i / segments;
      const env = Math.sin(u * Math.PI);
      if (i > 0 && i < segments) {
        state = (state * 1664525 + 1013904223) | 0;
        const r1 = ((state >>> 0) % 1000000) / 1000000;
        state = (state * 1664525 + 1013904223) | 0;
        const r2 = ((state >>> 0) % 1000000) / 1000000;
        driftR = driftR * 0.45 + (r1 - 0.5) * 2.0 * jitter;
        driftU = driftU * 0.45 + (r2 - 0.5) * 2.0 * jitter;
      } else {
        driftR = 0;
        driftU = 0;
      }
      pts[i]
        .lerpVectors(start, end, u)
        .addScaledVector(tmpRight, driftR * env)
        .addScaledVector(tmpUp, driftU * env);
      pts[i].y += archY * env;
    }

    for (let i = 0; i <= segments; i += 1) {
      const u = i / segments;
      const p = pts[i];
      if (i < segments) tmpSeg.subVectors(pts[i + 1], p);
      else tmpSeg.subVectors(p, pts[i - 1]);
      if (tmpSeg.lengthSq() < 1e-8) tmpSeg.copy(tmpDir);
      else tmpSeg.normalize();

      tmpToCam.subVectors(cameraPos, p);
      if (tmpToCam.lengthSq() < 1e-8) tmpToCam.set(0, 1, 0);
      else tmpToCam.normalize();

      tmpSide.crossVectors(tmpSeg, tmpToCam);
      if (tmpSide.lengthSq() < 1e-8) tmpSide.copy(tmpRight);
      else tmpSide.normalize();

      const hw = (widthStart + (widthEnd - widthStart) * u) * 0.5;
      const v0 = i * 6;
      positions[v0 + 0] = p.x - tmpSide.x * hw;
      positions[v0 + 1] = p.y - tmpSide.y * hw;
      positions[v0 + 2] = p.z - tmpSide.z * hw;
      positions[v0 + 3] = p.x + tmpSide.x * hw;
      positions[v0 + 4] = p.y + tmpSide.y * hw;
      positions[v0 + 5] = p.z + tmpSide.z * hw;
    }
    posAttr.needsUpdate = true;
  }

  return {
    mesh,
    update,
    dispose() {
      geo.dispose();
    },
  };
}

/**
 * Zero-allocation camera-facing ring-buffer trail for weapon swings, hands, missiles, and thrusters.
 * Call reset(origin) on teleport, respawn, or timeline scrub jumps to prevent stretching.
 */
export function createRibbonTrail(maxPoints = 20, material) {
  const count = Math.max(4, maxPoints);
  const positions = new Float32Array(count * 2 * 3);
  const uvs = new Float32Array(count * 2 * 2);
  const indices = [];

  for (let i = 0; i < count; i += 1) {
    const u = i / (count - 1);
    uvs[i * 4 + 0] = u;
    uvs[i * 4 + 1] = 0;
    uvs[i * 4 + 2] = u;
    uvs[i * 4 + 3] = 1;
    if (i < count - 1) {
      const a = i * 2;
      indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  }

  const geo = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(positions, 3);
  posAttr.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', posAttr);
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);

  const mesh = new THREE.Mesh(geo, material);
  mesh.frustumCulled = false;

  const history = Array.from({ length: count }, () => new THREE.Vector3());
  const tmpTan = new THREE.Vector3();
  const tmpToCam = new THREE.Vector3();
  const tmpSide = new THREE.Vector3();

  function reset(origin) {
    for (let i = 0; i < count; i += 1) history[i].copy(origin);
    for (let i = 0; i < count; i += 1) {
      const idx = i * 6;
      positions[idx + 0] = origin.x;
      positions[idx + 1] = origin.y;
      positions[idx + 2] = origin.z;
      positions[idx + 3] = origin.x;
      positions[idx + 4] = origin.y;
      positions[idx + 5] = origin.z;
    }
    posAttr.needsUpdate = true;
  }

  function push(headPos, cameraPos, headWidth = 0.22) {
    for (let i = count - 1; i > 0; i -= 1) {
      history[i].copy(history[i - 1]);
    }
    history[0].copy(headPos);

    for (let i = 0; i < count; i += 1) {
      const u = i / (count - 1);
      const p = history[i];
      if (i === 0) tmpTan.subVectors(history[0], history[1]);
      else if (i === count - 1) tmpTan.subVectors(history[count - 2], history[count - 1]);
      else tmpTan.subVectors(history[i - 1], history[i + 1]);

      if (tmpTan.lengthSq() < 1e-8) tmpTan.set(0, 1, 0);
      else tmpTan.normalize();

      tmpToCam.subVectors(cameraPos, p);
      if (tmpToCam.lengthSq() < 1e-8) tmpToCam.set(0, 0, 1);
      else tmpToCam.normalize();

      tmpSide.crossVectors(tmpTan, tmpToCam);
      if (tmpSide.lengthSq() < 1e-8) tmpSide.set(1, 0, 0);
      else tmpSide.normalize();

      const hw = headWidth * 0.5 * (1.0 - u);
      const idx = i * 6;
      positions[idx + 0] = p.x - tmpSide.x * hw;
      positions[idx + 1] = p.y - tmpSide.y * hw;
      positions[idx + 2] = p.z - tmpSide.z * hw;
      positions[idx + 3] = p.x + tmpSide.x * hw;
      positions[idx + 4] = p.y + tmpSide.y * hw;
      positions[idx + 5] = p.z + tmpSide.z * hw;
    }
    posAttr.needsUpdate = true;
  }

  return {
    mesh,
    reset,
    push,
    dispose() {
      geo.dispose();
    },
  };
}
