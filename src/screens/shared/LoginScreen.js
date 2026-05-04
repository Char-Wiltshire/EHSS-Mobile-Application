// ============================================================
// src/screens/shared/LoginScreen.js
// ============================================================

import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  KeyboardAvoidingView,
  Platform,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '../../components/theme';
import { api } from '../../data/api';

export default function LoginScreen({ onLogin, navigation }) {
  const [email,   setEmail]   = useState('');
  const [password, setPassword] = useState('');
  const [loading,  setLoading]  = useState(false);

  const handleLogin = async () => {
    if (!email || !password) {
      Alert.alert('Missing fields!', 'Please enter your email and password.');
      return;
    }

    setLoading(true);
    try {
      const response = await api.login(email, password);

      if (response.token) {
        onLogin({ ...response.user, token: response.token });
      } else {
        Alert.alert('Login failed', response.error || 'Invalid email or password.');
      }
    } catch (error) {
      Alert.alert('Connection error', 'Could not reach the server. Please check your connection.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        {/* Logo */}
        <View style={styles.logoSection}>
          <View style={styles.redBar} />
          <View style={styles.logoContent}>
            <Text style={styles.appTitle}>EHSS</Text>
            <Text style={styles.appSubtitle}>Environment, Health, Safety & Security</Text>
          </View>
          <View style={styles.blueBar} />
        </View>

        {/* Sign-In Card */}
        <View style={styles.card}>
          <Text style={styles.welcomeText}>Welcome Back!</Text>
          <Text style={styles.instructionText}>Sign in to your account</Text>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Email Address</Text>
            <TextInput
              style={styles.input}
              placeholder="your.email@something.com"
              placeholderTextColor={theme.colors.textMuted}
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Password</Text>
            <TextInput
              style={styles.input}
              placeholder="Enter your password"
              placeholderTextColor={theme.colors.textMuted}
              value={password}
              onChangeText={setPassword}
              secureTextEntry
            />
          </View>

          <TouchableOpacity
            style={[styles.loginButton, loading && styles.loginButtonDisabled]}
            onPress={handleLogin}
            disabled={loading}
          >
            <Text style={styles.loginButtonText}>
              {loading ? 'Signing in...' : 'Sign In'}
            </Text>
          </TouchableOpacity>

          {/* Divider */}
          <View style={styles.dividerRow}>
            <View style={styles.dividerLine} />
            <Text style={styles.dividerText}>or</Text>
            <View style={styles.dividerLine} />
          </View>

          {/* Guest Sign-In */}
          <TouchableOpacity
            style={styles.guestButton}
            onPress={() => navigation.navigate('GuestLogin')}
          >
            <Ionicons name="person-outline" size={18} color={theme.colors.primary} />
            <Text style={styles.guestButtonText}>Sign in as Guest</Text>
          </TouchableOpacity>

          {/* Register Link */}
          <TouchableOpacity
            style={styles.registerLink}
            onPress={() => navigation.navigate('Register')}
          >
            <Text style={styles.registerLinkText}>
              New employee or contractor?{' '}
              <Text style={styles.registerLinkBold}>Create an account</Text>
            </Text>
          </TouchableOpacity>

          {/* Demo Hints */}
          <View style={styles.demoHints}>
            <Text style={styles.demoTitle}>Demo accounts</Text>
            <Text style={styles.demoText}>Admin: admin@ehss.com / 1234</Text>
            <Text style={styles.demoText}>Guard: guard@ehss.com / 1234</Text>
          </View>
        </View>

        {/* Footer */}
        <View style={styles.footer}>
          <View style={styles.footerStripe} />
          <Text style={styles.footerText}>Powered by Clark & Mike!</Text>
          <View style={styles.footerStripe} />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  container: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: theme.spacing.lg,
  },
  logoSection: {
    alignItems: 'center',
    marginBottom: theme.spacing.xl,
  },
  redBar: {
    width: 60,
    height: 6,
    backgroundColor: theme.colors.red,
    borderRadius: 3,
    marginBottom: theme.spacing.sm,
  },
  logoContent: {
    alignItems: 'center',
    paddingVertical: theme.spacing.sm,
  },
  appTitle: {
    fontSize: 48,
    fontWeight: '900',
    color: theme.colors.primary,
    letterSpacing: 8,
  },
  appSubtitle: {
    fontSize: theme.fontSize.small,
    color: theme.colors.textMuted,
    letterSpacing: 1,
    marginTop: 4,
  },
  blueBar: {
    width: 60,
    height: 6,
    backgroundColor: theme.colors.accentBlue,
    borderRadius: 3,
    marginTop: theme.spacing.sm,
  },
  card: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.radius.lg,
    padding: theme.spacing.lg,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 4,
  },
  welcomeText: {
    fontSize: theme.fontSize.heading,
    fontWeight: '700',
    color: theme.colors.textDark,
    marginBottom: 4,
  },
  instructionText: {
    fontSize: theme.fontSize.body,
    color: theme.colors.textMuted,
    marginBottom: theme.spacing.lg,
  },
  inputGroup: {
    marginBottom: theme.spacing.md,
  },
  label: {
    fontSize: theme.fontSize.body,
    fontWeight: '600',
    color: theme.colors.textDark,
    marginBottom: theme.spacing.xs,
  },
  input: {
    backgroundColor: theme.colors.background,
    borderRadius: theme.radius.sm,
    borderWidth: 1,
    borderColor: theme.colors.border,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm + 4,
    fontSize: theme.fontSize.body,
    color: theme.colors.textDark,
  },
  loginButton: {
    backgroundColor: theme.colors.primary,
    borderRadius: theme.radius.sm,
    paddingVertical: theme.spacing.md,
    alignItems: 'center',
    marginTop: theme.spacing.sm,
  },
  loginButtonDisabled: {
    backgroundColor: theme.colors.textMuted,
  },
  loginButtonText: {
    color: theme.colors.white,
    fontSize: theme.fontSize.subtitle,
    fontWeight: '700',
    letterSpacing: 1,
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
    marginVertical: theme.spacing.md,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: theme.colors.border,
  },
  dividerText: {
    fontSize: theme.fontSize.small,
    color: theme.colors.textMuted,
  },
  guestButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing.sm,
    borderWidth: 1.5,
    borderColor: theme.colors.primary,
    borderRadius: theme.radius.sm,
    paddingVertical: theme.spacing.md,
    marginBottom: theme.spacing.sm,
  },
  guestButtonText: {
    color: theme.colors.primary,
    fontSize: theme.fontSize.body,
    fontWeight: '700',
  },
  registerLink: {
    alignItems: 'center',
    paddingVertical: theme.spacing.sm,
    marginBottom: theme.spacing.sm,
  },
  registerLinkText: {
    fontSize: theme.fontSize.small,
    color: theme.colors.textMuted,
    textAlign: 'center',
  },
  registerLinkBold: {
    color: theme.colors.primary,
    fontWeight: '700',
  },
  demoHints: {
    padding: theme.spacing.md,
    backgroundColor: theme.colors.lightBlue,
    borderRadius: theme.radius.sm,
    borderLeftWidth: 4,
    borderLeftColor: theme.colors.primary,
  },
  demoTitle: {
    fontSize: theme.fontSize.body,
    fontWeight: '700',
    color: theme.colors.primary,
    marginBottom: theme.spacing.xs,
  },
  demoText: {
    fontSize: theme.fontSize.small,
    color: theme.colors.textMuted,
    marginBottom: 2,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: theme.spacing.xl,
    gap: theme.spacing.sm,
  },
  footerStripe: {
    height: 2,
    width: 40,
    backgroundColor: theme.colors.red,
    borderRadius: 1,
  },
  footerText: {
    fontSize: theme.fontSize.small,
    color: theme.colors.textMuted,
  },
});