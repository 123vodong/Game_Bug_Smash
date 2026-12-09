// Ground telegraphs drawn at TRUE sim radii (sim px * 0.01, sim y -> scene z).
// Cyber-IDE Tactical HUD shader modes (strictly NaN-safe, NormalBlending HDR-capped,
// ally-vs-enemy + colorblind outer danger bezel, terrain-height grounded):
// 0 circle windup (calibrated ring + 8 crosshair notches + expanding fill)
// 1 persistent trap/zone (rotating dashed ring + diagonal scan-hatch + inner reticle)
// 2 line/rect (beveled lane corridor + scrolling +X directional chevrons)
// 3 cone (angular sector rim + radial progress sweep)
// Meshes and materials are pooled; persistent zones are budgeted separately from timed windups.
// Author: Duke Nguyen (duc.nguyen@onethesis.com)
import { terrainHeight } from '../world/ground.js';
import {
  isColorblindActive,
  normalizeTeamRelation,
  RELATION_ALLY,
  RELATION_ENEMY,
  RELATION_NEUTRAL,
  RELATION_SELF,
} from './vfx-kit/VfxShaders.js';

const VERT = `varying vec2 vP; void main(){ vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const FRAG = `precision highp float;
varying vec2 vP;
uniform vec3 uColor;
uniform float uProg, uAlpha, uTime, uMode, uExt, uA, uB, uLow, uRelation, uColorblind;

float band(float d, float c, float w) {
  float sw = max(0.0005, w);
  return 1.0 - smoothstep(sw * 0.45, sw, abs(d - c));
}

vec3 clampLum(vec3 col, float maxLum) {
  vec3 safe = max(col, vec3(0.0));
  float lum = dot(safe, vec3(0.2126, 0.7152, 0.0722));
  float metric = max(lum, max(safe.r, max(safe.g, safe.b)) * 0.88);
  if (metric <= maxLum) return safe;
  return safe * (maxLum / max(0.0001, metric));
}

