// ============================================================
// src/screens/guard/GuardLogsScreen.js
//
// CHANGES FROM PREVIOUS VERSION:
//   - Added pull-to-refresh via RefreshControl.
//   - Loading overlay suppressed during refresh.
//   - All other logic and styles preserved exactly.
// ============================================================

import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  TextInput,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '../../components/theme';
import { api } from '../../data/api';

const FILTER_TABS = [
  { key: 'all',        label: 'All' },
  { key: 'mine',       label: 'Mine' },
  { key: 'today',      label: 'Today' },
  { key: 'authorized', label: 'Authorized' },
  { key: 'denied',     label: 'Denied' },
];

export default function GuardLogsScreen({ route }) {
  const user  = route.params?.user;
  const token = route.params?.token;

  const [logs,           setLogs]           = useState([]);
  const [filteredLogs,   setFilteredLogs]   = useState([]);
  const [loading,        setLoading]        = useState(true);
  const [refreshing,     setRefreshing]     = useState(false);
  const [selectedFilter, setSelectedFilter] = useState('all');
  const [searchQuery,    setSearchQuery]    = useState('');

  const fetchLogs = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    try {
      const data = await api.getEntryLogs(token);
      setLogs(data);
    } catch (error) {
      console.error('GuardLogsScreen: error fetching logs', error);
      Alert.alert('Error', 'Could not load entry logs');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [token]);

  useEffect(() => { fetchLogs(); }, [fetchLogs]);

  useEffect(() => { applyFilter(); }, [selectedFilter, searchQuery, logs]);

  const handleRefresh = useCallback(() => {
    setRefreshing(true);
    fetchLogs({ silent: true });
  }, [fetchLogs]);

  const applyFilter = () => {
    let filtered = [...logs];
    const today  = new Date().toDateString();

    switch (selectedFilter) {
      case 'mine':
        filtered = filtered.filter((log) => log.guard_id === user?.id);
        break;
      case 'today':
        filtered = filtered.filter((log) => new Date(log.timestamp).toDateString() === today);
        break;
      case 'authorized':
        filtered = filtered.filter((log) => log.result === 'authorized');
        break;
      case 'denied':
        filtered = filtered.filter((log) => log.result === 'denied');
        break;
      default:
        break;
    }

    const q = searchQuery.trim().toLowerCase();
    if (q) {
      filtered = filtered.filter(
        (log) =>
          log.people?.name?.toLowerCase().includes(q)      ||
          log.people?.email?.toLowerCase().includes(q)     ||
          log.people?.id_number?.toLowerCase().includes(q) ||
          log.batches?.name?.toLowerCase().includes(q)     ||
          log.notes?.toLowerCase().includes(q)
      );
    }

    setFilteredLogs(filtered);
  };

  const today           = new Date().toDateString();
  const todayLogs       = logs.filter((l) => new Date(l.timestamp).toDateString() === today);
  const myLogs          = logs.filter((l) => l.guard_id === user?.id);
  const authorizedToday = todayLogs.filter((l) => l.result === 'authorized').length;
  const deniedToday     = todayLogs.filter((l) => l.result === 'denied').length;
  const myTotal         = myLogs.length;
  const allTotal        = logs.length;

  const getResultColor = (result) =>
    result === 'authorized' ? theme.colors.green : theme.colors.red;

  const getResultIcon = (result) =>
    result === 'authorized' ? 'checkmark-circle' : 'close-circle';

  if (loading && !refreshing) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Entry Logs</Text>
        </View>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={theme.colors.primary} />
          <Text style={styles.loadingText}>Loading logs...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Entry Logs</Text>
        <Text style={styles.headerSub}>{allTotal} Total · {myTotal} by me</Text>
      </View>

      {/* Stat Cards */}
      <View style={styles.statsContainer}>
        <View style={styles.statsRow}>
          <View style={[styles.statCard, { borderLeftColor: theme.colors.green }]}>
            <Text style={styles.statLabel}>Today</Text>
            <Text style={[styles.statValue, { color: theme.colors.green }]}>{authorizedToday}</Text>
            <Text style={styles.statSub}>Authorized</Text>
          </View>
          <View style={[styles.statCard, { borderLeftColor: theme.colors.red }]}>
            <Text style={styles.statLabel}>Today</Text>
            <Text style={[styles.statValue, { color: theme.colors.red }]}>{deniedToday}</Text>
            <Text style={styles.statSub}>Denied</Text>
          </View>
          <View style={[styles.statCard, { borderLeftColor: theme.colors.primary }]}>
            <Text style={styles.statLabel}>All Time</Text>
            <Text style={[styles.statValue, { color: theme.colors.primary }]}>{myTotal}</Text>
            <Text style={styles.statSub}>My Logs</Text>
          </View>
        </View>
      </View>

      {/* Search Bar */}
      <View style={styles.searchContainer}>
        <Ionicons name="search" size={18} color={theme.colors.textMuted} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search name, email, ID, batch..."
          placeholderTextColor={theme.colors.textMuted}
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
        {searchQuery.length > 0 && (
          <TouchableOpacity onPress={() => setSearchQuery('')}>
            <Ionicons name="close-circle" size={18} color={theme.colors.textMuted} />
          </TouchableOpacity>
        )}
      </View>

      {/* Filter Tabs */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.filterScroll}
        contentContainerStyle={styles.filterContainer}
      >
        {FILTER_TABS.map((tab) => (
          <TouchableOpacity
            key={tab.key}
            style={[styles.filterTab, selectedFilter === tab.key && styles.filterTabActive]}
            onPress={() => setSelectedFilter(tab.key)}
          >
            <Text style={[styles.filterText, selectedFilter === tab.key && styles.filterTextActive]}>
              {tab.label}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Log List */}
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
        {filteredLogs.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Ionicons name="list-outline" size={80} color={theme.colors.textMuted} />
            <Text style={styles.emptyTitle}>No Logs Found</Text>
            <Text style={styles.emptyText}>
              {searchQuery
                ? 'Try a different search term'
                : selectedFilter === 'today'
                  ? 'No entries logged today yet'
                  : 'No entry logs match this filter'}
            </Text>
          </View>
        ) : (
          filteredLogs.map((log) => (
            <View key={log.id} style={styles.logCard}>
              <View style={[styles.logStatusBar, { backgroundColor: getResultColor(log.result) }]} />
              <View style={styles.logContent}>
                <View style={styles.logHeader}>
                  <View style={[styles.logIcon, { backgroundColor: getResultColor(log.result) + '20' }]}>
                    <Ionicons name={getResultIcon(log.result)} size={24} color={getResultColor(log.result)} />
                  </View>
                  <View style={styles.logInfo}>
                    <Text style={styles.logName}>{log.people?.name || 'Unknown'}</Text>
                    <Text style={styles.logSubInfo}>
                      {log.people?.type || 'N/A'}
                      {log.people?.id_number ? ` · ${log.people.id_number}` : ''}
                    </Text>
                    {log.people?.email ? <Text style={styles.logEmail}>{log.people.email}</Text> : null}
                  </View>
                  <View style={[styles.logResultBadge, { backgroundColor: getResultColor(log.result) + '20' }]}>
                    <Text style={[styles.logResultText, { color: getResultColor(log.result) }]}>
                      {log.result}
                    </Text>
                  </View>
                </View>
                <View style={styles.logDetails}>
                  <View style={styles.logDetailItem}>
                    <Ionicons name="time-outline" size={14} color={theme.colors.textMuted} />
                    <Text style={styles.logDetailText}>{new Date(log.timestamp).toLocaleString()}</Text>
                  </View>
                  {log.batches?.name && (
                    <View style={styles.logDetailItem}>
                      <Ionicons name="people-outline" size={14} color={theme.colors.textMuted} />
                      <Text style={styles.logDetailText}>{log.batches.name}</Text>
                    </View>
                  )}
                  {log.notes && (
                    <View style={styles.logDetailItem}>
                      <Ionicons name="document-text-outline" size={14} color={theme.colors.textMuted} />
                      <Text style={styles.logDetailText}>{log.notes}</Text>
                    </View>
                  )}
                  {log.guard_id === user?.id && (
                    <View style={styles.myEntryBadge}>
                      <Text style={styles.myEntryBadgeText}>Logged by me</Text>
                    </View>
                  )}
                </View>
              </View>
            </View>
          ))
        )}
        <View style={{ height: theme.spacing.xl }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe:             { flex: 1, backgroundColor: theme.colors.background },
  header:           { backgroundColor: theme.colors.primary, paddingHorizontal: theme.spacing.lg, paddingTop: theme.spacing.lg, paddingBottom: theme.spacing.md },
  headerTitle:      { fontSize: theme.fontSize.heading, fontWeight: '700', color: theme.colors.white },
  headerSub:        { fontSize: theme.fontSize.small, color: '#B5D4F4', marginTop: 2 },
  statsContainer:   { paddingHorizontal: theme.spacing.md, paddingTop: theme.spacing.md },
  statsRow:         { flexDirection: 'row', gap: theme.spacing.sm },
  statCard:         { flex: 1, backgroundColor: theme.colors.white, borderRadius: theme.radius.md, padding: theme.spacing.sm, borderLeftWidth: 4, borderWidth: 0.5, borderColor: theme.colors.border },
  statLabel:        { fontSize: theme.fontSize.small, color: theme.colors.textMuted, marginBottom: 2 },
  statValue:        { fontSize: 22, fontWeight: '700', marginBottom: 2 },
  statSub:          { fontSize: theme.fontSize.small, color: theme.colors.textMuted },
  searchContainer:  { flexDirection: 'row', alignItems: 'center', backgroundColor: theme.colors.white, marginHorizontal: theme.spacing.md, marginTop: theme.spacing.md, paddingHorizontal: theme.spacing.md, paddingVertical: theme.spacing.sm, borderRadius: theme.radius.md, borderWidth: 0.5, borderColor: theme.colors.border, gap: theme.spacing.sm },
  searchInput:      { flex: 1, fontSize: theme.fontSize.body, color: theme.colors.textDark },
  filterScroll:     { marginTop: theme.spacing.sm },
  filterContainer:  { paddingHorizontal: theme.spacing.md, paddingBottom: theme.spacing.xs, gap: theme.spacing.xs, flexDirection: 'row' },
  filterTab:        { paddingVertical: theme.spacing.xs + 2, paddingHorizontal: theme.spacing.md, borderRadius: theme.radius.sm, backgroundColor: theme.colors.white, borderWidth: 0.5, borderColor: theme.colors.border },
  filterTabActive:  { backgroundColor: theme.colors.primary, borderColor: theme.colors.primary },
  filterText:       { fontSize: theme.fontSize.small, fontWeight: '600', color: theme.colors.textMuted },
  filterTextActive: { color: theme.colors.white },
  body:             { flex: 1, paddingHorizontal: theme.spacing.md, paddingTop: theme.spacing.sm },
  loadingContainer: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: theme.spacing.md },
  loadingText:      { fontSize: theme.fontSize.body, color: theme.colors.textMuted },
  emptyContainer:   { alignItems: 'center', justifyContent: 'center', padding: theme.spacing.xl, marginTop: 60 },
  emptyTitle:       { fontSize: theme.fontSize.title, fontWeight: '700', color: theme.colors.textDark, marginTop: theme.spacing.md, marginBottom: theme.spacing.xs },
  emptyText:        { fontSize: theme.fontSize.body, color: theme.colors.textMuted, textAlign: 'center' },
  logCard:          { backgroundColor: theme.colors.white, borderRadius: theme.radius.md, marginBottom: theme.spacing.sm, borderWidth: 0.5, borderColor: theme.colors.border, overflow: 'hidden', flexDirection: 'row' },
  logStatusBar:     { width: 4 },
  logContent:       { flex: 1, padding: theme.spacing.md },
  logHeader:        { flexDirection: 'row', alignItems: 'flex-start', gap: theme.spacing.sm, marginBottom: theme.spacing.sm },
  logIcon:          { width: 40, height: 40, borderRadius: theme.radius.sm, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  logInfo:          { flex: 1 },
  logName:          { fontSize: theme.fontSize.body, fontWeight: '700', color: theme.colors.textDark, marginBottom: 2 },
  logSubInfo:       { fontSize: theme.fontSize.small, color: theme.colors.textMuted, textTransform: 'capitalize', marginBottom: 1 },
  logEmail:         { fontSize: theme.fontSize.small, color: theme.colors.textMuted },
  logResultBadge:   { paddingHorizontal: theme.spacing.sm, paddingVertical: 4, borderRadius: theme.radius.sm, flexShrink: 0 },
  logResultText:    { fontSize: theme.fontSize.small, fontWeight: '700', textTransform: 'capitalize' },
  logDetails:       { gap: theme.spacing.xs },
  logDetailItem:    { flexDirection: 'row', alignItems: 'center', gap: 6 },
  logDetailText:    { fontSize: theme.fontSize.small, color: theme.colors.textMuted, flex: 1 },
  myEntryBadge:     { alignSelf: 'flex-start', backgroundColor: theme.colors.lightBlue, paddingHorizontal: theme.spacing.sm, paddingVertical: 2, borderRadius: theme.radius.sm, marginTop: theme.spacing.xs },
  myEntryBadgeText: { fontSize: 10, fontWeight: '700', color: theme.colors.primary },
});