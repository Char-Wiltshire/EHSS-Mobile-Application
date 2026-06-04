// ============================================================
// app/(visitor)/_layout.js
// Bottom tab navigator for visitor users:
//   index (My QR) | Programs | Calendar | Inbox | Account
// Replaces src/navigation/VisitorNavigator.js.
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
      <Tabs.Screen name="index"    options={{ title: 'My QR',    tabBarIcon: icon('qr-code') }} />
      <Tabs.Screen name="programs" options={{ title: 'Programs', tabBarIcon: icon('school') }} />
      <Tabs.Screen name="calendar" options={{ title: 'Calendar', tabBarIcon: icon('calendar') }} />
      <Tabs.Screen name="inbox"    options={{ title: 'Inbox',    tabBarIcon: icon('mail') }} />
      <Tabs.Screen name="account"  options={{ title: 'Account',  tabBarIcon: icon('settings') }} />
    </Tabs>
  );
}
