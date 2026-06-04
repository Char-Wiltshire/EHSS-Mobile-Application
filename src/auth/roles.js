// ============================================================
// src/auth/roles.js
// Single source of truth for which URL each role lands on.
// Consumed by app/_layout.js (AuthGate) and app/index.js.
// ============================================================

export const VALID_ROLES = ['admin', 'guard', 'visitor'];

export const ROLE_HOME = {
  admin:   '/(admin)/dashboard',
  guard:   '/(guard)',
  visitor: '/(visitor)',
};

export const AUTH_HOME = '/(auth)/login';

export const isValidRole = (role) => VALID_ROLES.includes(role);

export const homeFor = (role) => ROLE_HOME[role] ?? AUTH_HOME;
