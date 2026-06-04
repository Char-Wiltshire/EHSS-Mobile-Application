// ============================================================
// app/(auth)/register.js
// Self-registration for employees and contractors.
// Visitors use the "Sign in as Guest" flow instead.
// ============================================================

import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  Alert,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { theme } from '../../src/theme';
import { api } from '../../src/data/api';

// ── Account type definitions ──────────────────────────────────
// Changing the label, icon, or DB type only requires editing here.
const ACCOUNT_TYPES = [
  {
    value:       'employee',
    label:       'Employee',
    icon:        'briefcase',
    description: 'EHSS plant staff member',
  },
  {
    value:       'contractor',
    label:       'Contractor',
    icon:        'construct',
    description: 'External contractor or service provider',
  },
];

// ── Shared form fields ────────────────────────────────────────
const BASE_FIELDS = [
  {
    key:        'name',
    label:      'Full Name',
    placeholder:'Juan dela Cruz',
    required:   true,
    keyboard:   'default',
    capitalize: 'words',
    secure:     false,
  },
  {
    key:        'email',
    label:      'Email Address',
    placeholder:'your.email@example.com',
    required:   true,
    keyboard:   'email-address',
    capitalize: 'none',
    secure:     false,
  },
  {
    key:        'password',
    label:      'Password',
    placeholder:'Create a password',
    required:   true,
    keyboard:   'default',
    capitalize: 'none',
    secure:     true,
  },
  {
    key:        'company',
    label:      'Company',
    placeholder:'Company or agency name',
    required:   false,
    keyboard:   'default',
    capitalize: 'words',
    secure:     false,
  },
  {
    key:        'id_number',
    label:      'ID Number (optional)',
    placeholder:'E-001, C-002, etc.',
    required:   false,
    keyboard:   'default',
    capitalize: 'characters',
    secure:     false,
  },
];

// ── Employee/Contractor-only fields ───────────────────────────
const EMPLOYEE_FIELDS = [
  {
    key:        'department',
    label:      'Department',
    placeholder:'Engineering, Safety, Operations, etc.',
    required:   false,
    keyboard:   'default',
    capitalize: 'words',
    secure:     false,
  },
];

// ── Component ─────────────────────────────────────────────────

