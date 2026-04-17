import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  SafeAreaView,
  ActivityIndicator,
  TouchableOpacity,
  Alert,
} from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '../../components/theme';
import { api } from '../../data/api';

export default function MyQRScreen ({ route }) {
  const user = route.params?.user;
  const [qrCodes, setQRCodes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedQR, setSelectedQR] = useState(null);

  useEffect(() => {
    fetchQRCodes();
  }, []);

  const fetchQRCodes = async () => {
    try {
      const submissions = await api.getSubmissions(user.token);
      const approved = submissions.filter(
        (s) => s.status === 'approved' && s.person_id === user.id
      );
      setQRCodes(approved);
      if (approved.length > 0) {
        setSelectedQR(approved[0]);
      }
    } catch (error) {
      console.error('Error fetching QR codes:', error);
      Alert.alert('Error', 'Could not load QR Codes');
    } finally {
      setLoading(false);
    }
  };

  const getQRData = (submission) => {
    return JSON.stringify({
      personId: submission.person_id,
      orientationId: submission.orientation_id,
      approvedAt: submission.reviewed_at,
      submissionId: submission.id,
    });
  };

  if(loading) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>My QR Code</Text>
        </View>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" colors={theme.colors.primary} />
          <Text style={styles.loadingText}>Loading QR Code...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (qrCodes.length === 0) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>My QR Code</Text>
        </View>
        <View style={styles.emptyContainer}>
          <Ionicons name="qr-code-outline" size={80} color={theme.colors.textMuted} />
          <Text style={styles.emptyTitle}>No QR Codes Yet</Text>
          <Text style={styles.emptyText}>
            Complete your orientations to receive your QR Code
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>My QR Code</Text>
        <Text style={styles.headerSub}>{user?.name}</Text>
      </View>

      <ScrollView style={styles.body} showsVerticalScrollIndicator={false}>
        <View style={styles.qrCard}>
          <View style={styles.qrContainer}>
            <QRCode value={getQRData(selectedQR)} size={220} />
          </View>

          <View style={styles.qrInfo}>
            <Text style={styles.qrLabel}>Orientation</Text>
            <Text style={styles.qrValue}>{selectedQR?.orientations?.name || 'N/A'}</Text>
          </View>

          <View style={styles.divider} />

          <View style={styles.qrRow}>
            <View style={styles.qrInfoHalf}>
              <Text style={styles.qrLabel}>Status</Text>
              <View style={styles.statusBadge}>
                <Ionicons name="checkmark-circle" size={16} color={theme.colors.green} />
                <Text style={styles.statusText}>Approved</Text>
              </View>
            </View>

            <View style={styles.qrInfoHalf}>
              <Text style={styles.qrLabel}>Approved On</Text>
              <Text style={styles.qrValue}>
                {new Date(selectedQR?.reviewed_at).toLocaleDateString()}
              </Text>
            </View>
          </View>

          <View style={styles.instructionBox}>
            <Ionicons name="information-circle" size={20} color={theme.colors.primary} />
            <Text style={styles.instructionText}>
              Present this QR Code to the security guard at the plant entrance
            </Text>
          </View>
        </View>

        {qrCodes.length > 1 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>All my QR Code ({QRCode.length})</Text>
            {qrCodes.map((qr) => (
              <TouchableOpacity
                key={qr.id}
                style={[
                  styles.qrListItem,
                  selectedQR?.id === qr.id && styles.qrListItemActive,
                ]}
                onPress={() => setSelectedQR(qr)}
              >
                <View style={styles.qrListIcon}>
                  <Ionicons
                    name="qr-code"
                    size={24}
                    color={
                      selectedQR?.id === qr.id
                        ? theme.colors.primary
                        : theme.colors.textMuted
                    }
                  />
                </View>

                <View style={styles.qrListInfo}>
                  <Text style={styles.qrListName}>{qr.orientations?.name}</Text>
                  <Text style={styles.qrListDate}>
                    Approved {new Date(qr.reviewed_at).toLocaleDateString()}
                  </Text>
                </View>
                {selectedQR?.id === qr.id && (
                  <Ionicons name="checkmark-circle" size={20} color={theme.colors.primary} />
                )}
              </TouchableOpacity>
            ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles= StyleSheet.create({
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
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: theme.spacing.xl,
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
  qrCard: {
    backgroundColor: theme.colors.white,
    borderRadius: theme.radius.lg,
    padding: theme.spacing.lg,
    alignItems: 'center',
    borderWidth: 0.5,
    borderColor: theme.colors.border,
    marginBottom: theme.spacing.md,
  },
  qrContainer: {
    padding: theme.spacing.lg,
    backgroundColor: theme.colors.white,
    borderRadius: theme.radius.md,
    marginBottom: theme.spacing.md,
  },
  qrInfo: {
    alignSelf: 'stretch',
    marginBottom: theme.spacing.sm,
  },
  qrLabel: {
    fontSize: theme.fontSize.subtitle,
    color: theme.colors.textMuted,
    marginBottom: 4,
  },
  qrValue: {
    fontSize: theme.fontSize.subtitle,
    fontWeight: '600',
    colors: theme.colors.textDark,
  },
  divider: {
    height: 1,
    backgroundColor: theme.colors.border,
    alignSelf: 'stretch',
    marginVertical: theme.spacing.md,
  },
  qrRow: {
    flexDirection: 'row',
    alignSelf: 'stretch',
    gap: theme.spacing.md,
    marginBottom: theme.spacing.md,
  },
  qrInfoHalf: {
    flex: 1,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 4,
  },
  statusText: {
    fontSize: theme.fontSize.body,
    fontWeight: '600',
    color: theme.colors.green,
  },
  instructionBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    backgroundColor: theme.colors.lightBlue,
    padding: theme.spacing.md,
    borderRadius: theme.radius.sm,
    alignSelf: 'stretch',
  },
  instructionText: {
    flex: 1,
    fontSize: theme.fontSize.small,
    color: theme.colors.primary,
    lineHeight: 18,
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
  qrListItem: {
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
  qrListItemActive: {
    borderColor: theme.colors.primary,
    borderWidth: 2,
    backgroundColor: theme.colors.lightBlue,
  },
  qrListIcon: {
    width: 40,
    height: 40,
    borderRadius: theme.radius.sm,
    backgroundColor: theme.colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qrListInfo: {
    flex: 1,
  },
  qrListName: {
    fontSize: theme.fontSize.body,
    fontWeight: '600',
    color: theme.colors.textDark,
    marginBottom: 2,
  },
  qrListDate: {
    fontSize: theme.fontSize.small,
    color: theme.colors.textMuted,
  },
});