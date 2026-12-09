/**
 * Deterministic VFX choreography timeline, easing curves, seeded PRNG,
 * 5-beat timing evaluator, and one-shot beat cue helpers.
 * Compatible with pause, scrub, hitstop, and deterministic visual baselines.
 *
 * Author: Duke Nguyen (duc.nguyen@onethesis.com)
 */

export const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

export const lerp = (a, b, t) => a + (b - a) * t;

export const remap = (x, inMin, inMax) =>
  inMax === inMin ? (x >= inMax ? 1 : 0) : clamp01((x - inMin) / (inMax - inMin));

export const smoothstep = (e0, e1, x) => {
  const t = remap(x, e0, e1);
  return t * t * (3 - 2 * t);
};

export const easeInQuad = (t) => {
  const c = clamp01(t);
  return c * c;
};

export const easeOutQuad = (t) => {
  const c = clamp01(t);
  return 1 - (1 - c) * (1 - c);
};

export const easeInCubic = (t) => {
  const c = clamp01(t);
  return c * c * c;
};

export const easeOutCubic = (t) => {
  const c = 1 - clamp01(t);
  return 1 - c * c * c;
};

export const easeOutExpo = (t) => {
  const c = clamp01(t);
  return c >= 1 ? 1 : 1 - Math.pow(2, -10 * c);
};

export const easeInExpo = (t) => {
  const c = clamp01(t);
  return c <= 0 ? 0 : Math.pow(2, 10 * c - 10);
};

export const easeOutBack = (t) => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  const x = clamp01(t) - 1;
  return 1 + c3 * x * x * x + c1 * x * x;
};

/**
 * Symmetric attack-hold-decay envelope in [0..1] over a local [start, end] window.
 */
export function pulseEnvelope(t, start, peakStart, peakEnd, end) {
  if (t <= start || t >= end) return 0;
  if (t < peakStart) return smoothstep(start, peakStart, t);
  if (t <= peakEnd) return 1;
  return 1 - smoothstep(peakEnd, end, t);
}

/**
 * Deterministic LCG PRNG in [0, 1). Avoid non-deterministic RNG inside VFX paths.
 */
export function createSeededRng(seed) {
  let state = seed | 0;
  return () => {
    state = (state * 1664525 + 1013904223) | 0;
    return ((state >>> 0) % 1000000) / 1000000;
  };
}

/**
 * Collects one-shot cues crossed between prevTime and currTime without firing
 * duplicates on pause, reverse scrub, or large discontinuity jumps.
 */
export function collectCrossedCues(cues, prevTime, currTime, maxStep = 0.25) {
  if (currTime <= prevTime || currTime - prevTime > maxStep) return [];
  const fired = [];
  for (let i = 0; i < cues.length; i += 1) {
    const cue = cues[i];
    if (prevTime < cue.at && currTime >= cue.at) {
      fired.push(cue);
    }
  }
  return fired;
}

/**
 * Evaluates the canonical 5-beat VFX choreography curve at age `t` (seconds).
 * Writes directly into `out` for zero-allocation per-frame evaluation.
 *
 * Beat windows:
 *  1. anticipation : [0, buildupEnd] (ramps up, compresses into hold)
 *  2. telegraph    : [0, telegraphEnd] (clear ground/perimeter read, exits at holdEnd)
 *  3a. holdDip     : [holdStart, holdEnd] (crisp 50-110ms stillness/implosion dip)
 *  3b. climax      : [holdEnd, climaxEnd] (1-3 frame HDR snap via easeOutExpo)
 *  4. sustain      : [holdEnd, sustainEnd] (sustained 3D silhouette payload)
 *  5. aftermath    : [sustainEnd, dur] (0->1 cooling erosion / dissolve tail)
 *
 * @param {number} t - Current effect age in seconds.
 * @param {object} spec - Timing spec { dur, buildupEnd, telegraphEnd, holdStart, holdEnd, climaxEnd, sustainEnd, hdrPeak }.
 * @param {object} [out={}] - Reusable output object.
 * @returns {object} out
 */
