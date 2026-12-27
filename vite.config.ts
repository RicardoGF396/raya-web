import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath, URL } from 'node:url';

/**
 * `vite --mode staging` layers .env.staging over .env, and .env is production: a line missing from
 * the staging file would quietly sign in against the real Supabase. Refuse to start instead.
 */
function assertStagingFile(mode: string) {
  if (mode !== 'staging') return;
  const path = '.env.staging';
  if (!existsSync(path))
    throw new Error(`${path} does not exist. Copy ${path}.example and fill it in.`);
  // KEY=value lines that hold something; Vite parses the file properly, this only checks for them.
  const present = new Set(
    readFileSync(path, 'utf8')
      .split('\n')
      .map((line) => /^\s*([A-Z0-9_]+)\s*=\s*\S/.exec(line)?.[1])
      .filter(Boolean),
  );
  const missing = ['VITE_API_URL', 'VITE_SUPABASE_URL', 'VITE_SUPABASE_PUBLISHABLE_KEY'].filter(
    (key) => !present.has(key),
  );
  if (missing.length > 0) {
    throw new Error(
      `${path} is missing ${missing.join(', ')}; .env (production) would fill them in.`,
    );
  }
}

export default defineConfig(({ mode }) => {
  assertStagingFile(mode);
  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
      // One copy of each, whoever imports it. Base UI keeps its menus' state in React context, so
      // a second copy reached through rgf-ds breaks the row menu ("Base UI error #36").
      dedupe: ['react', 'react-dom', '@base-ui/react'],
    },
    server: { port: 5173 },
    test: {
      environment: 'jsdom',
      // Normis works in central Mexico, where a date-only string parsed as UTC lands on the day
      // before. Pinned here, before any worker starts, so CI (which runs in UTC) tests the same thing.
      env: { TZ: 'America/Mexico_City' },
      globals: true,
      setupFiles: ['./tests/setup.ts'],
      include: ['tests/**/*.test.{ts,tsx}', 'src/**/*.test.{ts,tsx}'],
      exclude: ['e2e/**', 'node_modules/**'],
      // Run rgf-ds through Vite, so the dedupe above applies to its imports in tests too.
      server: { deps: { inline: ['rgf-ds'] } },
    },
  };
});
