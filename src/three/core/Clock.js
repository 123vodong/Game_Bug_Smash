// Frame clock, visual hitstop helper, and server-time sync (breakdown 3.1). Pure, no DOM/three.
// Author: Duke Nguyen (duc.nguyen@onethesis.com)
//
// FrameClock: dt in ms, clamped to <= 50 ms (0.05 s) so a background tab or slow software renderer
// cannot explode spring physics, particles, or local simulation.
export const MAX_DT_MS = 50;
export const MAX_DT_SEC = 0.05;
export const MAX_HITSTOP_MS = 85;

export function clampDtMs(rawMs, maxMs = MAX_DT_MS) {
  const cap = Math.min(MAX_DT_MS, Math.max(1, Number(maxMs) || MAX_DT_MS));
  const v = Number(rawMs);
  if (!Number.isFinite(v) || v <= 0) return 0;
  return Math.min(cap, v);
}

export function clampDtSec(rawSec, maxSec = MAX_DT_SEC) {
  const cap = Math.min(MAX_DT_SEC, Math.max(0.001, Number(maxSec) || MAX_DT_SEC));
  const v = Number(rawSec);
  if (!Number.isFinite(v) || v <= 0) return 0;
  return Math.min(cap, v);
}

export class FrameClock {
  constructor({ maxDtMs = MAX_DT_MS, fixedDtMs = 0, reducedMotion = false } = {}) {
    this.maxDtMs = Math.min(MAX_DT_MS, Math.max(1, Number(maxDtMs) || MAX_DT_MS));
    this.fixedDtMs = Math.max(0, Number(fixedDtMs) || 0);
    this.last = 0;
    this.t = 0;
    this.frames = 0;
    this.reducedMotion = !!reducedMotion;
    this.hitstopMs = 0;
    this.dtMs = 0;
    this.dtSec = 0;
    this.vfxDtMs = 0;
    this.vfxDt = 0;
    this.vfxScale = 1;
  }

  get hitstopActive() {
    return !this.reducedMotion && this.hitstopMs > 0;
  }

  setReducedMotion(flag) {
    this.reducedMotion = !!flag;
    if (this.reducedMotion) {
      this.hitstopMs = 0;
      this.vfxScale = 1;
    }
  }

  // Trigger a client-only visual freeze accent (clamped <= 85 ms).
  // Affects only vfxDt / vfxDtMs / vfxScale; never stalls clock.t or simulation/network timestamps.
  triggerHitstop(ms = 45) {
    if (this.reducedMotion) return 0;
    const raw = Number(ms);
    if (!Number.isFinite(raw) || raw <= 0) return 0;
    const clamped = Math.min(MAX_HITSTOP_MS, raw);
    if (clamped > this.hitstopMs) this.hitstopMs = clamped;
    this.vfxScale = this.hitstopMs > 0 ? 0 : 1;
    return this.hitstopMs;
  }

  clearHitstop() {
    this.hitstopMs = 0;
    this.vfxScale = 1;
  }

  // Advance visual hitstop against an incoming frame delta (ms) and return safe visual dt in seconds (<= 0.05 s).
  consumeVfxDt(dtMs) {
    const stepMs = clampDtMs(dtMs, this.maxDtMs);
    this.dtMs = stepMs;
    this.dtSec = stepMs * 0.001;
    if (this.reducedMotion) {
      this.hitstopMs = 0;
      this.vfxDtMs = stepMs;
      this.vfxDt = this.dtSec;
      this.vfxScale = 1;
      return this.vfxDt;
    }
    if (this.hitstopMs > 0) {
      if (stepMs >= this.hitstopMs) {
        const remMs = stepMs - this.hitstopMs;
        this.hitstopMs = 0;
        this.vfxDtMs = remMs;
        this.vfxScale = stepMs > 0 ? remMs / stepMs : 1;
      } else {
        this.hitstopMs -= stepMs;
        this.vfxDtMs = 0;
        this.vfxScale = 0;
      }
    } else {
      this.vfxDtMs = stepMs;
      this.vfxScale = 1;
    }
    this.vfxDt = this.vfxDtMs * 0.001;
    return this.vfxDt;
  }

  // tick(nowMs) -> dtMs (first call returns 0). fixedDtMs>0 (screenshot harness) forces a virtual step.
  tick(nowMs) {
    const raw = this.last ? nowMs - this.last : 0;
    this.last = nowMs;
    const dt = this.fixedDtMs > 0 ? this.fixedDtMs : clampDtMs(raw, this.maxDtMs);
    this.t += dt;
    this.frames++;
    this.consumeVfxDt(dt);
    return dt;
  }
}

// ServerClock: smallest-RTT offset, same algorithm as the TeamModeScene 'time' handler.
export class ServerClock {
  constructor() { this.offset = 0; this.bestRtt = Infinity; this.lastRtt = null; this.set = false; }
  // sample(msg{t,serverNow}) with msg.t = our Date.now() at send time
  sample(m, now = Date.now()) {
    if (!m || !Number.isFinite(m.serverNow) || !Number.isFinite(m.t)) return false;
    const rtt = now - m.t; if (rtt < 0 || rtt > 30000) return false;
    this.lastRtt = rtt;
    if (typeof window !== 'undefined' && window.__bsPerf) { window.__bsPerf.setPing(rtt); if (m.load) window.__bsPerf.setServerLoad?.(m.load); }
    if (rtt < this.bestRtt) { this.bestRtt = rtt; this.offset = m.serverNow + rtt / 2 - now; this.set = true; return true; }
    return false;
  }
  now() { return Date.now() + this.offset; }
}
