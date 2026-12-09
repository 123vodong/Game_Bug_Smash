// 3D effects for roster-expansion statuses, 13 item/augment procs, and 3 persistent CC overlays
// (airborne, poly, ground) plus stasis/stealth/frost/grievous/lastStand overlays.
// Zero raw Unicode emojis; bounded pre-allocated pools; deterministic teardown in dispose().
// Author: Duke Nguyen (duc.nguyen@onethesis.com)

const DEFAULT_SH = { RING: 0, FLASH: 1, RAYS: 2, STREAK: 3, PLUS: 4, HEX: 5, CHEVRON: 6, BLOT: 7 };
const S = 0.01;
const MAX_GRIEVOUS_SPRITES = 10;
const MAX_AIR_SHADOWS = 10;
const MAX_POLY_LINES = 8;
const MAX_FROST_ENTRIES = 10;
const MAX_OVERLAY_ENTRIES = 10;
const MAX_STASIS_OVERLAYS = 6;
const MAX_LASTSTAND_OVERLAYS = 6;
const MAX_SUMMON_ENTRIES = 8;

function hasBuffTag(buffs, tok) {
  if (!buffs) return false;
  const s = String(buffs);
  return s === tok || s.startsWith(tok + ',') || s.endsWith(',' + tok) || s.includes(',' + tok + ',');
}

function isStealthedChamp(ch) {
  return !!(ch && (ch.stealthed || hasBuffTag(ch.buffs, 'stealth')));
}

function isAirborneBuffs(buffs) {
  return hasBuffTag(buffs, 'cc:air') || hasBuffTag(buffs, 'cc:airborne') || hasBuffTag(buffs, 'cc:knockup');
}

