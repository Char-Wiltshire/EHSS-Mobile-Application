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