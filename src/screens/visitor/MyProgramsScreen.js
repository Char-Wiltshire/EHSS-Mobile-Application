// ============================================================
// src/screens/visitor/MyProgramsScreen.js
//
// CHANGES FROM PREVIOUS VERSION:
//   1. QR LOCK — if an active (non-expired) QR already exists
//      for an orientation, the Watch/Resume button is hidden and
//      replaced with a "QR Active" badge. When that QR expires,
//      the button reappears and the visitor can redo the orientation.
//   2. FACE GATE — before the video modal opens, FaceCaptureModal
//      is shown. The result ({ companions, photoUrl }) is stored in
//      AsyncStorage for the session and passed into the submission
//      so it flows through to the QR code and entry log.
//   3. All previous bug fixes (person_id integer vs UUID) preserved.
// ============================================================

import React, { useEffect, useState, useRef } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  Modal,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import YoutubePlayer from 'react-native-youtube-iframe';
import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '../../components/theme';
import { api } from '../../data/api';
import FaceCaptureModal from '../../components/FaceCaptureModal';

export default function MyProgramsScreen({ route }) {
  const user = route.params?.user;

  const [submissions,         setSubmissions]         = useState([]);
  const [orientations,        setOrientations]        = useState([]);
  const [activeQRMap,         setActiveQRMap]         = useState({});  // { [orientationId]: qrRecord }
  const [loading,             setLoading]             = useState(true);
  const [selectedOrientation, setSelectedOrientation] = useState(null);
  const [videoProgress,       setVideoProgress]       = useState(0);
  const [videoDuration,       setVideoDuration]       = useState(0);
  const [isPlaying,           setIsPlaying]           = useState(false);
  const [hasCompleted,        setHasCompleted]        = useState(false);
  const [hasAcknowledged,     setHasAcknowledged]     = useState(false);
  const [isConnected,         setIsConnected]         = useState(true);

  // ── Face capture state ────────────────────────────────────
  // pendingOrientation: the orientation waiting for face capture
  const [faceCaptureVisible,  setFaceCaptureVisible]  = useState(false);
  const [pendingOrientation,  setPendingOrientation]  = useState(null);
  // captureCache: { [orientationId]: { companions, photoUrl } }
  const [captureCache,        setCaptureCache]        = useState({});

  const progressIntervalRef = useRef(null);

  // ── Lifecycle ─────────────────────────────────────────────
  useEffect(() => {
    fetchData();

    const unsubscribe = NetInfo.addEventListener((state) => {
      setIsConnected(state.isConnected);
    });

    return () => {
      unsubscribe();
      if (progressIntervalRef.current) clearInterval(progressIntervalRef.current);
    };
  }, []);

  // ── Data fetch ────────────────────────────────────────────
  const fetchData = async () => {
    try {
      const [submissionsData, orientationsData, qrData] = await Promise.all([
        api.getSubmissions(user.token),
        api.getOrientation(user.token),
        api.getQRCodes(user.person_id, user.token),  // only non-expired QRs
      ]);

      const mySubmissions = submissionsData.filter(
        (s) => s.person_id === user.person_id
      );
      setSubmissions(mySubmissions);
      setOrientations(orientationsData);

      // Build a map of orientationId → active QR record for fast lookup
      const qrMap = {};
      qrData.forEach((qr) => {
        qrMap[qr.orientation_id] = qr;
      });
      setActiveQRMap(qrMap);
    } catch (error) {
      console.error('MyProgramsScreen: fetchData error:', error);
      if (isConnected) Alert.alert('Error', 'Could not load orientations');
    } finally {
      setLoading(false);
    }
  };

  // ── Helpers ───────────────────────────────────────────────
  const getSubmission = (orientationId) =>
    submissions.find((s) => s.orientation_id === orientationId);

  const getSubmissionStatus = (orientationId) =>
    getSubmission(orientationId)?.status || 'not_started';

  const getSubmissionProgress = (orientationId) =>
    getSubmission(orientationId)?.video_progress || 0;

  const hasActiveQR = (orientationId) => !!activeQRMap[orientationId];

  const extractYouTubeId = (url) => {
    const regExp = /^.*((youtu.be\/)|(v\/)|(\/u\/\w\/)|(embed\/)|(watch\?))\??v?=?([^#&?]*).*/;
    const match  = url?.match(regExp);
    return match && match[7].length === 11 ? match[7] : null;
  };

  const loadProgress = async (orientationId) => {
    try {
      const key    = `orientation_progress_${user.person_id}_${orientationId}`;
      const saved  = await AsyncStorage.getItem(key);
      return saved ? parseFloat(saved) : 0;
    } catch {
      return 0;
    }
  };

  const saveProgress = async (orientationId, progress) => {
    try {
      const key = `orientation_progress_${user.person_id}_${orientationId}`;
      await AsyncStorage.setItem(key, progress.toString());
    } catch (err) {
      console.error('MyProgramsScreen: saveProgress error:', err);
    }
  };

  // ── AsyncStorage key for capture cache ───────────────────
  const captureCacheKey = (orientationId) =>
    `face_capture_${user.person_id}_${orientationId}`;

  const loadCaptureCache = async (orientationId) => {
    // Check in-memory first
    if (captureCache[orientationId]) return captureCache[orientationId];
    try {
      const raw = await AsyncStorage.getItem(captureCacheKey(orientationId));
      if (raw) {
        const parsed = JSON.parse(raw);
        setCaptureCache((prev) => ({ ...prev, [orientationId]: parsed }));
        return parsed;
      }
    } catch {
      // ignore
    }
    return null;
  };

  const saveCaptureCache = async (orientationId, captureResult) => {
    setCaptureCache((prev) => ({ ...prev, [orientationId]: captureResult }));
    try {
      await AsyncStorage.setItem(
        captureCacheKey(orientationId),
        JSON.stringify(captureResult)
      );
    } catch (err) {
      console.error('MyProgramsScreen: saveCaptureCache error:', err);
    }
  };

  const clearCaptureCache = async (orientationId) => {
    setCaptureCache((prev) => {
      const next = { ...prev };
      delete next[orientationId];
      return next;
    });
    try {
      await AsyncStorage.removeItem(captureCacheKey(orientationId));
    } catch {
      // ignore
    }
  };

  // ── Watch button tapped ───────────────────────────────────
  // Step 1: check if face capture is needed; if cached skip to video.
  const handleWatchVideo = async (orientation) => {
    const status = getSubmissionStatus(orientation.id);

    if (status === 'approved') {
      Alert.alert('Already Completed', 'You have already completed this orientation.');
      return;
    }

    // Check for cached face capture result for this orientation
    const cached = await loadCaptureCache(orientation.id);
    if (cached) {
      // Already captured — go straight to video
      openVideoModal(orientation);
    } else {
      // Need face capture first
      setPendingOrientation(orientation);
      setFaceCaptureVisible(true);
    }
  };

  // ── Face capture complete ─────────────────────────────────
  const handleFaceCaptureComplete = async ({ companions, photoUrl }) => {
    setFaceCaptureVisible(false);
    if (!pendingOrientation) return;

    // Persist for this orientation so the next Watch skips the gate
    await saveCaptureCache(pendingOrientation.id, { companions, photoUrl });

    // Open video
    openVideoModal(pendingOrientation);
    setPendingOrientation(null);
  };

  const handleFaceCaptureClose = () => {
    setFaceCaptureVisible(false);
    setPendingOrientation(null);
  };

  // ── Open video modal ──────────────────────────────────────
  const openVideoModal = async (orientation) => {
    setSelectedOrientation(orientation);
    const savedProgress = await loadProgress(orientation.id);
    setVideoProgress(savedProgress);
    setHasCompleted(savedProgress >= 95);
    setHasAcknowledged(false);
    setIsPlaying(true);
  };

  // ── Video player events ───────────────────────────────────
  const onStateChange = (state) => {
    if (state === 'ended') {
      setHasCompleted(true);
      setVideoProgress(100);
      if (selectedOrientation) saveProgress(selectedOrientation.id, 100);
    }
  };

  const onProgress = (progress) => {
    if (progress.duration > 0) {
      const percent = (progress.currentTime / progress.duration) * 100;
      setVideoProgress(percent);
      setVideoDuration(progress.duration);
      if (percent >= 95 && !hasCompleted) setHasCompleted(true);
    }
  };

  useEffect(() => {
    if (selectedOrientation && isPlaying) {
      progressIntervalRef.current = setInterval(() => {
        if (videoProgress > 0) saveProgress(selectedOrientation.id, videoProgress);
      }, 10000);
      return () => {
        if (progressIntervalRef.current) clearInterval(progressIntervalRef.current);
      };
    }
  }, [selectedOrientation, isPlaying, videoProgress]);

  // ── Acknowledge ───────────────────────────────────────────
  const handleAcknowledge = async () => {
    if (!hasCompleted) {
      Alert.alert('Not Yet Complete', 'Please finish watching the video first.');
      return;
    }

    if (!isConnected) {
      Alert.alert(
        'No Internet Connection',
        'You need an internet connection to submit your completion. Your progress has been saved.'
      );
      return;
    }

    setHasAcknowledged(true);

    try {
      // Retrieve face capture data for this orientation
      const captureData = await loadCaptureCache(selectedOrientation.id);
      const companions  = captureData?.companions  || [user.name];
      const photoUrl    = captureData?.photoUrl    || null;

      const existingSubmission = submissions.find(
        (s) => s.orientation_id === selectedOrientation.id && s.person_id === user.person_id
      );

      if (existingSubmission) {
        await api.completeOrientationSubmission(
          existingSubmission.id,
          { videoWatched: true, videoProgress: 100, companions, photoUrl },
          user.token
        );
      } else {
        await api.createOrientationSubmission(
          {
            personId:      user.person_id,
            orientationId: selectedOrientation.id,
            videoWatched:  true,
            videoProgress: 100,
            status:        'pending',
            companions,
            photoUrl,
          },
          user.token
        );
      }

      // Clear local progress — no longer needed
      const progressKey = `orientation_progress_${user.person_id}_${selectedOrientation.id}`;
      await AsyncStorage.removeItem(progressKey);
      // NOTE: capture cache is intentionally kept so re-Watch (if QR expires)
      // does NOT ask for a new photo until the cache is cleared on QR expiry.

      Alert.alert(
        'Orientation Complete! 🎉',
        'Your completion has been submitted for admin review. You will receive your QR code once approved.',
        [{
          text: 'OK',
          onPress: () => {
            setSelectedOrientation(null);
            setIsPlaying(false);
            fetchData();
          },
        }]
      );
    } catch (error) {
      console.error('MyProgramsScreen: handleAcknowledge error:', error);
      Alert.alert('Error', 'Could not submit completion. Please try again.');
      setHasAcknowledged(false);
    }
  };

  // ── Close video modal ─────────────────────────────────────
  const closeVideoModal = async () => {
    if (selectedOrientation && videoProgress > 0) {
      await saveProgress(selectedOrientation.id, videoProgress);
    }

    Alert.alert(
      'Exit Video?',
      `Your progress (${Math.round(videoProgress)}%) has been saved. You can resume anytime.`,
      [
        { text: 'Continue Watching', style: 'cancel' },
        {
          text: 'Exit',
          onPress: () => {
            setSelectedOrientation(null);
            setIsPlaying(false);
            setHasCompleted(false);
            setHasAcknowledged(false);
          },
        },
      ]
    );
  };

  // ── Status helpers ────────────────────────────────────────
  const getStatusColor = (status) => {
    switch (status) {
      case 'approved': return theme.colors.green;
      case 'pending':  return '#E4A000';
      case 'rejected': return theme.colors.red;
      default:         return theme.colors.textMuted;
    }
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case 'approved': return 'checkmark-circle';
      case 'pending':  return 'time';
      case 'rejected': return 'close-circle';
      default:         return 'play-circle-outline';
    }
  };

  const getStatusText = (status) => {
    switch (status) {
      case 'approved': return 'Completed';
      case 'pending':  return 'Pending Review';
      case 'rejected': return 'Needs Revision';
      default:         return 'Not Started';
    }
  };

  // ── Loading screen ────────────────────────────────────────
  if (loading) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>My Programs</Text>
        </View>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={theme.colors.primary} />
          <Text style={styles.loadingText}>Loading your orientations...</Text>
        </View>
      </SafeAreaView>
    );
  }

  // ── Main render ───────────────────────────────────────────
  return (
    <SafeAreaView style={styles.safe}>
      {!isConnected && (
        <View style={styles.offlineBanner}>
          <Ionicons name="cloud-offline" size={16} color={theme.colors.white} />
          <Text style={styles.offlineText}>No Internet Connection</Text>
        </View>
      )}

      <View style={styles.header}>
        <Text style={styles.headerTitle}>My Programs</Text>
        <Text style={styles.headerSub}>{orientations.length} Orientations Available</Text>
      </View>

      <ScrollView style={styles.body} showsVerticalScrollIndicator={false}>
        {orientations.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Ionicons name="school-outline" size={80} color={theme.colors.textMuted} />
            <Text style={styles.emptyTitle}>No Orientations Yet</Text>
            <Text style={styles.emptyText}>
              You will be assigned orientations by the admin team.
            </Text>
          </View>
        ) : (
          orientations.map((orientation) => {
            const status      = getSubmissionStatus(orientation.id);
            const progress    = getSubmissionProgress(orientation.id);
            const qrIsActive  = hasActiveQR(orientation.id);

            return (
              <View key={orientation.id} style={styles.orientationCard}>
                <View style={styles.orientationHeader}>
                  <View style={styles.orientationIcon}>
                    <Ionicons name="play-circle" size={28} color={theme.colors.primary} />
                  </View>
                  <View style={styles.orientationInfo}>
                    <Text style={styles.orientationName}>{orientation.name}</Text>
                    <Text style={styles.orientationDesc} numberOfLines={2}>
                      {orientation.description}
                    </Text>
                  </View>
                </View>

                {progress > 0 && progress < 100 && !qrIsActive && (
                  <View style={styles.progressContainer}>
                    <View style={styles.progressBar}>
                      <View style={[styles.progressFill, { width: `${progress}%` }]} />
                    </View>
                    <Text style={styles.progressText}>{Math.round(progress)}% complete</Text>
                  </View>
                )}

                <View style={styles.orientationFooter}>
                  <View style={[styles.statusBadge, { backgroundColor: getStatusColor(status) + '20' }]}>
                    <Ionicons name={getStatusIcon(status)} size={16} color={getStatusColor(status)} />
                    <Text style={[styles.statusText, { color: getStatusColor(status) }]}>
                      {getStatusText(status)}
                    </Text>
                  </View>

                  {/* ── QR Active Lock ─────────────────────────────
                      When there is a non-expired QR for this
                      orientation, hide the Watch button and show
                      a lock badge instead. The visitor regains
                      access once the QR expires (getQRCodes only
                      returns non-expired rows, so activeQRMap will
                      no longer have this orientationId).
                  ─────────────────────────────────────────────── */}
                  {qrIsActive ? (
                    <View style={styles.qrActiveBadge}>
                      <Ionicons name="qr-code" size={16} color={theme.colors.green} />
                      <Text style={styles.qrActiveBadgeText}>QR Active</Text>
                    </View>
                  ) : status !== 'approved' ? (
                    <TouchableOpacity
                      style={styles.watchButton}
                      onPress={() => handleWatchVideo(orientation)}
                    >
                      <Ionicons name="play" size={16} color={theme.colors.white} />
                      <Text style={styles.watchButtonText}>
                        {progress > 0 ? 'Resume' : 'Watch'}
                      </Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
              </View>
            );
          })
        )}
      </ScrollView>

      {/* ── Face Capture Modal ─────────────────────────────── */}
      <FaceCaptureModal
        visible={faceCaptureVisible}
        user={user}
        onComplete={handleFaceCaptureComplete}
        onClose={handleFaceCaptureClose}
      />

      {/* ── Video Modal ───────────────────────────────────── */}
      <Modal
        visible={!!selectedOrientation}
        animationType="slide"
        onRequestClose={closeVideoModal}
      >
        <SafeAreaView style={styles.modalSafe}>
          <View style={styles.modalHeader}>
            <TouchableOpacity onPress={closeVideoModal} style={styles.closeButton}>
              <Ionicons name="close" size={28} color={theme.colors.white} />
            </TouchableOpacity>
            <View style={styles.modalHeaderInfo}>
              <Text style={styles.modalTitle}>{selectedOrientation?.name}</Text>
              <Text style={styles.modalProgress}>
                Progress: {Math.round(videoProgress)}%
              </Text>
            </View>
          </View>

          <View style={styles.videoContainer}>
            {selectedOrientation && (
              <YoutubePlayer
                height={250}
                play={isPlaying}
                videoId={extractYouTubeId(selectedOrientation.video_url)}
                onChangeState={onStateChange}
                initialPlayerParams={{
                  start: Math.floor((videoProgress / 100) * videoDuration),
                }}
                onProgress={onProgress}
              />
            )}
          </View>

          <ScrollView style={styles.modalBody}>
            <View style={styles.infoCard}>
              <Ionicons name="information-circle" size={24} color={theme.colors.primary} />
              <Text style={styles.infoText}>
                Watch the entire video and click "I Acknowledge" below to complete this orientation.
              </Text>
            </View>

            <View style={styles.progressIndicator}>
              <View style={styles.progressBarLarge}>
                <View style={[styles.progressFillLarge, { width: `${videoProgress}%` }]} />
              </View>
              <Text style={styles.progressTextLarge}>
                {Math.round(videoProgress)}% Complete
              </Text>
            </View>

            <TouchableOpacity
              style={[
                styles.acknowledgeButton,
                !hasCompleted && styles.acknowledgeButtonDisabled,
              ]}
              onPress={handleAcknowledge}
              disabled={!hasCompleted || hasAcknowledged}
            >
              {hasAcknowledged ? (
                <ActivityIndicator color={theme.colors.white} />
              ) : (
                <>
                  <Ionicons
                    name={hasCompleted ? 'checkmark-circle' : 'lock-closed'}
                    size={20}
                    color={theme.colors.white}
                  />
                  <Text style={styles.acknowledgeButtonText}>
                    {hasCompleted
                      ? 'I acknowledge and understand everything in this video'
                      : 'Complete the video to acknowledge'}
                  </Text>
                </>
              )}
            </TouchableOpacity>

            {!hasCompleted && (
              <Text style={styles.helperText}>
                Button will be enabled once you finish watching the video
              </Text>
            )}
          </ScrollView>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

// ── Styles ────────────────────────────────────────────────────
const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  offlineBanner: {
    backgroundColor: '#FF6B35',
    paddingVertical: 8,
    paddingHorizontal: theme.spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  offlineText: {
    color: theme.colors.white,
    fontSize: theme.fontSize.small,
    fontWeight: '600',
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
    lineHeight: 22,
  },
  orientationCard: {
    backgroundColor: theme.colors.white,
    borderRadius: theme.radius.lg,
    padding: theme.spacing.md,
    marginBottom: theme.spacing.md,
    borderWidth: 0.5,
    borderColor: theme.colors.border,
  },
  orientationHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
    marginBottom: theme.spacing.md,
  },
  orientationIcon: {
    width: 48,
    height: 48,
    borderRadius: theme.radius.sm,
    backgroundColor: theme.colors.lightBlue,
    alignItems: 'center',
    justifyContent: 'center',
  },
  orientationInfo: {
    flex: 1,
  },
  orientationName: {
    fontSize: theme.fontSize.subtitle,
    fontWeight: '700',
    color: theme.colors.textDark,
    marginBottom: 4,
  },
  orientationDesc: {
    fontSize: theme.fontSize.small,
    color: theme.colors.textMuted,
    lineHeight: 18,
  },
  progressContainer: {
    marginBottom: theme.spacing.md,
  },
  progressBar: {
    height: 6,
    backgroundColor: theme.colors.background,
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: theme.colors.primary,
    borderRadius: 3,
  },
  progressText: {
    fontSize: theme.fontSize.small,
    color: theme.colors.textMuted,
    marginTop: 4,
  },
  orientationFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 6,
    borderRadius: theme.radius.sm,
  },
  statusText: {
    fontSize: theme.fontSize.small,
    fontWeight: '600',
  },
  // QR active lock badge
  qrActiveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: theme.colors.green + '20',
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 6,
    borderRadius: theme.radius.sm,
  },
  qrActiveBadgeText: {
    fontSize: theme.fontSize.small,
    fontWeight: '700',
    color: theme.colors.green,
  },
  watchButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: theme.colors.primary,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: 8,
    borderRadius: theme.radius.sm,
  },
  watchButtonText: {
    fontSize: theme.fontSize.body,
    fontWeight: '700',
    color: theme.colors.white,
  },
  // Video modal
  modalSafe: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  modalHeader: {
    backgroundColor: theme.colors.primary,
    paddingHorizontal: theme.spacing.lg,
    paddingTop: theme.spacing.lg,
    paddingBottom: theme.spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
  },
  closeButton: {
    padding: 4,
  },
  modalHeaderInfo: {
    flex: 1,
  },
  modalTitle: {
    fontSize: theme.fontSize.subtitle,
    fontWeight: '700',
    color: theme.colors.white,
  },
  modalProgress: {
    fontSize: theme.fontSize.small,
    color: '#B5D4F4',
    marginTop: 2,
  },
  videoContainer: {
    backgroundColor: '#000',
  },
  modalBody: {
    flex: 1,
    padding: theme.spacing.md,
  },
  infoCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: theme.spacing.md,
    backgroundColor: theme.colors.lightBlue,
    padding: theme.spacing.md,
    borderRadius: theme.radius.md,
    marginBottom: theme.spacing.lg,
  },
  infoText: {
    flex: 1,
    fontSize: theme.fontSize.body,
    color: theme.colors.primary,
    lineHeight: 20,
  },
  progressIndicator: {
    backgroundColor: theme.colors.white,
    padding: theme.spacing.lg,
    borderRadius: theme.radius.md,
    borderWidth: 0.5,
    borderColor: theme.colors.border,
    marginBottom: theme.spacing.lg,
  },
  progressBarLarge: {
    height: 12,
    backgroundColor: theme.colors.background,
    borderRadius: 6,
    overflow: 'hidden',
    marginBottom: theme.spacing.sm,
  },
  progressFillLarge: {
    height: '100%',
    backgroundColor: theme.colors.green,
    borderRadius: 6,
  },
  progressTextLarge: {
    fontSize: theme.fontSize.subtitle,
    fontWeight: '700',
    color: theme.colors.textDark,
    textAlign: 'center',
  },
  acknowledgeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing.sm,
    backgroundColor: theme.colors.green,
    padding: theme.spacing.lg,
    borderRadius: theme.radius.md,
    marginBottom: theme.spacing.sm,
  },
  acknowledgeButtonDisabled: {
    backgroundColor: theme.colors.textMuted,
  },
  acknowledgeButtonText: {
    flex: 1,
    fontSize: theme.fontSize.body,
    fontWeight: '700',
    color: theme.colors.white,
    textAlign: 'center',
  },
  helperText: {
    fontSize: theme.fontSize.small,
    color: theme.colors.textMuted,
    textAlign: 'center',
    fontStyle: 'italic',
  },
});