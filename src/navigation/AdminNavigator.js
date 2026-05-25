// ============================================================
// src/navigation/AdminNavigator.js
// Bottom tab navigator for admin users.
//
// Tabs (in order):
//   Dashboard  → DashboardScreen   (overview + quick actions)
//   Approvals  → ApprovalsScreen   (pending submission reviews)
//   Batches    → BatchesScreen     (training batch management)
//   People     → PeopleScreen      (people directory)
//   Logs       → EntryLogsScreen   (plant entry logs)
//   Announcements → AnnouncementsScreen
//   Account    → AccountScreen
//
// NOTE: Tab names "Approvals" and "Logs" must match exactly
// the strings used in DashboardScreen:
//   navigation.navigate('Approvals')
//   navigation.navigate('Logs')
// ============================================================

import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '../components/theme';

import DashboardScreen     from '../screens/admin/DashboardScreen';
import ApprovalsScreen     from '../screens/admin/ApprovalsScreen';
import BatchesScreen       from '../screens/admin/BatchesScreen';
import PeopleScreen        from '../screens/admin/PeopleScreen';
import EntryLogsScreen     from '../screens/admin/EntryLogsScreen';
import AnnouncementsScreen from '../screens/admin/AnnouncementsScreen';
import AccountScreen       from '../screens/shared/AccountScreen';

const Tab = createBottomTabNavigator();

export default function AdminNavigator({ user, onLogout }) {
  const screenOptions = ({ route }) => ({
    tabBarIcon: ({ focused, color, size }) => {
      let iconName;
      if (route.name === 'Dashboard')     iconName = focused ? 'grid'       : 'grid-outline';
      if (route.name === 'Approvals')     iconName = focused ? 'checkmark-circle' : 'checkmark-circle-outline';
      if (route.name === 'Batches')       iconName = focused ? 'people'     : 'people-outline';
      if (route.name === 'People')        iconName = focused ? 'person'     : 'person-outline';
      if (route.name === 'Logs')          iconName = focused ? 'list'       : 'list-outline';
      if (route.name === 'Announcements') iconName = focused ? 'megaphone'  : 'megaphone-outline';
      if (route.name === 'Account')       iconName = focused ? 'settings'   : 'settings-outline';
      return <Ionicons name={iconName} size={size} color={color} />;
    },
    tabBarActiveTintColor:   theme.colors.primary,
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
        name="Dashboard"
        component={DashboardScreen}
        initialParams={{ user, token: user.token }}
      />
      <Tab.Screen
        name="Approvals"
        component={ApprovalsScreen}
        initialParams={{ user, token: user.token }}
      />
      <Tab.Screen
        name="Batches"
        component={BatchesScreen}
        initialParams={{ user, token: user.token }}
      />
      <Tab.Screen
        name="People"
        component={PeopleScreen}
        initialParams={{ user, token: user.token }}
      />
      <Tab.Screen
        name="Logs"
        component={EntryLogsScreen}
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