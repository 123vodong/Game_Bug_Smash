// Renderer seam (breakdown 3.5). Owns WebGLRenderer + Scene + 2-pass DepthTexture + HDR EffectComposer pipeline;
// delegates to optional sibling modules, loaded lazily with stubs so this file works before they exist.
// Author: Duke Nguyen (duc.nguyen@onethesis.com)
//
// createRenderer({canvas, source, mode, opts}) -> Renderer (synchronous; module loading is async:
// await r.ready before relying on world/units. frame() is safe to call earlier, it just draws the scene.)
//   Renderer { ready:Promise, frame(dtMs), pick(sx,sy)->{ground:{x,y}|null, unitId|null}, project(wx,wy)->{x,y,visible},
//              setQuality('low'|'med'|'high'), setDoor(id,state), dispose(), info (gl info), scene, camera, modules, fxDebug }
// opts: {quality:'low'|'med'|'high', autoQuality:boolean, fixedDt:boolean, onToast(msg), hud:boolean}
//
// Sibling module contracts (each default-exported factory OR named export, all optional):
//   ../world/index.js  createWorld({THREE,scene,source,renderer,quality,mode}) -> {update(ctx), setDoor(id,s), setQuality(settings), sun?, dispose()}
//   ../units/index.js  createUnits({THREE,scene,vfxRootGroup,source,mode}) -> {sync(state,dtSec,tSec), pick(wx,wy)->id|null, dispose()}
//   ../fx/router.js    createFx({THREE,scene,rootScene,opaqueGroup,vfxRootGroup,source,camera,units,depthShared,bloomPass,impactPass,impactController,...}) -> {update(dtSec), shakeAmt?, setViewport?(hPx,fov), fxDebug?, dispose()}
//   ../hud/hud.js      createHud({source,project,mode,opts}) -> {update(ctx), dispose()}   (20 Hz, called by Renderer)
//   ./Input.js         createInput({canvas,source,pick,project,camera,mode}) -> {update(dtSec), dispose()}
//   ./Camera.js        createCamera({THREE,canvas,source,mode}) -> {camera, update(dtSec,shake), resize(w,h), dispose()}
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createImpactPostPass, createImpactController, resetImpactPostUniforms } from '../fx/vfx-kit/ImpactPostPass.js';
import { Quality, SHADOW_SIZE, qualityFromUrl, IS_MOBILE } from './Quality.js';
import { FrameClock } from './Clock.js';
import { FOUNTAIN_RADIUS as FOUNTAIN_R, CRUNCH_MS } from '../../../shared/moba/rules.js'; // read-only shared rule
import { AudioManager } from '../../core/AudioManager.js';
import { SaveManager } from '../../core/SaveManager.js';

const S = 0.01; // sim px -> world units (same scale as the spike: world y maps to scene z)
const AUDIO_CULL_DIST = 1850; // sim px (~18.5 world units; keeps off-screen lane fights silent)
const BLOOM_BASE_STRENGTH = 0.24;
const BLOOM_RADIUS = 0.24;
const BLOOM_THRESHOLD = 1.12;
const DEPTH_RES_SCALE = 0.5;
const DEPTH_SYNC_SEC = 0.5;
const BLOOM_HIGHPASS_FRAG = /* glsl */`
  uniform sampler2D tDiffuse;
  uniform vec3 defaultColor;
  uniform float defaultOpacity;
  uniform float luminosityThreshold;
  uniform float smoothWidth;
  varying vec2 vUv;
  void main() {
    vec4 texel = texture2D(tDiffuse, vUv);
    float rawLuma = dot(texel.rgb, vec3(0.299, 0.587, 0.114));
    if (!(rawLuma >= 0.0)) {
      gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0);
      return;
    }
    vec3 rgb = min(max(texel.rgb, vec3(0.0)), vec3(6.0));
    float luma = dot(rgb, vec3(0.299, 0.587, 0.114));
    float knee = max(smoothWidth, 0.35);
    float rq = clamp(luma - luminosityThreshold + knee, 0.0, 2.0 * knee);
    float soft = (rq * rq) / (4.0 * knee + 0.00001);
    float contrib = max(soft, luma - luminosityThreshold) / max(luma, 0.00001);
    vec3 bloomCol = rgb * clamp(contrib, 0.0, 1.0);
    float bluma = dot(bloomCol, vec3(0.299, 0.587, 0.114));
    if (bluma > 0.0001) {
      float capped = (bluma * 1.65) / (bluma + 1.65);
      bloomCol *= capped / bluma;
    }
    gl_FragColor = vec4(bloomCol, 1.0);
  }
`;
const noop = () => {};
const CAST_FX = new Set(['proj', 'circle', 'dash', 'blink', 'zone', 'cone', 'line', 'arc', 'tgt', 'buff', 'heal', 'obj', 'serve', 'deliver', 'rewind']);
const OFFENSIVE_FX = new Set(['proj', 'circle', 'dash', 'zone', 'cone', 'line', 'arc', 'tgt', 'obj', 'serve', 'deliver']);
const SKILL_FX = new Set([
  'proj', 'circle', 'area', 'dash', 'blink', 'zone', 'cone', 'line', 'arc', 'tgt', 'zap',
  'buff', 'heal', 'obj', 'serve', 'deliver', 'rewind', 'spell', 'stance', 'cc', 'pinBoom',
  'suppress', 'echoFire', 'timeboxEnd', 'revive', 'untarget', 'gping', 'tether', 'link',
  'shadow', 'arena', 'attach', 'reloadEnd',
  'verdict', 'grapple', 'grappleMiss', 'ricochet', 'ricochetHop', 'flight', 'rush', 'budget',
  'dashChain', 'hop', 'step', 'crunchHit', 'track', 'deny', 'ccBlock', 'objHit', 'ticketUse',
  'arenaPulse', 'arenaEnd', 'summon', 'growth',
]);

async function opt(path, names) {
  try {
    const m = await import(/* @vite-ignore */ path);
    for (const n of names) if (typeof m[n] === 'function') return m[n];
    if (typeof m.default === 'function') return m.default;
  } catch (e) {
    if (!/Failed to fetch|Cannot find|Failed to load|not found|404|error resolving/i.test(String(e && e.message))) console.warn('[Renderer] optional module failed', path, e);
  }
  return null;
}

function stubCamera({ canvas, source }) {
  const camera = new THREE.PerspectiveCamera(40, 16 / 9, 1, 120), target = new THREE.Vector3(30, 0, 30), want = new THREE.Vector3();
  const PITCH = 1.0, DIST = 17;
  return {
    camera,
    update(dt) {
      const st = source.state(), me = st && st.champions && st.champions.get && st.champions.get(source.localId);
      if (me) want.set(me.x * S, 0, me.y * S); else want.copy(target);
      target.lerp(want, 1 - Math.exp(-dt * 8));
      camera.position.set(target.x, target.y + Math.sin(PITCH) * DIST, target.z + Math.cos(PITCH) * DIST);
      camera.lookAt(target); camera.updateMatrixWorld();
    },
    resize(w, h) { camera.aspect = w / h; camera.updateProjectionMatrix(); },
    dispose: noop,
  };
}

