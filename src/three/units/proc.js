// units/proc.js - Procedural non-boxy 8-archetype character rig (3-role PBR materials,
// unified 6-socket API, toggleable stances, LOD0/LOD1 switching, and state-machine animation).
// Author: Duke Nguyen (duc.nguyen@onethesis.com)

import * as THREE from 'three';
import {
  ARCHETYPE_METRICS,
  SCULPT,
  addPart,
  mergeRoleBuckets,
  registerChampionProfile,
  getChampionProfile,
  buildArchetypeGeos,
  disposeArchetypeCache,
} from './proc-archetypes.js';
import {
  createAnimState,
  updateProcAnim,
  evaluatePose,
  triggerFlinch,
  triggerFidget,
  triggerAttack,
  triggerCast,
  triggerStanceSwap,
  triggerShowcase,
} from './proc-anim.js';

export {
  ARCHETYPE_METRICS,
  SCULPT,
  addPart,
  mergeRoleBuckets,
  registerChampionProfile,
  getChampionProfile,
};

export function disposeProc() {
  disposeArchetypeCache();
}

function makeMesh(geo, material, castShadow) {
  const m = new THREE.Mesh(geo, material);
  m.castShadow = castShadow;
  m.receiveShadow = false;
  m.frustumCulled = false;
  return m;
}

/**
 * Procedural character rig with unified 6-socket contract and 3-role PBR material array.
 * Exposes: .model, .bones { head, chest, 'handslot.r', 'handslot.l', weapon_tip, feet },
 * .mat (matte backward-compat), .mats [matte, metal, accent], setStance(), setLite(),
 * once(), triggerAttack(), triggerCast(), triggerFlinch(), triggerFidget(),
 * triggerShowcase(), evaluatePose(), update(), dispose().
 */
