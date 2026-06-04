// ============================================================
// src/lib/supabase.js
// Supabase client singleton — import this everywhere you need DB
// access. Never instantiate a second client; React Native will
// share this one.
// ============================================================

import { createClient } from '@supabase/supabase-js';
import { env } from '../config/env';

export const supabase = createClient(
  env.SUPABASE_URL,
  env.SUPABASE_ANON_KEY,
  {
    auth: {
      // Not using Supabase Auth yet — auth state lives in
      // AuthContext, backed by AsyncStorage. Disable Supabase's
      // built-in persistence so it doesn't fight us.
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  }
);
