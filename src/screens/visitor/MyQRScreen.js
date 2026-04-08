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
    )
  }
}