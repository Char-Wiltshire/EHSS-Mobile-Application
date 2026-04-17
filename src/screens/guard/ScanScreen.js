import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  TouchableOpacity,
  Alert,
  Modal,
  ScrollView,
} from 'react-native';
import { CameraView, Camera } from 'expo-camera';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '../../components/theme';
import { api } from '../../data/api';

export default function ScanScreen({ route }) {
  const user = route.params?.user;
  const token = route.params?.token;

  const [hasPermission, setHasPermission] = useState(null);
  const [scanned, setScanned] = useState(false);
  const [scanning, setScanning] = useState(true);
  const [scannedData, setScannedData] = useState(null);
  const [resultModalVisible, setResultModalVisible] = useState(false);
  const [validationResult, setValidationResult] = useState(null);

  useEffect(() => {
    requestCameraPermission();
  }, []);

  const requestCameraPermission = async () => {
    const { status } = await Camera.requestCameraPermissionsAsync();
    setHasPermission(status === 'granted');
  };

  const handleBarCodeScanned = async ({ type, data }) => {
    if (scanned) return;

    setScanned(true);
    setScanning(false);

    try {
      const qrData = JSON.parse(data);
      setScannedData(qrData);

      await validateEntry(qrData);
    } catch (error) {
      console.error('Error parsing QR code:', error);
      setValidationResult({
        success: false,
        message: 'Invalid QR code format',
        person: null,
      });
      setResultModalVisible(true);
    }
  };

  const validateEntry = async (qrData) => {
    try {

      const person = await api.getPerson(qrData.personId, token);

      const submissions = await api.getSubmissions(token);
      const submission = submissions.find(
        (s) =>
          s.person_id === qrData.personId &&
          s.orientation_id === qrData.orientationId &&
          s.status === 'approved'
      );

      if (!submission) {

        setValidationResult({
          success: false,
          message: 'Orientation not approved',
          person: person,
        });

        await api.logEntry(
          {
            personId: qrData.personId,
            batchId: null,
            guardId: user.id,
            result: 'denied',
            notes: 'Orientation not approved',
          },
          token
        );
      } else {

        setValidationResult({
          success: true,
          message: 'Access granted',
          person: person,
          submission: submission,
        });

        await api.logEntry(
          {
            personId: qrData.personId,
            batchId: submission.batch_id || null,
            guardId: user.id,
            result: 'authorized',
            notes: 'QR code verified',
          },
          token
        );
      }

      setResultModalVisible(true);
    } catch (error) {
      console.error('Error validating entry:', error);
      setValidationResult({
        success: false,
        message: 'Error validating QR code',
        person: null,
      });
      setResultModalVisible(true);
    }
  };

  const handleScanAgain = () => {
    setScanned(false);
    setScanning(true);
    setScannedData(null);
    setValidationResult(null);
    setResultModalVisible(false);
  };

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
          <TouchableOpacity
            style={styles.retryButton}
            onPress={requestCameraPermission}
          >
            <Text style={styles.retryButtonText}>Request Permission</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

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
          <CameraView
            style={styles.camera}
            facing="back"
            onBarcodeScanned={scanned ? undefined : handleBarCodeScanned}
            barcodeScannerSettings={{
              barcodeTypes: ['qr'],
            }}
          >
            <View style={styles.scanOverlay}>
              <View style={styles.scanFrame}>
                <View style={[styles.corner, styles.cornerTopLeft]} />
                <View style={[styles.corner, styles.cornerTopRight]} />
                <View style={[styles.corner, styles.cornerBottomLeft]} />
                <View style={[styles.corner, styles.cornerBottomRight]} />
              </View>
            </View>
          </CameraView>
        )}

        {!scanning && !resultModalVisible && (
          <View style={styles.processingContainer}>
            <View style={styles.spinner} />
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

      <Modal
        visible={resultModalVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={handleScanAgain}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.resultModal}>
            <View
              style={[
                styles.resultHeader,
                {
                  backgroundColor: validationResult?.success
                    ? theme.colors.green
                    : theme.colors.red,
                },
              ]}
            >
              <Ionicons
                name={
                  validationResult?.success ? 'checkmark-circle' : 'close-circle'
                }
                size={60}
                color={theme.colors.white}
              />
              <Text style={styles.resultTitle}>
                {validationResult?.success ? 'Access Granted' : 'Access Denied'}
              </Text>
            </View>

            <ScrollView style={styles.resultBody}>
              {validationResult?.person && (
                <View style={styles.personInfo}>
                  <Text style={styles.personName}>
                    {validationResult.person.name}
                  </Text>
                  <Text style={styles.personDetail}>
                    {validationResult.person.type} • {validationResult.person.email}
                  </Text>
                  {validationResult.person.id_number && (
                    <Text style={styles.personDetail}>
                      ID: {validationResult.person.id_number}
                    </Text>
                  )}
                </View>
              )}

              <View style={styles.messageBox}>
                <Text style={styles.messageText}>
                  {validationResult?.message}
                </Text>
              </View>

              {validationResult?.submission && (
                <View style={styles.orientationInfo}>
                  <Text style={styles.orientationLabel}>Orientation</Text>
                  <Text style={styles.orientationName}>
                    {validationResult.submission.orientations?.name || 'N/A'}
                  </Text>
                  <Text style={styles.orientationDate}>
                    Approved:{' '}
                    {new Date(
                      validationResult.submission.reviewed_at
                    ).toLocaleDateString()}
                  </Text>
                </View>
              )}
            </ScrollView>

            <TouchableOpacity
              style={styles.scanAgainButton}
              onPress={handleScanAgain}
            >
              <Ionicons name="scan" size={20} color={theme.colors.white} />
              <Text style={styles.scanAgainText}>Scan Another</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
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
  centerContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: theme.spacing.xl,
  },
  cameraContainer: {
    flex: 1,
    backgroundColor: '#000',
  },
  camera: {
    flex: 1,
  },
  scanOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scanFrame: {
    width: 280,
    height: 280,
    borderWidth: 2,
    borderColor: theme.colors.white,
    borderRadius: theme.radius.lg,
    position: 'relative',
  },
  corner: {
    position: 'absolute',
    width: 30,
    height: 30,
    borderColor: theme.colors.white,
  },
  cornerTopLeft: {
    top: -2,
    left: -2,
    borderTopWidth: 4,
    borderLeftWidth: 4,
    borderTopLeftRadius: theme.radius.lg,
  },
  cornerTopRight: {
    top: -2,
    right: -2,
    borderTopWidth: 4,
    borderRightWidth: 4,
    borderTopRightRadius: theme.radius.lg,
  },
  cornerBottomLeft: {
    bottom: -2,
    left: -2,
    borderBottomWidth: 4,
    borderLeftWidth: 4,
    borderBottomLeftRadius: theme.radius.lg,
  },
  cornerBottomRight: {
    bottom: -2,
    right: -2,
    borderBottomWidth: 4,
    borderRightWidth: 4,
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
    maxHeight: 400,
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
  },
  messageBox: {
    backgroundColor: theme.colors.background,
    padding: theme.spacing.md,
    borderRadius: theme.radius.md,
    marginBottom: theme.spacing.lg,
  },
  messageText: {
    fontSize: theme.fontSize.body,
    color: theme.colors.textDark,
    textAlign: 'center',
  },
  orientationInfo: {
    backgroundColor: theme.colors.lightBlue,
    padding: theme.spacing.md,
    borderRadius: theme.radius.md,
    borderLeftWidth: 4,
    borderLeftColor: theme.colors.primary,
  },
  orientationLabel: {
    fontSize: theme.fontSize.small,
    color: theme.colors.textMuted,
    marginBottom: 4,
  },
  orientationName: {
    fontSize: theme.fontSize.subtitle,
    fontWeight: '700',
    color: theme.colors.primary,
    marginBottom: 4,
  },
  orientationDate: {
    fontSize: theme.fontSize.small,
    color: theme.colors.textMuted,
  },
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