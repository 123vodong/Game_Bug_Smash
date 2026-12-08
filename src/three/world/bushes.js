// world/bushes.js - stylized multi-tier office-planter / cyber-fern foliage clusters with
// NaN-safe dual-frequency wind sway, champion walk-through rustle, stealth tint feedback,
// and clean lite LOD scaling.
// Author: Duke Nguyen (duc.nguyen@onethesis.com)
import * as THREE from 'three';
import { S } from './ground.js';

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Build a low-profile chamfered octagonal architectural office planter base (28 tris). */
function buildPlanterBaseGeo() {
  const segs = 8;
  const pos = [], norm = [], col = [];
  const cCurbLow = new THREE.Color(0x181f26);
  const cCurbHi = new THREE.Color(0x3a4652);
  const cRim = new THREE.Color(0x5b6a78);
  const cSoil = new THREE.Color(0x131c18);

  const pushTri = (a, b, c, ca, cb, cc) => {
    const e1x = b[0] - a[0], e1y = b[1] - a[1], e1z = b[2] - a[2];
    const e2x = c[0] - a[0], e2y = c[1] - a[1], e2z = c[2] - a[2];
    let nx = e1y * e2z - e1z * e2y;
    let ny = e1z * e2x - e1x * e2z;
    let nz = e1x * e2y - e1y * e2x;
    const nl = Math.hypot(nx, ny, nz) || 1;
    nx /= nl; ny /= nl; nz /= nl;
    pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    norm.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
    col.push(ca.r, ca.g, ca.b, cb.r, cb.g, cb.b, cc.r, cc.g, cc.b);
  };

  const rOut = 1.0, rLip = 0.94, rIn = 0.84;
  const y0 = 0.0, y1 = 0.09, y2 = 0.11, ySoil = 0.075;
  const centerSoil = [0, ySoil, 0];

  for (let i = 0; i < segs; i++) {
    const a0 = (i / segs) * Math.PI * 2 + Math.PI / segs;
    const a1 = ((i + 1) / segs) * Math.PI * 2 + Math.PI / segs;
    const c0 = Math.cos(a0), s0 = Math.sin(a0);
    const c1 = Math.cos(a1), s1 = Math.sin(a1);

    const b0 = [c0 * rOut, y0, s0 * rOut], b1 = [c1 * rOut, y0, s1 * rOut];
    const m0 = [c0 * rOut, y1, s0 * rOut], m1 = [c1 * rOut, y1, s1 * rOut];
    const t0 = [c0 * rLip, y2, s0 * rLip], t1 = [c1 * rLip, y2, s1 * rLip];
    const i0 = [c0 * rIn, ySoil, s0 * rIn], i1 = [c1 * rIn, ySoil, s1 * rIn];

    // Outer vertical curb wall (outward-facing: b0 -> m0 -> m1, b0 -> m1 -> b1)
    pushTri(b0, m0, m1, cCurbLow, cCurbHi, cCurbHi);
    pushTri(b0, m1, b1, cCurbLow, cCurbHi, cCurbLow);
    // Chamfered architectural top rim lip
    pushTri(m0, t0, t1, cCurbHi, cRim, cRim);
    pushTri(m0, t1, m1, cCurbHi, cRim, cCurbHi);
    // Recessed soil bed disc (upward-facing)
    pushTri(centerSoil, i1, i0, cSoil, cSoil, cSoil);
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}

/**
 * Build a layered cyber-fern / monstera frond-cluster geometry.
 * Height normalized to [0, 1], radius ~1.0. Desktop: 22 tris (11 curved blades); lite: 12 tris (6 blades).
 */
function buildFrondClusterGeo(lite) {
  const pos = [], norm = [], col = [];

  const pushTri = (a, b, c, ca, cb, cc) => {
    const e1x = b[0] - a[0], e1y = b[1] - a[1], e1z = b[2] - a[2];
    const e2x = c[0] - a[0], e2y = c[1] - a[1], e2z = c[2] - a[2];
    let nx = e1y * e2z - e1z * e2y;
    let ny = e1z * e2x - e1x * e2z;
    let nz = e1x * e2y - e1y * e2x;
    const nl = Math.hypot(nx, ny, nz) || 1;
    nx /= nl; ny /= nl; nz /= nl;
    pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    norm.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
    col.push(ca.r, ca.g, ca.b, cb.r, cb.g, cb.b, cc.r, cc.g, cc.b);
  };

  /** Emit a 2-triangle arched lanceolate fern frond radiating at angle `ang`. */
  const addBlade = (ang, rMid, yMid, rTip, yTip, halfW, baseY, cBase, cMid, cTip) => {
    const ca = Math.cos(ang), sa = Math.sin(ang);
    const px = -sa, pz = ca;
    const pBase = [ca * 0.06, baseY, sa * 0.06];
    const pMidL = [ca * rMid + px * halfW, yMid, sa * rMid + pz * halfW];
    const pMidR = [ca * rMid - px * halfW, yMid, sa * rMid - pz * halfW];
    const pTip = [ca * rTip, yTip, sa * rTip];
    pushTri(pBase, pMidR, pMidL, cBase, cMid, cMid);
    pushTri(pMidL, pMidR, pTip, cMid, cMid, cTip);
  };

  const cRoot = new THREE.Color(0x0c241e);
  const cMidLow = new THREE.Color(0x18523e);
  const cTipLow = new THREE.Color(0x2c7859);
  const cMidHi = new THREE.Color(0x1f644f);
  const cTipHi = new THREE.Color(0x3f9673);
  const cMidTeal = new THREE.Color(0x1d5d59);
  const cTipTeal = new THREE.Color(0x3b8f82);

  if (lite) {
    // Lite: 3 outer fronds + 3 upper crown fronds = 12 triangles
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      addBlade(a, 0.56, 0.44, 1.02, 0.34, 0.40, 0.04, cRoot, cMidLow, cTipLow);
    }
    for (let i = 0; i < 3; i++) {
      const a = ((i + 0.5) / 3) * Math.PI * 2;
      addBlade(a, 0.38, 0.78, 0.72, 0.94, 0.32, 0.08, cRoot, cMidHi, cTipHi);
    }
  } else {
    // Desktop: 5 outer arched fronds + 4 upper crown fronds + 2 cyber-sprout center blades = 22 triangles
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + (i % 2) * 0.08;
      const alt = i % 2 === 0;
      addBlade(
        a,
        0.54, 0.46 + (alt ? 0.04 : -0.02),
        1.02, 0.32 + (alt ? 0.05 : -0.02),
        0.34, 0.03,
        cRoot, alt ? cMidLow : cMidTeal, alt ? cTipLow : cTipTeal,
      );
    }
    for (let i = 0; i < 4; i++) {
      const a = ((i + 0.5) / 4) * Math.PI * 2;
      const alt = i % 2 === 0;
      addBlade(
        a,
        0.38, 0.76 + (alt ? 0.04 : 0.0),
        0.74, 0.92 + (alt ? 0.05 : -0.03),
        0.27, 0.06,
        cRoot, alt ? cMidHi : cMidTeal, alt ? cTipHi : cTipTeal,
      );
    }
    for (let i = 0; i < 2; i++) {
      const a = i * Math.PI + 0.45;
      addBlade(a, 0.16, 0.86, 0.32, 1.04, 0.18, 0.08, cRoot, cMidHi, cTipTeal);
    }
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}

