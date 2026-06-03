// ============================================================
// app/(guard)/index.js
// Placeholder screen for the guard role until the real screens
// land in a follow-up spec.
// ============================================================

import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '../../src/components/theme';

export default function GuardComingSoon() {
  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.container}>
        <Ionicons name="construct-outline" size={64} color={theme.colors.primary} />
        <Text style={styles.title}>Guard experience</Text>
        <Text style={styles.subtitle}>
          This area is being migrated to the new navigation. The full guard tools (scan, search, logs)
          will be wired up in the next update.
        </Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe:      { flex: 1, backgroundColor: theme.colors.background },
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  title:     { fontSize: 22, fontWeight: '700', marginTop: 16, color: theme.colors.textDark },
  subtitle:  { fontSize: 14, color: theme.colors.textMuted, textAlign: 'center', marginTop: 8, lineHeight: 20 },
});
