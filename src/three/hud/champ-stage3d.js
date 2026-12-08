// src/three/hud/champ-stage3d.js — Interactive Three.js r160 3D Champion Turntable Pedestal stage
// for Champion Select. Loads and renders real ChampView models with studio lighting and holographic pedestal.
// Author: Duke Nguyen <duc.nguyen@onethesis.com>

import * as THREE from 'three';
import { CHAMPIONS } from '../../../shared/moba/champions.js';
import { ChampView, loadChampionModels } from '../units/champions.js';
import { loadSkillModels } from '../assets/skill-assets.js';

const BG_HEX = 0x060b12;
const CYAN_HEX = 0x0ac8b9;
const GOLD_HEX = 0xf0d58a;
const HERO_Y = 0.08;
const DEFAULT_HERO_SCALE = 1.25;
const AUTO_ROTATE_RAD_S = 0.22;
const RESUME_DRIFT_DELAY_S = 2.5;
const SWAP_ANIM_S = 0.28;
const LOCK_ANIM_S = 0.8;
const POSE_SLOTS = ['q', 'w', 'e', 'r'];
const GLYPH_TOKENS = ['{ }', '</>', '0x', ';'];

const NOOP_CONTROLLER = Object.freeze({
  setChampion() {},
  setHat() {},
  triggerPose() {},
  triggerLock() {},
  resize() {},
  dispose() {},
});

// Module-level cached model bundle so reopening select or switching tabs is instantaneous.
let _sharedModelsPromise = null;
function loadStageModels() {
  if (!_sharedModelsPromise) {
    _sharedModelsPromise = Promise.all([
      loadChampionModels(),
      loadSkillModels().catch((err) => {
        console.warn('[champ-stage3d] skill models fallback', err);
        return null;
      }),
    ])
      .then(([base, presentation]) => (presentation ? { ...base, presentation } : base))
      .catch((err) => {
        _sharedModelsPromise = null;
        throw err;
      });
  }
  return _sharedModelsPromise;
}

