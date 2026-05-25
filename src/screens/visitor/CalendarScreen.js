// ============================================================
// src/screens/visitor/CalendarScreen.js
//
// CHANGES FROM PREVIOUS VERSION:
//   - Added pull-to-refresh via RefreshControl.
//   - fetchEvents accepts { silent } to suppress the loading
//     overlay during pull-to-refresh.
//   - Loading overlay guard: loading && !refreshing.
//   - All other logic and styles preserved exactly.
// ============================================================

import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  TouchableOpacity,
  Modal,
  TextInput,
  Alert,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '../../components/theme';
import { api } from '../../data/api';

// ── Visit request status config ───────────────────────────────
const VISIT_STATUS = {
  pending: {
    color: '#E4A000',
    icon:  'time-outline',
    label: 'Pending Review',
  },
  confirmed: {
    color: theme.colors.green,
    icon:  'checkmark-circle',
    label: 'Confirmed',
  },
  cancelled: {
    color: theme.colors.red,
    icon:  'close-circle',
    label: 'Cancelled',
  },
};

// ── Helpers ───────────────────────────────────────────────────

const todayISO = () => {
  const d   = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

const isValidFutureDate = (dateStr) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const picked = new Date(dateStr + 'T00:00:00');
  const today  = new Date(); today.setHours(0, 0, 0, 0);
  return picked >= today;
};

