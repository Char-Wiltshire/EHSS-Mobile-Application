// ============================================================
// src/navigation/AppNavigator.js
// Root navigator. Manages the auth gate and role-based routing.
//
// CHANGES:
//   - Wrapped NavigationContainer in SafeAreaProvider from
//     react-native-safe-area-context.
//     All screens can now import SafeAreaView from that package
//     instead of react-native (which is deprecated).
// ============================================================

import React, { useState } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import LoginScreen      from '../screens/shared/LoginScreen';
import RegisterScreen   from '../screens/shared/RegisterScreen';
import GuestLoginScreen from '../screens/shared/GuestLoginScreen';
import AdminNavigator   from './AdminNavigator';
import GuardNavigator   from './GuardNavigator';
import VisitorNavigator from './VisitorNavigator';

const Stack = createStackNavigator();

// ── Auth Stack ────────────────────────────────────────────────
// Shown when no user is logged in.
// onLogin is threaded through so any screen in the stack can
// trigger the role-based navigator switch.
function AuthStack({ onLogin }) {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="Login">
        {(props) => <LoginScreen {...props} onLogin={onLogin} />}
      </Stack.Screen>
      <Stack.Screen name="Register" component={RegisterScreen} />
      <Stack.Screen name="GuestLogin">
        {(props) => <GuestLoginScreen {...props} onLogin={onLogin} />}
      </Stack.Screen>
    </Stack.Navigator>
  );
}

// ── Root ─────────────────────────────────────────────────────

export default function AppNavigator() {
  const [user, setUser] = useState(null);

  return (
    // SafeAreaProvider must wrap everything so that useSafeAreaInsets()
    // and SafeAreaView from react-native-safe-area-context work correctly
    // on all screens, including those inside navigators.
    <SafeAreaProvider>
      <NavigationContainer>
        {!user ? (
          <AuthStack onLogin={setUser} />
        ) : (
          <>
            {user.role === 'admin'   && <AdminNavigator   user={user} onLogout={() => setUser(null)} />}
            {user.role === 'guard'   && <GuardNavigator   user={user} onLogout={() => setUser(null)} />}
            {user.role === 'visitor' && <VisitorNavigator user={user} onLogout={() => setUser(null)} />}
          </>
        )}
      </NavigationContainer>
    </SafeAreaProvider>
  );
}