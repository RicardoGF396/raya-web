import { z } from 'zod';

const schema = z.object({
  VITE_API_URL: z.string().url().default('http://localhost:3000/api/v1'),
  VITE_SUPABASE_URL: z.string().url(),
  /// Publishable key (sb_publishable_...). Safe in the browser: RLS is on with no public policies.
  VITE_SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
});

export type Env = z.infer<typeof schema>;

const parsed = schema.safeParse(import.meta.env);

/**
 * One line per missing or malformed variable. Empty means the app can start.
 * `main.tsx` checks this before loading anything that needs the configuration,
 * so a half-configured deployment shows what is missing instead of a blank page.
 */
export const envIssues: string[] = parsed.success
  ? []
  : parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`);

/** Only read after `envIssues` is empty; nothing that needs it loads otherwise. */
export const env = (parsed.success ? parsed.data : {}) as Env;
