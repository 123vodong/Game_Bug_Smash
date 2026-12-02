// One command for local and CI verification: node tools/check.mjs [--changed]
//   syntax: node --check on tracked .js/.mjs files (--changed = only files that differ from HEAD)
//   smoke:  every server/tests/*.mjs
// Author: Duke Nguyen
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';

const changedOnly = process.argv.includes('--changed');
const git = (...a) => execFileSync('git', a, { encoding: 'utf8' }).split('\n').filter(Boolean);
const skip = /(^|\/)(vendor|node_modules)\/|^assets\//;
let files = changedOnly ? [...git('diff', '--name-only', 'HEAD'), ...git('ls-files', '--others', '--exclude-standard')] : git('ls-files', '*.js', '*.mjs');
files = [...new Set(files)].filter((f) => /\.m?js$/.test(f) && !skip.test(f) && fs.existsSync(f));

let bad = 0;
for (const f of files) {
  const r = spawnSync(process.execPath, ['--check', f], { encoding: 'utf8' });
  if (r.status !== 0) { bad++; console.error(`SYNTAX FAIL ${f}\n${r.stderr.split('\n').slice(0, 4).join('\n')}`); }
}
console.log(`syntax: ${files.length - bad}/${files.length} ok`);

for (const t of fs.readdirSync('server/tests').filter((f) => f.endsWith('.mjs'))) {
  const r = spawnSync(process.execPath, [`server/tests/${t}`], { encoding: 'utf8' });
  const last = (r.stdout + r.stderr).trim().split('\n').pop();
  console.log(`${r.status === 0 ? 'ok  ' : 'FAIL'} ${t}: ${last}`);
  if (r.status !== 0) bad++;
}
process.exit(bad ? 1 : 0);
