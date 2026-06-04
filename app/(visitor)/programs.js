// ============================================================
// app/(visitor)/programs.js
// Visitor "Programs" tab — lists assigned orientations, gates
// viewing behind FaceCaptureModal, plays the orientation video,
// and submits a completion for admin review.
//
// QR lock: while a non-expired QR for an orientation exists,
// the Watch/Resume button is replaced with a "QR Active" badge.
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
import { theme } from '../../src/theme';
import { api } from '../../src/data/api';
import FaceCaptureModal from '../../src/components/FaceCaptureModal';
import { useAuth } from '../../src/auth/AuthContext';
import { submissionStatus } from '../../src/utils/status';

export default function MyProgramsScreen() {
  const { user } = useAuth();

  const [submissions,         setSubmissions]         = useState([]);
  const [orientations,        setOrientations]        = useState([]);
  const [activeQRMap,         setActiveQRMap]         = useState({});
  const [loading,             setLoading]             = useState(true);
  const [selectedOrientation, setSelectedOrientation] = useState(null);
  const [videoProgress,       setVideoProgress]       = useState(0);
  const [videoDuration,       setVideoDuration]       = useState(0);
  const [isPlaying,           setIsPlaying]           = useState(false);
  const [hasCompleted,        setHasCompleted]        = useState(false);
  const [hasAcknowledged,     setHasAcknowledged]     = useState(false);
  const [isConnected,         setIsConnected]         = useState(true);

  const [faceCaptureVisible,  setFaceCaptureVisible]  = useState(false);
  const [pendingOrientation,  setPendingOrientation]  = useState(null);
  const [captureCache,        setCaptureCache]        = useState({});

  const progressIntervalRef = useRef(null);

  // Mirror of `videoProgress` for the autosave interval to read
  // without depending on it (which would tear the interval down
  // every render).
  const videoProgressRef = useRef(0);
  videoProgressRef.current = videoProgress;

  // Refetch when the active user changes (logout / login switch).
  useEffect(() => {
    fetchData();
  }, [user?.person_id, user?.token]);

  // Network status subscription — component-scoped, no deps.
  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener((state) => {
      setIsConnected(state.isConnected);
    });
    return () => {
      unsubscribe();
      if (progressIntervalRef.current) clearInterval(progressIntervalRef.current);
    };
  }, []);

  const fetchData = async () => {
    if (!user?.person_id) {
      setLoading(false);
      return;
    }
    try {
      const [submissionsData, orientationsData, qrData] = await Promise.all([
        api.getSubmissions(user?.token),
        api.getOrientation(user?.token),
        api.getQRCodes(user?.person_id, user?.token),
      ]);

      const mySubmissions = submissionsData.filter(
        (s) => s.person_id === user?.person_id
      );
      setSubmissions(mySubmissions);
      setOrientations(orientationsData);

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
      const key   = `orientation_progress_${user?.person_id}_${orientationId}`;
      const saved = await AsyncStorage.getItem(key);
      return saved ? parseFloat(saved) : 0;
    } catch {
      return 0;
    }
  };

  const saveProgress = async (orientationId, progress) => {
    try {
      const key = `orientation_progress_${user?.person_id}_${orientationId}`;
      await AsyncStorage.setItem(key, progress.toString());
    } catch (err) {
      console.error('MyProgramsScreen: saveProgress error:', err);
    }
  };

  const captureCacheKey = (orientationId) =>
    `face_capture_${user?.person_id}_${orientationId}`;

  const loadCaptureCache = async (orientationId) => {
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

  const handleWatchVideo = async (orientation) => {
    const status = getSubmissionStatus(orientation.id);

    if (status === 'approved') {
      Alert.alert('Already Completed', 'You have already completed this orientation.');
      return;
    }

    const cached = await loadCaptureCache(orientation.id);
    if (cached) {
      openVideoModal(orientation);
    } else {
      setPendingOrientation(orientation);
      setFaceCaptureVisible(true);
    }
  };

  const handleFaceCaptureComplete = async ({ companions, photoUrl }) => {
    setFaceCaptureVisible(false);
    if (!pendingOrientation) return;

    await saveCaptureCache(pendingOrientation.id, { companions, photoUrl });
    openVideoModal(pendingOrientation);
    setPendingOrientation(null);
  };

  const handleFaceCaptureClose = () => {
    setFaceCaptureVisible(false);
    setPendingOrientation(null);
  };

  const openVideoModal = async (orientation) => {
    setSelectedOrientation(orientation);
    const savedProgress = await loadProgress(orientation.id);
    setVideoProgress(savedProgress);
    setHasCompleted(savedProgress >= 95);
    setHasAcknowledged(false);
    setIsPlaying(true);
  };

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

  // Autosave video progress to AsyncStorage every 10s while a
  // video is open and playing. Reads the latest `videoProgress`
  // via `videoProgressRef` so the interval stays alive between
  // progress ticks — without that ref this effect would tear the
  // interval down before it could fire.
  useEffect(() => {
    if (!selectedOrientation || !isPlaying) return undefined;
    progressIntervalRef.current = setInterval(() => {
      const progress = videoProgressRef.current;
      if (progress > 0) saveProgress(selectedOrientation.id, progress);
    }, 10000);
    return () => {
      if (progressIntervalRef.current) clearInterval(progressIntervalRef.current);
    };
  }, [selectedOrientation, isPlaying]);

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
      const captureData = await loadCaptureCache(selectedOrientation.id);
      const companions  = captureData?.companions  || [user?.name];
      const photoUrl    = captureData?.photoUrl    || null;

      const existingSubmission = submissions.find(
        (s) => s.orientation_id === selectedOrientation.id && s.person_id === user?.person_id
      );

      if (existingSubmission) {
        await api.completeOrientationSubmission(
          existingSubmission.id,
          { videoWatched: true, videoProgress: 100, companions, photoUrl },
          user?.token
        );
      } else {
        await api.createOrientationSubmission(
          {
            personId:      user?.person_id,
            orientationId: selectedOrientation.id,
            videoWatched:  true,
            videoProgress: 100,
            status:        'pending',
            companions,
            photoUrl,
          },
          user?.token
        );
      }

      const progressKey = `orientation_progress_${user?.person_id}_${selectedOrientation.id}`;
      await AsyncStorage.removeItem(progressKey);

      Alert.alert(
        'Orientation Complete!',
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

  const getStatusColor = (status) => submissionStatus(status).color;
  const getStatusIcon  = (status) => submissionStatus(status).icon;
  const getStatusText  = (status) => submissionStatus(status).text;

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
            const status     = getSubmissionStatus(orientation.id);
            const progress   = getSubmissionProgress(orientation.id);
            const qrIsActive = hasActiveQR(orientation.id);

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

      <FaceCaptureModal
        visible={faceCaptureVisible}
        user={user}
        onComplete={handleFaceCaptureComplete}
        onClose={handleFaceCaptureClose}
      />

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

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  offlineBanner: {
    backgroundColor: theme.colors.offline,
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
    color: theme.colors.headerSub,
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
    color: theme.colors.headerSub,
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