export class ProcRig {
  constructor(champId, kind, pal, variant = '', opts = null) {
    this.champId = champId || '';
    this._kindArg = kind || '';
    this._palArg = pal || null;
    this._variantArg = variant || '';
    this.lite = !!(opts && opts.lite);
    this.reducedMotion = !!(opts && opts.reducedMotion);

    const entry = buildArchetypeGeos(this.champId, this._kindArg, this._palArg, this._variantArg, this.lite);
    this._entry = entry;
    this.K = entry.K;
    this.archId = entry.archId;
    this.profile = entry.profile;
    this.pal = entry.pal;

    // 3 Pooled PBR Materials (shared shader cache key patched by champions.js patchChampRim)
    this._accentCol = new THREE.Color(entry.pal.accent);
    this._emissiveIdle = Math.min(0.85, entry.pal.emissiveIdle);
    this._emissiveCast = entry.pal.emissiveCast;

    this.matMatte = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.78,
      metalness: 0.06,
      envMapIntensity: 0.35,
      emissive: new THREE.Color(0x000000),
    });
    this.matMetal = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.32,
      metalness: 0.80,
      envMapIntensity: 0.85,
      emissive: new THREE.Color(0x000000),
    });
    this.matAccent = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.42,
      metalness: 0.15,
      envMapIntensity: 1.00,
      emissive: this._accentCol.clone(),
      emissiveIntensity: this._emissiveIdle,
    });
    this.matAccent.userData.isAccentRole = true;

    this.mat = this.matMatte;
    this.mats = [this.matMatte, this.matMetal, this.matAccent];

    const activeMat = this.lite ? this.mat : this.mats;
    const castShadow = !this.lite;
    const K = this.K;

    // Root + Articulated Skeleton Hierarchy (feet y = 0.00, front +Z)
    this.model = new THREE.Group();
    this.hips = new THREE.Group();
    this.model.add(this.hips);

    this._meshes = []; // tracked for LOD swap (keyed descriptors)
    const addPivot = (parent, x, y, z) => {
      const g = new THREE.Group();
      g.position.set(x, y, z);
      parent.add(g);
      return g;
    };
    const attachLimb = (pivot, slotKey, geo) => {
      if (!geo) return null;
      const m = makeMesh(geo, activeMat, castShadow);
      pivot.add(m);
      this._meshes.push({ mesh: m, group: 'limbs', key: slotKey });
      return m;
    };

    // Core articulated limbs
    this.torso = addPivot(this.hips, 0, 0, 0);
    attachLimb(this.torso, 'torso', entry.limbs.torso);

    this.headG = addPivot(this.torso, 0, K.neckY, 0);
    attachLimb(this.headG, 'head', entry.limbs.head);

    this.armL = addPivot(this.torso, K.shX, K.shY, 0);
    attachLimb(this.armL, 'armL', entry.limbs.armL);
    this.forearmL = addPivot(this.armL, 0, -K.elbowY, 0);
    attachLimb(this.forearmL, 'forearmL', entry.limbs.forearmL);

    this.armR = addPivot(this.torso, -K.shX, K.shY, 0);
    attachLimb(this.armR, 'armR', entry.limbs.armR);
    this.forearmR = addPivot(this.armR, 0, -K.elbowY, 0);
    attachLimb(this.forearmR, 'forearmR', entry.limbs.forearmR);

    this.legL = addPivot(this.hips, K.hipX, K.hipY, 0);
    attachLimb(this.legL, 'legL', entry.limbs.legL);
    this.shinL = addPivot(this.legL, 0, -K.kneeY, 0);
    attachLimb(this.shinL, 'shinL', entry.limbs.shinL);

    this.legR = addPivot(this.hips, -K.hipX, K.hipY, 0);
    attachLimb(this.legR, 'legR', entry.limbs.legR);
    this.shinR = addPivot(this.legR, 0, -K.kneeY, 0);
    attachLimb(this.shinR, 'shinR', entry.limbs.shinR);

    // Secondary archetype pivots
    const coatY = K.coatStyle === 'tail' ? K.shY - 0.14 : K.hipY + 0.06;
    const coatX = K.coatStyle === 'tail' ? 0.12 : K.waistW * 0.34;
    const coatZ = K.coatStyle === 'tail' ? -0.22 : -0.06;
    this.coatL = addPivot(this.torso, coatX, coatY, coatZ);
    this.coatR = addPivot(this.torso, -coatX, coatY, coatZ);
    this.packRig = addPivot(this.torso, 0, K.shY - 0.16, -0.26);
    this.orbitFocus = addPivot(this.torso, K.shX + 0.18, K.shY + 0.20, 0.08);
    this.chassisBase = addPivot(this.hips, 0, 0, 0);
    this.vehicle = addPivot(this.model, 0, 0, 0);

    this._secPivots = {
      coatL: this.coatL,
      coatR: this.coatR,
      packRig: this.packRig,
      orbitFocus: this.orbitFocus,
      chassisBase: this.chassisBase,
      vehicle: this.vehicle,
    };
    this._baseSecMeshes = {};
    for (const key in this._secPivots) {
      const geo = entry.secondary[key];
      if (!geo) continue;
      const m = makeMesh(geo, activeMat, castShadow);
      this._secPivots[key].add(m);
      this._baseSecMeshes[key] = m;
      this._meshes.push({ mesh: m, group: 'secondary', key });
    }

    // Unified 6-Socket Nodes (exact Phase 1 VFX contract)
    const mkNode = (name, parent, x, y, z) => {
      const n = new THREE.Object3D();
      n.name = name;
      n.position.set(x, y, z);
      parent.add(n);
      return n;
    };

    const feetNode = mkNode('feet', this.model, 0, 0.04, 0);
    const chestNode = mkNode('chest', this.torso, 0, K.shY - 0.18, 0.08);
    const headNode = mkNode('head', this.headG, 0, K.headY, 0);
    const handR = mkNode('handslot.r', this.forearmR, 0, -K.forearmLen, 0.04);
    handR.rotation.x = Math.PI / 2;
    const handL = mkNode('handslot.l', this.forearmL, 0, -K.forearmLen, 0.04);
    handL.rotation.x = Math.PI / 2;

    // Weapon sub-groups for recoil/prop animation + pre-built stance toggles
    this.weaponRGroup = new THREE.Group();
    handR.add(this.weaponRGroup);
    this.weaponLGroup = new THREE.Group();
    handL.add(this.weaponLGroup);

    const defTip = entry.stances.default.tipOffset;
    const weaponTip = mkNode('weapon_tip', this.weaponRGroup, defTip[0], defTip[1], defTip[2]);

    this.bones = {
      head: headNode,
      chest: chestNode,
      'handslot.r': handR,
      'handslot.l': handL,
      weapon_tip: weaponTip,
      feet: feetNode,
    };

    // Pre-build toggleable stance groups (zero runtime geometry rebuilds)
    this._stanceGroups = {};
    for (const stanceKey of Object.keys(entry.stances)) {
      const st = entry.stances[stanceKey];
      const rec = {
        weaponR: null,
        weaponL: null,
        backProp: null,
        secondary: {},
        tipOffset: st.tipOffset,
        accentColor: st.accentColor,
        emissiveIdle: st.emissiveIdle,
      };
      if (st.weaponR) {
        rec.weaponR = makeMesh(st.weaponR, activeMat, castShadow);
        this.weaponRGroup.add(rec.weaponR);
        this._meshes.push({ mesh: rec.weaponR, group: 'stance', stanceKey, key: 'weaponR' });
      }
      if (st.weaponL) {
        rec.weaponL = makeMesh(st.weaponL, activeMat, castShadow);
        this.weaponLGroup.add(rec.weaponL);
        this._meshes.push({ mesh: rec.weaponL, group: 'stance', stanceKey, key: 'weaponL' });
      }
      if (st.backProp) {
        rec.backProp = makeMesh(st.backProp, activeMat, castShadow);
        this.packRig.add(rec.backProp);
        this._meshes.push({ mesh: rec.backProp, group: 'stance', stanceKey, key: 'backProp' });
      }
      if (st.secondary) {
        for (const secKey in st.secondary) {
          const sgeo = st.secondary[secKey];
          if (!sgeo || !this._secPivots[secKey]) continue;
          const sm = makeMesh(sgeo, activeMat, castShadow);
          this._secPivots[secKey].add(sm);
          rec.secondary[secKey] = sm;
          this._meshes.push({ mesh: sm, group: 'stanceSec', stanceKey, key: secKey });
        }
      }
      this._stanceGroups[stanceKey] = rec;
    }

    this.hasBuiltInWeapons = !!(
      entry.stances.default.weaponR ||
      entry.stances.default.weaponL ||
      Object.keys(entry.stances).length > 1
    );

    this.stance = 'default';
    this._pendingStance = null;
    this._commitStance('default');

    // Legacy public fields + State Machine initialization
    this.mode = 'Idle';
    this.anim = createAnimState(this);
  }

  _commitStance(stanceKey) {
    const key = this._stanceGroups[stanceKey] ? stanceKey : 'default';
    this.stance = key;
    const active = this._stanceGroups[key];
    const def = this._stanceGroups.default;

    for (const sk of Object.keys(this._stanceGroups)) {
      const g = this._stanceGroups[sk];
      const isAct = sk === key;
      if (g.weaponR) g.weaponR.visible = isAct || (sk === 'default' && !active.weaponR);
      if (g.weaponL) g.weaponL.visible = isAct || (sk === 'default' && !active.weaponL);
      if (g.backProp) g.backProp.visible = isAct || (sk === 'default' && !active.backProp);
      for (const secKey in g.secondary) {
        g.secondary[secKey].visible = isAct;
      }
    }

    // Hide base secondary mesh only if active stance supplies an override for that pivot
    for (const secKey in this._baseSecMeshes) {
      this._baseSecMeshes[secKey].visible = !(active.secondary && active.secondary[secKey]);
    }

    const tip = active.tipOffset || def.tipOffset;
    this.bones.weapon_tip.position.set(tip[0], tip[1], tip[2]);
    this._accentCol.setHex(active.accentColor);
    this._emissiveIdle = Math.min(0.85, active.emissiveIdle);
    this.matAccent.emissive.copy(this._accentCol);
    this.matAccent.emissiveIntensity = this._emissiveIdle;
  }

  setStance(stanceKey, opts = null) {
    const key = this._stanceGroups[stanceKey] ? stanceKey : 'default';
    if (key === this.stance && !this._pendingStance) return;
    if (opts && opts.flourish) {
      triggerStanceSwap(this, key, opts.dur || 0.32);
    } else {
      this._pendingStance = null;
      this._commitStance(key);
    }
  }

  setLite(bool) {
    const next = !!bool;
    if (next === this.lite) return;
    this.lite = next;
    const entry = buildArchetypeGeos(this.champId, this._kindArg, this._palArg, this._variantArg, next);
    this._entry = entry;
    const mat = next ? this.mat : this.mats;
    const castShadow = !next;

    for (let i = 0; i < this._meshes.length; i++) {
      const rec = this._meshes[i];
      let geo = null;
      if (rec.group === 'limbs') geo = entry.limbs[rec.key];
      else if (rec.group === 'secondary') geo = entry.secondary[rec.key];
      else if (rec.group === 'stance') geo = entry.stances[rec.stanceKey] && entry.stances[rec.stanceKey][rec.key];
      else if (rec.group === 'stanceSec') {
        const st = entry.stances[rec.stanceKey];
        geo = st && st.secondary && st.secondary[rec.key];
      }
      if (geo) rec.mesh.geometry = geo;
      rec.mesh.material = mat;
      rec.mesh.castShadow = castShadow;
    }
  }

  setReducedMotion(bool) {
    this.reducedMotion = !!bool;
  }

  once(kind, dur = 0.42) {
    triggerCast(this, kind, dur);
  }

  triggerAttack(family, dur = 0.34) {
    triggerAttack(this, family, dur);
  }

  triggerCast(castKindOrSlot, dur = 0.44, slot = '') {
    triggerCast(this, castKindOrSlot, dur, slot);
  }

  triggerFlinch(intensity = 1.0) {
    triggerFlinch(this, intensity);
  }

  triggerFidget(kind) {
    triggerFidget(this, kind);
  }

  triggerShowcase(poseKind, dur) {
    triggerShowcase(this, poseKind, dur);
  }

  evaluatePose(state, dt, fixedT) {
    evaluatePose(this, state, dt, fixedT);
  }

  update(dt, speed = 0, dead = false, ctx = null) {
    updateProcAnim(this, dt, speed, dead, ctx);
  }

  dispose() {
    this.matMatte.dispose();
    this.matMetal.dispose();
    this.matAccent.dispose();
  }
}
