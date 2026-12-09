// world/codewalls.js - framed brushed-metal IDE glass wall displays with syntax-highlighted
// programmer snippets, subtle LCD scanlines, diagonal glass sheen, and sub-bloom luminance lock.
// Author: Duke Nguyen (duc.nguyen@onethesis.com)
import * as THREE from 'three';
import { S } from './ground.js';
import { injectWorldFogOfWar } from './vision.js';

const KW = '#569cd6', FN = '#dcdcaa', ST = '#ce9178', NU = '#b5cea8', CM = '#6a9955', TY = '#4ec9b0', CT = '#c586c0', DF = '#d4d4d4';
const SNIPS = [
  [[['// what could go wrong?', CM]], [['deploy', FN], ['(', DF], ["'friday'", ST], [');', DF]], [['  return ', KW], ['panic();', FN]]],
  [[['while ', CT], ['(bugs > ', DF], ['0', NU], [') {', DF]], [['  smash(); ', FN], ['fix();', FN]], [['} ', DF], ['// never ends', CM]]],
  [[['import ', CT], ['RubberDuck ', TY], ['from ', CT], ["'debug'", ST], [';', DF]], [['// works on my machine', CM]], [['await ', KW], ['RubberDuck.', TY], ['explain', FN], ['(bug);', DF]]],
  [[['throw ', KW], ['new ', KW], ['NullPointerException', TY], ['(', DF]], [['  ', DF], ["'line 42: undefined'", ST]], [['); ', DF], ['// TODO: fix prod', CM]]],
  [[['const ', KW], ['ANSWER = ', DF], ['42', NU], [';', DF]], [['git ', FN], ['blame --all src/', DF]], [['// blame: intern (2019)', CM]]],
  [[['if ', CT], ['(Date.now() > ', DF], ['2**31', NU], [')', DF]], [['  throw ', KW], ['Error', TY], ["('Y2K38')", ST]], [['// 2038-01-19', CM]]],
  [[['catch ', CT], ['(e) {', DF]], [['  /* ignore */', CM]], [['} ', DF], ['// shipped to prod', CM]]],
  [[['0xDEAD_BEEF ', NU], ['// heap ok', CM]], [['01001010 11010011 00101101', CM]], [['[OK] ', TY], ['0 bugs... wait 99', ST]]],
];

const CW = 512, CH = 128, COLS = 2, ROWS = 4;

/** Bake a crisp 1024x512 VS Code Dark+ syntax-highlighted atlas (fresh per world build for clean disposal). */
function buildCodeAtlas(lite) {
  const cv = document.createElement('canvas');
  cv.width = CW * COLS;
  cv.height = CH * ROWS;
  const g = cv.getContext('2d');
  g.textBaseline = 'top';

  SNIPS.forEach((lines, i) => {
    const x0 = (i % COLS) * CW;
    const y0 = Math.floor(i / COLS) * CH;

    // Dark translucent-look IDE glass backdrop with subtle vertical depth gradient
    const bg = g.createLinearGradient(x0, y0, x0, y0 + CH);
    bg.addColorStop(0, '#141923');
    bg.addColorStop(1, '#0e131b');
    g.fillStyle = bg;
    g.fillRect(x0, y0, CW, CH);

    // Subtle editor gutter column
    g.fillStyle = '#181f2b';
    g.fillRect(x0, y0 + 14, 28, CH - 14);
    g.fillStyle = '#3c4a60';
    g.font = 'bold 16px monospace';
    g.fillText('1', x0 + 9, y0 + 24);
    g.fillText('2', x0 + 9, y0 + 56);
    g.fillText('3', x0 + 9, y0 + 88);

    // Window titlebar + status dots
    g.fillStyle = '#202838';
    g.fillRect(x0, y0, CW, 14);
    g.fillStyle = '#c75252'; g.fillRect(x0 + 8, y0 + 4, 6, 6);
    g.fillStyle = '#cca939'; g.fillRect(x0 + 19, y0 + 4, 6, 6);
    g.fillStyle = '#5eb862'; g.fillRect(x0 + 30, y0 + 4, 6, 6);
    g.fillStyle = '#5d6e87';
    g.font = 'bold 10px monospace';
    g.fillText('prod-hotfix.js', x0 + 46, y0 + 2);

    // Syntax-highlighted code lines
    g.font = 'bold 26px monospace';
    lines.forEach((ln, r) => {
      let x = x0 + 36;
      for (const [tok, col] of ln) {
        g.fillStyle = col;
        g.fillText(tok, x, y0 + 21 + r * 33);
        x += g.measureText(tok).width;
      }
    });

    // Recessed bezel border (stronger on lite when 3D bezel mesh is omitted)
    g.strokeStyle = lite ? '#5a6b7d' : '#2a374a';
    g.lineWidth = lite ? 6 : 3;
    g.strokeRect(x0 + (lite ? 3 : 1.5), y0 + (lite ? 3 : 1.5), CW - (lite ? 6 : 3), CH - (lite ? 6 : 3));
  });

  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.anisotropy = lite ? 1 : 4;
  return t;
}

