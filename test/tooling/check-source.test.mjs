import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const checker = fileURLToPath(new URL('../../scripts/check-source.mjs', import.meta.url));

function fixture(t) {
  const root = mkdtempSync(path.join(tmpdir(), 'gold-drop-quality-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const git = spawnSync('git', ['init', '--quiet', root], { encoding: 'utf8' });
  assert.equal(git.status, 0, git.stderr);
  return root;
}

function run(root) {
  return spawnSync(process.execPath, [checker, root], { encoding: 'utf8', timeout: 60_000 });
}

function write(root, file, contents) {
  mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
  writeFileSync(path.join(root, file), contents);
}

test('checks nested and space-containing paths without executing modules', (t) => {
  const root = fixture(t);
  write(root, 'package.json', '{"type":"module"}');
  write(root, 'nested folder/module.mjs', 'throw new Error("must never execute");');
  write(root, 'legacy.cjs', 'module.exports = 42;');
  write(root, 'plain.js', 'export const valid = true;');
  const result = run(root);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /Checked 4 .*0 failure/);
});

test('reports JavaScript and JSON failures together with a nonzero exit', (t) => {
  const root = fixture(t);
  write(root, 'broken.mjs', 'export const = ;');
  write(root, 'broken.json', '{bad json');
  const result = run(root);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /broken.mjs/);
  assert.match(result.stderr, /broken.json/);
  assert.match(result.stdout, /2 failure/);
});

test('does not scan ignored runtime data, dependencies, or unsupported files', (t) => {
  const root = fixture(t);
  write(root, '.gitignore', 'node_modules/\ndata/\n.env*\n');
  write(root, 'node_modules/broken.js', 'const = ;');
  write(root, 'data/private.json', '{secret invalid json');
  write(root, '.env.local', 'SECRET=example');
  write(root, 'not-supported.ts', 'not parsed by this checker');
  const result = run(root);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /Checked 0/);
});

test('checks tracked files even when a later ignore rule matches them', (t) => {
  const root = fixture(t);
  write(root, 'tracked.json', '{invalid');
  const git = spawnSync('git', ['add', 'tracked.json'], { cwd: root, encoding: 'utf8' });
  assert.equal(git.status, 0, git.stderr);
  write(root, '.gitignore', '*.json\n');
  const result = run(root);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /tracked.json/);
});

test('fails clearly outside a Git repository', (t) => {
  const root = fixture(t);
  rmSync(path.join(root, '.git'), { recursive: true, force: true });
  const result = run(root);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Cannot list repository files/);
});
