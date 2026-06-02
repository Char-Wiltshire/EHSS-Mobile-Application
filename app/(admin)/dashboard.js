// ============================================================
// app/(admin)/dashboard.js
//
// CHANGES FROM PREVIOUS VERSION:
//   - Added silent auto-poll every 60s via useAutoRefresh.
//     Data refreshes automatically without showing the loading
//     overlay — no flicker, no battery waste when backgrounded.
//   - fetchData now accepts { silent } to suppress the loading
//     spinner during background/auto refreshes.
//   - handleRefresh updated to use silent mode so pull-to-refresh
//     only shows the RefreshControl spinner, not the full overlay.
// ============================================================

import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
  Platform,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { theme } from '../../src/components/theme';
import { api } from '../../src/data/api';
import { useAutoRefresh } from '../../src/hooks/useAutoRefresh';
import { useAuth } from '../../src/auth/AuthContext';

// ── Visit request status colours ─────────────────────────────
const VISIT_STATUS_COLOR = {
  pending:   '#E4A000',
  confirmed: theme.colors.green,
  cancelled: theme.colors.red,
};

export default function Dashboard() {
  const router = useRouter();
  const { user } = useAuth();
  const token = user?.token;

  const [people,         setPeople]         = useState([]);
  const [submissions,    setSubmissions]     = useState([]);
  const [entryLogs,      setEntryLogs]       = useState([]);
  const [visitRequests,  setVisitRequests]   = useState([]);
  const [loading,        setLoading]         = useState(true);
  const [refreshing,     setRefreshing]      = useState(false);
  const [actioningVisit, setActioningVisit]  = useState(null);

  // ── Data fetch ────────────────────────────────────────────
  // silent=true  → skip loading overlay (used by auto-poll & pull-to-refresh)
  // silent=false → show loading overlay (used on initial mount only)
  const fetchData = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    try {
      const [peopleData, submissionData, logData, visitData] = await Promise.all([
        api.getPeople(token),
        api.getSubmissions(token),
        api.getEntryLogs(token),
        api.getVisitRequests({ status: 'pending', token }),
      ]);
      setPeople(peopleData);
      setSubmissions(submissionData);
      setEntryLogs(logData);
      setVisitRequests(visitData);
    } catch (error) {
      console.error('[Dashboard] error fetching data', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [token]);

  // Initial load
  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Pull-to-refresh — shows RefreshControl spinner only
  const handleRefresh = useCallback(() => {
    setRefreshing(true);
    fetchData({ silent: true });
  }, [fetchData]);

  // Auto-poll every 60s — completely silent, pauses when app is backgrounded
  useAutoRefresh(
    useCallback(() => fetchData({ silent: true }), [fetchData]),
    60_000
  );

  // ── Visit request actions ─────────────────────────────────

  const handleVisitAction = (request, newStatus) => {
    const personName  = request.people?.name || 'this visitor';
    const visitDate   = new Date(request.visit_date + 'T00:00:00').toLocaleDateString('en-US', {
      weekday: 'long', month: 'long', day: 'numeric',
    });
    const isConfirm   = newStatus === 'confirmed';
    const actionLabel = isConfirm ? 'Confirm' : 'Cancel';
    const message     = isConfirm
      ? `Confirm ${personName}'s visit on ${visitDate}?`
      : `Cancel ${personName}'s visit request for ${visitDate}?`;

    if (Platform.OS === 'ios') {
      Alert.prompt(
        `${actionLabel} Visit`,
        `${message}\n\nOptional: add a note for the visitor.`,
        [
          { text: 'Dismiss', style: 'cancel' },
          {
            text: actionLabel,
            style: isConfirm ? 'default' : 'destructive',
            onPress: (note) => executeVisitAction(request.id, newStatus, note),
          },
        ],
        'plain-text'
      );
    } else {
      Alert.alert(
        `${actionLabel} Visit`,
        message,
        [
          { text: 'Dismiss', style: 'cancel' },
          {
            text: actionLabel,
            style: isConfirm ? 'default' : 'destructive',
            onPress: () => executeVisitAction(request.id, newStatus, null),
          },
        ]
      );
    }
  };

  const executeVisitAction = async (requestId, newStatus, note) => {
    setActioningVisit(requestId);
    try {
      await api.updateVisitRequestStatus(requestId, newStatus, note || null, token);
      setVisitRequests((prev) => prev.filter((r) => r.id !== requestId));
    } catch (error) {
      console.error('[Dashboard] visit action error', error);
      Alert.alert('Error', 'Could not update visit request. Please try again.');
    } finally {
      setActioningVisit(null);
    }
  };

  // ── Derived values ────────────────────────────────────────
  const today = new Date().toDateString();

  const pendingSubmissions = submissions.filter((s) => s.status === 'pending');
  const todayLogs          = entryLogs.filter((l) => new Date(l.timestamp).toDateString() === today);
  const authorizedToday    = todayLogs.filter((l) => l.result === 'authorized').length;
  const deniedToday        = todayLogs.filter((l) => l.result === 'denied').length;
  const recentLogs         = entryLogs.slice(0, 5);

  const upcomingVisits = visitRequests
    .filter((r) => {
      const d = new Date(r.visit_date + 'T00:00:00');
      return d >= new Date(new Date().setHours(0, 0, 0, 0));
    })
    .slice(0, 5);

  const getInitials = (name) => {
    if (!name) return '?';
    return name.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2);
  };

  const STATS = [
    {
      label: 'Total People',
      value: people.length,
      color: theme.colors.primary,
      icon:  'people',
      sub:   `${people.filter((p) => p.type === 'employee').length} emp · ${people.filter((p) => p.type === 'visitor').length} visitors`,
    },
    {
      label: 'Pending Approvals',
      value: pendingSubmissions.length,
      color: '#E4A000',
      icon:  'time',
      sub:   'Needs review',
    },
    {
      label: 'Authorized Today',
      value: authorizedToday,
      color: theme.colors.green,
      icon:  'checkmark-circle',
      sub:   'Gate entries',
    },
    {
      label: 'Visit Requests',
      value: visitRequests.length,
      color: theme.colors.primary,
      icon:  'calendar',
      sub:   'Pending confirmation',
    },
  ];

  // ── Loading (initial only — not shown during auto-poll or pull-to-refresh) ──
  if (loading && !refreshing) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.header}>
          <View>
            <Text style={styles.headerTitle}>Dashboard</Text>
            <Text style={styles.headerSub}>Welcome back, {user?.name}</Text>
          </View>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{getInitials(user?.name)}</Text>
          </View>
        </View>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={theme.colors.primary} />
          <Text style={styles.loadingText}>Loading dashboard...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>Dashboard</Text>
          <Text style={styles.headerSub}>Welcome back, {user?.name}</Text>
        </View>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{getInitials(user?.name)}</Text>
        </View>
      </View>

      <ScrollView
        style={styles.body}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 24 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={theme.colors.primary}
          />
        }
      >
        {/* ── Stat Grid ──────────────────────────────────── */}
        <View style={styles.statsGrid}>
          {STATS.map((stat) => (
            <View key={stat.label} style={styles.statCard}>
              <View style={[styles.statIconWrap, { backgroundColor: stat.color + '15' }]}>
                <Ionicons name={stat.icon} size={20} color={stat.color} />
              </View>
              <Text style={[styles.statValue, { color: stat.color }]}>{stat.value}</Text>
              <Text style={styles.statLabel}>{stat.label}</Text>
              <Text style={styles.statSub}>{stat.sub}</Text>
            </View>
          ))}
        </View>

        {/* ── Pending Approvals Summary ───────────────────── */}
        {pendingSubmissions.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Pending Approvals</Text>
            <View style={styles.approvalSummaryCard}>
              <View style={styles.approvalSummaryLeft}>
                <View style={styles.approvalBadge}>
                  <Text style={styles.approvalBadgeText}>{pendingSubmissions.length}</Text>
                </View>
                <View>
                  <Text style={styles.approvalSummaryTitle}>
                    {pendingSubmissions.length === 1
                      ? '1 submission awaiting review'
                      : `${pendingSubmissions.length} submissions awaiting review`}
                  </Text>
                  <Text style={styles.approvalSummaryBody}>
                    Approve to generate QR codes for entry.
                  </Text>
                </View>
              </View>
              <TouchableOpacity
                style={styles.goToApprovalsBtn}
                onPress={() => router.push('/(admin)/approvals')}
              >
                <Text style={styles.goToApprovalsBtnText}>Review</Text>
                <Ionicons name="chevron-forward" size={16} color={theme.colors.white} />
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* ── Upcoming Visit Requests ─────────────────────── */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Upcoming Visit Requests</Text>
            {visitRequests.length > 5 && (
              <Text style={styles.seeAllText}>{visitRequests.length} total pending</Text>
            )}
          </View>

          {visitRequests.length === 0 ? (
            <View style={styles.emptyCard}>
              <Ionicons name="calendar-outline" size={36} color={theme.colors.textMuted} />
              <Text style={styles.emptyCardText}>No pending visit requests.</Text>
            </View>
          ) : (
            <>
              {upcomingVisits.map((request) => {
                const isActioning = actioningVisit === request.id;
                const visitDate   = new Date(request.visit_date + 'T00:00:00');
                const isToday     = visitDate.toDateString() === today;
                const isTomorrow  = (() => {
                  const tom = new Date(); tom.setDate(tom.getDate() + 1);
                  return visitDate.toDateString() === tom.toDateString();
                })();

                const dateLabel = isToday
                  ? 'Today'
                  : isTomorrow
                    ? 'Tomorrow'
                    : visitDate.toLocaleDateString('en-US', {
                        weekday: 'short', month: 'short', day: 'numeric',
                      });

                return (
                  <View key={request.id} style={styles.visitCard}>
                    <View style={[
                      styles.visitDateBadge,
                      isToday && styles.visitDateBadgeToday,
                    ]}>
                      <Text style={[
                        styles.visitDateBadgeText,
                        isToday && styles.visitDateBadgeTextToday,
                      ]}>
                        {dateLabel}
                      </Text>
                    </View>

                    <View style={styles.visitInfo}>
                      <View style={styles.visitPersonRow}>
                        <View style={styles.visitAvatar}>
                          <Text style={styles.visitAvatarText}>
                            {getInitials(request.people?.name)}
                          </Text>
                        </View>
                        <View style={styles.visitPersonInfo}>
                          <Text style={styles.visitPersonName}>
                            {request.people?.name || 'Unknown'}
                          </Text>
                          <Text style={styles.visitPersonMeta}>
                            {request.people?.type || 'visitor'}
                            {request.people?.company ? ` · ${request.people.company}` : ''}
                          </Text>
                        </View>
                      </View>

                      {request.purpose && (
                        <Text style={styles.visitPurpose} numberOfLines={2}>
                          {request.purpose}
                        </Text>
                      )}
                    </View>

                    {isActioning ? (
                      <ActivityIndicator size="small" color={theme.colors.primary} style={styles.visitActionLoader} />
                    ) : (
                      <View style={styles.visitActions}>
                        <TouchableOpacity
                          style={styles.visitConfirmBtn}
                          onPress={() => handleVisitAction(request, 'confirmed')}
                        >
                          <Ionicons name="checkmark" size={16} color={theme.colors.white} />
                          <Text style={styles.visitConfirmBtnText}>Confirm</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={styles.visitCancelBtn}
                          onPress={() => handleVisitAction(request, 'cancelled')}
                        >
                          <Ionicons name="close" size={16} color={theme.colors.red} />
                        </TouchableOpacity>
                      </View>
                    )}
                  </View>
                );
              })}

              {visitRequests.length > 5 && (
                <View style={styles.moreVisitsNote}>
                  <Ionicons name="information-circle-outline" size={14} color={theme.colors.textMuted} />
                  <Text style={styles.moreVisitsText}>
                    +{visitRequests.length - 5} more pending visit requests not shown above.
                    Pull down to refresh.
                  </Text>
                </View>
              )}
            </>
          )}
        </View>

        {/* ── Recent Entries ──────────────────────────────── */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Recent Entries</Text>
            <TouchableOpacity onPress={() => router.push('/(admin)/logs')}>
              <Text style={styles.seeAllText}>See All</Text>
            </TouchableOpacity>
          </View>

          {recentLogs.length === 0 ? (
            <View style={styles.emptyCard}>
              <Ionicons name="list-outline" size={36} color={theme.colors.textMuted} />
              <Text style={styles.emptyCardText}>No entry logs yet.</Text>
            </View>
          ) : (
            recentLogs.map((log) => {
              const isAuthorized = log.result === 'authorized';
              const resultColor  = isAuthorized ? theme.colors.green : theme.colors.red;
              return (
                <View key={log.id} style={styles.logCard}>
                  <View style={[styles.logIconWrap, { backgroundColor: resultColor + '15' }]}>
                    <Ionicons
                      name={isAuthorized ? 'checkmark-circle' : 'close-circle'}
                      size={20}
                      color={resultColor}
                    />
                  </View>

                  <View style={styles.logInfo}>
                    <Text style={styles.logName}>{log.people?.name || 'Unknown'}</Text>
                    <Text style={styles.logTime}>
                      {new Date(log.timestamp).toLocaleString()}
                    </Text>
                  </View>

                  <View style={[styles.logResultBadge, { backgroundColor: resultColor + '15' }]}>
                    <Text style={[styles.logResultText, { color: resultColor }]}>
                      {isAuthorized ? 'Authorized' : 'Denied'}
                    </Text>
                  </View>
                </View>
              );
            })
          )}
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
  headerSub: {
    fontSize: theme.fontSize.small,
    color: '#B5D4F4',
    marginTop: 2,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: theme.colors.red,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: theme.colors.white,
    fontWeight: '700',
    fontSize: theme.fontSize.small,
  },
  body: {
    flex: 1,
    padding: theme.spacing.md,
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing.md,
  },
  loadingText: {
    fontSize: theme.fontSize.body,
    color: theme.colors.textMuted,
  },

  // ── Stat Grid ─────────────────────────────────────────────
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.sm,
    marginBottom: theme.spacing.md,
  },
  statCard: {
    backgroundColor: theme.colors.white,
    borderRadius: theme.radius.md,
    padding: theme.spacing.md,
    borderWidth: 0.5,
    borderColor: theme.colors.border,
    width: '47.5%',
  },
  statIconWrap: {
    width: 36,
    height: 36,
    borderRadius: theme.radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: theme.spacing.sm,
  },
  statValue: {
    fontSize: 28,
    fontWeight: '700',
    marginBottom: 2,
  },
  statLabel: {
    fontSize: theme.fontSize.small,
    fontWeight: '600',
    color: theme.colors.textDark,
    marginBottom: 2,
  },
  statSub: {
    fontSize: 11,
    color: theme.colors.textMuted,
  },

  // ── Section ───────────────────────────────────────────────
  section: {
    marginBottom: theme.spacing.md,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: theme.spacing.sm,
  },
  sectionTitle: {
    fontSize: theme.fontSize.body,
    fontWeight: '700',
    color: theme.colors.textDark,
    marginBottom: theme.spacing.sm,
  },
  seeAllText: {
    fontSize: theme.fontSize.small,
    fontWeight: '600',
    color: theme.colors.primary,
    marginBottom: theme.spacing.sm,
  },

  // ── Approval Summary Card ─────────────────────────────────
  approvalSummaryCard: {
    backgroundColor: '#FFF8E7',
    borderRadius: theme.radius.md,
    padding: theme.spacing.md,
    borderWidth: 1,
    borderColor: '#E4A000' + '40',
    borderLeftWidth: 4,
    borderLeftColor: '#E4A000',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing.sm,
  },
  approvalSummaryLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
    flex: 1,
  },
  approvalBadge: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#E4A000',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  approvalBadgeText: {
    color: theme.colors.white,
    fontSize: theme.fontSize.title,
    fontWeight: '700',
  },
  approvalSummaryTitle: {
    fontSize: theme.fontSize.body,
    fontWeight: '700',
    color: theme.colors.textDark,
    marginBottom: 2,
  },
  approvalSummaryBody: {
    fontSize: theme.fontSize.small,
    color: theme.colors.textMuted,
  },
  goToApprovalsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#E4A000',
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radius.sm,
    flexShrink: 0,
  },
  goToApprovalsBtnText: {
    color: theme.colors.white,
    fontSize: theme.fontSize.small,
    fontWeight: '700',
  },

  // ── Visit Request Cards ───────────────────────────────────
  visitCard: {
    backgroundColor: theme.colors.white,
    borderRadius: theme.radius.md,
    padding: theme.spacing.md,
    marginBottom: theme.spacing.sm,
    borderWidth: 0.5,
    borderColor: theme.colors.border,
    borderLeftWidth: 4,
    borderLeftColor: theme.colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  visitDateBadge: {
    backgroundColor: theme.colors.lightBlue,
    borderRadius: theme.radius.sm,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: theme.spacing.xs,
    alignItems: 'center',
    minWidth: 64,
    flexShrink: 0,
  },
  visitDateBadgeToday: {
    backgroundColor: theme.colors.primary,
  },
  visitDateBadgeText: {
    fontSize: theme.fontSize.small,
    fontWeight: '700',
    color: theme.colors.primary,
    textAlign: 'center',
  },
  visitDateBadgeTextToday: {
    color: theme.colors.white,
  },
  visitInfo: {
    flex: 1,
  },
  visitPersonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    marginBottom: 4,
  },
  visitAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: theme.colors.lightBlue,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  visitAvatarText: {
    fontSize: theme.fontSize.small,
    fontWeight: '700',
    color: theme.colors.primary,
  },
  visitPersonInfo: {
    flex: 1,
  },
  visitPersonName: {
    fontSize: theme.fontSize.body,
    fontWeight: '700',
    color: theme.colors.textDark,
  },
  visitPersonMeta: {
    fontSize: theme.fontSize.small,
    color: theme.colors.textMuted,
    textTransform: 'capitalize',
  },
  visitPurpose: {
    fontSize: theme.fontSize.small,
    color: theme.colors.textMuted,
    fontStyle: 'italic',
    lineHeight: 16,
    marginTop: 2,
  },
  visitActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs,
    flexShrink: 0,
  },
  visitConfirmBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: theme.colors.green,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 6,
    borderRadius: theme.radius.sm,
  },
  visitConfirmBtnText: {
    fontSize: theme.fontSize.small,
    fontWeight: '700',
    color: theme.colors.white,
  },
  visitCancelBtn: {
    width: 32,
    height: 32,
    borderRadius: theme.radius.sm,
    borderWidth: 1.5,
    borderColor: theme.colors.red,
    alignItems: 'center',
    justifyContent: 'center',
  },
  visitActionLoader: {
    width: 80,
    flexShrink: 0,
  },
  moreVisitsNote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: theme.spacing.xs,
  },
  moreVisitsText: {
    fontSize: theme.fontSize.small,
    color: theme.colors.textMuted,
    flex: 1,
    lineHeight: 16,
  },

  // ── Empty card ────────────────────────────────────────────
  emptyCard: {
    backgroundColor: theme.colors.white,
    borderRadius: theme.radius.md,
    padding: theme.spacing.xl,
    alignItems: 'center',
    borderWidth: 0.5,
    borderColor: theme.colors.border,
    gap: theme.spacing.sm,
  },
  emptyCardText: {
    fontSize: theme.fontSize.body,
    color: theme.colors.textMuted,
  },

  // ── Log cards ─────────────────────────────────────────────
  logCard: {
    backgroundColor: theme.colors.white,
    borderRadius: theme.radius.md,
    padding: theme.spacing.md,
    borderWidth: 0.5,
    borderColor: theme.colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    marginBottom: theme.spacing.sm,
  },
  logIconWrap: {
    width: 40,
    height: 40,
    borderRadius: theme.radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  logInfo: {
    flex: 1,
  },
  logName: {
    fontSize: theme.fontSize.body,
    fontWeight: '600',
    color: theme.colors.textDark,
    marginBottom: 2,
  },
  logTime: {
    fontSize: theme.fontSize.small,
    color: theme.colors.textMuted,
  },
  logResultBadge: {
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 4,
    borderRadius: theme.radius.sm,
    flexShrink: 0,
  },
  logResultText: {
    fontSize: theme.fontSize.small,
    fontWeight: '700',
  },
});