void main() {
  vec2 p = vP * uExt;
  float safeA = max(0.0005, uA);
  float safeB = max(0.0005, uB);
  float prog = clamp(uProg, 0.0, 1.0);
  float rLen = length(p);
  float ang = (rLen > 0.0001) ? atan(p.y, p.x) : 0.0;
  float fill = 0.0;
  float ring = 0.0;
  float outerBezel = 0.0;
  float hot = 0.0;

  if (uMode < 1.5) {
    float d = rLen / safeA;
    if (d > 1.04) discard;
    if (uMode < 0.5) {
      // Mode 0: Circle windup - calibrated outer bezel + 8 cardinal crosshair notches + expanding sweep.
      outerBezel = band(d, 0.985, 0.056);
      ring = outerBezel + band(d, 0.915, 0.016) * 0.30;
      float notch8 = smoothstep(0.955, 0.992, abs(cos(ang * 4.0))) * band(d, 0.915, 0.095);
      float notch4 = smoothstep(0.975, 0.996, abs(cos(ang * 2.0))) * band(d, 0.875, 0.13);
      ring += max(notch8 * 0.72, notch4 * 0.90);
      if (uLow < 0.5) {
        ring += band(d, 0.50, 0.014) * 0.22;
      }
      float sweep = (d < prog) ? (0.16 + 0.22 * smoothstep(0.0, max(0.002, prog), d)) : 0.10;
      fill = sweep * (1.0 - d * 0.22);
      float lead = band(d, prog, 0.042) * step(0.01, prog);
      ring += lead * 0.92;
      hot = lead * 0.65;
    } else {
      // Mode 1: Persistent trap/zone - rotating dashed perimeter + scan-hatch + inner warning reticle.
      float aRot = ang + uTime * 0.42;
      float dash = smoothstep(0.40, 0.48, fract(aRot * 4.0 / 3.14159265));
      float outerSeg = band(d, 0.982, 0.058) * mix(0.32, 1.0, dash);
      float thinRim = band(d, 0.982, 0.020) * 0.55;
      outerBezel = max(outerSeg, thinRim);
      ring = outerBezel;
      float innerDash = smoothstep(0.42, 0.50, fract((ang - uTime * 0.55) * 3.0 / 3.14159265));
      float reticle = band(d, 0.56, 0.032) * innerDash * 0.72;
      float retTick = smoothstep(0.96, 0.995, abs(cos((ang - uTime * 0.32) * 2.0))) * band(d, 0.34, 0.09) * 0.65;
      ring += reticle + retTick;
      if (uLow < 0.5) {
        float hatch = smoothstep(0.74, 0.92, sin((p.x + p.y) * 14.0 - uTime * 2.2) * 0.5 + 0.5);
        fill = (0.11 + 0.04 * sin(uTime * 3.0 - d * 5.0) + hatch * 0.11) * smoothstep(1.01, 0.94, d);
      } else {
        fill = (0.12 + 0.035 * sin(uTime * 2.6)) * smoothstep(1.01, 0.94, d);
      }
      hot = reticle * 0.30;
    }
  } else if (uMode < 2.5) {
    // Mode 2: Line/rect - sharp beveled lane corridor + scrolling +X directional chevrons.
    float ay = abs(p.y);
    float bevel = min(safeA, safeB) * 0.18;
    float lx = p.x;
    float rx = safeA - p.x;
    float ty = safeB - ay;
    float e = min(min(min(lx, rx), ty), min(rx + ty - bevel, lx + ty - bevel));
    if (e < -0.045) discard;
    float inside = step(0.0, e);
    outerBezel = (1.0 - smoothstep(0.0, 0.068, abs(e))) * 0.98;
    ring = outerBezel;
    float ny = clamp(ay / safeB, 0.0, 1.0);
    float rail = band(ny, 0.82, 0.07) * 0.24 * inside;
    ring += rail;
    float chev = 0.0;
    if (uLow < 0.5) {
      float cf = fract((p.x - uTime * 1.8) * 1.9 - ny * 0.78);
      chev = smoothstep(0.74, 0.90, cf) * (1.0 - smoothstep(0.90, 0.99, cf)) * smoothstep(0.96, 0.62, ny) * inside;
    }
    float uPos = clamp(p.x / safeA, 0.0, 1.0);
    fill = ((uPos < prog ? 0.24 : 0.10) + chev * 0.30) * inside;
    float lead = band(uPos, prog, 0.034) * step(0.01, prog) * inside;
    ring += lead * 0.88;
    hot = max(lead * 0.60, chev * 0.24);
  } else {
    // Mode 3: Cone - crisp angular sector rim + radial progress sweep.
    float d = rLen / safeA;
    float absAng = abs(ang);
    if (d > 1.03 || absAng > safeB + 0.035) discard;
    float ea = (safeB - absAng) * rLen;
    float sideRim = (1.0 - smoothstep(0.0, 0.062, abs(ea))) * step(d, 1.01);
    float outerArc = band(d, 0.985, 0.056) * step(absAng, safeB + 0.01);
    outerBezel = max(outerArc, sideRim);
    ring = outerBezel;
    if (uLow < 0.5) {
      float ticks = smoothstep(0.92, 0.985, abs(cos(ang * 6.0))) * band(d, 0.90, 0.07) * 0.45 * step(absAng, safeB);
      ring += ticks + band(d, 0.55, 0.016) * 0.24 * step(absAng, safeB);
    }
    float inSector = step(d, 1.0) * step(absAng, safeB);
    fill = ((d < prog) ? (0.16 + 0.20 * smoothstep(0.0, max(0.002, prog), d)) : 0.10) * inSector;
    float lead = band(d, prog, 0.040) * step(0.01, prog) * inSector;
    ring += lead * 0.92;
    hot = lead * 0.62;
  }

  // Crisp imminent-detonation flash over final 15% of windup (modes 0/2/3; excludes persistent mode 1 traps).
  float isTrap = step(0.5, uMode) * (1.0 - step(1.5, uMode));
  float detZone = smoothstep(0.85, 0.99, prog) * (1.0 - isTrap);
  float detWave = detZone * (0.64 + 0.36 * sin(uTime * 46.0));
  float detMask = clamp(ring * 1.15 + fill * 1.45, 0.0, 1.0);
  ring += detWave * 0.52 * detMask;
  hot = max(hot, detWave * 0.72 * detMask);

  // Team-relation color-coding + colorblind support:
  //   relation < -0.5 : neutral/default (champion tint)
  //   relation == 0   : ally  (muted cyan/teal bezel, ~55% fill alpha)
  //   relation == 1   : enemy (high-contrast crimson #ff2e4c, or amber #ffaa00 in colorblind mode; champion flavor inside)
  //   relation == 2   : self  (crisp teal-mint bezel, ~72% fill alpha)
  float hasRel = step(-0.5, uRelation);
  float isAlly = hasRel * step(uRelation, 0.5);
  float isEnemy = hasRel * step(0.5, uRelation) * step(uRelation, 1.5);
  float isSelf = hasRel * step(1.5, uRelation);

  vec3 enemyBezel = mix(vec3(1.0, 0.180, 0.298), vec3(1.0, 0.667, 0.0), step(0.5, uColorblind));
  vec3 allyBezel = mix(vec3(0.157, 0.769, 0.831), vec3(0.282, 0.706, 1.0), step(0.5, uColorblind));
  vec3 selfBezel = mix(vec3(0.243, 0.941, 0.847), vec3(0.337, 0.800, 1.0), step(0.5, uColorblind));
  vec3 bezelCol = uColor;
  if (isEnemy > 0.5) bezelCol = enemyBezel;
  else if (isAlly > 0.5) bezelCol = allyBezel;
  else if (isSelf > 0.5) bezelCol = selfBezel;

  // Fill preserves champion flavor tint inside (clamped <= 0.92 luminance so overlapping AoEs never bloom white)
  vec3 fillRgb = mix(uColor, bezelCol, isEnemy * 0.22 + isAlly * 0.16) * (0.76 + 0.16 * prog);
  fillRgb = clampLum(fillRgb, 0.92);

  // Outer danger bezel / markings (clamped <= 1.35 luminance for crisp high-contrast separation)
  vec3 ringTint = mix(mix(uColor, bezelCol, hasRel * 0.65), bezelCol, clamp(outerBezel * 1.15, 0.0, 1.0));
  float ringBoost = isEnemy > 0.5 ? (1.22 + detWave * 0.18) : (isAlly > 0.5 ? 0.96 : (1.10 + detWave * 0.14));
  vec3 rimRgb = ringTint * ringBoost + vec3(0.28) * clamp(hot, 0.0, 1.0);
  rimRgb = clampLum(rimRgb, 1.35);

  // Ally telegraphs render at ~55% fill alpha so hostile threats dominate instant combat readability
  float fillAlphaScale = isAlly > 0.5 ? 0.55 : (isSelf > 0.5 ? 0.74 : (isEnemy > 0.5 ? 1.0 : 0.86));
  float ringAlphaScale = isAlly > 0.5 ? 0.76 : (isEnemy > 0.5 ? 0.98 : 0.90);

  float fillW = clamp(fill * fillAlphaScale, 0.0, 0.68);
  float ringW = clamp(ring * ringAlphaScale, 0.0, 0.98);
  float bezelMix = clamp(ringW / max(0.001, ringW + fillW * 0.70), 0.0, 1.0);
  vec3 col = mix(fillRgb, rimRgb, bezelMix);
  float alpha = clamp(max(fillW, ringW), 0.0, 0.94) * clamp(uAlpha, 0.0, 1.0);
  if (alpha < 0.005) discard;
  gl_FragColor = vec4(col, alpha);
}`;

function relationPriority(rel) {
  if (rel === RELATION_ENEMY) return 3;
  if (rel === RELATION_NEUTRAL) return 2;
  if (rel === RELATION_SELF) return 1;
  return 0; // RELATION_ALLY
}

export function createTelegraphs(THREE, scene, { cap = 28, S = 0.01, terrainHeight: heightFn = terrainHeight, world = null } = {}) {
  const root = new THREE.Group();
  root.name = 'fx-telegraphs';
  scene.add(root);
  const geo = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
  const free = [];
  const live = [];
  const deferredEnds = [];
  const byTid = new Map();
  let worldRef = world;
  let maxWindupCap = Math.max(8, cap | 0);
  let maxZoneCap = Math.max(6, Math.ceil((cap | 0) * 0.75));
  let windupCount = 0;
  let zoneCount = 0;
  let lowMode = 0;
  let cbOverride = null;
  let colorblindFlag = isColorblindActive() ? 1.0 : 0.0;

  function sampleGroundY(wx, wz, mode = 0, a = 0, rot = 0) {
    if (typeof heightFn !== 'function') return 0.04;
    const h0Raw = heightFn(wx, wz, worldRef);
    const h0 = Number.isFinite(h0Raw) ? Math.max(-0.42, h0Raw) : 0;
    if ((mode === 2 || mode === 3) && a > 0.25) {
      const ang = -rot;
      const mx = wx + Math.cos(ang) * a * 0.5;
      const mz = wz + Math.sin(ang) * a * 0.5;
      const h1Raw = heightFn(mx, mz, worldRef);
      const h1 = Number.isFinite(h1Raw) ? Math.max(-0.42, h1Raw) : 0;
      return Math.max(h0, h1) + 0.04;
    }
    return h0 + 0.04;
  }

  function refreshColorblind() {
    const next = cbOverride !== null ? (cbOverride ? 1.0 : 0.0) : (isColorblindActive() ? 1.0 : 0.0);
    if (next === colorblindFlag) return;
    colorblindFlag = next;
    for (let i = 0; i < live.length; i++) live[i].mesh.material.uniforms.uColorblind.value = colorblindFlag;
    for (let i = 0; i < free.length; i++) free[i].material.uniforms.uColorblind.value = colorblindFlag;
  }

  function scheduleDeferredEnd(delayLeft, onEnd) {
    if (typeof onEnd !== 'function') return;
    if (deferredEnds.length >= 32) return;
    deferredEnds.push({ left: Math.max(0.01, Number.isFinite(delayLeft) ? delayLeft : 0.01), onEnd });
  }

  function acquire() {
    const m = free.pop();
    if (m) return m;
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
      toneMapped: false,
      vertexShader: VERT,
      fragmentShader: FRAG,
      uniforms: {
        uColor: { value: new THREE.Color() },
        uProg: { value: 0 },
        uAlpha: { value: 1 },
        uTime: { value: 0 },
        uMode: { value: 0 },
        uExt: { value: 1 },
        uA: { value: 1 },
        uB: { value: 0.3 },
        uLow: { value: lowMode },
        uRelation: { value: RELATION_NEUTRAL },
        uColorblind: { value: colorblindFlag },
      },
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.renderOrder = 2;
    mesh.frustumCulled = false;
    return mesh;
  }

  function kill(i, preservePendingEnd = false) {
    const it = live[i];
    if (preservePendingEnd && it.mode !== 1 && !it.fired && typeof it.onEnd === 'function') {
      const rem = it.delay - it.t;
      if (rem > 0.005) {
        scheduleDeferredEnd(rem, it.onEnd);
      }
      it.fired = true;
    }
    if (it.mode === 1) zoneCount = Math.max(0, zoneCount - 1);
    else windupCount = Math.max(0, windupCount - 1);
    root.remove(it.mesh);
    free.push(it.mesh);
    if (it.tid !== undefined && byTid.get(it.tid) === it) byTid.delete(it.tid);
    live[i] = live[live.length - 1];
    live.pop();
  }

  function findEvictableIndex(wantZone, incomingPrio) {
    let bestIdx = -1;
    let bestPrio = incomingPrio + 1;
    let bestAge = -1;
    for (let i = 0; i < live.length; i++) {
      const it = live[i];
      const isZone = it.mode === 1;
      if (isZone !== wantZone) continue;
      if (it.prio > incomingPrio) continue;
      const ageScore = isZone
        ? (it.life > 0 ? it.t / it.life : it.t)
        : (it.t / Math.max(0.05, it.delay));
      if (bestIdx < 0 || it.prio < bestPrio || (it.prio === bestPrio && ageScore > bestAge)) {
        bestIdx = i;
        bestPrio = it.prio;
        bestAge = ageScore;
      }
    }
    return bestIdx;
  }

  function setQuality(settings) {
    if (!settings || typeof settings !== 'object') return;
    if (Number.isFinite(settings.teles) && settings.teles > 0) {
      const base = Math.max(6, settings.teles | 0);
      maxWindupCap = Math.max(8, base);
      maxZoneCap = Math.max(6, Math.ceil(base * 0.75));
    }
    const low = settings.lite === true || settings.lodMode === 'low';
    lowMode = low ? 1 : 0;
    for (let i = 0; i < live.length; i++) live[i].mesh.material.uniforms.uLow.value = lowMode;
    for (let i = 0; i < free.length; i++) free[i].material.uniforms.uLow.value = lowMode;
    while (zoneCount > maxZoneCap) {
      const idx = findEvictableIndex(true, 3);
      if (idx < 0) break;
      kill(idx, false);
    }
    while (windupCount > maxWindupCap) {
      const idx = findEvictableIndex(false, 3);
      if (idx < 0) break;
      kill(idx, true);
    }
  }

  /** x,y in SIM px. a/b/ext in scene units (a = radius or length; ext = quad half extent, >= a). delay/life in seconds.
   * Optional relation / teamRelation: 'ally'|'enemy'|'self' or 0/1/2 (defaults to neutral). */
  function tele({ x, y, mode = 0, a = 1, b = 0.3, rot = 0, color = 0xffffff, delay = 0.5, life = 0, ext, onEnd = null, follow = null, tid, relation, teamRelation }) {
    refreshColorblind();
    const isZone = mode === 1;
    const rel = normalizeTeamRelation(teamRelation !== undefined ? teamRelation : relation);
    const prio = relationPriority(rel);

    if (isZone) {
      if (zoneCount >= maxZoneCap) {
        const victim = findEvictableIndex(true, prio);
        if (victim >= 0) {
          kill(victim, false);
        } else {
          return null;
        }
      }
    } else if (windupCount >= maxWindupCap) {
      // Evict lowest-priority (ally/self) oldest windup first; never drop a hostile warning for an ally
      // and NEVER execute onEnd() prematurely at t = 0.
      const victim = findEvictableIndex(false, prio);
      if (victim >= 0) {
        kill(victim, true);
      } else {
        scheduleDeferredEnd(delay, onEnd);
        return null;
      }
    }

    const mesh = acquire();
    const u = mesh.material.uniforms;
    const safeA = Number.isFinite(a) ? Math.max(0.001, a) : 1;
    const safeB = Number.isFinite(b) ? Math.max(0.001, b) : 0.3;
    const extVal = Number.isFinite(ext) ? Math.max(0.001, ext) : Math.max(safeA, safeB) * 1.1;
    u.uColor.value.set(color);
    u.uProg.value = 0;
    u.uAlpha.value = 1;
    u.uTime.value = 0;
    u.uMode.value = mode;
    u.uExt.value = extVal;
    u.uA.value = safeA;
    u.uB.value = safeB;
    u.uLow.value = lowMode;
    u.uRelation.value = rel;
    u.uColorblind.value = colorblindFlag;
    mesh.scale.setScalar(extVal);
    const wx = x * S;
    const wz = y * S;
    const wy = sampleGroundY(wx, wz, mode, safeA, rot);
    mesh.position.set(wx, wy, wz);
    mesh.rotation.y = rot;
    root.add(mesh);
    const it = { mesh, t: 0, mode, a: safeA, rot, delay, life, onEnd, follow, fired: false, tid, rel, prio };
    live.push(it);
    if (isZone) zoneCount += 1;
    else windupCount += 1;
    if (tid !== undefined) byTid.set(tid, it);
    return it;
  }

  function end(tid) {
    const it = byTid.get(tid);
    if (it) {
      it.life = 0.0001;
      it.t = Math.max(it.t, 0.0001);
      it.ending = true;
    }
  }

  function update(dt) {
    refreshColorblind();
    for (let i = deferredEnds.length - 1; i >= 0; i--) {
      const d = deferredEnds[i];
      d.left -= dt;
      if (d.left <= 0) {
        deferredEnds[i] = deferredEnds[deferredEnds.length - 1];
        deferredEnds.pop();
        try { d.onEnd(); } catch (e) { console.warn('[fx] telegraph deferred onEnd', e); }
      }
    }
    for (let i = live.length - 1; i >= 0; i--) {
      const it = live[i];
      const u = it.mesh.material.uniforms;
      it.t += dt;
      u.uTime.value += dt;
      if (it.follow) {
        const p = it.follow();
        if (p) {
          const fx = p.x * S;
          const fz = p.y * S;
          it.mesh.position.set(fx, sampleGroundY(fx, fz, it.mode, it.a, it.rot), fz);
        }
      }
      let alive = true;
      if (it.mode === 1) {
        const f = it.life > 0 ? it.t / it.life : 0;
        u.uAlpha.value = Math.min(1, it.t * 5) * (1 - Math.max(0, (f - 0.85) / 0.15));
        alive = it.life <= 0 || it.t < it.life;
        if (it.ending) alive = false;
      } else {
        u.uProg.value = Math.min(1, it.t / Math.max(0.01, it.delay));
        if (it.t >= it.delay) {
          const f = (it.t - it.delay) / 0.25;
          u.uAlpha.value = Math.max(0, 1 - f);
          if (!it.fired) {
            it.fired = true;
            try { it.onEnd && it.onEnd(); } catch (e) { console.warn('[fx] telegraph onEnd', e); }
          }
          alive = f < 1;
        }
      }
      if (!alive) kill(i, false);
    }
  }

  return {
    tele,
    end,
    update,
    setQuality,
    setWorld(w) { worldRef = w || null; },
    setColorblind(flag) {
      cbOverride = flag === null || flag === undefined ? null : !!flag;
      refreshColorblind();
    },
    get count() { return live.length; },
    get windupCount() { return windupCount; },
    get zoneCount() { return zoneCount; },
    dispose() {
      deferredEnds.length = 0;
      while (live.length) kill(live.length - 1, false);
      for (const m of free) m.material.dispose();
      free.length = 0;
      geo.dispose();
      scene.remove(root);
    },
  };
}