function createGlyphTexture(text) {
  const cv = document.createElement('canvas');
  cv.width = 64;
  cv.height = 64;
  const g = cv.getContext('2d');
  if (g) {
    g.clearRect(0, 0, 64, 64);
    g.font = '700 28px Consolas, "Courier New", monospace';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.shadowColor = 'rgba(255,255,255,0.65)';
    g.shadowBlur = 8;
    g.fillStyle = '#ffffff';
    g.fillText(text, 32, 33);
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function easeOutBack(t) {
  const c1 = 1.45;
  const c3 = c1 + 1;
  const x = t - 1;
  return 1 + c3 * x * x * x + c1 * x * x;
}

/**
 * Mounts an interactive Three.js 3D champion showcase stage inside `containerEl`.
 * Returns `{ setChampion, setHat, triggerPose, triggerLock, resize, dispose }`.
 * Falls back cleanly to a no-op controller if WebGL cannot be initialized.
 */
export function createChampStage3D(containerEl, opts = {}) {
  if (!containerEl || typeof document === 'undefined') return { ...NOOP_CONTROLLER };

  let renderer = null;
  let canvas = null;
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    canvas = renderer.domElement;
  } catch (err) {
    console.warn('[champ-stage3d] WebGL unavailable, falling back to no-op stage', err);
    return { ...NOOP_CONTROLLER };
  }

  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.setClearColor(BG_HEX, 1);

  canvas.style.position = 'absolute';
  canvas.style.inset = '0';
  canvas.style.width = '100%';
  canvas.style.height = '100%';
  canvas.style.display = 'block';
  canvas.style.touchAction = 'none';
  canvas.style.cursor = 'grab';
  containerEl.appendChild(canvas);

  const heroScale = Number.isFinite(opts.heroScale) ? opts.heroScale : DEFAULT_HERO_SCALE;
  const autoSpeed = Number.isFinite(opts.autoRotateSpeed) ? opts.autoRotateSpeed : AUTO_ROTATE_RAD_S;
  const team = opts.team || 'blue';

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(BG_HEX);
  scene.fog = new THREE.FogExp2(BG_HEX, 0.085);

  const camera = new THREE.PerspectiveCamera(38, 16 / 9, 0.1, 40);
  const camBasePos = new THREE.Vector3(0, 1.62, 4.35);
  const camLockPos = new THREE.Vector3(0, 1.50, 3.78);
  const camLookAt = new THREE.Vector3(0, 0.96, 0);
  camera.position.copy(camBasePos);
  camera.lookAt(camLookAt);

  // Track owned GPU resources for deterministic disposal.
  const ownedGeos = [];
  const ownedMats = [];
  const ownedTex = [];
  const trackGeo = (g) => { ownedGeos.push(g); return g; };
  const trackMat = (m) => { ownedMats.push(m); return m; };
  const trackTex = (t) => { ownedTex.push(t); return t; };

  // Studio 3-point + dynamic champion back-rim lighting.
  const hemiLight = new THREE.HemisphereLight(0x9be6ff, 0x09131c, 0.95);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xfff4e0, 2.05);
  keyLight.position.set(3.2, 5.2, 4.0);
  scene.add(keyLight);

  const fillLight = new THREE.DirectionalLight(0x4fc3f7, 0.85);
  fillLight.position.set(-3.8, 2.4, 2.2);
  scene.add(fillLight);

  const rimLight = new THREE.PointLight(CYAN_HEX, 4.6, 9.5, 1.6);
  rimLight.position.set(-0.35, 2.05, -2.15);
  scene.add(rimLight);

  const underLight = new THREE.PointLight(CYAN_HEX, 1.45, 4.2, 1.9);
  underLight.position.set(0, 0.24, 0.55);
  scene.add(underLight);

  // Studio floor disc beneath pedestal.
  const floorGeo = trackGeo(new THREE.CircleGeometry(10, 48).rotateX(-Math.PI / 2));
  const floorMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0x070d16,
    roughness: 0.86,
    metalness: 0.24,
  }));
  const floorMesh = new THREE.Mesh(floorGeo, floorMat);
  floorMesh.position.y = -0.16;
  scene.add(floorMesh);

  // Holographic Hexagonal Office-Tech Pedestal at (0, 0, 0).
  const pedestalGroup = new THREE.Group();
  scene.add(pedestalGroup);

  const basePlinthGeo = trackGeo(new THREE.CylinderGeometry(1.38, 1.56, 0.16, 6));
  const basePlinthMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0x0c1722,
    roughness: 0.42,
    metalness: 0.72,
  }));
  const basePlinth = new THREE.Mesh(basePlinthGeo, basePlinthMat);
  basePlinth.position.y = -0.08;
  pedestalGroup.add(basePlinth);

  const topDeckGeo = trackGeo(new THREE.CylinderGeometry(1.16, 1.32, 0.08, 6));
  const topDeckMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0x112230,
    roughness: 0.34,
    metalness: 0.68,
  }));
  const topDeck = new THREE.Mesh(topDeckGeo, topDeckMat);
  topDeck.position.y = 0.04;
  pedestalGroup.add(topDeck);

  // Subtle metallic bevel trim wire around upper hex plinth.
  const hexEdgeGeo = trackGeo(new THREE.RingGeometry(1.155, 1.185, 6).rotateX(-Math.PI / 2));
  const hexEdgeMat = trackMat(new THREE.MeshBasicMaterial({
    color: 0x3f5e6e,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
    depthWrite: false,
    toneMapped: false,
  }));
  const hexEdge = new THREE.Mesh(hexEdgeGeo, hexEdgeMat);
  hexEdge.position.y = 0.081;
  pedestalGroup.add(hexEdge);

  // Glowing inner accent hex ring dynamically tinted to selected champion color.
  const innerRingGeo = trackGeo(new THREE.RingGeometry(0.98, 1.07, 6).rotateX(-Math.PI / 2));
  const innerRingMat = trackMat(new THREE.MeshBasicMaterial({
    color: CYAN_HEX,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
    toneMapped: false,
  }));
  const innerRing = new THREE.Mesh(innerRingGeo, innerRingMat);
  innerRing.position.y = 0.084;
  pedestalGroup.add(innerRing);

  const innerHaloGeo = trackGeo(new THREE.RingGeometry(1.07, 1.34, 6).rotateX(-Math.PI / 2));
  const innerHaloMat = trackMat(new THREE.MeshBasicMaterial({
    color: CYAN_HEX,
    transparent: true,
    opacity: 0.24,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
    toneMapped: false,
  }));
  const innerHalo = new THREE.Mesh(innerHaloGeo, innerHaloMat);
  innerHalo.position.y = 0.082;
  pedestalGroup.add(innerHalo);

  // Rotating thin cyan/gold outer calibration ring + 6 calibration notches.
  const calibGroup = new THREE.Group();
  calibGroup.position.y = 0.025;
  pedestalGroup.add(calibGroup);

  const outerRingGeo = trackGeo(new THREE.RingGeometry(1.56, 1.615, 48).rotateX(-Math.PI / 2));
  const outerRingMat = trackMat(new THREE.MeshBasicMaterial({
    color: CYAN_HEX,
    transparent: true,
    opacity: 0.56,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
    toneMapped: false,
  }));
  calibGroup.add(new THREE.Mesh(outerRingGeo, outerRingMat));

  const dashRingGeo = trackGeo(new THREE.RingGeometry(1.70, 1.72, 6).rotateX(-Math.PI / 2));
  const dashRingMat = trackMat(new THREE.MeshBasicMaterial({
    color: GOLD_HEX,
    transparent: true,
    opacity: 0.34,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
    toneMapped: false,
  }));
  calibGroup.add(new THREE.Mesh(dashRingGeo, dashRingMat));

  const tickGeo = trackGeo(new THREE.BoxGeometry(0.14, 0.018, 0.04));
  const tickMat = trackMat(new THREE.MeshBasicMaterial({
    color: GOLD_HEX,
    transparent: true,
    opacity: 0.78,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  }));
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2;
    const tick = new THREE.Mesh(tickGeo, tickMat);
    tick.position.set(Math.cos(ang) * 1.65, 0.005, Math.sin(ang) * 1.65);
    tick.rotation.y = -ang;
    calibGroup.add(tick);
  }

  // Orbiting code-bracket accent particles (~16 pooled planes sharing 1 geometry + 4 glyph textures).
  const glyphGeo = trackGeo(new THREE.PlaneGeometry(0.22, 0.22));
  const glyphMats = GLYPH_TOKENS.map((tok) => {
    const tex = trackTex(createGlyphTexture(tok));
    return trackMat(new THREE.MeshBasicMaterial({
      map: tex,
      color: CYAN_HEX,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    }));
  });
  const particleGroup = new THREE.Group();
  scene.add(particleGroup);

  const particles = [];
  const PARTICLE_COUNT = 16;
  for (let i = 0; i < PARTICLE_COUNT; i++) {
    const mesh = new THREE.Mesh(glyphGeo, glyphMats[i % glyphMats.length]);
    const radius = 1.28 + (i % 4) * 0.26;
    const angle = (i / PARTICLE_COUNT) * Math.PI * 2 + (i % 3) * 0.21;
    const baseY = 0.28 + ((i * 0.37) % 1.45);
    const speed = (i % 2 === 0 ? 1 : -1) * (0.16 + (i % 5) * 0.045);
    const bobAmp = 0.06 + (i % 3) * 0.03;
    const phase = i * 1.17;
    const scale = 0.65 + (i % 4) * 0.18;
    mesh.scale.setScalar(scale);
    particleGroup.add(mesh);
    particles.push({ mesh, radius, angle, baseY, speed, bobAmp, phase });
  }

  // Turntable pivot hosting the live ChampView.
  const heroPivot = new THREE.Group();
  heroPivot.position.set(0, HERO_Y, 0);
  heroPivot.scale.setScalar(heroScale);
  scene.add(heroPivot);

  // Runtime state.
  let disposed = false;
  let models = null;
  let champView = null;
  let curChampId = '';
  let pendingChampId = opts.initialChamp || '';
  let curHat = opts.initialHat || '';
  let poseIdx = 0;

  const fakeState = {
    champ: '',
    x: 0,
    y: 0,
    team,
    dead: false,
    buffs: '',
    hat: curHat,
    action: '',
    action_seq: 0,
    stealthed: false,
    inBush: false,
  };

  // Visual transition & animation timers.
  const curAccent = new THREE.Color(CYAN_HEX);
  const targetAccent = new THREE.Color(CYAN_HEX);
  const goldColor = new THREE.Color(GOLD_HEX);
  const cyanColor = new THREE.Color(CYAN_HEX);
  const tmpColor = new THREE.Color();

  let swapT = 0;
  let ringPulse = 0;
  let lockT = 0;
  let lockedHold = false;

  // Interactive turntable rotation state.
  let yaw = 0;
  let yawVel = 0;
  let dragging = false;
  let activePointerId = null;
  let lastPointerX = 0;
  let lastPointerMs = 0;
  let movedPx = 0;
  let idleResumeT = 0;

  function clearCurrentHero() {
    if (champView) {
      champView.dispose();
      champView = null;
    }
    curChampId = '';
  }

  function spawnHero(champId) {
    if (disposed || !models) return;
    const def = champId && CHAMPIONS[champId] ? CHAMPIONS[champId] : null;
    if (!def) {
      clearCurrentHero();
      targetAccent.setHex(CYAN_HEX);
      return;
    }

    clearCurrentHero();
    curChampId = champId;
    targetAccent.setHex(Number.isFinite(def.color) ? def.color : CYAN_HEX);

    fakeState.champ = champId;
    fakeState.hat = curHat;
    fakeState.action = '';

    champView = new ChampView(heroPivot, fakeState, 'stage-hero', models);
    champView.yaw = 0;
    champView.faceYaw = 0;
    champView.ring.visible = false;
    champView.update(fakeState, 0.016);
    champView.ring.visible = false;
    champView.pulseRim(targetAccent, 1.65, 0.42);

    swapT = SWAP_ANIM_S;
    ringPulse = 1.0;
    lockedHold = false;
    heroPivot.scale.setScalar(heroScale * 0.62);
  }

  function setChampion(champId, hatId) {
    if (disposed) return;
    if (hatId !== undefined) {
      curHat = hatId || '';
      fakeState.hat = curHat;
    }
    const nextId = champId && CHAMPIONS[champId] ? champId : '';
    pendingChampId = nextId;

    if (!nextId) {
      clearCurrentHero();
      targetAccent.setHex(CYAN_HEX);
      lockedHold = false;
      return;
    }

    const def = CHAMPIONS[nextId];
    targetAccent.setHex(Number.isFinite(def.color) ? def.color : CYAN_HEX);

    if (nextId === curChampId && champView) {
      ringPulse = Math.max(ringPulse, 0.45);
      champView.pulseRim(targetAccent, 1.1, 0.3);
      return;
    }
    if (models) {
      spawnHero(nextId);
    }
  }

  function setHat(hatId) {
    if (disposed) return;
    curHat = hatId || '';
    fakeState.hat = curHat;
  }

  function triggerPose(slotName) {
    if (disposed || !champView) return;
    const slot = (slotName && POSE_SLOTS.includes(slotName))
      ? slotName
      : POSE_SLOTS[poseIdx++ % POSE_SLOTS.length];
    fakeState.action = slot;
    fakeState.action_seq += 1;
    champView.pulseRim(targetAccent, 1.65, 0.48);
    champView.triggerCastRecoil(slot, 0.32);
    ringPulse = Math.max(ringPulse, 0.72);
  }

  function triggerLock() {
    if (disposed) return;
    lockT = LOCK_ANIM_S;
    lockedHold = true;
    ringPulse = 1.25;
    if (champView) {
      fakeState.action = 'r';
      fakeState.action_seq += 1;
      champView.pulseRim(GOLD_HEX, 2.35, 0.85);
      champView.triggerCastRecoil('r', 0.42);
    }
  }

  // Begin async model loading immediately (cached at module scope).
  loadStageModels()
    .then((bundle) => {
      if (disposed) return;
      models = bundle;
      if (pendingChampId) spawnHero(pendingChampId);
    })
    .catch((err) => {
      console.warn('[champ-stage3d] failed to load champion models', err);
    });

  // Pointer drag turntable + tap-to-pose.
  function onPointerDown(e) {
    if (disposed || e.button > 0) return;
    dragging = true;
    activePointerId = e.pointerId;
    lastPointerX = e.clientX;
    lastPointerMs = performance.now();
    movedPx = 0;
    yawVel = 0;
    idleResumeT = RESUME_DRIFT_DELAY_S;
    canvas.style.cursor = 'grabbing';
    try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
  }

  function onPointerMove(e) {
    if (!dragging || e.pointerId !== activePointerId) return;
    const now = performance.now();
    const dx = e.clientX - lastPointerX;
    const dt = Math.max(0.008, (now - lastPointerMs) / 1000);
    lastPointerX = e.clientX;
    lastPointerMs = now;
    movedPx += Math.abs(dx);
    const deltaYaw = dx * 0.0115;
    yaw += deltaYaw;
    yawVel = THREE.MathUtils.clamp(deltaYaw / dt, -9, 9);
    idleResumeT = RESUME_DRIFT_DELAY_S;
  }

  function endDrag(e, isTapCandidate) {
    if (!dragging || (activePointerId !== null && e.pointerId !== activePointerId)) return;
    dragging = false;
    try { canvas.releasePointerCapture(activePointerId); } catch (_) {}
    activePointerId = null;
    canvas.style.cursor = 'grab';
    idleResumeT = RESUME_DRIFT_DELAY_S;
    if (isTapCandidate && movedPx < 6) {
      triggerPose();
    }
  }

  const onPointerUp = (e) => endDrag(e, true);
  const onPointerCancel = (e) => endDrag(e, false);

  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointercancel', onPointerCancel);

  // Responsive canvas sizing.
  function resize() {
    if (disposed) return;
    const w = Math.max(1, containerEl.clientWidth || containerEl.offsetWidth || 320);
    const h = Math.max(1, containerEl.clientHeight || containerEl.offsetHeight || 240);
    const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

  let resizeObserver = null;
  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(() => resize());
    resizeObserver.observe(containerEl);
  }
  window.addEventListener('resize', resize);
  resize();

  // Render loop with automatic tab-visibility pause.
  let rafId = 0;
  let lastMs = 0;
  let elapsed = 0;

  function tick(nowMs) {
    if (disposed || document.hidden) {
      rafId = 0;
      return;
    }
    rafId = requestAnimationFrame(tick);

    const dt = lastMs > 0 ? Math.min(0.05, Math.max(0.001, (nowMs - lastMs) / 1000)) : 0.016;
    lastMs = nowMs;
    elapsed += dt;

    // Smooth turntable inertia and auto-drift resume.
    if (!dragging) {
      if (Math.abs(yawVel) > 0.0005) {
        yaw += yawVel * dt;
        yawVel *= Math.exp(-7.5 * dt);
      } else {
        yawVel = 0;
      }
      if (idleResumeT > 0) {
        idleResumeT = Math.max(0, idleResumeT - dt);
      } else {
        yaw += autoSpeed * dt;
      }
    }
    heroPivot.rotation.y = yaw;

    // Snappy champion swap scale-in.
    if (swapT > 0) {
      swapT = Math.max(0, swapT - dt);
      const p = 1 - swapT / SWAP_ANIM_S;
      const s = THREE.MathUtils.lerp(0.62, 1.0, easeOutBack(p));
      heroPivot.scale.setScalar(heroScale * s);
    } else if (heroPivot.scale.x !== heroScale) {
      heroPivot.scale.setScalar(heroScale);
    }

    // Lock-in dramatic celebration (0.8s camera zoom + gold ring flash).
    let lockFlash = 0;
    if (lockT > 0) {
      lockT = Math.max(0, lockT - dt);
      const p = 1 - lockT / LOCK_ANIM_S;
      lockFlash = Math.sin(p * Math.PI);
    }
    const camGoal = lockedHold ? camLockPos : camBasePos;
    camera.position.lerp(camGoal, 1 - Math.exp(-5.5 * dt));
    camera.lookAt(camLookAt);

    // Pedestal and rim light color transitions.
    curAccent.lerp(targetAccent, 1 - Math.exp(-7.0 * dt));
    ringPulse = Math.max(0, ringPulse - dt * 1.9);

    const ringGlowColor = tmpColor.copy(curAccent).lerp(goldColor, lockFlash * 0.9);
    innerRingMat.color.copy(ringGlowColor);
    innerHaloMat.color.copy(ringGlowColor);
    innerRingMat.opacity = 0.72 + Math.sin(elapsed * 2.4) * 0.08 + ringPulse * 0.25 + lockFlash * 0.25;
    innerHaloMat.opacity = 0.20 + ringPulse * 0.28 + lockFlash * 0.35;

    const ringScale = 1 + ringPulse * 0.06 + lockFlash * 0.09;
    innerRing.scale.setScalar(ringScale);
    innerHalo.scale.setScalar(1 + ringPulse * 0.1 + lockFlash * 0.14);

    // Outer calibration ring rotation and gold lock flash.
    calibGroup.rotation.y = elapsed * 0.18 + lockFlash * 0.35;
    outerRingMat.color.copy(cyanColor).lerp(goldColor, lockFlash * 0.95);
    outerRingMat.opacity = 0.48 + lockFlash * 0.45;
    dashRingMat.opacity = 0.30 + lockFlash * 0.55;
    tickMat.opacity = 0.68 + lockFlash * 0.32;

    // Dynamic back-rim & under-pedestal lights.
    rimLight.color.copy(ringGlowColor);
    rimLight.intensity = 4.6 + ringPulse * 2.2 + lockFlash * 3.4;
    underLight.color.copy(ringGlowColor);
    underLight.intensity = 1.45 + ringPulse * 0.9 + lockFlash * 1.4;

    // Orbiting code-bracket particles.
    for (let i = 0; i < glyphMats.length; i++) {
      glyphMats[i].color.copy(ringGlowColor);
      glyphMats[i].opacity = 0.32 + lockFlash * 0.35;
    }
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      const ang = p.angle + elapsed * p.speed;
      p.mesh.position.set(
        Math.cos(ang) * p.radius,
        p.baseY + Math.sin(elapsed * 1.4 + p.phase) * p.bobAmp,
        Math.sin(ang) * p.radius
      );
      p.mesh.quaternion.copy(camera.quaternion);
    }

    // Update live 3D champion rig/mixer.
    if (champView) {
      champView.update(fakeState, dt);
      champView.ring.visible = false;
    }

    renderer.render(scene, camera);
  }

  function startLoop() {
    if (disposed || document.hidden || rafId) return;
    lastMs = 0;
    rafId = requestAnimationFrame(tick);
  }

  function onVisibilityChange() {
    if (document.hidden) {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    } else {
      startLoop();
    }
  }

  document.addEventListener('visibilitychange', onVisibilityChange);
  startLoop();

  function dispose() {
    if (disposed) return;
    disposed = true;

    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    if (resizeObserver) {
      resizeObserver.disconnect();
      resizeObserver = null;
    }
    window.removeEventListener('resize', resize);
    document.removeEventListener('visibilitychange', onVisibilityChange);
    canvas.removeEventListener('pointerdown', onPointerDown);
    canvas.removeEventListener('pointermove', onPointerMove);
    canvas.removeEventListener('pointerup', onPointerUp);
    canvas.removeEventListener('pointercancel', onPointerCancel);

    clearCurrentHero();

    for (let i = 0; i < ownedGeos.length; i++) ownedGeos[i].dispose();
    for (let i = 0; i < ownedMats.length; i++) ownedMats[i].dispose();
    for (let i = 0; i < ownedTex.length; i++) ownedTex[i].dispose();
    ownedGeos.length = 0;
    ownedMats.length = 0;
    ownedTex.length = 0;

    renderer.dispose();
    if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
  }

  return {
    setChampion,
    setHat,
    triggerPose,
    triggerLock,
    resize,
    dispose,
  };
}
