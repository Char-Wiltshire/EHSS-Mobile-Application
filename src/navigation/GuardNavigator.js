// ============================================================
// src/navigation/GuardNavigator.js
// CHANGES:
//   - Re-added Logs tab (GuardLogsScreen) for cross-investigation
// ============================================================

import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '../components/theme';

import ScanScreen          from '../screens/guard/ScanScreen';
import SearchScreen        from '../screens/guard/SearchScreen';
import GuardLogsScreen     from '../screens/guard/GuardLogsScreen';
import AnnouncementsScreen from '../screens/admin/AnnouncementsScreen';
import AccountScreen       from '../screens/shared/AccountScreen';

const Tab = createBottomTabNavigator();

export default function GuardNavigator({ user, onLogout }) {
  const screenOptions = ({ route }) => ({
    tabBarIcon: ({ focused, color, size }) => {
      let iconName;
      if (route.name === 'Scan')          iconName = focused ? 'scan'      : 'scan-outline';
      if (route.name === 'Search')        iconName = focused ? 'search'    : 'search-outline';
      if (route.name === 'Logs')          iconName = focused ? 'list'      : 'list-outline';
      if (route.name === 'Announcements') iconName = focused ? 'megaphone' : 'megaphone-outline';
      if (route.name === 'Account')       iconName = focused ? 'person'    : 'person-outline';
      return <Ionicons name={iconName} size={size} color={color} />;
    },
    tabBarActiveTintColor:   theme.colors.red,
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
    headerShown: false,
  });

  return (
    <Tab.Navigator screenOptions={screenOptions}>
      <Tab.Screen
        name="Scan"
        component={ScanScreen}
        initialParams={{ user, token: user.token }}
      />
      <Tab.Screen
        name="Search"
        component={SearchScreen}
        initialParams={{ user, token: user.token }}
      />
      <Tab.Screen
        name="Logs"
        component={GuardLogsScreen}
        initialParams={{ user, token: user.token }}
      />
      <Tab.Screen
        name="Announcements"
        component={AnnouncementsScreen}
        initialParams={{ user, token: user.token }}
      />
      <Tab.Screen name="Account">
        {() => <AccountScreen user={user} onLogout={onLogout} />}
      </Tab.Screen>
    </Tab.Navigator>
  );
}