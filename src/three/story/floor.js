// story/floor.js - Story floor dressing from FloorMap data (story2/floors/*.js):
// room floor tints (one draw call), dev-style room signs, doors (lock-in laser + hazard threshold,
// keycard door with glowing keypad, auto glass), pulsing floor hazard strip lighting on lock-in
// rooms (`setRoomLocked(roomId, locked)`), stairs up, and break-room heal ring.
// Author: Duke Nguyen (duc.nguyen@onethesis.com)
//
// createFloor({ scene, floor }) -> { update(tSec, dtSec), setDoor(id, state), setRoomLocked(roomId, locked), dispose() }
import * as THREE from 'three';
import { S } from '../world/ground.js';
import { FOUNTAIN_RADIUS } from '../../../shared/moba/rules.js';

const TINT = { nest: 0xb04bff, infested: 0xff6a3a, keycard: 0x39c2ff, break: 0x7ed957 };
const KEY_COLOR = { blue: 0x39c2ff, red: 0xff3b5c, gold: 0xffd23f, purple: 0xc084fc, cyan: 0x00f5d4 };
const KEY_SLAB_EMISSIVE = { blue: 0x0a1c3a, red: 0x3a0c18, gold: 0x382808, purple: 0x2a1040, cyan: 0x063830 };
const SIGN = {
  server: ['/dev/server_room', '[ NEST DETECTED ]', '#d9a8ff'],
  office: ['open_office.exe', '(infested)', '#ffb08a'],
  records: ['records_archive/', 'needs: blue keycard', '#8fd8ff'],
  hall: ['hallway', '--no-bugs-allowed', '#9fb4d8'],
  lobby: ['lobby/', '$ git init', '#9fb4d8'],
  break: ['break_room', 'heal + shop (P)', '#a8f08a'],
  manager: ['manager_office', '(meeting in progress)', '#9fb4d8'],
  elevator: ['elevator_lobby/', '1F · 9:00 PM', '#9fb4d8'],
  coffee: ['coffee_bar/', 'heal + shop (P)', '#a8f08a'],
  design: ['design_studio/', 'wireframes + espresso', '#ffd27a'],
  corridor: ['sprint_corridor', '--no-scope-creep', '#9fb4d8'],
  cubicles: ['cubicle_maze/', '(infested)', '#ffb08a'],
  qalab: ['qa_lab/', '[ NEST DETECTED ]', '#d9a8ff'],
  warroom: ['war_room/', 'needs: red keycard', '#ff8fa3'],
  buildqueue: ['build_queue/', '2F · 10:00 PM', '#9fb4d8'],
  standup: ['standup_pit/', 'heal + shop (P)', '#a8f08a'],
  codereview: ['code_review_bay/', 'LGTM? (0/2)', '#5ef2e6'],
  cicorridor: ['ci_runner_hall', '--jobs=failed', '#9fb4d8'],
  meetings: ['meeting_maze/', '(infested)', '#ffb08a'],
  staging: ['staging_sandbox/', '[ LOCK-IN NEST ]', '#d9a8ff'],
  pipeline: ['prod_pipeline/', 'needs: gold keycard', '#ffd23f'],
  qarecep: ['qa_reception/', '$ sudo audit --all', '#9fb4d8'],
  telemetry: ['telemetry_lounge/', 'heal + shop (P)', '#a8f08a'],
  secops: ['secops_bunker/', '(CVE-2026-0001)', '#c084fc'],
  stresshall: ['stress_corridor/', '--load=100k_rps', '#9fb4d8'],
  fuzzing: ['fuzzing_chamber/', '(0xDEADBEEF)', '#ffb08a'],
  quarantine: ['/sec/quarantine', '[ LOCK-IN NEST ]', '#d9a8ff'],
  auditvault: ['audit_vault/', 'needs: purple keycard', '#c084fc'],
  helipad: ['rooftop_helipad/', '11:59 PM - CUTOVER', '#00f5d4'],
  upsbay: ['ups_backup_bay/', 'heal + shop (P)', '#a8f08a'],
  cooling: ['liquid_cooling/', 'temp: 99C CRITICAL', '#00f5d4'],
  backbone: ['fiber_backbone/', '--release=v1.0', '#9fb4d8'],
  loadbal: ['load_balancer/', '(overloaded)', '#ffb08a'],
  cluster: ['/root/cluster_core', '[ LOCK-IN NEST ]', '#d9a8ff'],
  prodcore: ['prod_mainframe/', 'needs: cyan root key', '#00f5d4'],
};

