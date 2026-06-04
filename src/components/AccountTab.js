// ============================================================
// src/components/AccountTab.js
// Shared account screen — used as the "Account" tab body for
// every role via re-export from app/(<role>)/account.js.
// ============================================================

import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '../theme';
import { api } from '../data/api';
import { useAuth } from '../auth/AuthContext';
import { getInitials } from '../utils/format';

export default function AccountTab() {
  const { user, logout } = useAuth();
  const [completedOrientations, setCompletedOrientations] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filter by `person_id` (integer from `people`), not `user?.id`
  // (UUID from `app_users`) — submissions are joined on the
  // former.
  useEffect(() => {
    if (!user?.token || !user?.person_id) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const submissions = await api.getSubmissions(user?.token);
        if (cancelled) return;
        const completed = submissions.filter(
          (s) => s.person_id === user?.person_id && s.status === 'approved'
        );
        setCompletedOrientations(completed);
      } catch (error) {
        if (!cancelled) console.error('[AccountTab] error fetching orientations:', error);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [user?.token, user?.person_id]);

  const handleLogout = () => {
    Alert.alert('Logout', 'Are you sure you want to logout?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Logout', style: 'destructive', onPress: logout },
    ]);
  };

  const getRoleLabel = (role) => {
    if (role === 'admin')   return 'Administrator';
    if (role === 'guard')   return 'Security Guard';
    if (role === 'visitor') return 'Visitor';
    return role;
  };

  // Whether to show the completed orientations section
  const showOrientations = user?.role === 'visitor';

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Account</Text>
        {user?.isGuest && (
          <View style={styles.guestBadge}>
            <Text style={styles.guestBadgeText}>Guest</Text>
          </View>
        )}
      </View>

      <ScrollView style={styles.body} showsVerticalScrollIndicator={false}>

        {/* Profile Card */}
        <View style={styles.profileCard}>
          <View style={styles.avatarLarge}>
            <Text style={styles.avatarLargeText}>{getInitials(user?.name)}</Text>
          </View>
          <Text style={styles.profileName}>{user?.name || 'User'}</Text>
          <View style={styles.roleBadge}>
            <Text style={styles.roleText}>{getRoleLabel(user?.role)}</Text>
          </View>
          {user?.isGuest && (
            <Text style={styles.guestNote}>
              Signed in as guest — orientations and QR codes are accessible.
            </Text>
          )}
        </View>

        {/* Account Information */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Account Information</Text>
          <View style={styles.infoCard}>
            <View style={styles.infoRow}>
              <Ionicons name="mail-outline" size={20} color={theme.colors.primary} />
              <View style={styles.infoContent}>
                <Text style={styles.infoLabel}>Email</Text>
                <Text style={styles.infoValue}>{user?.email || 'N/A'}</Text>
              </View>
            </View>

            <View style={styles.divider} />

            <View style={styles.infoRow}>
              <Ionicons name="shield-checkmark-outline" size={20} color={theme.colors.primary} />
              <View style={styles.infoContent}>
                <Text style={styles.infoLabel}>Role</Text>
                <Text style={styles.infoValue}>{getRoleLabel(user?.role)}</Text>
              </View>
            </View>

            {user?.person_id && (
              <>
                <View style={styles.divider} />
                <View style={styles.infoRow}>
                  <Ionicons name="finger-print-outline" size={20} color={theme.colors.primary} />
                  <View style={styles.infoContent}>
                    <Text style={styles.infoLabel}>Person ID</Text>
                    <Text style={styles.infoValue}>{user?.person_id}</Text>
                  </View>
                </View>
              </>
            )}
          </View>
        </View>

        {/* Completed Orientations (visitors only) */}
        {showOrientations && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>
              Completed Orientations ({completedOrientations.length})
            </Text>

            {loading ? (
              <View style={styles.loadingContainer}>
                <ActivityIndicator size="small" color={theme.colors.primary} />
              </View>
            ) : completedOrientations.length === 0 ? (
              <View style={styles.emptyCard}>
                <Ionicons name="school-outline" size={40} color={theme.colors.textMuted} />
                <Text style={styles.emptyText}>No completed orientations yet</Text>
              </View>
            ) : (
              <View style={styles.orientationsCard}>
                {completedOrientations.map((submission, index) => (
                  <View key={submission.id}>
                    <View style={styles.orientationItem}>
                      <View style={styles.orientationIconSmall}>
                        <Ionicons name="checkmark-circle" size={24} color={theme.colors.green} />
                      </View>
                      <View style={styles.orientationDetails}>
                        <Text style={styles.orientationName}>
                          {submission.orientations?.name || 'N/A'}
                        </Text>
                        <Text style={styles.orientationDate}>
                          Completed:{' '}
                          {submission.reviewed_at
                            ? new Date(submission.reviewed_at).toLocaleDateString()
                            : 'N/A'}
                        </Text>
                      </View>
                    </View>
                    {index < completedOrientations.length - 1 && (
                      <View style={styles.divider} />
                    )}
                  </View>
                ))}
              </View>
            )}
          </View>
        )}

        {/* Actions */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Actions</Text>

          <TouchableOpacity style={styles.actionButton}>
            <Ionicons name="settings-outline" size={22} color={theme.colors.textDark} />
            <Text style={styles.actionText}>Settings</Text>
            <Ionicons name="chevron-forward" size={20} color={theme.colors.textMuted} />
          </TouchableOpacity>

          <TouchableOpacity style={styles.actionButton}>
            <Ionicons name="help-circle-outline" size={22} color={theme.colors.textDark} />
            <Text style={styles.actionText}>Help & Support</Text>
            <Ionicons name="chevron-forward" size={20} color={theme.colors.textMuted} />
          </TouchableOpacity>

          <TouchableOpacity style={styles.actionButton}>
            <Ionicons name="information-circle-outline" size={22} color={theme.colors.textDark} />
            <Text style={styles.actionText}>About</Text>
            <Ionicons name="chevron-forward" size={20} color={theme.colors.textMuted} />
          </TouchableOpacity>
        </View>

        {/* Logout */}
        <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
          <Ionicons name="log-out-outline" size={22} color={theme.colors.white} />
          <Text style={styles.logoutText}>
            {user?.isGuest ? 'Exit Guest Session' : 'Logout'}
          </Text>
        </TouchableOpacity>

        <View style={styles.footer}>
          <Text style={styles.footerText}>EHSS App v1.0.0</Text>
          <Text style={styles.footerSubtext}>Powered by Clark & Mike</Text>
        </View>
      </ScrollView>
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
    justifyContent: 'space-between',
  },
  headerTitle: {
    fontSize: theme.fontSize.heading,
    fontWeight: '700',
    color: theme.colors.white,
  },
  guestBadge: {
    backgroundColor: 'rgba(255,255,255,0.25)',
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 4,
    borderRadius: theme.radius.sm,
  },
  guestBadgeText: {
    fontSize: theme.fontSize.small,
    color: theme.colors.white,
    fontWeight: '600',
  },
  body: {
    flex: 1,
    padding: theme.spacing.md,
  },
  profileCard: {
    backgroundColor: theme.colors.white,
    borderRadius: theme.radius.lg,
    padding: theme.spacing.lg,
    alignItems: 'center',
    marginBottom: theme.spacing.md,
    borderWidth: 0.5,
    borderColor: theme.colors.border,
  },
  avatarLarge: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: theme.colors.red,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: theme.spacing.md,
  },
  avatarLargeText: {
    color: theme.colors.white,
    fontSize: 32,
    fontWeight: '700',
  },
  profileName: {
    fontSize: theme.fontSize.title,
    fontWeight: '700',
    color: theme.colors.textDark,
    marginBottom: theme.spacing.xs,
  },
  roleBadge: {
    backgroundColor: theme.colors.lightBlue,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.xs,
    borderRadius: theme.radius.sm,
  },
  roleText: {
    fontSize: theme.fontSize.small,
    fontWeight: '600',
    color: theme.colors.primary,
  },
  guestNote: {
    fontSize: theme.fontSize.small,
    color: theme.colors.textMuted,
    textAlign: 'center',
    marginTop: theme.spacing.sm,
    lineHeight: 18,
    paddingHorizontal: theme.spacing.md,
  },
  section: {
    marginBottom: theme.spacing.md,
  },
  sectionTitle: {
    fontSize: theme.fontSize.body,
    fontWeight: '700',
    color: theme.colors.textDark,
    marginBottom: theme.spacing.sm,
  },
  infoCard: {
    backgroundColor: theme.colors.white,
    borderRadius: theme.radius.md,
    padding: theme.spacing.md,
    borderWidth: 0.5,
    borderColor: theme.colors.border,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
    paddingVertical: theme.spacing.xs,
  },
  infoContent: {
    flex: 1,
  },
  infoLabel: {
    fontSize: theme.fontSize.small,
    color: theme.colors.textMuted,
    marginBottom: 2,
  },
  infoValue: {
    fontSize: theme.fontSize.body,
    fontWeight: '600',
    color: theme.colors.textDark,
  },
  divider: {
    height: 1,
    backgroundColor: theme.colors.border,
    marginVertical: theme.spacing.sm,
  },
  loadingContainer: {
    backgroundColor: theme.colors.white,
    borderRadius: theme.radius.md,
    padding: theme.spacing.lg,
    alignItems: 'center',
    borderWidth: 0.5,
    borderColor: theme.colors.border,
  },
  emptyCard: {
    backgroundColor: theme.colors.white,
    borderRadius: theme.radius.md,
    padding: theme.spacing.xl,
    alignItems: 'center',
    borderWidth: 0.5,
    borderColor: theme.colors.border,
  },
  emptyText: {
    fontSize: theme.fontSize.body,
    color: theme.colors.textMuted,
    marginTop: theme.spacing.sm,
  },
  orientationsCard: {
    backgroundColor: theme.colors.white,
    borderRadius: theme.radius.md,
    padding: theme.spacing.md,
    borderWidth: 0.5,
    borderColor: theme.colors.border,
  },
  orientationItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
    paddingVertical: theme.spacing.xs,
  },
  orientationIconSmall: {
    width: 40,
    height: 40,
    borderRadius: theme.radius.sm,
    backgroundColor: theme.colors.green + '20',
    alignItems: 'center',
    justifyContent: 'center',
  },
  orientationDetails: {
    flex: 1,
  },
  orientationName: {
    fontSize: theme.fontSize.body,
    fontWeight: '600',
    color: theme.colors.textDark,
    marginBottom: 2,
  },
  orientationDate: {
    fontSize: theme.fontSize.small,
    color: theme.colors.textMuted,
  },
  actionButton: {
    backgroundColor: theme.colors.white,
    borderRadius: theme.radius.md,
    padding: theme.spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
    marginBottom: theme.spacing.sm,
    borderWidth: 0.5,
    borderColor: theme.colors.border,
  },
  actionText: {
    flex: 1,
    fontSize: theme.fontSize.body,
    fontWeight: '600',
    color: theme.colors.textDark,
  },
  logoutButton: {
    backgroundColor: theme.colors.red,
    borderRadius: theme.radius.md,
    padding: theme.spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing.sm,
    marginTop: theme.spacing.md,
  },
  logoutText: {
    fontSize: theme.fontSize.subtitle,
    fontWeight: '700',
    color: theme.colors.white,
  },
  footer: {
    alignItems: 'center',
    marginTop: theme.spacing.xl,
    marginBottom: theme.spacing.lg,
  },
  footerText: {
    fontSize: theme.fontSize.small,
    color: theme.colors.textMuted,
    marginBottom: 4,
  },
  footerSubtext: {
    fontSize: theme.fontSize.small,
    color: theme.colors.textMuted,
  },
});