export function makeBushes(world, lite = false) {
  const bushesList = (world && world.bushes) || [];
  if (!bushesList.length) return null;

  const rnd = mulberry32(0x42555348);
  const clusters = []; // { x, y, edgeFactor }
  const bases = [];    // { x, z, sx, sz, yaw }

  for (const b of bushesList) {
    if (b.kind === 'circle') {
      const r = b.r || 60;
      bases.push({ x: b.x * S, z: b.y * S, sx: r * S * 0.96, sz: r * S * 0.96, yaw: 0 });
      const n = Math.max(4, Math.round((r * r) / 1850) + 3);
      for (let i = 0; i < n; i++) {
        const a = rnd() * Math.PI * 2;
        const radial = Math.sqrt(rnd());
        const d = radial * r * 0.78;
        clusters.push({ x: b.x + Math.cos(a) * d, y: b.y + Math.sin(a) * d, edge: radial });
      }
    } else {
      const dx = b.x2 - b.x1, dy = b.y2 - b.y1;
      const L = Math.hypot(dx, dy) || 1;
      const halfW = (b.w || 74) * 0.5;
      const ux = dx / L, uy = dy / L;
      const nx = -uy, ny = ux;

      bases.push({
        x: (b.x1 + b.x2) * 0.5 * S,
        z: (b.y1 + b.y2) * 0.5 * S,
        sx: (L * 0.5 + halfW) * S * 0.96,
        sz: halfW * S * 0.96,
        yaw: -Math.atan2(dy, dx),
      });

      const steps = Math.max(2, Math.round(L / 44));
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const endEdge = Math.abs(t * 2 - 1);
        for (let j = 0; j < 2; j++) {
          const lat = (j === 0 ? -1 : 1) * (0.18 + rnd() * 0.52);
          const off = lat * halfW;
          const jitter = (rnd() - 0.5) * 14;
          clusters.push({
            x: b.x1 + dx * t + ux * jitter + nx * off,
            y: b.y1 + dy * t + uy * jitter + ny * off,
            edge: Math.min(1, Math.max(Math.abs(lat), endEdge * 0.85)),
          });
        }
      }
    }
  }

  if (lite) {
    const kept = clusters.filter((_, i) => i % 2 === 0);
    clusters.length = 0;
    clusters.push(...kept);
  }
  if (!clusters.length) return null;

  const group = new THREE.Group();
  group.name = 'bushes';

  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const p = new THREE.Vector3();
  const s = new THREE.Vector3();
  const c = new THREE.Color();
  const UP = new THREE.Vector3(0, 1, 0);

  // Draw Call 1 (desktop): Instanced architectural office planter base curbs
  let baseIm = null;
  let baseStdMat = null;
  let baseLiteMat = null;
  if (!lite && bases.length) {
    const baseGeo = buildPlanterBaseGeo();
    baseStdMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.76,
      metalness: 0.14,
    });
    baseLiteMat = new THREE.MeshLambertMaterial({ vertexColors: true });
    baseIm = new THREE.InstancedMesh(baseGeo, baseStdMat, bases.length);
    baseIm.name = 'planter-bases';
    baseIm.castShadow = false;
    baseIm.receiveShadow = true;
    baseIm.userData._altMat = baseLiteMat;
    for (let i = 0; i < bases.length; i++) {
      const b = bases[i];
      m.compose(p.set(b.x, 0, b.z), q.setFromAxisAngle(UP, b.yaw), s.set(b.sx, 1, b.sz));
      baseIm.setMatrixAt(i, m);
    }
    baseIm.instanceMatrix.needsUpdate = true;
    baseIm.matrixAutoUpdate = false;
    baseIm.updateMatrix();
    group.add(baseIm);
  }

  // Draw Call 2 (1 on lite): Instanced multi-tier cyber-fern frond clusters with wind sway & champion parting
  const frondGeo = buildFrondClusterGeo(lite);
  const frondStdMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.70,
    metalness: 0.02,
    side: THREE.DoubleSide,
    transparent: true,
  });
  // Lite companion material: opaque MeshLambertMaterial with zero PBR/wind/Fresnel/rustle shader cost
  const frondLiteMat = new THREE.MeshLambertMaterial({
    vertexColors: true,
    side: THREE.DoubleSide,
  });

  const NR = 8;
  const uR = Array.from({ length: NR }, () => new THREE.Vector4(0, 0, 0, 0));
  const uni = { uTime: { value: 0 }, uLow: { value: lite ? 1 : 0 }, uR: { value: uR } };

  frondStdMat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = uni.uTime;
    sh.uniforms.uLow = uni.uLow;
    sh.uniforms.uR = uni.uR;
    sh.vertexShader = sh.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform float uTime;\nuniform float uLow;\nuniform vec4 uR[8];\nvarying float vOcc;\nvarying float vLocal;\nvarying float vRim;',
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float occ = 0.0;
        float loc = 0.0;
        if (uLow < 0.5) {
          float tipW = smoothstep(0.05, 0.55, position.y);
          float phase = instanceMatrix[3].x * 2.3 + instanceMatrix[3].z * 1.7;
          float draft = sin(uTime * 1.4 + phase) * 0.065;
          float flutter = sin(uTime * 3.8 + phase * 1.9 + position.x * 6.0) * 0.022;
          transformed.x += (draft + flutter) * tipW;
          transformed.z += (draft * 0.65 - flutter * 0.5) * tipW;
          for (int i = 0; i < 8; i++) {
            vec4 r = uR[i];
            vec2 away = instanceMatrix[3].xz - r.xy;
            float d = length(away);
            float w = r.z * (1.0 - smoothstep(0.22, 0.95, d));
            occ = max(occ, w);
            float rustle = sin(uTime * 20.0 + float(i) * 1.7 + instanceMatrix[3].z * 4.8) * 0.075 * w * tipW;
            transformed.x += rustle;
            transformed.z += rustle * 0.5;
            if (r.w > 0.01) {
              float part = r.w * (1.0 - smoothstep(0.20, 1.45, d));
              loc = max(loc, part);
              vec2 dir = away / max(0.001, d);
              transformed.xz += dir * part * 0.30 * smoothstep(0.02, 0.45, position.y);
              transformed.y *= (1.0 - part * 0.24);
            }
          }
        }
        vOcc = occ;
        vLocal = loc;`,
      )
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        if (uLow < 0.5) {
          float ndv = abs(dot(normalize(transformedNormal + vec3(1e-5)), normalize(-mvPosition.xyz + vec3(1e-5))));
          vRim = pow(max(0.0001, 1.0 - ndv), 2.5);
        } else {
          vRim = 0.0;
        }`,
      );

    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying float vOcc;\nvarying float vLocal;\nvarying float vRim;',
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        diffuseColor.rgb += vec3(0.06, 0.20, 0.16) * vRim * 0.45;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.10, 0.46, 0.54), min(vOcc, 1.0) * 0.44);
        diffuseColor.a *= (1.0 - min(vLocal, 1.0) * 0.56);`,
      );
  };

  const frondIm = new THREE.InstancedMesh(frondGeo, lite ? frondLiteMat : frondStdMat, clusters.length);
  frondIm.name = 'planter-fronds';
  frondIm.userData._altMat = lite ? frondStdMat : frondLiteMat;
  const yBase = lite ? 0.0 : 0.06;

  for (let i = 0; i < clusters.length; i++) {
    const cl = clusters[i];
    const rad = (0.28 + rnd() * 0.13) * (1.08 - cl.edge * 0.22);
    const height = (0.42 + rnd() * 0.14) * (1.06 - cl.edge * 0.24);
    m.compose(
      p.set(cl.x * S, yBase, cl.y * S),
      q.setFromAxisAngle(UP, rnd() * Math.PI * 2),
      s.set(rad, height, rad),
    );
    frondIm.setMatrixAt(i, m);
    // Subtle per-cluster emerald/teal tint multiplier over baked multi-tone vertex colors
    frondIm.setColorAt(i, c.setHSL(0.41 + (rnd() - 0.5) * 0.08, 0.16 + rnd() * 0.10, 0.84 + rnd() * 0.22));
  }
  frondIm.instanceMatrix.needsUpdate = true;
  if (frondIm.instanceColor) frondIm.instanceColor.needsUpdate = true;
  frondIm.castShadow = !lite;
  frondIm.receiveShadow = !lite;
  frondIm.matrixAutoUpdate = false;
  frondIm.updateMatrix();
  group.add(frondIm);

  // Zero-allocation champion rustle & local stealth parting controller
  const track = new Map(); // id -> { b, k, lw, x, z }
  let isLiteMode = !!lite;
  let curHasShadow = !lite;
  let curNoSmallShadow = !!lite;
  let rustleAccum = 0;

  const fx = {
    update(ctx, dt) {
      if (isLiteMode) {
        rustleAccum += dt;
        if (rustleAccum < 0.16) return;
        dt = rustleAccum;
        rustleAccum = 0;
      }
      const st = ctx && ctx.state;
      if (!st || !st.champions || !st.champions.forEach) return;
      const myId = ctx.localId || (typeof window !== 'undefined' && window.__three && window.__three.source && window.__three.source.localId) || null;
      let n = 0;
      const dec = Math.min(1, dt * 1.7);
      const lrate = Math.min(1, dt * 6);
      st.champions.forEach((ch, id) => {
        const cid = ch.id || id;
        let r = track.get(cid);
        if (!r) {
          r = { b: false, k: 0, lw: 0, x: 0, z: 0 };
          track.set(cid, r);
        }
        const inBush = !!ch.inBush && !ch.dead;
        if (inBush !== r.b) {
          r.b = inBush;
          r.k = 1;
        } else {
          r.k = Math.max(0, r.k - dec);
        }
        const wantLocal = (myId && cid === myId && inBush) ? 1 : 0;
        r.lw += (wantLocal - r.lw) * lrate;
        if (r.lw < 0.005) r.lw = 0;
        r.x = ch.x * S;
        r.z = ch.y * S;
        const w = Math.max(r.k, inBush ? 0.38 : 0);
        if ((w > 0.01 || r.lw > 0.01) && n < NR) {
          uR[n].set(r.x, r.z, w, r.lw);
          n++;
        }
      });
      for (; n < NR; n++) {
        if (uR[n].z !== 0 || uR[n].w !== 0) uR[n].set(0, 0, 0, 0);
      }
    },
  };

  const setLite = (lt) => {
    const isLite = !!lt;
    isLiteMode = isLite;
    uni.uLow.value = isLite ? 1 : 0;
    if (baseIm) {
      baseIm.visible = !isLite;
      baseIm.material = isLite ? baseLiteMat : baseStdMat;
      baseIm.userData._altMat = isLite ? baseStdMat : baseLiteMat;
      baseIm.castShadow = false;
      baseIm.receiveShadow = !isLite && curHasShadow;
    }
    frondIm.material = isLite ? frondLiteMat : frondStdMat;
    frondIm.userData._altMat = isLite ? frondStdMat : frondLiteMat;
    frondIm.castShadow = !isLite && !curNoSmallShadow && curHasShadow;
    frondIm.receiveShadow = !isLite && curHasShadow;
  };
  const setQuality = (s) => {
    const isLite = !!(s && s.lite);
    curHasShadow = !isLite && (!s || s.shadow !== 'off');
    curNoSmallShadow = isLite || !!(s && (s.lodMode === 'med' || s.lodMode === 'low' || s.shadow === 'low' || s.shadow === 'off'));
    setLite(isLite);
  };
  setLite(lite);

  group.userData.uni = uni;
  group.userData.fx = fx;
  group.userData.setLite = setLite;
  group.setQuality = setQuality;
  return group;
}
