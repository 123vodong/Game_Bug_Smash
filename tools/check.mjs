// One verification command for local runs and CI: node tools/check.mjs [--changed]
// Edit SMOKE below for the project; syntax rules live in tools/syntax.mjs. Keep the whole run under about 60 s.
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { SYNTAX, SKIP, ext } from './syntax.mjs';

// whole-project smoke commands, run after the syntax sweep (empty = none)
const SMOKE = [
  'node server/tests/cc_smoke.mjs',
  'node server/tests/kits_smoke.mjs',
  'node server/tests/ux_audio_features.mjs',
  'node server/tests/shop_smartbuy_smoke.mjs',
  'node server/tests/icons_smoke.mjs',
  'node server/tests/objectives_ai_smoke.mjs',
  'node server/tests/progression_draft_smoke.mjs',
  'node server/tests/renderer_touch_smoke.mjs',
  'node server/tests/nav_passability_smoke.mjs',
  'node server/tests/vfx_overhaul_smoke.mjs',
  'node server/tests/endgame_practice_smoke.mjs',
  'node server/tests/content_solo_smoke.mjs',
];

const changedOnly = process.argv.includes('--changed');
const git = (...a) => execFileSync('git', a, { encoding: 'utf8' }).split('\n').filter(Boolean);
const hasHead = spawnSync('git', ['rev-parse', '--verify', 'HEAD']).status === 0; // a brand-new repo has no HEAD yet
const base = hasHead ? ['diff', '--name-only', 'HEAD'] : ['diff', '--name-only', '--cached'];
let files = changedOnly ? [...git(...base), ...git('ls-files', '--others', '--exclude-standard')] : git('ls-files');
files = [...new Set(files)].filter((f) => SYNTAX[ext(f)] && !SKIP.test(f) && fs.existsSync(f));

let bad = 0;
for (const f of files) {
  const [cmd, ...args] = SYNTAX[ext(f)].map((a) => a.replace('{file}', f));
  const r = spawnSync(cmd, args, { encoding: 'utf8' });
  if (r.status !== 0) { bad++; console.error(`SYNTAX FAIL ${f}\n${(r.stderr || r.stdout).split('\n').slice(0, 4).join('\n')}`); }
}
console.log(`syntax: ${files.length - bad}/${files.length} ok`);
for (const c of SMOKE) {
  const r = spawnSync(c, { shell: true, encoding: 'utf8' });
  console.log(`${r.status === 0 ? 'ok  ' : 'FAIL'} ${c}: ${((r.stdout || '') + (r.stderr || '')).trim().split('\n').pop()}`);
  if (r.status !== 0) bad++;
}
process.exit(bad ? 1 : 0);
