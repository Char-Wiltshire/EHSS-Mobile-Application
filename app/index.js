// ============================================================
// app/index.js
// Cold-start landing route — redirects to the right group.
// The AuthGate also enforces this, but having an explicit
// redirect here avoids a one-frame flash of the (auth) group
// for already-logged-in users.
// ============================================================

import React from 'react';
import { ActivityIndicator, View } from 'react-native';
import { Redirect } from 'expo-router';
import { useAuth } from '../src/auth/AuthContext';
import { AUTH_HOME, homeFor, isValidRole } from '../src/auth/roles';

export default function Index() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  if (!user || !isValidRole(user?.role)) {
    return <Redirect href={AUTH_HOME} />;
  }
  return <Redirect href={homeFor(user?.role)} />;
}
