import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';

import ScanScreen          from '../screens/guard/ScanScreen';
import SearchScreen        from '../screens/guard/SearchScreen';
import GuardLogsScreen     from '../screens/guard/GuardLogsScreen';
import AnnouncementsScreen from '../screens/admin/AnnouncementsScreen';
import AccountScreen       from '../screens/shared/AccountScreen';

const Tab = createBottomTabNavigator();

export default function GuardNavigator({ user, onLogout }) {
  return (
    <Tab.Navigator>
      <Tab.Screen name="Scan"          component={ScanScreen} />
      <Tab.Screen name="Search"        component={SearchScreen} />
      <Tab.Screen name="Logs"          component={GuardLogsScreen} />
      <Tab.Screen name="Announcements" component={AnnouncementsScreen} />
      <Tab.Screen name="Account">
        {() => <AccountScreen user={user} onLogout={onLogout} />}
      </Tab.Screen>
    </Tab.Navigator>
  );
}