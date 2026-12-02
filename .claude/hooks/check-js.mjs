// PostToolUse hook (Edit|Write): run `node --check` on the edited .js/.mjs file; exit 2 feeds the error back to Claude.
// Author: Duke Nguyen
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';

let raw = '';
process.stdin.on('data', (d) => { raw += d; });
process.stdin.on('end', () => {
  let file = '';
  try { file = JSON.parse(raw).tool_input?.file_path || ''; } catch (_) { process.exit(0); }
  if (!/\.m?js$/.test(file) || /[\\/](vendor|node_modules)[\\/]/.test(file) || !fs.existsSync(file)) process.exit(0);
  const r = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
  if (r.status === 0) process.exit(0);
  console.error(`node --check failed for ${file}:\n${(r.stderr || '').split('\n').slice(0, 8).join('\n')}`);
  process.exit(2);
});
