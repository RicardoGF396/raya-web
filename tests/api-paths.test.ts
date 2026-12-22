import { describe, expect, it } from 'vitest';

/**
 * Every path the hooks call has to be one the API actually serves.
 *
 * This exists because a test that asserts the path the code sends cannot catch a wrong path: it
 * agrees with whatever the code does. `VITE_API_URL` already ends in /api/v1, so a hook that writes
 * the prefix again produces /api/v1/api/v1/… and 404s — which is exactly what shipped, with a green
 * suite. The generated types are the API's own list of paths, so they are what to check against.
 *
 * The sources are read through Vite's own glob rather than node:fs, so the test compiles with the
 * browser type set the rest of the app uses.
 */

const sources = import.meta.glob('../src/features/**/*.{ts,tsx}', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

const apiTypes = Object.values(
  import.meta.glob('../src/types/api.ts', {
    query: '?raw',
    import: 'default',
    eager: true,
  }) as Record<string, string>,
).join('');

/// The literal passed to apiFetch or apiDownload, with template holes turned into {id}.
function calledPaths(): Array<{ file: string; path: string }> {
  const found: Array<{ file: string; path: string }> = [];

  for (const [file, source] of Object.entries(sources)) {
    for (const match of source.matchAll(/api(?:Fetch|Download)(?:<[^>]*>)?\(\s*[`'"]([^`'"]+)[`'"]/g)) {
      const path = match[1]!.replace(/\$\{[^}]*\}/g, '{id}').split('?')[0]!;
      found.push({ file: file.replace('../', ''), path });
    }
  }
  return found;
}

describe('API paths', () => {
  const called = calledPaths();

  it('finds the calls to check', () => {
    expect(called.length).toBeGreaterThan(10);
  });

  it.each(called)('$path is served by the API ($file)', ({ path }) => {
    // The base URL carries the prefix, so the hook writes what follows it. A hole matches any
    // parameter the document names ({id}, {type}, …).
    const escaped = `"/api/v1${path}"`.replace(/[.*+?^$()|[\]\\]/g, '\\$&');
    expect(apiTypes).toMatch(new RegExp(escaped.replace(/\{id\}/g, '\\{[A-Za-z]+\\}')));
  });

  it('never writes the prefix the base URL already carries', () => {
    expect(called.filter((call) => call.path.startsWith('/api/'))).toEqual([]);
  });
});