function textTex(l1, l2, color, w = 512, h = 128) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d');
  x.fillStyle = 'rgba(6,10,18,0.80)'; x.fillRect(0, 0, w, h);
  x.strokeStyle = color; x.lineWidth = 4; x.strokeRect(2, 2, w - 4, h - 4);
  x.fillStyle = color; x.globalAlpha = 0.28; x.fillRect(4, 4, w - 8, 8); x.globalAlpha = 1;
  x.fillStyle = color; x.font = 'bold 44px Consolas, "Courier New", monospace'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText(l1, w / 2, l2 ? h * 0.36 : h / 2);
  if (l2) { x.font = '30px Consolas, "Courier New", monospace'; x.globalAlpha = 0.88; x.fillText(l2, w / 2, h * 0.74); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 1; return t;
}

/** Repeating diagonal crimson-amber cyber hazard stripe texture for lock-in doors and rooms. */
function makeHazardTex() {
  const w = 256, h = 64;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  ctx.fillStyle = 'rgba(20, 4, 8, 0.25)';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#ff3b3b';
  for (let x = -h; x < w + h; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, h);
    ctx.lineTo(x + 28, h);
    ctx.lineTo(x + 28 + h * 0.65, 0);
    ctx.lineTo(x + h * 0.65, 0);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#ff9800';
  ctx.fillRect(0, 0, w, 5);
  ctx.fillRect(0, h - 5, w, 5);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(4, 1);
  tex.anisotropy = 1;
  return tex;
}

