// ============================================================
// app/(admin)/_layout.js
// Bottom tab navigator for admin users. Replaces
// src/navigation/AdminNavigator.js. Screen content lives in
// the sibling files: dashboard.js, approvals.js, ...
//
// `submissions` is hidden from the tab bar via `href: null`
// but remains reachable via router.push('/(admin)/submissions').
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

export default function AdminLayout() {
  return (
    <Tabs
      initialRouteName="dashboard"
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: theme.colors.primary,
        tabBarInactiveTintColor: theme.colors.textMuted,
        tabBarStyle: {
          backgroundColor: theme.colors.white,
          borderTopWidth: 0.5,
          borderTopColor: theme.colors.border,
        },
        tabBarLabelStyle: {
          fontSize: 10,
          fontWeight: '600',
        },
      }}
    >
      <Tabs.Screen name="dashboard"     options={{ title: 'Dashboard',     tabBarIcon: icon('grid') }} />
      <Tabs.Screen name="approvals"     options={{ title: 'Approvals',     tabBarIcon: icon('checkmark-circle') }} />
      <Tabs.Screen name="batches"       options={{ title: 'Batches',       tabBarIcon: icon('people') }} />
      <Tabs.Screen name="people"        options={{ title: 'People',        tabBarIcon: icon('person') }} />
      <Tabs.Screen name="logs"          options={{ title: 'Logs',          tabBarIcon: icon('list') }} />
      <Tabs.Screen name="announcements" options={{ title: 'Announce.',     tabBarIcon: icon('megaphone') }} />
      <Tabs.Screen name="account"       options={{ title: 'Account',       tabBarIcon: icon('settings') }} />
      <Tabs.Screen name="submissions"   options={{ href: null }} />
    </Tabs>
  );
}