export default function CalendarScreen({ route }) {
  const user = route.params?.user;

  const [events,         setEvents]         = useState([]);
  const [visitRequests,  setVisitRequests]  = useState([]);
  const [loading,        setLoading]        = useState(true);
  const [refreshing,     setRefreshing]     = useState(false);
  const [selectedFilter, setSelectedFilter] = useState('all');

  // Visit request modal state
  const [modalVisible, setModalVisible] = useState(false);
  const [visitDate,    setVisitDate]    = useState(todayISO());
  const [visitPurpose, setVisitPurpose] = useState('');
  const [submitting,   setSubmitting]   = useState(false);

  // ── Data fetch ────────────────────────────────────────────

  const fetchEvents = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    try {
      const [submissions, entryLogs, myVisits] = await Promise.all([
        api.getSubmissions(user.token),
        api.getEntryLogs(user.token),
        api.getMyVisitRequests(user.person_id, user.token),
      ]);

      const mySubmissions = submissions.filter((s) => s.person_id === user.person_id);
      const myEntryLogs   = entryLogs.filter((log) => log.person_id === user.person_id);

      // Orientation submission events
      const submissionEvents = mySubmissions.map((sub) => ({
        id:          `sub-${sub.id}`,
        type:        'orientation',
        title:       sub.orientations?.name || 'Orientation',
        status:      sub.status,
        date:        new Date(sub.reviewed_at || sub.submitted_at || sub.created_at),
        description: getSubmissionDescription(sub),
        icon:        'school',
        color:       getStatusColor(sub.status),
        sourceId:    sub.id,
      }));

      // Entry log events
      const entryEvents = myEntryLogs.map((log) => ({
        id:          `log-${log.id}`,
        type:        'entry',
        title:       'Plant Entry',
        status:      log.result,
        date:        new Date(log.timestamp),
        description: `Entry ${log.result} — ${log.batches?.name || 'General Entry'}`,
        icon:        log.result === 'authorized' ? 'checkmark-circle' : 'close-circle',
        color:       log.result === 'authorized' ? theme.colors.green : theme.colors.red,
        sourceId:    log.id,
      }));

      // Visit request events
      const visitEvents = myVisits.map((req) => ({
        id:          `visit-${req.id}`,
        type:        'visit',
        title:       'Visit Request',
        status:      req.status,
        date:        new Date(req.visit_date + 'T08:00:00'),
        description: req.purpose ? `Purpose: ${req.purpose}` : 'No purpose specified',
        icon:        VISIT_STATUS[req.status]?.icon || 'calendar',
        color:       VISIT_STATUS[req.status]?.color || theme.colors.textMuted,
        sourceId:    req.id,
        canDelete:   req.status === 'pending',
        adminNote:   req.notes,
      }));

      setVisitRequests(myVisits);

      const allEvents = [...submissionEvents, ...entryEvents, ...visitEvents];
      allEvents.sort((a, b) => b.date - a.date);
      setEvents(allEvents);
    } catch (error) {
      console.error('CalendarScreen: error fetching events', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user.token, user.person_id]);

  useEffect(() => { fetchEvents(); }, [fetchEvents]);

  const handleRefresh = useCallback(() => {
    setRefreshing(true);
    fetchEvents({ silent: true });
  }, [fetchEvents]);

  // ── Visit request submit ──────────────────────────────────

  const openVisitModal = () => {
    setVisitDate(todayISO());
    setVisitPurpose('');
    setModalVisible(true);
  };

  const handleSubmitVisit = async () => {
    if (!isValidFutureDate(visitDate)) {
      Alert.alert(
        'Invalid Date',
        'Please enter a valid date in YYYY-MM-DD format. The date must be today or in the future.'
      );
      return;
    }
    setSubmitting(true);
    try {
      await api.createVisitRequest(
        {
          personId:  user.person_id,
          visitDate: visitDate,
          purpose:   visitPurpose.trim() || null,
        },
        user.token
      );
      setModalVisible(false);
      Alert.alert(
        'Visit Request Submitted',
        'The admin team will review your request and confirm your visit date.'
      );
      fetchEvents({ silent: true });
    } catch (error) {
      console.error('CalendarScreen: error submitting visit request', error);
      Alert.alert('Error', 'Could not submit your visit request. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  // ── Delete pending visit request ──────────────────────────

  const handleDeleteVisit = (event) => {
    Alert.alert(
      'Cancel Visit Request',
      `Cancel your visit request for ${new Date(event.date).toLocaleDateString()}?`,
      [
        { text: 'Keep It', style: 'cancel' },
        {
          text: 'Cancel Request',
          style: 'destructive',
          onPress: async () => {
            try {
              await api.deleteVisitRequest(event.sourceId, user.token);
              fetchEvents({ silent: true });
            } catch (error) {
              console.error('CalendarScreen: error deleting visit', error);
              Alert.alert('Error', 'Could not cancel visit request.');
            }
          },
        },
      ]
    );
  };

  // ── Helpers ───────────────────────────────────────────────

  const getSubmissionDescription = (submission) => {
    switch (submission.status) {
      case 'approved': return 'Orientation completed and approved ✅';
      case 'pending':  return 'Waiting for admin review ⏳';
      case 'rejected': return 'Needs revision ⚠️';
      default:         return 'Orientation assigned';
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'approved': return theme.colors.green;
      case 'pending':  return '#E4A000';
      case 'rejected': return theme.colors.red;
      default:         return theme.colors.textMuted;
    }
  };

  const filterEvents = (evts) => {
    const now = new Date();
    switch (selectedFilter) {
      case 'upcoming':
        return evts.filter((e) => e.date >= now);
      case 'completed':
        return evts.filter(
          (e) => e.status === 'approved' || e.status === 'authorized' || e.status === 'confirmed'
        );
      case 'visits':
        return evts.filter((e) => e.type === 'visit');
      default:
        return evts;
    }
  };

  const filteredEvents = filterEvents(events);

  const groupEventsByDate = (evts) => {
    const grouped = {};
    evts.forEach((event) => {
      const dateKey = event.date.toDateString();
      if (!grouped[dateKey]) grouped[dateKey] = [];
      grouped[dateKey].push(event);
    });
    return grouped;
  };

  const groupedEvents = groupEventsByDate(filteredEvents);

  const getRelativeDate = (date) => {
    const today     = new Date();
    const yesterday = new Date(today); yesterday.setDate(yesterday.getDate() - 1);
    const tomorrow  = new Date(today); tomorrow.setDate(tomorrow.getDate() + 1);
    if (date.toDateString() === today.toDateString())     return 'Today';
    if (date.toDateString() === yesterday.toDateString()) return 'Yesterday';
    if (date.toDateString() === tomorrow.toDateString())  return 'Tomorrow';
    return date.toLocaleDateString('en-US', {
      weekday: 'long',
      month:   'short',
      day:     'numeric',
      year:    date.getFullYear() !== today.getFullYear() ? 'numeric' : undefined,
    });
  };

  const pendingVisits = visitRequests.filter((r) => r.status === 'pending').length;

  // ── Loading (initial only) ────────────────────────────────

  if (loading && !refreshing) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Calendar</Text>
        </View>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={theme.colors.primary} />
          <Text style={styles.loadingText}>Loading your schedule...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Calendar</Text>
        <Text style={styles.headerSub}>{events.length} Events</Text>
      </View>

      {/* Filter Tabs */}
      <View style={styles.filterContainer}>
        {[
          { key: 'all',       label: 'All' },
          { key: 'upcoming',  label: 'Upcoming' },
          { key: 'visits',    label: pendingVisits > 0 ? `Visits (${pendingVisits})` : 'Visits' },
          { key: 'completed', label: 'Done' },
        ].map((f) => (
          <TouchableOpacity
            key={f.key}
            style={[styles.filterTab, selectedFilter === f.key && styles.filterTabActive]}
            onPress={() => setSelectedFilter(f.key)}
          >
            <Text style={[styles.filterText, selectedFilter === f.key && styles.filterTextActive]}>
              {f.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <ScrollView
        style={styles.body}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={theme.colors.primary}
          />
        }
      >
        {filteredEvents.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Ionicons name="calendar-outline" size={80} color={theme.colors.textMuted} />
            <Text style={styles.emptyTitle}>No Events</Text>
            <Text style={styles.emptyText}>
              {selectedFilter === 'visits'
                ? 'Tap the + button to request a visit date'
                : 'Your orientation schedule and entry logs will appear here.'}
            </Text>
          </View>
        ) : (
          Object.keys(groupedEvents).map((dateKey) => {
            const dateEvents = groupedEvents[dateKey];
            const date       = new Date(dateKey);
            return (
              <View key={dateKey} style={styles.dateSection}>
                <Text style={styles.dateHeader}>{getRelativeDate(date)}</Text>
                {dateEvents.map((event) => (
                  <View key={event.id} style={styles.eventCard}>
                    <View style={[styles.eventIconContainer, { backgroundColor: event.color + '20' }]}>
                      <Ionicons name={event.icon} size={24} color={event.color} />
                    </View>
                    <View style={styles.eventInfo}>
                      <Text style={styles.eventTitle}>{event.title}</Text>
                      <Text style={styles.eventDescription}>{event.description}</Text>
                      {event.adminNote && (
                        <View style={styles.adminNoteBox}>
                          <Ionicons name="chatbubble-outline" size={12} color={theme.colors.primary} />
                          <Text style={styles.adminNoteText}>{event.adminNote}</Text>
                        </View>
                      )}
                      <Text style={styles.eventTime}>
                        {event.date.toLocaleTimeString('en-US', {
                          hour:   'numeric',
                          minute: '2-digit',
                          hour12: true,
                        })}
                      </Text>
                    </View>
                    <View style={styles.eventRight}>
                      <View style={[styles.eventTypeBadge, { backgroundColor: event.color + '15' }]}>
                        <Text style={[styles.eventTypeText, { color: event.color }]}>
                          {event.type === 'orientation' ? 'Orientation'
                            : event.type === 'visit' ? (VISIT_STATUS[event.status]?.label || 'Visit')
                            : 'Entry'}
                        </Text>
                      </View>
                      {event.type === 'visit' && event.canDelete && (
                        <TouchableOpacity
                          style={styles.cancelVisitButton}
                          onPress={() => handleDeleteVisit(event)}
                          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        >
                          <Ionicons name="close-circle-outline" size={20} color={theme.colors.red} />
                        </TouchableOpacity>
                      )}
                    </View>
                  </View>
                ))}
              </View>
            );
          })
        )}
        <View style={{ height: theme.spacing.xl }} />
      </ScrollView>

      {/* FAB */}
      <TouchableOpacity style={styles.fab} onPress={openVisitModal}>
        <Ionicons name="add" size={28} color={theme.colors.white} />
      </TouchableOpacity>

      {/* Visit Request Modal */}
      <Modal
        visible={modalVisible}
        animationType="slide"
        onRequestClose={() => setModalVisible(false)}
      >
        <SafeAreaView style={styles.modalSafe}>
          <View style={styles.modalHeader}>
            <TouchableOpacity onPress={() => setModalVisible(false)}>
              <Ionicons name="close" size={28} color={theme.colors.white} />
            </TouchableOpacity>
            <Text style={styles.modalTitle}>Request a Visit</Text>
            <TouchableOpacity onPress={handleSubmitVisit} disabled={submitting}>
              <Text style={[styles.saveButton, submitting && { opacity: 0.5 }]}>
                {submitting ? 'Sending...' : 'Submit'}
              </Text>
            </TouchableOpacity>
          </View>
          <ScrollView
            style={styles.modalBody}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            <View style={styles.infoBanner}>
              <Ionicons name="information-circle" size={20} color={theme.colors.primary} />
              <Text style={styles.infoBannerText}>
                Submit your intended visit date. The admin team will review and confirm your request.
                You'll see the status update here in your calendar.
              </Text>
            </View>
            <View style={styles.formGroup}>
              <Text style={styles.label}>
                Visit Date <Text style={styles.required}>*</Text>
              </Text>
              <TextInput
                style={styles.input}
                placeholder="YYYY-MM-DD"
                placeholderTextColor={theme.colors.textMuted}
                value={visitDate}
                onChangeText={setVisitDate}
                keyboardType="numeric"
                maxLength={10}
              />
              <Text style={styles.fieldHint}>Format: YYYY-MM-DD · Must be today or a future date</Text>
            </View>
            <View style={styles.formGroup}>
              <Text style={styles.label}>Purpose of Visit (optional)</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                placeholder="Briefly describe why you're visiting..."
                placeholderTextColor={theme.colors.textMuted}
                value={visitPurpose}
                onChangeText={setVisitPurpose}
                multiline
                numberOfLines={4}
                textAlignVertical="top"
              />
            </View>
          </ScrollView>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe:              { flex: 1, backgroundColor: theme.colors.background },
  header:            { backgroundColor: theme.colors.primary, paddingHorizontal: theme.spacing.lg, paddingTop: theme.spacing.lg, paddingBottom: theme.spacing.md },
  headerTitle:       { fontSize: theme.fontSize.heading, fontWeight: '700', color: theme.colors.white },
  headerSub:         { fontSize: theme.fontSize.small, color: '#B5D4F4', marginTop: 2 },
  filterContainer:   { flexDirection: 'row', backgroundColor: theme.colors.white, paddingHorizontal: theme.spacing.md, paddingVertical: theme.spacing.sm, gap: theme.spacing.sm, borderBottomWidth: 1, borderBottomColor: theme.colors.border },
  filterTab:         { flex: 1, paddingVertical: theme.spacing.xs + 2, alignItems: 'center', borderRadius: theme.radius.sm },
  filterTabActive:   { backgroundColor: theme.colors.primary },
  filterText:        { fontSize: 11, fontWeight: '600', color: theme.colors.textMuted },
  filterTextActive:  { color: theme.colors.white },
  body:              { flex: 1, padding: theme.spacing.md },
  loadingContainer:  { flex: 1, alignItems: 'center', justifyContent: 'center', gap: theme.spacing.md },
  loadingText:       { fontSize: theme.fontSize.body, color: theme.colors.textMuted },
  emptyContainer:    { alignItems: 'center', justifyContent: 'center', padding: theme.spacing.xl, marginTop: 60 },
  emptyTitle:        { fontSize: theme.fontSize.title, fontWeight: '700', color: theme.colors.textDark, marginTop: theme.spacing.md, marginBottom: theme.spacing.xs },
  emptyText:         { fontSize: theme.fontSize.body, color: theme.colors.textMuted, textAlign: 'center', lineHeight: 22 },
  dateSection:       { marginBottom: theme.spacing.lg },
  dateHeader:        { fontSize: theme.fontSize.subtitle, fontWeight: '700', color: theme.colors.textDark, marginBottom: theme.spacing.sm, paddingHorizontal: theme.spacing.xs },
  eventCard:         { backgroundColor: theme.colors.white, borderRadius: theme.radius.md, padding: theme.spacing.md, flexDirection: 'row', alignItems: 'flex-start', gap: theme.spacing.md, marginBottom: theme.spacing.sm, borderWidth: 0.5, borderColor: theme.colors.border },
  eventIconContainer:{ width: 48, height: 48, borderRadius: theme.radius.sm, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  eventInfo:         { flex: 1 },
  eventTitle:        { fontSize: theme.fontSize.body, fontWeight: '700', color: theme.colors.textDark, marginBottom: 4 },
  eventDescription:  { fontSize: theme.fontSize.small, color: theme.colors.textMuted, lineHeight: 18, marginBottom: 4 },
  adminNoteBox:      { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: theme.colors.lightBlue, paddingHorizontal: theme.spacing.sm, paddingVertical: 3, borderRadius: theme.radius.sm, marginBottom: 4 },
  adminNoteText:     { fontSize: theme.fontSize.small, color: theme.colors.primary, flex: 1 },
  eventTime:         { fontSize: theme.fontSize.small, color: theme.colors.textMuted, fontWeight: '600' },
  eventRight:        { alignItems: 'flex-end', gap: theme.spacing.xs, flexShrink: 0 },
  eventTypeBadge:    { paddingHorizontal: theme.spacing.sm, paddingVertical: 4, borderRadius: theme.radius.sm },
  eventTypeText:     { fontSize: theme.fontSize.small, fontWeight: '600' },
  cancelVisitButton: { marginTop: 4 },
  fab:               { position: 'absolute', bottom: theme.spacing.lg, right: theme.spacing.lg, width: 56, height: 56, borderRadius: 28, backgroundColor: theme.colors.primary, alignItems: 'center', justifyContent: 'center', elevation: 4, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.25, shadowRadius: 4 },
  modalSafe:         { flex: 1, backgroundColor: theme.colors.background },
  modalHeader:       { backgroundColor: theme.colors.primary, paddingHorizontal: theme.spacing.lg, paddingTop: theme.spacing.lg, paddingBottom: theme.spacing.md, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  modalTitle:        { fontSize: theme.fontSize.subtitle, fontWeight: '700', color: theme.colors.white },
  saveButton:        { fontSize: theme.fontSize.body, fontWeight: '700', color: theme.colors.white },
  modalBody:         { flex: 1, padding: theme.spacing.md },
  infoBanner:        { flexDirection: 'row', alignItems: 'flex-start', gap: theme.spacing.sm, backgroundColor: theme.colors.lightBlue, padding: theme.spacing.md, borderRadius: theme.radius.md, marginBottom: theme.spacing.md },
  infoBannerText:    { flex: 1, fontSize: theme.fontSize.small, color: theme.colors.primary, lineHeight: 18 },
  formGroup:         { marginBottom: theme.spacing.md },
  label:             { fontSize: theme.fontSize.body, fontWeight: '600', color: theme.colors.textDark, marginBottom: theme.spacing.xs },
  required:          { color: theme.colors.red },
  input:             { backgroundColor: theme.colors.white, borderRadius: theme.radius.sm, borderWidth: 1, borderColor: theme.colors.border, paddingHorizontal: theme.spacing.md, paddingVertical: theme.spacing.sm + 4, fontSize: theme.fontSize.body, color: theme.colors.textDark },
  textArea:          { minHeight: 100, paddingTop: theme.spacing.md },
  fieldHint:         { fontSize: theme.fontSize.small, color: theme.colors.textMuted, marginTop: 4, marginLeft: 2 },
});