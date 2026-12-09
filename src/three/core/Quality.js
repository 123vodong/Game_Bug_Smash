// Quality presets + auto-reduce state machine for the Three.js 3D renderer.
// Pure state machine: Renderer applies `settings` to WebGLRenderer, lights, composer, depth pre-pass, and post-FX.
// Author: Duke Nguyen (duc.nguyen@onethesis.com)

export const IS_MOBILE = typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '');

const dpr = typeof devicePixelRatio !== 'undefined' ? devicePixelRatio : 1;

export const PRESETS = {
  // lite: cheap shaders/materials (no normal maps, no point lights, anisotropy 1). particles/flips/teles/vfxLights/maxActiveVfx: pool caps.
  high: {
    shadow: 'medium',
    bloom: true,
    composer: true,
    msaa: IS_MOBILE ? 0 : 2,
    depthPass: !IS_MOBILE,
    impactMode: 'full',
    pr: Math.min(dpr, 1.5),
    lite: false,
    ibl: true,
    envIntensity: 0.62,
    ambientMotes: true,
    lodMode: 'high',
    fogDensity: 0.0042,
    exposure: 1.06,
    particles: 1600,
    flips: 50,
    teles: 22,
    vfxLights: 2,
    maxActiveVfx: 28,
    shadowEvery: 2,
  },
  med: {
    shadow: 'low',
    bloom: false,
    composer: false,
    msaa: 0,
    depthPass: false,
    impactMode: 'off',
    pr: Math.min(dpr, 1.15),
    lite: false,
    ibl: true,
    envIntensity: 0.52,
    ambientMotes: false,
    lodMode: 'med',
    fogDensity: 0.0042,
    exposure: 1.06,
    particles: 800,
    flips: 28,
    teles: 14,
    vfxLights: 1,
    maxActiveVfx: 16,
    shadowEvery: 3,
  },
  low: {
    shadow: 'off',
    bloom: false,
    composer: false,
    msaa: 0,
    depthPass: false,
    impactMode: 'off',
    pr: Math.min(dpr, IS_MOBILE ? 0.75 : 0.85),
    lite: true,
    ibl: false,
    envIntensity: 0,
    ambientMotes: false,
    lodMode: 'low',
    fogDensity: 0.0038,
    exposure: 1.12,
    particles: 180,
    flips: 10,
    teles: 8,
    vfxLights: 0,
    maxActiveVfx: 8,
    shadowEvery: 0,
  },
};

/** Resolve initial quality tier: ?q=low|med|high override, else hardware-aware default for desktop and mobile. */
export function qualityFromUrl() {
  try {
    const q = new URLSearchParams(location.search).get('q');
    if (q && PRESETS[q]) return q;
  } catch (_) { /* ignore */ }
  const nav = typeof navigator !== 'undefined' ? navigator : null;
  const mem = nav && typeof nav.deviceMemory === 'number' ? nav.deviceMemory : null;
  const cores = nav && typeof nav.hardwareConcurrency === 'number' ? nav.hardwareConcurrency : null;
  if (IS_MOBILE) {
    if ((mem !== null && mem <= 4) || (cores !== null && cores <= 4)) return 'low';
    return mem === null && cores === null ? 'low' : 'med';
  }
  if (cores !== null && cores <= 4) return 'med';
  return 'high';
}

export const SHADOW_SIZE = { off: 0, low: 512, medium: 1024, high: 2048 };

const WARMUP_SEC = 3.0;
const COOLDOWN_SEC = 4.0;
const TRIGGER_SEC = 1.5;
const CLAMP_FRAME_MS = 80;
const OUTLIER_IGNORE_MS = 120;
const OUTLIER_STREAK_LIMIT = 3;

export class Quality {
  // opts: {level:'low'|'med'|'high', auto:boolean, onChange(settings, note), limitMs:number}
  constructor({ level = qualityFromUrl(), auto = true, onChange = null, limitMs = IS_MOBILE ? 30 : 26 } = {}) {
    this.limitMs = limitMs;
    this.level = PRESETS[level] ? level : 'low';
    this.settings = { ...PRESETS[this.level] };
    this.auto = auto;
    this.onChange = onChange;
    this.warm = 0;
    this.autoStep = 0;
    this.cooldown = 0;
    this.avgMs = 16;
    this._outlierStreak = 0;
    this.note = '';
  }

  resetPacing(graceSec = 0) {
    this.warm = graceSec > 0 ? Math.max(0, WARMUP_SEC - graceSec) : 0;
    this.autoStep = 0;
    this.cooldown = 0;
    this.avgMs = 16;
    this._outlierStreak = 0;
  }

  set(level) {
    if (!PRESETS[level]) return;
    this.level = level;
    this.settings = { ...PRESETS[level] };
    this.resetPacing();
    this._emit('manual');
  }

