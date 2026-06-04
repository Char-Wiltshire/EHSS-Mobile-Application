// ============================================================
// app/(guard)/_layout.js
// Bottom tab navigator for guard users:
//   index (Scan) | Search | Logs | Account
// Replaces src/navigation/GuardNavigator.js.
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

export default function GuardLayout() {
  return (
    <Tabs
      initialRouteName="index"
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
      <Tabs.Screen name="index"   options={{ title: 'Scan',    tabBarIcon: icon('scan') }} />
      <Tabs.Screen name="search"  options={{ title: 'Search',  tabBarIcon: icon('search') }} />
      <Tabs.Screen name="logs"    options={{ title: 'Logs',    tabBarIcon: icon('list') }} />
      <Tabs.Screen name="account" options={{ title: 'Account', tabBarIcon: icon('settings') }} />
    </Tabs>
  );
}
