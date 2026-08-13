import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const URL = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

/**
 * Supabase client. `null` when the env vars are not set — sessionStore
 * falls back to local-only mock mode in that case.
 */
export const supabase: SupabaseClient | null =
  URL && KEY
    ? createClient(URL, KEY, {
        realtime: { params: { eventsPerSecond: 30 } },
        auth: { persistSession: false },
      })
    : null;

export const SUPABASE_CONFIGURED = supabase !== null;

if (!supabase && typeof window !== 'undefined') {
  // eslint-disable-next-line no-console
  console.warn(
    '[cheer] VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY not set — running in local-only mock mode'
  );
}
