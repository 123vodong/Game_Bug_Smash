// server/game/perf.js — lightweight server load meter (no dependencies).
//   noteTick(ms)      called by a room's simulation loop with the duration of one tick
//   perfSnapshot()    { cpu, tickAvg, tickMax, el } over the last ~3 s:
//                     cpu = % of ONE core this process used, tickAvg / tickMax = ms per game tick,
//                     el = event-loop delay p95 in ms (how late timers/messages run).
// The snapshot rides on the existing `time` reply (TeamRoom) so every client shows it in the PerfHud, and
// GET /api/perf (server/index.js) returns it for anyone with a browser. A host that throttles CPU (for
// example a 0.1 vCPU free instance) shows up as cpu near its cap and a growing tickMax / el.
import { monitorEventLoopDelay } from 'node:perf_hooks';

const WINDOW_MS = 3000;
const loop = monitorEventLoopDelay({ resolution: 10 });
loop.enable();

let snap = { cpu: 0, tickAvg: 0, tickMax: 0, el: 0 };
let tickSum = 0, tickN = 0, tickMax = 0;
let lastCpu = process.cpuUsage();
let lastAt = Date.now();

export function noteTick(ms) {
  tickSum += ms; tickN++;
  if (ms > tickMax) tickMax = ms;
}

setInterval(() => {
  const now = Date.now();
  const used = process.cpuUsage(lastCpu); // delta since the last sample
  const wallMs = Math.max(1, now - lastAt);
  snap = {
    cpu: Math.round(((used.user + used.system) / 1000 / wallMs) * 100),
    tickAvg: tickN ? Math.round((tickSum / tickN) * 10) / 10 : 0,
    tickMax: Math.round(tickMax * 10) / 10,
    el: Math.max(0, Math.round((loop.percentile(95) / 1e6 - 10) * 10) / 10), // minus the 10 ms sampling resolution floor
  };
  lastCpu = process.cpuUsage(); lastAt = now;
  tickSum = 0; tickN = 0; tickMax = 0; loop.reset();
}, WINDOW_MS).unref();

export const perfSnapshot = () => snap;
