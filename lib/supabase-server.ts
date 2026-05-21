import { createClient } from '@supabase/supabase-js';

// Service role key bypasses RLS — used only in API routes (server-side)
// Never expose this key to the browser
export const supabaseServer = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);
