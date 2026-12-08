// Quality presets + auto-reduce state machine for the Three.js 3D renderer.
// Pure state machine: Renderer applies `settings` to WebGLRenderer, lights, composer, depth pre-pass, and post-FX.
// Author: Duke Nguyen (duc.nguyen@onethesis.com)

export const IS_MOBILE = typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '');

export const PRESETS = {
  // lite: cheap shaders/materials (no normal maps, no point lights, anisotropy 1). particles/flips/teles/vfxLights: pool caps.
  high: {
    shadow: 'medium',
    bloom: true,
    composer: true,
    msaa: 4,
    depthPass: true,
    impactMode: 'full',
    pr: Math.min(typeof devicePixelRatio !== 'undefined' ? devicePixelRatio : 1.5, 2.0),
    lite: false,
    ibl: true,
    envIntensity: 0.65,
    ambientMotes: true,
    lodMode: 'high',
    fogDensity: 0.0042,
    exposure: 1.06,
    particles: 2500,
    flips: 70,
    teles: 28,
    vfxLights: 3,
  },
  med: {
    shadow: 'low',
    bloom: true,
    composer: true,
    msaa: 0,
    depthPass: false,
    impactMode: 'lite',
    pr: Math.min(typeof devicePixelRatio !== 'undefined' ? devicePixelRatio : 1, 1.5),
    lite: false,
    ibl: true,
    envIntensity: 0.55,
    ambientMotes: true,
    lodMode: 'med',
    fogDensity: 0.0042,
    exposure: 1.06,
    particles: 1200,
    flips: 40,
    teles: 20,
    vfxLights: 1,
  },
  low: {
    shadow: 'off',
    bloom: false,
    composer: false,
    msaa: 0,
    depthPass: false,
    impactMode: 'off',
    pr: Math.min(typeof devicePixelRatio !== 'undefined' ? devicePixelRatio : 1, 1.0),
    lite: true,
    ibl: false,
    envIntensity: 0,
    ambientMotes: false,
    lodMode: 'low',
    fogDensity: 0.0038,
    exposure: 1.12,
    particles: 400,
    flips: 16,
    teles: 10,
    vfxLights: 0,
  },
};

/** Resolve initial quality tier: ?q=low|med|high override, else high (desktop), med (modern mobile), low (low-mem mobile). */
export function qualityFromUrl() {
  try {
    const q = new URLSearchParams(location.search).get('q');
    if (q && PRESETS[q]) return q;
  } catch (_) { /* ignore */ }
  if (!IS_MOBILE) return 'high';
  const mem = (typeof navigator !== 'undefined' && navigator.deviceMemory) || 4;
  return mem >= 4 ? 'med' : 'low';
}

export const SHADOW_SIZE = { off: 0, low: 1024, medium: 2048, high: 4096 };

export class Quality {
  // opts: {level:'low'|'med'|'high', auto:boolean, onChange(settings, note), limitMs:number}
  constructor({ level = qualityFromUrl(), auto = true, onChange = null, limitMs = 28 } = {}) {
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
  // Progression: 1. depthPass off -> 2. impactMode full->lite->off -> 3. shadow high->medium->low->off -> 4. pr down -> 5. bloom/composer off.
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
    } else if (s.shadow === 'high') {
      s.shadow = 'medium';
    } else if (s.shadow === 'medium') {
      s.shadow = 'low';
    } else if (s.shadow === 'low') {
      s.shadow = 'off';
      s.ambientMotes = false;
    } else if (s.pr > prFloor + 0.001) {
      const step = s.pr > 1.0 ? 0.25 : 0.15;
      s.pr = Math.max(prFloor, Math.round((s.pr - step) * 100) / 100);
    } else if (s.bloom) {
      s.bloom = false;
    } else if (s.composer) {
      s.composer = false;
      s.ibl = false;
      s.envIntensity = 0;
      s.lodMode = 'low';
      s.fogDensity = 0.0038;
      s.exposure = 1.12;
    } else {
      return false;
    }

    this._emit('auto-reduced');
    return true;
  }
}
