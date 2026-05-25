// ============================================================
// src/screens/guard/SearchScreen.js
//
// CHANGES FROM PREVIOUS VERSION:
//   - Replaced client-side filter() with server-side paginated
//     query via api.getPeoplePaginated()
//   - Shows all people on load (no search required first)
//   - Added debounced search (300ms) to avoid a round-trip on
//     every keystroke
//   - Uses FlatList + onEndReached for seamless infinite scroll
//   - "Load more" footer indicator while fetching next page
//   - Person detail modal unchanged — clearance logic preserved
// ============================================================

import React, { useEffect, useState, useCallback, useRef } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Alert,
  ActivityIndicator,
  Modal,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '../../components/theme';
import { api, PEOPLE_PAGE_SIZE } from '../../data/api';

// ── Single source of truth for type colours ───────────────────
const TYPE_COLORS = {
  employee:   theme.colors.primary,
  contractor: '#E4A000',
  visitor:    theme.colors.green,
};
const getTypeColor = (type) => TYPE_COLORS[type] || theme.colors.textMuted;

export default function SearchScreen({ route }) {
  const user  = route.params?.user;
  const token = route.params?.token;

  // ── People list state ─────────────────────────────────────
  const [people,         setPeople]         = useState([]);
  const [searchQuery,    setSearchQuery]    = useState('');
  const [loading,        setLoading]        = useState(true);   // initial load
  const [loadingMore,    setLoadingMore]    = useState(false);  // pagination
  const [currentPage,    setCurrentPage]    = useState(0);
  const [hasMore,        setHasMore]        = useState(true);
  const [total,          setTotal]          = useState(0);

  // ── Detail modal state ────────────────────────────────────
  const [selectedPerson,     setSelectedPerson]     = useState(null);
  const [personSubmissions,  setPersonSubmissions]  = useState([]);
  const [detailModalVisible, setDetailModalVisible] = useState(false);
  const [detailLoading,      setDetailLoading]      = useState(false);

  // ── Debounce ref ──────────────────────────────────────────
  // We store the debounce timer so we can cancel it when the
  // user types again before the 300ms window closes.
  const debounceRef = useRef(null);

  // ── Initial load ──────────────────────────────────────────
  useEffect(() => {
    loadPage({ query: '', page: 0, reset: true });
  }, []);

  // ── Debounced search ──────────────────────────────────────
  // Called every time the search input changes.
  // Waits 300ms after the user stops typing before firing.
  const handleSearchChange = (text) => {
    setSearchQuery(text);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      loadPage({ query: text, page: 0, reset: true });
    }, 300);
  };

  const clearSearch = () => {
    setSearchQuery('');
    if (debounceRef.current) clearTimeout(debounceRef.current);
    loadPage({ query: '', page: 0, reset: true });
  };

  // ── Core fetch function ───────────────────────────────────
  /**
   * @param {{ query: string, page: number, reset: boolean }} opts
   *   reset=true  → replace the list (new search or first load)
   *   reset=false → append to the list (next page)
   */
  const loadPage = useCallback(async ({ query, page, reset }) => {
    if (reset) {
      setLoading(true);
    } else {
      setLoadingMore(true);
    }

    try {
      const result = await api.getPeoplePaginated({ query, page, token });

      setPeople((prev) => reset ? result.data : [...prev, ...result.data]);
      setHasMore(result.hasMore);
      setTotal(result.total);
      setCurrentPage(page);
    } catch (error) {
      console.error('SearchScreen: loadPage error', error);
      Alert.alert('Error', 'Could not load people');
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, [token]);

  // ── Infinite scroll trigger ───────────────────────────────
  const handleEndReached = () => {
    if (!hasMore || loadingMore || loading) return;
    loadPage({ query: searchQuery, page: currentPage + 1, reset: false });
  };

  // ── Detail modal ──────────────────────────────────────────
  const viewPersonDetails = async (person) => {
    setSelectedPerson(person);
    setDetailLoading(true);
    setPersonSubmissions([]);
    setDetailModalVisible(true);

    try {
      const submissions = await api.getSubmissions(token);
      setPersonSubmissions(submissions.filter((s) => s.person_id === person.id));
    } catch (error) {
      console.error('SearchScreen: error fetching person details', error);
      Alert.alert('Error', 'Could not load person details');
    } finally {
      setDetailLoading(false);
    }
  };

  const grantManualEntry = () => {
    Alert.alert(
      'Grant Manual Entry',
      `Allow ${selectedPerson.name} to enter without a QR code?\n\nThis will be logged as a manual override.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Allow Entry',
          onPress: async () => {
            try {
              await api.logEntry(
                {
                  personId: selectedPerson.id,
                  batchId:  null,
                  guardId:  user.id,
                  result:   'authorized',
                  notes:    'Manual entry by guard',
                },
                token
              );
              Alert.alert('Entry Logged', `${selectedPerson.name}'s manual entry has been recorded.`);
              setDetailModalVisible(false);
            } catch (error) {
              console.error('SearchScreen: error logging entry', error);
              Alert.alert('Error', 'Could not log entry');
            }
          },
        },
      ]
    );
  };

  // ── Derived clearance status ──────────────────────────────
  const hasApprovedSubmission = personSubmissions.some((s) => s.status === 'approved');
  const pendingCount          = personSubmissions.filter((s) => s.status === 'pending').length;

  const getInitials = (name) => {
    if (!name) return '?';
    return name.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2);
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'approved': return theme.colors.green;
      case 'pending':  return '#E4A000';
      case 'rejected': return theme.colors.red;
      default:         return theme.colors.textMuted;
    }
  };

  // ── Render helpers ────────────────────────────────────────
  const renderPerson = ({ item: person }) => (
    <TouchableOpacity
      style={styles.personCard}
      onPress={() => viewPersonDetails(person)}
    >
      <View style={[styles.avatar, { backgroundColor: getTypeColor(person.type) + '20' }]}>
        <Text style={[styles.avatarText, { color: getTypeColor(person.type) }]}>
          {getInitials(person.name)}
        </Text>
      </View>

      <View style={styles.personInfo}>
        <Text style={styles.personName}>{person.name}</Text>
        <Text style={styles.personEmail}>{person.email}</Text>
        {person.id_number && (
          <Text style={styles.personMeta}>ID: {person.id_number}</Text>
        )}
        {person.company && (
          <Text style={styles.personMeta}>{person.company}</Text>
        )}
      </View>

      <View style={styles.personRight}>
        <View style={[styles.typeBadge, { backgroundColor: getTypeColor(person.type) + '20' }]}>
          <Text style={[styles.typeText, { color: getTypeColor(person.type) }]}>
            {person.type}
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={20} color={theme.colors.textMuted} />
      </View>
    </TouchableOpacity>
  );

  const renderFooter = () => {
    if (!loadingMore) return <View style={{ height: theme.spacing.xl }} />;
    return (
      <View style={styles.footerLoader}>
        <ActivityIndicator size="small" color={theme.colors.primary} />
        <Text style={styles.footerLoaderText}>Loading more...</Text>
      </View>
    );
  };

  const renderEmpty = () => {
    if (loading) return null;
    return (
      <View style={styles.emptyContainer}>
        <Ionicons name="people-outline" size={80} color={theme.colors.textMuted} />
        <Text style={styles.emptyTitle}>No Results</Text>
        <Text style={styles.emptyText}>
          {searchQuery
            ? `No people found matching "${searchQuery}"`
            : 'No people in the system yet'}
        </Text>
      </View>
    );
  };

  // ── Main render ───────────────────────────────────────────
  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Search People</Text>
        <Text style={styles.headerSub}>
          {loading ? 'Loading...' : `${total} people`}
        </Text>
      </View>

      {/* Search Bar */}
      <View style={styles.searchContainer}>
        <Ionicons name="search" size={20} color={theme.colors.textMuted} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search by name, email, ID, or company..."
          placeholderTextColor={theme.colors.textMuted}
          value={searchQuery}
          onChangeText={handleSearchChange}
          autoFocus
          returnKeyType="search"
        />
        {searchQuery.length > 0 && (
          <TouchableOpacity onPress={clearSearch} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <Ionicons name="close-circle" size={20} color={theme.colors.textMuted} />
          </TouchableOpacity>
        )}
      </View>

      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={theme.colors.primary} />
          <Text style={styles.loadingText}>Loading people...</Text>
        </View>
      ) : (
        <FlatList
          data={people}
          keyExtractor={(item) => String(item.id)}
          renderItem={renderPerson}
          ListEmptyComponent={renderEmpty}
          ListFooterComponent={renderFooter}
          onEndReached={handleEndReached}
          onEndReachedThreshold={0.3}
          contentContainerStyle={styles.listContent}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
        />
      )}

      {/* ── Person Detail Modal ───────────────────────────── */}
      <Modal
        visible={detailModalVisible}
        animationType="slide"
        onRequestClose={() => setDetailModalVisible(false)}
      >
        <SafeAreaView style={styles.modalSafe}>
          <View style={styles.modalHeader}>
            <TouchableOpacity onPress={() => setDetailModalVisible(false)}>
              <Ionicons name="close" size={28} color={theme.colors.white} />
            </TouchableOpacity>
            <Text style={styles.modalTitle}>Person Details</Text>
            <View style={{ width: 28 }} />
          </View>

          <ScrollView style={styles.modalBody} showsVerticalScrollIndicator={false}>
            {selectedPerson && (
              <>
                {/* Clearance Status Banner */}
                {detailLoading ? (
                  <View style={styles.statusBannerLoading}>
                    <ActivityIndicator size="small" color={theme.colors.primary} />
                    <Text style={styles.statusBannerLoadingText}>
                      Checking clearance status...
                    </Text>
                  </View>
                ) : (
                  <View
                    style={[
                      styles.statusBanner,
                      hasApprovedSubmission
                        ? styles.statusBannerCleared
                        : styles.statusBannerNotCleared,
                    ]}
                  >
                    <Ionicons
                      name={hasApprovedSubmission ? 'shield-checkmark' : 'shield-outline'}
                      size={32}
                      color={theme.colors.white}
                    />
                    <View style={styles.statusBannerText}>
                      <Text style={styles.statusBannerTitle}>
                        {hasApprovedSubmission ? 'Cleared for Entry' : 'Not Cleared'}
                      </Text>
                      <Text style={styles.statusBannerSub}>
                        {hasApprovedSubmission
                          ? 'Has at least one approved orientation'
                          : pendingCount > 0
                            ? `${pendingCount} orientation(s) pending admin review`
                            : 'No completed orientations on record'}
                      </Text>
                    </View>
                  </View>
                )}

                {/* Person Info Card */}
                <View style={styles.personDetailCard}>
                  <View style={[styles.avatarLarge, { backgroundColor: getTypeColor(selectedPerson.type) + '20' }]}>
                    <Text style={[styles.avatarLargeText, { color: getTypeColor(selectedPerson.type) }]}>
                      {getInitials(selectedPerson.name)}
                    </Text>
                  </View>
                  <Text style={styles.personDetailName}>{selectedPerson.name}</Text>
                  <View style={[styles.personDetailTypeBadge, { backgroundColor: getTypeColor(selectedPerson.type) + '20' }]}>
                    <Text style={[styles.personDetailTypeText, { color: getTypeColor(selectedPerson.type) }]}>
                      {selectedPerson.type}
                    </Text>
                  </View>
                </View>

                {/* Contact Info */}
                <View style={styles.infoSection}>
                  <Text style={styles.sectionTitle}>Contact Information</Text>
                  <View style={styles.infoRow}>
                    <Ionicons name="mail" size={18} color={theme.colors.primary} />
                    <Text style={styles.infoText}>{selectedPerson.email}</Text>
                  </View>
                  {selectedPerson.id_number && (
                    <View style={styles.infoRow}>
                      <Ionicons name="card" size={18} color={theme.colors.primary} />
                      <Text style={styles.infoText}>{selectedPerson.id_number}</Text>
                    </View>
                  )}
                  {selectedPerson.company && (
                    <View style={styles.infoRow}>
                      <Ionicons name="business" size={18} color={theme.colors.primary} />
                      <Text style={styles.infoText}>{selectedPerson.company}</Text>
                    </View>
                  )}
                  {selectedPerson.department && (
                    <View style={styles.infoRow}>
                      <Ionicons name="briefcase" size={18} color={theme.colors.primary} />
                      <Text style={styles.infoText}>{selectedPerson.department}</Text>
                    </View>
                  )}
                </View>

                {/* Orientations */}
                <View style={styles.infoSection}>
                  <Text style={styles.sectionTitle}>
                    Orientations ({personSubmissions.length})
                  </Text>
                  {detailLoading ? (
                    <ActivityIndicator size="small" color={theme.colors.primary} />
                  ) : personSubmissions.length === 0 ? (
                    <Text style={styles.noDataText}>No orientations on record</Text>
                  ) : (
                    personSubmissions.map((submission) => (
                      <View key={submission.id} style={styles.submissionCard}>
                        <View style={styles.submissionInfo}>
                          <Text style={styles.submissionName}>
                            {submission.orientations?.name || 'N/A'}
                          </Text>
                          <Text style={styles.submissionDate}>
                            {submission.submitted_at
                              ? new Date(submission.submitted_at).toLocaleDateString()
                              : 'Not submitted'}
                          </Text>
                        </View>
                        <View
                          style={[
                            styles.submissionStatusBadge,
                            { backgroundColor: getStatusColor(submission.status) + '20' },
                          ]}
                        >
                          <Text
                            style={[
                              styles.submissionStatusText,
                              { color: getStatusColor(submission.status) },
                            ]}
                          >
                            {submission.status}
                          </Text>
                        </View>
                      </View>
                    ))
                  )}
                </View>

                {/* Manual Entry */}
                {!detailLoading && (
                  <View style={styles.manualEntrySection}>
                    <View style={styles.manualEntryInfo}>
                      <Ionicons name="warning-outline" size={16} color={theme.colors.textMuted} />
                      <Text style={styles.manualEntryInfoText}>
                        Use manual entry only if the person cannot present a QR code and you have verified their identity.
                      </Text>
                    </View>
                    <TouchableOpacity
                      style={[
                        styles.manualEntryButton,
                        hasApprovedSubmission
                          ? styles.manualEntryButtonSecondary
                          : styles.manualEntryButtonWarning,
                      ]}
                      onPress={grantManualEntry}
                    >
                      <Ionicons name="log-in-outline" size={20} color={theme.colors.white} />
                      <Text style={styles.manualEntryText}>
                        {hasApprovedSubmission
                          ? 'Grant Manual Entry (Override)'
                          : 'Grant Manual Entry (No Clearance)'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                )}
              </>
            )}
          </ScrollView>
        </SafeAreaView>
      </Modal>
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
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.white,
    marginHorizontal: theme.spacing.md,
    marginTop: theme.spacing.md,
    marginBottom: theme.spacing.sm,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radius.md,
    borderWidth: 0.5,
    borderColor: theme.colors.border,
    gap: theme.spacing.sm,
  },
  searchInput: {
    flex: 1,
    fontSize: theme.fontSize.body,
    color: theme.colors.textDark,
  },
  listContent: {
    paddingHorizontal: theme.spacing.md,
    paddingTop: theme.spacing.xs,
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
    padding: theme.spacing.xl,
    marginTop: 60,
  },
  emptyTitle: {
    fontSize: theme.fontSize.title,
    fontWeight: '700',
    color: theme.colors.textDark,
    marginTop: theme.spacing.md,
    marginBottom: theme.spacing.xs,
  },
  emptyText: {
    fontSize: theme.fontSize.body,
    color: theme.colors.textMuted,
    textAlign: 'center',
    lineHeight: 22,
  },
  personCard: {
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
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  avatarText: {
    fontSize: theme.fontSize.subtitle,
    fontWeight: '700',
  },
  personInfo: {
    flex: 1,
  },
  personName: {
    fontSize: theme.fontSize.body,
    fontWeight: '700',
    color: theme.colors.textDark,
    marginBottom: 2,
  },
  personEmail: {
    fontSize: theme.fontSize.small,
    color: theme.colors.textMuted,
    marginBottom: 2,
  },
  personMeta: {
    fontSize: theme.fontSize.small,
    color: theme.colors.textMuted,
  },
  personRight: {
    alignItems: 'flex-end',
    gap: theme.spacing.xs,
    flexShrink: 0,
  },
  typeBadge: {
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 4,
    borderRadius: theme.radius.sm,
  },
  typeText: {
    fontSize: theme.fontSize.small,
    fontWeight: '600',
    textTransform: 'capitalize',
  },
  footerLoader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing.sm,
    paddingVertical: theme.spacing.lg,
  },
  footerLoaderText: {
    fontSize: theme.fontSize.small,
    color: theme.colors.textMuted,
  },

  // ── Modal ────────────────────────────────────────────────
  modalSafe: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  modalHeader: {
    backgroundColor: theme.colors.primary,
    paddingHorizontal: theme.spacing.lg,
    paddingTop: theme.spacing.lg,
    paddingBottom: theme.spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modalTitle: {
    fontSize: theme.fontSize.subtitle,
    fontWeight: '700',
    color: theme.colors.white,
  },
  modalBody: {
    flex: 1,
    padding: theme.spacing.md,
  },
  statusBannerLoading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    backgroundColor: theme.colors.white,
    padding: theme.spacing.md,
    borderRadius: theme.radius.md,
    marginBottom: theme.spacing.md,
    borderWidth: 0.5,
    borderColor: theme.colors.border,
    justifyContent: 'center',
  },
  statusBannerLoadingText: {
    fontSize: theme.fontSize.body,
    color: theme.colors.textMuted,
  },
  statusBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
    padding: theme.spacing.md,
    borderRadius: theme.radius.md,
    marginBottom: theme.spacing.md,
  },
  statusBannerCleared: {
    backgroundColor: theme.colors.green,
  },
  statusBannerNotCleared: {
    backgroundColor: theme.colors.red,
  },
  statusBannerText: { flex: 1 },
  statusBannerTitle: {
    fontSize: theme.fontSize.subtitle,
    fontWeight: '700',
    color: theme.colors.white,
    marginBottom: 2,
  },
  statusBannerSub: {
    fontSize: theme.fontSize.small,
    color: 'rgba(255,255,255,0.85)',
    lineHeight: 16,
  },
  personDetailCard: {
    backgroundColor: theme.colors.white,
    borderRadius: theme.radius.lg,
    padding: theme.spacing.lg,
    alignItems: 'center',
    marginBottom: theme.spacing.md,
    borderWidth: 0.5,
    borderColor: theme.colors.border,
  },
  avatarLarge: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: theme.spacing.md,
  },
  avatarLargeText: {
    fontSize: 28,
    fontWeight: '700',
  },
  personDetailName: {
    fontSize: theme.fontSize.title,
    fontWeight: '700',
    color: theme.colors.textDark,
    marginBottom: theme.spacing.xs,
  },
  personDetailTypeBadge: {
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.xs,
    borderRadius: theme.radius.sm,
  },
  personDetailTypeText: {
    fontSize: theme.fontSize.body,
    fontWeight: '600',
    textTransform: 'capitalize',
  },
  infoSection: {
    backgroundColor: theme.colors.white,
    borderRadius: theme.radius.md,
    padding: theme.spacing.md,
    marginBottom: theme.spacing.md,
    borderWidth: 0.5,
    borderColor: theme.colors.border,
  },
  sectionTitle: {
    fontSize: theme.fontSize.subtitle,
    fontWeight: '700',
    color: theme.colors.textDark,
    marginBottom: theme.spacing.sm,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    paddingVertical: theme.spacing.xs,
  },
  infoText: {
    flex: 1,
    fontSize: theme.fontSize.body,
    color: theme.colors.textDark,
  },
  noDataText: {
    fontSize: theme.fontSize.body,
    color: theme.colors.textMuted,
    textAlign: 'center',
    paddingVertical: theme.spacing.md,
  },
  submissionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: theme.spacing.sm,
    borderBottomWidth: 0.5,
    borderBottomColor: theme.colors.border,
  },
  submissionInfo: { flex: 1 },
  submissionName: {
    fontSize: theme.fontSize.body,
    fontWeight: '600',
    color: theme.colors.textDark,
    marginBottom: 2,
  },
  submissionDate: {
    fontSize: theme.fontSize.small,
    color: theme.colors.textMuted,
  },
  submissionStatusBadge: {
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 4,
    borderRadius: theme.radius.sm,
  },
  submissionStatusText: {
    fontSize: theme.fontSize.small,
    fontWeight: '600',
    textTransform: 'capitalize',
  },
  manualEntrySection: {
    marginBottom: theme.spacing.xl,
  },
  manualEntryInfo: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: theme.spacing.sm,
    backgroundColor: theme.colors.background,
    padding: theme.spacing.md,
    borderRadius: theme.radius.md,
    marginBottom: theme.spacing.sm,
    borderWidth: 0.5,
    borderColor: theme.colors.border,
  },
  manualEntryInfoText: {
    flex: 1,
    fontSize: theme.fontSize.small,
    color: theme.colors.textMuted,
    lineHeight: 18,
  },
  manualEntryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing.sm,
    paddingVertical: theme.spacing.md,
    borderRadius: theme.radius.md,
  },
  manualEntryButtonSecondary: {
    backgroundColor: theme.colors.textMuted,
  },
  manualEntryButtonWarning: {
    backgroundColor: '#E4A000',
  },
  manualEntryText: {
    fontSize: theme.fontSize.body,
    fontWeight: '700',
    color: theme.colors.white,
  },
});