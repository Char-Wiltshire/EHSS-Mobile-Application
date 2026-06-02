// ============================================================
// app/(auth)/_layout.js
// Stack for unauthenticated screens.
// ============================================================

import React from 'react';
import { Stack } from 'expo-router';

export default function AuthLayout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
