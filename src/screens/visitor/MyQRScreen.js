// ============================================================
// src/screens/visitor/MyQRScreen.js
// Shows the visitor's approved QR codes.
// When no QR codes exist yet, displays step-by-step instructions
// on how to obtain one.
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
  Alert,
} from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '../../components/theme';
import { api } from '../../data/api';

// ── How-to-get-a-QR-code steps ───────────────────────────────
// Edit the text here whenever the process changes.
// Add / remove objects freely; the UI will adjust automatically.
const HOW_TO_STEPS = [
  {
    icon:  'person-add-outline',
    title: 'Create Your Account',
    body:  'Lorem ipsum dolor sit amet, consectetur adipiscing elit. Register using your email address and set a secure password to get started.',
  },
  {
    icon:  'school-outline',
    title: 'Complete Your Orientation',
    body:  'Lorem ipsum dolor sit amet. Navigate to "My Programs," select the assigned orientation, and watch the entire safety video without skipping.',
  },
  {
    icon:  'checkmark-done-outline',
    title: 'Acknowledge & Submit',
    body:  'Lorem ipsum consectetur adipiscing. Once the video is finished, tap the "I Acknowledge" button to submit your completion for admin review.',
  },
  {
    icon:  'qr-code-outline',
    title: 'Receive Your QR Code',
    body:  'Lorem ipsum sit amet elit. After the admin approves your submission, your QR code will appear here. Present it to the security guard at the plant entrance.',
  },
];

// ── Component ─────────────────────────────────────────────────

export default function MyQRScreen({ route }) {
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
        // person_id is an integer from the people table.
        // user.person_id is set at login from the people row matched by email.
        (s) => s.status === 'approved' && s.person_id === user.person_id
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
      personId:      submission.person_id,
      orientationId: submission.orientation_id,
      approvedAt:    submission.reviewed_at,
      submissionId:  submission.id,
    });
  };

  // ── Loading ────────────────────────────────────────────────
  if (loading) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>My QR Code</Text>
        </View>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={theme.colors.primary} />
          <Text style={styles.loadingText}>Loading QR Code...</Text>
        </View>
      </SafeAreaView>
    );
  }

  // ── Empty State: How-to instructions ──────────────────────
  if (qrCodes.length === 0) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>My QR Code</Text>
        </View>

        <ScrollView style={styles.body} showsVerticalScrollIndicator={false}>
          {/* Hero */}
          <View style={styles.emptyHero}>
            <View style={styles.emptyIconContainer}>
              <Ionicons name="qr-code-outline" size={56} color={theme.colors.primary} />
            </View>
            <Text style={styles.emptyTitle}>No QR Code Yet</Text>
            <Text style={styles.emptySubtitle}>
              Follow the steps below to receive your plant entry QR code.
            </Text>
          </View>

          {/* Steps */}
          <View style={styles.stepsContainer}>
            {HOW_TO_STEPS.map((step, index) => (
              <View key={index} style={styles.stepCard}>
                {/* Step number + connector line */}
                <View style={styles.stepLeft}>
                  <View style={styles.stepNumberBadge}>
                    <Text style={styles.stepNumber}>{index + 1}</Text>
                  </View>
                  {index < HOW_TO_STEPS.length - 1 && (
                    <View style={styles.stepConnector} />
                  )}
                </View>

                {/* Step content */}
                <View style={styles.stepContent}>
                  <View style={styles.stepIconRow}>
                    <View style={styles.stepIconBadge}>
                      <Ionicons name={step.icon} size={20} color={theme.colors.primary} />
                    </View>
                    <Text style={styles.stepTitle}>{step.title}</Text>
                  </View>
                  <Text style={styles.stepBody}>{step.body}</Text>
                </View>
              </View>
            ))}
          </View>

          {/* Info box */}
          <View style={styles.infoBox}>
            <Ionicons name="information-circle-outline" size={20} color={theme.colors.primary} />
            <Text style={styles.infoText}>
              QR codes are valid for one year from the date of approval and are tied to a specific orientation program.
            </Text>
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  // ── QR Code Display ────────────────────────────────────────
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

        {/* List of all QR codes (when more than one) */}
        {qrCodes.length > 1 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>All My QR Codes ({qrCodes.length})</Text>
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

  // ── Empty / How-to ────────────────────────────────────────
  emptyHero: {
    alignItems: 'center',
    paddingVertical: theme.spacing.xl,
  },
  emptyIconContainer: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: theme.colors.lightBlue,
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
  emptySubtitle: {
    fontSize: theme.fontSize.body,
    color: theme.colors.textMuted,
    textAlign: 'center',
    lineHeight: 22,
    paddingHorizontal: theme.spacing.md,
  },

  stepsContainer: {
    marginBottom: theme.spacing.md,
  },
  stepCard: {
    flexDirection: 'row',
    gap: theme.spacing.md,
    marginBottom: 0,  // connector handles spacing
  },
  stepLeft: {
    alignItems: 'center',
    width: 36,
  },
  stepNumberBadge: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: theme.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },
  stepNumber: {
    color: theme.colors.white,
    fontSize: theme.fontSize.body,
    fontWeight: '700',
  },
  stepConnector: {
    width: 2,
    flex: 1,
    backgroundColor: theme.colors.border,
    marginVertical: 4,
    minHeight: 24,
  },
  stepContent: {
    flex: 1,
    backgroundColor: theme.colors.white,
    borderRadius: theme.radius.md,
    padding: theme.spacing.md,
    marginBottom: theme.spacing.sm,
    borderWidth: 0.5,
    borderColor: theme.colors.border,
  },
  stepIconRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    marginBottom: theme.spacing.xs,
  },
  stepIconBadge: {
    width: 32,
    height: 32,
    borderRadius: theme.radius.sm,
    backgroundColor: theme.colors.lightBlue,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepTitle: {
    fontSize: theme.fontSize.body,
    fontWeight: '700',
    color: theme.colors.textDark,
    flex: 1,
  },
  stepBody: {
    fontSize: theme.fontSize.small,
    color: theme.colors.textMuted,
    lineHeight: 18,
  },

  infoBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: theme.spacing.sm,
    backgroundColor: theme.colors.lightBlue,
    padding: theme.spacing.md,
    borderRadius: theme.radius.md,
    marginBottom: theme.spacing.xl,
  },
  infoText: {
    flex: 1,
    fontSize: theme.fontSize.small,
    color: theme.colors.primary,
    lineHeight: 18,
  },

  // ── QR Display ───────────────────────────────────────────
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
    fontSize: theme.fontSize.small,
    color: theme.colors.textMuted,
    marginBottom: 4,
  },
  qrValue: {
    fontSize: theme.fontSize.subtitle,
    fontWeight: '600',
    color: theme.colors.textDark,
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