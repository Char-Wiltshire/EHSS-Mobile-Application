// ============================================================
// src/data/supabase.js
// Supabase client singleton — import this everywhere you need DB access.
// Never instantiate a second client; React Native will share this one.
// ============================================================

import { createClient } from '@supabase/supabase-js';
import { config } from './config';

if (!config.SUPABASE_URL || config.SUPABASE_URL === 'YOUR_SUPABASE_URL') {
  console.warn(
    '[Supabase] SUPABASE_URL is not set. ' +
    'Open src/data/config.js and fill in your project URL and anon key.'
  );
}

export const supabase = createClient(
  config.SUPABASE_URL,
  config.SUPABASE_ANON_KEY,
  {
    auth: {
      // We are not using Supabase Auth yet.
      // Disable auto session persistence so it does not interfere.
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  }
);