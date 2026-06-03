// ============================================================
// app/(visitor)/_layout.js
// Stub tabs for the visitor role. Real screens will land in a
// follow-up spec; for now we ship a "Coming Soon" placeholder
// so visitor users can log in/out without the app crashing.
// ============================================================

import React from 'react';
import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '../../src/components/theme';

const icon = (name) => ({ color, size, focused }) => (
  <Ionicons
    name={focused ? name : `${name}-outline`}
    size={size}
    color={color}
  />
);

export default function VisitorLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: theme.colors.primary,
        tabBarInactiveTintColor: theme.colors.textMuted,
        tabBarStyle: {
          backgroundColor: theme.colors.white,
          borderTopWidth: 0.5,
          borderTopColor: theme.colors.border,
        },
      }}
    >
      <Tabs.Screen name="index"   options={{ title: 'Home',    tabBarIcon: icon('home') }} />
      <Tabs.Screen name="account" options={{ title: 'Account', tabBarIcon: icon('settings') }} />
    </Tabs>
  );
}
