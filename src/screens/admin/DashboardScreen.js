import React , { useEffect, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '../../components/theme';
import { api } from '../../data/api';

export default function DashboardScreen({ navigation, route }) {
  const user = route.params?.user;
  const token = route.params?.token;

  const [people, setPeople]=useState([]);
  const [submissions, setSubmissions] = useState([]);
  const [entryLogs, setEntryLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchData();
  }, []);
  
  const fetchData = async () => {
    try {
      const [peopleData, submissionData, logData] = await Promise.all([
        api.getPeople(token),
        api.getSubmissions(token),
        api.getEntryLogs(token),
      ]);
      setPeople(peopleData);
      setSubmissions(submissionData);
      setEntryLogs(logData);
    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setLoading(false);
    }
  };

  const today = new Date().toDateString();

  const pendingSubmissions = submissions.filter(s => s.status === 'pending');

  const todayLogs = entryLogs.filter(l => new Date(l.timestamp).toDateString() === today);
  const authorizedToday = todayLogs.filter(l => l.result === 'authorized').length;
  const deniedToday = todayLogs.filter(l => l.result === 'denied').length;

  const recentLogs = entryLogs.slice(0, 5);

  const getInitials = (name) => {
    if(!name) return '?';
    return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
  };

  return (
    <SafeAreaView style={styles.safe}>
      <View style = {styles.header}>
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
      >
        <View style={styles.statsGrid}>
          <View style={styles.statCard}>
            <Text style={styles.statLabel}>Total People</Text>
            <Text style={[styles.statValue, { color: theme.colors.primary }]}>
              {people.length}
            </Text>
            <Text style={styles.statSub}>
              {people.filter(p => p.type === 'employee').length} employees .{''}
              {people.filter(p => p.type === 'visitor').length} visitors
            </Text>
          </View>
          
          <View style={styles.statCard}>
            <Text style={styles.statLabel}>Pending Approvals</Text>
            <Text style={[styles.statValue, { color: '#E4A000'}]}>
              {pendingSubmissions.length}
            </Text>
            <Text style={[styles.statSub, { color: '#E4A000'}]}>Needs Review</Text>
          </View>

          <View style={styles.statCard}>
            <Text style={styles.statLabel}>Authorized Today</Text>
            <Text style={[styles.statValue, { color: theme.colors.green }]}>
              {authorizedToday}
            </Text>
            <Text style={[styles.statSub, { color: theme.colors.green}]}>Gate Entries</Text>
          </View>

          <View style={styles.statCard}>
            <Text style={styles.statLabel}>Denied Today</Text>
            <Text style={[styles.statValue, { color: theme.colors.red }]}>
              {deniedToday}
            </Text>
            <Text style={[styles.statSub, { color: theme.colors.red}]}>Incomplete</Text>
          </View>
        </View>

        {pendingSubmissions.length > 0 && (
         <View style={styles.section}>
          <Text style={styles.sectionTitle}>Pending Approvals</Text>
          {pendingSubmissions.slice(0, 3).map(sub => (
            <View key={sub.id} style={styles.pendingCard}>
              <View style={styles.pendingBadge}>
                <View style={styles.pendingDot} />
              </View>

              <View style={styles.pendingInfo}>
                <Text style={styles.pendingName}>{sub.people?.name}</Text>
                <Text style={styles.pendingDetail}>
                  {sub.orientations?.name} . submitted {new Date(sub.submitted_at).toLocaleDateString()}
                </Text>
            </View>
            <TouchableOpacity
              style={styles.reviewBtn}
              onPress={() => navigation.navigate('Submissions')}
            >
              <Text style={styles.reviewBtnText}>Review</Text>
            </TouchableOpacity>
          </View>
          ))}
         </View> 
        )}

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Recent Entries</Text>
          {recentLogs.length === 0 ? (
            <Text style={styles.emptyText}>No entry logs yet.</Text>
            ) : (
              recentLogs.map(log => (
              <View key={log.id} style={styles.logCard}>
                <View style={[
                  styles.logDot,
                    {backgroundColor: log.result === 'authorized' ? theme.colors.green : theme.colors.red}
                ]} />

                <View style={styles.logInfo}>
                  <Text style={styles.logName}>{log.people?.name}</Text>
                  <Text style={styles.logTime}>
                    {new Date(log.timestamp).toLocaleString()}
                  </Text>
                </View>

                <Text style={[
                  styles.logStatus,
                  {color: log.result === 'authorized' ? theme.colors.green : theme.colors.red}
                ]}>
                  {log.result === 'authorized' ? 'Authorized' : 'Denied'}
                </Text>
              </View>
            ))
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
    color: "#B5D4F4",
    marginTop: 2,
  },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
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
  statLabel: {
    fontSize: theme.fontSize.small,
    color: theme.colors.textMuted,
    marginBottom: 4,
  },
  statValue: {
    fontSize: 28,
    fontWeight: '700',
  },
  statSub: {
    fontSize: theme.fontSize.small,
    color: theme.colors.textMuted,
    marginTop: 2,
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
  pendingCard: {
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
  pendingBadge: {
    width: 36,
    height: 36,
    borderRadius: theme.radius.sm,
    backgroundColor: '#FFF3CD',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pendingDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#E40000',
  },
  pendingInfo: {
    flex: 1,
  },
  pendingName: {
    fontSize: theme.fontSize.body,
    fontWeight: '600',
    color: theme.colors.textDark,
  },
  pendingDetail: {
    fontSize: theme.fontSize.small,
    color: theme.colors.textMuted,
    marginTop: 2,
  },
  reviewBtn: {
    backgroundColor: theme.colors.primary,
    borderRadius: theme.radius.sm,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 6,
  },
  reviewBtnText: {
    color: theme.colors.white,
    fontSize: theme.fontSize.small,
    fontWeight: '700',
  },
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
  logDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  logInfo: {
    flex: 1,
  },
  logName: {
    fontSize: theme.fontSize.body,
    fontWeight: '600',
    color: theme.colors.textDark,
  },
  logTime: {
    fontSize: theme.fontSize.small,
    color: theme.colors.textMuted,
    marginTop: 2,
  },
  logStatus: {
    fontSize: theme.fontSize.small,
    fontWeight: '700',
  },
  emptyText: {
    fontSize: theme.fontSize.body,
    color: theme.colors.textMuted,
    textAlign: 'center',
    paddingVertical: theme.spacing.lg,
  },
});
  