export default function Register() {
  const router = useRouter();
  const [type,        setType]        = useState('employee');
  const [form,        setForm]        = useState({
    name:       '',
    email:      '',
    password:   '',
    company:    '',
    id_number:  '',
    department: '',
  });
  const [loading,      setLoading]      = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const fields = type === 'employee'
    ? [...BASE_FIELDS, ...EMPLOYEE_FIELDS]
    : BASE_FIELDS;

  const updateField = (key, value) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const validate = () => {
    if (!form.name.trim())     return 'Full name is required.';
    if (!form.email.trim())    return 'Email address is required.';
    if (!form.password.trim()) return 'Password is required.';
    if (form.password.length < 4) return 'Password must be at least 4 characters.';
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(form.email.trim())) return 'Please enter a valid email address.';
    return null;
  };

  const handleRegister = async () => {
    const validationError = validate();
    if (validationError) {
      Alert.alert('Invalid Fields', validationError);
      return;
    }

    setLoading(true);
    try {
      await api.register({
        name:       form.name.trim(),
        email:      form.email.trim().toLowerCase(),
        password:   form.password,
        type,
        id_number:  form.id_number.trim()  || null,
        company:    form.company.trim()    || null,
        department: form.department.trim() || null,
      });

      Alert.alert(
        'Account Created!',
        'Your account has been created. You can now sign in.',
        [{ text: 'Sign In', onPress: () => router.back() }]
      );
    } catch (error) {
      const isDuplicate =
        error.message?.toLowerCase().includes('unique') ||
        error.message?.toLowerCase().includes('duplicate');

      if (isDuplicate) {
        Alert.alert(
          'Email Already Registered',
          'An account with this email already exists. Please sign in instead.'
        );
      } else {
        Alert.alert('Registration Failed', error.message || 'Could not create account. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
            <Ionicons name="arrow-back" size={24} color={theme.colors.white} />
          </TouchableOpacity>
          <View>
            <Text style={styles.headerTitle}>Create Account</Text>
            <Text style={styles.headerSub}>Register as an employee or contractor</Text>
          </View>
        </View>

        <ScrollView
          style={styles.body}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingBottom: 40 }}
        >
          {/* Account Type Selector */}
          <Text style={styles.sectionLabel}>I am registering as a</Text>
          <View style={styles.typeRow}>
            {ACCOUNT_TYPES.map((t) => (
              <TouchableOpacity
                key={t.value}
                style={[styles.typeButton, type === t.value && styles.typeButtonActive]}
                onPress={() => setType(t.value)}
              >
                <Ionicons
                  name={t.icon}
                  size={22}
                  color={type === t.value ? theme.colors.white : theme.colors.textMuted}
                />
                <View style={styles.typeButtonLabels}>
                  <Text style={[styles.typeButtonText, type === t.value && styles.typeButtonTextActive]}>
                    {t.label}
                  </Text>
                  <Text style={[styles.typeButtonDesc, type === t.value && styles.typeButtonDescActive]}>
                    {t.description}
                  </Text>
                </View>
                {type === t.value && (
                  <Ionicons name="checkmark-circle" size={20} color={theme.colors.white} />
                )}
              </TouchableOpacity>
            ))}
          </View>

          {/* Guest note */}
          <TouchableOpacity
            style={styles.guestNote}
            onPress={() => router.replace('/(auth)/guest-login')}
          >
            <Ionicons name="person-outline" size={16} color={theme.colors.textMuted} />
            <Text style={styles.guestNoteText}>
              Just visiting?{' '}
              <Text style={styles.guestNoteLink}>Sign in as guest instead</Text>
            </Text>
          </TouchableOpacity>

          {/* Form Fields */}
          <Text style={styles.sectionLabel}>Account Details</Text>
          <View style={styles.formCard}>
            {fields.map((field) => (
              <View key={field.key} style={styles.inputGroup}>
                <Text style={styles.label}>
                  {field.label}
                  {field.required && <Text style={styles.required}> *</Text>}
                </Text>
                <View style={styles.inputWrapper}>
                  <TextInput
                    style={[
                      styles.input,
                      field.secure && styles.inputWithAction,
                    ]}
                    placeholder={field.placeholder}
                    placeholderTextColor={theme.colors.textMuted}
                    value={form[field.key]}
                    onChangeText={(v) => updateField(field.key, v)}
                    keyboardType={field.keyboard}
                    autoCapitalize={field.capitalize}
                    secureTextEntry={field.secure && !showPassword}
                  />
                  {field.secure && (
                    <TouchableOpacity
                      style={styles.eyeButton}
                      onPress={() => setShowPassword((p) => !p)}
                    >
                      <Ionicons
                        name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                        size={20}
                        color={theme.colors.textMuted}
                      />
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            ))}
          </View>

          {/* Privacy Notice */}
          <View style={styles.noticeBox}>
            <Ionicons name="shield-checkmark-outline" size={18} color={theme.colors.primary} />
            <Text style={styles.noticeText}>
              Your information is used solely for plant entry verification and safety orientation tracking.
            </Text>
          </View>

          {/* Submit */}
          <TouchableOpacity
            style={[styles.submitButton, loading && styles.submitButtonDisabled]}
            onPress={handleRegister}
            disabled={loading}
          >
            <Text style={styles.submitButtonText}>
              {loading ? 'Creating Account...' : 'Create Account'}
            </Text>
          </TouchableOpacity>

          {/* Sign In Link */}
          <TouchableOpacity style={styles.signInLink} onPress={() => router.back()}>
            <Text style={styles.signInLinkText}>
              Already have an account?{' '}
              <Text style={styles.signInLinkBold}>Sign In</Text>
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  header: {
    backgroundColor: theme.colors.primary,
    paddingHorizontal: theme.spacing.lg,
    paddingTop: theme.spacing.lg,
    paddingBottom: theme.spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
  },
  backButton: {
    padding: 4,
  },
  headerTitle: {
    fontSize: theme.fontSize.heading,
    fontWeight: '700',
    color: theme.colors.white,
  },
  headerSub: {
    fontSize: theme.fontSize.small,
    color: theme.colors.headerSub,
    marginTop: 2,
  },
  body: {
    flex: 1,
    padding: theme.spacing.md,
  },
  sectionLabel: {
    fontSize: theme.fontSize.body,
    fontWeight: '700',
    color: theme.colors.textDark,
    marginBottom: theme.spacing.sm,
    marginTop: theme.spacing.sm,
  },
  typeRow: {
    gap: theme.spacing.sm,
    marginBottom: theme.spacing.sm,
  },
  typeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
    paddingVertical: theme.spacing.md,
    paddingHorizontal: theme.spacing.md,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.white,
    borderWidth: 1.5,
    borderColor: theme.colors.border,
  },
  typeButtonActive: {
    backgroundColor: theme.colors.primary,
    borderColor: theme.colors.primary,
  },
  typeButtonLabels: {
    flex: 1,
  },
  typeButtonText: {
    fontSize: theme.fontSize.body,
    fontWeight: '700',
    color: theme.colors.textDark,
  },
  typeButtonTextActive: {
    color: theme.colors.white,
  },
  typeButtonDesc: {
    fontSize: theme.fontSize.small,
    color: theme.colors.textMuted,
    marginTop: 2,
  },
  typeButtonDescActive: {
    color: 'rgba(255,255,255,0.75)',
  },
  guestNote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs,
    paddingVertical: theme.spacing.sm,
    paddingHorizontal: theme.spacing.md,
    marginBottom: theme.spacing.sm,
  },
  guestNoteText: {
    fontSize: theme.fontSize.small,
    color: theme.colors.textMuted,
  },
  guestNoteLink: {
    color: theme.colors.primary,
    fontWeight: '600',
  },
  formCard: {
    backgroundColor: theme.colors.white,
    borderRadius: theme.radius.lg,
    padding: theme.spacing.md,
    borderWidth: 0.5,
    borderColor: theme.colors.border,
    marginBottom: theme.spacing.md,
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
  required: {
    color: theme.colors.red,
  },
  inputWrapper: {
    position: 'relative',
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
  inputWithAction: {
    paddingRight: 48,
  },
  eyeButton: {
    position: 'absolute',
    right: theme.spacing.md,
    top: 0,
    bottom: 0,
    justifyContent: 'center',
  },
  noticeBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: theme.spacing.sm,
    backgroundColor: theme.colors.lightBlue,
    padding: theme.spacing.md,
    borderRadius: theme.radius.md,
    marginBottom: theme.spacing.md,
  },
  noticeText: {
    flex: 1,
    fontSize: theme.fontSize.small,
    color: theme.colors.primary,
    lineHeight: 18,
  },
  submitButton: {
    backgroundColor: theme.colors.primary,
    borderRadius: theme.radius.md,
    paddingVertical: theme.spacing.md,
    alignItems: 'center',
    marginBottom: theme.spacing.md,
  },
  submitButtonDisabled: {
    backgroundColor: theme.colors.textMuted,
  },
  submitButtonText: {
    color: theme.colors.white,
    fontSize: theme.fontSize.subtitle,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  signInLink: {
    alignItems: 'center',
    paddingVertical: theme.spacing.sm,
  },
  signInLinkText: {
    fontSize: theme.fontSize.body,
    color: theme.colors.textMuted,
  },
  signInLinkBold: {
    color: theme.colors.primary,
    fontWeight: '700',
  },
});