export function createStatusFx({
  THREE = null,
  root = null,
  pos,
  ent = null,
  kit,
  vfxPool = null,
  parts = null,
  sh = null,
  SH: shArg = null,
  floatNumber = null,
  suppressHpNum = null,
  units = null,
  source = null,
  isNearCam = null,
  onMeleeCrit = null,
  onScorch = null,
  quality = null,
}) {
  const SH = shArg || (kit && kit.SH) || DEFAULT_SH;
  const shPool = sh || (kit && kit.sh) || null;
  const partPool = parts || (kit && kit.parts) || null;
  const vfx = vfxPool || (kit && kit.vfxPool) || null;
  const lookupEnt = typeof ent === 'function' ? ent : (kit && typeof kit.ent === 'function' ? kit.ent : () => null);
  const nearCam = typeof isNearCam === 'function' ? isNearCam : () => true;
  const fin2 = (a, b) => Number.isFinite(a) && Number.isFinite(b);
  const fin4 = (a, b, c, d) => Number.isFinite(a) && Number.isFinite(b) && Number.isFinite(c) && Number.isFinite(d);
  const rnd = (kit && typeof kit.rnd === 'function')
    ? kit.rnd
    : (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));

  let tier = (kit && kit.lite) ? 'low' : 'high';
  let reducedMotion = false;
  let disposed = false;

  const tierCount = (h, m, l) => (tier === 'low' ? l : (tier === 'med' ? m : h));
  const useRichPool = () => !!vfx && tier !== 'low';

  const arenas = new Map();
  const statusGroup = (THREE && root) ? new THREE.Group() : null;
  if (statusGroup) {
    statusGroup.name = 'fx-status-overlays';
    root.add(statusGroup);
  }

  // Scratch vectors & 2D sim positions (zero per-frame heap allocations)
  const _vA = THREE ? new THREE.Vector3() : { x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; } };
  const _vB = THREE ? new THREE.Vector3() : { x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; } };
  const _vC = THREE ? new THREE.Vector3() : { x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; } };
  const _posA = { x: 0, y: 0 };
  const _posB = { x: 0, y: 0 };

  const seg = (x0, y0, x1, y1, color, w = 16, dur = 0.25, alpha = 0.85) => {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const d = Math.hypot(dx, dy);
    if (d > 1) kit.line(x0, y0, dx / d, dy / d, d, w, color, dur, alpha);
  };

  const shape = (type, x, y, size, color, opts) => {
    if (typeof kit.shape === 'function') kit.shape(type, x, y, size, color, opts);
  };

  const pulseRim = (id, col, intensity, dur) => {
    if (typeof kit.pulseRim === 'function') kit.pulseRim(id, col, intensity, dur);
  };

  const light = (x, y, z, col, peak, dur) => {
    if (typeof kit.light === 'function') kit.light(x, y, z, col, peak, dur);
  };

  const shake = (amt) => {
    if (typeof kit.shake === 'function') kit.shake(amt);
  };

  function resolvePos(id, fallbackX, fallbackY, out = _posA) {
    const p = id != null ? pos(id, out) : null;
    if (p && fin2(p.x, p.y)) return p;
    if (fin2(fallbackX, fallbackY)) {
      out.x = fallbackX;
      out.y = fallbackY;
      return out;
    }
    return null;
  }

  function resolveSocket(id, socketName, fallbackX, fallbackY, fallbackYWorld, out) {
    if (id != null && units && typeof units.getSocketWorldPos === 'function') {
      if (units.getSocketWorldPos(id, socketName, out)) return true;
    }
    const p = resolvePos(id, fallbackX, fallbackY);
    if (!p) return false;
    out.set(p.x * S, fallbackYWorld, p.y * S);
    return true;
  }

  function getMyTeam(st) {
    const localId = source ? source.localId : null;
    const me = st && st.champions && st.champions.get && localId != null ? st.champions.get(localId) : null;
    if (me && me.team) return me.team;
    if (source && source.welcome && source.welcome.team) return source.welcome.team;
    return 'blue';
  }

  // ---------------------------------------------------------------------------
  // Pre-allocated GPU Resource Pools (Strict Memory-Leak Caps, 0 Raw Emojis)
  // ---------------------------------------------------------------------------

  // 1. Grievous Wounds overhead red-lint warning octagon (1 shared 128x128 CanvasTexture, <= 10 Sprites)
  let grievousTex = null;
  const grievousSpritePool = [];
  function ensureGrievousTex() {
    if (grievousTex || !THREE || typeof document === 'undefined') return grievousTex;
    const cv = document.createElement('canvas');
    cv.width = 128;
    cv.height = 128;
    const g = cv.getContext('2d');
    const cx = 64;
    const cy = 60;
    const rad = 48;

    // Octagonal crimson lint badge backdrop
    g.beginPath();
    for (let i = 0; i < 8; i += 1) {
      const a = (i * Math.PI) / 4 + Math.PI / 8;
      const vx = cx + Math.cos(a) * rad;
      const vy = cy + Math.sin(a) * rad;
      if (i === 0) g.moveTo(vx, vy);
      else g.lineTo(vx, vy);
    }
    g.closePath();
    g.fillStyle = 'rgba(28, 6, 12, 0.86)';
    g.fill();
    g.lineWidth = 5;
    g.strokeStyle = '#ff2e4c';
    g.stroke();

    // Muted emerald medical cross inside
    g.fillStyle = 'rgba(74, 222, 128, 0.58)';
    g.fillRect(cx - 8, cy - 26, 16, 44);
    g.fillRect(cx - 22, cy - 12, 44, 16);

    // Bold crimson prohibition diagonal slash bisecting the cross
    g.strokeStyle = '#ff2e4c';
    g.lineWidth = 8;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(cx - 26, cy - 28);
    g.lineTo(cx + 26, cy + 20);
    g.stroke();

    // Jagged red IDE-linter squiggle underline beneath the cross
    g.strokeStyle = '#ff4d6a';
    g.lineWidth = 4;
    g.beginPath();
    const sqY = cy + 31;
    for (let i = 0; i <= 6; i += 1) {
      const sx = cx - 27 + i * 9;
      const sy = sqY + (i % 2 === 0 ? -3.5 : 3.5);
      if (i === 0) g.moveTo(sx, sy);
      else g.lineTo(sx, sy);
    }
    g.stroke();

    grievousTex = new THREE.CanvasTexture(cv);
    grievousTex.colorSpace = THREE.SRGBColorSpace;
    return grievousTex;
  }

  function borrowGrievousSprite() {
    if (!THREE || !statusGroup) return null;
    for (let i = 0; i < grievousSpritePool.length; i += 1) {
      if (!grievousSpritePool[i].inUse) {
        grievousSpritePool[i].inUse = true;
        grievousSpritePool[i].sp.visible = true;
        return grievousSpritePool[i];
      }
    }
    if (grievousSpritePool.length >= MAX_GRIEVOUS_SPRITES) return null;
    const tex = ensureGrievousTex();
    const mat = new THREE.SpriteMaterial({
      map: tex || null,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    });
    const sp = new THREE.Sprite(mat);
    sp.renderOrder = 59;
    sp.scale.set(0.64, 0.64, 1);
    statusGroup.add(sp);
    const slot = { sp, mat, inUse: true };
    grievousSpritePool.push(slot);
    return slot;
  }

  function releaseGrievousSprite(slot) {
    if (!slot || !slot.inUse) return;
    slot.inUse = false;
    slot.sp.visible = false;
  }

  // 2. Airborne ground shadow disc pool (1 shared CanvasTexture + 1 PlaneGeometry, <= 10 meshes)
  let airShadowTex = null;
  let airShadowGeo = null;
  const airShadowPool = [];

  function ensureAirShadowResources() {
    if (!THREE) return false;
    if (!airShadowGeo) {
      airShadowGeo = new THREE.PlaneGeometry(1.5, 1.5);
      airShadowGeo.rotateX(-Math.PI / 2);
    }
    if (!airShadowTex && typeof document !== 'undefined') {
      const cv = document.createElement('canvas');
      cv.width = 64;
      cv.height = 64;
      const g = cv.getContext('2d');
      const grad = g.createRadialGradient(32, 32, 4, 32, 32, 30);
      grad.addColorStop(0.0, 'rgba(4, 8, 16, 0.74)');
      grad.addColorStop(0.55, 'rgba(4, 8, 16, 0.42)');
      grad.addColorStop(1.0, 'rgba(4, 8, 16, 0.0)');
      g.fillStyle = grad;
      g.fillRect(0, 0, 64, 64);
      airShadowTex = new THREE.CanvasTexture(cv);
      airShadowTex.colorSpace = THREE.SRGBColorSpace;
    }
    return true;
  }

  function borrowAirShadow() {
    if (!THREE || !statusGroup) return null;
    for (let i = 0; i < airShadowPool.length; i += 1) {
      if (!airShadowPool[i].inUse) {
        airShadowPool[i].inUse = true;
        airShadowPool[i].mesh.visible = true;
        return airShadowPool[i];
      }
    }
    if (airShadowPool.length >= MAX_AIR_SHADOWS) return null;
    ensureAirShadowResources();
    const mat = new THREE.MeshBasicMaterial({
      map: airShadowTex || null,
      color: 0x050810,
      transparent: true,
      opacity: 0.68,
      depthWrite: false,
      toneMapped: false,
    });
    const mesh = new THREE.Mesh(airShadowGeo, mat);
    mesh.renderOrder = 3;
    mesh.frustumCulled = false;
    statusGroup.add(mesh);
    const slot = { mesh, mat, inUse: true };
    airShadowPool.push(slot);
    return slot;
  }

  function releaseAirShadow(slot) {
    if (!slot || !slot.inUse) return;
    slot.inUse = false;
    slot.mesh.visible = false;
  }

  // 3. Poly neon wireframe prism cage pool (1 shared EdgesGeometry + 1 LineBasicMaterial, <= 8 LineSegments)
  let polyWireGeo = null;
  let polyWireMat = null;
  const polyWirePool = [];

  function ensurePolyWireResources() {
    if (!THREE) return false;
    if (!polyWireGeo) {
      const oct = new THREE.OctahedronGeometry(0.68, 0);
      polyWireGeo = new THREE.EdgesGeometry(oct);
      oct.dispose();
    }
    if (!polyWireMat) {
      polyWireMat = new THREE.LineBasicMaterial({
        color: 0x35e0c0,
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      });
    }
    return true;
  }

  function borrowPolyWire() {
    if (!THREE || !statusGroup) return null;
    for (let i = 0; i < polyWirePool.length; i += 1) {
      if (!polyWirePool[i].inUse) {
        polyWirePool[i].inUse = true;
        polyWirePool[i].lines.visible = true;
        return polyWirePool[i];
      }
    }
    if (polyWirePool.length >= MAX_POLY_LINES) return null;
    ensurePolyWireResources();
    const lines = new THREE.LineSegments(polyWireGeo, polyWireMat);
    lines.renderOrder = 6;
    lines.frustumCulled = false;
    statusGroup.add(lines);
    const slot = { lines, inUse: true };
    polyWirePool.push(slot);
    return slot;
  }

  function releasePolyWire(slot) {
    if (!slot || !slot.inUse) return;
    slot.inUse = false;
    slot.lines.visible = false;
  }

  // ---------------------------------------------------------------------------
  // Persistent Overlay Trackers (Bounded Maps, Zero-Leak Release)
  // ---------------------------------------------------------------------------
  const stasisMap = new Map();
  const stealthMap = new Map();
  const frostMap = new Map();
  const grievousMap = new Map();
  const lastStandMap = new Map();
  const airMap = new Map();
  const polyMap = new Map();
  const groundMap = new Map();
  const summonMap = new Map(); // id -> { id, sid, kind, x, y, r, col, left, ph, dustAcc, ringH, hexH, glowH }
  const airMeta = new Map(); // records { dur } from onCc airborne events (<= 16 entries)

  const seenStasis = new Set();
  const seenStealth = new Set();
  const seenGrievous = new Set();
  const seenLastStand = new Set();
  const seenAir = new Set();
  const seenPoly = new Set();
  const seenGround = new Set();

  function killHandle(h) {
    if (h && shPool) shPool.kill(h);
  }

  function releaseStasisEntry(entry, shatter, wx, wz) {
    if (entry.dome) { entry.dome.release(); entry.dome = null; }
    if (entry.sigil) { entry.sigil.release(); entry.sigil = null; }
    killHandle(entry.hexH); entry.hexH = null;
    killHandle(entry.ringH); entry.ringH = null;
    if (shatter && fin2(wx, wz)) {
      if (shPool) shPool.add({ type: SH.RING, x: wx, y: wz, z: 0.14, sx: 1.6, dur: 0.32, color: 0xffd23f, alpha: 0.92, prio: 1 });
      const shards = tierCount(8, 4, 0);
      if (shards > 0 && vfx) {
        vfx.spawnEffect({
          dur: 0.48,
          onInit(ctx) {
            ctx.burstInstanced('shard', {
              origin: { x: wx, y: 0.85, z: wz },
              count: shards,
              spreadRadius: 0.32,
              speedMin: 2.2,
              speedMax: 4.8,
              upMin: 1.4,
              upMax: 3.4,
              scaleMin: 0.12,
              scaleMax: 0.24,
              life: 0.44,
              drag: 2.0,
              gravity: 8.5,
              floorClamp: true,
              colorA: '#ffd23f',
              colorB: '#fff9d6',
              hdr: reducedMotion ? 1.2 : 1.85,
            });
          },
        });
      }
    }
  }

  function releaseStealthEntry(entry) {
    killHandle(entry.hexH); entry.hexH = null;
    killHandle(entry.ringH); entry.ringH = null;
  }

  function releaseFrostEntry(entry) {
    killHandle(entry.hexH); entry.hexH = null;
    killHandle(entry.ringH); entry.ringH = null;
  }

  function releaseGrievousEntry(entry) {
    releaseGrievousSprite(entry.spSlot); entry.spSlot = null;
    killHandle(entry.ringH); entry.ringH = null;
  }

  function releaseLastStandEntry(entry) {
    if (entry.dome) { entry.dome.release(); entry.dome = null; }
    killHandle(entry.hexH); entry.hexH = null;
    killHandle(entry.ringH); entry.ringH = null;
  }

  function releaseAirEntry(entry, touchdown, wx, wz) {
    for (let i = 0; i < entry.rings.length; i += 1) {
      killHandle(entry.rings[i]);
      entry.rings[i] = null;
    }
    releaseAirShadow(entry.shadowSlot); entry.shadowSlot = null;
    if (touchdown && fin2(wx, wz)) {
      if (shPool) shPool.add({ type: SH.RING, x: wx, y: wz, z: 0.08, sx: 1.25, dur: 0.28, color: 0xdbeafe, alpha: 0.85, prio: 1 });
      const dustN = tierCount(6, 3, 0);
      if (partPool && dustN > 0) {
        for (let i = 0; i < dustN; i += 1) {
          const a = rnd(6.283);
          const spd = rnd(0.8, 2.0);
          partPool.puff(wx, 0.12, wz, Math.cos(a) * spd, rnd(0.5, 1.3), Math.sin(a) * spd, 0.34, 0.12, 0xdbeafe, 0.8, -1.8, 1.8);
        }
      }
    }
  }

  function releasePolyEntry(entry, shatter, wx, wz) {
    if (entry.cage) { entry.cage.release(); entry.cage = null; }
    releasePolyWire(entry.wireSlot); entry.wireSlot = null;
    killHandle(entry.hexH); entry.hexH = null;
    if (shatter && fin2(wx, wz)) {
      if (shPool) shPool.add({ type: SH.RING, x: wx, y: wz, z: 0.12, sx: 1.4, dur: 0.26, color: 0x35e0c0, alpha: 0.90, prio: 1 });
      const shards = tierCount(8, 4, 0);
      if (shards > 0 && vfx) {
        vfx.spawnEffect({
          dur: 0.42,
          onInit(ctx) {
            ctx.burstInstanced('shard', {
              origin: { x: wx, y: 0.82, z: wz },
              count: shards,
              spreadRadius: 0.28,
              speedMin: 2.0,
              speedMax: 4.5,
              upMin: 1.2,
              upMax: 3.0,
              scaleMin: 0.11,
              scaleMax: 0.20,
              life: 0.38,
              drag: 2.0,
              gravity: 7.5,
              floorClamp: true,
              colorA: '#35e0c0',
              colorB: '#e8fffb',
              hdr: reducedMotion ? 1.15 : 1.8,
            });
          },
        });
      }
    }
  }

  function releaseGroundEntry(entry) {
    killHandle(entry.outerHex); entry.outerHex = null;
    killHandle(entry.innerHex); entry.innerHex = null;
    for (let i = 0; i < entry.links.length; i += 1) {
      killHandle(entry.links[i]);
      entry.links[i] = null;
    }
    for (let i = 0; i < entry.bolts.length; i += 1) {
      killHandle(entry.bolts[i]);
      entry.bolts[i] = null;
    }
    if (entry.sigil) { entry.sigil.release(); entry.sigil = null; }
  }

  function releaseSummonEntry(entry) {
    killHandle(entry.ringH); entry.ringH = null;
    killHandle(entry.hexH); entry.hexH = null;
    killHandle(entry.glowH); entry.glowH = null;
  }

  function upsertSummon(m, quiet = false) {
    const key = m.id != null ? m.id : (m.sid != null ? 's:' + m.sid : null);
    const p = resolvePos(m.id, m.x, m.y);
    if (key == null || !p) return;
    const prev = summonMap.get(key);
    if (prev) {
      releaseSummonEntry(prev);
      summonMap.delete(key);
    } else if (summonMap.size >= MAX_SUMMON_ENTRIES) {
      const oldestKey = summonMap.keys().next().value;
      if (oldestKey !== undefined) {
        releaseSummonEntry(summonMap.get(oldestKey));
        summonMap.delete(oldestKey);
      }
    }
    const r = Math.max(80, Number(m.r) || 180);
    const col = Number.isFinite(m.color) ? m.color : 0xffd23f;
    const left = Math.max(0.5, (Number(m.ms) || 5000) / 1000);
    summonMap.set(key, {
      id: m.id != null ? m.id : null,
      sid: m.sid != null ? m.sid : null,
      kind: m.kind || 'light',
      x: p.x,
      y: p.y,
      r,
      col,
      left,
      ph: 0,
      dustAcc: 0,
      ringH: null,
      hexH: null,
      glowH: null,
    });
    if (!quiet && nearCam(p.x, p.y)) {
      kit.flash(p.x, p.y, 76, 0xfff9d6, 0.24);
      kit.ring(p.x, p.y, r, col, 0.42, 0, 0.90);
      kit.rays(p.x, p.y, Math.min(130, r * 0.72), 0xfff3a8, 0.36);
      light(p.x, p.y, 1.35, col, 9, 0.28);
    }
  }

  function clearAllOverlays() {
    for (const e of stasisMap.values()) releaseStasisEntry(e, false);
    stasisMap.clear();
    for (const e of stealthMap.values()) releaseStealthEntry(e);
    stealthMap.clear();
    for (const e of frostMap.values()) releaseFrostEntry(e);
    frostMap.clear();
    for (const e of grievousMap.values()) releaseGrievousEntry(e);
    grievousMap.clear();
    for (const e of lastStandMap.values()) releaseLastStandEntry(e);
    lastStandMap.clear();
    for (const e of airMap.values()) releaseAirEntry(e, false);
    airMap.clear();
    for (const e of polyMap.values()) releasePolyEntry(e, false);
    polyMap.clear();
    for (const e of groundMap.values()) releaseGroundEntry(e);
    groundMap.clear();
    for (const e of summonMap.values()) releaseSummonEntry(e);
    summonMap.clear();
    airMeta.clear();
    arenas.clear();
  }

  // ---------------------------------------------------------------------------
  // Pillar 1 Helpers: 13 Item Active/Passive & Code Augment 3D VFX
  // ---------------------------------------------------------------------------
  function handleItemAct(m) {
    const id = m.id != null ? m.id : m.sid;
    const p = resolvePos(id, m.x, m.y);
    if (!p) return;
    const wx = p.x * S;
    const wz = p.y * S;

    if (m.item === 'stasis') {
      if (shPool) shPool.add({ type: SH.FLASH, x: wx, y: wz, z: 0.85, sx: 1.5, dur: 0.24, color: 0xfff6cc, alpha: 0.96, prio: 1 });
      const shards = tierCount(10, 6, 3);
      if (shards > 0 && vfx) {
        vfx.spawnEffect({
          dur: 0.56,
          onInit(ctx) {
            ctx.burstInstanced('shard', {
              origin: { x: wx, y: 0.85, z: wz },
              count: shards,
              spreadRadius: 0.28,
              speedMin: 1.8,
              speedMax: 4.2,
              upMin: 1.4,
              upMax: 3.2,
              scaleMin: 0.12,
              scaleMax: 0.22,
              life: 0.50,
              drag: 2.2,
              gravity: 7.5,
              floorClamp: true,
              colorA: '#ffd23f',
              colorB: '#fff9d6',
              hdr: reducedMotion ? 1.2 : 1.8,
            });
          },
        });
      }
      pulseRim(id, 0xffd23f, 2.0, 0.35);
      light(p.x, p.y, 1.1, 0xffd23f, 11, 0.30);
      return;
    }

    if (m.item === 'cleanse') {
      if (useRichPool()) {
        const glintN = tierCount(14, 8, 0);
        vfx.spawnEffect({
          dur: 0.78,
          onInit(ctx) {
            const sig = ctx.mesh('sigil', 'plane', {
              style: 1,
              spinDir: reducedMotion ? 0 : -2.4,
              primary: '#39ff14',
              secondary: '#6cffd6',
              core: '#ffffff',
            });
            if (sig) {
              sig.setPos(wx, 0.12, wz).setRot(-Math.PI * 0.5, 0, 0).setScale(0.9);
              ctx.data.sig = sig;
            }
            if (glintN > 0) {
              ctx.burstInstanced('glint', {
                origin: { x: wx, y: 0.45, z: wz },
                count: glintN,
                spreadRadius: 0.42,
                speedMin: 1.4,
                speedMax: 3.4,
                upMin: 1.8,
                upMax: 3.8,
                scaleMin: 0.12,
                scaleMax: 0.24,
                life: 0.62,
                drag: 1.8,
                gravity: 1.2,
                floorClamp: true,
                colorA: '#39ff14',
                colorB: '#ffffff',
                hdr: reducedMotion ? 1.2 : 1.9,
              });
            }
          },
          onUpdate(t, _dt, _beats, ctx) {
            const sig = ctx.data.sig;
            if (!sig) return;
            const u = Math.min(1, t / 0.78);
            const scl = 0.9 + u * 1.5;
            sig.setScale(scl);
            sig.setOpacity(1 - u * u);
            sig.setTime(t);
          },
        });
      }
      kit.ring(p.x, p.y, 165, 0x39ff14, 0.42, 0, 0.94);
      kit.ring(p.x, p.y, 115, 0x6cffd6, 0.36, 0.05, 0.86);
      if (shPool) {
        for (let i = 0; i < 3; i += 1) {
          const ang = i * ((Math.PI * 2) / 3);
          shPool.add({
            type: SH.CHEVRON,
            x: wx + Math.cos(ang) * 0.65,
            y: wz + Math.sin(ang) * 0.65,
            z: 0.32,
            rot: ang,
            sx: 0.58,
            sz: 0.58,
            dur: 0.36,
            color: 0x39ff14,
            alpha: 0.9,
            prio: 1,
          });
        }
      }
      if (partPool) {
        const n = tierCount(12, 7, 4);
        for (let i = 0; i < n; i += 1) {
          const a = rnd(6.283);
          const rad = rnd(0.25, 0.75);
          partPool.puff(wx + Math.cos(a) * rad, 0.25, wz + Math.sin(a) * rad, Math.cos(a) * 0.8, rnd(1.8, 3.4), Math.sin(a) * 0.8, 0.55, 0.13, i % 2 ? 0x6cffd6 : 0x39ff14, 0.92, 0, 0.8);
        }
      }
      pulseRim(id, 0x39ff14, 1.8, 0.45);
      light(p.x, p.y, 1.0, 0x39ff14, 10, 0.28);
      return;
    }

    if (m.item === 'veil') {
      if (shPool) {
        shPool.add({ type: SH.HEX, x: wx, y: wz, z: 0.12, sx: 1.5, dur: 0.38, color: 0xb084ff, alpha: 0.92, prio: 1 });
        shPool.add({ type: SH.BLOT, x: wx, y: wz, z: 0.22, sx: 1.35, dur: 0.42, color: 0x2b1a4a, alpha: 0.85, prio: 1 });
      }
      if (partPool) {
        const n = tierCount(14, 8, 4);
        for (let i = 0; i < n; i += 1) {
          const a = rnd(6.283);
          const rad = rnd(0.2, 0.65);
          partPool.puff(wx + Math.cos(a) * rad, rnd(0.15, 0.6), wz + Math.sin(a) * rad, Math.cos(a) * 0.7, rnd(1.5, 3.0), Math.sin(a) * 0.7, 0.52, 0.13, i % 2 ? 0x6cffd6 : 0xb084ff, 0.9, 0, 0.9);
        }
      }
      pulseRim(id, 0xb084ff, 1.7, 0.40);
    }
  }

  function handleItemProc(m) {
    const proc = m.proc;
    const tid = m.id;
    const p = resolvePos(tid, m.x, m.y);
    if (!p) return;
    const wx = p.x * S;
    const wz = p.y * S;

    switch (proc) {
      case 'crit':
      case 'crit3': {
        const isC3 = proc === 'crit3';
        if (shPool) {
          shPool.add({ type: SH.FLASH, x: wx, y: wz, z: 0.78, sx: isC3 ? 1.42 : 1.25, dur: 0.20, color: 0xfff0c2, alpha: 0.98, prio: 1 });
          shPool.add({ type: SH.STREAK, x: wx, y: wz, z: 0.82, rot: 0.663, sx: 1.15, sz: 0.16, dur: 0.22, color: 0xff4500, alpha: 0.95, prio: 1 });
          shPool.add({ type: SH.STREAK, x: wx, y: wz, z: 0.84, rot: -0.663, sx: 1.15, sz: 0.16, dur: 0.22, color: 0xff9800, alpha: 0.95, prio: 1 });
          shPool.add({ type: SH.RAYS, x: wx, y: wz, z: 0.80, rot: rnd(3.14), sx: isC3 ? 1.50 : 1.35, dur: 0.24, color: 0xff6b1a, alpha: 0.92, prio: 1 });
        }
        if (useRichPool()) {
          const glintN = tierCount(8, 5, 0);
          vfx.spawnEffect({
            dur: 0.22,
            onInit(ctx) {
              const bolt = ctx.lightning({
                outer: '#661200',
                mid: isC3 ? '#ff6a00' : '#ff4d00',
                hot: isC3 ? '#ffd23f' : '#fff4c2',
                scrollSpeed: 5.8,
                hdrBoost: reducedMotion ? 1.4 : 2.2,
              });
              ctx.data.bolt = bolt;
              if (glintN > 0) {
                ctx.burstInstanced('glint', {
                  origin: { x: wx, y: 0.85, z: wz },
                  count: glintN,
                  spreadRadius: 0.24,
                  speedMin: 2.2,
                  speedMax: 5.2,
                  upMin: 1.2,
                  upMax: 3.2,
                  scaleMin: 0.12,
                  scaleMax: 0.24,
                  life: 0.28,
                  drag: 2.4,
                  gravity: 3.5,
                  floorClamp: true,
                  colorA: '#fff4c2',
                  colorB: '#ff4d00',
                  hdr: reducedMotion ? 1.3 : 2.1,
                });
              }
            },
            onUpdate(t, _dt, _beats, ctx) {
              const bolt = ctx.data.bolt;
              if (!bolt) return;
              if (t > 0.18) { bolt.setVisible(false); return; }
              _vA.set(wx, 2.1, wz);
              _vB.set(wx, 0.55, wz);
              const wMul = isC3 ? 1.25 : 1.0;
              bolt.update(_vA, _vB, {
                seed: ((t * 24) | 0) * 17 + 5,
                jitter: 0.28,
                widthStart: 0.15 * wMul,
                widthEnd: 0.06 * wMul,
              });
              bolt.setOpacity(1 - t / 0.18);
              bolt.setTime(t);
            },
          });
        }
        pulseRim(tid, 0xff5500, 1.65, 0.22);
        if (m.sid != null && typeof onMeleeCrit === 'function') onMeleeCrit(m.sid);
        if (source && m.sid != null && m.sid === source.localId) shake(0.035);
        if (Number.isFinite(m.dmg) && m.dmg >= 1 && typeof floatNumber === 'function') {
          floatNumber(wx, wz, 2.05, `${Math.round(m.dmg)}!`, '#ff9800', { style: 'crit' });
          if (tid != null && typeof suppressHpNum === 'function') suppressHpNum(tid, 180);
        }
        break;
      }

      case 'lifeline': {
        if (useRichPool()) {
          const glintN = tierCount(14, 8, 0);
          vfx.spawnEffect({
            dur: 1.15,
            onInit(ctx) {
              const dome = ctx.mesh('dome', 'energyDome', {
                base: '#4a3204',
                rim: '#ffd23f',
                hot: '#fffbe0',
                fresnelPower: 1.9,
                contactWidth: 0.65,
                hdrBoost: reducedMotion ? 1.3 : 1.95,
                additive: true,
              });
              if (dome) {
                dome.setPos(wx, 0.05, wz).setScale(0.35);
                ctx.data.dome = dome;
              }
              if (glintN > 0) {
                ctx.burstInstanced('glint', {
                  origin: { x: wx, y: 0.75, z: wz },
                  count: glintN,
                  spreadRadius: 0.45,
                  speedMin: 1.8,
                  speedMax: 4.2,
                  upMin: 1.6,
                  upMax: 3.6,
                  scaleMin: 0.12,
                  scaleMax: 0.24,
                  life: 0.58,
                  drag: 2.0,
                  gravity: 2.0,
                  floorClamp: true,
                  colorA: '#fffbe0',
                  colorB: '#ffd23f',
                  hdr: reducedMotion ? 1.25 : 1.9,
                });
              }
            },
            onUpdate(t, _dt, _beats, ctx) {
              const dome = ctx.data.dome;
              if (!dome) return;
              const lp = resolvePos(tid, p.x, p.y);
              if (lp) dome.setPos(lp.x * S, 0.05, lp.y * S);
              let scl = 1.28;
              let op = 1.0;
              let diss = 0.0;
              if (t < 0.14) {
                const u = t / 0.14;
                scl = 0.35 + (1.28 - 0.35) * (1 - (1 - u) * (1 - u));
              } else if (t > 0.75) {
                const u = Math.min(1, (t - 0.75) / 0.40);
                op = 1 - u;
                diss = u * 0.85;
              } else if (!reducedMotion) {
                scl = 1.28 + Math.sin((t - 0.14) * 8.0) * 0.04;
              }
              dome.setScale(scl);
              dome.setOpacity(op);
              dome.setDissolve(diss);
              dome.setTime(t);
            },
          });
        }
        kit.ring(p.x, p.y, 155, 0xffd23f, 0.45, 0, 0.94);
        kit.hex(p.x, p.y, 118, 0xfff3a8, 0.50, 0.04, 0.88);
        pulseRim(tid, 0xffd23f, 2.0, 0.45);
        light(p.x, p.y, 1.1, 0xffd23f, 12, 0.30);
        break;
      }

      case 'thorns': {
        // [B3] FoW Sanitized Source Guard: only draw reflected arc / defender hex when source is visible.
        const hasSrc = Boolean(m.sid || (Number.isFinite(m.x0) && Number.isFinite(m.y0)));
        if (hasSrc) {
          const defP = resolvePos(m.sid, m.x0, m.y0);
          if (defP) {
            const dwx = defP.x * S;
            const dwz = defP.y * S;
            if (useRichPool()) {
              vfx.spawnEffect({
                dur: 0.24,
                onInit(ctx) {
                  ctx.data.bolt = ctx.lightning({
                    outer: '#4a2400',
                    mid: '#ffb833',
                    hot: '#ffffff',
                    scrollSpeed: 6.2,
                    hdrBoost: reducedMotion ? 1.35 : 2.1,
                  });
                },
                onUpdate(t, _dt, _beats, ctx) {
                  const bolt = ctx.data.bolt;
                  if (!bolt) return;
                  resolveSocket(m.sid, 'chest', defP.x, defP.y, 0.85, _vA);
                  resolveSocket(tid, 'chest', Number.isFinite(m.x1) ? m.x1 : p.x, Number.isFinite(m.y1) ? m.y1 : p.y, 0.85, _vB);
                  bolt.update(_vA, _vB, {
                    seed: ((t * 24) | 0) * 19 + 11,
                    jitter: 0.34,
                    widthStart: 0.14,
                    widthEnd: 0.06,
                  });
                  bolt.setOpacity(Math.max(0, 1 - t / 0.24));
                  bolt.setTime(t);
                },
              });
            } else {
              const ax = Number.isFinite(m.x1) ? m.x1 : p.x;
              const ay = Number.isFinite(m.y1) ? m.y1 : p.y;
              seg(defP.x, defP.y, ax, ay, 0xffb833, 14, 0.20, 0.92);
              seg(defP.x, defP.y, ax, ay, 0xffffff, 6, 0.16, 0.86);
            }
            if (shPool) {
              shPool.add({ type: SH.HEX, x: dwx, y: dwz, z: 0.55, sx: 1.0, dur: 0.22, color: 0xffb833, alpha: 0.92, prio: 1 });
              for (let i = 0; i < 4; i += 1) {
                const a = i * (Math.PI * 0.5) + 0.4;
                shPool.add({ type: SH.STREAK, x: dwx + Math.cos(a) * 0.45, y: dwz + Math.sin(a) * 0.45, z: 0.62, rot: a, sx: 0.42, sz: 0.11, dur: 0.18, color: 0xffd23f, alpha: 0.88, prio: 0 });
              }
            }
          }
        }
        // Always play attacker-side amber spark burst + rim pulse (safe even when defender is FoW-hidden)
        kit.sparks(p.x, p.y, 0xffb833, tierCount(6, 4, 2), 3.4);
        pulseRim(tid, 0xffb833, 1.2, 0.18);
        break;
      }

      case 'frost': {
        if (shPool) shPool.add({ type: SH.HEX, x: wx, y: wz, z: 0.11, sx: 1.2, dur: 0.30, color: 0x72f6ff, alpha: 0.92, prio: 1 });
        const shards = tierCount(8, 5, 0);
        if (shards > 0 && vfx) {
          vfx.spawnEffect({
            dur: 0.48,
            onInit(ctx) {
              ctx.burstInstanced('shard', {
                origin: { x: wx, y: 0.55, z: wz },
                count: shards,
                spreadRadius: 0.35,
                speedMin: 1.6,
                speedMax: 3.8,
                upMin: 1.0,
                upMax: 2.6,
                scaleMin: 0.10,
                scaleMax: 0.20,
                life: 0.45,
                drag: 2.4,
                gravity: 6.5,
                floorClamp: true,
                colorA: '#e8ffff',
                colorB: '#38bdf8',
                hdr: reducedMotion ? 1.15 : 1.7,
              });
            },
          });
        }
        pulseRim(tid, 0x72f6ff, 1.35, 0.35);
        // Track persistent 1.5s crystalline slow ring under target
        if (tid != null) {
          const dur = Math.max(0.4, Math.min(4.0, (m.ms || 1500) / 1000));
          let entry = frostMap.get(tid);
          if (!entry && frostMap.size < MAX_FROST_ENTRIES) {
            entry = { left: dur, ph: 0, mistAcc: 0, hexH: null, ringH: null };
            frostMap.set(tid, entry);
          } else if (entry) {
            entry.left = Math.max(entry.left, dur);
          }
        }
        break;
      }

      case 'grievous': {
        if (shPool) {
          shPool.add({ type: SH.STREAK, x: wx, y: wz, z: 0.85, rot: 0.785, sx: 0.85, sz: 0.14, dur: 0.24, color: 0xff2e4c, alpha: 0.94, prio: 1 });
          shPool.add({ type: SH.STREAK, x: wx, y: wz, z: 0.86, rot: -0.785, sx: 0.85, sz: 0.14, dur: 0.24, color: 0xff2e4c, alpha: 0.94, prio: 1 });
        }
        kit.sparks(p.x, p.y, 0xff2e4c, tierCount(6, 4, 2), 3.0);
        pulseRim(tid, 0xff2e4c, 1.15, 0.22);
        break;
      }

      case 'execute': {
        const sp = m.sid != null ? pos(m.sid, _posB) : null;
        const yaw = sp ? Math.atan2(p.x - sp.x, p.y - sp.y) : rnd(6.283);
        if (useRichPool()) {
          const shards = tierCount(8, 5, 0);
          vfx.spawnEffect({
            dur: 0.32,
            priority: 3,
            onInit(ctx) {
              const rib = ctx.mesh('ribbon', 'arcRibbon', {
                outer: '#3a040c',
                mid: '#ff1e3c',
                hot: '#ffd6dc',
                scrollSpeed: 4.5,
                hdrBoost: reducedMotion ? 1.35 : 2.1,
                additive: true,
              });
              if (rib) {
                rib.setPos(wx, 0.85, wz).setRot(0.24, yaw - Math.PI * 0.6, 0.18).setScale(1.18);
                ctx.data.rib = rib;
                ctx.data.yaw = yaw;
              }
              if (shards > 0) {
                ctx.burstInstanced('shard', {
                  origin: { x: wx, y: 0.85, z: wz },
                  count: shards,
                  spreadRadius: 0.25,
                  speedMin: 2.2,
                  speedMax: 4.8,
                  upMin: 1.0,
                  upMax: 2.8,
                  scaleMin: 0.11,
                  scaleMax: 0.22,
                  life: 0.30,
                  drag: 2.2,
                  gravity: 6.5,
                  floorClamp: true,
                  colorA: '#ff1e3c',
                  colorB: '#ffd6dc',
                  hdr: reducedMotion ? 1.2 : 1.9,
                });
              }
            },
            onUpdate(t, _dt, _beats, ctx) {
              const rib = ctx.data.rib;
              if (!rib) return;
              const u = Math.min(1, t / 0.32);
              rib.setRot(0.24, ctx.data.yaw - Math.PI * 0.6 + u * 1.4, 0.18);
              rib.setOpacity(1 - u * u);
              rib.setDissolve(Math.max(0, (u - 0.35) / 0.65));
              rib.setTime(t);
            },
          });
        }
        if (shPool) {
          shPool.add({ type: SH.STREAK, x: wx, y: wz, z: 0.85, rot: 0.72, sx: 1.25, sz: 0.20, dur: 0.24, color: 0xff1e3c, alpha: 0.96, prio: 1 });
          shPool.add({ type: SH.STREAK, x: wx, y: wz, z: 0.87, rot: 0.72, sx: 1.05, sz: 0.09, dur: 0.20, color: 0xffffff, alpha: 0.92, prio: 1 });
          shPool.add({ type: SH.FLASH, x: wx, y: wz, z: 0.84, sx: 1.0, dur: 0.18, color: 0xff1e3c, alpha: 0.92, prio: 1 });
        }
        pulseRim(tid, 0xff1e3c, 1.8, 0.25);
        break;
      }

      case 'anti_shield': {
        if (useRichPool()) {
          const shards = tierCount(14, 8, 0);
          if (shards > 0) {
            vfx.spawnEffect({
              dur: 0.58,
              onInit(ctx) {
                resolveSocket(tid, 'chest', p.x, p.y, 0.85, _vC);
                ctx.burstInstanced('shard', {
                  origin: { x: _vC.x, y: _vC.y, z: _vC.z },
                  count: shards,
                  spreadRadius: 0.30,
                  speedMin: 2.6,
                  speedMax: 5.8,
                  upMin: 1.4,
                  upMax: 3.6,
                  scaleMin: 0.13,
                  scaleMax: 0.25,
                  life: 0.54,
                  drag: 1.8,
                  gravity: 8.5,
                  floorClamp: true,
                  colorA: '#38e8ff',
                  colorB: '#ff4fa3',
                  hdr: reducedMotion ? 1.2 : 1.9,
                });
              },
            });
          }
        }
        if (shPool) {
          shPool.add({ type: SH.HEX, x: wx, y: wz, z: 0.65, sx: 1.35, dur: 0.32, color: 0x38e8ff, alpha: 0.94, prio: 1 });
          shPool.add({ type: SH.HEX, x: wx, y: wz, z: 0.68, rot: 0.52, sx: 1.55, dur: 0.36, color: 0xff4fa3, alpha: 0.90, prio: 1 });
        }
        kit.sparks(p.x, p.y, 0xff4fa3, tierCount(6, 4, 2), 3.8);
        pulseRim(tid, 0xff4fa3, 1.5, 0.25);
        if (m.broke) {
          if (shPool) shPool.add({ type: SH.RING, x: wx, y: wz, z: 0.14, sx: 1.85, dur: 0.40, color: 0xff4fa3, alpha: 0.95, prio: 1 });
          if (typeof floatNumber === 'function') floatNumber(wx, wz, 2.15, 'SHIELD BREAK', '#ff6ec7');
        }
        break;
      }

      case 'overclock': {
        if (shPool) {
          shPool.add({ type: SH.RING, x: wx, y: wz, z: 0.14, sx: 1.15, dur: 0.28, color: 0xc44dff, alpha: 0.92, prio: 1 });
          shPool.add({ type: SH.RAYS, x: wx, y: wz, z: 0.72, rot: rnd(3.14), sx: 1.0, dur: 0.24, color: 0xe879f9, alpha: 0.90, prio: 1 });
        }
        kit.sparks(p.x, p.y, 0xc44dff, tierCount(5, 3, 2), 3.0);
        pulseRim(tid, 0xc44dff, 1.25, 0.20);
        break;
      }

      default:
        break;
    }
  }

  function handleAugProc(m) {
    const aug = m.aug;
    if (aug === 'chain_reaction') {
      const p = resolvePos(m.id, m.x, m.y);
      if (!p) return;
      const wx = p.x * S;
      const wz = p.y * S;
      const rad = Number.isFinite(m.r) ? m.r : 140;
      const cascade = !!m.cascade;

      if (shPool) shPool.add({ type: SH.FLASH, x: wx, y: wz, z: 0.82, sx: 1.3, dur: 0.24, color: 0xe0ffff, alpha: 0.96, prio: 1 });
      kit.ring(p.x, p.y, rad, 0x00e5ff, 0.44, 0, 0.94);
      kit.ring(p.x, p.y, rad * 0.72, cascade ? 0xc44dff : 0x72f6ff, 0.38, 0.04, 0.86);

      const rawTargets = Array.isArray(m.targets) ? m.targets : [];
      const capArcs = tierCount(4, 2, 2);
      const targets = [];
      for (let i = 0; i < rawTargets.length && targets.length < capArcs; i += 1) {
        const tgt = rawTargets[i];
        if (!tgt) continue;
        const tp = resolvePos(tgt.id, tgt.x, tgt.y);
        if (tp) targets.push({ id: tgt.id, x: tp.x, y: tp.y });
      }

      if (targets.length > 0) {
        if (useRichPool()) {
          vfx.spawnEffect({
            dur: 0.36,
            onInit(ctx) {
              const bolts = [];
              for (let i = 0; i < targets.length; i += 1) {
                const b = ctx.lightning({
                  outer: '#043852',
                  mid: cascade ? '#70d6ff' : '#00e5ff',
                  hot: '#ffffff',
                  scrollSpeed: 6.0,
                  hdrBoost: reducedMotion ? 1.35 : 2.2,
                });
                if (b) bolts.push({ b, idx: i });
              }
              ctx.data.bolts = bolts;
            },
            onUpdate(t, _dt, _beats, ctx) {
              const bolts = ctx.data.bolts;
              if (!bolts) return;
              for (let i = 0; i < bolts.length; i += 1) {
                const entry = bolts[i];
                const delay = entry.idx * 0.04;
                if (t < delay) { entry.b.setVisible(false); continue; }
                const lt = t - delay;
                const op = Math.max(0, 1 - lt / Math.max(0.08, 0.36 - delay));
                const from = entry.idx === 0 ? { id: m.id, x: p.x, y: p.y } : targets[entry.idx - 1];
                const to = targets[entry.idx];
                resolveSocket(from.id, 'chest', from.x, from.y, 0.85, _vA);
                resolveSocket(to.id, 'chest', to.x, to.y, 0.85, _vB);
                entry.b.update(_vA, _vB, {
                  seed: ((t * 24) | 0) * 23 + entry.idx * 13 + 3,
                  jitter: 0.38,
                  widthStart: 0.13,
                  widthEnd: 0.07,
                });
                entry.b.setOpacity(op);
                entry.b.setTime(t);
              }
            },
          });
        } else {
          for (let i = 0; i < targets.length; i += 1) {
            const from = i === 0 ? p : targets[i - 1];
            const to = targets[i];
            seg(from.x, from.y, to.x, to.y, 0x00e5ff, 14, 0.24, 0.92);
          }
        }
        for (let i = 0; i < targets.length; i += 1) {
          const to = targets[i];
          kit.sparks(to.x, to.y, 0x00e5ff, tierCount(6, 4, 2), 3.4);
          if (shPool) shPool.add({ type: SH.RING, x: to.x * S, y: to.y * S, z: 0.14, sx: 0.95, dur: 0.28, color: 0x00e5ff, alpha: 0.90, prio: 1 });
          if (to.id != null) pulseRim(to.id, 0x00e5ff, 1.4, 0.25);
        }
      }
      return;
    }

    if (aug === 'overload' || aug === 'overclock') {
      const sid = m.sid != null ? m.sid : m.id;
      const p = resolvePos(sid, m.x, m.y);
      if (!p) return;
      const wx = p.x * S;
      const wz = p.y * S;

      if (useRichPool()) {
        const glintN = tierCount(12, 7, 0);
        vfx.spawnEffect({
          dur: 0.72,
          onInit(ctx) {
            const sig = ctx.mesh('sigil', 'plane', {
              style: 3,
              spinDir: reducedMotion ? 0 : 1.4,
              primary: '#c44dff',
              secondary: '#e879f9',
              core: '#ffffff',
            });
            if (sig) {
              sig.setPos(wx, 0.35, wz).setRot(-Math.PI * 0.5, 0, 0).setScale(1.45);
              ctx.data.sig = sig;
            }
            if (glintN > 0) {
              ctx.burstInstanced('glint', {
                origin: { x: wx, y: 0.75, z: wz },
                count: glintN,
                spreadRadius: 0.38,
                speedMin: 1.6,
                speedMax: 3.8,
                upMin: 1.5,
                upMax: 3.2,
                scaleMin: 0.12,
                scaleMax: 0.24,
                life: 0.56,
                drag: 2.0,
                gravity: 1.5,
                floorClamp: true,
                colorA: '#c44dff',
                colorB: '#ffffff',
                hdr: reducedMotion ? 1.2 : 1.95,
              });
            }
          },
          onUpdate(t, _dt, _beats, ctx) {
            const sig = ctx.data.sig;
            if (!sig) return;
            const u = Math.min(1, t / 0.72);
            const lp = resolvePos(sid, p.x, p.y);
            const cx = lp ? lp.x * S : wx;
            const cz = lp ? lp.y * S : wz;
            sig.setPos(cx, 0.35 + u * 1.0, cz);
            sig.setScale(1.45 + u * 0.90);
            sig.setOpacity(1 - u * u);
            sig.setTime(t);
          },
        });
      }
      if (shPool) {
        shPool.add({ type: SH.RING, x: wx, y: wz, z: 0.14, sx: 1.8, dur: 0.44, color: 0xc44dff, alpha: 0.94, prio: 1 });
        shPool.add({ type: SH.HEX, x: wx, y: wz, z: 0.16, sx: 1.25, dur: 0.38, color: 0xe879f9, alpha: 0.88, prio: 1 });
      }
      if (partPool) {
        const n = tierCount(10, 6, 3);
        for (let i = 0; i < n; i += 1) {
          const a = rnd(6.283);
          const rad = rnd(0.25, 0.7);
          partPool.puff(wx + Math.cos(a) * rad, 0.45, wz + Math.sin(a) * rad, Math.cos(a) * 1.1, rnd(1.4, 2.8), Math.sin(a) * 1.1, 0.48, 0.13, i % 2 ? 0xe879f9 : 0xc44dff, 0.92, 0, 1.0);
        }
      }
      pulseRim(sid, 0xc44dff, 1.9, 0.45);
      light(p.x, p.y, 1.2, 0xc44dff, 11, 0.28);
      return;
    }

    if (aug === 'last_stand') {
      const id = m.id != null ? m.id : m.sid;
      const p = resolvePos(id, m.x, m.y);
      if (!p) return;
      kit.hex(p.x, p.y, 135, 0xff9800, 0.46, 0, 0.94);
      kit.ring(p.x, p.y, 160, 0xffd23f, 0.42, 0.04, 0.88);
      kit.sparks(p.x, p.y, 0xff9800, tierCount(10, 6, 3), 3.6);
      pulseRim(id, 0xff9800, 1.9, 0.50);
    }
  }

  // ---------------------------------------------------------------------------
  // Pillar 2 Event Hooks: onCc & onCcBreak for airborne, poly, ground
  // ---------------------------------------------------------------------------
  function onCc(m) {
    if (disposed || !m) return false;
    const ty = m.type;
    if (ty !== 'airborne' && ty !== 'poly' && ty !== 'ground') return false;
    const p = resolvePos(m.id, m.x, m.y);
    if (!p) return true;
    const wx = p.x * S;
    const wz = p.y * S;

    if (ty === 'airborne') {
      const dur = Math.max(0.25, Math.min(2.5, (m.ms || 750) / 1000));
      if (m.id != null) {
        if (airMeta.size >= 16) airMeta.clear();
        airMeta.set(m.id, { dur });
        const existing = airMap.get(m.id);
        if (existing) { existing.age = 0; existing.dur = dur; }
      }
      if (shPool) shPool.add({ type: SH.RING, x: wx, y: wz, z: 0.10, sx: 1.45, dur: 0.34, color: 0xffe066, alpha: 0.92, prio: 1 });
      if (partPool) {
        const n = tierCount(10, 6, 3);
        for (let i = 0; i < n; i += 1) {
          const a = rnd(6.283);
          const rad = rnd(0.18, 0.62);
          partPool.puff(wx + Math.cos(a) * rad, 0.15, wz + Math.sin(a) * rad, Math.cos(a) * 0.6, rnd(2.8, 5.0), Math.sin(a) * 0.6, 0.44, 0.12, i % 2 ? 0xe8f9ff : 0xffe066, 0.90, -1.5, 0.9);
        }
      }
      return true;
    }

    if (ty === 'poly') {
      if (shPool) shPool.add({ type: SH.FLASH, x: wx, y: wz, z: 0.78, sx: 1.25, dur: 0.20, color: 0x35e0c0, alpha: 0.95, prio: 1 });
      pulseRim(m.id, 0x35e0c0, 1.6, 0.35);
      return true;
    }

    if (ty === 'ground') {
      if (shPool) shPool.add({ type: SH.HEX, x: wx, y: wz, z: 0.11, sx: 1.35, dur: 0.28, color: 0x9aa7b8, alpha: 0.94, prio: 1 });
      kit.sparks(p.x, p.y, 0xff5a5a, 4, 2.8);
      return true;
    }
    return false;
  }

  function onCcBreak(m) {
    if (disposed || !m || m.id == null) return;
    const p = resolvePos(m.id, m.x, m.y);
    const wx = p ? p.x * S : NaN;
    const wz = p ? p.y * S : NaN;
    if (polyMap.has(m.id)) {
      const e = polyMap.get(m.id);
      releasePolyEntry(e, true, wx, wz);
      polyMap.delete(m.id);
    }
    if (airMap.has(m.id)) {
      const e = airMap.get(m.id);
      releaseAirEntry(e, true, wx, wz);
      airMap.delete(m.id);
      airMeta.delete(m.id);
    }
    if (groundMap.has(m.id)) {
      const e = groundMap.get(m.id);
      releaseGroundEntry(e);
      groundMap.delete(m.id);
    }
  }

  // ---------------------------------------------------------------------------
  // Per-Frame Persistent Overlay Synchronization (Buffs + Timed Frost)
  // ---------------------------------------------------------------------------
  function stepPersistentOverlays(dt, st) {
    if (disposed) return;
    if (!st || !st.champions || !st.champions.forEach || st.phase !== 'playing') {
      if (stasisMap.size || stealthMap.size || frostMap.size || grievousMap.size || lastStandMap.size || airMap.size || polyMap.size || groundMap.size) {
        clearAllOverlays();
      }
      return;
    }

    const myTeam = getMyTeam(st);
    const rich = useRichPool();

    seenStasis.clear();
    seenStealth.clear();
    seenGrievous.clear();
    seenLastStand.clear();
    seenAir.clear();
    seenPoly.clear();
    seenGround.clear();

    st.champions.forEach((ch, key) => {
      if (!ch || !fin2(ch.x, ch.y)) return;
      const id = ch.id || key;
      const stealthed = isStealthedChamp(ch);
      const isEnemy = myTeam !== 'all' && ch.team !== myTeam;
      const hidden = !!ch.dead || (stealthed && isEnemy);
      if (hidden || !nearCam(ch.x, ch.y)) return;

      const buffs = ch.buffs || '';
      const wx = ch.x * S;
      const wz = ch.y * S;

      // 1. Stasis (freeze_frame)
      if (hasBuffTag(buffs, 'stasis')) {
        seenStasis.add(id);
        let e = stasisMap.get(id);
        if (!e && stasisMap.size < MAX_STASIS_OVERLAYS) {
          e = { dome: null, sigil: null, hexH: null, ringH: null, lastX: wx, lastZ: wz };
          stasisMap.set(id, e);
        }
        if (e) {
          e.lastX = wx;
          e.lastZ = wz;
          if (rich) {
            killHandle(e.hexH); e.hexH = null;
            killHandle(e.ringH); e.ringH = null;
            if (!e.dome) {
              e.dome = vfx.borrowMesh('dome', 'icosahedron', {
                base: '#3d2804',
                rim: '#ffd23f',
                hot: '#fff9d6',
                fresnelPower: 2.0,
                contactWidth: 0.45,
                hdrBoost: reducedMotion ? 1.25 : 1.75,
                additive: false,
              });
            }
            if (e.dome) e.dome.setPos(wx, 0.78, wz).setScale(1.12, 1.48, 1.12).setOpacity(0.92).setTime(0);
            if (!e.sigil) {
              e.sigil = vfx.borrowMesh('sigil', 'plane', {
                style: 1,
                spinDir: 0.0,
                primary: '#ffd23f',
                secondary: '#ff9800',
                core: '#fff8d6',
              });
            }
            if (e.sigil) e.sigil.setPos(wx, 0.09, wz).setRot(-Math.PI * 0.5, 0, 0).setScale(2.2).setOpacity(0.92).setTime(0);
          } else if (shPool) {
            if (e.dome) { e.dome.release(); e.dome = null; }
            if (e.sigil) { e.sigil.release(); e.sigil = null; }
            if (!e.hexH || !e.hexH.live) e.hexH = shPool.add({ type: SH.HEX, x: wx, y: wz, z: 0.10, sx: 1.25, color: 0xffd23f, alpha: 0.88, dur: 0, prio: 1 });
            if (!e.ringH || !e.ringH.live) e.ringH = shPool.add({ type: SH.RING, x: wx, y: wz, z: 0.85, sx: 1.45, color: 0xfff8d6, alpha: 0.82, dur: 0, prio: 1 });
            shPool.set(e.hexH, wx, wz, 0.10, 0);
            shPool.set(e.ringH, wx, wz, 0.85, 0);
          }
        }
      }

      // 2. Stealth Proxy Halo (visible to self & allies only)
      if (stealthed && !isEnemy && shPool) {
        seenStealth.add(id);
        let e = stealthMap.get(id);
        if (!e && stealthMap.size < MAX_OVERLAY_ENTRIES) {
          e = { hexH: null, ringH: null, ph: 0, dustAcc: 0 };
          stealthMap.set(id, e);
        }
        if (e) {
          e.ph += dt * (reducedMotion ? 0 : 1.1);
          if (!e.hexH || !e.hexH.live) e.hexH = shPool.add({ type: SH.HEX, x: wx, y: wz, z: 0.09, sx: 1.15, color: 0xb084ff, alpha: 0.65, dur: 0, prio: 0 });
          if (!e.ringH || !e.ringH.live) e.ringH = shPool.add({ type: SH.RING, x: wx, y: wz, z: 0.085, sx: 1.35, color: 0x6cffd6, alpha: 0.48, dur: 0, prio: 0 });
          shPool.set(e.hexH, wx, wz, 0.09, e.ph);
          shPool.set(e.ringH, wx, wz, 0.085, -e.ph * 0.7);
          const dustRate = reducedMotion ? 0 : tierCount(6, 3, 0);
          if (dustRate > 0 && partPool) {
            e.dustAcc += dt;
            const step = 1 / dustRate;
            if (e.dustAcc >= step) {
              e.dustAcc -= step;
              const a = rnd(6.283);
              const rad = rnd(0.25, 0.65);
              partPool.puff(wx + Math.cos(a) * rad, rnd(0.2, 0.9), wz + Math.sin(a) * rad, 0, rnd(0.5, 1.2), 0, 0.42, 0.09, rnd() < 0.5 ? 0xb084ff : 0x6cffd6, 0.72, 0, 0.8);
            }
          }
        }
      }

      // 3. Grievous Wounds (red-lint anti-heal warning octagon overhead + crimson foot ring)
      if (hasBuffTag(buffs, 'grievous')) {
        seenGrievous.add(id);
        let e = grievousMap.get(id);
        if (!e && grievousMap.size < MAX_OVERLAY_ENTRIES) {
          e = { spSlot: null, ringH: null, ph: rnd(6.283) };
          grievousMap.set(id, e);
        }
        if (e) {
          e.ph += dt * (reducedMotion ? 0 : 4.2);
          if (!e.spSlot) e.spSlot = borrowGrievousSprite();
          if (e.spSlot) {
            let hy = 2.15;
            if (resolveSocket(id, 'head', ch.x, ch.y, 1.43, _vC)) {
              hy = _vC.y + 0.72;
            }
            const sPulse = reducedMotion ? 0.64 : (0.65 + 0.03 * Math.sin(e.ph));
            e.spSlot.sp.position.set(wx, hy, wz);
            e.spSlot.sp.scale.set(sPulse, sPulse, 1);
          }
          if (shPool) {
            if (!e.ringH || !e.ringH.live) e.ringH = shPool.add({ type: SH.RING, x: wx, y: wz, z: 0.085, sx: 0.96, color: 0xd92638, alpha: 0.42, dur: 0, prio: 0 });
            shPool.set(e.ringH, wx, wz, 0.085, 0);
          }
        }
      }

      // 4. Last Stand (reinforced amber defensive shell)
      if (hasBuffTag(buffs, 'lastStand')) {
        seenLastStand.add(id);
        let e = lastStandMap.get(id);
        if (!e && lastStandMap.size < MAX_LASTSTAND_OVERLAYS) {
          e = { dome: null, hexH: null, ringH: null, ph: 0 };
          lastStandMap.set(id, e);
        }
        if (e) {
          e.ph += dt * (reducedMotion ? 0 : 0.8);
          if (rich) {
            killHandle(e.ringH); e.ringH = null;
            if (!e.dome) {
              e.dome = vfx.borrowMesh('dome', 'domeHalf', {
                base: '#4a2204',
                rim: '#ff9800',
                hot: '#ffe8a0',
                fresnelPower: 2.6,
                contactWidth: 0.50,
                hdrBoost: reducedMotion ? 1.2 : 1.55,
                additive: false,
              });
            }
            if (e.dome) {
              e.dome.setPos(wx, 0.08, wz).setScale(1.06, 1.35, 1.06).setOpacity(0.88).setTime(e.ph);
            }
          } else {
            if (e.dome) { e.dome.release(); e.dome = null; }
            if (shPool) {
              if (!e.ringH || !e.ringH.live) e.ringH = shPool.add({ type: SH.RING, x: wx, y: wz, z: 0.085, sx: 1.32, color: 0xffb833, alpha: 0.55, dur: 0, prio: 0 });
              shPool.set(e.ringH, wx, wz, 0.085, e.ph * 0.5);
            }
          }
          if (shPool) {
            if (!e.hexH || !e.hexH.live) e.hexH = shPool.add({ type: SH.HEX, x: wx, y: wz, z: 0.09, sx: 1.18, color: 0xff9800, alpha: 0.72, dur: 0, prio: 0 });
            shPool.set(e.hexH, wx, wz, 0.09, -e.ph);
          }
        }
      }

      // 5. CC: Airborne (cc:air / cc:airborne / cc:knockup)
      if (isAirborneBuffs(buffs)) {
        seenAir.add(id);
        let e = airMap.get(id);
        if (!e && airMap.size < MAX_OVERLAY_ENTRIES) {
          const meta = airMeta.get(id);
          e = { age: 0, dur: meta ? meta.dur : 0.75, rings: [null, null, null], shadowSlot: null, lastX: wx, lastZ: wz };
          airMap.set(id, e);
        }
        if (e) {
          e.age += dt;
          e.lastX = wx;
          e.lastZ = wz;
          const ringCount = tier === 'low' ? 2 : 3;
          if (shPool) {
            for (let i = 0; i < 3; i += 1) {
              if (i >= ringCount) {
                killHandle(e.rings[i]);
                e.rings[i] = null;
                continue;
              }
              const col = i % 2 === 0 ? 0xffe066 : 0xe8f9ff;
              if (!e.rings[i] || !e.rings[i].live) {
                e.rings[i] = shPool.add({ type: SH.RING, x: wx, y: wz, z: 0.25, sx: 0.78, color: col, alpha: 0.78, dur: 0, prio: 1 });
              }
              const h = e.rings[i];
              if (h) {
                const frac = reducedMotion
                  ? (i + 0.5) / ringCount
                  : ((e.age * 1.8 + i / ringCount) % 1.0);
                const yRing = 0.22 + frac * 1.15;
                const rRing = 0.85 - frac * 0.27;
                h.sx = rRing;
                h.sz = rRing;
                h.a = 0.78 * (1 - Math.abs(frac - 0.5) * 0.7);
                shPool.set(h, wx, wz, yRing, 0);
              }
            }
          }
          if (!e.shadowSlot) e.shadowSlot = borrowAirShadow();
          if (e.shadowSlot) {
            const u = e.dur > 0.05 ? Math.min(1, e.age / e.dur) : 0.5;
            const lift01 = Math.sin(u * Math.PI);
            const sDisc = 0.95 + 0.65 * lift01;
            e.shadowSlot.mesh.position.set(wx, 0.045, wz);
            e.shadowSlot.mesh.scale.set(sDisc, 1, sDisc);
            e.shadowSlot.mat.opacity = 0.68 - 0.30 * lift01;
          }
        }
      }

      // 6. CC: Poly (cc:poly -- Glowing Neon Wireframe Prism Cage)
      if (hasBuffTag(buffs, 'cc:poly')) {
        seenPoly.add(id);
        let e = polyMap.get(id);
        if (!e && polyMap.size < MAX_POLY_LINES) {
          e = { cage: null, wireSlot: null, hexH: null, ph: 0, lastX: wx, lastZ: wz };
          polyMap.set(id, e);
        }
        if (e) {
          e.ph += dt * (reducedMotion ? 0 : 1.0);
          e.lastX = wx;
          e.lastZ = wz;
          if (rich) {
            if (!e.cage) {
              e.cage = vfx.borrowMesh('solid', 'cageFrame', {
                dark: '#043832',
                mid: '#35e0c0',
                core: '#e8fffb',
                fresnelPower: 1.6,
                hdrBoost: reducedMotion ? 1.25 : 1.75,
                additive: true,
              });
            }
            if (e.cage) {
              e.cage.setPos(wx, 0.04, wz).setRot(0, e.ph * 1.1, 0).setScale(1.05, 1.48, 1.05).setOpacity(0.90).setTime(e.ph);
            }
          } else if (e.cage) {
            e.cage.release();
            e.cage = null;
          }
          if (!e.wireSlot) e.wireSlot = borrowPolyWire();
          if (e.wireSlot) {
            e.wireSlot.lines.position.set(wx, 0.80, wz);
            e.wireSlot.lines.rotation.set(0, -e.ph * 1.6, 0);
          }
          if (shPool) {
            if (!e.hexH || !e.hexH.live) e.hexH = shPool.add({ type: SH.HEX, x: wx, y: wz, z: 0.09, sx: 1.08, color: 0x35e0c0, alpha: 0.68, dur: 0, prio: 1 });
            shPool.set(e.hexH, wx, wz, 0.09, e.ph * 0.5);
          }
        }
      }

      // 7. CC: Ground (cc:ground -- Chained Hex Anchor Grid Pinning Feet)
      if (hasBuffTag(buffs, 'cc:ground')) {
        seenGround.add(id);
        let e = groundMap.get(id);
        if (!e && groundMap.size < MAX_OVERLAY_ENTRIES) {
          e = { outerHex: null, innerHex: null, links: [null, null, null, null], bolts: [null, null, null, null], sigil: null, denyFlash: 0, ph: 0 };
          groundMap.set(id, e);
        }
        if (e) {
          e.ph += dt;
          if (e.denyFlash > 0) e.denyFlash = Math.max(0, e.denyFlash - dt);
          const flashing = e.denyFlash > 0;
          const linkCount = tier === 'low' ? 2 : 4;

          if (shPool) {
            if (!e.outerHex || !e.outerHex.live) {
              e.outerHex = shPool.add({ type: SH.HEX, x: wx, y: wz, z: 0.09, sx: 1.15, color: 0x9aa7b8, alpha: 0.85, dur: 0, prio: 1 });
            }
            if (!e.innerHex || !e.innerHex.live) {
              e.innerHex = shPool.add({ type: SH.HEX, x: wx, y: wz, z: 0.095, rot: 0.5236, sx: 0.68, color: 0xff5a5a, alpha: 0.72, dur: 0, prio: 1 });
            }
            if (e.outerHex) {
              shPool.set(e.outerHex, wx, wz, 0.09, 0);
              e.outerHex.r = flashing ? 1.0 : 0.604;
              e.outerHex.g = flashing ? 0.231 : 0.655;
              e.outerHex.b = flashing ? 0.322 : 0.722;
              e.outerHex.a = flashing ? 1.0 : 0.85;
            }
            if (e.innerHex) {
              shPool.set(e.innerHex, wx, wz, 0.095, 0.5236);
              e.innerHex.a = flashing ? 1.0 : 0.72;
            }
            for (let i = 0; i < 4; i += 1) {
              if (i >= linkCount) {
                killHandle(e.links[i]); e.links[i] = null;
                killHandle(e.bolts[i]); e.bolts[i] = null;
                continue;
              }
              const ang = linkCount === 2 ? (i * Math.PI * 0.5) : (i * Math.PI * 0.5 + Math.PI * 0.25);
              const cx = Math.cos(ang);
              const cz = Math.sin(ang);
              const lx = wx + cx * 0.75;
              const lz = wz + cz * 0.75;
              const bx = wx + cx * 1.15;
              const bz = wz + cz * 1.15;
              if (!e.links[i] || !e.links[i].live) {
                e.links[i] = shPool.add({ type: SH.STREAK, x: lx, y: lz, z: 0.092, rot: ang, sx: 0.38, sz: 0.09, color: 0xc8d3e0, alpha: 0.88, dur: 0, prio: 1 });
              }
              if (e.links[i]) {
                shPool.set(e.links[i], lx, lz, 0.092, ang);
                e.links[i].a = flashing ? 1.0 : 0.88;
              }
              if (!e.bolts[i] || !e.bolts[i].live) {
                e.bolts[i] = shPool.add({ type: SH.PLUS, x: bx, y: bz, z: 0.094, rot: 0.785, sx: 0.20, color: 0xff5a5a, alpha: 0.90, dur: 0, prio: 1 });
              }
              if (e.bolts[i]) {
                shPool.set(e.bolts[i], bx, bz, 0.094, 0.785);
                e.bolts[i].a = flashing ? 1.0 : 0.90;
              }
            }
          }

          // Optional high-tier cyber reticle sigil when pool has headroom (< 40 active meshes)
          if (tier === 'high' && vfx) {
            if (!e.sigil && vfx.stats().activeMeshes < 40) {
              e.sigil = vfx.borrowMesh('sigil', 'plane', {
                style: 5,
                primary: '#9aa7b8',
                secondary: '#ff5a5a',
                core: '#e2e8f0',
                spinDir: reducedMotion ? 0 : 0.15,
              });
            }
            if (e.sigil) {
              e.sigil.setPos(wx, 0.065, wz).setRot(-Math.PI * 0.5, 0, 0).setScale(2.1).setOpacity(flashing ? 1.0 : 0.70).setTime(e.ph);
            }
          } else if (e.sigil) {
            e.sigil.release();
            e.sigil = null;
          }
        }
      }
    });

    // Release expired/dead/off-screen overlays cleanly
    for (const [id, e] of stasisMap) {
      if (!seenStasis.has(id)) {
        const ch = lookupEnt(id);
        const aliveRelease = !!(ch && !ch.dead);
        releaseStasisEntry(e, aliveRelease, e.lastX, e.lastZ);
        stasisMap.delete(id);
      }
    }
    for (const [id, e] of stealthMap) {
      if (!seenStealth.has(id)) {
        releaseStealthEntry(e);
        stealthMap.delete(id);
      }
    }
    for (const [id, e] of grievousMap) {
      if (!seenGrievous.has(id)) {
        releaseGrievousEntry(e);
        grievousMap.delete(id);
      }
    }
    for (const [id, e] of lastStandMap) {
      if (!seenLastStand.has(id)) {
        releaseLastStandEntry(e);
        lastStandMap.delete(id);
      }
    }
    for (const [id, e] of airMap) {
      if (!seenAir.has(id)) {
        const ch = lookupEnt(id);
        const aliveTouchdown = !!(ch && !ch.dead);
        releaseAirEntry(e, aliveTouchdown, e.lastX, e.lastZ);
        airMap.delete(id);
        airMeta.delete(id);
      }
    }
    for (const [id, e] of polyMap) {
      if (!seenPoly.has(id)) {
        const ch = lookupEnt(id);
        const aliveRelease = !!(ch && !ch.dead);
        releasePolyEntry(e, aliveRelease, e.lastX, e.lastZ);
        polyMap.delete(id);
      }
    }
    for (const [id, e] of groundMap) {
      if (!seenGround.has(id)) {
        releaseGroundEntry(e);
        groundMap.delete(id);
      }
    }

    // Step timed Frost target-following rings
    const mistRate = reducedMotion ? 0 : tierCount(5, 2, 0);
    for (const [id, e] of frostMap) {
      e.left -= dt;
      const ch = lookupEnt(id);
      const hidden = !ch || !!ch.dead || (isStealthedChamp(ch) && myTeam !== 'all' && ch.team !== myTeam);
      if (e.left <= 0 || hidden || !fin2(ch.x, ch.y) || !nearCam(ch.x, ch.y)) {
        releaseFrostEntry(e);
        frostMap.delete(id);
        continue;
      }
      e.ph += dt;
      const wx = ch.x * S;
      const wz = ch.y * S;
      if (shPool) {
        if (!e.hexH || !e.hexH.live) e.hexH = shPool.add({ type: SH.HEX, x: wx, y: wz, z: 0.095, sx: 1.05, color: 0x38bdf8, alpha: 0.76, dur: 0, prio: 0 });
        if (!e.ringH || !e.ringH.live) e.ringH = shPool.add({ type: SH.RING, x: wx, y: wz, z: 0.09, sx: 1.22, color: 0xb8f4ff, alpha: 0.68, dur: 0, prio: 0 });
        shPool.set(e.hexH, wx, wz, 0.095, reducedMotion ? 0 : e.ph * 0.6);
        shPool.set(e.ringH, wx, wz, 0.09, reducedMotion ? 0 : -e.ph * 0.9);
      }
      if (mistRate > 0 && partPool) {
        e.mistAcc += dt;
        const step = 1 / mistRate;
        if (e.mistAcc >= step) {
          e.mistAcc -= step;
          const a = rnd(6.283);
          const rad = rnd(0.25, 0.65);
          partPool.puff(wx + Math.cos(a) * rad, 0.22, wz + Math.sin(a) * rad, 0, rnd(0.4, 1.0), 0, 0.40, 0.11, 0x72f6ff, 0.72, 0, 0.8);
        }
      }
    }

    // Step timed Summon pet-following Ring Light auras (Clip W)
    const ringDustRate = reducedMotion ? 0 : tierCount(4, 2, 0);
    for (const [key, e] of summonMap) {
      e.left -= dt;
      const u = e.id != null ? lookupEnt(e.id) : null;
      if (u) {
        if (u.alive === false) {
          releaseSummonEntry(e);
          summonMap.delete(key);
          continue;
        }
        if (fin2(u.x, u.y)) {
          e.x = u.x;
          e.y = u.y;
        }
      }
      if (e.left <= 0 || !fin2(e.x, e.y)) {
        releaseSummonEntry(e);
        summonMap.delete(key);
        continue;
      }
      if (!nearCam(e.x, e.y)) {
        releaseSummonEntry(e);
        continue;
      }
      e.ph += dt;
      const wx = e.x * S;
      const wz = e.y * S;
      const fade = e.left < 0.45 ? Math.max(0.05, e.left / 0.45) : 1.0;
      const pulse = reducedMotion ? 1.0 : (0.94 + 0.06 * Math.sin(e.ph * 5.2));
      const radW = Math.max(0.85, e.r * S);
      if (shPool) {
        if (!e.ringH || !e.ringH.live) {
          e.ringH = shPool.add({ type: SH.RING, x: wx, y: wz, z: 0.10, sx: radW, color: e.col, alpha: 0.78, dur: 0, prio: 1 });
        }
        if (!e.hexH || !e.hexH.live) {
          e.hexH = shPool.add({ type: SH.HEX, x: wx, y: wz, z: 0.12, sx: radW * 0.56, color: 0xfff6cc, alpha: 0.55, dur: 0, prio: 0 });
        }
        if (!e.glowH || !e.glowH.live) {
          e.glowH = shPool.add({ type: SH.RING, x: wx, y: wz, z: 1.32, sx: 0.54, color: 0xfff9d6, alpha: 0.90, dur: 0, prio: 1 });
        }
        if (e.ringH) {
          shPool.set(e.ringH, wx, wz, 0.10, reducedMotion ? 0 : e.ph * 0.65);
          e.ringH.sx = radW * pulse;
          e.ringH.a = 0.78 * fade;
        }
        if (e.hexH) {
          shPool.set(e.hexH, wx, wz, 0.12, reducedMotion ? 0 : -e.ph * 1.1);
          e.hexH.a = 0.52 * fade;
        }
        if (e.glowH) {
          const hy = 1.32 + (reducedMotion ? 0 : Math.sin(e.ph * 3.8) * 0.06);
          shPool.set(e.glowH, wx, wz, hy, reducedMotion ? 0 : e.ph * 1.6);
          e.glowH.a = 0.88 * fade;
        }
      }
      if (ringDustRate > 0 && partPool) {
        e.dustAcc += dt;
        const step = 1 / ringDustRate;
        if (e.dustAcc >= step) {
          e.dustAcc -= step;
          const a = rnd(6.283);
          const rr = radW * rnd(0.45, 0.92);
          partPool.puff(wx + Math.cos(a) * rr, 0.20, wz + Math.sin(a) * rr, 0, rnd(0.5, 1.1), 0, 0.44, 0.10, 0xfff6cc, 0.74 * fade, 0, 0.7);
        }
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Event Handlers: 23 Roster-Expansion Statuses + 3 New Pillar 1 Event Kinds
  // ---------------------------------------------------------------------------
  const H = {
    // Pillar 1: Item Actives, Item Passives, Code Augments
    itemAct: handleItemAct,
    itemProc: handleItemProc,
    augProc: handleAugProc,

    // 1. Lex / crimson redline bleed stacks
    bleed(m) {
      const p = pos(m.id, _posA);
      if (!p || !(m.n > 0)) return;
      const stacks = Math.min(5, m.n);
      kit.drops(p.x, p.y, 44, 0xd92638, 2 + stacks);
      kit.ring(p.x, p.y, 38 + stacks * 7, 0xff3b4e, 0.28, 0, 0.75);
      if (stacks >= 3) {
        shape(SH.STREAK, p.x, p.y, 44, 0xff5a6a, { rot: 0.785, sz: 10, dur: 0.24, z: 0.45 });
        pulseRim(m.id, 0xd92638, 1.0, 0.22);
      }
    },

    // 2. Lex dramatic gold-crimson gavel verdict impact
    verdict(m) {
      if (!fin2(m.x, m.y)) return;
      const stacks = Math.min(6, m.n || 0);
      kit.flash(m.x, m.y, 132, 0xffe08a, 0.36);
      kit.cross(m.x, m.y, 88, 0xe02838, 0.62);
      kit.ring(m.x, m.y, 118, 0xd4af37, 0.48, 0.04, 0.92);
      kit.rays(m.x, m.y, 138, 0xffd25a, 0.46);
      kit.drops(m.x, m.y, 84, 0xd92638, 6 + stacks * 2);
      kit.sparks(m.x, m.y, 0xffd25a, 6, 3.6);
      light(m.x, m.y, 1.0, 0xffb830, 10, 0.26);
      shake(0.06);
    },

    // 3. Closer escalating multi-step teal-gold dash chain
    dashChain(m) {
      const p = pos(m.sid, _posA);
      if (!p) return;
      const step = Math.max(1, Math.min(4, m.step || 1));
      const r = 68 + 22 * step;
      kit.ring(p.x, p.y, r, 0x1fb5a8, 0.36, 0, 0.90);
      kit.ring(p.x, p.y, r * 0.66, 0xffd23f, 0.28, 0.06, 0.80);
      kit.ticks(p.x, p.y, r * 0.88, 0x7fffd4, 4 + step * 2, 0.32);
    },

    // 3b. Closer dash chain completion / clean dissipate
    dashChainEnd(m) {
      const p = resolvePos(m.sid, m.x, m.y);
      if (!p) return;
      if (m.why === 'done') {
        kit.ring(p.x, p.y, 114, 0xffd23f, 0.36, 0, 0.92);
        kit.rays(p.x, p.y, 88, 0x1fb5a8, 0.30);
        kit.sparks(p.x, p.y, 0x7fffd4, tierCount(7, 4, 2), 3.1);
        pulseRim(m.sid, 0xffd23f, 1.2, 0.24);
      } else {
        kit.ring(p.x, p.y, 74, 0x1fb5a8, 0.26, 0, 0.68);
        kit.steam(p.x, p.y, 44, 0x7fffd4, tierCount(5, 3, 1), 1.2);
      }
    },

    // 4. Growth ascending KPI metric chevrons
    growth(m) {
      const p = pos(m.sid, _posA);
      if (!p) return;
      kit.chev(p.x, p.y, -1.5708, 0x5fd35f, 3, 36, 40, 0.58);
      kit.ring(p.x, p.y, 66, 0x39ff9a, 0.40, 0, 0.78);
      kit.steam(p.x, p.y, 46, 0xb7ff9a, 5, 1.8);
    },

    // 5. Growth target lock acquisition ping
    track(m) {
      const p = pos(m.id, _posA);
      if (!p) return;
      kit.pin(p.x, p.y, 0xff8a1f, 58);
      kit.pings(p.x, p.y, 76, 0xffb74d, 2, 0.10);
      pulseRim(m.id, 0xff8a1f, 1.1, 0.30);
    },

    // 6. Indie violet crunch burst
    crunchHit(m) {
      if (!fin2(m.x, m.y)) return;
      kit.flash(m.x, m.y, 82, 0xffffff, 0.28);
      kit.shards(m.x, m.y, 0x9b6bff, 6, 62, 0.38);
      kit.ring(m.x, m.y, 78, 0x7cf7c8, 0.32, 0.03, 0.85);
      kit.sparks(m.x, m.y, 0xb084ff, 5, 3.2);
    },

    // 7. Firewall / structure hex-plate deflection
    objHit(m) {
      if (!fin2(m.x, m.y)) return;
      kit.sparks(m.x, m.y, 0x9fb4d0, 7, 3.4);
      kit.hex(m.x, m.y, 52, 0x74c0fc, 0.32, 0, 0.85);
      kit.flash(m.x, m.y, 38, 0xdbeafe, 0.18);
    },

    // 8. Grounded / access-denied lock cross + crimson flash on active ground anchor grid
    deny(m) {
      if (m.id != null) {
        const ge = groundMap.get(m.id);
        if (ge) ge.denyFlash = 0.25;
      }
      const p = resolvePos(m.id, m.x, m.y, _posA);
      if (!p) return;
      kit.cross(p.x, p.y, 58, 0xc8d3e0, 0.42);
      kit.ring(p.x, p.y, 68, 0xff5a5a, 0.34, 0, 0.76);
    },

    // 9. Ledger gold coin-hex vault break vs emerald audit-balanced restore
    budget(m) {
      const p = resolvePos(m.id, m.x, m.y, _posA);
      if (!p) return;
      if (m.ev === 'break') {
        kit.hex(p.x, p.y, 132, 0xf4e04d, 0.58, 0, 0.95);
        kit.hex(p.x, p.y, 86, 0xfff1a8, 0.42, 0.05, 0.85);
        kit.flash(p.x, p.y, 90, 0xffe066, 0.28);
        kit.shards(p.x, p.y, 0xff4550, 7, 82, 0.44);
        kit.sparks(p.x, p.y, 0xff5a5a, 8, 4.0);
        pulseRim(m.id, 0xff4550, 1.1, 0.30);
      } else if (m.ev === 'restore') {
        kit.ring(p.x, p.y, 102, 0x39e58c, 0.54, 0, 0.92);
        kit.hex(p.x, p.y, 74, 0x7ed957, 0.48, 0.05, 0.85);
        kit.steam(p.x, p.y, 55, 0xb7ff9a, 6, 1.5);
        pulseRim(m.id, 0x39e58c, 1.0, 0.30);
      } else {
        kit.ring(p.x, p.y, 86, 0xf4e04d, 0.44, 0, 0.85);
        kit.hex(p.x, p.y, 56, 0xffe066, 0.36, 0.04, 0.72);
      }
    },

    // 10. Roadmap milestone runway corridor -> forward chevrons -> impact shockwave + rays + R scorch
    rush(m) {
      const col = Number.isFinite(m.color) ? m.color : 0x3f8cff;
      if (m.phase === 'wind' && fin4(m.x0, m.y0, m.x1, m.y1)) {
        const w = m.w || 150;
        seg(m.x0, m.y0, m.x1, m.y1, col, w, 0.48, 0.24);
        seg(m.x0, m.y0, m.x1, m.y1, 0xfff1a8, Math.max(18, w * 0.16), 0.45, 0.58);
        kit.ring(m.x0, m.y0, w * 0.50, col, 0.40, 0, 0.78);
        kit.ring(m.x1, m.y1, w * 0.56, 0xfff1a8, 0.48, 0.04, 0.82);
      } else if (m.phase === 'go' && fin2(m.x0, m.y0)) {
        const ang = Math.atan2((m.y1 || 0) - m.y0, (m.x1 || 0) - m.x0);
        kit.chev(m.x0, m.y0, ang, col, 4, 72, 66, 0.42);
        kit.chev(m.x0, m.y0, ang, 0xfff1a8, 2, 68, 42, 0.32);
        kit.sparks(m.x0, m.y0, col, 5, 3.2);
      } else if (m.phase === 'land' && fin2(m.x1, m.y1)) {
        kit.ring(m.x1, m.y1, 210, col, 0.52, 0, 0.95);
        kit.ring(m.x1, m.y1, 145, 0xfff1a8, 0.42, 0.05, 0.85);
        kit.blot(m.x1, m.y1, 178, col, 0.65);
        kit.rays(m.x1, m.y1, 195, col, 0.46);
        kit.shards(m.x1, m.y1, 0xfff1a8, 6, 90, 0.42);
        light(m.x1, m.y1, 1.1, col, 12, 0.28);
        shake(0.08);
        if (typeof onScorch === 'function') {
          onScorch(m.x1, m.y1, 2.15, col, 0, m.sid != null ? `rush:${m.sid}` : null);
        }
      }
    },

    // 11. Arch cloud-migration upward lift rings + crisp landing / downed crimson crash slam
    flight(m) {
      const p = resolvePos(m.sid, m.x, m.y);
      if (!p) return;
      if (m.on) {
        kit.ring(p.x, p.y, 94, 0x8a6cff, 0.46, 0, 0.90);
        shape(SH.RING, p.x, p.y, 72, 0xe8e8ff, { dur: 0.48, delay: 0.07, z: 0.55, alpha: 0.85, prio: 1 });
        shape(SH.RING, p.x, p.y, 52, 0x9be7ff, { dur: 0.46, delay: 0.14, z: 1.05, alpha: 0.80, prio: 1 });
        kit.steam(p.x, p.y, 76, 0xe8e8ff, 8, 1.9);
      } else if (m.why === 'downed') {
        kit.flash(p.x, p.y, 128, 0xff5a6a, 0.34);
        kit.ring(p.x, p.y, 168, 0xff3b4e, 0.48, 0, 0.96);
        kit.cross(p.x, p.y, 94, 0xff8a8a, 0.44);
        kit.shards(p.x, p.y, 0xff4550, tierCount(8, 5, 3), 86, 0.42);
        kit.sparks(p.x, p.y, 0xffd23f, tierCount(7, 4, 2), 3.6);
        pulseRim(m.sid, 0xff3b4e, 1.85, 0.36);
        light(p.x, p.y, 1.0, 0xff3b4e, 11, 0.28);
        shake(0.06);
        if (typeof onScorch === 'function') {
          onScorch(p.x, p.y, 1.6, 0xff3b4e, 0, m.sid != null ? `flightDown:${m.sid}` : null);
        }
      } else {
        kit.ring(p.x, p.y, 132, 0x8a6cff, 0.50, 0, 0.92);
        kit.hex(p.x, p.y, 92, 0xe8e8ff, 0.42, 0.04, 0.82);
        kit.steam(p.x, p.y, 64, 0xc5d0ff, 5, 1.0);
      }
    },

    // 12. Router electric packet bounce jump trail + impact spark burst
    hop(m) {
      if (!fin4(m.x0, m.y0, m.x1, m.y1)) return;
      const col = Number.isFinite(m.color) ? m.color : 0x2ee6a6;
      seg(m.x0, m.y0, m.x1, m.y1, col, 18, 0.24, 0.92);
      seg(m.x0, m.y0, m.x1, m.y1, 0xffffff, 8, 0.18, 0.85);
      kit.sparks(m.x1, m.y1, col, 5, 3.0);
      kit.ring(m.x1, m.y1, 46, col, 0.24, 0, 0.80);
    },

    // 13. Viral high-contrast ricochet packet trail + impact burst
    ricochetHop(m) {
      if (!fin4(m.x0, m.y0, m.x1, m.y1)) return;
      const col = Number.isFinite(m.color) ? m.color : 0xff4f8b;
      seg(m.x0, m.y0, m.x1, m.y1, col, 20, 0.28, 0.95);
      seg(m.x0, m.y0, m.x1, m.y1, 0xffe4f0, 9, 0.20, 0.85);
      kit.sparks(m.x1, m.y1, col, 6, 3.4);
      kit.flash(m.x1, m.y1, 46, 0xffffff, 0.20);
      kit.ring(m.x1, m.y1, 56, col, 0.28, 0, 0.85);
    },

    // 14. Viral ricochet activation halo
    ricochet(m) {
      const p = pos(m.sid, _posA);
      if (!p) return;
      const col = Number.isFinite(m.color) ? m.color : 0xff4f8b;
      kit.pings(p.x, p.y, 98, col, 2, 0.09);
      kit.spiral(p.x, p.y, 68, col, 8, false, 0.48);
    },

    // 14b. Viral ricochet disk return / blocked burst
    ricochetEnd(m) {
      const p = resolvePos(m.sid, m.x, m.y);
      if (!p) return;
      if (m.why === 'blocked') {
        kit.cross(p.x, p.y, 64, 0xff8fb8, 0.34);
        kit.ring(p.x, p.y, 82, 0xff4f8b, 0.30, 0, 0.86);
        kit.sparks(p.x, p.y, 0xffe4f0, tierCount(6, 4, 2), 3.2);
      } else {
        kit.flash(p.x, p.y, 54, 0xffe4f0, 0.22);
        kit.ring(p.x, p.y, 86, 0xff4f8b, 0.32, 0, 0.84);
        kit.sparks(p.x, p.y, 0xff4f8b, tierCount(5, 3, 2), 2.8);
      }
    },

    // 15. Clip quick recoil step streak + footwork chevron
    step(m) {
      if (!fin4(m.x0, m.y0, m.x1, m.y1)) return;
      seg(m.x0, m.y0, m.x1, m.y1, 0xff6b35, 14, 0.22, 0.78);
      seg(m.x0, m.y0, m.x1, m.y1, 0xffd23f, 6, 0.16, 0.72);
      kit.chev(m.x1, m.y1, Math.atan2(m.y1 - m.y0, m.x1 - m.x0), 0xff9f43, 1, 0, 36, 0.24);
    },

    // 16. EM R octagonal 1-on-1 duel perimeter ring + corner anchor pulses
    arena(m) {
      if (!fin2(m.x, m.y)) return;
      const r = m.r || 340;
      const col = Number.isFinite(m.color) ? m.color : 0x4a7bd0;
      const dur = Math.max(0.6, ((m.delay || 400) + (m.ms || 0)) / 1000);
      if (m.oid !== undefined) {
        if (arenas.size > 16) arenas.clear();
        arenas.set(m.oid, { x: m.x, y: m.y, r, col });
      }
      kit.ring(m.x, m.y, r, col, dur, 0, 0.85);
      const sides = 8;
      const stepAng = (Math.PI * 2) / sides;
      const lite = !!kit.lite;
      for (let i = 0; i < sides; i += 1) {
        const a0 = i * stepAng + stepAng * 0.5;
        const a1 = a0 + stepAng;
        const vx = m.x + Math.cos(a0) * r;
        const vy = m.y + Math.sin(a0) * r;
        const nx = m.x + Math.cos(a1) * r;
        const ny = m.y + Math.sin(a1) * r;
        seg(vx, vy, nx, ny, col, 18, dur, 0.72);
        if (!lite || (i & 1) === 0) {
          shape(SH.PLUS, vx, vy, 30, 0xd8ecff, { rot: 0.785, dur: Math.min(dur, 1.4), z: 0.35, alpha: 0.90, prio: 1 });
          kit.ring(vx, vy, 36, 0x9be7ff, 0.52, i * 0.04, 0.82);
        }
      }
      kit.ticks(m.x, m.y, r, 0x9be7ff, 16, Math.min(dur, 1.0));
    },

    // 17. EM R rhythmic duel pulse ripples
    arenaPulse(m) {
      const p = pos(m.tid, _posA);
      if (!p) return;
      kit.pings(p.x, p.y, 72, 0x4a7bd0, 2, 0.10);
      kit.ring(p.x, p.y, 44, 0x9be7ff, 0.34, 0.04, 0.82);
      pulseRim(m.tid, 0x4a7bd0, 1.15, 0.26);
    },

    // 18. EM R duel perimeter shatter flash
    arenaEnd(m) {
      const cached = m.oid !== undefined ? arenas.get(m.oid) : null;
      if (m.oid !== undefined) arenas.delete(m.oid);
      const p = resolvePos(m.oid, cached ? cached.x : NaN, cached ? cached.y : NaN, _posA);
      if (!p) return;
      const col = (cached && cached.col) || 0x4a7bd0;
      const r = (cached && cached.r) || 140;
      kit.flash(p.x, p.y, Math.min(180, r * 0.45), 0x9be7ff, 0.36);
      kit.ring(p.x, p.y, r, col, 0.44, 0, 0.90);
      kit.shards(p.x, p.y, col, 8, Math.min(110, r * 0.30), 0.42);
      kit.sparks(p.x, p.y, 0xd8ecff, 8, 3.8);
    },

    // 19. Cabler Q/R high-voltage amber Cat6 cable + anchor pin spark burst + pull snap streak
    grapple(m) {
      if (fin4(m.x0, m.y0, m.ax, m.ay)) {
        seg(m.x0, m.y0, m.ax, m.ay, 0xf2a900, 16, 0.52, 0.95);
        seg(m.x0, m.y0, m.ax, m.ay, 0xfff3a8, 7, 0.42, 0.88);
        kit.pin(m.ax, m.ay, 0xf2a900, 58);
        kit.sparks(m.ax, m.ay, 0xffe14d, 8, 3.8);
        kit.flash(m.ax, m.ay, 46, 0xfff3a8, 0.24);
        if (fin2(m.x1, m.y1)) {
          seg(m.ax, m.ay, m.x1, m.y1, 0xffd23f, 14, 0.42, 0.85);
          seg(m.ax, m.ay, m.x1, m.y1, 0xffffff, 6, 0.32, 0.80);
          kit.chev(m.x1, m.y1, Math.atan2(m.ay - m.y1, m.ax - m.x1), 0xf2a900, 2, 42, 40, 0.34);
        }
      } else if (fin4(m.x0, m.y0, m.x1, m.y1)) {
        seg(m.x0, m.y0, m.x1, m.y1, 0x4fc3f7, 16, 0.44, 0.94);
        seg(m.x0, m.y0, m.x1, m.y1, 0xffe14d, 7, 0.36, 0.86);
        kit.pin(m.x1, m.y1, 0x4fc3f7, 50);
        kit.sparks(m.x1, m.y1, 0xffe14d, 7, 3.4);
      }
    },

    // 20. Cabler loose cable miss sparks
    grappleMiss(m) {
      if (!fin2(m.x, m.y)) return;
      kit.sparks(m.x, m.y, 0xf2a900, 7, 3.2);
      kit.ring(m.x, m.y, 38, 0xffe14d, 0.26, 0, 0.72);
    },

    // 20b. Cabler tether release flash
    grappleEnd(m) {
      const p = resolvePos(m.sid, m.x, m.y);
      if (!p) return;
      const snapCol = (m.why === 'cancel' || m.why === 'cc') ? 0x9fb4d0 : 0xffe14d;
      kit.flash(p.x, p.y, 52, snapCol, 0.20);
      kit.ring(p.x, p.y, 78, 0xf2a900, 0.30, 0, 0.82);
      kit.sparks(p.x, p.y, snapCol, tierCount(7, 4, 2), 3.4);
    },

    // 21. Ticket express gold-cyan pull zip-line, windup beacon, resolved emerald stamp, or cancel abort
    ticketUse(m) {
      if (m.stage === 'go' && fin4(m.x0, m.y0, m.x1, m.y1)) {
        seg(m.x0, m.y0, m.x1, m.y1, 0xffd23f, 18, 0.52, 0.92);
        seg(m.x0, m.y0, m.x1, m.y1, 0x4fc3f7, 8, 0.46, 0.90);
        const ang = Math.atan2(m.y1 - m.y0, m.x1 - m.x0);
        kit.chev((m.x0 + m.x1) * 0.5, (m.y0 + m.y1) * 0.5, ang, 0x4fc3f7, 2, 48, 44, 0.38);
        kit.flash(m.x1, m.y1, 64, 0xfff3a8, 0.28);
        kit.ring(m.x1, m.y1, 78, 0x4fc3f7, 0.40, 0, 0.88);
      } else if (m.stage === 'wind') {
        const p = resolvePos(m.id, m.x0, m.y0, _posA);
        if (!p) return;
        const dur = Math.max(0.3, (m.ms || 700) / 1000);
        kit.ring(p.x, p.y, 78, 0xffd23f, dur, 0, 0.92);
        kit.pings(p.x, p.y, 58, 0x4fc3f7, 2, 0.12);
      } else if (m.stage === 'closed') {
        const p = fin2(m.x0, m.y0) ? (_posA.x = m.x0, _posA.y = m.y0, _posA) : pos(m.id, _posA);
        if (!p) return;
        kit.ring(p.x, p.y, 88, 0x39e6a8, 0.38, 0, 0.90);
        kit.hex(p.x, p.y, 58, 0x55efc4, 0.34, 0.03, 0.82);
        shape(SH.PLUS, p.x, p.y, 46, 0xeafff6, { dur: 0.34, z: 0.45, alpha: 0.92, prio: 1 });
        kit.sparks(p.x, p.y, 0x55efc4, tierCount(6, 4, 2), 2.8);
      } else if (m.stage === 'cancel') {
        const p = resolvePos(m.id, m.x0, m.y0, _posA);
        if (!p) return;
        kit.cross(p.x, p.y, 54, 0xff7675, 0.32);
        kit.ring(p.x, p.y, 64, 0x94a3b8, 0.28, 0, 0.72);
      } else {
        const p = resolvePos(m.id, m.x0, m.y0, _posA);
        if (p) kit.ring(p.x, p.y, 52, 0xb2ebf2, 0.28, 0, 0.65);
      }
    },

    // 24. Spell-shield / Unstoppable / Immune firewall-shield CC deflection burst
    ccBlock(m) {
      const p = resolvePos(m.id, m.x, m.y);
      if (!p) return;
      const col = m.why === 'unstoppable' ? 0xffb347 : (m.why === 'immune' ? 0x7efce8 : 0x48dbfb);
      kit.hex(p.x, p.y, 92, col, 0.34, 0, 0.92);
      kit.ring(p.x, p.y, 118, 0xffffff, 0.28, 0.02, 0.86);
      shape(SH.CHEVRON, p.x, p.y, 58, col, { rot: 0, dur: 0.26, z: 0.72, alpha: 0.92, prio: 1 });
      kit.sparks(p.x, p.y, col, tierCount(8, 5, 3), 3.4);
      pulseRim(m.id, col, 1.5, 0.28);
    },

    // 25. Clip W Ring Light summon aura (bounded pet-following halo)
    summon(m) {
      upsertSummon(m, false);
    },

    // 22. Aide graceful lavender orbit link pulse
    attach(m) {
      const p = pos(m.id, _posA);
      if (!p) return;
      const col = Number.isFinite(m.color) ? m.color : 0xb39ddb;
      kit.ring(p.x, p.y, 88, col, 0.62, 0, 0.90);
      kit.ring(p.x, p.y, 62, 0xe1bee7, 0.52, 0.08, 0.82);
      kit.spiral(p.x, p.y, 68, 0xe1bee7, 8, true, 0.56);
      pulseRim(m.id, col, 1.0, 0.35);
      const sp = m.sid ? pos(m.sid, _posB) : null;
      if (sp) seg(sp.x, sp.y, p.x, p.y, 0xe1bee7, 10, 0.36, 0.72);
    },

    // 23. Aide graceful sparkle detach
    attachEnd(m) {
      const p = pos(m.id, _posA);
      if (!p) return;
      kit.sparks(p.x, p.y, 0xd1c4e9, 8, 3.0);
      kit.ring(p.x, p.y, 74, 0xb39ddb, 0.42, 0, 0.80);
      shape(SH.PLUS, p.x, p.y, 44, 0xf3e5f5, { rot: 0.785, dur: 0.36, z: 0.45, alpha: 0.85 });
    },
  };

  function warmup(gl, cam, sc) {
    if (disposed || !THREE || !statusGroup || !gl || typeof gl.compile !== 'function' || !cam) return;
    const gSlot = borrowGrievousSprite();
    const aSlot = borrowAirShadow();
    const pSlot = borrowPolyWire();
    if (gSlot) gSlot.sp.position.set(0, -1000, 0);
    if (aSlot) aSlot.mesh.position.set(0, -1000, 0);
    if (pSlot) pSlot.lines.position.set(0, -1000, 0);
    try { gl.compile(statusGroup, cam, sc || root); } catch (_) { /* ignore */ }
    if (gSlot) { gSlot.sp.position.set(0, 0, 0); releaseGrievousSprite(gSlot); }
    if (aSlot) { aSlot.mesh.position.set(0, 0, 0); releaseAirShadow(aSlot); }
    if (pSlot) { pSlot.lines.position.set(0, 0, 0); releasePolyWire(pSlot); }
  }

  function setQuality(settings) {
    if (!settings || typeof settings !== 'object') return;
    const isLow = !!(settings.lite || settings.lodMode === 'low');
    const isMed = !isLow && settings.lodMode === 'med';
    tier = isLow ? 'low' : (isMed ? 'med' : 'high');
  }

  function setReducedMotion(flag) {
    reducedMotion = !!flag;
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    clearAllOverlays();
    for (let i = 0; i < grievousSpritePool.length; i += 1) {
      grievousSpritePool[i].mat.dispose();
    }
    grievousSpritePool.length = 0;
    if (grievousTex) { grievousTex.dispose(); grievousTex = null; }

    for (let i = 0; i < airShadowPool.length; i += 1) {
      airShadowPool[i].mat.dispose();
    }
    airShadowPool.length = 0;
    if (airShadowGeo) { airShadowGeo.dispose(); airShadowGeo = null; }
    if (airShadowTex) { airShadowTex.dispose(); airShadowTex = null; }

    polyWirePool.length = 0;
    if (polyWireGeo) { polyWireGeo.dispose(); polyWireGeo = null; }
    if (polyWireMat) { polyWireMat.dispose(); polyWireMat = null; }

    if (statusGroup && statusGroup.parent) statusGroup.parent.remove(statusGroup);
  }

  function handleOffscreen(m) {
    if (disposed || !m) return;
    if (m.k === 'summon') {
      upsertSummon(m, true);
    } else if (m.k === 'arena' && m.oid !== undefined && fin2(m.x, m.y)) {
      if (arenas.size > 16) arenas.clear();
      arenas.set(m.oid, { x: m.x, y: m.y, r: m.r || 340, col: Number.isFinite(m.color) ? m.color : 0x4a7bd0 });
    } else if (m.k === 'arenaEnd' && m.oid !== undefined) {
      arenas.delete(m.oid);
    }
  }

  if (quality) setQuality(quality);

  return {
    handle(m) {
      if (disposed || !m) return false;
      const h = H[m.k];
      if (!h) return false;
      try {
        h(m);
      } catch (_) {
        /* a status effect must never break fx */
      }
      return true;
    },
    handleOffscreen,
    onCc,
    onCcBreak,
    update: stepPersistentOverlays,
    warmup,
    setQuality,
    setReducedMotion,
    clear: clearAllOverlays,
    dispose,
  };
}
