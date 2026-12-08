import { extname } from 'node:path';

// Single source for "how to syntax-check one file": used by tools/check.mjs and by the post-edit hook.
// Add one entry per language the project uses ({file} is replaced). Entries run from the repo root.
export const SYNTAX = {
  '.js': [process.execPath, '--check', '{file}'],
  '.mjs': [process.execPath, '--check', '{file}'],
  // '.py': ['python', '-m', 'py_compile', '{file}'],
  // '.go': ['gofmt', '-e', '{file}'],
  // '.json': [process.execPath, '-e', 'JSON.parse(require("fs").readFileSync(process.argv[1],"utf8"))', '{file}'],
};
export const SKIP = /(^|\/)(vendor|node_modules|dist|build)\//;
export const ext = (f) => extname(f); // '' for Makefile, Dockerfile and other extension-less files
