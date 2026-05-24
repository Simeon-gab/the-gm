/**
 * Service-role Supabase client. BYPASSES RLS.
 *
 * Use ONLY in:
 *   - src/inngest/functions/*
 *   - src/app/api/webhooks/*
 *   - src/scripts/*
 *
 * Never import this in:
 *   - Client components
 *   - Server Components that render user-facing data
 *
 * If you find yourself importing this somewhere user-facing, you almost
 * certainly want to query with the user's session instead.
 */

import { createClient } from '@supabase/supabase-js';

if (!process.env.NEXT_PUBLIC_SUPABASE_URL) {
  throw new Error('NEXT_PUBLIC_SUPABASE_URL is not set');
}
if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
  throw new Error('SUPABASE_SERVICE_ROLE_KEY is not set');
}

export const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
  {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  }
);
