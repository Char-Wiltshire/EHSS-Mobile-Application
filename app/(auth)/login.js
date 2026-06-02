// ============================================================
// src/screens/shared/LoginScreen.js
// CHANGES:
//   - Added Remember Me (saves email + password to AsyncStorage)
//   - Added show/hide password toggle
//   - Added icons inside input fields
//   - Removed hardcoded demo account hints (security)
// ============================================================

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { theme } from '../../src/components/theme';
import { api } from '../../src/data/api';
import { useAuth } from '../../src/auth/AuthContext';

const REMEMBER_ME_KEY = 'ehss_remember_me';

export default function Login() {
  const router = useRouter();
  const { setSession } = useAuth();
  const [email,        setEmail]        = useState('');
  const [password,     setPassword]     = useState('');
  const [loading,      setLoading]      = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe,   setRememberMe]   = useState(false);

  // ── Load remembered credentials on mount ─────────────────
  useEffect(() => {
    loadRememberedCredentials();
  }, []);

  const loadRememberedCredentials = async () => {
    try {
      const saved = await AsyncStorage.getItem(REMEMBER_ME_KEY);
      if (saved) {
        const { email: savedEmail, password: savedPassword } = JSON.parse(saved);
        setEmail(savedEmail   || '');
        setPassword(savedPassword || '');
        setRememberMe(true);
      }
    } catch (error) {
      console.error('[LoginScreen] Could not load remembered credentials:', error);
    }
  };

  // ── Login handler ────────────────────────────────────────
  const handleLogin = async () => {
    if (!email || !password) {
      Alert.alert('Missing fields!', 'Please enter your email and password.');
      return;
    }

    setLoading(true);
    try {
      const response = await api.login(email, password);

      if (response.token) {
        // Persist or clear credentials based on toggle
        if (rememberMe) {
          await AsyncStorage.setItem(REMEMBER_ME_KEY, JSON.stringify({ email, password }));
        } else {
          await AsyncStorage.removeItem(REMEMBER_ME_KEY);
        }
        await setSession({ ...response.user, token: response.token });
      } else {
        Alert.alert('Login failed', response.error || 'Invalid email or password.');
      }
    } catch (error) {
      Alert.alert('Connection error', 'Could not reach the server. Please check your connection.');
    } finally {
      setLoading(false);
    }
  };

  // ── Render ───────────────────────────────────────────────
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

          {/* Email */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Email Address</Text>
            <View style={styles.inputWrapper}>
              <Ionicons
                name="mail-outline"
                size={18}
                color={theme.colors.textMuted}
                style={styles.inputIcon}
              />
              <TextInput
                style={styles.inputField}
                placeholder="your.email@something.com"
                placeholderTextColor={theme.colors.textMuted}
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
              />
            </View>
          </View>

          {/* Password */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Password</Text>
            <View style={styles.inputWrapper}>
              <Ionicons
                name="lock-closed-outline"
                size={18}
                color={theme.colors.textMuted}
                style={styles.inputIcon}
              />
              <TextInput
                style={[styles.inputField, { flex: 1 }]}
                placeholder="Enter your password"
                placeholderTextColor={theme.colors.textMuted}
                value={password}
                onChangeText={setPassword}
                secureTextEntry={!showPassword}
              />
              <TouchableOpacity
                onPress={() => setShowPassword((p) => !p)}
                style={styles.eyeButton}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Ionicons
                  name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                  size={20}
                  color={theme.colors.textMuted}
                />
              </TouchableOpacity>
            </View>
          </View>

          {/* Remember Me */}
          <TouchableOpacity
            style={styles.rememberMeRow}
            onPress={() => setRememberMe((r) => !r)}
            activeOpacity={0.7}
          >
            <View style={[styles.checkbox, rememberMe && styles.checkboxActive]}>
              {rememberMe && (
                <Ionicons name="checkmark" size={13} color={theme.colors.white} />
              )}
            </View>
            <Text style={styles.rememberMeText}>Remember me</Text>
          </TouchableOpacity>

          {/* Sign In Button */}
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
            onPress={() => router.push('/(auth)/guest-login')}
          >
            <Ionicons name="person-outline" size={18} color={theme.colors.primary} />
            <Text style={styles.guestButtonText}>Sign in as Guest</Text>
          </TouchableOpacity>

          {/* Register Link */}
          <TouchableOpacity
            style={styles.registerLink}
            onPress={() => router.push('/(auth)/register')}
          >
            <Text style={styles.registerLinkText}>
              New employee or contractor?{' '}
              <Text style={styles.registerLinkBold}>Create an account</Text>
            </Text>
          </TouchableOpacity>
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

  // ── Logo ──────────────────────────────────────────────────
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

  // ── Card ──────────────────────────────────────────────────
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

  // ── Inputs ────────────────────────────────────────────────
  inputGroup: {
    marginBottom: theme.spacing.md,
  },
  label: {
    fontSize: theme.fontSize.body,
    fontWeight: '600',
    color: theme.colors.textDark,
    marginBottom: theme.spacing.xs,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.background,
    borderRadius: theme.radius.sm,
    borderWidth: 1,
    borderColor: theme.colors.border,
    paddingHorizontal: theme.spacing.md,
  },
  inputIcon: {
    marginRight: theme.spacing.sm,
  },
  inputField: {
    flex: 1,
    paddingVertical: theme.spacing.sm + 4,
    fontSize: theme.fontSize.body,
    color: theme.colors.textDark,
  },
  eyeButton: {
    paddingLeft: theme.spacing.sm,
    paddingVertical: theme.spacing.sm,
  },

  // ── Remember Me ───────────────────────────────────────────
  rememberMeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    marginBottom: theme.spacing.md,
    marginTop: theme.spacing.xs,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 4,
    borderWidth: 2,
    borderColor: theme.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.white,
  },
  checkboxActive: {
    backgroundColor: theme.colors.primary,
    borderColor: theme.colors.primary,
  },
  rememberMeText: {
    fontSize: theme.fontSize.body,
    color: theme.colors.textDark,
  },

  // ── Buttons ───────────────────────────────────────────────
  loginButton: {
    backgroundColor: theme.colors.primary,
    borderRadius: theme.radius.sm,
    paddingVertical: theme.spacing.md,
    alignItems: 'center',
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

  // ── Footer ────────────────────────────────────────────────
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
