// ============================================================
// src/navigation/VisitorNavigator.js
// ============================================================

import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '../components/theme';

import MyQRScreen          from '../screens/visitor/MyQRScreen';
import MyProgramsScreen    from '../screens/visitor/MyProgramsScreen';
import InboxScreen         from '../screens/visitor/InboxScreen';
import CalendarScreen      from '../screens/visitor/CalendarScreen';
import AnnouncementsScreen from '../screens/admin/AnnouncementsScreen';
import AccountScreen       from '../screens/shared/AccountScreen';

const Tab = createBottomTabNavigator();

export default function VisitorNavigator({ user, onLogout }) {
  const screenOptions = ({ route }) => ({
    tabBarIcon: ({ focused, color, size }) => {
      let iconName;
      if (route.name === 'My QR')         iconName = focused ? 'qr-code'       : 'qr-code-outline';
      if (route.name === 'Programs')      iconName = focused ? 'school'        : 'school-outline';
      if (route.name === 'Inbox')         iconName = focused ? 'mail'          : 'mail-outline';
      if (route.name === 'Calendar')      iconName = focused ? 'calendar'      : 'calendar-outline';
      if (route.name === 'Announcements') iconName = focused ? 'megaphone'     : 'megaphone-outline';
      if (route.name === 'Account')       iconName = focused ? 'person'        : 'person-outline';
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
        name="My QR"
        component={MyQRScreen}
        initialParams={{ user }}
      />
      <Tab.Screen
        name="Programs"
        component={MyProgramsScreen}
        initialParams={{ user }}
      />
      <Tab.Screen
        name="Inbox"
        component={InboxScreen}
        initialParams={{ user }}
      />
      <Tab.Screen
        name="Calendar"
        component={CalendarScreen}
        initialParams={{ user }}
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