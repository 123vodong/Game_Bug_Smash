// tools/bump-version.mjs — SemVer patch/minor bumper keeping shared/version.js, package.json, and server/package.json in sync.
// Usage: node tools/bump-version.mjs [patch|minor]   (default: patch; keeps 0.x.y during development)
// Author: Duke Nguyen (duc.nguyen@onethesis.com)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const VERSION_JS = path.join(ROOT, 'shared', 'version.js');
const ROOT_PKG = path.join(ROOT, 'package.json');
const SERVER_PKG = path.join(ROOT, 'server', 'package.json');

const mode = (process.argv[2] || 'patch').trim().toLowerCase();
if (mode !== 'patch' && mode !== 'minor') {
  console.error(`Usage: node tools/bump-version.mjs [patch|minor] (got "${mode}")`);
  process.exit(1);
}

const src = fs.readFileSync(VERSION_JS, 'utf8');
const match = src.match(/GAME_VERSION\s*=\s*'(\d+)\.(\d+)\.(\d+)'/);
if (!match) {
  console.error('Could not parse GAME_VERSION in shared/version.js');
  process.exit(1);
}

const major = Number(match[1]);
let minor = Number(match[2]);
let patch = Number(match[3]);
if (mode === 'minor') {
  minor += 1;
  patch = 0;
} else {
  patch += 1;
}

const prev = `${match[1]}.${match[2]}.${match[3]}`;
const next = `${major}.${minor}.${patch}`;

const nextSrc = src.replace(
  /GAME_VERSION\s*=\s*'\d+\.\d+\.\d+'/,
  `GAME_VERSION = '${next}'`,
);
fs.writeFileSync(VERSION_JS, nextSrc, 'utf8');

for (const pkgPath of [ROOT_PKG, SERVER_PKG]) {
  if (!fs.existsSync(pkgPath)) continue;
  const raw = fs.readFileSync(pkgPath, 'utf8');
  const updated = raw.replace(
    /("version"\s*:\s*")\d+\.\d+\.\d+(")/,
    `$1${next}$2`,
  );
  fs.writeFileSync(pkgPath, updated, 'utf8');
}

console.log(`Version bumped: ${prev} -> ${next}`);
