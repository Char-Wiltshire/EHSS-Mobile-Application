import React, { useState } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';

import LoginScreen from '../screens/shared/LoginScreen';
import AdminNavigator from './AdminNavigator';
import GuardNavigator from './GuardNavigator';
import VisitorNavigator from './VisitorNavigator';

const Stack = createStackNavigator();

export default function AppNavigator() {
  const [user, setUser] = useState(null);

  if (!user) {
    return (
      <NavigationContainer>
        <LoginScreen onLogin={setUser} />
      </NavigationContainer>
    );
  }

  return (
    <NavigationContainer>
      {user.role === 'admin'   && <AdminNavigator   user={user} onLogout={() => setUser(null)} />}
      {user.role === 'guard'   && <GuardNavigator   user={user} onLogout={() => setUser(null)} />}
      {user.role === 'visitor' && <VisitorNavigator user={user} onLogout={() => setUser(null)} />}
    </NavigationContainer>
  );
}