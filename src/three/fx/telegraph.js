// Ground telegraphs drawn at TRUE sim radii (sim px * 0.01, sim y -> scene z).
// Cyber-IDE Tactical HUD shader modes (strictly NaN-safe):
// 0 circle windup (calibrated ring + 8 crosshair notches + expanding fill)
// 1 persistent trap/zone (rotating dashed ring + diagonal scan-hatch + inner reticle)
// 2 line/rect (beveled lane corridor + scrolling +X directional chevrons)
// 3 cone (angular sector rim + radial progress sweep)
// Meshes and materials are pooled; hard cap on live telegraphs.
// Author: Duke Nguyen (duc.nguyen@onethesis.com)
const VERT = `varying vec2 vP; void main(){ vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const FRAG = `precision highp float;
varying vec2 vP;
uniform vec3 uColor;
uniform float uProg, uAlpha, uTime, uMode, uExt, uA, uB, uLow;

float band(float d, float c, float w) {
  float sw = max(0.0005, w);
  return 1.0 - smoothstep(sw * 0.45, sw, abs(d - c));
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
  float hot = 0.0;

  if (uMode < 1.5) {
    float d = rLen / safeA;
    if (d > 1.04) discard;
    if (uMode < 0.5) {
      // Mode 0: Circle windup - calibrated outer bezel + 8 cardinal crosshair notches + expanding sweep.
      ring = band(d, 0.985, 0.048) + band(d, 0.92, 0.016) * 0.30;
      float notch8 = smoothstep(0.955, 0.992, abs(cos(ang * 4.0))) * band(d, 0.915, 0.095);
      float notch4 = smoothstep(0.975, 0.996, abs(cos(ang * 2.0))) * band(d, 0.875, 0.13);
      ring += max(notch8 * 0.72, notch4 * 0.90);
      if (uLow < 0.5) {
        ring += band(d, 0.50, 0.014) * 0.22;
      }
      float sweep = (d < prog) ? (0.10 + 0.17 * smoothstep(0.0, max(0.002, prog), d)) : 0.065;
      fill = sweep * (1.0 - d * 0.25);
      float lead = band(d, prog, 0.042) * step(0.01, prog);
      ring += lead * 0.95;
      hot = lead * 0.75;
    } else {
      // Mode 1: Persistent trap/zone - rotating dashed perimeter + scan-hatch + inner warning reticle.
      float aRot = ang + uTime * 0.42;
      float dash = smoothstep(0.40, 0.48, fract(aRot * 4.0 / 3.14159265));
      float outerSeg = band(d, 0.982, 0.052) * mix(0.28, 1.0, dash);
      float thinRim = band(d, 0.982, 0.016) * 0.45;
      ring = max(outerSeg, thinRim);
      float innerDash = smoothstep(0.42, 0.50, fract((ang - uTime * 0.55) * 3.0 / 3.14159265));
      float reticle = band(d, 0.56, 0.032) * innerDash * 0.78;
      float retTick = smoothstep(0.96, 0.995, abs(cos((ang - uTime * 0.32) * 2.0))) * band(d, 0.34, 0.09) * 0.72;
      ring += reticle + retTick;
      if (uLow < 0.5) {
        float hatch = smoothstep(0.74, 0.92, sin((p.x + p.y) * 14.0 - uTime * 2.2) * 0.5 + 0.5);
        fill = (0.075 + 0.035 * sin(uTime * 3.0 - d * 5.0) + hatch * 0.085) * smoothstep(1.01, 0.94, d);
      } else {
        fill = (0.09 + 0.03 * sin(uTime * 2.6)) * smoothstep(1.01, 0.94, d);
      }
      hot = reticle * 0.35;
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
    ring = (1.0 - smoothstep(0.0, 0.058, abs(e))) * 0.96;
    float ny = clamp(ay / safeB, 0.0, 1.0);
    float rail = band(ny, 0.82, 0.07) * 0.24 * inside;
    ring += rail;
    float chev = 0.0;
    if (uLow < 0.5) {
      float cf = fract((p.x - uTime * 1.8) * 1.9 - ny * 0.78);
      chev = smoothstep(0.74, 0.90, cf) * (1.0 - smoothstep(0.90, 0.99, cf)) * smoothstep(0.96, 0.62, ny) * inside;
    }
    float uPos = clamp(p.x / safeA, 0.0, 1.0);
    fill = ((uPos < prog ? 0.20 : 0.068) + chev * 0.34) * inside;
    float lead = band(uPos, prog, 0.034) * step(0.01, prog) * inside;
    ring += lead * 0.92;
    hot = max(lead * 0.70, chev * 0.28);
  } else {
    // Mode 3: Cone - crisp angular sector rim + radial progress sweep.
    float d = rLen / safeA;
    float absAng = abs(ang);
    if (d > 1.03 || absAng > safeB + 0.035) discard;
    float ea = (safeB - absAng) * rLen;
    float sideRim = (1.0 - smoothstep(0.0, 0.055, abs(ea))) * step(d, 1.01);
    float outerArc = band(d, 0.985, 0.048) * step(absAng, safeB + 0.01);
    ring = max(outerArc, sideRim);
    if (uLow < 0.5) {
      float ticks = smoothstep(0.92, 0.985, abs(cos(ang * 6.0))) * band(d, 0.90, 0.07) * 0.45 * step(absAng, safeB);
      ring += ticks + band(d, 0.55, 0.016) * 0.24 * step(absAng, safeB);
    }
    float inSector = step(d, 1.0) * step(absAng, safeB);
    fill = ((d < prog) ? (0.12 + 0.16 * smoothstep(0.0, max(0.002, prog), d)) : 0.068) * inSector;
    float lead = band(d, prog, 0.040) * step(0.01, prog) * inSector;
    ring += lead * 0.95;
    hot = lead * 0.72;
  }

  // Crisp imminent-detonation flash over final 15% of windup (modes 0/2/3; excludes persistent mode 1 traps).
  float isTrap = step(0.5, uMode) * (1.0 - step(1.5, uMode));
  float detZone = smoothstep(0.85, 0.99, prog) * (1.0 - isTrap);
  float detWave = detZone * (0.64 + 0.36 * sin(uTime * 46.0));
  float detMask = clamp(ring * 1.15 + fill * 1.65, 0.0, 1.0);
  ring += detWave * 0.62 * detMask;
  hot = max(hot, detWave * 0.92 * detMask);

  float alpha = clamp(fill + ring, 0.0, 1.0) * clamp(uAlpha, 0.0, 1.0);
  float glow = clamp(fill * 1.80 + ring * 2.15 + detWave * 0.45, 0.0, 2.85);
  vec3 col = uColor * glow + vec3(0.52) * clamp(hot, 0.0, 1.0);
  gl_FragColor = vec4(col, alpha);
}`;

export function createTelegraphs(THREE, scene, { cap = 28, S = 0.01 } = {}) {
  const root = new THREE.Group();
  root.name = 'fx-telegraphs';
  scene.add(root);
  const geo = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
  const free = [];
  const live = [];
  const byTid = new Map();
  let maxCap = Math.max(4, cap | 0);
  let lowMode = 0;

  function acquire() {
    const m = free.pop();
    if (m) return m;
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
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
      },
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.renderOrder = 2;
    mesh.frustumCulled = false;
    return mesh;
  }

  function kill(i) {
    const it = live[i];
    root.remove(it.mesh);
    free.push(it.mesh);
    if (it.tid !== undefined && byTid.get(it.tid) === it) byTid.delete(it.tid);
    live[i] = live[live.length - 1];
    live.pop();
  }

  function setQuality(settings) {
    if (!settings || typeof settings !== 'object') return;
    if (Number.isFinite(settings.teles) && settings.teles > 0) {
      maxCap = Math.max(4, settings.teles | 0);
    }
    const low = settings.lite === true || settings.lodMode === 'low';
    lowMode = low ? 1 : 0;
    for (let i = 0; i < live.length; i++) live[i].mesh.material.uniforms.uLow.value = lowMode;
    for (let i = 0; i < free.length; i++) free[i].material.uniforms.uLow.value = lowMode;
    while (live.length > maxCap) kill(live.length - 1);
  }

  /** x,y in SIM px. a/b/ext in scene units (a = radius or length; ext = quad half extent, >= a). delay/life in seconds. */
  function tele({ x, y, mode = 0, a = 1, b = 0.3, rot = 0, color = 0xffffff, delay = 0.5, life = 0, ext, onEnd = null, follow = null, tid }) {
    if (live.length >= maxCap) {
      onEnd && onEnd();
      return null;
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
    mesh.scale.setScalar(extVal);
    mesh.position.set(x * S, 0.04, y * S);
    mesh.rotation.y = rot;
    root.add(mesh);
    const it = { mesh, t: 0, mode, delay, life, onEnd, follow, fired: false, tid };
    live.push(it);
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
    for (let i = live.length - 1; i >= 0; i--) {
      const it = live[i];
      const u = it.mesh.material.uniforms;
      it.t += dt;
      u.uTime.value += dt;
      if (it.follow) {
        const p = it.follow();
        if (p) it.mesh.position.set(p.x * S, 0.04, p.y * S);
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
      if (!alive) kill(i);
    }
  }

  return {
    tele,
    end,
    update,
    setQuality,
    get count() { return live.length; },
    dispose() {
      while (live.length) kill(live.length - 1);
      for (const m of free) m.material.dispose();
      free.length = 0;
      geo.dispose();
      scene.remove(root);
    },
  };
}
