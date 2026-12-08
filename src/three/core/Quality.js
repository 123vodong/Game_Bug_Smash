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
    this.avgMs = 16;
    this.note = '';
  }

  set(level) {
    if (!PRESETS[level]) return;
    this.level = level;
    this.settings = { ...PRESETS[level] };
    this.warm = 0;
    this.autoStep = 0;
    this._emit('manual');
  }

  patch(p) {
    Object.assign(this.settings, p);
    this.auto = false;
    this._emit('manual');
  }

  _emit(note) {
    this.note = note;
    if (this.onChange) this.onChange(this.settings, note);
  }

  // update(dtSec, frameMs): call each frame. Avg > limitMs for 1 s (after 1.5 s warm-up) steps down once. Never raises.
  // Progression: 1. depthPass off -> 2. impactMode full->lite->off -> 3. bloom/composer off -> 4. shadow high->medium->low->off -> 5. low tier (lite/IBL/LOD/VFX caps) -> 6. pr down to floor.
  update(dtSec, frameMs) {
    this.avgMs = this.avgMs * 0.9 + frameMs * 0.1;
    this.warm += dtSec;
    if (!this.auto || this.warm < 1.5) return false;
    if (this.avgMs > this.limitMs) this.autoStep += dtSec;
    else this.autoStep = Math.max(0, this.autoStep - dtSec);
    if (this.autoStep < 1) return false;
    this.autoStep = 0;

    const s = this.settings;
    const prFloor = IS_MOBILE ? 0.55 : 0.65;

    if (s.depthPass) {
      s.depthPass = false;
    } else if (s.impactMode === 'full') {
      s.impactMode = 'lite';
    } else if (s.impactMode === 'lite') {
      s.impactMode = 'off';
    } else if (s.bloom) {
      s.bloom = false;
    } else if (s.composer) {
      s.composer = false;
      s.msaa = 0;
    } else if (s.shadow === 'high') {
      s.shadow = 'medium';
      s.shadowEvery = 2;
    } else if (s.shadow === 'medium') {
      s.shadow = 'low';
      s.shadowEvery = 3;
    } else if (s.shadow === 'low') {
      s.shadow = 'off';
      s.shadowEvery = 0;
      s.ambientMotes = false;
    } else if (!s.lite) {
      s.lite = true;
      s.ibl = false;
      s.envIntensity = 0;
      s.ambientMotes = false;
      s.lodMode = 'low';
      s.fogDensity = PRESETS.low.fogDensity;
      s.exposure = PRESETS.low.exposure;
      s.particles = Math.min(s.particles || PRESETS.low.particles, PRESETS.low.particles);
      s.flips = Math.min(s.flips || PRESETS.low.flips, PRESETS.low.flips);
      s.teles = Math.min(s.teles || PRESETS.low.teles, PRESETS.low.teles);
      s.vfxLights = 0;
      s.maxActiveVfx = Math.min(s.maxActiveVfx || PRESETS.low.maxActiveVfx, PRESETS.low.maxActiveVfx);
      if (s.pr > PRESETS.low.pr) s.pr = PRESETS.low.pr;
    } else if (s.pr > prFloor + 0.001) {
      const step = s.pr > 1.0 ? 0.2 : 0.12;
      s.pr = Math.max(prFloor, Math.round((s.pr - step) * 100) / 100);
    } else {
      return false;
    }

    this._emit('auto-reduced');
    return true;
  }
}
