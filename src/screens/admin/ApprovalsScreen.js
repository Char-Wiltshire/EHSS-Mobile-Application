// ============================================================
// src/screens/admin/ApprovalsScreen.js
//
// CHANGES FROM PREVIOUS VERSION:
//   - Added silent auto-poll every 60s via useAutoRefresh.
//     New pending submissions appear automatically without
//     the admin having to manually pull to refresh.
//   - fetchPending accepts { silent } to suppress the loading
//     overlay during background / auto refreshes.
//   - handleRefresh updated to use silent mode so pull-to-refresh
//     only shows the RefreshControl spinner, not the full overlay.
//   - All other logic (bulk select, approve, reject) unchanged.
// ============================================================

import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '../../components/theme';
import { api } from '../../data/api';
import { useAutoRefresh } from '../../hooks/useAutoRefresh';

export default function ApprovalsScreen({ route }) {
  const user  = route.params?.user;
  const token = route.params?.token;

  const [pending,       setPending]       = useState([]);
  const [loading,       setLoading]       = useState(true);
  const [refreshing,    setRefreshing]    = useState(false);
  const [actioningId,   setActioningId]   = useState(null);
  const [bulkActioning, setBulkActioning] = useState(false);

  // ── Selection state ──────────────────────────────────────
  const [selectedIds, setSelectedIds] = useState(new Set());

  const allSelected  = pending.length > 0 && selectedIds.size === pending.length;
  const someSelected = selectedIds.size > 0 && selectedIds.size < pending.length;

  // ── Data fetch ────────────────────────────────────────────
  // silent=true  → skip loading overlay (auto-poll & pull-to-refresh)
  // silent=false → show loading overlay (initial mount only)
  const fetchPending = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    try {
      const data = await api.getSubmissions(token);
      setPending(data.filter((s) => s.status === 'pending'));
      setSelectedIds(new Set());
    } catch (error) {
      console.error('ApprovalsScreen: error fetching submissions', error);
      Alert.alert('Error', 'Could not load pending approvals.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [token]);

  useEffect(() => {
    fetchPending();
  }, [fetchPending]);

  // Pull-to-refresh — shows RefreshControl spinner only
  const handleRefresh = useCallback(() => {
    setRefreshing(true);
    fetchPending({ silent: true });
  }, [fetchPending]);

  // Auto-poll every 60s — completely silent, pauses when app is backgrounded
  useAutoRefresh(
    useCallback(() => fetchPending({ silent: true }), [fetchPending]),
    60_000
  );

  // ── Selection handlers ───────────────────────────────────

  const toggleSelect = (id) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleSelectAll = () => {
    if (allSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(pending.map((s) => s.id)));
    }
  };

  // ── Individual actions ───────────────────────────────────

  const handleApprove = (submission) => {
    Alert.alert(
      'Approve Submission',
      `Approve orientation for ${submission.people?.name}?\n\nA QR code will be generated automatically.`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Approve', onPress: () => approveOne(submission) },
      ]
    );
  };

  const handleReject = (submission) => {
    Alert.alert(
      'Reject Submission',
      `Reject orientation submission for ${submission.people?.name}?\n\nThey will be notified to resubmit.`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Reject', style: 'destructive', onPress: () => rejectOne(submission) },
      ]
    );
  };

  const approveOne = async (submission) => {
    setActioningId(submission.id);
    try {
      await api.approveSubmission(submission.id, user.id, token);
      setPending((prev) => prev.filter((s) => s.id !== submission.id));
      setSelectedIds((prev) => { const n = new Set(prev); n.delete(submission.id); return n; });
      Alert.alert('Approved ✅', `${submission.people?.name}'s submission has been approved.`);
    } catch (error) {
      console.error('ApprovalsScreen: approve error', error);
      Alert.alert('Error', 'Could not approve submission. Please try again.');
      fetchPending({ silent: true });
    } finally {
      setActioningId(null);
    }
  };

  const rejectOne = async (submission) => {
    setActioningId(submission.id);
    try {
      await api.rejectSubmission(submission.id, user.id, null, token);
      setPending((prev) => prev.filter((s) => s.id !== submission.id));
      setSelectedIds((prev) => { const n = new Set(prev); n.delete(submission.id); return n; });
      Alert.alert('Rejected', `${submission.people?.name}'s submission has been rejected.`);
    } catch (error) {
      console.error('ApprovalsScreen: reject error', error);
      Alert.alert('Error', 'Could not reject submission. Please try again.');
      fetchPending({ silent: true });
    } finally {
      setActioningId(null);
    }
  };

  // ── Bulk actions ─────────────────────────────────────────

  const handleBulkApprove = () => {
    const count = selectedIds.size;
    Alert.alert(
      'Approve Selected',
      `Approve ${count} submission${count > 1 ? 's' : ''}? QR codes will be generated for each person.`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: `Approve ${count}`, onPress: executeBulkApprove },
      ]
    );
  };

  const handleBulkReject = () => {
    const count = selectedIds.size;
    Alert.alert(
      'Reject Selected',
      `Reject ${count} submission${count > 1 ? 's' : ''}? Each person will be notified to resubmit.`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: `Reject ${count}`, style: 'destructive', onPress: executeBulkReject },
      ]
    );
  };

  const executeBulkApprove = async () => {
    setBulkActioning(true);
    const ids = Array.from(selectedIds);
    const submissions = pending.filter((s) => ids.includes(s.id));
    const results = { success: 0, failed: 0 };

    for (const submission of submissions) {
      try {
        await api.approveSubmission(submission.id, user.id, token);
        results.success++;
      } catch (error) {
        console.error(`ApprovalsScreen: bulk approve failed for ${submission.id}`, error);
        results.failed++;
      }
    }

    setBulkActioning(false);
    setSelectedIds(new Set());

    const msg = results.failed === 0
      ? `${results.success} submission${results.success > 1 ? 's' : ''} approved successfully.`
      : `${results.success} approved, ${results.failed} failed. Pull to refresh.`;

    Alert.alert('Bulk Approve Complete', msg);
    fetchPending({ silent: true });
  };

  const executeBulkReject = async () => {
    setBulkActioning(true);
    const ids = Array.from(selectedIds);
    const submissions = pending.filter((s) => ids.includes(s.id));
    const results = { success: 0, failed: 0 };

    for (const submission of submissions) {
      try {
        await api.rejectSubmission(submission.id, user.id, null, token);
        results.success++;
      } catch (error) {
        console.error(`ApprovalsScreen: bulk reject failed for ${submission.id}`, error);
        results.failed++;
      }
    }

    setBulkActioning(false);
    setSelectedIds(new Set());

    const msg = results.failed === 0
      ? `${results.success} submission${results.success > 1 ? 's' : ''} rejected.`
      : `${results.success} rejected, ${results.failed} failed. Pull to refresh.`;

    Alert.alert('Bulk Reject Complete', msg);
    fetchPending({ silent: true });
  };

  // ── Helpers ──────────────────────────────────────────────

  const getTimeAgo = (timestamp) => {
    if (!timestamp) return 'Unknown date';
    const now     = new Date();
    const then    = new Date(timestamp);
    const diffMs  = now - then;
    const diffMin = Math.floor(diffMs / 60000);
    const diffHr  = Math.floor(diffMs / 3600000);
    const diffDay = Math.floor(diffMs / 86400000);
    if (diffMin < 1)  return 'Just now';
    if (diffMin < 60) return `${diffMin}m ago`;
    if (diffHr  < 24) return `${diffHr}h ago`;
    if (diffDay < 7)  return `${diffDay}d ago`;
    return then.toLocaleDateString();
  };

  const getPersonTypeColor = (type) => {
    if (type === 'employee')   return theme.colors.primary;
    if (type === 'contractor') return '#E4A000';
    return theme.colors.green;
  };

  const getInitials = (name) => {
    if (!name) return '?';
    return name.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2);
  };

  const getSelectAllIcon = () => {
    if (allSelected)  return 'checkbox';
    if (someSelected) return 'remove-circle';
    return 'square-outline';
  };

  const getSelectAllColor = () =>
    (allSelected || someSelected) ? theme.colors.primary : theme.colors.textMuted;

  // ── Loading (initial only) ────────────────────────────────

  if (loading && !refreshing) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Approvals</Text>
        </View>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={theme.colors.primary} />
          <Text style={styles.loadingText}>Loading pending submissions...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Approvals</Text>
        <View style={styles.headerRight}>
          {pending.length > 0 && (
            <View style={styles.countBadge}>
              <Text style={styles.countBadgeText}>{pending.length}</Text>
            </View>
          )}
          <Text style={styles.headerSub}>
            {pending.length === 0 ? 'All clear' : `${pending.length} pending`}
          </Text>
        </View>
      </View>

      {/* Bulk loading overlay */}
      {bulkActioning && (
        <View style={styles.bulkLoadingBanner}>
          <ActivityIndicator size="small" color={theme.colors.white} />
          <Text style={styles.bulkLoadingText}>Processing selected submissions...</Text>
        </View>
      )}

      <ScrollView
        style={styles.body}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: selectedIds.size > 0 ? 100 : 24 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={theme.colors.primary}
          />
        }
      >
        {/* Empty state */}
        {pending.length === 0 ? (
          <View style={styles.emptyContainer}>
            <View style={styles.emptyIconWrap}>
              <Ionicons name="checkmark-done-circle" size={64} color={theme.colors.green} />
            </View>
            <Text style={styles.emptyTitle}>All Clear!</Text>
            <Text style={styles.emptyText}>
              There are no pending submissions right now.{'\n'}Pull down to refresh.
            </Text>
          </View>
        ) : (
          <>
            {/* Select All strip */}
            <View style={styles.selectAllRow}>
              <TouchableOpacity
                style={styles.selectAllButton}
                onPress={handleSelectAll}
                disabled={bulkActioning}
              >
                <Ionicons
                  name={getSelectAllIcon()}
                  size={22}
                  color={getSelectAllColor()}
                />
                <Text style={[styles.selectAllText, { color: getSelectAllColor() }]}>
                  {allSelected ? 'Deselect All' : 'Select All'}
                </Text>
              </TouchableOpacity>

              {selectedIds.size > 0 && (
                <Text style={styles.selectionCount}>
                  {selectedIds.size} of {pending.length} selected
                </Text>
              )}
            </View>

            {/* Info strip */}
            <View style={styles.infoStrip}>
              <Ionicons name="information-circle-outline" size={16} color={theme.colors.primary} />
              <Text style={styles.infoStripText}>
                Approving generates a QR code automatically. Select multiple to act in bulk.
              </Text>
            </View>

            {/* Submission cards */}
            {pending.map((submission) => {
              const isActioning = actioningId === submission.id;
              const isSelected  = selectedIds.has(submission.id);
              const typeColor   = getPersonTypeColor(submission.people?.type);

              return (
                <TouchableOpacity
                  key={submission.id}
                  style={[styles.card, isSelected && styles.cardSelected]}
                  onPress={() => toggleSelect(submission.id)}
                  activeOpacity={0.85}
                  disabled={bulkActioning || isActioning}
                >
                  {/* Card header row */}
                  <View style={styles.cardHeader}>
                    <View style={[styles.checkboxOuter, isSelected && styles.checkboxOuterActive]}>
                      {isSelected
                        ? <Ionicons name="checkmark" size={14} color={theme.colors.white} />
                        : null
                      }
                    </View>

                    <View style={[styles.avatar, { backgroundColor: typeColor + '20' }]}>
                      <Text style={[styles.avatarText, { color: typeColor }]}>
                        {getInitials(submission.people?.name)}
                      </Text>
                    </View>

                    <View style={styles.cardInfo}>
                      <Text style={styles.personName} numberOfLines={1}>
                        {submission.people?.name || 'Unknown'}
                      </Text>
                      <Text style={styles.orientationName} numberOfLines={1}>
                        {submission.orientations?.name || 'No orientation'}
                      </Text>
                    </View>

                    <View style={[styles.typeBadge, { backgroundColor: typeColor + '20' }]}>
                      <Text style={[styles.typeText, { color: typeColor }]}>
                        {submission.people?.type || 'N/A'}
                      </Text>
                    </View>
                  </View>

                  {/* Meta row */}
                  <View style={styles.metaRow}>
                    <View style={styles.metaItem}>
                      <Ionicons name="time-outline" size={14} color={theme.colors.textMuted} />
                      <Text style={styles.metaText}>
                        Submitted {getTimeAgo(submission.submitted_at)}
                      </Text>
                    </View>
                    <View style={styles.metaItem}>
                      <Ionicons name="mail-outline" size={14} color={theme.colors.textMuted} />
                      <Text style={styles.metaText} numberOfLines={1}>
                        {submission.people?.email || 'No email'}
                      </Text>
                    </View>
                  </View>

                  {/* Video progress bar */}
                  {submission.video_progress > 0 && (
                    <View style={styles.progressRow}>
                      <View style={styles.progressBar}>
                        <View
                          style={[
                            styles.progressFill,
                            { width: `${Math.min(submission.video_progress, 100)}%` },
                          ]}
                        />
                      </View>
                      <Text style={styles.progressText}>
                        {Math.round(submission.video_progress)}% video watched
                      </Text>
                    </View>
                  )}

                  {/* Individual action buttons */}
                  <View style={styles.actionRow}>
                    {isActioning ? (
                      <View style={styles.actioningContainer}>
                        <ActivityIndicator size="small" color={theme.colors.primary} />
                        <Text style={styles.actioningText}>Processing...</Text>
                      </View>
                    ) : (
                      <>
                        <TouchableOpacity
                          style={styles.rejectButton}
                          onPress={() => {
                            setSelectedIds((prev) => { const n = new Set(prev); n.delete(submission.id); return n; });
                            handleReject(submission);
                          }}
                          disabled={bulkActioning}
                        >
                          <Ionicons name="close" size={16} color={theme.colors.red} />
                          <Text style={styles.rejectButtonText}>Reject</Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                          style={styles.approveButton}
                          onPress={() => {
                            setSelectedIds((prev) => { const n = new Set(prev); n.delete(submission.id); return n; });
                            handleApprove(submission);
                          }}
                          disabled={bulkActioning}
                        >
                          <Ionicons name="checkmark" size={16} color={theme.colors.white} />
                          <Text style={styles.approveButtonText}>Approve</Text>
                        </TouchableOpacity>
                      </>
                    )}
                  </View>
                </TouchableOpacity>
              );
            })}
          </>
        )}
      </ScrollView>

      {/* Floating Bulk Action Bar */}
      {selectedIds.size > 0 && !bulkActioning && (
        <View style={styles.bulkBar}>
          <Text style={styles.bulkBarCount}>
            {selectedIds.size} selected
          </Text>
          <View style={styles.bulkBarActions}>
            <TouchableOpacity style={styles.bulkRejectBtn} onPress={handleBulkReject}>
              <Ionicons name="close-circle" size={18} color={theme.colors.red} />
              <Text style={styles.bulkRejectText}>Reject</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.bulkApproveBtn} onPress={handleBulkApprove}>
              <Ionicons name="checkmark-circle" size={18} color={theme.colors.white} />
              <Text style={styles.bulkApproveText}>Approve</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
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
    alignItems: 'flex-end',
    justifyContent: 'space-between',
  },
  headerTitle: {
    fontSize: theme.fontSize.heading,
    fontWeight: '700',
    color: theme.colors.white,
  },
  headerRight: {
    alignItems: 'flex-end',
    gap: 4,
  },
  countBadge: {
    backgroundColor: theme.colors.red,
    borderRadius: 12,
    minWidth: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  countBadgeText: {
    color: theme.colors.white,
    fontSize: theme.fontSize.small,
    fontWeight: '700',
  },
  headerSub: {
    fontSize: theme.fontSize.small,
    color: '#B5D4F4',
  },
  bulkLoadingBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    backgroundColor: theme.colors.primary,
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.sm,
    justifyContent: 'center',
  },
  bulkLoadingText: {
    color: theme.colors.white,
    fontSize: theme.fontSize.small,
    fontWeight: '600',
  },
  body: {
    flex: 1,
    padding: theme.spacing.md,
  },
  selectAllRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: theme.colors.white,
    borderRadius: theme.radius.md,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    marginBottom: theme.spacing.sm,
    borderWidth: 0.5,
    borderColor: theme.colors.border,
  },
  selectAllButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  selectAllText: {
    fontSize: theme.fontSize.body,
    fontWeight: '600',
  },
  selectionCount: {
    fontSize: theme.fontSize.small,
    color: theme.colors.textMuted,
  },
  infoStrip: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: theme.spacing.sm,
    backgroundColor: theme.colors.lightBlue,
    padding: theme.spacing.md,
    borderRadius: theme.radius.md,
    marginBottom: theme.spacing.md,
  },
  infoStripText: {
    flex: 1,
    fontSize: theme.fontSize.small,
    color: theme.colors.primary,
    lineHeight: 18,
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
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 80,
    paddingHorizontal: theme.spacing.xl,
  },
  emptyIconWrap: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: theme.colors.green + '15',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: theme.spacing.md,
  },
  emptyTitle: {
    fontSize: theme.fontSize.title,
    fontWeight: '700',
    color: theme.colors.textDark,
    marginBottom: theme.spacing.xs,
  },
  emptyText: {
    fontSize: theme.fontSize.body,
    color: theme.colors.textMuted,
    textAlign: 'center',
    lineHeight: 22,
  },
  card: {
    backgroundColor: theme.colors.white,
    borderRadius: theme.radius.md,
    padding: theme.spacing.md,
    marginBottom: theme.spacing.sm,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderLeftWidth: 4,
    borderLeftColor: '#E4A000',
  },
  cardSelected: {
    borderColor: theme.colors.primary,
    borderLeftColor: theme.colors.primary,
    backgroundColor: theme.colors.lightBlue,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    marginBottom: theme.spacing.sm,
  },
  checkboxOuter: {
    width: 22,
    height: 22,
    borderRadius: 5,
    borderWidth: 2,
    borderColor: theme.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.white,
    flexShrink: 0,
  },
  checkboxOuterActive: {
    backgroundColor: theme.colors.primary,
    borderColor: theme.colors.primary,
  },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  avatarText: {
    fontSize: theme.fontSize.body,
    fontWeight: '700',
  },
  cardInfo: {
    flex: 1,
  },
  personName: {
    fontSize: theme.fontSize.body,
    fontWeight: '700',
    color: theme.colors.textDark,
    marginBottom: 2,
  },
  orientationName: {
    fontSize: theme.fontSize.small,
    color: theme.colors.textMuted,
  },
  typeBadge: {
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 4,
    borderRadius: theme.radius.sm,
    flexShrink: 0,
  },
  typeText: {
    fontSize: theme.fontSize.small,
    fontWeight: '600',
    textTransform: 'capitalize',
  },
  metaRow: {
    gap: 4,
    marginBottom: theme.spacing.sm,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  metaText: {
    fontSize: theme.fontSize.small,
    color: theme.colors.textMuted,
    flex: 1,
  },
  progressRow: {
    marginBottom: theme.spacing.sm,
  },
  progressBar: {
    height: 5,
    backgroundColor: theme.colors.background,
    borderRadius: 3,
    overflow: 'hidden',
    marginBottom: 4,
  },
  progressFill: {
    height: '100%',
    backgroundColor: theme.colors.primary,
    borderRadius: 3,
  },
  progressText: {
    fontSize: theme.fontSize.small,
    color: theme.colors.textMuted,
  },
  actionRow: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
    paddingTop: theme.spacing.sm,
    borderTopWidth: 0.5,
    borderTopColor: theme.colors.border,
  },
  rejectButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radius.sm,
    borderWidth: 1.5,
    borderColor: theme.colors.red,
  },
  rejectButtonText: {
    fontSize: theme.fontSize.body,
    fontWeight: '700',
    color: theme.colors.red,
  },
  approveButton: {
    flex: 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radius.sm,
    backgroundColor: theme.colors.green,
  },
  approveButtonText: {
    fontSize: theme.fontSize.body,
    fontWeight: '700',
    color: theme.colors.white,
  },
  actioningContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing.sm,
    paddingVertical: theme.spacing.sm,
  },
  actioningText: {
    fontSize: theme.fontSize.body,
    color: theme.colors.textMuted,
  },
  bulkBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: theme.colors.white,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.md,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 8,
  },
  bulkBarCount: {
    fontSize: theme.fontSize.body,
    fontWeight: '700',
    color: theme.colors.textDark,
  },
  bulkBarActions: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
  },
  bulkRejectBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radius.sm,
    borderWidth: 1.5,
    borderColor: theme.colors.red,
  },
  bulkRejectText: {
    fontSize: theme.fontSize.body,
    fontWeight: '700',
    color: theme.colors.red,
  },
  bulkApproveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radius.sm,
    backgroundColor: theme.colors.green,
  },
  bulkApproveText: {
    fontSize: theme.fontSize.body,
    fontWeight: '700',
    color: theme.colors.white,
  },
});