  patch(p) {
    Object.assign(this.settings, p);
    this.auto = false;
    this.autoStep = 0;
    this.cooldown = 0;
    this._outlierStreak = 0;
    this._emit('manual');
  }

  _emit(note) {
    this.note = note;
    if (this.onChange) this.onChange(this.settings, note);
  }

  // update(dtSec, frameMs): call each frame. Sustained avgMs > limitMs for 1.5 s (after 3 s warm-up
  // and 4 s post-step cooldown) steps down once. Never raises, and NEVER flips shader-recompiling
  // defines mid-match (gl.shadowMap.enabled, scene.environment=null, lite swap, composer toggle,
  // vfxLights PointLight visibility, or lodMode='low'). Full variant switches happen on init/manual only.
  // Shader-invariant progression:
  //   1. depthPass off (uniform toggle)
  //   2. high-DPI pr trim (>1.2 -> 1.15)
  //   3. bloom off + impactMode full->lite
  //   4. impactMode off + HDR MSAA 2x->0x (keeps composer renderTarget active)
  //   5. shadow high->medium->low + shadowEvery cadence up to 8 + lodMode high->med + motes off
  //   6. VFX pool caps + envIntensity->0 (keeps scene.environment & vfxLights intact)
  //   7. smooth pr reduction down to floor
  update(dtSec, frameMs) {
    const safeDt = Number.isFinite(dtSec) && dtSec > 0 ? Math.min(dtSec, 0.1) : 0;
    if (!Number.isFinite(frameMs) || frameMs <= 0) return false;

    if (frameMs > OUTLIER_IGNORE_MS) {
      this._outlierStreak += 1;
      if (this._outlierStreak < OUTLIER_STREAK_LIMIT) {
        // Ignore isolated GC / tab-switch / warmup hitches so one spike cannot trigger cascading downgrades.
        return false;
      }
    } else {
      this._outlierStreak = 0;
    }

    const clampedMs = Math.min(frameMs, CLAMP_FRAME_MS);
    this.avgMs = this.avgMs * 0.9 + clampedMs * 0.1;
    this.warm += safeDt;

    if (this.cooldown > 0) {
      this.cooldown = Math.max(0, this.cooldown - safeDt);
      this.autoStep = 0;
      return false;
    }
    if (!this.auto || this.warm < WARMUP_SEC) return false;

    if (this.avgMs > this.limitMs) this.autoStep += safeDt;
    else this.autoStep = Math.max(0, this.autoStep - safeDt * 1.5);
    if (this.autoStep < TRIGGER_SEC) return false;
    this.autoStep = 0;

    const s = this.settings;
    const prFloor = IS_MOBILE ? 0.55 : 0.65;

    if (s.depthPass) {
      s.depthPass = false;
    } else if (s.pr > 1.2) {
      s.pr = Math.max(1.15, Math.round((s.pr - 0.25) * 100) / 100);
    } else if (s.bloom) {
      s.bloom = false;
      if (s.impactMode === 'full') s.impactMode = 'lite';
    } else if (s.impactMode !== 'off' || (s.composer && (s.msaa || 0) > 0)) {
      s.impactMode = 'off';
      s.msaa = 0;
    } else if (s.shadow === 'high') {
      s.shadow = 'medium';
      s.shadowEvery = Math.max(s.shadowEvery || 0, 3);
    } else if (s.shadow === 'medium') {
      s.shadow = 'low';
      s.shadowEvery = Math.max(s.shadowEvery || 0, 4);
      s.ambientMotes = false;
      if (s.lodMode === 'high') s.lodMode = 'med';
    } else if (s.shadow !== 'off' && (s.shadowEvery || 0) < 8) {
      s.shadowEvery = 8;
      s.ambientMotes = false;
      if (s.lodMode === 'high') s.lodMode = 'med';
    } else if (
      s.particles > 450 ||
      s.maxActiveVfx > 12 ||
      s.flips > 16 ||
      s.teles > 12 ||
      (s.envIntensity || 0) > 0 ||
      s.ambientMotes
    ) {
      s.particles = Math.min(s.particles || 450, 450);
      s.flips = Math.min(s.flips || 16, 16);
      s.teles = Math.min(s.teles || 12, 12);
      s.maxActiveVfx = Math.min(s.maxActiveVfx || 12, 12);
      s.envIntensity = 0;
      s.ambientMotes = false;
      if (s.lodMode === 'high') s.lodMode = 'med';
    } else if (s.pr > prFloor + 0.001) {
      const step = s.pr > 1.0 ? 0.15 : 0.12;
      s.pr = Math.max(prFloor, Math.round((s.pr - step) * 100) / 100);
    } else {
      return false;
    }

    // Reset EMA below threshold and enforce cooldown so one slowdown never cascades through multiple steps.
    this.avgMs = this.limitMs * 0.85;
    this.cooldown = COOLDOWN_SEC;
    this._outlierStreak = 0;
    this._emit('auto-reduced');
    return true;
  }
}
