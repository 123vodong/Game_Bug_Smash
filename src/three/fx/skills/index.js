// Per-skill VFX registry: champion id -> slot (q/w/e/r) -> { cast(k,m), land(k,m,x,y), fl? }, plus summoner spells (D/F).
// The router consults this first: cast() runs at message time (return true to replace the generic effect), land() runs at impact
// (circle/area/proj end). Generic kind mapping (true radius/range telegraphs) always remains the fallback + fairness baseline.
import pixel from './pixel.js'; import stack from './stack.js'; import ops from './ops.js'; import tester from './tester.js'; import zero from './zero.js'; import model from './model.js';
import guard from './guard.js'; import cleaner from './cleaner.js'; import courier from './courier.js'; import embedded from './embedded.js'; import dev from './dev.js'; import appdev from './appdev.js';
import sprint from './sprint.js'; import cache from './cache.js'; import hr from './hr.js'; import lint from './lint.js'; import barista from './barista.js'; import oncall from './oncall.js';
import lex from './lex.js'; import closer from './closer.js'; import growth from './growth.js'; import wire from './wire.js'; import indie from './indie.js'; import mod from './mod.js'; import ledger from './ledger.js'; import roadmap from './roadmap.js'; import recruiter from './recruiter.js'; import arch from './arch.js'; import cloudy from './cloudy.js'; import router from './router.js'; import em from './em.js'; import cabler from './cabler.js'; import viral from './viral.js'; import clip from './clip.js'; import ticket from './ticket.js'; import aide from './aide.js';
import spells from './spells.js';
export { createKit } from './kit.js';
export const REGISTRY = { pixel, stack, ops, tester, zero, model, guard, cleaner, courier, embedded, dev, appdev, sprint, cache, hr, lint, barista, oncall, lex, closer, growth, wire, indie, mod, ledger, roadmap, recruiter, arch, cloudy, router, em, cabler, viral, clip, ticket, aide };
export const resolveSkill = (champ, slot) => { const c = REGISTRY[champ]; return (c && c[slot]) || null; };
export const resolveSpell = (id) => spells[id] || null;
