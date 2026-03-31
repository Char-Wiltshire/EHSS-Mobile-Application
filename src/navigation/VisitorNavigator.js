import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';

import MyQRScreen          from '../screens/visitor/MyQRScreen';
import MyProgramsScreen    from '../screens/visitor/MyProgramsScreen';
import InboxScreen         from '../screens/visitor/InboxScreen';
import CalendarScreen      from '../screens/visitor/CalendarScreen';
import AnnouncementsScreen from '../screens/admin/AnnouncementsScreen';
import AccountScreen       from '../screens/shared/AccountScreen';

const Tab = createBottomTabNavigator();

export default function VisitorNavigator({ user, onLogout }) {
  return (
    <Tab.Navigator>
      <Tab.Screen name="My QR"         component={MyQRScreen}          initialParams={{ user }} />
      <Tab.Screen name="Programs"      component={MyProgramsScreen}    initialParams={{ user }} />
      <Tab.Screen name="Inbox"         component={InboxScreen}         initialParams={{ user }} />
      <Tab.Screen name="Calendar"      component={CalendarScreen} />
      <Tab.Screen name="Announcements" component={AnnouncementsScreen} />
      <Tab.Screen name="Account">
        {() => <AccountScreen user={user} onLogout={onLogout} />}
      </Tab.Screen>
    </Tab.Navigator>
  );
}