// Camera (breakdown 3.3, task C5): perspective FOV 32, pitch 55 deg, follow + Y-lock, hold Space/Z = look at you,
// smooth screen-edge pan (free camera, mouse only), spring-damped wheel zoom 9..30, deterministic trauma shake,
// and critically damped FOV impact punch. Ported from TeamModeScene _updateLocal/_edgePan.
// Author: Duke Nguyen (duc.nguyen@onethesis.com)
//
// createCamera({THREE, canvas, source, mode}) -> { camera, update(dtSec, shake), resize(w,h), dispose,
//   locked, setLock(b), setLocked(b), toggleLock(), panTo(x,y), endPeek(), zoom, target, getTarget(),
//   focusEvent(simX, simY, opts), clearFocusEvent(), setFollowId(id), getFollowId(),
//   setEdgeSpeedMul(v), setShake(enabled), addTrauma(amount, dirX, dirZ),
//   pulseFov(deltaDeg, dur), punchFov(deltaDeg, dur), setReducedMotion(flag),
//   reducedMotion, trauma, fovOffset }
// Scene units: sim px * 0.01, sim y -> scene z (same as Renderer). The follow target comes from camera.userData.pred
// (set by Input.js each frame, sim px: the predicted own position) and falls back to the server position of
// source.localId. The api is also reachable as camera.userData.cam (Input.js uses it for Y / minimap peek).
// `shake`: legacy amplitude in scene units (0 = none), clamped to safe bounds and evaluated deterministically.
import { SaveManager, DEFAULT_KEYBINDS } from '../../core/SaveManager.js';

const S = 0.01;
const WORLD_MAX = 60;           // 6000 sim px * S. MIRRORS server WORLD_W/H.
const FOV = 32;
const FOV_MAX_OFFSET = 3.0;     // keeps dynamic FOV strictly inside [32.0, 35.0] deg
const PITCH = 55 * Math.PI / 180;
const ZOOM_MIN = 9, ZOOM_MAX = 30, ZOOM_DEFAULT = 18; // camera distance to the look-at point, scene units
const ZOOM_OMEGA = Math.sqrt(140); // critically damped zoom spring (stiffness 140, damping ~23.66)
const EDGE_PX = 26, EDGE_SPEED = 1500, PAN_DECAY_TAU = 0.11;
const FOLLOW_Y_PX = 40;         // Phaser follows slightly below the champion (HUD covers the bottom)
const LOCK_KEY = 'bs.3d.camLock';
const MAX_DT_SEC = 0.05;        // dt spike clamp so alt-tab never explodes springs
const TRAUMA_DECAY = 2.4;       // trauma units per second
const MAX_TRAUMA_POS = 0.42;    // max translational shake offset in scene units
const MAX_TRAUMA_Y = 0.28;      // max vertical shake offset in scene units
const MAX_TRAUMA_ROLL = 0.011;  // subtle rotational micro-roll ceiling (rad)

const approach = (dt, k) => 1 - Math.exp(-dt * k);
const smoothstep = (e0, e1, x) => {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};

