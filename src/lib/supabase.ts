import { createClient } from '@supabase/supabase-js';
import { env } from './env';

/**
 * Auth only. The browser never reads the database: RLS is on with no public
 * policies, so every read and write goes through raya-api.
 */
export const supabase = createClient(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: false,
  },
});
