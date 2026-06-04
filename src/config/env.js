// ============================================================
// src/config/env.js
// Single, validated entry point for build-time env vars.
//
// Expo inlines anything prefixed `EXPO_PUBLIC_` into the JS
// bundle at build time. Anything else is server-only and will
// be undefined here. Centralizing reads in this file means
// missing config fails loudly once, instead of as a mystery
// runtime error somewhere deep in the app.
// ============================================================

const required = (name, value) => {
  if (!value || typeof value !== 'string' || value.trim() === '') {
    throw new Error(
      `[env] Missing required env var ${name}. ` +
      `Copy .env.example to .env and fill it in, then restart Expo.`
    );
  }
  return value;
};

export const env = {
  SUPABASE_URL:      required('EXPO_PUBLIC_SUPABASE_URL',      process.env.EXPO_PUBLIC_SUPABASE_URL),
  SUPABASE_ANON_KEY: required('EXPO_PUBLIC_SUPABASE_ANON_KEY', process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY),

  // Optional feature flag. Defaults to false. Set
  // EXPO_PUBLIC_DEMO_MODE=true in .env to show the DemoBanner
  // at the top of the app (visual signal that you're not in
  // production).
  DEMO_MODE: process.env.EXPO_PUBLIC_DEMO_MODE === 'true',
};
