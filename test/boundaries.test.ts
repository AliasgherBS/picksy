/**
 * §12.1 module boundaries, enforced. Written early, not last.
 *
 * These are grep-level rules over import statements, which is the right size
 * of tool: the point is to fail loudly the moment a browser bundle starts
 * pulling in Redis, not to model the module graph.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');

function walk(dir: string): string[] {
  let out: string[] = [];
  let entries: string[];
  try {
    entries = readdirSync(path.join(ROOT, dir));
  } catch {
    return out;
  }
  for (const entry of entries) {
    const rel = path.posix.join(dir, entry);
    if (statSync(path.join(ROOT, rel)).isDirectory()) out = out.concat(walk(rel));
    else if (/\.(ts|tsx)$/.test(entry)) out.push(rel);
  }
  return out;
}

/** Every module specifier imported by a file, with its type-only flag. */
function imports(rel: string): { from: string; typeOnly: boolean }[] {
  const source = readFileSync(path.join(ROOT, rel), 'utf8');
  const found: { from: string; typeOnly: boolean }[] = [];
  const re = /import\s+(type\s+)?([^;]*?)\s*from\s*['"]([^'"]+)['"]/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(source)) !== null) {
    const typeOnly = Boolean(match[1]) || /^\{\s*type\s/.test(match[2] ?? '');
    found.push({ from: match[3]!, typeOnly });
  }
  for (const bare of source.matchAll(/import\s+['"]([^'"]+)['"]/g)) {
    found.push({ from: bare[1]!, typeOnly: false });
  }
  return found;
}

/** Resolve an import specifier to a repo-relative path, or null if external. */
function resolveLocal(rel: string, spec: string): string | null {
  if (spec.startsWith('@/')) return spec.slice(2);
  if (spec.startsWith('.')) {
    return path.posix.normalize(path.posix.join(path.posix.dirname(rel), spec));
  }
  return null;
}

const BROWSER_DIRS = ['components', 'lib/client'];
/** The only `lib/` modules a browser file may import for their values. */
const BROWSER_SAFE_LIB = [
  'lib/language',
  'lib/ids',
  'lib/limits',
  // Pure string work over an id, so the share sheet builds the same link
  // the server does (DECISIONS.md D50).
  'lib/slug',
];

test('components/ and lib/client/ never import server-only lib modules', () => {
  const offenders: string[] = [];
  for (const dir of BROWSER_DIRS) {
    for (const file of walk(dir)) {
      for (const imported of imports(file)) {
        const local = resolveLocal(file, imported.from);
        if (local === null) continue;
        const withoutExt = local.replace(/\.(ts|tsx)$/, '');
        if (!withoutExt.startsWith('lib/')) continue;
        if (withoutExt.startsWith('lib/client/')) continue;
        if (BROWSER_SAFE_LIB.includes(withoutExt)) continue;
        // A type-only import of lib/types is explicitly allowed by §12.1.
        if (withoutExt === 'lib/types' && imported.typeOnly) continue;
        offenders.push(`${file} imports ${imported.from}`);
      }
    }
  }
  assert.deepEqual(offenders, [], `§12.1 violated:\n${offenders.join('\n')}`);
});

test('lib/redis.ts is the only file that constructs a Redis client', () => {
  const offenders: string[] = [];
  for (const dir of ['app', 'components', 'lib', 'scripts']) {
    for (const file of walk(dir)) {
      if (file === 'lib/redis.ts') continue;
      if (imports(file).some((i) => i.from.startsWith('@upstash/redis'))) {
        offenders.push(file);
      }
    }
  }
  assert.deepEqual(offenders, [], `§12.1 violated: ${offenders.join(', ')}`);
});

test('lib/model.ts is the only file that imports the AI SDK', () => {
  const offenders: string[] = [];
  for (const dir of ['app', 'components', 'lib', 'scripts']) {
    for (const file of walk(dir)) {
      if (file === 'lib/model.ts') continue;
      if (
        imports(file).some(
          (i) => i.from === 'ai' || i.from.startsWith('@ai-sdk/'),
        )
      ) {
        offenders.push(file);
      }
    }
  }
  assert.deepEqual(offenders, [], `§12.1 violated: ${offenders.join(', ')}`);
});

test('nothing in the codebase uses dangerouslySetInnerHTML (§10.4)', () => {
  const offenders: string[] = [];
  for (const dir of ['app', 'components', 'lib']) {
    for (const file of walk(dir)) {
      if (readFileSync(path.join(ROOT, file), 'utf8').includes('dangerouslySetInnerHTML')) {
        offenders.push(file);
      }
    }
  }
  assert.deepEqual(offenders, [], `§10.4 violated: ${offenders.join(', ')}`);
});

test('lib/env.ts is the only module that reads process.env', () => {
  const offenders: string[] = [];
  for (const dir of ['app', 'components', 'lib']) {
    for (const file of walk(dir)) {
      if (file === 'lib/env.ts') continue;
      if (/process\.env\./.test(readFileSync(path.join(ROOT, file), 'utf8'))) {
        offenders.push(file);
      }
    }
  }
  assert.deepEqual(offenders, [], `§13.4 violated: ${offenders.join(', ')}`);
});