export function createCamera({ THREE, canvas, source, mode = 'team' }) {
  const camera = new THREE.PerspectiveCamera(FOV, 16 / 9, 0.5, 220);
  camera.userData = camera.userData || {};
  const target = new THREE.Vector3(30, 0, 30);    // current smoothed look-at (ground)
  const free = new THREE.Vector3(30, 0, 30);      // free-camera desired look-at
  const focusTarget = new THREE.Vector3(30, 0, 30);
  const lastFollowPos = new THREE.Vector3(30, 0, 30);
  let locked = true, peek = false, centerHeld = false, activeCenterCode = null;
  let zoom = ZOOM_DEFAULT, zoomGoal = ZOOM_DEFAULT, zoomVel = 0, inited = false;
  let panVelX = 0, panVelZ = 0, edgeSpeedMul = 1.0, shakeEnabled = true;
  let followId = null, hasLastFollow = false;
  let focusActive = false, focusLeft = 0;
  let w = 1280, h = 720, px = -1, py = -1, pin = false, ptype = 'mouse', midDrag = null, disposed = false;
  let cachedCanvasRect = null;
  let shakeT = 0, trauma = 0, traumaDirX = 0, traumaDirZ = 0;
  let fovOffset = 0, fovVel = 0, fovOmega = 16;
  let reducedMotion = false;
  let centerCodes = new Set(['Space', 'KeyZ']);
  let camLockCode = DEFAULT_KEYBINDS.camLock || 'KeyY';

  function refreshKeybinds(settingsObj) {
    let kb;
    try {
      kb = (settingsObj && settingsObj.keybinds)
        ? { ...DEFAULT_KEYBINDS, ...settingsObj.keybinds }
        : (SaveManager && typeof SaveManager.getKeybinds === 'function' ? SaveManager.getKeybinds() : { ...DEFAULT_KEYBINDS });
    } catch (_) {
      kb = { ...DEFAULT_KEYBINDS };
    }
    camLockCode = kb.camLock || DEFAULT_KEYBINDS.camLock || 'KeyY';
    const next = new Set();
    if (typeof kb.camCenter === 'string' && kb.camCenter) next.add(kb.camCenter);
    if (typeof kb.centerCam === 'string' && kb.centerCam) next.add(kb.centerCam);
    const boundElsewhere = new Set();
    for (const [act, code] of Object.entries(kb)) {
      if (!code || act === 'camCenter' || act === 'centerCam') continue;
      // Default Space is shared with attackNearest; only drop Space if rebound to another action.
      if (act === 'attackNearest' && code === 'Space') continue;
      boundElsewhere.add(code);
    }
    if (next.size === 0) {
      if (!boundElsewhere.has('Space')) next.add('Space');
      if (!boundElsewhere.has('KeyZ')) next.add('KeyZ');
    }
    next.delete(camLockCode);
    centerCodes = next;
    if (centerHeld && activeCenterCode && !centerCodes.has(activeCenterCode)) {
      centerHeld = false;
      activeCenterCode = null;
    }
  }
  refreshKeybinds();
  const offSettings = SaveManager && typeof SaveManager.onSettingsChange === 'function'
    ? SaveManager.onSettingsChange((s) => { if (!disposed) refreshKeybinds(s); })
    : null;
  try { locked = window.localStorage.getItem(LOCK_KEY) !== '0'; } catch (_) { /* session only */ }
  try {
    if (typeof window !== 'undefined' && window.matchMedia) {
      reducedMotion = !!window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    }
  } catch (_) { /* ignore */ }

  const clampW = (v) => Math.max(0, Math.min(WORLD_MAX, v));
  const followPoint = (out) => {
    if (followId != null) {
      const st = source && source.state ? source.state() : null;
      const ch = st && st.champions && st.champions.get && st.champions.get(followId);
      if (ch && Number.isFinite(ch.x) && Number.isFinite(ch.y)) {
        lastFollowPos.set(clampW(ch.x * S), 0, clampW((ch.y + FOLLOW_Y_PX) * S));
        hasLastFollow = true;
        out.copy(lastFollowPos);
        return true;
      }
      if (hasLastFollow) {
        out.copy(lastFollowPos);
        return true;
      }
      return false;
    }
    const p = camera.userData.pred;
    let x, y;
    if (p) { x = p.x; y = p.y; } else {
      const st = source.state(), me = st && st.champions && st.champions.get && st.champions.get(source.localId);
      if (!me) return false; x = me.x; y = me.y;
    }
    out.set(x * S, 0, (y + FOLLOW_Y_PX) * S); return true;
  };
  const unitsPerPx = () => (2 * zoom * Math.tan(FOV * Math.PI / 360)) / Math.max(1, h); // ground units per screen px (horizontal)

  function addTrauma(amount = 0.25, dirX = 0, dirZ = 0) {
    if (disposed || reducedMotion || !shakeEnabled) return;
    const raw = Number(amount);
    if (!Number.isFinite(raw) || raw <= 0) return;
    const a = Math.min(1, raw);
    trauma = Math.min(1, trauma + a);
    const rawDx = Number(dirX);
    const rawDz = Number(dirZ);
    const dx = Number.isFinite(rawDx) ? rawDx : 0;
    const dz = Number.isFinite(rawDz) ? rawDz : 0;
    const len = Math.hypot(dx, dz);
    if (len > 1e-4) {
      const nx = dx / len;
      const nz = dz / len;
      const blend = Math.min(1, Math.max(0.35, a));
      traumaDirX = traumaDirX * (1 - blend) + nx * blend;
      traumaDirZ = traumaDirZ * (1 - blend) + nz * blend;
      const dLen = Math.hypot(traumaDirX, traumaDirZ);
      if (dLen > 1) {
        traumaDirX /= dLen;
        traumaDirZ /= dLen;
      }
    }
  }

  function pulseFov(deltaDeg = 1.6, dur = 0.24) {
    if (disposed || reducedMotion) return;
    const rawD = Number(deltaDeg);
    if (!Number.isFinite(rawD)) return;
    const d = Math.max(0, Math.min(FOV_MAX_OFFSET, rawD));
    if (d <= 0.001) return;
    const rawDur = Number(dur);
    const durSec = Math.max(0.08, Math.min(1.0, Number.isFinite(rawDur) && rawDur > 0 ? rawDur : 0.24));
    fovOmega = 3.84 / durSec; // dur = 0.24s -> omega = 16 rad/s
    const targetVel = d * fovOmega * Math.E;
    const maxVel = FOV_MAX_OFFSET * fovOmega * Math.E;
    fovVel = Math.min(maxVel, Math.max(fovVel, targetVel));
  }

  function setReducedMotion(flag) {
    reducedMotion = !!flag;
    if (reducedMotion) {
      trauma = 0;
      traumaDirX = 0;
      traumaDirZ = 0;
      fovOffset = 0;
      fovVel = 0;
      if (camera.fov !== FOV) {
        camera.fov = FOV;
        camera.updateProjectionMatrix();
      }
    }
  }

  function focusEvent(simX, simY, { zoom: targetZoom = 14.5, dur = 3.0 } = {}) {
    if (!Number.isFinite(simX) || !Number.isFinite(simY)) return;
    focusActive = true;
    focusLeft = Math.max(0.1, Number(dur) || 3.0);
    focusTarget.set(clampW(simX * S), 0, clampW(simY * S));
    peek = false;
    midDrag = null;
    panVelX = 0;
    panVelZ = 0;
    inited = true;
    if (reducedMotion) {
      // Reduced motion: snap target immediately, keep current zoomGoal unchanged, zero shake/FOV punch.
      target.copy(focusTarget);
      free.copy(focusTarget);
    } else if (Number.isFinite(targetZoom)) {
      zoomGoal = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, targetZoom));
    }
  }

  function clearFocusEvent() {
    focusActive = false;
    focusLeft = 0;
    panVelX = 0;
    panVelZ = 0;
    free.copy(target);
  }

  function setFollowId(id) {
    if (id === null || id === undefined || id === '') {
      followId = null;
      hasLastFollow = false;
      return;
    }
    followId = id;
    hasLastFollow = false;
    peek = false;
    midDrag = null;
    panVelX = 0;
    panVelZ = 0;
  }

  function getFollowId() {
    return followId;
  }

  function setEdgeSpeedMul(v) {
    const n = Number(v);
    if (!Number.isFinite(n)) return;
    edgeSpeedMul = Math.max(0.4, Math.min(2.0, n));
  }

  function setShake(enabled) {
    shakeEnabled = !!enabled;
    if (!shakeEnabled) {
      trauma = 0;
      traumaDirX = 0;
      traumaDirZ = 0;
    }
  }

  function setLock(b) {
    locked = !!b; peek = false; panVelX = 0; panVelZ = 0;
    if (!locked) free.copy(target);
    try { window.localStorage.setItem(LOCK_KEY, locked ? '1' : '0'); } catch (_) { /* session only */ }
  }

  const api = {
    get locked() { return locked; },
    get zoom() { return zoomGoal; },
    get target() { return target; },
    get reducedMotion() { return reducedMotion; },
    get trauma() { return trauma; },
    get fovOffset() { return fovOffset; },
    get edgeSpeedMul() { return edgeSpeedMul; },
    get shakeEnabled() { return shakeEnabled; },
    getTarget() { return target; },
    setLock,
    setLocked: setLock,
    toggleLock() { setLock(!locked); },
    /** minimap drag: look at sim point (x,y) without changing the lock preference */
    panTo(x, y) {
      if (focusActive) return;
      if (followId != null) { followId = null; hasLastFollow = false; }
      peek = true; panVelX = 0; panVelZ = 0; free.set(clampW(x * S), 0, clampW(y * S));
    },
    /** Preserve panned free-cam destination when unlocked; locked cam snaps back via update(). */
    endPeek() { peek = false; panVelX = 0; panVelZ = 0; },
    focusEvent,
    clearFocusEvent,
    setFollowId,
    getFollowId,
    setEdgeSpeedMul,
    setShake,
    addTrauma,
    pulseFov,
    punchFov: pulseFov,
    setReducedMotion,
    applySettings: refreshKeybinds,
  };
  camera.userData.cam = api;

  const rel = (ev) => {
    if (!cachedCanvasRect) cachedCanvasRect = canvas.getBoundingClientRect();
    const r = cachedCanvasRect;
    px = ev.clientX - r.left; py = ev.clientY - r.top; pin = px >= 0 && py >= 0 && px <= r.width && py <= r.height; ptype = ev.pointerType || 'mouse';
  };
  const onMove = (ev) => {
    rel(ev);
    if (focusActive) { midDrag = null; return; }
    if (midDrag) {
      if (!(ev.buttons & 4)) { midDrag = null; return; }
      const u = unitsPerPx();
      free.x = clampW(midDrag.fx - (px - midDrag.px) * u);
      free.z = clampW(midDrag.fz - (py - midDrag.py) * u / Math.sin(PITCH));
      peek = true;
    }
  };
  const onDown = (ev) => {
    rel(ev);
    if (focusActive) return;
    if (ev.button === 1 && ptype === 'mouse') { // middle-drag pans (and frees) the camera
      ev.preventDefault();
      if (followId != null) { followId = null; hasLastFollow = false; }
      if (locked) setLock(false);
      panVelX = 0; panVelZ = 0;
      midDrag = { px, py, fx: target.x, fz: target.z }; free.copy(target);
    }
  };
  const onUp = (ev) => { if (ev.button === 1) midDrag = null; };
  const onLeave = () => { pin = false; };
  const onWheel = (ev) => {
    ev.preventDefault();
    if (focusActive) return;
    zoomGoal = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, zoomGoal * Math.exp(ev.deltaY * 0.0012)));
  };
  const typing = (ev) => { const t = ev.target; return !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable); };
  const onKeyDown = (ev) => {
    if (disposed || typing(ev) || ev.ctrlKey || ev.metaKey || ev.altKey) return;
    if (source && source.isSpectator) return;
    if (centerCodes.has(ev.code)) {
      centerHeld = true;
      activeCenterCode = ev.code;
      if (followId != null) { followId = null; hasLastFollow = false; }
    }
  };
  const onKeyUp = (ev) => {
    if (centerHeld && (ev.code === activeCenterCode || centerCodes.has(ev.code))) {
      centerHeld = false;
      activeCenterCode = null;
      free.copy(target); // a free camera stays on your champion
    }
  };
  const onBlur = () => { centerHeld = false; activeCenterCode = null; midDrag = null; panVelX = 0; panVelZ = 0; };

  canvas.addEventListener('pointerdown', onDown);
  addEventListener('pointermove', onMove);
  addEventListener('pointerup', onUp);
  canvas.addEventListener('pointerleave', onLeave);
  canvas.addEventListener('wheel', onWheel, { passive: false });
  addEventListener('keydown', onKeyDown);
  addEventListener('keyup', onKeyUp);
  addEventListener('blur', onBlur);

  const want = new THREE.Vector3();
  function update(dt, shake = 0) {
    if (disposed) return;
    dt = Math.min(MAX_DT_SEC, Math.max(0, Number(dt) || 0));

    // Analytic critically damped zoom spring (zero per-frame allocations)
    if (dt > 0) {
      const zDx = zoom - zoomGoal;
      if (Math.abs(zDx) > 1e-4 || Math.abs(zoomVel) > 1e-4) {
        const zExp = Math.exp(-ZOOM_OMEGA * dt);
        const zB = zoomVel + ZOOM_OMEGA * zDx;
        zoom = zoomGoal + (zDx + zB * dt) * zExp;
        zoomVel = (zoomVel - ZOOM_OMEGA * zB * dt) * zExp;
        zoom = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, zoom));
      } else {
        zoom = zoomGoal;
        zoomVel = 0;
      }
    }

    if (focusActive) {
      focusLeft -= dt;
      panVelX = 0;
      panVelZ = 0;
      if (reducedMotion) {
        target.copy(focusTarget);
      } else {
        target.lerp(focusTarget, approach(dt, 3.2));
      }
      free.copy(target);
      if (focusLeft <= 0) {
        focusActive = false;
        focusLeft = 0;
      }
    } else {
      let edgeX = 0, edgeY = 0;
      if (pin && ptype === 'mouse' && !(px === 0 && py === 0)) {
        if (px < EDGE_PX) edgeX = -smoothstep(0, EDGE_PX, EDGE_PX - px);
        else if (px > w - EDGE_PX) edgeX = smoothstep(0, EDGE_PX, EDGE_PX - (w - px));
        if (py < EDGE_PX) edgeY = -smoothstep(0, EDGE_PX, EDGE_PX - py);
        else if (py > h - EDGE_PX) edgeY = smoothstep(0, EDGE_PX, EDGE_PX - (h - py));
      }
      // Edge-panning releases spectator followId seamlessly into free-cam.
      if (followId != null && !centerHeld && !peek && !midDrag && (edgeX !== 0 || edgeY !== 0)) {
        followId = null;
        hasLastFollow = false;
        locked = false;
        free.copy(target);
      }

      const have = followPoint(want);
      const isSpectatorFree = !have && (!locked || peek || midDrag || (source && source.isSpectator));
      if (have || isSpectatorFree) {
        if (have && !inited) { inited = true; target.copy(want); free.copy(want); }
        const follow = have && (centerHeld || ((locked || followId != null) && !peek));
        if (follow) {
          panVelX = 0;
          panVelZ = 0;
          if (reducedMotion && target.distanceToSquared(want) > 400) {
            target.copy(want);
          } else {
            const followGain = centerHeld ? 15 : (followId != null ? 14 : 11.5);
            target.lerp(want, approach(dt, followGain));
          }
          free.copy(target);
        } else {
          // Smooth proportional edge pan with 110ms exponential inertia decay (free camera, mouse only)
          if (peek || midDrag) {
            panVelX = 0;
            panVelZ = 0;
          } else {
            const u = unitsPerPx();
            const spd = EDGE_SPEED * edgeSpeedMul;
            const wantVx = edgeX * spd * u;
            const wantVz = edgeY * spd * u / Math.sin(PITCH);
            const blend = approach(dt, 1 / PAN_DECAY_TAU);
            panVelX += (wantVx - panVelX) * blend;
            panVelZ += (wantVz - panVelZ) * blend;
            if (Math.abs(panVelX) < 1e-4) panVelX = 0;
            if (Math.abs(panVelZ) < 1e-4) panVelZ = 0;
            if (panVelX !== 0 || panVelZ !== 0) {
              free.x = clampW(free.x + panVelX * dt);
              free.z = clampW(free.z + panVelZ * dt);
            }
          }
          target.lerp(free, approach(dt, 16));
        }
      }
    }

    // Smooth critically damped FOV impact punch (updates projection matrix only while active)
    if (reducedMotion) {
      if (fovOffset !== 0 || fovVel !== 0 || camera.fov !== FOV) {
        fovOffset = 0;
        fovVel = 0;
        camera.fov = FOV;
        camera.updateProjectionMatrix();
      }
    } else if (dt > 0 && (fovOffset !== 0 || fovVel !== 0)) {
      const fExp = Math.exp(-fovOmega * dt);
      const fB = fovVel + fovOmega * fovOffset;
      fovOffset = (fovOffset + fB * dt) * fExp;
      fovVel = (fovVel - fovOmega * fB * dt) * fExp;
      if (fovOffset > FOV_MAX_OFFSET) {
        fovOffset = FOV_MAX_OFFSET;
        if (fovVel > 0) fovVel = 0;
      } else if (fovOffset < 0) {
        fovOffset = 0;
        if (fovVel < 0) fovVel = 0;
      }
      if (!Number.isFinite(fovOffset) || !Number.isFinite(fovVel)) {
        fovOffset = 0;
        fovVel = 0;
      }
      if (Math.abs(fovOffset) <= 0.005 && Math.abs(fovVel) <= 0.02) {
        fovOffset = 0;
        fovVel = 0;
      }
      const nextFov = FOV + fovOffset;
      if (Math.abs(camera.fov - nextFov) > 0.004 || (fovOffset === 0 && camera.fov !== FOV)) {
        camera.fov = nextFov;
        camera.updateProjectionMatrix();
      }
    }

    // Deterministic squared-trauma + legacy shake evaluation (zero Math.random)
    const noShake = reducedMotion || !shakeEnabled;
    if (noShake) {
      trauma = 0;
      traumaDirX = 0;
      traumaDirZ = 0;
    } else if (trauma > 0 && dt > 0) {
      trauma = Math.max(0, trauma - TRAUMA_DECAY * dt);
      if (trauma === 0) {
        traumaDirX = 0;
        traumaDirZ = 0;
      }
    }

    const rawShake = Number(shake);
    const legacyAmp = noShake || !Number.isFinite(rawShake) ? 0 : Math.min(MAX_TRAUMA_POS, Math.max(0, rawShake));
    const traumaSq = noShake ? 0 : trauma * trauma;
    const traumaAmp = traumaSq * MAX_TRAUMA_POS;
    const amp = Math.min(MAX_TRAUMA_POS, Math.max(traumaAmp, legacyAmp));
    const d = zoom;
    let ox = 0, oy = 0, oz = 0, roll = 0;
    if (amp > 0.0004) {
      shakeT += dt;
      if (shakeT > 1e5) shakeT -= 1e5;
      const hx = Math.sin(shakeT * 31.7) * 0.62 + Math.cos(shakeT * 53.3 + 1.1) * 0.38;
      const hy = Math.cos(shakeT * 41.9 + 0.4) * 0.64 + Math.sin(shakeT * 67.1 + 2.3) * 0.36;
      const hz = Math.sin(shakeT * 27.3 + 2.1) * 0.62 + Math.cos(shakeT * 47.9 + 0.7) * 0.38;
      const kick = traumaAmp * 0.45;
      ox = Math.max(-MAX_TRAUMA_POS, Math.min(MAX_TRAUMA_POS, hx * amp + traumaDirX * kick));
      oy = Math.max(-MAX_TRAUMA_Y, Math.min(MAX_TRAUMA_Y, hy * amp * 0.66));
      oz = Math.max(-MAX_TRAUMA_POS, Math.min(MAX_TRAUMA_POS, hz * amp + traumaDirZ * kick));
      if (traumaSq > 0.001) {
        const hr = Math.sin(shakeT * 23.9 + 0.9) * 0.7 + Math.cos(shakeT * 37.1) * 0.3;
        roll = Math.max(-MAX_TRAUMA_ROLL, Math.min(MAX_TRAUMA_ROLL, hr * traumaSq * MAX_TRAUMA_ROLL));
      }
    }

    camera.position.set(target.x + ox, target.y + Math.sin(PITCH) * d + oy, target.z + Math.cos(PITCH) * d + oz);
    camera.lookAt(target.x + ox * 0.65, target.y, target.z + oz * 0.65);
    if (roll !== 0) camera.rotateZ(roll);
    camera.updateMatrixWorld();
  }
  function resize(nw, nh) {
    cachedCanvasRect = null;
    w = Math.max(1, nw); h = Math.max(1, nh);
    camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  function dispose() {
    if (disposed) return; disposed = true;
    clearFocusEvent();
    followId = null;
    hasLastFollow = false;
    canvas.removeEventListener('pointerdown', onDown);
    removeEventListener('pointermove', onMove);
    removeEventListener('pointerup', onUp);
    canvas.removeEventListener('pointerleave', onLeave);
    canvas.removeEventListener('wheel', onWheel);
    removeEventListener('keydown', onKeyDown);
    removeEventListener('keyup', onKeyUp);
    removeEventListener('blur', onBlur);
    if (typeof offSettings === 'function') { try { offSettings(); } catch (_) { /* ignore */ } }
  }

  resize(w, h);
  update(0, 0);
  return {
    camera,
    update,
    resize,
    dispose,
    get locked() { return locked; },
    setLock: api.setLock,
    setLocked: api.setLocked,
    toggleLock: api.toggleLock,
    panTo: api.panTo,
    endPeek: api.endPeek,
    get zoom() { return zoomGoal; },
    get target() { return target; },
    getTarget: api.getTarget,
    focusEvent: api.focusEvent,
    clearFocusEvent: api.clearFocusEvent,
    setFollowId: api.setFollowId,
    getFollowId: api.getFollowId,
    setEdgeSpeedMul: api.setEdgeSpeedMul,
    setShake: api.setShake,
    get edgeSpeedMul() { return edgeSpeedMul; },
    get shakeEnabled() { return shakeEnabled; },
    addTrauma: api.addTrauma,
    pulseFov: api.pulseFov,
    punchFov: api.punchFov,
    setReducedMotion: api.setReducedMotion,
    applySettings: api.applySettings,
    get reducedMotion() { return reducedMotion; },
    get trauma() { return trauma; },
    get fovOffset() { return fovOffset; },
  };
}

export default createCamera;
