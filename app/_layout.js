// ============================================================
// app/_layout.js
// Root layout for Expo Router. Owns all the global providers
// and the redirect logic (the AuthGate).
// Replaces App.js + src/navigation/AppNavigator.js.
// ============================================================

import React, { useEffect } from 'react';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'react-native';
import { Provider as PaperProvider } from 'react-native-paper';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import 'react-native-gesture-handler';

import { LanguageProvider } from '../src/components/LanguageContext';
import { AuthProvider, useAuth } from '../src/auth/AuthContext';
import { AUTH_HOME, homeFor, isValidRole } from '../src/auth/roles';

function AuthGate() {
  const { user, loading } = useAuth();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;

    const group = segments[0]; // '(auth)' | '(admin)' | '(guard)' | '(visitor)' | undefined

    if (!user) {
      if (group !== '(auth)') router.replace(AUTH_HOME);
      return;
    }

    if (!isValidRole(user.role)) {
      router.replace(AUTH_HOME);
      return;
    }

    const expectedGroup = `(${user.role})`;
    if (group !== expectedGroup) {
      router.replace(homeFor(user.role));
    }
  }, [user, loading, segments, router]);

  return <Stack screenOptions={{ headerShown: false }} />;
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <PaperProvider>
        <LanguageProvider>
          <AuthProvider>
            <StatusBar
              barStyle="dark-content"
              backgroundColor="#000000"
              translucent={false}
            />
            <AuthGate />
          </AuthProvider>
        </LanguageProvider>
      </PaperProvider>
    </SafeAreaProvider>
  );
}