const hash = (a, b) => {
  let h = (Math.imul((a * 73856093) | 0, 1) ^ Math.imul((b * 19349663) | 0, 1)) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 0x5bd1e995) >>> 0;
  return h ^ (h >>> 15);
};

/**
 * Push a single outward-facing display panel (glass screen quad + optional 3D brushed-metal bezel).
 * Basis: center (cx, cy, cz), outward face normal N=(nx, ny, nz), viewer-right R=(rx, ry, rz),
 * screen-up U=(ux, uy, uz) satisfying R x U = +N so text is never mirrored.
 */
function emitDisplayPanel(scr, bez, cx, cy, cz, rx, ry, rz, ux, uy, uz, nx, ny, nz, width, height, tiles, cellU0, cellV0, addBezel) {
  const hw = width * 0.5;
  const hh = height * 0.5;
  const eps = 0.004;

  // Screen glass quad(s) sit slightly proud of the bezel backing.
  // Subdivide tiled panels into per-tile quads with direct atlas UVs so MeshBasicMaterial
  // renders crisp snippets on lite mode with zero fragment shader cost.
  const sx = cx + nx * eps, sy = cy + ny * eps, sz = cz + nz * eps;
  const cu = 1 / COLS, cv = 1 / ROWS;
  const uMin = cellU0 + 0.015 * cu;
  const uMax = cellU0 + 0.985 * cu;
  const vMin = cellV0 + 0.015 * cv;
  const vMax = cellV0 + 0.985 * cv;
  const tileCount = Math.max(1, tiles | 0);
  const tileW = width / tileCount;
  const tileHw = tileW * 0.5;

  for (let t = 0; t < tileCount; t++) {
    const offR = (t + 0.5) * tileW - hw;
    const tx = sx + rx * offR, ty = sy + ry * offR, tz = sz + rz * offR;
    const p0x = tx - rx * tileHw - ux * hh, p0y = ty - ry * tileHw - uy * hh, p0z = tz - rz * tileHw - uz * hh;
    const p1x = tx + rx * tileHw - ux * hh, p1y = ty + ry * tileHw - uy * hh, p1z = tz + rz * tileHw - uz * hh;
    const p2x = tx + rx * tileHw + ux * hh, p2y = ty + ry * tileHw + uy * hh, p2z = tz + rz * tileHw + uz * hh;
    const p3x = tx - rx * tileHw + ux * hh, p3y = ty - ry * tileHw + uy * hh, p3z = tz - rz * tileHw + uz * hh;

    scr.pos.push(
      p0x, p0y, p0z,  p1x, p1y, p1z,  p2x, p2y, p2z,
      p0x, p0y, p0z,  p2x, p2y, p2z,  p3x, p3y, p3z,
    );
    scr.uv.push(
      uMin, vMin,  uMax, vMin,  uMax, vMax,
      uMin, vMin,  uMax, vMax,  uMin, vMax,
    );
    scr.localUv.push(
      0, 0,  1, 0,  1, 1,
      0, 0,  1, 1,  0, 1,
    );
  }

  if (!addBezel) return;

  // Compact 3D brushed-metal monitor chassis: recessed backing frame + top/bottom/left/right angled lips (10 tris)
  const pad = 0.024;
  const depth = 0.032;
  const ow = hw + pad, oh = hh + pad;
  const bx = cx - nx * depth, by = cy - ny * depth, bz = cz - nz * depth;

  const emitQuad = (ax, ay, az, bxx, byy, bzz, cxx, cyy, czz, dxx, dyy, dzz, fnx, fny, fnz, cr, cg, cb) => {
    bez.pos.push(
      ax, ay, az,  bxx, byy, bzz,  cxx, cyy, czz,
      ax, ay, az,  cxx, cyy, czz,  dxx, dyy, dzz,
    );
    for (let k = 0; k < 6; k++) {
      bez.norm.push(fnx, fny, fnz);
      bez.col.push(cr, cg, cb);
    }
  };

  // Front outer corners (f0..f3) and back chassis corners (b0..b3)
  const f0x = cx - rx * ow - ux * oh, f0y = cy - ry * ow - uy * oh, f0z = cz - rz * ow - uz * oh;
  const f1x = cx + rx * ow - ux * oh, f1y = cy + ry * ow - uy * oh, f1z = cz + rz * ow - uz * oh;
  const f2x = cx + rx * ow + ux * oh, f2y = cy + ry * ow + uy * oh, f2z = cz + rz * ow + uz * oh;
  const f3x = cx - rx * ow + ux * oh, f3y = cy - ry * ow + uy * oh, f3z = cz - rz * ow + uz * oh;

  const b0x = bx - rx * ow - ux * oh, b0y = by - ry * ow - uy * oh, b0z = bz - rz * ow - uz * oh;
  const b1x = bx + rx * ow - ux * oh, b1y = by + ry * ow - uy * oh, b1z = bz + rz * ow - uz * oh;
  const b2x = bx + rx * ow + ux * oh, b2y = by + ry * ow + uy * oh, b2z = bz + rz * ow + uz * oh;
  const b3x = bx - rx * ow + ux * oh, b3y = by - ry * ow + uy * oh, b3z = bz - rz * ow + uz * oh;

  // Front face bezel backdrop (sits behind screen glass by eps)
  emitQuad(f0x, f0y, f0z, f1x, f1y, f1z, f2x, f2y, f2z, f3x, f3y, f3z, nx, ny, nz, 0.34, 0.40, 0.48);
  // Top bezel bevel edge (brighter brushed metal catching sun)
  emitQuad(f3x, f3y, f3z, f2x, f2y, f2z, b2x, b2y, b2z, b3x, b3y, b3z, ux, uy, uz, 0.58, 0.65, 0.74);
  // Bottom bezel edge (darker underside)
  emitQuad(b0x, b0y, b0z, b1x, b1y, b1z, f1x, f1y, f1z, f0x, f0y, f0z, -ux, -uy, -uz, 0.22, 0.27, 0.33);
  // Right bezel edge
  emitQuad(f1x, f1y, f1z, b1x, b1y, b1z, b2x, b2y, b2z, f2x, f2y, f2z, rx, ry, rz, 0.42, 0.49, 0.57);
  // Left bezel edge
  emitQuad(b0x, b0y, b0z, f0x, f0y, f0z, f3x, f3y, f3z, b3x, b3y, b3z, -rx, -ry, -rz, 0.42, 0.49, 0.57);
}

