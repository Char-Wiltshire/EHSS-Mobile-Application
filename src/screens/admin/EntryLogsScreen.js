import React, { useEffect, useState } from 'react';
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
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '../../components/theme';
import { api } from '../../data/api';

export default function EntryLogsScreen({ route }) {
  const user = route.params?.user;
  const token = route.params?.token;

  const [logs, setLogs] = useState([]);
  const [filteredLogs, setFilteredLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFilter, setSelectedFilter] = useState('all'); // 'all', 'authorized', 'denied'

  useEffect(() => {
    fetchLogs();
  }, []);

  useEffect(() => {
    filterLogs();
  }, [searchQuery, selectedFilter, logs]);

  const fetchLogs = async () => {
    try {
      const data = await api.getEntryLogs(token);
      setLogs(data);
    } catch (error) {
      console.error('Error fetching logs:', error);
      Alert.alert('Error', 'Could not load entry logs');
    } finally {
      setLoading(false);
    }
  };

  const filterLogs = () => {
    let filtered = [...logs];

    // Filter by result
    if (selectedFilter !== 'all') {
      filtered = filtered.filter((log) => log.result === selectedFilter);
    }

    // Filter by search query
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

  const getResultColor = (result) => {
    return result === 'authorized' ? theme.colors.green : theme.colors.red;
  };

  const getResultIcon = (result) => {
    return result === 'authorized' ? 'checkmark-circle' : 'close-circle';
  };

  const today = new Date().toDateString();
  const todayLogs = filteredLogs.filter(
    (log) => new Date(log.timestamp).toDateString() === today
  );
  const authorizedToday = todayLogs.filter((log) => log.result === 'authorized').length;
  const deniedToday = todayLogs.filter((log) => log.result === 'denied').length;

  if (loading) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Entry Logs</Text>
        </View>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={theme.colors.primary} />
          <Text style={styles.loadingText}>Loading entry logs...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Entry Logs</Text>
        <Text style={styles.headerSub}>{logs.length} Total Entries</Text>
      </View>

      {/* Stats Cards */}
      <View style={styles.statsContainer}>
        <View style={[styles.statCard, { borderLeftColor: theme.colors.green }]}>
          <Text style={styles.statValue}>{authorizedToday}</Text>
          <Text style={styles.statLabel}>Authorized Today</Text>
        </View>
        <View style={[styles.statCard, { borderLeftColor: theme.colors.red }]}>
          <Text style={styles.statValue}>{deniedToday}</Text>
          <Text style={styles.statLabel}>Denied Today</Text>
        </View>
      </View>

      {/* Search Bar */}
      <View style={styles.searchContainer}>
        <Ionicons name="search" size={20} color={theme.colors.textMuted} />
        <TextInput
          style={styles.searchInput}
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

      {/* Filter Tabs */}
      <View style={styles.filterContainer}>
        <TouchableOpacity
          style={[styles.filterTab, selectedFilter === 'all' && styles.filterTabActive]}
          onPress={() => setSelectedFilter('all')}
        >
          <Text
            style={[styles.filterText, selectedFilter === 'all' && styles.filterTextActive]}
          >
            All
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.filterTab,
            selectedFilter === 'authorized' && styles.filterTabActive,
          ]}
          onPress={() => setSelectedFilter('authorized')}
        >
          <Text
            style={[
              styles.filterText,
              selectedFilter === 'authorized' && styles.filterTextActive,
            ]}
          >
            Authorized
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.filterTab, selectedFilter === 'denied' && styles.filterTabActive]}
          onPress={() => setSelectedFilter('denied')}
        >
          <Text
            style={[
              styles.filterText,
              selectedFilter === 'denied' && styles.filterTextActive,
            ]}
          >
            Denied
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.body} showsVerticalScrollIndicator={false}>
        {filteredLogs.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Ionicons name="list-outline" size={80} color={theme.colors.textMuted} />
            <Text style={styles.emptyTitle}>No Logs Found</Text>
            <Text style={styles.emptyText}>
              {searchQuery ? 'Try a different search term' : 'No entry logs yet'}
            </Text>
          </View>
        ) : (
          filteredLogs.map((log) => (
            <View key={log.id} style={styles.logCard}>
              <View
                style={[
                  styles.logStatusBar,
                  { backgroundColor: getResultColor(log.result) },
                ]}
              />

              <View style={styles.logContent}>
                <View style={styles.logHeader}>
                  <View
                    style={[
                      styles.logIcon,
                      { backgroundColor: getResultColor(log.result) + '20' },
                    ]}
                  >
                    <Ionicons
                      name={getResultIcon(log.result)}
                      size={24}
                      color={getResultColor(log.result)}
                    />
                  </View>

                  <View style={styles.logInfo}>
                    <Text style={styles.logName}>{log.people?.name || 'Unknown'}</Text>
                    <Text style={styles.logType}>
                      {log.people?.type || 'N/A'} •{' '}
                      {log.batches?.name || 'No batch'}
                    </Text>
                  </View>

                  <View
                    style={[
                      styles.logResultBadge,
                      { backgroundColor: getResultColor(log.result) + '20' },
                    ]}
                  >
                    <Text
                      style={[
                        styles.logResultText,
                        { color: getResultColor(log.result) },
                      ]}
                    >
                      {log.result}
                    </Text>
                  </View>
                </View>

                <View style={styles.logDetails}>
                  <View style={styles.logDetailItem}>
                    <Ionicons
                      name="time-outline"
                      size={16}
                      color={theme.colors.textMuted}
                    />
                    <Text style={styles.logDetailText}>
                      {new Date(log.timestamp).toLocaleString()}
                    </Text>
                  </View>

                  {log.notes && (
                    <View style={styles.logDetailItem}>
                      <Ionicons
                        name="document-text-outline"
                        size={16}
                        color={theme.colors.textMuted}
                      />
                      <Text style={styles.logDetailText}>{log.notes}</Text>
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
  statsContainer: {
    flexDirection: 'row',
    paddingHorizontal: theme.spacing.md,
    paddingTop: theme.spacing.md,
    gap: theme.spacing.sm,
  },
  statCard: {
    flex: 1,
    backgroundColor: theme.colors.white,
    borderRadius: theme.radius.md,
    padding: theme.spacing.md,
    borderLeftWidth: 4,
    borderWidth: 0.5,
    borderColor: theme.colors.border,
  },
  statValue: {
    fontSize: 28,
    fontWeight: '700',
    color: theme.colors.textDark,
    marginBottom: 4,
  },
  statLabel: {
    fontSize: theme.fontSize.small,
    color: theme.colors.textMuted,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.white,
    marginHorizontal: theme.spacing.md,
    marginTop: theme.spacing.md,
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
  filterContainer: {
    flexDirection: 'row',
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    gap: theme.spacing.sm,
  },
  filterTab: {
    flex: 1,
    paddingVertical: theme.spacing.xs + 2,
    alignItems: 'center',
    borderRadius: theme.radius.sm,
    backgroundColor: theme.colors.white,
    borderWidth: 0.5,
    borderColor: theme.colors.border,
  },
  filterTabActive: {
    backgroundColor: theme.colors.primary,
    borderColor: theme.colors.primary,
  },
  filterText: {
    fontSize: theme.fontSize.small,
    fontWeight: '600',
    color: theme.colors.textMuted,
  },
  filterTextActive: {
    color: theme.colors.white,
  },
  body: {
    flex: 1,
    paddingHorizontal: theme.spacing.md,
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
  },
  logCard: {
    backgroundColor: theme.colors.white,
    borderRadius: theme.radius.md,
    marginBottom: theme.spacing.sm,
    borderWidth: 0.5,
    borderColor: theme.colors.border,
    overflow: 'hidden',
    flexDirection: 'row',
  },
  logStatusBar: {
    width: 4,
  },
  logContent: {
    flex: 1,
    padding: theme.spacing.md,
  },
  logHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
    marginBottom: theme.spacing.sm,
  },
  logIcon: {
    width: 40,
    height: 40,
    borderRadius: theme.radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logInfo: {
    flex: 1,
  },
  logName: {
    fontSize: theme.fontSize.body,
    fontWeight: '700',
    color: theme.colors.textDark,
    marginBottom: 2,
  },
  logType: {
    fontSize: theme.fontSize.small,
    color: theme.colors.textMuted,
  },
  logResultBadge: {
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 4,
    borderRadius: theme.radius.sm,
  },
  logResultText: {
    fontSize: theme.fontSize.small,
    fontWeight: '700',
    textTransform: 'capitalize',
  },
  logDetails: {
    gap: theme.spacing.xs,
  },
  logDetailItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  logDetailText: {
    fontSize: theme.fontSize.small,
    color: theme.colors.textMuted,
    flex: 1,
  },
});