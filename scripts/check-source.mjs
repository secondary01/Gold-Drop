import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

// Check only Git-visible files, so local credentials/runtime data stay untouched.
export function listSourceFiles(root) {
  const result = spawnSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '-z'], {
    cwd: root, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024,
  });
  if (result.error || result.status !== 0) {
    throw new Error(`Cannot list repository files: ${result.error?.message || result.stderr.trim()}`);
  }
  return [...new Set(result.stdout.split('\0').filter(Boolean))].sort();
}

export function checkFiles(root, files) {
  let checked = 0;
  const failures = [];
  for (const file of files) {
    const extension = path.extname(file);
    if (!['.js', '.mjs', '.cjs', '.json'].includes(extension)) continue;
    const absolute = path.resolve(root, file);
    if (extension === '.json') {
      // JSON reads are handled by the asynchronous entry point below.
      continue;
    }
    checked += 1;
    const result = spawnSync(process.execPath, ['--check', absolute], {
      cwd: root, encoding: 'utf8', timeout: 30_000, maxBuffer: 1024 * 1024,
    });
    if (result.error || result.status !== 0) {
      failures.push(`${file}: ${result.error?.message || result.stderr.trim() || `exit ${result.status}`}`);
    }
  }
  return { checked, failures };
}

export async function checkRepository(root) {
  const files = listSourceFiles(root);
  const result = checkFiles(root, files);
  for (const file of files.filter((name) => path.extname(name) === '.json')) {
    result.checked += 1;
    try {
      JSON.parse(await readFile(path.join(root, file), 'utf8'));
    } catch (error) {
      result.failures.push(`${file}: ${error.message}`);
    }
  }
  return result;
}

const invokedPath = process.argv[1] && path.resolve(process.argv[1]);
if (invokedPath === fileURLToPath(import.meta.url)) {
  try {
    if (process.argv.length > 3) throw new Error('Usage: node scripts/check-source.mjs [repository-root]');
    const root = path.resolve(process.argv[2] || fileURLToPath(new URL('../', import.meta.url)));
    const { checked, failures } = await checkRepository(root);
    for (const failure of failures) console.error(failure);
    console.log(`Checked ${checked} JavaScript/JSON files; ${failures.length} failure(s).`);
    process.exitCode = failures.length ? 1 : 0;
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