/** Build framed IDE glass code-wall displays across world.walls. Returns Group/Mesh (1-2 draw calls) or null. */
export function makeCodeWalls(world, lite = false, visionUniforms = null) {
  const scr = { pos: [], uv: [], localUv: [] };
  const bez = { pos: [], norm: [], col: [] };
  const addBezel = !lite;

  // Tilt panels gently upward (~8 deg) so the 55-deg isometric camera reads IDE text crisply
  const TILT = 0.14;
  const cosT = Math.cos(TILT), sinT = Math.sin(TILT);

  const pickCell = (cx, cz, salt) => {
    const ci = hash(Math.round(cx * 100) + salt, Math.round(cz * 100)) % SNIPS.length;
    return {
      u0: (ci % COLS) / COLS,
      v0: 1 - (Math.floor(ci / COLS) + 1) / ROWS,
    };
  };

  /** Mount an angled display on a vertical wall face with outward normal (nx, nz). */
  const addWallFace = (mx, mz, nx, nz, width, height, yMid, offOut, salt) => {
    // Right = Up x N = (nz, 0, -nx), UpTilted = (-nx*sinT, cosT, -nz*sinT), FaceN = (nx*cosT, sinT, nz*cosT)
    const rx = nz, ry = 0, rz = -nx;
    const ux = -nx * sinT, uy = cosT, uz = -nz * sinT;
    const fnx = nx * cosT, fny = sinT, fnz = nz * cosT;
    const tiles = Math.max(1, Math.round(width / (height * (CW / CH))));
    const c = pickCell(mx, mz, salt);
    emitDisplayPanel(
      scr, bez,
      mx + nx * offOut, yMid, mz + nz * offOut,
      rx, ry, rz, ux, uy, uz, fnx, fny, fnz,
      width, height, tiles, c.u0, c.v0, addBezel,
    );
  };

  /** Mount a flush horizontal display on top of thick seg/rect walls (never mirrored for north-facing camera). */
  const addTopFace = (cx, cz, dx, dz, len, hw, y, salt) => {
    if (dx < -1e-6 || (Math.abs(dx) <= 1e-6 && dz < 0)) { dx = -dx; dz = -dz; }
    const width = Math.max(0.35, len - 0.12);
    const height = hw * 2;
    const tiles = Math.max(1, Math.round(width / (height * (CW / CH))));
    const c = pickCell(cx, cz, salt + 7);
    // R = (dx, 0, dz), U = (dz, 0, -dx) -> R x U = (0, +1, 0)
    emitDisplayPanel(
      scr, bez,
      cx, y, cz,
      dx, 0, dz, dz, 0, -dx, 0, 1, 0,
      width, height, tiles, c.u0, c.v0, false,
    );
  };

  const is5v5 = !world || world.id === '5v5';
  const HT = { partition: 0.90, cubicles: 0.82, glass: 0.96, shelf: 0.86 };
  const STORY_HT = { partition: 0.66, cubicles: 0.58, glass: 0.62, shelf: 0.54 };
  let id = 0;

  for (const w of (world && world.walls) || []) {
    if (w.look === 'shelf' || w.look === 'plant' || w.look === 'cooler' || w.look === 'pillar') continue;
    const h = (is5v5 ? HT[w.look] : STORY_HT[w.look]) || 0;
    if (!h) continue;

    if (w.kind === 'poly') {
      if (w.baseWall) continue;
      const pts = w.pts;
      if (!pts || pts.length < 3) continue;
      let area2 = 0;
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i], b = pts[(i + 1) % pts.length];
        area2 += a[0] * b[1] - b[0] * a[1];
      }
      const ccw = area2 >= 0 ? 1 : -1;
      for (let i = 0; i < pts.length; i++) {
        if (i % 3 !== 1) continue;
        const a = pts[i], b = pts[(i + 1) % pts.length];
        const dx = (b[0] - a[0]) * S, dz = (b[1] - a[1]) * S;
        const L = Math.hypot(dx, dz);
        if (L < 0.82) continue;
        const ux = dx / L, uz = dz / L;
        const nx = uz * ccw, nz = -ux * ccw;
        const mx = (a[0] + b[0]) * 0.5 * S, mz = (a[1] + b[1]) * 0.5 * S;
        const width = Math.min(1.65, Math.max(0.74, L * 0.78));
        const qh = 0.34;
        // Tier 2 wall face sits at inset -0.042; mount bezel cleanly proud at +0.008 (within <= 0.08 envelope)
        addWallFace(mx, mz, nx, nz, width, qh, 0.48, 0.008, id++);
      }
      continue;
    }

    if (w.kind === 'seg') {
      const dx = (w.x2 - w.x1) * S, dz = (w.y2 - w.y1) * S, L = Math.hypot(dx, dz);
      const th = (w.w || 30) * S;
      const len = L + th;
      if (len < 0.9 || L < 1e-4) continue;
      const ux = dx / L, uz = dz / L;
      const mx = (w.x1 + w.x2) * 0.5 * S, mz = (w.y1 + w.y2) * 0.5 * S;
      const qh = Math.min(0.36, h * 0.48);
      const off = th * 0.5 + 0.018;
      if (th > 0.14 && w.look !== 'glass') addTopFace(mx, mz, ux, uz, len, Math.min(th * 0.36, 0.18), h + 0.008, id);
      if (w.look !== 'glass') {
        addWallFace(mx, mz, -uz, ux, len - 0.14, qh, h * 0.52, off, id);
        addWallFace(mx, mz, uz, -ux, len - 0.14, qh, h * 0.52, off, id + 13);
      }
      id++;
    } else if (w.kind === 'rect') {
      const cx = (w.x + w.w * 0.5) * S, cz = (w.y + w.h * 0.5) * S;
      const ww = w.w * S, hh = w.h * S;
      const qh = Math.min(0.36, h * 0.48);
      if (ww >= hh && ww > 0.9) {
        addWallFace(cx, cz, 0, 1, ww - 0.14, qh, h * 0.52, hh * 0.5 + 0.018, id);
        addWallFace(cx, cz, 0, -1, ww - 0.14, qh, h * 0.52, hh * 0.5 + 0.018, id + 13);
      } else if (hh > 0.9) {
        addWallFace(cx, cz, 1, 0, hh - 0.14, qh, h * 0.52, ww * 0.5 + 0.018, id);
        addWallFace(cx, cz, -1, 0, hh - 0.14, qh, h * 0.52, ww * 0.5 + 0.018, id + 13);
      }
      id++;
    }
  }

  if (!scr.pos.length) return null;

  const group = new THREE.Group();
  group.name = 'codewalls';

  // Draw Call 1: Crisp dark-IDE glass code screens (sub-bloom clamped <= 0.78 linear)
  const scrGeo = new THREE.BufferGeometry();
  scrGeo.setAttribute('position', new THREE.Float32BufferAttribute(scr.pos, 3));
  scrGeo.setAttribute('uv', new THREE.Float32BufferAttribute(scr.uv, 2));
  scrGeo.setAttribute('aLocalUv', new THREE.Float32BufferAttribute(scr.localUv, 2));

  const atlasTex = buildCodeAtlas(lite);
  const fallbackFowTex = visionUniforms ? null : (() => {
    const t = new THREE.DataTexture(new Uint8Array([255, 255, 0, 255]), 1, 1, THREE.RGBAFormat, THREE.UnsignedByteType);
    t.colorSpace = THREE.NoColorSpace;
    t.needsUpdate = true;
    return t;
  })();
  const W = ((world && world.w) || 6000) * S;
  const H = ((world && world.h) || 6000) * S;
  const uni = {
    map: { value: atlasTex },
    uTime: { value: 0 },
    tVision: visionUniforms ? visionUniforms.tVision : { value: fallbackFowTex },
    uVisionOn: visionUniforms ? visionUniforms.uVisionOn : { value: 0.0 },
    uVisionTint: visionUniforms ? visionUniforms.uVisionTint : { value: new THREE.Color(0x091622) },
    uFowWorld: (visionUniforms && visionUniforms.uWorld) ? visionUniforms.uWorld : { value: new THREE.Vector2(W, H) },
  };
  const scrStdMat = new THREE.ShaderMaterial({
    uniforms: uni,
    toneMapped: true,
    vertexShader: `
      attribute vec2 aLocalUv;
      varying vec2 vUv;
      varying vec2 vLocalUv;
      varying vec3 vWPos;
      void main() {
        vUv = uv;
        vLocalUv = aLocalUv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      precision highp float;
      uniform sampler2D map;
      uniform float uTime;
      uniform sampler2D tVision;
      uniform float uVisionOn;
      uniform vec3 uVisionTint;
      uniform vec2 uFowWorld;
      varying vec2 vUv;
      varying vec2 vLocalUv;
      varying vec3 vWPos;
      void main() {
        vec2 f = vLocalUv;
        vec3 col = texture2D(map, vUv).rgb;
        // Subtle LCD scanlines & dark IDE glass diagonal specular sheen
        float scan = 0.94 + 0.06 * sin(f.y * 180.0 + uTime * 2.0);
        float diag = smoothstep(0.18, 0.24, abs(f.x * 0.75 + f.y * 0.55 - 0.62));
        float sheen = (1.0 - diag) * 0.055;
        vec2 vigUv = f * 2.0 - 1.0;
        float vig = clamp(1.0 - dot(vigUv * vec2(0.45, 0.55), vigUv * vec2(0.45, 0.55)), 0.72, 1.0);
        col = col * scan * vig + vec3(0.14, 0.22, 0.30) * sheen;
        // Strict selective-bloom ceiling (< 0.85 linear) so text stays razor-sharp
        col = min(col * 0.84, vec3(0.76));
        // Fog of War dimming so emissive IDE screens dim cleanly inside fogged jungle
        vec2 fowUv = clamp(vWPos.xz / max(uFowWorld, vec2(0.0001)), vec2(0.0), vec2(1.0));
        float fowOn = clamp(uVisionOn, 0.0, 1.0);
        float fowVis = mix(1.0, clamp(texture2D(tVision, fowUv).r, 0.0, 1.0), fowOn);
        float fowClear = smoothstep(0.06, 0.92, fowVis);
        col = mix(col * 0.20 + uVisionTint * 0.14, col, fowClear);
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  scrStdMat.userData.uniforms = uni;

  // Lite mode uses pure MeshBasicMaterial (1 draw call total, zero custom fragment shader cost)
  const scrLiteMat = new THREE.MeshBasicMaterial({
    map: atlasTex,
    color: 0xbcbcbc,
    toneMapped: true,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  injectWorldFogOfWar(scrLiteMat, visionUniforms, { mode: 'emissive', dimMin: 0.20 });

  const scrMesh = new THREE.Mesh(scrGeo, lite ? scrLiteMat : scrStdMat);
  scrMesh.name = 'code-screen';
  scrMesh.castShadow = false;
  scrMesh.receiveShadow = false;
  scrMesh.frustumCulled = false;
  scrMesh.matrixAutoUpdate = false;
  scrMesh.updateMatrix();
  scrMesh.userData._altMaterials = [scrStdMat, scrLiteMat];
  group.add(scrMesh);

  // Draw Call 2 (desktop): Angled brushed-metal monitor bezels
  let bezMesh = null;
  let bezStdMat = null;
  let bezLiteMat = null;
  if (addBezel && bez.pos.length) {
    const bezGeo = new THREE.BufferGeometry();
    bezGeo.setAttribute('position', new THREE.Float32BufferAttribute(bez.pos, 3));
    bezGeo.setAttribute('normal', new THREE.Float32BufferAttribute(bez.norm, 3));
    bezGeo.setAttribute('color', new THREE.Float32BufferAttribute(bez.col, 3));
    bezStdMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.36,
      metalness: 0.72,
    });
    bezLiteMat = new THREE.MeshLambertMaterial({ vertexColors: true });
    injectWorldFogOfWar(bezStdMat, visionUniforms);
    injectWorldFogOfWar(bezLiteMat, visionUniforms);
    bezMesh = new THREE.Mesh(bezGeo, bezStdMat);
    bezMesh.name = 'code-bezel';
    bezMesh.castShadow = false;
    bezMesh.receiveShadow = true;
    bezMesh.frustumCulled = false;
    bezMesh.matrixAutoUpdate = false;
    bezMesh.updateMatrix();
    bezMesh.userData._altMaterials = [bezStdMat, bezLiteMat];
    group.add(bezMesh);
  }

  let curHasShadow = !lite;
  const setLite = (lt) => {
    const isLite = !!lt;
    scrMesh.material = isLite ? scrLiteMat : scrStdMat;
    if (bezMesh) {
      bezMesh.visible = !isLite;
      bezMesh.material = isLite ? bezLiteMat : bezStdMat;
      bezMesh.castShadow = false;
      bezMesh.receiveShadow = !isLite && curHasShadow;
    }
  };
  const setQuality = (s) => {
    const isLite = !!(s && s.lite);
    curHasShadow = !isLite && (!s || s.shadow !== 'off');
    setLite(isLite);
  };
  setLite(lite);

  group.userData.uni = uni;
  group.userData.setLite = setLite;
  group.setQuality = setQuality;
  return group;
}