export function evaluateFiveBeat(t, spec, out = {}) {
  const s = spec || {};
  const dur = s.dur > 0.02 ? s.dur : 1.0;
  const hdrPeak = s.hdrPeak !== undefined ? s.hdrPeak : 2.6;

  // Target crisp 50-110ms pre-impact hold dip (scaled safely for ultra-short durations)
  const defaultHoldLen = Math.min(0.10, Math.max(0.05, dur * 0.08), dur * 0.22);

  // Instant / already-landed server events ('flash', 'smite', 'hit', instant: true, or holdEnd === 0)
  // fire climax immediately on frame 0 without inserting artificial pre-impact lag.
  const isInstantEvent = !!(
    s.instant === true
    || (s.holdEnd !== undefined && s.holdEnd <= 1e-4)
    || s.kind === 'flash'
    || s.kind === 'smite'
    || s.kind === 'hit'
  );

  let holdEnd;
  let holdStart;
  let telegraphEnd;
  let buildupEnd;

  if (isInstantEvent) {
    buildupEnd = 0;
    telegraphEnd = 0;
    holdStart = 0;
    holdEnd = 0;
  } else if (s.holdEnd !== undefined) {
    holdEnd = Math.max(0, Math.min(dur, s.holdEnd));
    holdStart = s.holdStart !== undefined
      ? Math.max(0, Math.min(holdEnd, s.holdStart))
      : Math.max(0, holdEnd - defaultHoldLen);
    telegraphEnd = s.telegraphEnd !== undefined
      ? Math.max(0, Math.min(holdEnd, s.telegraphEnd))
      : holdStart;
    buildupEnd = s.buildupEnd !== undefined
      ? Math.max(0, Math.min(holdStart, s.buildupEnd))
      : Math.min(holdStart * 0.6, dur * 0.16);
  } else {
    buildupEnd = s.buildupEnd !== undefined ? s.buildupEnd : dur * 0.15;
    telegraphEnd = s.telegraphEnd !== undefined ? s.telegraphEnd : Math.max(buildupEnd, dur * 0.24);
    holdStart = s.holdStart !== undefined ? s.holdStart : telegraphEnd;
    holdEnd = Math.min(dur * 0.55, holdStart + defaultHoldLen);
  }

  // Enforce monotonic ordering across all beat boundaries
  const bEnd = Math.max(0, Math.min(dur, buildupEnd));
  const tEnd = Math.max(bEnd, Math.min(dur, telegraphEnd));
  const hStart = Math.max(0, Math.min(dur, holdStart));
  const hEnd = Math.max(hStart, Math.min(dur, holdEnd));
  const defaultClimaxLen = Math.min(0.11, Math.max(0.045, dur * 0.085));
  const cEnd = s.climaxEnd !== undefined
    ? Math.max(hEnd, Math.min(dur, s.climaxEnd))
    : Math.min(dur * 0.72, hEnd + defaultClimaxLen);
  const sEnd = s.sustainEnd !== undefined
    ? Math.max(cEnd, Math.min(dur, s.sustainEnd))
    : Math.max(cEnd, dur * 0.78);

  const clampedT = t < 0 ? 0 : t > dur ? dur : t;
  const progress = clamp01(clampedT / dur);
  const alive = t >= 0 && t < dur;
  const instantClimax = isInstantEvent || hEnd <= 1e-4;

  // Beat 1: Anticipation / buildup
  let anticipation = 0;
  if (bEnd > 1e-4 && clampedT < hEnd) {
    if (clampedT <= bEnd) {
      anticipation = easeOutQuad(remap(clampedT, 0, bEnd));
    } else if (clampedT < hStart) {
      anticipation = 1.0 - 0.25 * remap(clampedT, bEnd, hStart);
    } else {
      anticipation = 0.75 * (1.0 - smoothstep(hStart, hEnd, clampedT));
    }
  }

  // Beat 2: Telegraph perimeter envelope (clears sharply at impact)
  let telegraph = 0;
  if (hEnd > 1e-4 && clampedT < hEnd) {
    const fadeIn = Math.max(0.02, bEnd * 0.5);
    const rise = clampedT < fadeIn ? smoothstep(0, fadeIn, clampedT) : 1.0;
    const fall = clampedT > tEnd ? (1.0 - smoothstep(tEnd, hEnd, clampedT)) : 1.0;
    telegraph = clamp01(rise * fall);
  }

  // Beat 3a: Pre-impact stillness / implosion dip (0..1 peaking mid-hold)
  let holdDip = 0;
  if (hEnd > hStart + 1e-4 && clampedT >= hStart && clampedT <= hEnd) {
    const uHold = remap(clampedT, hStart, hEnd);
    holdDip = Math.sin(uHold * Math.PI);
  }

  // Beat 3b: Impact climax (instant peak at t = 0 when holdEnd === 0, else crisp 1-3 frame snap)
  let climax = 0;
  if (instantClimax) {
    const icEnd = cEnd > 1e-4 ? cEnd : Math.min(dur, defaultClimaxLen);
    if (t >= 0 && t < dur && clampedT <= icEnd) {
      climax = 1.0 - easeInQuad(remap(clampedT, 0, icEnd));
    }
  } else if (cEnd > hEnd + 1e-4 && clampedT >= hEnd && clampedT <= cEnd) {
    const uC = remap(clampedT, hEnd, cEnd);
    if (uC < 0.30) {
      climax = easeOutExpo(uC / 0.30);
    } else {
      climax = 1.0 - easeInQuad((uC - 0.30) / 0.70);
    }
  } else if (cEnd <= hEnd + 1e-4 && clampedT >= hEnd && clampedT <= hEnd + 0.05) {
    climax = 1.0 - remap(clampedT, hEnd, hEnd + 0.05);
  }

  // Beat 4: Sustained payload silhouette
  let sustain = 0;
  if (clampedT >= hEnd && clampedT < dur) {
    const attack = instantClimax
      ? 1.0
      : (cEnd > hEnd + 1e-4 ? easeOutExpo(remap(clampedT, hEnd, cEnd)) : 1.0);
    const tail = dur > sEnd + 1e-4 ? (1.0 - smoothstep(sEnd, dur, clampedT)) : 1.0;
    sustain = clamp01(attack * tail);
  }

  // Beat 5: Cooling aftermath erosion ramp (0 -> 1)
  let aftermath = 0;
  if (clampedT >= sEnd) {
    aftermath = dur > sEnd + 1e-4 ? smoothstep(sEnd, dur, clampedT) : 1.0;
  }

  // Determine canonical active beat label
  let beat;
  if (t >= dur) {
    beat = 'done';
  } else if (clampedT < bEnd) {
    beat = 'anticipation';
  } else if (clampedT < hStart) {
    beat = 'telegraph';
  } else if (clampedT < hEnd) {
    beat = 'hold';
  } else if (clampedT < cEnd) {
    beat = 'climax';
  } else if (clampedT < sEnd) {
    beat = 'sustain';
  } else {
    beat = 'aftermath';
  }

  // Analytical HDR luminance multiplier (dips during hold, spikes during climax, cools in aftermath)
  let hdrMul = 1.0;
  if (clampedT < hStart) {
    hdrMul = lerp(0.85, 1.25, anticipation);
  } else if (clampedT < hEnd) {
    hdrMul = lerp(1.15, 0.32, holdDip);
  } else if (clampedT < cEnd) {
    hdrMul = lerp(1.30, hdrPeak, climax);
  } else if (clampedT < sEnd) {
    hdrMul = lerp(1.35, 1.15, remap(clampedT, cEnd, sEnd));
  } else {
    hdrMul = lerp(1.15, 0.55, aftermath);
  }

  out.beat = beat;
  out.progress = progress;
  out.anticipation = anticipation;
  out.telegraph = telegraph;
  out.holdDip = holdDip;
  out.climax = climax;
  out.sustain = sustain;
  out.aftermath = aftermath;
  out.hdrMul = hdrMul;
  out.alive = alive;
  return out;
}
