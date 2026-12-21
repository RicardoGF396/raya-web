import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Every path the hooks call has to be one the API actually serves.
 *
 * This exists because a test that asserts the path the code sends cannot catch a wrong path: it
 * agrees with whatever the code does. `VITE_API_URL` already ends in /api/v1, so a hook that writes
 * the prefix again produces /api/v1/api/v1/… and 404s — which is exactly what shipped, with a green
 * suite. The generated types are the API's own list of paths, so they are what to check against.
 */

const FEATURES = join(import.meta.dirname, '..', 'src', 'features');
const API_TYPES = join(import.meta.dirname, '..', 'src', 'types', 'api.ts');

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    return entry.name.endsWith('.ts') || entry.name.endsWith('.tsx') ? [path] : [];
  });
}

/// The literal passed to apiFetch, with template holes turned into the {id} the document uses.
function calledPaths(): Array<{ file: string; path: string }> {
  const found: Array<{ file: string; path: string }> = [];

  for (const file of sourceFiles(FEATURES)) {
    const source = readFileSync(file, 'utf8');
    for (const match of source.matchAll(/apiFetch(?:<[^>]*>)?\(\s*[`'"]([^`'"]+)[`'"]/g)) {
      const raw = match[1]!;
      const path = raw
        .replace(/\$\{[^}]*\}/g, '{id}')
        .split('?')[0]!;
      found.push({ file: file.slice(file.indexOf('src')), path });
    }
  }
  return found;
}

describe('API paths', () => {
  const types = readFileSync(API_TYPES, 'utf8');
  const called = calledPaths();

  it('finds the calls to check', () => {
    expect(called.length).toBeGreaterThan(10);
  });

  it.each(called)('$path is served by the API ($file)', ({ path }) => {
    // The base URL carries the prefix, so the hook writes what follows it.
    expect(types).toContain(`"/api/v1${path}"`);
  });

  it('never writes the prefix the base URL already carries', () => {
    const doubled = called.filter((call) => call.path.startsWith('/api/'));
    expect(doubled).toEqual([]);
  });
});
