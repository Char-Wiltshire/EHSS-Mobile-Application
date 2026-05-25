// ============================================================
// src/screens/guard/ScanScreen.js
//
// CHANGES FROM PREVIOUS VERSION:
//   - After a successful QR validation the result modal now shows:
//       • Companion photo (fetched from companion_photo_url)
//       • List of companion names from the qr_codes row
//   - companions + photoUrl are passed into logEntry so the entry
//     log also records who was present.
//   - Real-time Supabase subscription unchanged.
//   - All other logic and styles preserved.
// ============================================================

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  Modal,
  ScrollView,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CameraView, Camera } from 'expo-camera';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '../../components/theme';
import { api } from '../../data/api';
import { useSupabaseRealtime } from '../../hooks/useSupabaseRealtime';

export default function ScanScreen({ route }) {
  const user  = route.params?.user;
  const token = route.params?.token;

  const [hasPermission,      setHasPermission]      = useState(null);
  const [scanned,            setScanned]            = useState(false);
  const [scanning,           setScanning]           = useState(true);
  const [resultModalVisible, setResultModalVisible] = useState(false);
  const [validationResult,   setValidationResult]   = useState(null);

  useEffect(() => {
    requestCameraPermission();
  }, []);

  const requestCameraPermission = async () => {
    const { status } = await Camera.requestCameraPermissionsAsync();
    setHasPermission(status === 'granted');
  };

  // ── Real-time subscription ────────────────────────────────
  useSupabaseRealtime({
    table:   'qr_codes',
    filter:  validationResult?.qrRecordId
               ? `id=eq.${validationResult.qrRecordId}`
               : undefined,
    enabled: resultModalVisible === true
             && validationResult?.valid === true
             && !!validationResult?.qrRecordId,

    onUpdate: (updatedRow) => {
      const now    = new Date();
      const expiry = new Date(updatedRow.valid_until);
      if (expiry < now) {
        setValidationResult((prev) => ({
          ...prev,
          valid:      false,
          reason:     'expired',
          message:    'This QR code was expired after scanning. Do not grant entry.',
          validUntil: updatedRow.valid_until,
        }));
      }
    },

    onDelete: () => {
      setValidationResult((prev) => ({
        ...prev,
        valid:   false,
        reason:  'not_found',
        message: 'This QR code has been revoked since scanning. Do not grant entry.',
      }));
    },
  });

  // ── QR scanning ─────────────────────────────────────────────

  const handleBarCodeScanned = async ({ data: rawData }) => {
    if (scanned) return;
    setScanned(true);
    setScanning(false);

    const scannedToken = rawData?.trim();

    if (!scannedToken) {
      setValidationResult({
        valid:       false,
        reason:      'not_found',
        message:     'QR code appears to be empty or corrupt.',
        person:      null,
        companions:  [],
        photoUrl:    null,
        qrRecordId:  null,
      });
      setResultModalVisible(true);
      return;
    }

    await validateEntry(scannedToken);
  };

  // ── Validation ───────────────────────────────────────────────

  const validateEntry = async (scannedToken) => {
    try {
      const { valid, reason, qrRecord } = await api.validateQRToken(scannedToken);

      // Companions and photo are on the qr_codes row (copied from submission
      // at approval time).
      const companions = qrRecord?.companions          ?? [];
      const photoUrl   = qrRecord?.companion_photo_url ?? null;

      if (valid) {
        setValidationResult({
          valid:       true,
          reason:      null,
          message:     'Access granted',
          person:      qrRecord.people,
          orientation: qrRecord.orientations?.name,
          validUntil:  qrRecord.valid_until,
          qrRecordId:  qrRecord.id,
          companions,   // ← NEW
          photoUrl,     // ← NEW
        });

        await api.logEntry(
          {
            personId:   qrRecord.people.id,
            batchId:    qrRecord.batch_id || null,
            guardId:    user.id,
            result:     'authorized',
            notes:      'QR token verified',
            companions, // ← NEW
            photoUrl,   // ← NEW
          },
          token
        );

      } else if (reason === 'expired') {
        const expiredOn = qrRecord?.valid_until
          ? new Date(qrRecord.valid_until).toLocaleDateString()
          : 'unknown date';

        setValidationResult({
          valid:       false,
          reason:      'expired',
          message:     `QR code expired on ${expiredOn}. The person must complete orientation again.`,
          person:      qrRecord.people,
          orientation: qrRecord.orientations?.name,
          validUntil:  qrRecord.valid_until,
          qrRecordId:  qrRecord.id,
          companions,
          photoUrl,
        });

        await api.logEntry(
          {
            personId:   qrRecord.people.id,
            batchId:    null,
            guardId:    user.id,
            result:     'denied',
            notes:      `QR code expired on ${expiredOn}`,
            companions,
            photoUrl,
          },
          token
        );

      } else {
        setValidationResult({
          valid:       false,
          reason:      'not_found',
          message:     'QR code is not recognised. It may be invalid or was never issued by this system.',
          person:      null,
          companions:  [],
          photoUrl:    null,
          qrRecordId:  null,
        });
      }

    } catch (error) {
      console.error('ScanScreen: validateEntry error', error);
      setValidationResult({
        valid:       false,
        reason:      'error',
        message:     'An error occurred while validating the QR code. Please try again.',
        person:      null,
        companions:  [],
        photoUrl:    null,
        qrRecordId:  null,
      });
    }

    setResultModalVisible(true);
  };

  // ── Reset ────────────────────────────────────────────────────

  const handleScanAgain = () => {
    setScanned(false);
    setScanning(true);
    setValidationResult(null);
    setResultModalVisible(false);
  };

  // ── Result colours / icons ───────────────────────────────────

  const getResultColor = (result) => {
    if (!result) return theme.colors.textMuted;
    if (result.valid)                return theme.colors.green;
    if (result.reason === 'expired') return '#E4A000';
    return theme.colors.red;
  };

  const getResultIcon = (result) => {
    if (!result) return 'help-circle';
    if (result.valid)                return 'checkmark-circle';
    if (result.reason === 'expired') return 'time';
    return 'close-circle';
  };

  const getResultTitle = (result) => {
    if (!result) return 'Unknown';
    if (result.valid)                return 'Access Granted';
    if (result.reason === 'expired') return 'QR Code Expired';
    return 'Access Denied';
  };

  // ── Permission screens ───────────────────────────────────────

  if (hasPermission === null) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Scan QR Code</Text>
        </View>
        <View style={styles.centerContainer}>
          <Text style={styles.messageText}>Requesting camera permission...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (hasPermission === false) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Scan QR Code</Text>
        </View>
        <View style={styles.centerContainer}>
          <Ionicons name="camera-off" size={80} color={theme.colors.textMuted} />
          <Text style={styles.errorTitle}>Camera Access Denied</Text>
          <Text style={styles.errorText}>
            Please enable camera permissions in your device settings to scan QR codes.
          </Text>
          <TouchableOpacity style={styles.retryButton} onPress={requestCameraPermission}>
            <Text style={styles.retryButtonText}>Request Permission</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  // ── Main screen ──────────────────────────────────────────────

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Scan QR Code</Text>
        <Text style={styles.headerSub}>
          {scanning ? 'Point camera at QR code' : 'Processing...'}
        </Text>
      </View>

      <View style={styles.cameraContainer}>
        {scanning && (
          <>
            <CameraView
              style={styles.camera}
              facing="back"
              onBarcodeScanned={scanned ? undefined : handleBarCodeScanned}
              barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
            />
            {/* Overlay is a sibling, NOT a child of CameraView */}
            <View style={styles.scanOverlay} pointerEvents="none">
              <View style={styles.scanOverlayTop} />
              <View style={styles.scanOverlayMiddle}>
                <View style={styles.scanOverlaySide} />
                <View style={styles.scanFrame}>
                  <View style={[styles.corner, styles.cornerTopLeft]} />
                  <View style={[styles.corner, styles.cornerTopRight]} />
                  <View style={[styles.corner, styles.cornerBottomLeft]} />
                  <View style={[styles.corner, styles.cornerBottomRight]} />
                </View>
                <View style={styles.scanOverlaySide} />
              </View>
              <View style={styles.scanOverlayBottom} />
            </View>
          </>
        )}

        {!scanning && !resultModalVisible && (
          <View style={styles.processingContainer}>
            <Text style={styles.processingText}>Validating...</Text>
          </View>
        )}
      </View>

      <View style={styles.instructionsContainer}>
        <View style={styles.instructionItem}>
          <Ionicons name="scan" size={24} color={theme.colors.primary} />
          <Text style={styles.instructionText}>
            Position the QR code within the frame
          </Text>
        </View>
        <View style={styles.instructionItem}>
          <Ionicons name="flash" size={24} color={theme.colors.primary} />
          <Text style={styles.instructionText}>
            Make sure there's adequate lighting
          </Text>
        </View>
      </View>

      {/* ── Result Modal ─────────────────────────────────────── */}
      <Modal
        visible={resultModalVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={handleScanAgain}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.resultModal}>

            {/* Coloured header */}
            <View
              style={[
                styles.resultHeader,
                { backgroundColor: getResultColor(validationResult) },
              ]}
            >
              <Ionicons
                name={getResultIcon(validationResult)}
                size={60}
                color={theme.colors.white}
              />
              <Text style={styles.resultTitle}>
                {getResultTitle(validationResult)}
              </Text>
            </View>

            <ScrollView style={styles.resultBody}>

              {/* Person info */}
              {validationResult?.person && (
                <View style={styles.personInfo}>
                  <Text style={styles.personName}>
                    {validationResult.person.name}
                  </Text>
                  <Text style={styles.personDetail}>
                    {validationResult.person.type} · {validationResult.person.email}
                  </Text>
                  {validationResult.person.id_number && (
                    <Text style={styles.personDetail}>
                      ID: {validationResult.person.id_number}
                    </Text>
                  )}
                </View>
              )}

              {/* Message box */}
              <View style={styles.messageBox}>
                <Text style={styles.messageText}>
                  {validationResult?.message}
                </Text>
              </View>

              {/* ── Companion Photo ──────────────────────────────
                  Shown whenever a photo URL is available,
                  regardless of whether entry was granted or denied.
                  Guards can use this to visually verify identity.
              ─────────────────────────────────────────────────── */}
              {validationResult?.photoUrl ? (
                <View style={styles.companionSection}>
                  <Text style={styles.companionSectionTitle}>
                    <Ionicons name="camera" size={14} color={theme.colors.textDark} />
                    {'  '}Orientation Photo
                  </Text>
                  <Image
                    source={{ uri: validationResult.photoUrl }}
                    style={styles.companionPhoto}
                    resizeMode="cover"
                  />
                  <Text style={styles.companionPhotoHint}>
                    Photo taken by the visitor before watching the orientation video.
                    Use this to verify the identities of the people entering.
                  </Text>
                </View>
              ) : null}

              {/* ── Companion Names ──────────────────────────────
                  List every name recorded at capture time.
                  Index 0 is always the QR code holder themselves.
              ─────────────────────────────────────────────────── */}
              {validationResult?.companions?.length > 0 && (
                <View style={styles.companionSection}>
                  <Text style={styles.companionSectionTitle}>
                    <Ionicons name="people" size={14} color={theme.colors.textDark} />
                    {'  '}People in This Group ({validationResult.companions.length})
                  </Text>
                  {validationResult.companions.map((name, idx) => (
                    <View key={idx} style={styles.companionRow}>
                      <View
                        style={[
                          styles.companionIndex,
                          { backgroundColor: idx === 0
                              ? getResultColor(validationResult)
                              : theme.colors.lightBlue },
                        ]}
                      >
                        <Text
                          style={[
                            styles.companionIndexText,
                            { color: idx === 0 ? theme.colors.white : theme.colors.primary },
                          ]}
                        >
                          {idx + 1}
                        </Text>
                      </View>
                      <View style={styles.companionNameWrap}>
                        <Text style={styles.companionName}>{name}</Text>
                        {idx === 0 && (
                          <Text style={styles.companionTag}>QR holder</Text>
                        )}
                      </View>
                      <Ionicons
                        name={idx === 0 ? 'qr-code' : 'person-outline'}
                        size={18}
                        color={theme.colors.textMuted}
                      />
                    </View>
                  ))}
                </View>
              )}

              {/* Orientation + expiry */}
              {(validationResult?.orientation || validationResult?.validUntil) && (
                <View
                  style={[
                    styles.orientationInfo,
                    {
                      borderLeftColor: getResultColor(validationResult),
                      backgroundColor: getResultColor(validationResult) + '10',
                    },
                  ]}
                >
                  {validationResult.orientation && (
                    <>
                      <Text style={styles.orientationLabel}>Orientation</Text>
                      <Text
                        style={[
                          styles.orientationName,
                          { color: getResultColor(validationResult) },
                        ]}
                      >
                        {validationResult.orientation}
                      </Text>
                    </>
                  )}

                  {validationResult.validUntil && (
                    <>
                      <Text style={[styles.orientationLabel, { marginTop: 8 }]}>
                        {validationResult.valid ? 'Valid Until' : 'Expired On'}
                      </Text>
                      <Text style={styles.orientationDate}>
                        {new Date(validationResult.validUntil).toLocaleDateString('en-US', {
                          year:  'numeric',
                          month: 'long',
                          day:   'numeric',
                        })}
                      </Text>
                    </>
                  )}
                </View>
              )}
            </ScrollView>

            {/* Scan again button */}
            <TouchableOpacity style={styles.scanAgainButton} onPress={handleScanAgain}>
              <Ionicons name="scan" size={20} color={theme.colors.white} />
              <Text style={styles.scanAgainText}>Scan Another</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

// ── Styles ───────────────────────────────────────────────────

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
  centerContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: theme.spacing.xl,
  },

  // ── Camera container ─────────────────────────────────────
  cameraContainer: {
    flex: 1,
    backgroundColor: '#000',
    position: 'relative',
  },
  camera: {
    ...StyleSheet.absoluteFillObject,
  },

  // ── Overlay ──────────────────────────────────────────────
  scanOverlay: {
    ...StyleSheet.absoluteFillObject,
    flexDirection: 'column',
  },
  scanOverlayTop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
  scanOverlayMiddle: {
    flexDirection: 'row',
    height: 280,
  },
  scanOverlaySide: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
  scanOverlayBottom: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
  },

  // ── Scan frame ───────────────────────────────────────────
  scanFrame: {
    width: 280,
    height: 280,
    position: 'relative',
  },
  corner: {
    position: 'absolute',
    width: 30,
    height: 30,
    borderColor: theme.colors.white,
  },
  cornerTopLeft: {
    top: 0, left: 0,
    borderTopWidth: 4, borderLeftWidth: 4,
    borderTopLeftRadius: theme.radius.lg,
  },
  cornerTopRight: {
    top: 0, right: 0,
    borderTopWidth: 4, borderRightWidth: 4,
    borderTopRightRadius: theme.radius.lg,
  },
  cornerBottomLeft: {
    bottom: 0, left: 0,
    borderBottomWidth: 4, borderLeftWidth: 4,
    borderBottomLeftRadius: theme.radius.lg,
  },
  cornerBottomRight: {
    bottom: 0, right: 0,
    borderBottomWidth: 4, borderRightWidth: 4,
    borderBottomRightRadius: theme.radius.lg,
  },
  processingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#000',
  },
  processingText: {
    fontSize: theme.fontSize.subtitle,
    fontWeight: '600',
    color: theme.colors.white,
    marginTop: theme.spacing.md,
  },

  // ── Instructions ──────────────────────────────────────────
  instructionsContainer: {
    backgroundColor: theme.colors.white,
    padding: theme.spacing.lg,
    gap: theme.spacing.md,
  },
  instructionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
  },
  instructionText: {
    flex: 1,
    fontSize: theme.fontSize.body,
    color: theme.colors.textDark,
  },

  // ── Permission error ──────────────────────────────────────
  errorTitle: {
    fontSize: theme.fontSize.title,
    fontWeight: '700',
    color: theme.colors.textDark,
    marginTop: theme.spacing.md,
    marginBottom: theme.spacing.xs,
  },
  errorText: {
    fontSize: theme.fontSize.body,
    color: theme.colors.textMuted,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: theme.spacing.lg,
  },
  retryButton: {
    backgroundColor: theme.colors.primary,
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.md,
    borderRadius: theme.radius.md,
  },
  retryButtonText: {
    fontSize: theme.fontSize.body,
    fontWeight: '700',
    color: theme.colors.white,
  },

  // ── Result Modal ──────────────────────────────────────────
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: theme.spacing.lg,
  },
  resultModal: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: theme.colors.white,
    borderRadius: theme.radius.lg,
    overflow: 'hidden',
  },
  resultHeader: {
    padding: theme.spacing.xl,
    alignItems: 'center',
  },
  resultTitle: {
    fontSize: theme.fontSize.title,
    fontWeight: '700',
    color: theme.colors.white,
    marginTop: theme.spacing.md,
  },
  resultBody: {
    maxHeight: 500,
    padding: theme.spacing.lg,
  },
  personInfo: {
    alignItems: 'center',
    marginBottom: theme.spacing.lg,
  },
  personName: {
    fontSize: theme.fontSize.title,
    fontWeight: '700',
    color: theme.colors.textDark,
    marginBottom: theme.spacing.xs,
  },
  personDetail: {
    fontSize: theme.fontSize.body,
    color: theme.colors.textMuted,
    marginBottom: 2,
    textTransform: 'capitalize',
  },
  messageBox: {
    backgroundColor: theme.colors.background,
    padding: theme.spacing.md,
    borderRadius: theme.radius.md,
    marginBottom: theme.spacing.md,
  },
  messageText: {
    fontSize: theme.fontSize.body,
    color: theme.colors.textDark,
    textAlign: 'center',
    lineHeight: 20,
  },

  // ── Companion section ─────────────────────────────────────
  companionSection: {
    backgroundColor: theme.colors.white,
    borderRadius: theme.radius.md,
    borderWidth: 0.5,
    borderColor: theme.colors.border,
    padding: theme.spacing.md,
    marginBottom: theme.spacing.md,
    gap: theme.spacing.sm,
  },
  companionSectionTitle: {
    fontSize: theme.fontSize.body,
    fontWeight: '700',
    color: theme.colors.textDark,
    marginBottom: theme.spacing.xs,
  },
  // Photo
  companionPhoto: {
    width: '100%',
    height: 180,
    borderRadius: theme.radius.sm,
    borderWidth: 0.5,
    borderColor: theme.colors.border,
  },
  companionPhotoHint: {
    fontSize: theme.fontSize.small,
    color: theme.colors.textMuted,
    lineHeight: 16,
    marginTop: 4,
  },
  // Name rows
  companionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    paddingVertical: theme.spacing.xs,
    borderBottomWidth: 0.5,
    borderBottomColor: theme.colors.border,
  },
  companionIndex: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  companionIndexText: {
    fontSize: theme.fontSize.small,
    fontWeight: '700',
  },
  companionNameWrap: {
    flex: 1,
  },
  companionName: {
    fontSize: theme.fontSize.body,
    fontWeight: '600',
    color: theme.colors.textDark,
  },
  companionTag: {
    fontSize: theme.fontSize.small,
    color: theme.colors.textMuted,
  },

  // ── Orientation info ──────────────────────────────────────
  orientationInfo: {
    padding: theme.spacing.md,
    borderRadius: theme.radius.md,
    borderLeftWidth: 4,
    marginBottom: theme.spacing.md,
  },
  orientationLabel: {
    fontSize: theme.fontSize.small,
    color: theme.colors.textMuted,
    marginBottom: 4,
  },
  orientationName: {
    fontSize: theme.fontSize.subtitle,
    fontWeight: '700',
    marginBottom: 4,
  },
  orientationDate: {
    fontSize: theme.fontSize.body,
    fontWeight: '600',
    color: theme.colors.textDark,
  },

  // ── Scan again ────────────────────────────────────────────
  scanAgainButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing.sm,
    backgroundColor: theme.colors.primary,
    padding: theme.spacing.lg,
  },
  scanAgainText: {
    fontSize: theme.fontSize.subtitle,
    fontWeight: '700',
    color: theme.colors.white,
  },
}); 