export function createFloor({ scene, floor } = {}) {
  const root = new THREE.Group();
  root.name = 'story-floor';
  scene.add(root);
  const disposables = [];
  const keep = (o) => { disposables.push(o); return o; };

  // ---- room tints: all rooms in one vertex-coloured mesh (elevated contrast for dark server floor) ----
  const pos = [], col = [], c = new THREE.Color();
  const trimPos = [], trimCol = [];
  const pushQuad = (arr, cArr, x0, z0, x1, z1, y, hex) => {
    arr.push(x0, y, z0, x0, y, z1, x1, y, z0, x1, y, z0, x0, y, z1, x1, y, z1);
    c.set(hex);
    for (let i = 0; i < 6; i++) cArr.push(c.r, c.g, c.b);
  };
  const keycardDoor = (floor.doors || []).find((d) => d && d.kind === 'keycard');
  const floorKeyColor = (keycardDoor && KEY_COLOR[keycardDoor.key]) || TINT.keycard;
  for (const r of floor.rooms) {
    const t = Number.isFinite(r.tint) ? r.tint : (r.kind === 'keycard' ? floorKeyColor : TINT[r.kind]);
    if (!t) continue;
    const [x, y, w, h] = r.rect, x0 = x * S, z0 = y * S, x1 = (x + w) * S, z1 = (y + h) * S;
    pushQuad(pos, col, x0, z0, x1, z1, 0.02, t);
    const bw = 0.14;
    pushQuad(trimPos, trimCol, x0, z0, x1, z0 + bw, 0.026, t);
    pushQuad(trimPos, trimCol, x0, z1 - bw, x1, z1, 0.026, t);
    pushQuad(trimPos, trimCol, x0, z0 + bw, x0 + bw, z1 - bw, 0.026, t);
    pushQuad(trimPos, trimCol, x1 - bw, z0 + bw, x1, z1 - bw, 0.026, t);
  }
  if (pos.length) {
    const g = keep(new THREE.BufferGeometry());
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    const m = keep(new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.21, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    const mesh = new THREE.Mesh(g, m); mesh.renderOrder = 1; mesh.frustumCulled = false; root.add(mesh);
  }
  if (trimPos.length) {
    const tg = keep(new THREE.BufferGeometry());
    tg.setAttribute('position', new THREE.Float32BufferAttribute(trimPos, 3));
    tg.setAttribute('color', new THREE.Float32BufferAttribute(trimCol, 3));
    const tm = keep(new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.56, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    const tMesh = new THREE.Mesh(tg, tm); tMesh.renderOrder = 2; tMesh.frustumCulled = false; root.add(tMesh);
  }

  // ---- Server-room / CI-CD / SecOps / Rooftop Data Center telemetry rack LED strips (1 InstancedMesh draw call) ----
  const rackLedMeta = [];
  const LED_PALETTE = [0x39e8ff, 0x5fe36a, 0xffb347, 0xff4d5e];
  const CI_LED_PALETTE = [0xff5252, 0xffd23f, 0x39e8ff, 0x5fe36a];
  const SEC_LED_PALETTE = [0xc084fc, 0x39e8ff, 0xe879f9, 0x5fe36a];
  const ROOF_LED_PALETTE = [0x00f5d4, 0xff2942, 0xff9800, 0x39e8ff];
  const isPipelineFloor = floor.id === 'f3';
  const isSecOpsFloor = floor.id === 'f4';
  const isRooftopFloor = !!(floor.finale || floor.id === 'f5');
  for (const r of (floor.rooms || [])) {
    if (
      r.id !== 'server' && r.id !== 'records' && r.id !== 'office' && r.id !== 'warroom' && r.id !== 'qalab'
      && r.id !== 'pipeline' && r.id !== 'staging' && r.id !== 'codereview' && r.id !== 'meetings'
      && r.id !== 'secops' && r.id !== 'fuzzing' && r.id !== 'quarantine' && r.id !== 'auditvault' && r.id !== 'telemetry'
      && r.id !== 'cooling' && r.id !== 'loadbal' && r.id !== 'cluster' && r.id !== 'prodcore' && r.id !== 'upsbay'
      && r.kind !== 'nest' && r.kind !== 'keycard' && r.kind !== 'infested'
    ) continue;
    const [rx, ry, rw] = r.rect;
    const x0 = rx * S + 0.55, x1 = (rx + rw) * S - 0.55;
    const z0 = ry * S + 0.36;
    const cols = Math.max(2, Math.min(8, Math.floor((x1 - x0) / 1.55)));
    const pal = (isRooftopFloor || r.id === 'prodcore' || r.id === 'cluster' || r.id === 'cooling')
      ? ROOF_LED_PALETTE
      : ((isSecOpsFloor || r.id === 'auditvault' || r.id === 'secops' || r.id === 'quarantine')
        ? SEC_LED_PALETTE
        : ((isPipelineFloor || r.id === 'pipeline' || r.id === 'staging') ? CI_LED_PALETTE : LED_PALETTE));
    for (let i = 0; i < cols; i++) {
      const lx = x0 + ((i + 0.5) / cols) * (x1 - x0);
      for (let row = 0; row < 2; row++) {
        rackLedMeta.push({
          x: lx,
          y: 0.92 + row * 0.28,
          z: z0,
          col: pal[(i + row + (r.id === 'server' || r.id === 'pipeline' || r.id === 'auditvault' || r.id === 'prodcore' ? 0 : 1)) % pal.length],
          ph: i * 1.37 + row * 2.41,
          rate: r.kind === 'nest' || r.id === 'pipeline' || r.id === 'auditvault' || r.id === 'prodcore' ? 5.6 : 2.6,
        });
      }
    }
  }
  let rackLedInst = null;
  const _ledMat4 = new THREE.Matrix4();
  const _ledCol = new THREE.Color();
  if (rackLedMeta.length) {
    const ledGeo = keep(new THREE.BoxGeometry(0.16, 0.055, 0.055));
    const ledMat = keep(new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }));
    rackLedInst = keep(new THREE.InstancedMesh(ledGeo, ledMat, rackLedMeta.length));
    rackLedInst.frustumCulled = false;
    rackLedInst.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(rackLedMeta.length * 3), 3);
    rackLedInst.instanceColor.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < rackLedMeta.length; i++) {
      const m = rackLedMeta[i];
      _ledMat4.makeTranslation(m.x, m.y, m.z);
      rackLedInst.setMatrixAt(i, _ledMat4);
      rackLedInst.setColorAt(i, _ledCol.setHex(m.col));
    }
    rackLedInst.instanceMatrix.needsUpdate = true;
    rackLedInst.instanceColor.needsUpdate = true;
    root.add(rackLedInst);
  }

  // ---- room signs (flat on the floor, readable from the camera side) ----
  const signGeo = keep(new THREE.PlaneGeometry(4.8, 1.2).rotateX(-Math.PI / 2));
  for (const r of floor.rooms) {
    const s = (Array.isArray(r.sign) && r.sign.length >= 2)
      ? [String(r.sign[0]), String(r.sign[1]), String(r.sign[2] || '#9fb4d8')]
      : SIGN[r.id];
    if (!s) continue;
    const tex = keep(textTex(s[0], s[1], s[2]));
    const m = keep(new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
    const mesh = new THREE.Mesh(signGeo, m);
    mesh.position.set((r.rect[0] + r.rect[2] / 2) * S, 0.03, (r.rect[1] + 330) * S);
    mesh.renderOrder = 2;
    root.add(mesh);
  }

  // ---- pulsing floor hazard strip lighting for lock-in / boss rooms ----
  const hazardTex = keep(makeHazardTex());
  const lockinRooms = new Set();
  for (const d of (floor.doors || [])) {
    if (d.kind === 'lockin' && d.room) lockinRooms.add(d.room);
  }
  const roomHazards = new Map(); // roomId -> { group, mat, locked, mix }
  const stripUnitGeo = keep(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2));
  for (const r of (floor.rooms || [])) {
    if (!lockinRooms.has(r.id) && r.kind !== 'nest' && r.kind !== 'infested' && r.kind !== 'keycard') continue;
    const [rx, ry, rw, rh] = r.rect;
    const inset = 0.55;
    const x0 = rx * S + inset, z0 = ry * S + inset;
    const x1 = (rx + rw) * S - inset, z1 = (ry + rh) * S - inset;
    const spanX = Math.max(1, x1 - x0), spanZ = Math.max(1, z1 - z0);
    const cx = (x0 + x1) * 0.5, cz = (z0 + z1) * 0.5;
    const bandW = 0.44;
    const hGroup = new THREE.Group();
    hGroup.visible = false;
    const hMat = keep(new THREE.MeshBasicMaterial({
      map: hazardTex,
      color: 0xff4d3b,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    }));
    // North & South strips
    const nStrip = new THREE.Mesh(stripUnitGeo, hMat);
    nStrip.position.set(cx, 0.042, z0); nStrip.scale.set(spanX, 1, bandW); nStrip.renderOrder = 3;
    const sStrip = new THREE.Mesh(stripUnitGeo, hMat);
    sStrip.position.set(cx, 0.042, z1); sStrip.scale.set(spanX, 1, bandW); sStrip.renderOrder = 3;
    // West & East strips
    const wStrip = new THREE.Mesh(stripUnitGeo, hMat);
    wStrip.position.set(x0, 0.042, cz); wStrip.rotation.y = Math.PI / 2; wStrip.scale.set(spanZ, 1, bandW); wStrip.renderOrder = 3;
    const eStrip = new THREE.Mesh(stripUnitGeo, hMat);
    eStrip.position.set(x1, 0.042, cz); eStrip.rotation.y = Math.PI / 2; eStrip.scale.set(spanZ, 1, bandW); eStrip.renderOrder = 3;
    hGroup.add(nStrip, sStrip, wStrip, eStrip);
    root.add(hGroup);
    roomHazards.set(r.id, { group: hGroup, mat: hMat, locked: false, mix: 0 });
  }

  // ---- doors ----
  const doors = new Map();
  const post = keep(new THREE.BoxGeometry(0.34, 1.9, 0.46));
  const pad = keep(new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2));
  const postMat = keep(new THREE.MeshStandardMaterial({ color: 0x4a5266, roughness: 0.6, metalness: 0.4 }));
  for (const d of floor.doors) {
    const dx = (d.x2 - d.x1) * S, dz = (d.y2 - d.y1) * S, len = Math.hypot(dx, dz), ang = Math.atan2(dz, dx);
    const g = new THREE.Group();
    g.position.set(((d.x1 + d.x2) / 2) * S, 0, ((d.y1 + d.y2) / 2) * S);
    g.rotation.y = -ang;
    root.add(g);
    for (const sx of [-1, 1]) {
      const p = new THREE.Mesh(post, postMat);
      p.position.set(sx * (len / 2 + 0.05), 0.95, 0);
      p.castShadow = true;
      g.add(p);
    }
    const keyColor = KEY_COLOR[d.key] || KEY_COLOR.blue;
    const keyEmissive = KEY_SLAB_EMISSIVE[d.key] || KEY_SLAB_EMISSIVE.blue;
    const e = {
      id: d.id,
      kind: d.kind,
      room: d.room || '',
      keyColor,
      g,
      open: d.kind === 'lockin' || d.kind === 'auto' ? 1 : 0,
      want: d.kind === 'lockin' || d.kind === 'auto' ? 1 : 0,
      slab: null,
      glow: null,
      keypad: null,
      padMesh: null,
      hazardMat: null,
      sillMat: null,
      len,
    };
    if (d.kind === 'auto') {
      const gm = keep(new THREE.MeshStandardMaterial({ color: 0x8fe8ff, transparent: true, opacity: 0.2, roughness: 0.1, depthWrite: false }));
      const panel = new THREE.Mesh(keep(new THREE.BoxGeometry(len * 0.32, 1.5, 0.06)), gm);
      panel.position.set(-len * 0.34, 0.8, 0);
      g.add(panel);
    } else {
      const lock = d.kind === 'lockin';
      const sm = keep(lock
        ? new THREE.MeshStandardMaterial({ color: 0x701818, emissive: 0xff2a2a, emissiveIntensity: 0.9, transparent: true, opacity: 0.8, roughness: 0.4 })
        : new THREE.MeshStandardMaterial({ color: 0x39435a, emissive: keyEmissive, roughness: 0.45, metalness: 0.5 }));
      e.slab = new THREE.Mesh(keep(new THREE.BoxGeometry(len, 1.6, lock ? 0.16 : 0.34)), sm);
      e.slab.position.set(0, 0.8, 0);
      e.slab.castShadow = !lock;
      g.add(e.slab);

      if (lock) {
        // Pulsing floor hazard threshold strip + twin luminous crimson laser sill bars
        e.hazardMat = keep(new THREE.MeshBasicMaterial({
          map: hazardTex,
          color: 0xff523b,
          transparent: true,
          opacity: 0.18,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          toneMapped: false,
          polygonOffset: true,
          polygonOffsetFactor: -3,
          polygonOffsetUnits: -3,
        }));
        const threshold = new THREE.Mesh(keep(new THREE.PlaneGeometry(len + 0.5, 0.72).rotateX(-Math.PI / 2)), e.hazardMat);
        threshold.position.set(0, 0.044, 0);
        threshold.renderOrder = 3;
        g.add(threshold);

        e.sillMat = keep(new THREE.MeshBasicMaterial({
          color: 0xff3b3b,
          transparent: true,
          opacity: 0.22,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          toneMapped: false,
        }));
        const sillGeo = keep(new THREE.BoxGeometry(len, 0.032, 0.085));
        for (const sz of [-0.34, 0.34]) {
          const sill = new THREE.Mesh(sillGeo, e.sillMat);
          sill.position.set(0, 0.042, sz);
          sill.renderOrder = 3;
          g.add(sill);
        }
      } else {
        // Keycard reader + glowing top header strip (blue/red/gold/purple tinted); pulses while locked, turns green once open
        const kpMat = keep(new THREE.MeshBasicMaterial({ color: keyColor, toneMapped: false }));
        e.keypad = new THREE.Mesh(keep(new THREE.BoxGeometry(0.22, 0.34, 0.14)), kpMat);
        e.keypad.position.set(-(len / 2 + 0.05), 1.35, 0.26);
        g.add(e.keypad);
        const headerBar = new THREE.Mesh(keep(new THREE.BoxGeometry(len * 0.86, 0.08, 0.14)), kpMat);
        headerBar.position.set(0, 1.82, 0.18);
        g.add(headerBar);
        const hiKey = d.key === 'gold' || d.key === 'purple' || d.key === 'cyan';
        e.glow = keep(new THREE.MeshBasicMaterial({ color: keyColor, transparent: true, opacity: d.key === 'cyan' ? 0.42 : (hiKey ? 0.38 : 0.3), depthWrite: false, toneMapped: false }));
        e.padMesh = new THREE.Mesh(pad, e.glow);
        e.padMesh.scale.set(hiKey ? 1.5 : 1.3, 1, hiKey ? 1.5 : 1.3);
        e.padMesh.position.set(0, 0.04, 1.4);
        g.add(e.padMesh);
      }
    }
    doors.set(d.id, e);
    if (e.slab) e.slab.position.y = e.open ? -0.9 : 0.8;
  }

  // ---- stairs up ----
  const ex = floor.exit, stairs = new THREE.Group();
  stairs.position.set(ex.x * S, 0, ex.y * S);
  root.add(stairs);
  const stepM = keep(new THREE.MeshStandardMaterial({ color: 0x8d95a6, roughness: 0.8 }));
  const stripeM = keep(new THREE.MeshBasicMaterial({ color: 0xffd23f }));
  for (let i = 0; i < 6; i++) {
    const h = 0.14 * (i + 1);
    const s = new THREE.Mesh(keep(new THREE.BoxGeometry(2.6, h, 0.42)), stepM);
    s.position.set(0, h / 2, 0.9 - i * 0.42); s.castShadow = true; s.receiveShadow = true; stairs.add(s);
    const st = new THREE.Mesh(keep(new THREE.BoxGeometry(2.6, 0.012, 0.06)), stripeM);
    st.position.set(0, h + 0.006, 0.9 - i * 0.42 + 0.18); stairs.add(st);
  }
  const exitCol = isRooftopFloor ? 0x00f5d4 : 0xffd23f;
  const exitColCss = isRooftopFloor ? '#00f5d4' : '#ffd23f';
  const ringM = keep(new THREE.MeshBasicMaterial({ color: exitCol, transparent: true, opacity: 0.82, toneMapped: false, depthWrite: false }));
  const ring = new THREE.Mesh(keep(new THREE.RingGeometry(ex.r * S - 0.07, ex.r * S, 40).rotateX(-Math.PI / 2)), ringM);
  ring.position.y = 0.05;
  stairs.add(ring);
  const beamM = keep(new THREE.MeshBasicMaterial({ color: exitCol, transparent: true, opacity: isRooftopFloor ? 0.22 : 0.16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
  const beam = new THREE.Mesh(keep(new THREE.CylinderGeometry(1.1, 1.3, 4.5, 16, 1, true)), beamM);
  beam.position.y = 2.25;
  stairs.add(beam);
  const sign = new THREE.Sprite(keep(new THREE.SpriteMaterial({ map: keep(textTex(ex.label || 'STAIRS UP', isRooftopFloor ? 'deploy --prod' : 'exit(0);', exitColCss, 512, 128)), transparent: true, toneMapped: false })));
  sign.scale.set(3.4, 0.85, 1);
  sign.position.y = 3.6;
  stairs.add(sign);

  // ---- break room heal ring ----
  const br = floor.breakRoom, heal = new THREE.Group();
  heal.position.set(br.x * S, 0, br.y * S);
  root.add(heal);
  const healM = keep(new THREE.MeshBasicMaterial({ color: 0x7ed957, transparent: true, opacity: 0.5, toneMapped: false, depthWrite: false }));
  const hr = new THREE.Mesh(keep(new THREE.RingGeometry(FOUNTAIN_RADIUS * S - 0.06, FOUNTAIN_RADIUS * S, 56).rotateX(-Math.PI / 2)), healM);
  hr.position.y = 0.045;
  heal.add(hr);
  const plus = new THREE.Group();
  heal.add(plus);
  for (const [w, d] of [[0.9, 0.3], [0.3, 0.9]]) {
    const m = new THREE.Mesh(keep(new THREE.BoxGeometry(w, 0.08, d)), keep(new THREE.MeshBasicMaterial({ color: 0x7ed957, toneMapped: false })));
    plus.add(m);
  }

  function setRoomLocked(roomId, locked) {
    const rh = roomHazards.get(roomId);
    if (!rh) return;
    rh.locked = !!locked;
  }

  function setDoor(id, state) {
    const e = doors.get(id);
    if (!e) return;
    e.want = state === 'open' ? 1 : 0;
    if (e.keypad) e.keypad.material.color.set(state === 'open' ? 0x7ed957 : (e.keyColor || 0x39c2ff));
    if (e.kind === 'lockin' && e.room) {
      setRoomLocked(e.room, state !== 'open');
    }
  }

  function update(t, dt) {
    const dts = Math.min(0.1, Math.max(0, dt || 0));
    let anyHazard = false;

    for (const e of doors.values()) {
      if (e.slab) {
        e.open += (e.want - e.open) * Math.min(1, dts * 7);
        e.slab.position.y = 0.8 - e.open * 1.7;
        e.slab.visible = e.open < 0.97;
        if (e.kind === 'lockin') {
          e.slab.material.emissiveIntensity = 0.65 + 0.45 * Math.sin(t * 8);
        }
      }
      if (e.hazardMat) {
        const lockedAmt = 1 - e.open;
        if (lockedAmt > 0.05) {
          anyHazard = true;
          const pulse = 0.5 + 0.5 * Math.sin(t * 7.5);
          e.hazardMat.opacity = 0.24 + lockedAmt * (0.34 + 0.36 * pulse);
          if (e.sillMat) e.sillMat.opacity = 0.28 + lockedAmt * (0.38 + 0.32 * pulse);
        } else {
          e.hazardMat.opacity = 0.14 + 0.04 * Math.sin(t * 2.5);
          if (e.sillMat) e.sillMat.opacity = 0.16 + 0.05 * Math.sin(t * 2.5);
        }
      }
      if (e.glow) {
        e.glow.opacity = e.want ? 0.1 : 0.22 + 0.16 * Math.sin(t * 3.5);
        e.glow.color.set(e.want ? 0x7ed957 : (e.keyColor || 0x39c2ff));
      }
    }

    for (const rh of roomHazards.values()) {
      const target = rh.locked ? 1 : 0;
      rh.mix += (target - rh.mix) * Math.min(1, dts * 6.5);
      if (rh.mix > 0.01) {
        anyHazard = true;
        rh.group.visible = true;
        const pulse = 0.5 + 0.5 * Math.sin(t * 6.8);
        rh.mat.opacity = rh.mix * (0.26 + 0.28 * pulse);
      } else {
        rh.mix = 0;
        rh.group.visible = false;
      }
    }

    if (anyHazard) {
      hazardTex.offset.x = (t * 0.45) % 1;
    }

    if (rackLedInst) {
      for (let i = 0; i < rackLedMeta.length; i++) {
        const m = rackLedMeta[i];
        const blink = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * m.rate + m.ph));
        _ledCol.setHex(m.col).multiplyScalar(blink);
        rackLedInst.setColorAt(i, _ledCol);
      }
      rackLedInst.instanceColor.needsUpdate = true;
    }

    ringM.opacity = 0.55 + 0.35 * Math.sin(t * 3);
    beamM.opacity = 0.12 + 0.07 * Math.sin(t * 2.2);
    beam.rotation.y = t * 0.5;
    healM.opacity = 0.35 + 0.2 * Math.sin(t * 2.4);
    plus.position.y = 0.25 + 0.06 * Math.sin(t * 2.4);
    plus.rotation.y = t * 0.8;
  }

  return {
    update,
    setDoor,
    setRoomLocked,
    dispose() {
      scene.remove(root);
      for (const o of disposables) {
        try { o.dispose(); } catch (_) { /* ignore */ }
      }
      doors.clear();
      roomHazards.clear();
    },
  };
}
export default createFloor;