export function createRenderer({ canvas, source, mode = 'team', opts = {} }) {
  const gl = new THREE.WebGLRenderer({
    canvas,
    antialias: false,
    alpha: false,
    stencil: false,
    depth: true,
    precision: IS_MOBILE ? 'mediump' : 'highp',
    powerPreference: 'high-performance',
  });
  gl.shadowMap.type = THREE.PCFShadowMap;
  gl.outputColorSpace = THREE.SRGBColorSpace;
  gl.toneMapping = THREE.ACESFilmicToneMapping;
  gl.toneMappingExposure = 1.06;
  if (gl.debug) {
    gl.debug.checkShaderErrors = typeof location !== 'undefined' && /[?&](debug|shaderCheck)=1/.test(location.search);
  }
  let rawGl = typeof gl.getContext === 'function' ? gl.getContext() : null;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0d151d);

  // Procedural RoomEnvironment PMREM IBL (baked once on GPU with zero network fetches)
  let pmremGenerator = null;
  let envRT = null;
  const ensureEnvironment = (intensityScale) => {
    if (envRT) return envRT;
    try {
      pmremGenerator = new THREE.PMREMGenerator(gl);
      pmremGenerator.compileEquirectangularShader();
      const roomEnv = new RoomEnvironment();
      const scale = intensityScale > 0 ? intensityScale : 0.65;
      // Three.js r160 ignores scene.environmentIntensity, so calibrate emitters during PMREM bake.
      roomEnv.traverse((obj) => {
        if (obj.isLight) obj.intensity *= scale;
        else if (obj.isMesh && obj.material && obj.material.isMeshBasicMaterial && obj.material.color) {
          obj.material.color.multiplyScalar(scale);
        }
      });
      envRT = pmremGenerator.fromScene(roomEnv, 0.04);
      roomEnv.dispose();
      pmremGenerator.dispose();
      pmremGenerator = null;
    } catch (e) {
      console.warn('[Renderer] RoomEnvironment IBL init failed; continuing without IBL', e);
      if (pmremGenerator) { try { pmremGenerator.dispose(); } catch (_) { /* ignore */ } pmremGenerator = null; }
      envRT = null;
    }
    return envRT;
  };

  // Explicit scene graph partition: opaque geometry vs depth-sampling VFX/overlays (zero WebGL2 feedback loops)
  const opaqueGroup = new THREE.Group();
  opaqueGroup.name = 'opaque-root';
  scene.add(opaqueGroup);

  const vfxRootGroup = new THREE.Group();
  vfxRootGroup.name = 'vfx-root';
  scene.add(vfxRootGroup);

  const mods = { world: null, units: null, fx: null, hud: null, input: null, cam: null };
  let disposed = false, contextLost = false, hudAcc = 0, camBox = null, quality = null;
  let modulesReady = false, bootReady = false, lastWarmupKey = '', warmupInFlight = false, pendingWarmupSettings = null;
  const preloadedMatchChamps = new Set();
  let lastPreloadPhase = '', lastPreloadChampCount = -1, lastPreloadScoreCount = -1, lastPreloadLocalChamp = '', lastPreloadCheckMs = -1e9;
  let prevSavedSettings = SaveManager.getSettings();
  let bloomUserEnabled = true;
  let bloomPulseExtra = 0;
  let bloomPulseRate = 4.0;
  let reducedMotion = !!prevSavedSettings.reducedMotion;
  let inSetReducedMotion = false;
  let pausedForScreenshot = false;
  let storyClearedWon = false;

  const applyColorblindClass = (flag) => {
    if (typeof document !== 'undefined' && document.body) {
      document.body.classList.toggle('bs-colorblind', !!flag);
    }
  };
  applyColorblindClass(prevSavedSettings.colorblind);

  const pipeline = { depthEnabled: false, useComposer: false, iblEnabled: false };
  const ndc = new THREE.Vector2(), ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit = new THREE.Vector3(), v3 = new THREE.Vector3();
  const drawBuf = new THREE.Vector2(1, 1);
  const clock = new FrameClock({ fixedDtMs: opts.fixedDt ? 100 : 0, reducedMotion });
  const toast = (m) => { try { opts.onToast && opts.onToast(m); } catch (_) { /* ignore */ } };

  // Depth-only pre-pass layer and material (skips PBR/IBL/shadow/vision fragment cost and color writes).
  const DEPTH_LAYER = 1;
  const depthPrepassMat = new THREE.MeshBasicMaterial({
    colorWrite: false,
    depthWrite: true,
    depthTest: true,
    fog: false,
  });
  let depthWorldSynced = false;
  let depthLayersDirty = true;
  let lastOpaqueChildCount = -1;
  let depthSyncAcc = 0;

  const isDepthOpaqueMesh = (o) => {
    if (!o || !o.isMesh || o.isSprite || o.isPoints) return false;
    const m = o.material;
    if (!m) return false;
    if (Array.isArray(m)) {
      if (!m.length) return false;
      for (let i = 0; i < m.length; i++) {
        const mi = m[i];
        if (!mi || mi.visible === false || mi.transparent || mi.depthWrite === false) return false;
      }
      return true;
    }
    return m.visible !== false && !m.transparent && m.depthWrite !== false;
  };
  const isSkippedDepthSubtree = (node) => (
    !node ||
    node === vfxRootGroup ||
    node.name === 'outskirts' ||
    !!(node.userData && node.userData.skipDepthPrepass === true)
  );
  const disableDepthSubtree = (node) => {
    if (!node) return;
    node.layers.disable(DEPTH_LAYER);
    const ch = node.children;
    for (let i = 0; i < ch.length; i++) disableDepthSubtree(ch[i]);
  };
  const markDepthSubtree = (node) => {
    if (!node) return;
    if (isSkippedDepthSubtree(node)) {
      disableDepthSubtree(node);
      return;
    }
    if (isDepthOpaqueMesh(node)) node.layers.enable(DEPTH_LAYER);
    else node.layers.disable(DEPTH_LAYER);
    const ch = node.children;
    for (let i = 0; i < ch.length; i++) markDepthSubtree(ch[i]);
  };
  const syncAllDepthLayers = () => {
    if (mods.world && mods.world.root) {
      markDepthSubtree(mods.world.root);
      depthWorldSynced = true;
    }
    markDepthSubtree(opaqueGroup);
    lastOpaqueChildCount = opaqueGroup.children.length;
    depthLayersDirty = false;
    depthSyncAcc = 0;
  };
  const syncDepthLayersIfNeeded = (dtSec) => {
    if (!depthWorldSynced && mods.world && mods.world.root) {
      markDepthSubtree(mods.world.root);
      depthWorldSynced = true;
    }
    const childCount = opaqueGroup.children.length;
    depthSyncAcc += dtSec > 0 ? dtSec : 0;
    if (depthLayersDirty || childCount !== lastOpaqueChildCount || depthSyncAcc >= DEPTH_SYNC_SEC) {
      if (depthLayersDirty && mods.world && mods.world.root) {
        markDepthSubtree(mods.world.root);
        depthWorldSynced = true;
      }
      markDepthSubtree(opaqueGroup);
      lastOpaqueChildCount = childCount;
      depthLayersDirty = false;
      depthSyncAcc = 0;
    }
  };

  const onContextLost = (e) => {
    if (e && typeof e.preventDefault === 'function') e.preventDefault();
    contextLost = true;
  };
  const onContextRestored = () => {
    if (disposed) return;
    contextLost = false;
    rawGl = typeof gl.getContext === 'function' ? gl.getContext() : null;
    try {
      if (typeof gl.resetState === 'function') gl.resetState();
      resize(true, true);
    } catch (_) { /* ignore */ }
  };
  canvas.addEventListener('webglcontextlost', onContextLost, false);
  canvas.addEventListener('webglcontextrestored', onContextRestored, false);

  const sz = { w: 1, h: 1, left: 0, top: 0 }; // cached CSS rect (updated in resize only: getBoundingClientRect forces layout)
  const size = () => sz;
  const measure = () => { const r = canvas.getBoundingClientRect(); sz.left = r.left || 0; sz.top = r.top || 0; sz.w = Math.max(1, Math.round(r.width || canvas.clientWidth || innerWidth)); sz.h = Math.max(1, Math.round(r.height || canvas.clientHeight || innerHeight)); };

  // 2-pass WebGL2 FloatType DepthTexture with 1x1 dummy fallback so shaders never bind null
  const isWebGL2 = !!(gl.capabilities && gl.capabilities.isWebGL2);
  const dummyDepthTex = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1, THREE.RGBAFormat);
  dummyDepthTex.minFilter = THREE.NearestFilter;
  dummyDepthTex.magFilter = THREE.NearestFilter;
  dummyDepthTex.generateMipmaps = false;
  dummyDepthTex.needsUpdate = true;

  let depthTarget = null;
  const depthShared = {
    tDepth: { value: dummyDepthTex },
    uResolution: { value: new THREE.Vector2(1, 1) },
    uCameraNear: { value: 1.0 },
    uCameraFar: { value: 120.0 },
    uHasDepth: { value: 0.0 },
  };

  const ensureDepthTarget = () => {
    if (!isWebGL2) return null;
    if (depthTarget) return depthTarget;
    try {
      gl.getDrawingBufferSize(drawBuf);
      const dbW = Math.max(1, Math.round(drawBuf.x));
      const dbH = Math.max(1, Math.round(drawBuf.y));
      const depW = Math.max(1, Math.round(dbW * DEPTH_RES_SCALE));
      const depH = Math.max(1, Math.round(dbH * DEPTH_RES_SCALE));
      const depthTex = new THREE.DepthTexture(depW, depH, THREE.FloatType);
      depthTex.format = THREE.DepthFormat;
      depthTex.minFilter = THREE.NearestFilter;
      depthTex.magFilter = THREE.NearestFilter;
      depthTex.generateMipmaps = false;
      depthTarget = new THREE.WebGLRenderTarget(depW, depH, {
        minFilter: THREE.NearestFilter,
        magFilter: THREE.NearestFilter,
        depthBuffer: true,
        stencilBuffer: false,
        depthTexture: depthTex,
      });
      depthTarget.texture.generateMipmaps = false;
      depthShared.tDepth.value = depthTarget.depthTexture;
      depthShared.uResolution.value.set(dbW, dbH);
    } catch (e) {
      console.warn('[Renderer] DepthTexture init failed; falling back to uHasDepth=0', e);
      depthTarget = null;
      depthShared.tDepth.value = dummyDepthTex;
    }
    return depthTarget;
  };

  const disposeDepthTarget = () => {
    if (!depthTarget) return;
    depthShared.tDepth.value = dummyDepthTex;
    depthShared.uHasDepth.value = 0.0;
    try {
      if (depthTarget.depthTexture) depthTarget.depthTexture.dispose();
      depthTarget.dispose();
    } catch (_) { /* ignore */ }
    depthTarget = null;
  };

  camBox = stubCamera({ canvas, source });

  // Lazy HalfFloatType MSAA EffectComposer -> RenderPass -> Selective UnrealBloomPass -> OutputPass -> ImpactPostPass
  let hdrTarget = null;
  let hdrSamples = -1;
  let composer = null;
  let renderPass = null;
  let bloomPass = null;
  let outputPass = null;
  let impactPass = null;
  let activeImpactController = null;
  let impactModeWanted = 'off';
  let shadowEvery = 0;
  let shadowFrame = 0;

  // Stable proxy so sibling modules keep working across lazy composer allocation/disposal.
  const impactController = {
    get pass() { return impactPass; },
    trigger(o) { if (activeImpactController) activeImpactController.trigger(o); },
    setReducedMotion(flag) {
      reducedMotion = !!flag;
      if (activeImpactController) activeImpactController.setReducedMotion(reducedMotion);
    },
    setMode(nextMode) {
      if (nextMode === 'full' || nextMode === 'lite' || nextMode === 'off') impactModeWanted = nextMode;
      if (activeImpactController) activeImpactController.setMode(impactModeWanted);
    },
    update(dt, elapsed) { if (activeImpactController) activeImpactController.update(dt, elapsed); },
    reset() { if (activeImpactController) activeImpactController.reset(); },
    getMode() { return activeImpactController ? activeImpactController.getMode() : impactModeWanted; },
    isReducedMotion() { return reducedMotion; },
  };

  const disposeComposer = () => {
    if (!composer && !hdrTarget && !impactPass && !outputPass && !bloomPass && !renderPass) return;
    try {
      if (impactPass) {
        resetImpactPostUniforms(impactPass);
        if (typeof impactPass.dispose === 'function') impactPass.dispose();
      }
      if (outputPass && typeof outputPass.dispose === 'function') outputPass.dispose();
      if (bloomPass && typeof bloomPass.dispose === 'function') bloomPass.dispose();
      if (renderPass && typeof renderPass.dispose === 'function') renderPass.dispose();
      if (composer && typeof composer.dispose === 'function') composer.dispose();
      if (hdrTarget) hdrTarget.dispose();
    } catch (_) { /* ignore */ }
    hdrTarget = null;
    hdrSamples = -1;
    composer = null;
    renderPass = null;
    bloomPass = null;
    outputPass = null;
    impactPass = null;
    activeImpactController = null;
    bloomPulseExtra = 0;
  };

  const ensureComposer = (samples) => {
    const wantSamples = isWebGL2 ? Math.max(0, samples | 0) : 0;
    if (composer && hdrTarget && hdrSamples === wantSamples) return composer;
    const pr = gl.getPixelRatio();
    const rtW = Math.max(1, Math.round(Math.max(1, sz.w) * pr));
    const rtH = Math.max(1, Math.round(Math.max(1, sz.h) * pr));
    // Hot-swap HDR target MSAA sample count in place without disposing/recompiling composer passes.
    if (composer && hdrTarget) {
      try {
        const nextTarget = new THREE.WebGLRenderTarget(rtW, rtH, {
          type: THREE.HalfFloatType,
          samples: wantSamples,
        });
        composer.reset(nextTarget);
        composer._pixelRatio = pr;
        composer._width = Math.max(1, sz.w);
        composer._height = Math.max(1, sz.h);
        hdrTarget = nextTarget;
        hdrSamples = wantSamples;
        return composer;
      } catch (e) {
        console.warn('[Renderer] EffectComposer MSAA switch failed; recreating composer', e);
        disposeComposer();
      }
    }
    if (composer || hdrTarget) disposeComposer();
    try {
      hdrTarget = new THREE.WebGLRenderTarget(rtW, rtH, {
        type: THREE.HalfFloatType,
        samples: wantSamples,
      });
      hdrSamples = wantSamples;
      composer = new EffectComposer(gl, hdrTarget);
      composer._pixelRatio = pr;
      composer._width = Math.max(1, sz.w);
      composer._height = Math.max(1, sz.h);
      renderPass = new RenderPass(scene, camBox.camera);
      const bScale = Math.min(pr, 1.0);
      const bw = Math.max(2, Math.round(Math.max(1, sz.w) * bScale));
      const bh = Math.max(2, Math.round(Math.max(1, sz.h) * bScale));
      bloomPass = new UnrealBloomPass(new THREE.Vector2(bw, bh), BLOOM_BASE_STRENGTH, BLOOM_RADIUS, BLOOM_THRESHOLD);
      if (bloomPass.materialHighPassFilter) {
        bloomPass.materialHighPassFilter.fragmentShader = BLOOM_HIGHPASS_FRAG;
        bloomPass.materialHighPassFilter.needsUpdate = true;
      }
      outputPass = new OutputPass();
      impactPass = createImpactPostPass(sz.w / Math.max(1, sz.h));
      activeImpactController = createImpactController(impactPass);
      activeImpactController.setReducedMotion(reducedMotion);
      activeImpactController.setMode(impactModeWanted);
      composer.addPass(renderPass);
      composer.addPass(bloomPass);
      composer.addPass(outputPass);
      composer.addPass(impactPass);
      bloomPass.setSize(bw, bh);
    } catch (e) {
      console.warn('[Renderer] EffectComposer init failed; falling back to direct gl.render', e);
      disposeComposer();
    }
    return composer;
  };

  const bloomPulse = (peakStrength = 0.44, durSec = 0.18) => {
    if (!bloomPass) return;
    const clampedPeak = Math.min(0.50, Math.max(BLOOM_BASE_STRENGTH, peakStrength || 0.44));
    let extra = clampedPeak - BLOOM_BASE_STRENGTH;
    if (reducedMotion) extra *= 0.35;
    if (extra > bloomPulseExtra) {
      bloomPulseExtra = extra;
      bloomPulseRate = extra / Math.max(0.05, durSec || 0.18);
      bloomPass.strength = BLOOM_BASE_STRENGTH + bloomPulseExtra;
    }
  };

  const setBloomEnabled = (enabled) => {
    bloomUserEnabled = !!enabled;
    if (bloomPass) {
      bloomPass.enabled = !!(quality && quality.settings.bloom && bloomUserEnabled);
    }
  };

  const setReducedMotion = (flag) => {
    const next = !!flag;
    if (inSetReducedMotion && next === reducedMotion) return;
    inSetReducedMotion = true;
    try {
      reducedMotion = next;
      clock.setReducedMotion(reducedMotion);
      if (impactController) impactController.setReducedMotion(reducedMotion);
      if (camBox && typeof camBox.setReducedMotion === 'function') camBox.setReducedMotion(reducedMotion);
      if (mods.world && typeof mods.world.setReducedMotion === 'function') mods.world.setReducedMotion(reducedMotion);
      if (mods.fx && typeof mods.fx.setReducedMotion === 'function') {
        mods.fx.setReducedMotion(reducedMotion);
      } else if (mods.fx && mods.fx.fxDebug && typeof mods.fx.fxDebug.setReducedMotion === 'function') {
        mods.fx.fxDebug.setReducedMotion(reducedMotion);
      }
    } finally {
      inSetReducedMotion = false;
    }
  };

  const setPausedForScreenshot = (flag) => {
    pausedForScreenshot = !!flag;
    if (mods.fx && typeof mods.fx.setPausedForScreenshot === 'function') {
      mods.fx.setPausedForScreenshot(pausedForScreenshot);
    }
  };

  let lastResizeW = 0;
  let lastResizeH = 0;
  let lastResizePr = 0;
  let lastViewportH = 0;
  let lastViewportFov = 0;

  const resize = (remeasure = true, force = false) => {
    if (remeasure || sz.w <= 1 || sz.h <= 1) measure();
    const { w, h } = sz;
    const pr = gl.getPixelRatio();
    const dimsChanged = force || w !== lastResizeW || h !== lastResizeH || Math.abs(pr - lastResizePr) > 1e-4;
    if (dimsChanged) {
      gl.setSize(w, h, false);
      if (camBox) camBox.resize(w, h);
      lastResizeW = w;
      lastResizeH = h;
      lastResizePr = pr;
    }
    if (composer) {
      const targetW = Math.max(1, Math.round(w * pr));
      const targetH = Math.max(1, Math.round(h * pr));
      const needComposerResize = dimsChanged || composer._width !== w || composer._height !== h || Math.abs(composer._pixelRatio - pr) > 1e-4 || (hdrTarget && (hdrTarget.width !== targetW || hdrTarget.height !== targetH));
      if (needComposerResize) {
        composer._pixelRatio = pr;
        composer.setSize(w, h);
        if (bloomPass) {
          const bScale = Math.min(pr, 1.0);
          const bw = Math.max(2, Math.round(w * bScale));
          const bh = Math.max(2, Math.round(h * bScale));
          bloomPass.resolution.set(bw, bh);
          if (pr > 1.001) bloomPass.setSize(bw, bh);
        }
      }
    }
    gl.getDrawingBufferSize(drawBuf);
    const dbW = Math.max(1, Math.round(drawBuf.x));
    const dbH = Math.max(1, Math.round(drawBuf.y));
    if (depthTarget) {
      const depW = Math.max(1, Math.round(dbW * DEPTH_RES_SCALE));
      const depH = Math.max(1, Math.round(dbH * DEPTH_RES_SCALE));
      if (depthTarget.width !== depW || depthTarget.height !== depH) {
        depthTarget.setSize(depW, depH);
      }
    }
    depthShared.uResolution.value.set(dbW, dbH);
    if (camBox && camBox.camera) {
      depthShared.uCameraNear.value = camBox.camera.near;
      depthShared.uCameraFar.value = camBox.camera.far;
      if (renderPass) renderPass.camera = camBox.camera;
    }
    if (impactPass && impactPass.uniforms && impactPass.uniforms.uAspect) {
      impactPass.uniforms.uAspect.value = w / Math.max(1, h);
    }
    const vpH = h * pr;
    const vpFov = (camBox && camBox.camera && camBox.camera.fov) || 40;
    if (mods.fx && mods.fx.setViewport && (force || Math.abs(vpH - lastViewportH) > 0.5 || vpFov !== lastViewportFov)) {
      lastViewportH = vpH;
      lastViewportFov = vpFov;
      mods.fx.setViewport(vpH, vpFov);
    }
  };

  // Tracks shader-defining pipeline state established on init/modules/manual.
  // Automatic mid-match step-downs ('auto-reduced') keep every axis locked so zero programs recompile mid-combat.
  const compiledVariant = {
    initialized: false,
    shadowEnabled: false,
    iblEnabled: false,
    lite: false,
    useComposer: false,
    vfxLights: 0,
    lodLow: false,
  };
  let lastShadowDim = -1;
  const _effQuality = {};

  const applyQuality = (s, note) => {
    if (sz.w <= 1 || sz.h <= 1) measure();
    const isAuto = note === 'auto-reduced' && compiledVariant.initialized;
    const eff = isAuto ? Object.assign(_effQuality, s) : s;

    if (isAuto) {
      // Preserve every shader-recompiling define axis during automatic mid-match reduction.
      eff.lite = compiledVariant.lite;
      eff.ibl = compiledVariant.iblEnabled;
      if (!compiledVariant.lodLow && eff.lodMode === 'low') eff.lodMode = 'med';
      if (compiledVariant.shadowEnabled && !(SHADOW_SIZE[eff.shadow] > 0)) eff.shadow = 'low';
      else if (!compiledVariant.shadowEnabled) eff.shadow = 'off';
      eff.composer = compiledVariant.useComposer;
      eff.vfxLights = compiledVariant.vfxLights;
    }

    const prevPr = gl.getPixelRatio();
    const nextPr = Number.isFinite(eff.pr) && eff.pr > 0 ? eff.pr : prevPr;
    const prChanged = Math.abs(nextPr - prevPr) > 1e-4;
    if (prChanged) gl.setPixelRatio(nextPr);

    const prevShadowEnabled = gl.shadowMap.enabled;
    const wantShadow = isAuto ? compiledVariant.shadowEnabled : (SHADOW_SIZE[eff.shadow] > 0);
    const shadowDim = wantShadow ? (SHADOW_SIZE[eff.shadow] || 512) : 0;
    gl.shadowMap.enabled = wantShadow;
    const cad = eff.shadowEvery != null ? eff.shadowEvery : (eff.shadow === 'low' ? 3 : 2);
    shadowEvery = wantShadow ? Math.max(1, cad | 0) : 0;
    gl.shadowMap.autoUpdate = false;
    const shadowChanged = shadowDim !== lastShadowDim || wantShadow !== prevShadowEnabled;
    lastShadowDim = shadowDim;
    if (shadowChanged) {
      shadowFrame = 0;
      gl.shadowMap.needsUpdate = wantShadow;
    }

    const wantIbl = isAuto ? compiledVariant.iblEnabled : !!(eff.ibl !== false && !eff.lite);
    const envIntensity = wantIbl ? (eff.envIntensity != null ? eff.envIntensity : 0.62) : 0;
    if (wantIbl) {
      const rt = ensureEnvironment(envIntensity > 0 ? envIntensity : 0.62);
      if (scene.environment !== (rt ? rt.texture : null)) {
        scene.environment = rt ? rt.texture : null;
      }
      pipeline.iblEnabled = !!rt;
    } else if (!isAuto) {
      scene.environment = null;
      pipeline.iblEnabled = false;
    }
    // Three.js r160 ignores scene.environmentIntensity, so keeping scene.environment intact prevents USE_ENVMAP recompiles.
    scene.environmentIntensity = pipeline.iblEnabled ? envIntensity : 0;
    gl.toneMapping = THREE.ACESFilmicToneMapping;
    gl.toneMappingExposure = eff.exposure != null ? eff.exposure : (pipeline.iblEnabled ? 1.06 : 1.12);

    const hadDepth = !!depthTarget;
    if (eff.depthPass && isWebGL2) {
      pipeline.depthEnabled = !!ensureDepthTarget();
    } else {
      disposeDepthTarget();
      pipeline.depthEnabled = false;
    }
    const depthCreated = !hadDepth && !!depthTarget;
    depthShared.uHasDepth.value = pipeline.depthEnabled ? 1.0 : 0.0;

    const prevComposer = composer;
    const prevHdrSamples = hdrSamples;
    const wantComposer = isAuto ? compiledVariant.useComposer : !!eff.composer;
    if (wantComposer) {
      const samples = eff.msaa != null ? eff.msaa : (IS_MOBILE ? 0 : 2);
      pipeline.useComposer = !!ensureComposer(samples);
    } else if (!isAuto) {
      disposeComposer();
      pipeline.useComposer = false;
    }
    const composerChanged = composer !== prevComposer || hdrSamples !== prevHdrSamples;

    if (bloomPass) {
      bloomPass.enabled = !!(eff.bloom && bloomUserEnabled);
    }
    if (impactController) {
      impactController.setMode(pipeline.useComposer ? (eff.impactMode || 'off') : 'off');
    }

    if (!isAuto) {
      compiledVariant.initialized = true;
      compiledVariant.shadowEnabled = gl.shadowMap.enabled;
      compiledVariant.iblEnabled = pipeline.iblEnabled;
      compiledVariant.lite = !!eff.lite;
      compiledVariant.useComposer = pipeline.useComposer;
      compiledVariant.vfxLights = eff.vfxLights != null
        ? Math.max(0, eff.vfxLights | 0)
        : (eff.lite ? 0 : (eff.lodMode === 'med' ? 1 : 2));
      compiledVariant.lodLow = eff.lodMode === 'low';
      depthLayersDirty = true;
    }

    if (typeof document !== 'undefined' && document.body) {
      document.body.classList.toggle('bs-low-fx', !!(eff.lite || IS_MOBILE));
    }
    if (mods.world && mods.world.setQuality) mods.world.setQuality(eff);
    if (mods.units && mods.units.setQuality) mods.units.setQuality(eff);
    if (mods.fx && mods.fx.setQuality) mods.fx.setQuality(eff);
    if (mods.hud && mods.hud.setQuality) mods.hud.setQuality(eff);

    if (!isAuto) {
      resize(true, note === 'init' || note === 'modules');
    } else if (prChanged || composerChanged || depthCreated || sz.w <= 1 || sz.h <= 1) {
      resize(false, false);
    }

    // Never invoke synchronous gl.compile() / warmupShaders() during mid-combat auto-reduced transitions.
    if (modulesReady && note === 'manual' && !disposed) {
      syncAllDepthLayers();
      warmupShaders(eff);
    }
    if (note === 'auto-reduced') {
      toast(`Low FPS: quality reduced (depth ${eff.depthPass ? 'on' : 'off'}, bloom ${eff.bloom ? 'on' : 'off'}, shadow ${eff.shadow}, pr ${eff.pr})`);
    }
  };

  function syncMatchPreloads(st, nowMs = 0) {
    if (disposed || !modulesReady || !st) return null;
    const phase = st.phase || '';
    const cCount = st.champions && typeof st.champions.size === 'number' ? st.champions.size : 0;
    const sCount = st.scores && typeof st.scores.size === 'number' ? st.scores.size : 0;
    const me = st.champions && st.champions.get ? st.champions.get(source.localId) : null;
    const localChamp = (me && me.champ) || '';
    if (
      phase === lastPreloadPhase &&
      cCount === lastPreloadChampCount &&
      sCount === lastPreloadScoreCount &&
      localChamp === lastPreloadLocalChamp &&
      (phase === 'playing' || (nowMs > 0 && (nowMs - lastPreloadCheckMs) < 500))
    ) {
      return null;
    }
    lastPreloadPhase = phase;
    lastPreloadChampCount = cCount;
    lastPreloadScoreCount = sCount;
    lastPreloadLocalChamp = localChamp;
    lastPreloadCheckMs = nowMs || performance.now();

    let missing = null;
    const collect = (c) => {
      if (!c || !c.champ || preloadedMatchChamps.has(c.champ)) return;
      preloadedMatchChamps.add(c.champ);
      if (!missing) missing = [];
      missing.push(c.champ);
    };
    if (st.champions && st.champions.forEach) st.champions.forEach(collect);
    if (st.scores && st.scores.forEach) st.scores.forEach(collect);
    if (!missing) return null;
    const tasks = [];
    if (mods.units && typeof mods.units.preloadChampions === 'function') {
      tasks.push(mods.units.preloadChampions(missing));
    }
    if (mods.fx && typeof mods.fx.preloadSkills === 'function') {
      tasks.push(mods.fx.preloadSkills(missing));
    }
    if (bootReady && mods.fx && typeof mods.fx.queueMatchWarmup === 'function') {
      mods.fx.queueMatchWarmup(missing);
    }
    if (!tasks.length) return null;
    const p = Promise.all(tasks);
    p.then(() => { if (!disposed) depthLayersDirty = true; }).catch(() => {});
    return p;
  }

  // Scratch warmup scenes for pre-compiling EffectComposer passes, depth pre-pass variants,
  // and WebGLShadowMap depth permutations (Mesh / InstancedMesh / InstancedMesh+instanceColor / DoubleSide).
  const warmupQuadGeo = new THREE.PlaneGeometry(2, 2);
  const warmupQuadMesh = new THREE.Mesh(warmupQuadGeo, depthPrepassMat);
  const warmupQuadScene = new THREE.Scene();
  warmupQuadScene.add(warmupQuadMesh);
  const warmupQuadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  const _warmWhiteCol = new THREE.Color(1, 1, 1);
  const _warmClearCol = new THREE.Color();
  const warmupDepthScene = new THREE.Scene();
  const warmupDepthMesh = new THREE.Mesh(warmupQuadGeo, depthPrepassMat);
  warmupDepthMesh.frustumCulled = false;
  const warmupDepthInstMesh = new THREE.InstancedMesh(warmupQuadGeo, depthPrepassMat, 1);
  warmupDepthInstMesh.frustumCulled = false;
  const warmupDepthInstColMesh = new THREE.InstancedMesh(warmupQuadGeo, depthPrepassMat, 1);
  warmupDepthInstColMesh.frustumCulled = false;
  warmupDepthInstColMesh.setColorAt(0, _warmWhiteCol);
  warmupDepthScene.add(warmupDepthMesh, warmupDepthInstMesh, warmupDepthInstColMesh);

  const warmupShadowMatFront = new THREE.MeshBasicMaterial({ side: THREE.FrontSide });
  const warmupShadowMatDouble = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  const warmupShadowScene = new THREE.Scene();
  const warmupShadowMeshFront = new THREE.Mesh(warmupQuadGeo, warmupShadowMatFront);
  const warmupShadowMeshDouble = new THREE.Mesh(warmupQuadGeo, warmupShadowMatDouble);
  const warmupShadowInstFront = new THREE.InstancedMesh(warmupQuadGeo, warmupShadowMatFront, 1);
  const warmupShadowInstColFront = new THREE.InstancedMesh(warmupQuadGeo, warmupShadowMatFront, 1);
  warmupShadowInstColFront.setColorAt(0, _warmWhiteCol);
  const warmupShadowInstColDouble = new THREE.InstancedMesh(warmupQuadGeo, warmupShadowMatDouble, 1);
  warmupShadowInstColDouble.setColorAt(0, _warmWhiteCol);
  const warmupShadowMeshes = [
    warmupShadowMeshFront,
    warmupShadowMeshDouble,
    warmupShadowInstFront,
    warmupShadowInstColFront,
    warmupShadowInstColDouble,
  ];
  for (let i = 0; i < warmupShadowMeshes.length; i++) {
    warmupShadowMeshes[i].castShadow = true;
    warmupShadowMeshes[i].frustumCulled = false;
    warmupShadowScene.add(warmupShadowMeshes[i]);
  }
  const warmupInstMeshes = [
    warmupDepthInstMesh,
    warmupDepthInstColMesh,
    warmupShadowInstFront,
    warmupShadowInstColFront,
    warmupShadowInstColDouble,
  ];

  const _warmCtx = { state: null, srvNow: 0, dtSec: 0, t: 0, camera: null, clock };
  const _warmShadowLights = [];
  let structuresWarmed = false;

  const collectActiveMatchChamps = (st) => {
    const out = [];
    if (!st) return out;
    const seen = new Set();
    const add = (c) => {
      if (!c || !c.champ || seen.has(c.champ)) return;
      seen.add(c.champ);
      out.push(c.champ);
    };
    if (st.champions && typeof st.champions.forEach === 'function') st.champions.forEach(add);
    if (st.scores && typeof st.scores.forEach === 'function') st.scores.forEach(add);
    return out;
  };

  // Run initial units.sync() + 1-shot dormant structure ring/beam/dome instantiation before gl.compile(scene, cam)
  // so ChampView matPbr, HpBars, ChampIcons, instanced batches, and structure shaders are all in the scene graph.
  const warmInitialUnitsAndStructures = (st, forceStructures = false) => {
    if (disposed || !st || !modulesReady || !camBox || !camBox.camera) return;
    try { camBox.update(0, 0); } catch (_) { /* ignore */ }
    _warmCtx.state = st;
    _warmCtx.srvNow = source && typeof source.srvNow === 'function' ? source.srvNow() : Date.now();
    _warmCtx.dtSec = 0;
    _warmCtx.t = clock.t / 1000;
    _warmCtx.camera = camBox.camera;
    _warmCtx.clock = clock;
    if (mods.world && typeof mods.world.update === 'function') {
      try { mods.world.update(_warmCtx); } catch (_) { /* ignore */ }
    }
    if (mods.units && typeof mods.units.sync === 'function') {
      const myId = source ? source.localId : null;
      const me = myId && st.champions && typeof st.champions.get === 'function' ? st.champions.get(myId) : null;
      if ((!structuresWarmed || forceStructures) && me && Number.isFinite(me.x) && Number.isFinite(me.y)) {
        const wuStructs = new Map();
        wuStructs.set('__wu_tower', {
          id: '__wu_tower',
          kind: 'tower',
          team: me.team === 'red' ? 'blue' : 'red',
          x: me.x + 120,
          y: me.y,
          hp: 3000,
          maxHp: 3000,
          alive: true,
          invulnerable: true,
          targetId: myId,
        });
        try {
          mods.units.sync({
            phase: st.phase,
            startedAt: st.startedAt,
            objectivesJson: st.objectivesJson,
            champions: st.champions,
            units: st.units,
            structures: wuStructs,
          }, 0, 0, null, null);
          structuresWarmed = true;
        } catch (_) { /* ignore */ }
      }
      try { mods.units.sync(st, 0, 0, null, _warmCtx); } catch (_) { /* ignore */ }
    }
  };

  const compilePassMaterial = (mat, target) => {
    if (!mat || disposed || !gl || typeof gl.compile !== 'function') return;
    gl.setRenderTarget(target || null);
    warmupQuadMesh.material = mat;
    gl.compile(warmupQuadScene, warmupQuadCam);
  };

  const containsVisibleLight = (node) => {
    if (!node || !node.visible) return false;
    if (node.isLight) return true;
    const ch = node.children;
    for (let i = 0; i < ch.length; i++) {
      if (containsVisibleLight(ch[i])) return true;
    }
    return false;
  };

  async function warmupShaders(s) {
    if (disposed || !gl || !modulesReady || !camBox || !camBox.camera) return;
    const cfg = s || (quality && quality.settings) || {};
    const isLight = !!(cfg.lite || cfg.lodMode === 'low' || IS_MOBILE);
    // Key tracks only real shader-define axes (uHasDepth is a uniform and omitted).
    const key = `${isLight ? 'L' : 'H'}:${pipeline.iblEnabled ? 1 : 0}:${gl.shadowMap.enabled ? 1 : 0}:${pipeline.useComposer ? 1 : 0}:${compiledVariant.vfxLights}`;
    if (key === lastWarmupKey) return;
    if (warmupInFlight) {
      pendingWarmupSettings = cfg;
      return;
    }
    warmupInFlight = true;
    const prevTarget = typeof gl.getRenderTarget === 'function' ? gl.getRenderTarget() : null;
    const prevDepthTex = depthShared.tDepth.value;
    // Match the exact color render target used on Frame 1 so toneMapping and outputColorSpace defines hit the cache.
    const warmupTarget = (pipeline.useComposer && composer && composer.writeBuffer) ? composer.writeBuffer : null;
    try {
      const initSt = source && typeof source.state === 'function' ? source.state() : null;
      if (initSt && !disposed) {
        warmInitialUnitsAndStructures(initSt, lastWarmupKey !== '');
        syncAllDepthLayers();
      }
      if (disposed) return;

      depthShared.tDepth.value = dummyDepthTex;
      gl.setRenderTarget(warmupTarget);

      let compiledFullScene = false;
      // 1. Warm universal + match-scoped VFX shaders together with the full scene (world + units + structures + vfx).
      // Passing scene directly whenever a subtree holds lights prevents Three.js r160 gl.compile(sub, cam, scene)
      // from pushing scene lights twice (which doubled NUM_POINT_LIGHTS and missed the Frame 1 program cache).
      if (mods.fx && typeof mods.fx.warmup === 'function' && typeof gl.compile === 'function') {
        const syncGl = {
          compile: (obj, cam, sc) => {
            if (disposed || !gl) return undefined;
            gl.setRenderTarget(warmupTarget);
            const useCam = cam || camBox.camera;
            if (!compiledFullScene || !obj || obj === scene || (sc === scene && containsVisibleLight(obj))) {
              compiledFullScene = true;
              return gl.compile(scene, useCam);
            }
            return gl.compile(obj, useCam, sc || scene);
          },
        };
        await mods.fx.warmup(syncGl, camBox.camera, {
          scene,
          vfxRootGroup,
          light: isLight,
          force: lastWarmupKey !== '',
          champs: collectActiveMatchChamps(initSt),
          timeoutMs: isLight ? 350 : 1200,
        });
      }
      if (disposed) return;

      // 2. Ensure full scene (world.root + opaqueGroup + vfxRootGroup) is compiled even if fx.warmup was absent or skipped.
      if (!compiledFullScene && typeof gl.compile === 'function') {
        gl.setRenderTarget(warmupTarget);
        gl.compile(scene, camBox.camera);
      }
      if (disposed) return;

      // 3. Warm depth pre-pass across all 3 geometry permutations (Mesh, InstancedMesh, InstancedMesh + instanceColor).
      if (pipeline.depthEnabled && depthTarget && typeof gl.compile === 'function') {
        gl.setRenderTarget(depthTarget);
        gl.compile(warmupDepthScene, warmupQuadCam);
      }

      // 4. Pre-compile WebGLShadowMap depth pass across all 5 shadow-caster permutations so first wave entry
      // into the sun frustum never compiles RGBADepthPacking shaders mid-combat.
      if (gl.shadowMap.enabled && typeof gl.shadowMap.render === 'function') {
        _warmShadowLights.length = 0;
        scene.traverseVisible((o) => {
          if (o.isLight && o.castShadow) _warmShadowLights.push(o);
        });
        if (_warmShadowLights.length > 0) {
          const prevAuto = gl.shadowMap.autoUpdate;
          const prevClearAlpha = typeof gl.getClearAlpha === 'function' ? gl.getClearAlpha() : 1;
          if (typeof gl.getClearColor === 'function') gl.getClearColor(_warmClearCol);
          for (let i = 0; i < _warmShadowLights.length; i++) {
            const l = _warmShadowLights[i];
            l.updateMatrixWorld(true);
            if (l.target && typeof l.target.updateMatrixWorld === 'function') l.target.updateMatrixWorld(true);
          }
          warmupShadowScene.updateMatrixWorld(true);
          gl.shadowMap.needsUpdate = true;
          try {
            gl.shadowMap.render(_warmShadowLights, warmupShadowScene, camBox.camera);
          } catch (_) { /* ignore */ } finally {
            _warmShadowLights.length = 0;
            gl.shadowMap.autoUpdate = prevAuto;
            gl.shadowMap.needsUpdate = true;
            shadowFrame = 0;
            if (typeof gl.setClearColor === 'function') gl.setClearColor(_warmClearCol, prevClearAlpha);
          }
        }
      }

      // 5. Warm active EffectComposer post-processing passes cleanly.
      if (pipeline.useComposer && composer) {
        if (bloomPass) {
          compilePassMaterial(bloomPass.materialHighPassFilter, warmupTarget);
          if (Array.isArray(bloomPass.separableBlurMaterials)) {
            for (let i = 0; i < bloomPass.separableBlurMaterials.length; i++) {
              compilePassMaterial(bloomPass.separableBlurMaterials[i], warmupTarget);
            }
          }
          compilePassMaterial(bloomPass.compositeMaterial, warmupTarget);
          compilePassMaterial(bloomPass.blendMaterial, warmupTarget);
        }
        if (outputPass && outputPass.material) {
          if (outputPass._outputColorSpace !== gl.outputColorSpace || outputPass._toneMapping !== gl.toneMapping) {
            outputPass._outputColorSpace = gl.outputColorSpace;
            outputPass._toneMapping = gl.toneMapping;
            outputPass.material.defines = {
              SRGB_TRANSFER: '',
              ACES_FILMIC_TONE_MAPPING: '',
            };
            outputPass.material.needsUpdate = true;
          }
          compilePassMaterial(outputPass.material, null);
        }
        if (impactPass && impactPass.material) {
          compilePassMaterial(impactPass.material, null);
        }
      }
      warmupQuadMesh.material = depthPrepassMat;

      if (!disposed) lastWarmupKey = key;
    } catch (e) {
      console.warn('[Renderer] shader warmup skipped', e);
    } finally {
      warmupQuadMesh.material = depthPrepassMat;
      depthShared.tDepth.value = prevDepthTex || (depthTarget ? depthTarget.depthTexture : dummyDepthTex);
      if (!disposed) {
        try { gl.setRenderTarget(prevTarget); } catch (_) { /* ignore */ }
      }
      warmupInFlight = false;
      const next = pendingWarmupSettings;
      pendingWarmupSettings = null;
      if (next && !disposed) {
        warmupShaders(next);
      }
    }
  }

  quality = new Quality({
    level: opts.quality || qualityFromUrl(),
    auto: opts.autoQuality !== false && !/[?&]autoq=0/.test(location.search),
    limitMs: IS_MOBILE ? 30 : 26,
    onChange: applyQuality,
  });
  applyQuality(quality.settings, 'init');
  const onResize = () => resize();
  addEventListener('resize', onResize);

  const project = (wx, wy, worldY = 0, out = null) => {
    if (!camBox) {
      if (out) { out.x = 0; out.y = 0; out.visible = false; return out; }
      return { x: 0, y: 0, visible: false };
    }
    v3.set(wx * S, worldY, wy * S).project(camBox.camera);
    const { w, h } = size();
    const px = (v3.x * 0.5 + 0.5) * w;
    const py = (-v3.y * 0.5 + 0.5) * h;
    const vis = v3.z > -1 && v3.z < 1 && Math.abs(v3.x) <= 1.05 && Math.abs(v3.y) <= 1.05;
    if (out) { out.x = px; out.y = py; out.visible = vis; return out; }
    return { x: px, y: py, visible: vis };
  };
  const pick = (sx, sy) => {
    ndc.set(((sx - sz.left) / (sz.w || 1)) * 2 - 1, -((sy - sz.top) / (sz.h || 1)) * 2 + 1);
    ray.setFromCamera(ndc, camBox.camera);
    if (!ray.ray.intersectPlane(plane, hit)) return { ground: null, unitId: null };
    const ground = { x: hit.x / S, y: hit.z / S };
    let unitId = null;
    try { unitId = (mods.units && mods.units.pick && mods.units.pick(ground.x, ground.y)) || null; } catch (_) { /* ignore */ }
    return { ground, unitId };
  };

  const ready = (async () => {
    const [cW, cU, cF, cH, cI, cC] = await Promise.all([
      opt('../world/index.js', ['createWorld']), opt('../units/index.js', ['createUnits']), opt('../fx/router.js', ['createFx']),
      opt('../hud/hud.js', ['createHud']), opt('./Input.js', ['createInput']), opt('./Camera.js', ['createCamera']),
    ]);
    if (disposed) return;
    const base = { THREE, scene, source, mode, quality: quality.settings };
    if (cC) {
      try {
        const c = cC({ ...base, canvas });
        if (c && c.camera) {
          camBox.dispose();
          camBox = c;
          if (renderPass) renderPass.camera = camBox.camera;
          prevSavedSettings = SaveManager.getSettings();
          reducedMotion = !!prevSavedSettings.reducedMotion;
          if (typeof camBox.setLock === 'function') camBox.setLock(prevSavedSettings.camLock);
          if (typeof camBox.setEdgeSpeedMul === 'function') camBox.setEdgeSpeedMul(prevSavedSettings.camEdgeSpeed);
          if (typeof camBox.setShake === 'function') camBox.setShake(prevSavedSettings.shake);
          if (typeof camBox.setReducedMotion === 'function') camBox.setReducedMotion(reducedMotion);
        }
      } catch (e) { console.warn('[Renderer] Camera', e); }
    }
    // World mounts on root scene so makeLights() sets scene.fog & scene lights; its meshes sit outside vfxRootGroup.
    if (cW) mods.world = guard(() => cW({ ...base, scene, opaqueGroup, renderer: gl }));
    // Units mount opaque bodies on opaqueGroup and world-space overlays (HpBars, ChampIcons, hoverRing) on vfxRootGroup.
    if (cU) mods.units = guard(() => cU({ ...base, scene: opaqueGroup, rootScene: scene, opaqueGroup, vfxRootGroup, camera: camBox.camera, clock }));
    if (cF) {
      mods.fx = guard(() => cF({
        ...base,
        scene: vfxRootGroup,
        rootScene: scene,
        opaqueGroup,
        vfxRootGroup,
        camera: camBox.camera,
        units: mods.units,
        depthShared,
        bloomPass,
        impactPass,
        impactController,
        bloomPulse,
        setBloomEnabled,
        setReducedMotion,
        setPausedForScreenshot,
      }));
    }
    if (mods.fx) {
      if (reducedMotion) setReducedMotion(true);
      if (pausedForScreenshot) setPausedForScreenshot(true);
      if (mods.fx.setViewport) mods.fx.setViewport(sz.h * gl.getPixelRatio(), camBox.camera.fov);
    }
    // Input before HUD: the HUD buttons / minimap call into it.
    if (cI) mods.input = guard(() => cI({ canvas, source, pick, project, camera: camBox.camera, mode }));
    if (cH && opts.hud !== false) {
      const setQualityPreset = (q) => quality.set(q);
      const getQualityPreset = () => quality.level;
      mods.hud = guard(() => cH({
        source,
        project,
        mode,
        opts: {
          ...opts,
          input: mods.input,
          camera: camBox,
          setQuality: setQualityPreset,
          getQuality: getQualityPreset,
          setQualityPreset,
          getQualityPreset,
          setReducedMotion,
          getVisionCanvas: () => (mods.world && typeof mods.world.getVisionCanvas === 'function' ? mods.world.getVisionCanvas() : null),
          onBannerShow: (b) => { if (!disposed) playBannerAudio(b); },
        },
      }));
    }
    mods.cam = camBox;
    wire();
    applyQuality(quality.settings, 'modules');
    modulesReady = true;
    const initPreload = syncMatchPreloads(source && typeof source.state === 'function' ? source.state() : null);
    if (initPreload) {
      await initPreload.catch(() => {});
    }
    if (!disposed) {
      syncAllDepthLayers();
      await warmupShaders(quality.settings);
      if (quality && typeof quality.resetPacing === 'function') quality.resetPacing();
      bootReady = true;
    }
  })();
  // Glue between modules (kept here so the modules stay independent of each other).
  const offs = [];
  let endSfxPlayed = false, coreCollapseTriggered = false, lastAtkAt = 0, lastLocalCombatAt = 0, deadFilter = false;
  let camCx = 0, camCy = 0, camHalfW = 800, camRightX = 1, camRightZ = 0, camViewReady = false;
  const prevDead = new Map();
  const prevAlive = new Map();
  let prevLevel = 0, prevRecalling = false, prevMeHp = -1, prevTowerTargetMe = false;
  let prevRecallDur = 4000, prevRecallProg = 0, prevRecallX = 0, prevRecallY = 0;
  let lastTowerDownAnnAt = -1e9;
  let bgmAcc = 0, lastBgmState = '', bgmHoldUntil = 0;
  const BGM_EVAL_MS = 500; // 2 Hz adaptive BGM state evaluation
  const BGM_HOLD_MS = 3500; // 3.5 s hold hysteresis on combat BGM downgrades
  const BGM_RANK = { laning: 1, skirmish: 2, teamfight: 3, crunch: 4, boss: 5 };
  const AUDIO_SCAN_MS = 100; // 10 Hz world death/structure audio scan
  let audioScanAcc = AUDIO_SCAN_MS;
  const _spatialOut = { gain: 1, pan: 0, distNorm: 0, isLocal: false };
  const _pingSpatialOut = { gain: 0.72, pan: 0, distNorm: 0.25, isLocal: false };
  let _camPx = NaN, _camPy = NaN, _camPz = NaN;
  let _camQx = NaN, _camQy = NaN, _camQz = NaN, _camQw = NaN;
  let _camFov = NaN, _camAsp = NaN;

  function updateCamAudioView(force = false) {
    const cam = camBox && camBox.camera;
    if (!force && camViewReady && cam) {
      const p = cam.position, q = cam.quaternion;
      if (
        p.x === _camPx && p.y === _camPy && p.z === _camPz &&
        q.x === _camQx && q.y === _camQy && q.z === _camQz && q.w === _camQw &&
        cam.fov === _camFov && cam.aspect === _camAsp
      ) {
        return view;
      }
    }
    if (cam) {
      const p = cam.position, q = cam.quaternion;
      _camPx = p.x; _camPy = p.y; _camPz = p.z;
      _camQx = q.x; _camQy = q.y; _camQz = q.z; _camQw = q.w;
      _camFov = cam.fov; _camAsp = cam.aspect;
      // Camera world-space horizontal right axis (matrixWorld col 0 projected onto XZ) avoids behind-camera pan inversion.
      if (typeof cam.updateMatrixWorld === 'function') cam.updateMatrixWorld();
      const me = cam.matrixWorld && cam.matrixWorld.elements;
      if (me) {
        const rx = me[0];
        const rz = me[2];
        const rLen = Math.hypot(rx, rz);
        if (rLen > 1e-4) {
          camRightX = rx / rLen;
          camRightZ = rz / rLen;
        } else {
          camRightX = 1;
          camRightZ = 0;
        }
      }
    }
    cameraView();
    camCx = view.x + view.width * 0.5;
    camCy = view.y + view.height * 0.5;
    camHalfW = Math.max(400, view.width * 0.5);
    camViewReady = true;
    return view;
  }

  function spatialAt(x, y, isLocal) {
    if (!Number.isFinite(x) || !Number.isFinite(y)) {
      if (!isLocal) return null;
      _spatialOut.gain = 1;
      _spatialOut.pan = 0;
      _spatialOut.distNorm = 0;
      _spatialOut.isLocal = true;
      return _spatialOut;
    }
    if (!camViewReady) updateCamAudioView(true);
    const dx = x - camCx;
    const dy = y - camCy;
    const panSpan = Math.max(550, camHalfW * 1.15);
    const rawPan = Math.max(-0.85, Math.min(0.85, ((dx * camRightX + dy * camRightZ) / panSpan) * 0.85));
    if (isLocal) {
      _spatialOut.gain = 1;
      _spatialOut.pan = Math.abs(rawPan) < 0.12 ? 0 : rawPan * 0.5;
      _spatialOut.distNorm = 0;
      _spatialOut.isLocal = true;
      return _spatialOut;
    }
    const d = Math.hypot(dx, dy);
    if (d > AUDIO_CULL_DIST) return null;
    const distNorm = Math.max(0, Math.min(1, d / AUDIO_CULL_DIST));
    const t = 1 - distNorm;
    _spatialOut.gain = 0.01 + 0.75 * t * t;
    _spatialOut.pan = rawPan;
    _spatialOut.distNorm = distNorm;
    _spatialOut.isLocal = false;
    return _spatialOut;
  }

  function triggerCoreEvent(st, coreStruct) {
    if (coreCollapseTriggered || !st) return;
    let core = coreStruct || null;
    if (!core && st.structures && st.structures.forEach) {
      st.structures.forEach((s) => {
        if (core || !s || s.kind !== 'core') return;
        const dead = s.alive === false || (s.hp != null && s.hp <= 0);
        if (dead || (st.winner && s.team && s.team !== st.winner)) core = s;
      });
    }
    if (!core || !Number.isFinite(core.x) || !Number.isFinite(core.y)) return;
    coreCollapseTriggered = true;
    const winner = st.winner || (core.team === 'blue' ? 'red' : 'blue');
    try { camBox && typeof camBox.focusEvent === 'function' && camBox.focusEvent(core.x, core.y, { zoom: 14.5, dur: 3.0 }); } catch (_) { /* ignore */ }
    try { mods.fx && typeof mods.fx.triggerCoreCollapse === 'function' && mods.fx.triggerCoreCollapse(core.x, core.y, winner); } catch (_) { /* ignore */ }
  }

  function inferAnnouncerCue(b) {
    if (!b) return '';
    if (b.cue) return String(b.cue).toLowerCase();
    const title = String(b.title || '');
    if (/penta/i.test(title)) return 'penta';
    if (/quadra/i.test(title)) return 'quadra';
    if (/triple/i.test(title)) return 'triple';
    if (/double/i.test(title)) return 'double';
    if (/first blood/i.test(title)) return 'first_blood';
    if (/shutdown/i.test(title)) return 'shutdown';
    if (/\bace\b/i.test(title)) return 'ace';
    if (/rampage|unstoppable|godlike|legendary|killing spree|dominating|streak/i.test(title)) return 'streak';
    if (/release soul|sprint soul/i.test(title)) return 'release_soul';
    if (/ci runner|herald/i.test(title)) return 'herald';
    if (/plates? fall|plating.*fallen|firewall plating/i.test(title)) return 'plates_fall';
    if (/(deploy gate|inhibitor).*(respawned|online|restored)/i.test(title)) return 'inhib_respawn';
    if (/(deploy gate|inhibitor).*(soon|respawning)/i.test(title)) return 'inhib_soon';
    if (/deploy gate|inhibitor/i.test(title)) return 'inhib_down';
    if (/deadline/i.test(title)) return 'deadline';
    if (/golden bug/i.test(title)) return 'golden';
    if (/crunch/i.test(title)) return 'crunch';
    if (/firewall|tower|server rack/i.test(title)) return 'tower_down';
    return '';
  }

  function playBannerAudio(b) {
    if (!b) return;
    const cue = inferAnnouncerCue(b);
    if (cue === 'match_end') return;
    if (cue === 'tower_down' && performance.now() - lastTowerDownAnnAt < 2500) return;
    const st = source && source.state ? source.state() : null;
    const me = st && st.champions && st.champions.get ? st.champions.get(source.localId) : null;
    const annOpts = {};
    const title = String(b.title || '');
    if (me && (cue === 'tower_down' || cue === 'inhib_down' || cue === 'inhib_soon' || cue === 'inhib_respawn')) {
      if (me.team === 'blue' && /startup/i.test(title)) annOpts.ours = true;
      else if (me.team === 'red' && /megacorp|enterprise/i.test(title)) annOpts.ours = true;
      else if (b.team) annOpts.ours = b.team === me.team;
    } else if (me && b.team) {
      annOpts.ours = b.team === me.team;
    }
    if (Number.isFinite(b.streak)) annOpts.streak = b.streak;
    if (Number.isFinite(b.bounty)) annOpts.bounty = b.bounty;
    try {
      if (cue && typeof AudioManager.announcer === 'function') {
        const played = AudioManager.announcer(cue, annOpts);
        if (played !== false) return;
      }
      if (/ultimate|unlocked|level up|augment/i.test(title)) {
        if (AudioManager.augProc) AudioManager.augProc();
        else AudioManager.levelUp?.();
      } else if (b.big) {
        AudioManager.combo?.(2);
      } else {
        AudioManager.uiClick?.();
      }
    } catch (_) { /* ignore */ }
  }

  function deriveBgmState(st, srvNow) {
    if (storyClearedWon) return 'victory';
    if (!st) return 'lobby';
    const ph = st.phase;
    if (!ph || ph === 'lobby' || ph === 'room' || ph === 'select' || ph === 'loading') return 'lobby';
    if (ph === 'ended' || st.winner) {
      const meEnd = st.champions && st.champions.get ? st.champions.get(source.localId) : null;
      const won = !meEnd || !!(st.winner && meEnd.team === st.winner);
      return won ? 'victory' : 'ended';
    }
    if (ph !== 'playing') return 'lobby';
    const me = st.champions && st.champions.get ? st.champions.get(source.localId) : null;
    const fx = me && !me.dead ? me.x : camCx;
    const fy = me && !me.dead ? me.y : camCy;
    const myTeam = me ? me.team : '';
    let nearTotal = 0, nearBlue = 0, nearRed = 0, enemyNear = 0;
    if (st.champions && st.champions.forEach) {
      st.champions.forEach((c) => {
        if (!c || c.dead) return;
        const d = Math.hypot(c.x - fx, c.y - fy);
        if (d <= 1500) {
          nearTotal++;
          if (c.team === 'blue') nearBlue++;
          else if (c.team === 'red') nearRed++;
        }
        if (myTeam && c.team !== myTeam && d <= 1400) enemyNear++;
      });
    }
    let bossEngaged = false;
    if (st.units && st.units.forEach) {
      st.units.forEach((u) => {
        if (bossEngaged || !u || u.alive === false) return;
        const isStoryBoss = !!(u._story && ((typeof u.kind === 'string' && u.kind.startsWith('boss_')) || (u._spec && u._spec.boss)));
        if (isStoryBoss) {
          if (u._aggro || (u.maxHp > 0 && u.hp < u.maxHp * 0.995) || Math.hypot(u.x - fx, u.y - fy) <= 1350) {
            bossEngaged = true;
          }
          return;
        }
        if (u.kind !== 'deadline' && u.kind !== 'golden' && u.kind !== 'herald') return;
        if (u.maxHp > 0 && u.hp < u.maxHp * 0.99 && Math.hypot(u.x - fx, u.y - fy) <= 1600) {
          bossEngaged = true;
        }
      });
    }
    if (bossEngaged) return 'boss';
    if (st.startedAt > 0 && srvNow > 0 && (srvNow - st.startedAt) >= CRUNCH_MS) return 'crunch';
    if ((st.buffBlue === 'deadline' && srvNow < (st.buffBlueUntil || 0)) || (st.buffRed === 'deadline' && srvNow < (st.buffRedUntil || 0))) {
      return 'teamfight';
    }
    if (nearTotal >= 4 && nearBlue >= 1 && nearRed >= 1) return 'teamfight';
    if ((Date.now() - lastLocalCombatAt <= 6000) || enemyNear >= 2) return 'skirmish';
    return 'laning';
  }

  function updateAdaptiveBgm(st, srvNow) {
    const music = AudioManager && AudioManager.music;
    if (!music) return;
    const me = st && st.champions && st.champions.get ? st.champions.get(source.localId) : null;
    const isDeadPlaying = !!(me && me.dead && st && st.phase === 'playing');
    try { music.setDeadMuffle?.(isDeadPlaying); } catch (_) { /* ignore */ }
    const next = deriveBgmState(st, srvNow);
    const nowMs = performance.now();
    const curRank = BGM_RANK[lastBgmState] || 0;
    const nextRank = BGM_RANK[next] || 0;
    if (next === lastBgmState) {
      if (curRank > 1) bgmHoldUntil = nowMs + BGM_HOLD_MS;
      return;
    }
    if (curRank > 0 && nextRank > 0 && nextRank < curRank && nowMs < bgmHoldUntil) {
      // 3.5 s hold hysteresis on combat state downgrades prevents thrashing across proximity thresholds.
      return;
    }
    lastBgmState = next;
    bgmHoldUntil = nextRank > 1 ? nowMs + BGM_HOLD_MS : 0;
    try { music.setState?.(next); } catch (_) { /* ignore */ }
  }

  let _aggroMe = null;
  let _aggroHit = false;
  const checkTowerAggroStruct = (s) => {
    if (_aggroHit || !s || s.kind === 'inhibitor') return;
    const alive = s.alive !== false && (s.hp == null || s.hp > 0);
    if (!alive || !_aggroMe || s.team === _aggroMe.team) return;
    if (s.targetId === source.localId) _aggroHit = true;
  };

  function syncStateAudio(st, srvNow, scanWorld = true) {
    if (!st) return;
    if (st.phase === 'lobby' || st.phase === 'select' || st.phase === 'loading') {
      if (prevDead.size) prevDead.clear();
      if (prevAlive.size) prevAlive.clear();
      prevLevel = 0;
      prevMeHp = -1;
      prevTowerTargetMe = false;
      if (prevRecalling) {
        prevRecalling = false;
        try { AudioManager.stopRecallChannel?.(); } catch (_) { /* ignore */ }
      }
      if (coreCollapseTriggered) {
        coreCollapseTriggered = false;
        try { camBox && typeof camBox.clearFocusEvent === 'function' && camBox.clearFocusEvent(); } catch (_) { /* ignore */ }
      }
      endSfxPlayed = false;
      return;
    }
    const me = st.champions && st.champions.get ? st.champions.get(source.localId) : null;
    if (me && !me.dead && st.phase === 'playing' && st.structures && st.structures.forEach) {
      _aggroMe = me;
      _aggroHit = false;
      st.structures.forEach(checkTowerAggroStruct);
      _aggroMe = null;
      if (_aggroHit && !prevTowerTargetMe) {
        try { AudioManager.towerAggro?.(); } catch (_) { /* ignore */ }
      }
      prevTowerTargetMe = _aggroHit;
    } else {
      prevTowerTargetMe = false;
    }
    if (scanWorld && st.champions && st.champions.forEach) {
      st.champions.forEach((c, key) => {
        if (!c) return;
        const id = c.id || key;
        const dead = !!c.dead;
        const wasDead = prevDead.get(id);
        prevDead.set(id, dead);
        if (wasDead === false && dead) {
          if (id === source.localId) {
            const sp = spatialAt(c.x, c.y, true);
            try { AudioManager.teamDeath?.(true, sp); } catch (_) { /* ignore */ }
          } else {
            const sp = spatialAt(c.x, c.y, false);
            if (sp) {
              try { AudioManager.teamDeath?.(false, sp); } catch (_) { /* ignore */ }
            }
          }
        }
      });
    }
    if (scanWorld && st.structures && st.structures.forEach) {
      st.structures.forEach((s, key) => {
        if (!s) return;
        const id = s.id || key;
        const alive = s.alive !== false && (s.hp == null || s.hp > 0);
        const wasAlive = prevAlive.get(id);
        prevAlive.set(id, alive);
        if (wasAlive === true && !alive) {
          const isCore = s.kind === 'core';
          const isInhib = s.kind === 'inhibitor';
          const sp = spatialAt(s.x, s.y, false);
          if (isCore) {
            triggerCoreEvent(st, s);
            try { AudioManager.structureCollapse?.(true, sp); } catch (_) { /* ignore */ }
          } else {
            if (sp) {
              try { AudioManager.structureCollapse?.(false, sp); } catch (_) { /* ignore */ }
            }
            // Skip tower_down for inhibitors so inhib_down handles announcement without double-playing.
            if (!isInhib) {
              lastTowerDownAnnAt = performance.now();
              try { AudioManager.announcer?.('tower_down', { ours: !!(me && s.team === me.team) }); } catch (_) { /* ignore */ }
            }
          }
        }
      });
    }
    if (me) {
      if (!me.dead && prevMeHp > 0 && me.hp < prevMeHp - 1) {
        lastLocalCombatAt = Date.now();
      }
      prevMeHp = me.dead ? -1 : (me.hp || 0);
      const lv = me.level || 1;
      if (prevLevel > 0 && lv > prevLevel) {
        try { AudioManager.levelUp?.(); } catch (_) { /* ignore */ }
      }
      prevLevel = lv;
      const recalling = !me.dead && (!!me.recalling || (me.recallUntil || 0) > srvNow);
      if (!prevRecalling && recalling) {
        prevRecallDur = Math.max(800, (me.recallUntil || 0) - srvNow);
        prevRecallProg = 0;
        prevRecallX = me.x;
        prevRecallY = me.y;
        try { AudioManager.recallStart?.(); } catch (_) { /* ignore */ }
        try { AudioManager.recallChannelUpdate?.(0); } catch (_) { /* ignore */ }
      } else if (recalling) {
        const rem = Math.max(0, (me.recallUntil || 0) - srvNow);
        const prog = Math.max(0, Math.min(1, 1 - rem / Math.max(800, prevRecallDur)));
        prevRecallProg = prog;
        prevRecallX = me.x;
        prevRecallY = me.y;
        try { AudioManager.recallChannelUpdate?.(prog); } catch (_) { /* ignore */ }
      } else if (prevRecalling && !recalling) {
        const f = source.world && source.world.fountain && source.world.fountain[me.team];
        const nearFountain = !!(f && Math.hypot(me.x - f.x, me.y - f.y) < 480);
        const teleported = Math.hypot(me.x - prevRecallX, me.y - prevRecallY) > 450;
        if (!me.dead && (nearFountain || teleported || prevRecallProg >= 0.90)) {
          try { AudioManager.recallDone?.(); } catch (_) { /* ignore */ }
        } else {
          try { AudioManager.recallCancel?.(); } catch (_) { /* ignore */ }
        }
        prevRecallProg = 0;
      }
      prevRecalling = recalling;
    } else {
      prevLevel = 0;
      prevMeHp = -1;
      if (prevRecalling) {
        prevRecalling = false;
        try { AudioManager.stopRecallChannel?.(); } catch (_) { /* ignore */ }
      }
    }
  }

  function checkPhaseEndSfx(st) {
    if (!st) return;
    if (st.phase !== 'ended' && !st.winner) return;
    if (st.winReason !== 'rollback') {
      triggerCoreEvent(st, null);
    }
    if (endSfxPlayed) return;
    endSfxPlayed = true;
    try {
      const me = st.champions && st.champions.get && st.champions.get(source.localId);
      const won = !me || !!(st.winner && me.team === st.winner);
      if (won) AudioManager.victory?.();
      else AudioManager.failure?.();
    } catch (_) { /* ignore */ }
  }

  function wire() {
    try { AudioManager.applySaved?.(); } catch (_) { /* ignore */ }
    const initSt = source && source.state ? source.state() : null;
    lastBgmState = deriveBgmState(initSt, source && source.srvNow ? source.srvNow() : 0);
    try { AudioManager.music?.start?.(lastBgmState); } catch (_) { /* ignore */ }

    const offSettings = SaveManager.onSettingsChange((s) => {
      if (disposed || !s) return;
      if (camBox) {
        if (s.camLock !== prevSavedSettings.camLock && typeof camBox.setLock === 'function') camBox.setLock(s.camLock);
        if (typeof camBox.setEdgeSpeedMul === 'function') camBox.setEdgeSpeedMul(s.camEdgeSpeed);
        if (typeof camBox.setShake === 'function') camBox.setShake(s.shake);
      }
      setReducedMotion(s.reducedMotion);
      applyColorblindClass(s.colorblind);
      if (s.quality && s.quality !== prevSavedSettings.quality && s.quality !== quality.level) {
        quality.set(s.quality);
      }
      prevSavedSettings = s;
    });
    if (typeof offSettings === 'function') offs.push(offSettings);

    if (source && typeof source.on === 'function') {
      const offStoryAudio = source.on('story', (m) => {
        if (disposed || !m) return;
        if (m.k === 'cleared') {
          storyClearedWon = true;
          lastBgmState = 'victory';
          try { AudioManager.music?.setState?.('victory'); } catch (_) { /* ignore */ }
        } else if (m.k === 'say') {
          try { AudioManager.duckForDialogue?.(900); } catch (_) { /* ignore */ }
        }
      });
      if (typeof offStoryAudio === 'function') offs.push(offStoryAudio);
    }

    const { input, hud, units } = mods;
    if (input && hud) {
      input.isBlocked = () => { const a = document.activeElement; return !!(a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA')) || !!(hud.scoreboardOpen && hud.scoreboardOpen()); }; // shop/info panels do not block hotkeys (P / C / Esc must be able to close them)
      input.isHoverBlocked = () => !!(hud.panelOpen && hud.panelOpen()) || !!(hud.scoreboardOpen && hud.scoreboardOpen()) || !!(hud.isPauseOpen && hud.isPauseOpen());
      input.hooks.toast = (m, color, iconKey) => hud.toast && hud.toast(m, color, iconKey);
      input.hooks.scoreboard = (on) => hud.setScoreboard && hud.setScoreboard(on);
      input.hooks.escape = () => {
        if (hud.isPauseOpen && hud.isPauseOpen()) { hud.togglePause?.(); return; }
        const sbOpen = !!(hud.scoreboardOpen && hud.scoreboardOpen());
        const panOpen = !!(hud.panelOpen && hud.panelOpen());
        if (sbOpen || panOpen) {
          if (hud.setScoreboard) hud.setScoreboard(false);
          if (hud.closePanels) hud.closePanels();
        } else {
          hud.togglePause?.();
        }
      };
      input.hooks.shop = () => hud.toggleShop && hud.toggleShop();
      input.hooks.info = () => hud.toggleInfo && hud.toggleInfo();
      Object.defineProperty(input.hooks, 'pingWheel', {
        get: () => (mods.hud && mods.hud.pingWheel) || null,
        configurable: true,
      });
      Object.defineProperty(input.hooks, 'emoteWheel', {
        get: () => (mods.hud && mods.hud.emoteWheel) || null,
        configurable: true,
      });
      input.hooks.minimapScreenToWorld = (clientX, clientY) => (
        mods.hud && typeof mods.hud.minimapScreenToWorld === 'function'
          ? mods.hud.minimapScreenToWorld(clientX, clientY)
          : null
      );
      input.hooks.setTargetChampsOnly = (active) => {
        if (mods.hud && typeof mods.hud.setTargetChampsOnly === 'function') {
          mods.hud.setTargetChampsOnly(active);
        }
      };
      // chat: Enter is handled by hud/feed.js itself (window keydown), so no hooks.chat here.
    } else if (input) {
      input.hooks.toast = (m) => toast(typeof m === 'string' ? m : (m && m.text) || '');
    }
    if (input) {
      input.hooks.clickMark = (x, y, attackOrColor) => mods.fx?.clickMark?.(x, y, attackOrColor);
    }
    if (input && units) {
      input.hooks.hoverPick = (x, y) => units.pickAny(x, y);
      input.hooks.setHover = (info) => units.setHover(info);
    }
    if (source.on) {
      const sfxAt = Object.create(null);
      const sfxKey = (base, local) => (local ? `${base}:L` : `${base}:R`);
      const sfx = (key, minMs, fn) => {
        const nowMs = performance.now();
        if (nowMs - (sfxAt[key] || -1e9) < minMs) return;
        sfxAt[key] = nowMs;
        try { fn(); } catch (_) { /* ignore */ }
      };
      const sub = (t, fn) => { const o = source.on(t, (m) => { if (!disposed) { try { fn(m); } catch (e) { console.error('[Renderer] glue', t, e); } } }); if (typeof o === 'function') offs.push(o); };
      sub('atk', (arr) => {
        if (!Array.isArray(arr)) return;
        const st = source.state && source.state();
        for (const a of arr) {
          if (!a) continue;
          if (units) { units.attack(a.f, a.t); units.flash(a.t); }
          const isLocal = a.f === source.localId;
          const isTargetMe = a.t === source.localId;
          if (isLocal) { lastAtkAt = Date.now(); lastLocalCombatAt = lastAtkAt; }
          else if (isTargetMe) { lastLocalCombatAt = Date.now(); }

          const attacker = st?.champions?.get?.(a.f) || null;
          if (attacker || isLocal) {
            const sp = spatialAt(attacker ? attacker.x : NaN, attacker ? attacker.y : NaN, isLocal);
            if (!sp) continue;
            sfx(isLocal ? 'atk_me' : 'atk_near', isLocal ? 90 : 140, () => {
              if (AudioManager.champAttack) AudioManager.champAttack(attacker?.champ || '', !!a.r, sp, isLocal);
              else if (isLocal) AudioManager.smashHit?.();
            });
            continue;
          }

          const structAtt = st?.structures?.get?.(a.f) || null;
          if (structAtt) {
            const sp = spatialAt(structAtt.x, structAtt.y, isTargetMe);
            if (!sp) continue;
            if (structAtt.kind === 'core') {
              sfx(sfxKey('coreShot', isTargetMe), isTargetMe ? 130 : 210, () => AudioManager.coreShot?.(sp, isTargetMe));
            } else {
              sfx(sfxKey('towerShot', isTargetMe), isTargetMe ? 120 : 190, () => AudioManager.towerShot?.(sp, isTargetMe));
            }
            continue;
          }

          const unitAtt = st?.units?.get?.(a.f) || null;
          if (unitAtt) {
            const k = unitAtt.kind || '';
            if (k === 'deadline' || k === 'golden' || k === 'herald') {
              const sp = spatialAt(unitAtt.x, unitAtt.y, isTargetMe);
              if (sp) {
                sfx(sfxKey('bossAtk', isTargetMe), isTargetMe ? 150 : 220, () => AudioManager.bossAttack?.(sp, isTargetMe));
              }
            } else if (
              k !== 'melee' && k !== 'ranged' && k !== 'siege' && k !== 'super' &&
              (unitAtt.team === 'neutral' || unitAtt.campId || k === 'small' || k === 'medium' || k === 'big')
            ) {
              const sp = spatialAt(unitAtt.x, unitAtt.y, isTargetMe);
              if (sp) {
                sfx(sfxKey('jungleAtk', isTargetMe), isTargetMe ? 140 : 220, () => AudioManager.jungleAttack?.(sp));
              }
            }
          }
        }
      });
      sub('fx', (m) => {
        if (!m) return;
        if (units) {
          if ((m.k === 'hit' || m.k === 'knock') && m.id != null) units.flash(m.id);
          else if (m.k === 'dash' && m.sid != null) units.lunge(m.sid);
        }
        const srcId = m.sid != null ? m.sid : m.casterId;
        const isLocalSrc = srcId === source.localId;
        const isLocalTgt = m.id === source.localId;
        if (isLocalSrc && OFFENSIVE_FX.has(m.k)) { lastAtkAt = Date.now(); lastLocalCombatAt = lastAtkAt; }
        if (m.k === 'hit' && isLocalTgt) lastLocalCombatAt = Date.now();
        const st = source.state && source.state();
        const ch = srcId != null ? st?.champions?.get?.(srcId) : null;
        const tgt = m.id != null ? (st?.champions?.get?.(m.id) || st?.units?.get?.(m.id) || st?.structures?.get?.(m.id) || null) : null;
        const preferTgtPos = m.k === 'hit' || m.k === 'knock' || m.k === 'ccBreak';
        const fallbackEnt = preferTgtPos ? (tgt || ch) : (ch || tgt);
        const fxX = Number.isFinite(m.x) ? m.x : (Number.isFinite(m.x1) ? m.x1 : (Number.isFinite(m.x0) ? m.x0 : fallbackEnt?.x));
        const fxY = Number.isFinite(m.y) ? m.y : (Number.isFinite(m.y1) ? m.y1 : (Number.isFinite(m.y0) ? m.y0 : fallbackEnt?.y));
        const isLocal = isLocalSrc || isLocalTgt;
        const sp = spatialAt(fxX, fxY, isLocal);
        if (!sp) return;

        if (m.k === 'hit') {
          if (isLocalTgt) {
            sfx('hit:L', 180, () => (AudioManager.hit ? AudioManager.hit(sp, true) : AudioManager.smashHit?.()));
          }
          if (isLocalSrc && !isLocalTgt) {
            const targetKind = st?.champions?.has?.(m.id)
              ? 'champ'
              : (st?.structures?.has?.(m.id) ? 'struct' : 'minion');
            sfx('hitConfirm:L', 65, () => AudioManager.hitConfirm?.(targetKind, !!m.crit, sp));
          }
          return;
        }
        if (m.k === 'trapTrigger' || ((m.k === 'trapEnd' || m.k === 'objEnd') && (m.boom || m.trigger))) {
          sfx(sfxKey('trap', isLocal), isLocal ? 95 : 130, () => AudioManager.trapTrigger?.(sp));
          return;
        }
        if (m.k === 'tp') {
          sfx(sfxKey('portal', isLocal), isLocal ? 120 : 160, () => {
            if (AudioManager.portalWarp) AudioManager.portalWarp(sp);
            else AudioManager.champSkill?.({ champId: ch?.champ || '', slot: m.slot || '', kind: 'blink', color: m.color, spatial: sp, isLocal });
          });
          return;
        }
        if (m.k === 'knock' || m.k === 'airborne' || m.k === 'pull') {
          const isWall = !!m.wall;
          sfx(sfxKey('knock', isLocal), isLocal ? 110 : 160, () => {
            if (AudioManager.knock) AudioManager.knock(isWall, sp);
            else if (isWall) AudioManager.champSkill?.({ champId: ch?.champ || '', kind: 'knock', wall: true, color: m.color, spatial: sp, isLocal });
          });
          return;
        }
        if (m.k === 'ccBreak') {
          sfx(sfxKey('ccBreak', isLocal), isLocal ? 110 : 170, () => AudioManager.ccBreak?.(sp));
          return;
        }
        if (m.k === 'itemAct') {
          if (m.item === 'stasis') sfx(sfxKey('itemStasis', isLocal), 180, () => AudioManager.itemStasis?.(sp));
          else if (m.item === 'cleanse') sfx(sfxKey('itemCleanse', isLocal), 180, () => AudioManager.itemCleanse?.(sp));
          else if (m.item === 'veil') sfx(sfxKey('itemVeil', isLocal), 180, () => AudioManager.itemVeil?.(sp));
          return;
        }
        if (m.k === 'itemProc') {
          const procKind = m.proc || m.kind || '';
          if (procKind === 'crit' || procKind === 'crit3') {
            sfx(sfxKey('critHit', isLocal), isLocal ? 85 : 120, () => (AudioManager.itemProc ? AudioManager.itemProc(procKind, sp) : AudioManager.critHit?.(sp)));
          } else if (procKind === 'anti_shield' && m.broke) {
            sfx(sfxKey('shieldBreak', isLocal), isLocal ? 120 : 160, () => (AudioManager.shieldBreak ? AudioManager.shieldBreak(sp) : AudioManager.itemProc?.('anti_shield', sp)));
          } else if (procKind === 'lifeline' || procKind === 'overclock' || procKind === 'execute' || procKind === 'anti_shield' || procKind === 'grievous') {
            sfx(sfxKey(`item_${procKind}`, isLocal), isLocal ? 120 : 190, () => AudioManager.itemProc?.(procKind, sp));
          }
          return;
        }
        if (m.k === 'augProc') {
          sfx(sfxKey('augProc', isLocal), isLocal ? 140 : 220, () => AudioManager.augProc?.(sp));
          return;
        }
        if (m.k === 'plateBreak') {
          sfx(sfxKey('plateBreak', isLocal), 120, () => AudioManager.plateBreak?.(sp));
          return;
        }
        if (m.k === 'releaseSoul' || m.k === 'soulProc') {
          sfx(sfxKey(m.k, isLocal), m.k === 'releaseSoul' ? 240 : 180, () => AudioManager.releaseSoul?.(sp));
          return;
        }
        if (m.k === 'siegeRam' || m.k === 'heraldSlam') {
          sfx(sfxKey('heraldSlam', isLocal), 180, () => (m.k === 'siegeRam' ? AudioManager.siegeRam?.(sp) : AudioManager.heraldSlam?.(sp)));
          return;
        }
        if (m.k === 'heraldCharge') {
          sfx(sfxKey('heraldCharge', isLocal), 220, () => AudioManager.heraldCharge?.(sp));
          return;
        }
        if (m.k === 'heraldSpawn') {
          sfx(sfxKey('heraldSpawn', isLocal), 250, () => AudioManager.heraldSpawn?.(sp));
          return;
        }
        if (!SKILL_FX.has(m.k)) return;

        if (m.k === 'cc' && (m.type === 'airborne' || m.type === 'pull')) {
          sfx(sfxKey('knock', isLocal), isLocal ? 110 : 160, () => {
            if (AudioManager.knock) AudioManager.knock(false, sp);
            else AudioManager.champSkill?.({ champId: ch?.champ || '', slot: m.slot || '', kind: 'cc', ccType: m.type, color: m.color, spatial: sp, isLocal });
          });
          return;
        }

        let key = isLocal ? 'cast_me' : 'cast_near';
        let minMs = isLocal ? 85 : 160;
        if (m.slot === 'r') { key = sfxKey('ult', isLocal); minMs = 200; }
        else if (m.k === 'cc' || m.k === 'ccBlock') { key = sfxKey('cc', isLocal); minMs = 150; }
        else if (m.k === 'pinBoom' || m.k === 'ricochetHop') { key = sfxKey(m.k, isLocal); minMs = 70; }
        else if (m.k === 'arenaPulse' || m.k === 'objHit' || m.k === 'step' || m.k === 'crunchHit') { key = sfxKey(m.k, isLocal); minMs = 110; }
        else if (m.k === 'deny' || m.k === 'track') { key = sfxKey(m.k, isLocal); minMs = 140; }
        sfx(key, minMs, () => {
          if (AudioManager.champSkill) {
            AudioManager.champSkill({
              champId: ch?.champ || '',
              slot: m.slot || '',
              kind: m.k,
              spell: m.spell || '',
              ccType: m.type || '',
              wall: !!m.wall,
              color: m.color,
              spatial: sp,
              isLocal,
            });
          } else if (isLocal && CAST_FX.has(m.k)) {
            if (m.k === 'buff' || m.k === 'heal') AudioManager.skillPickup?.('buff');
            else AudioManager.uiClick?.();
          }
        });
      });
      sub('gold', (m) => {
        if (!m || !(m.n > 0)) return;
        const src = String(m.src || '');
        const isMajor = m.n >= 150 || src === 'epic' || src === 'tower' || src === 'plate' || src === 'champ' || src === 'bounty';
        if (isMajor) {
          sfx('goldMajor:L', 250, () => AudioManager.reward?.());
        } else {
          sfx('csGold:L', 90, () => (AudioManager.csGold ? AudioManager.csGold(m.n, src || 'minion') : AudioManager.uiClick?.()));
        }
      });
      sub('ping', (m) => {
        if (!m || m.denied === true) return;
        if (Number.isFinite(m.x) && Number.isFinite(m.y)) {
          mods.fx?.pingWorld?.(m.x, m.y, m.kind || 'default');
          if (!camViewReady) updateCamAudioView(true);
          const dx = m.x - camCx;
          const dy = m.y - camCy;
          const panSpan = Math.max(550, camHalfW * 1.15);
          const rawPan = Math.max(-0.85, Math.min(0.85, ((dx * camRightX + dy * camRightZ) / panSpan) * 0.85));
          const d = Math.hypot(dx, dy);
          const farT = Math.min(1, d / (AUDIO_CULL_DIST * 1.6));
          _pingSpatialOut.pan = rawPan * 0.72;
          _pingSpatialOut.gain = Math.max(0.65, 0.92 - farT * 0.27);
          _pingSpatialOut.distNorm = 0.25;
          _pingSpatialOut.isLocal = m.sid === source.localId;
          try { AudioManager.ping?.(m.kind || 'default', _pingSpatialOut); } catch (_) { /* ignore */ }
        }
      });
      sub('announce', (m) => {
        if (!m) return;
        const st = source.state && source.state();
        if (st && (st.phase === 'ended' || st.winner)) { checkPhaseEndSfx(st); return; }
        // When HUD is mounted, feed.js drives playBannerAudio via onBannerShow in exact lockstep.
        if (opts.hud === false || !mods.hud) {
          sfx('announce', 200, () => playBannerAudio(m));
        }
      });
    }
  }
  /** Camera footprint on the ground in sim px (bbox of the 4 screen corners), for the minimap view rect. */
  const view = { x: 0, y: 0, width: 0, height: 0 };
  const corners = [[0, 0], [1, 0], [1, 1], [0, 1]];
  function cameraView() {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (let ci = 0; ci < 4; ci++) {
      const u = corners[ci][0], v = corners[ci][1];
      ndc.set(u * 2 - 1, 1 - v * 2); ray.setFromCamera(ndc, camBox.camera);
      if (!ray.ray.intersectPlane(plane, hit)) hit.copy(ray.ray.direction).setY(0).normalize().multiplyScalar(60).add(ray.ray.origin);
      x0 = Math.min(x0, hit.x); x1 = Math.max(x1, hit.x); y0 = Math.min(y0, hit.z); y1 = Math.max(y1, hit.z);
    }
    view.x = x0 / S; view.y = y0 / S; view.width = (x1 - x0) / S; view.height = (y1 - y0) / S; return view;
  }
  function canShop(me) {
    if (!me) return false; if (me.dead) return true;
    const f = source.world && source.world.fountain && source.world.fountain[me.team]; const p = (mods.input && mods.input.pred) || me;
    return !!f && Math.hypot(p.x - f.x, p.y - f.y) <= FOUNTAIN_R;
  }
  function bushHidden(state, me) {
    if (!me || !me.inBush || me.dead) return null;
    const mp = (mods.input && mods.input.pred) || me;
    let enemyNear = false;
    if (state && state.champions && state.champions.forEach) {
      state.champions.forEach((c) => {
        if (enemyNear || !c || c.dead || c.team === me.team || !c.inBush) return;
        if (Math.hypot(c.x - mp.x, c.y - mp.y) <= 260) enemyNear = true;
      });
    }
    if (enemyNear) return 'enemy';
    if (Date.now() - lastAtkAt < 1500) return 'attacked';
    return 'hidden';
  }
  function guard(fn) { try { return fn(); } catch (e) { console.warn('[Renderer] module init failed', e); return null; } }

  const call = (m, fn, a, b, c, d, e) => { if (m && typeof m[fn] === 'function') { try { m[fn](a, b, c, d, e); } catch (err) { console.error('[Renderer]', fn, err); } } };
  const ctx = { state: null, srvNow: 0, dtSec: 0, t: 0, camera: null, clock }; // reused every frame (no per-frame allocation)
  const hudPayload = { st: null, me: null, mePos: null, view, selectedId: null, canShop: false, phase: null, hidden: null, held: null, srvNow: 0, now: 0, myId: null, mode };
  const HUD_MS = 100; // HUD DOM updates at <= 10 Hz

  const fxDebug = {
    seed(n) {
      if (mods.fx && mods.fx.fxDebug && typeof mods.fx.fxDebug.seed === 'function') {
        return mods.fx.fxDebug.seed(n);
      }
    },
    evaluateAt(t) {
      if (mods.fx && mods.fx.fxDebug && typeof mods.fx.fxDebug.evaluateAt === 'function') {
        return mods.fx.fxDebug.evaluateAt(t);
      }
    },
    setPausedForScreenshot,
    setReducedMotion,
    setBloomEnabled,
    setFogOfWar(v) { return mods.world?.setFogOfWar?.(v); },
    bloomPulse,
    get pipeline() {
      return {
        depthEnabled: pipeline.depthEnabled,
        useComposer: pipeline.useComposer,
        iblEnabled: pipeline.iblEnabled,
        bloomEnabled: !!(bloomPass && bloomPass.enabled),
        impactMode: impactController ? impactController.getMode() : 'off',
        reducedMotion,
        pausedForScreenshot,
      };
    },
    get impactController() { return impactController; },
    get depthShared() { return depthShared; },
    dispose() { rendererApi.dispose(); },
  };

  if (typeof window !== 'undefined') {
    window.__three = { ...(window.__three || {}), fxDebug, clock };
  }

  const rendererApi = {
    ready, scene, opaqueGroup, vfxRootGroup, depthShared, fxDebug, clock, modules: mods,
    get camera() { return camBox.camera; },
    get info() { return gl.info; },
    get gl() { return gl; },
    get quality() { return quality; },
    frame(dtMs) {
      if (disposed) return;
      const t0 = performance.now();
      const dt = Math.min(opts.fixedDt ? 100 : 50, Math.max(0, dtMs || 0)), dtS = dt / 1000;
      const effectiveDtS = pausedForScreenshot ? 0 : dtS;
      if (!pausedForScreenshot) {
        clock.t += dt;
        clock.consumeVfxDt(dt);
      }
      const state = source.state();
      syncMatchPreloads(state, t0);
      checkPhaseEndSfx(state);
      call(mods.input, 'update', dtS);
      camBox.update(dtS, reducedMotion ? 0 : ((mods.fx && mods.fx.shakeAmt) || 0));
      updateCamAudioView();
      ctx.state = state; ctx.srvNow = source.srvNow(); ctx.dtSec = effectiveDtS; ctx.t = clock.t / 1000; ctx.camera = camBox.camera; ctx.clock = clock;
      audioScanAcc += dt;
      const scanWorld = audioScanAcc >= AUDIO_SCAN_MS;
      if (scanWorld) audioScanAcc = 0;
      syncStateAudio(state, ctx.srvNow, scanWorld);
      bgmAcc += dt;
      if (bgmAcc >= BGM_EVAL_MS) {
        bgmAcc = 0;
        updateAdaptiveBgm(state, ctx.srvNow);
      }
      call(mods.world, 'update', ctx);
      const pred = source.kind === 'online' && mods.input ? mods.input.pred : null; // local champion drawn at the predicted position online
      call(mods.units, 'sync', state, effectiveDtS, ctx.t, pred, ctx);
      call(mods.hud, 'syncFrame', state, pred, t0, effectiveDtS);
      call(mods.fx, 'update', effectiveDtS);

      if (impactController) {
        impactController.update(effectiveDtS, ctx.t);
      }
      if (bloomPulseExtra > 0 && effectiveDtS > 0) {
        bloomPulseExtra = Math.max(0, bloomPulseExtra - bloomPulseRate * effectiveDtS);
        if (bloomPulseExtra <= 0.001) bloomPulseExtra = 0;
        if (bloomPass) bloomPass.strength = BLOOM_BASE_STRENGTH + bloomPulseExtra;
      }

      hudAcc += dt;
      if (hudAcc >= HUD_MS) {
        hudAcc = 0;
        const me = (state && state.champions && state.champions.get && state.champions.get(source.localId)) || null;
        const wantGray = !!(me && me.dead && state && state.phase === 'playing');
        if (wantGray !== deadFilter) {
          deadFilter = wantGray;
          canvas.style.filter = wantGray ? 'grayscale(0.52) brightness(0.92)' : '';
        }
        if (mods.hud) {
          hudPayload.st = state;
          hudPayload.me = me;
          hudPayload.mePos = (mods.input && mods.input.pred) || null;
          hudPayload.view = view;
          hudPayload.selectedId = mods.input ? mods.input.selectedId : null;
          hudPayload.canShop = canShop(me);
          hudPayload.phase = state && state.phase;
          hudPayload.hidden = bushHidden(state, me);
          hudPayload.held = mods.input && mods.input.heldInfo ? mods.input.heldInfo() : null;
          hudPayload.srvNow = ctx.srvNow;
          hudPayload.now = Date.now();
          hudPayload.myId = source.localId;
          hudPayload.mode = mode;
          call(mods.hud, 'update', hudPayload);
        }
      }

      if (camBox && camBox.camera) {
        if (renderPass && renderPass.camera !== camBox.camera) renderPass.camera = camBox.camera;
        depthShared.uCameraNear.value = camBox.camera.near;
        depthShared.uCameraFar.value = camBox.camera.far;
      }

      if (contextLost || (rawGl && typeof rawGl.isContextLost === 'function' && rawGl.isContextLost())) {
        return;
      }

      // 2-pass WebGL2 half-res opaque DepthTexture pre-pass (depth-only override + colorMask(false), zero feedback loops)
      if (pipeline.depthEnabled && depthTarget && depthShared.uHasDepth.value > 0.5) {
        const prevShadowAuto = gl.shadowMap.autoUpdate;
        const prevShadowNeeds = gl.shadowMap.needsUpdate;
        const prevAutoClear = gl.autoClear;
        const prevOverride = scene.overrideMaterial;
        const prevCamMask = camBox.camera.layers.mask;
        syncDepthLayersIfNeeded(effectiveDtS);
        vfxRootGroup.visible = false;
        gl.shadowMap.autoUpdate = false;
        gl.shadowMap.needsUpdate = false;
        gl.autoClear = false;
        scene.overrideMaterial = depthPrepassMat;
        camBox.camera.layers.set(DEPTH_LAYER);
        try {
          gl.setRenderTarget(depthTarget);
          gl.state.buffers.color.setMask(false);
          gl.clear(false, true, false);
          gl.render(scene, camBox.camera);
        } finally {
          gl.state.buffers.color.setMask(true);
          scene.overrideMaterial = prevOverride;
          camBox.camera.layers.mask = prevCamMask;
          gl.setRenderTarget(null);
          gl.autoClear = prevAutoClear;
          gl.shadowMap.autoUpdate = prevShadowAuto;
          gl.shadowMap.needsUpdate = prevShadowNeeds;
          vfxRootGroup.visible = true;
        }
      }

      if (!pausedForScreenshot && gl.shadowMap.enabled && shadowEvery > 0) {
        if (shadowFrame === 0) gl.shadowMap.needsUpdate = true;
        shadowFrame = (shadowFrame + 1) % shadowEvery;
      }

      if (pipeline.useComposer && composer) {
        composer.render();
      } else {
        gl.render(scene, camBox.camera);
      }

      const renderMs = performance.now() - t0;
      const frameBudgetMs = Math.max(dtMs || 0, renderMs);
      if (!pausedForScreenshot && bootReady && !warmupInFlight) {
        quality.update(dtS, frameBudgetMs); // raw frame interval, filtered & clamped inside Quality
      }

      // Idle-frame drip warmup (<= 1 queued match deployed-object pool per idle frame: CPU < 14ms, RAF < 22ms).
      if (
        !pausedForScreenshot &&
        bootReady &&
        !warmupInFlight &&
        !contextLost &&
        renderMs < 14 &&
        (dtMs || 0) < 22 &&
        mods.fx &&
        mods.fx.hasPendingWarmup &&
        typeof mods.fx.dripWarmup === 'function' &&
        typeof gl.compile === 'function'
      ) {
        const prevTarget = typeof gl.getRenderTarget === 'function' ? gl.getRenderTarget() : null;
        const prevDepthTex = depthShared.tDepth.value;
        const warmupTarget = (pipeline.useComposer && composer && composer.writeBuffer) ? composer.writeBuffer : null;
        try {
          depthShared.tDepth.value = dummyDepthTex;
          gl.setRenderTarget(warmupTarget);
          mods.fx.dripWarmup(gl, camBox.camera, scene, renderMs);
        } catch (_) { /* ignore */ } finally {
          depthShared.tDepth.value = prevDepthTex || (depthTarget ? depthTarget.depthTexture : dummyDepthTex);
          if (!disposed) {
            try { gl.setRenderTarget(prevTarget); } catch (_) { /* ignore */ }
          }
        }
      }
    },
    pick, project,
    setQuality(level) { quality.set(level); },
    setDoor(id, state) { call(mods.world, 'setDoor', id, state); },
    dispose() {
      if (disposed) return; disposed = true;
      modulesReady = false; bootReady = false; pendingWarmupSettings = null; preloadedMatchChamps.clear();
      prevDead.clear(); prevAlive.clear(); prevTowerTargetMe = false; bgmHoldUntil = 0;
      try { AudioManager.music?.stop?.(); } catch (_) { /* ignore */ }
      try { AudioManager.stopRecallChannel?.(); } catch (_) { /* ignore */ }
      try { camBox && typeof camBox.clearFocusEvent === 'function' && camBox.clearFocusEvent(); } catch (_) { /* ignore */ }
      canvas.style.filter = ''; deadFilter = false;
      if (typeof document !== 'undefined' && document.body) {
        document.body.classList.remove('bs-low-fx');
      }
      removeEventListener('resize', onResize);
      canvas.removeEventListener('webglcontextlost', onContextLost, false);
      canvas.removeEventListener('webglcontextrestored', onContextRestored, false);
      offs.forEach((o) => { try { o(); } catch (_) { /* ignore */ } });
      for (const k of ['input', 'hud', 'fx', 'units', 'world']) call(mods[k], 'dispose');
      if (camBox) camBox.dispose();
      disposeComposer();
      disposeDepthTarget();
      warmupQuadMesh.material = depthPrepassMat;
      for (let i = 0; i < warmupInstMeshes.length; i++) warmupInstMeshes[i].dispose();
      warmupShadowMatFront.dispose();
      warmupShadowMatDouble.dispose();
      warmupQuadGeo.dispose();
      depthPrepassMat.dispose();
      dummyDepthTex.dispose();
      scene.environment = null;
      if (envRT) { envRT.dispose(); envRT = null; }
      if (pmremGenerator) { pmremGenerator.dispose(); pmremGenerator = null; }
      if (typeof window !== 'undefined' && window.__three) {
        if (window.__three.fxDebug === fxDebug) delete window.__three.fxDebug;
        if (window.__three.clock === clock) delete window.__three.clock;
      }
      scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); const m = o.material; if (m) (Array.isArray(m) ? m : [m]).forEach((x) => x.dispose()); });
      gl.dispose();
      try {
        if (!contextLost && opts.sharedCanvas !== true && opts.releaseContext !== false && typeof gl.forceContextLoss === 'function') {
          gl.forceContextLoss();
        }
      } catch (_) { /* ignore */ }
    },
  };

  return rendererApi;
}
