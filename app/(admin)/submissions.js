// app/(admin)/submissions.js
import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { theme } from '../../src/components/theme';
import { api } from '../../src/data/api';
import { useAuth } from '../../src/auth/AuthContext';

export default function Submissions() {
  const router = useRouter();
  const { user } = useAuth();
  const token = user?.token;
  const [submissions, setSubmissions] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchSubmissions();
  }, []);

  const fetchSubmissions = async () => {
    try {
      const data = await api.getSubmissions(token);
      setSubmissions(data);
    } catch (error) {
      console.error('[Submissions] error fetching submissions:', error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="chevron-back" size={24} color={theme.colors.white} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Submissions Review</Text>
      </View>

      <ScrollView style={styles.body} showsVerticalScrollIndicator={false}>
        {loading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={theme.colors.primary} />
            <Text style={styles.loadingText}>Loading submissions...</Text>
          </View>
        ) : submissions.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Ionicons name="clipboard-outline" size={72} color={theme.colors.textMuted} />
            <Text style={styles.emptyTitle}>No Submissions Found</Text>
            <Text style={styles.emptyText}>
              There are no submissions available for review right now.
            </Text>
          </View>
        ) : (
          submissions.map((submission) => (
            <View key={submission.id} style={styles.submissionCard}>
              <View style={styles.submissionRow}>
                <Text style={styles.submissionName}>{submission.people?.name || 'Unknown'}</Text>
                <Text style={[
                  styles.submissionStatus,
                  { color: submission.status === 'approved' ? theme.colors.green : submission.status === 'rejected' ? theme.colors.red : theme.colors.textMuted },
                ]}>
                  {submission.status?.replace('_', ' ') || 'Unknown'}
                </Text>
              </View>
              <Text style={styles.submissionDetail} numberOfLines={1}>
                {submission.orientations?.name || 'No orientation title'}
              </Text>
              <Text style={styles.submissionDetail}>
                Submitted {submission.submitted_at ? new Date(submission.submitted_at).toLocaleDateString() : 'N/A'}
              </Text>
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
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  backButton: {
    padding: 4,
  },
  headerTitle: {
    color: theme.colors.white,
    fontSize: theme.fontSize.heading,
    fontWeight: '700',
  },
  body: {
    flex: 1,
    padding: theme.spacing.md,
  },
  loadingContainer: {
    marginTop: theme.spacing.xl,
    alignItems: 'center',
  },
  loadingText: {
    marginTop: theme.spacing.sm,
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.body,
  },
  emptyContainer: {
    marginTop: theme.spacing.xl,
    alignItems: 'center',
    paddingHorizontal: theme.spacing.lg,
  },
  emptyTitle: {
    marginTop: theme.spacing.md,
    fontSize: theme.fontSize.title,
    fontWeight: '700',
    color: theme.colors.textDark,
  },
  emptyText: {
    marginTop: theme.spacing.sm,
    fontSize: theme.fontSize.body,
    color: theme.colors.textMuted,
    textAlign: 'center',
    lineHeight: 20,
  },
  submissionCard: {
    backgroundColor: theme.colors.white,
    borderRadius: theme.radius.md,
    padding: theme.spacing.md,
    marginBottom: theme.spacing.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  submissionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: theme.spacing.sm,
  },
  submissionName: {
    fontSize: theme.fontSize.subtitle,
    fontWeight: '700',
    color: theme.colors.textDark,
  },
  submissionStatus: {
    fontSize: theme.fontSize.small,
    fontWeight: '700',
  },
  submissionDetail: {
    fontSize: theme.fontSize.body,
    color: theme.colors.textMuted,
    marginTop: theme.spacing.xs,
  },
});
