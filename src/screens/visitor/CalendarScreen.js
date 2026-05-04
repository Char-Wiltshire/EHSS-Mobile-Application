// ============================================================
// src/screens/visitor/CalendarScreen.js
// BUG FIX: All person_id comparisons now use user.person_id
// (integer from people table), not user.id (UUID from app_users).
// ============================================================

import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  SafeAreaView,
  ActivityIndicator,
  TouchableOpacity,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '../../components/theme';
import { api } from '../../data/api';

export default function CalendarScreen({ route }) {
  const user = route.params?.user;
  const [events,         setEvents]         = useState([]);
  const [loading,        setLoading]        = useState(true);
  const [selectedFilter, setSelectedFilter] = useState('all');

  useEffect(() => {
    fetchEvents();
  }, []);

  const fetchEvents = async () => {
    try {
      const [submissions, entryLogs] = await Promise.all([
        api.getSubmissions(user.token),
        api.getEntryLogs(user.token),
      ]);

      // ── FIX: filter by person_id (integer), NOT user.id (UUID) ──
      const mySubmissions = submissions.filter((s) => s.person_id === user.person_id);
      const myEntryLogs   = entryLogs.filter((log) => log.person_id === user.person_id);

      const submissionEvents = mySubmissions.map((sub) => ({
        id:          `sub-${sub.id}`,
        type:        'orientation',
        title:       sub.orientations?.name || 'Orientation',
        status:      sub.status,
        date:        new Date(sub.reviewed_at || sub.submitted_at || sub.created_at),
        description: getSubmissionDescription(sub),
        icon:        'school',
        color:       getStatusColor(sub.status),
      }));

      const entryEvents = myEntryLogs.map((log) => ({
        id:          `log-${log.id}`,
        type:        'entry',
        title:       'Plant Entry',
        status:      log.result,
        date:        new Date(log.timestamp),
        description: `Entry ${log.result} - ${log.batches?.name || 'General Entry'}`,
        icon:        log.result === 'authorized' ? 'checkmark-circle' : 'close-circle',
        color:       log.result === 'authorized' ? theme.colors.green : theme.colors.red,
      }));

      const allEvents = [...submissionEvents, ...entryEvents];
      allEvents.sort((a, b) => b.date - a.date);

      setEvents(allEvents);
    } catch (error) {
      console.error('Error fetching events:', error);
    } finally {
      setLoading(false);
    }
  };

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
      case 'upcoming':  return evts.filter((e) => e.date > now);
      case 'completed': return evts.filter(
        (e) => e.status === 'approved' || e.status === 'authorized'
      );
      default: return evts;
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

  if (loading) {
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
        {['all', 'upcoming', 'completed'].map((f) => (
          <TouchableOpacity
            key={f}
            style={[styles.filterTab, selectedFilter === f && styles.filterTabActive]}
            onPress={() => setSelectedFilter(f)}
          >
            <Text style={[styles.filterText, selectedFilter === f && styles.filterTextActive]}>
              {f.charAt(0).toUpperCase() + f.slice(1)}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <ScrollView style={styles.body} showsVerticalScrollIndicator={false}>
        {filteredEvents.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Ionicons name="calendar-outline" size={80} color={theme.colors.textMuted} />
            <Text style={styles.emptyTitle}>No Events</Text>
            <Text style={styles.emptyText}>
              Your orientation schedule and entry logs will appear here.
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
                      <Text style={styles.eventTime}>
                        {event.date.toLocaleTimeString('en-US', {
                          hour:   'numeric',
                          minute: '2-digit',
                          hour12: true,
                        })}
                      </Text>
                    </View>

                    <View style={[styles.eventTypeBadge, { backgroundColor: event.color + '15' }]}>
                      <Text style={[styles.eventTypeText, { color: event.color }]}>
                        {event.type === 'orientation' ? 'Orientation' : 'Entry'}
                      </Text>
                    </View>
                  </View>
                ))}
              </View>
            );
          })
        )}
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
  filterContainer: {
    flexDirection: 'row',
    backgroundColor: theme.colors.white,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    gap: theme.spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  filterTab: {
    flex: 1,
    paddingVertical: theme.spacing.xs + 2,
    alignItems: 'center',
    borderRadius: theme.radius.sm,
  },
  filterTabActive: {
    backgroundColor: theme.colors.primary,
  },
  filterText: {
    fontSize: theme.fontSize.body,
    fontWeight: '600',
    color: theme.colors.textMuted,
  },
  filterTextActive: {
    color: theme.colors.white,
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
  dateSection: {
    marginBottom: theme.spacing.lg,
  },
  dateHeader: {
    fontSize: theme.fontSize.subtitle,
    fontWeight: '700',
    color: theme.colors.textDark,
    marginBottom: theme.spacing.sm,
    paddingHorizontal: theme.spacing.xs,
  },
  eventCard: {
    backgroundColor: theme.colors.white,
    borderRadius: theme.radius.md,
    padding: theme.spacing.md,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: theme.spacing.md,
    marginBottom: theme.spacing.sm,
    borderWidth: 0.5,
    borderColor: theme.colors.border,
  },
  eventIconContainer: {
    width: 48,
    height: 48,
    borderRadius: theme.radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  eventInfo: {
    flex: 1,
  },
  eventTitle: {
    fontSize: theme.fontSize.body,
    fontWeight: '700',
    color: theme.colors.textDark,
    marginBottom: 4,
  },
  eventDescription: {
    fontSize: theme.fontSize.small,
    color: theme.colors.textMuted,
    lineHeight: 18,
    marginBottom: 4,
  },
  eventTime: {
    fontSize: theme.fontSize.small,
    color: theme.colors.textMuted,
    fontWeight: '600',
  },
  eventTypeBadge: {
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 4,
    borderRadius: theme.radius.sm,
  },
  eventTypeText: {
    fontSize: theme.fontSize.small,
    fontWeight: '600',
  },
});