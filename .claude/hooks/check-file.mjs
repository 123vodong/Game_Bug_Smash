// PostToolUse hook (Edit|Write|MultiEdit): syntax-check the edited file with the rules in tools/syntax.mjs.
// Exit 2 feeds the error back to Claude (PostToolUse cannot block, but stderr of exit 2 is shown to the model).
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const root = process.env.CLAUDE_PROJECT_DIR || process.cwd();
let raw = '';
process.stdin.on('data', (d) => { raw += d; });
process.stdin.on('end', async () => {
  let file = '';
  try { file = JSON.parse(raw).tool_input?.file_path || ''; } catch (_) { process.exit(0); }
  const mod = await import(pathToFileURL(path.join(root, 'tools', 'syntax.mjs')).href).catch(() => null);
  if (!mod) process.exit(0); // project has no syntax table yet: stay silent
  const rule = mod.SYNTAX[mod.ext(file)];
  if (!rule || mod.SKIP.test(file.split('\\').join('/')) || !fs.existsSync(file)) process.exit(0);
  const [cmd, ...args] = rule.map((a) => a.replace('{file}', file));
  const r = spawnSync(cmd, args, { encoding: 'utf8', cwd: root });
  if (r.status === 0) process.exit(0);
  console.error(`syntax check failed for ${file}:\n${(r.stderr || r.stdout || '').split('\n').slice(0, 8).join('\n')}`);
  process.exit(2);
});
