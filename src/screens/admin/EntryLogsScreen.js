// ============================================================
// PULL-TO-REFRESH PATCHES
// Three screens in one file for brevity — each is a
// self-contained default export.  Copy each one to its
// respective path:
//
//   src/screens/admin/EntryLogsScreen.js
//   src/screens/admin/AnnouncementsScreen.js
//   src/screens/guard/GuardLogsScreen.js
//
// CHANGES (all three screens):
//   - Added `refreshing` state and `handleRefresh` callback.
//   - Wrapped body ScrollView in a RefreshControl.
//   - Loading overlay guard: `loading && !refreshing` so the
//     full-screen spinner only shows on initial mount, not
//     while the user is pulling to refresh.
//   - All other logic and styles preserved exactly.
// ============================================================

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// FILE 1 → src/screens/admin/EntryLogsScreen.js
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  SafeAreaView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Alert,
  RefreshControl,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '../../components/theme';
import { api } from '../../data/api';

export function EntryLogsScreen({ route }) {
  const user  = route.params?.user;
  const token = route.params?.token;

  const [logs,           setLogs]           = useState([]);
  const [filteredLogs,   setFilteredLogs]   = useState([]);
  const [loading,        setLoading]        = useState(true);
  const [refreshing,     setRefreshing]     = useState(false);
  const [searchQuery,    setSearchQuery]    = useState('');
  const [selectedFilter, setSelectedFilter] = useState('all');

  const fetchLogs = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    try {
      const data = await api.getEntryLogs(token);
      setLogs(data);
    } catch (error) {
      console.error('Error fetching logs:', error);
      Alert.alert('Error', 'Could not load entry logs');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [token]);

  useEffect(() => { fetchLogs(); }, [fetchLogs]);

  useEffect(() => { filterLogs(); }, [searchQuery, selectedFilter, logs]);

  const handleRefresh = useCallback(() => {
    setRefreshing(true);
    fetchLogs({ silent: true });
  }, [fetchLogs]);

  const filterLogs = () => {
    let filtered = [...logs];
    if (selectedFilter !== 'all') {
      filtered = filtered.filter((log) => log.result === selectedFilter);
    }
    if (searchQuery) {
      filtered = filtered.filter(
        (log) =>
          log.people?.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          log.batches?.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
          log.notes?.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }
    setFilteredLogs(filtered);
  };

  const getResultColor = (result) =>
    result === 'authorized' ? theme.colors.green : theme.colors.red;

  const getResultIcon = (result) =>
    result === 'authorized' ? 'checkmark-circle' : 'close-circle';

  const today = new Date().toDateString();
  const todayLogs       = filteredLogs.filter((log) => new Date(log.timestamp).toDateString() === today);
  const authorizedToday = todayLogs.filter((log) => log.result === 'authorized').length;
  const deniedToday     = todayLogs.filter((log) => log.result === 'denied').length;

  if (loading && !refreshing) {
    return (
      <SafeAreaView style={elStyles.safe}>
        <View style={elStyles.header}>
          <Text style={elStyles.headerTitle}>Entry Logs</Text>
        </View>
        <View style={elStyles.loadingContainer}>
          <ActivityIndicator size="large" color={theme.colors.primary} />
          <Text style={elStyles.loadingText}>Loading entry logs...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={elStyles.safe}>
      <View style={elStyles.header}>
        <Text style={elStyles.headerTitle}>Entry Logs</Text>
        <Text style={elStyles.headerSub}>{logs.length} Total Entries</Text>
      </View>

      <View style={elStyles.statsContainer}>
        <View style={[elStyles.statCard, { borderLeftColor: theme.colors.green }]}>
          <Text style={elStyles.statValue}>{authorizedToday}</Text>
          <Text style={elStyles.statLabel}>Authorized Today</Text>
        </View>
        <View style={[elStyles.statCard, { borderLeftColor: theme.colors.red }]}>
          <Text style={elStyles.statValue}>{deniedToday}</Text>
          <Text style={elStyles.statLabel}>Denied Today</Text>
        </View>
      </View>

      <View style={elStyles.searchContainer}>
        <Ionicons name="search" size={20} color={theme.colors.textMuted} />
        <TextInput
          style={elStyles.searchInput}
          placeholder="Search by name, batch, or notes..."
          placeholderTextColor={theme.colors.textMuted}
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
        {searchQuery.length > 0 && (
          <TouchableOpacity onPress={() => setSearchQuery('')}>
            <Ionicons name="close-circle" size={20} color={theme.colors.textMuted} />
          </TouchableOpacity>
        )}
      </View>

      <View style={elStyles.filterContainer}>
        {['all', 'authorized', 'denied'].map((f) => (
          <TouchableOpacity
            key={f}
            style={[elStyles.filterTab, selectedFilter === f && elStyles.filterTabActive]}
            onPress={() => setSelectedFilter(f)}
          >
            <Text style={[elStyles.filterText, selectedFilter === f && elStyles.filterTextActive]}>
              {f.charAt(0).toUpperCase() + f.slice(1)}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <ScrollView
        style={elStyles.body}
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
          <View style={elStyles.emptyContainer}>
            <Ionicons name="list-outline" size={80} color={theme.colors.textMuted} />
            <Text style={elStyles.emptyTitle}>No Logs Found</Text>
            <Text style={elStyles.emptyText}>
              {searchQuery ? 'Try a different search term' : 'No entry logs yet'}
            </Text>
          </View>
        ) : (
          filteredLogs.map((log) => (
            <View key={log.id} style={elStyles.logCard}>
              <View style={[elStyles.logStatusBar, { backgroundColor: getResultColor(log.result) }]} />
              <View style={elStyles.logContent}>
                <View style={elStyles.logHeader}>
                  <View style={[elStyles.logIcon, { backgroundColor: getResultColor(log.result) + '20' }]}>
                    <Ionicons name={getResultIcon(log.result)} size={24} color={getResultColor(log.result)} />
                  </View>
                  <View style={elStyles.logInfo}>
                    <Text style={elStyles.logName}>{log.people?.name || 'Unknown'}</Text>
                    <Text style={elStyles.logType}>
                      {log.people?.type || 'N/A'} · {log.batches?.name || 'No batch'}
                    </Text>
                  </View>
                  <View style={[elStyles.logResultBadge, { backgroundColor: getResultColor(log.result) + '20' }]}>
                    <Text style={[elStyles.logResultText, { color: getResultColor(log.result) }]}>
                      {log.result}
                    </Text>
                  </View>
                </View>
                <View style={elStyles.logDetails}>
                  <View style={elStyles.logDetailItem}>
                    <Ionicons name="time-outline" size={16} color={theme.colors.textMuted} />
                    <Text style={elStyles.logDetailText}>{new Date(log.timestamp).toLocaleString()}</Text>
                  </View>
                  {log.notes && (
                    <View style={elStyles.logDetailItem}>
                      <Ionicons name="document-text-outline" size={16} color={theme.colors.textMuted} />
                      <Text style={elStyles.logDetailText}>{log.notes}</Text>
                    </View>
                  )}
                </View>
              </View>
            </View>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const elStyles = StyleSheet.create({
  safe:             { flex: 1, backgroundColor: theme.colors.background },
  header:           { backgroundColor: theme.colors.primary, paddingHorizontal: theme.spacing.lg, paddingTop: theme.spacing.lg, paddingBottom: theme.spacing.md },
  headerTitle:      { fontSize: theme.fontSize.heading, fontWeight: '700', color: theme.colors.white },
  headerSub:        { fontSize: theme.fontSize.small, color: '#B5D4F4', marginTop: 2 },
  statsContainer:   { flexDirection: 'row', paddingHorizontal: theme.spacing.md, paddingTop: theme.spacing.md, gap: theme.spacing.sm },
  statCard:         { flex: 1, backgroundColor: theme.colors.white, borderRadius: theme.radius.md, padding: theme.spacing.md, borderLeftWidth: 4, borderWidth: 0.5, borderColor: theme.colors.border },
  statValue:        { fontSize: 28, fontWeight: '700', color: theme.colors.textDark, marginBottom: 4 },
  statLabel:        { fontSize: theme.fontSize.small, color: theme.colors.textMuted },
  searchContainer:  { flexDirection: 'row', alignItems: 'center', backgroundColor: theme.colors.white, marginHorizontal: theme.spacing.md, marginTop: theme.spacing.md, paddingHorizontal: theme.spacing.md, paddingVertical: theme.spacing.sm, borderRadius: theme.radius.md, borderWidth: 0.5, borderColor: theme.colors.border, gap: theme.spacing.sm },
  searchInput:      { flex: 1, fontSize: theme.fontSize.body, color: theme.colors.textDark },
  filterContainer:  { flexDirection: 'row', paddingHorizontal: theme.spacing.md, paddingVertical: theme.spacing.sm, gap: theme.spacing.sm },
  filterTab:        { flex: 1, paddingVertical: theme.spacing.xs + 2, alignItems: 'center', borderRadius: theme.radius.sm, backgroundColor: theme.colors.white, borderWidth: 0.5, borderColor: theme.colors.border },
  filterTabActive:  { backgroundColor: theme.colors.primary, borderColor: theme.colors.primary },
  filterText:       { fontSize: theme.fontSize.small, fontWeight: '600', color: theme.colors.textMuted },
  filterTextActive: { color: theme.colors.white },
  body:             { flex: 1, paddingHorizontal: theme.spacing.md },
  loadingContainer: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: theme.spacing.md },
  loadingText:      { fontSize: theme.fontSize.body, color: theme.colors.textMuted },
  emptyContainer:   { alignItems: 'center', justifyContent: 'center', padding: theme.spacing.xl, marginTop: 60 },
  emptyTitle:       { fontSize: theme.fontSize.title, fontWeight: '700', color: theme.colors.textDark, marginTop: theme.spacing.md, marginBottom: theme.spacing.xs },
  emptyText:        { fontSize: theme.fontSize.body, color: theme.colors.textMuted, textAlign: 'center' },
  logCard:          { backgroundColor: theme.colors.white, borderRadius: theme.radius.md, marginBottom: theme.spacing.sm, borderWidth: 0.5, borderColor: theme.colors.border, overflow: 'hidden', flexDirection: 'row' },
  logStatusBar:     { width: 4 },
  logContent:       { flex: 1, padding: theme.spacing.md },
  logHeader:        { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md, marginBottom: theme.spacing.sm },
  logIcon:          { width: 40, height: 40, borderRadius: theme.radius.sm, alignItems: 'center', justifyContent: 'center' },
  logInfo:          { flex: 1 },
  logName:          { fontSize: theme.fontSize.body, fontWeight: '700', color: theme.colors.textDark, marginBottom: 2 },
  logType:          { fontSize: theme.fontSize.small, color: theme.colors.textMuted },
  logResultBadge:   { paddingHorizontal: theme.spacing.sm, paddingVertical: 4, borderRadius: theme.radius.sm },
  logResultText:    { fontSize: theme.fontSize.small, fontWeight: '700', textTransform: 'capitalize' },
  logDetails:       { gap: theme.spacing.xs },
  logDetailItem:    { flexDirection: 'row', alignItems: 'center', gap: 6 },
  logDetailText:    { fontSize: theme.fontSize.small, color: theme.colors.textMuted, flex: 1 },
});

export default EntryLogsScreen;