// ============================================================
// src/components/FaceCaptureModal.js
//
// Real-time face detection gate shown BEFORE the orientation video.
// Uses react-native-vision-camera + react-native-vision-camera-face-detector.
//
// Flow:
//   1. Front camera opens. Faces are detected in real-time.
//      Each detected face gets a coloured bounding box drawn over it.
//      A live counter shows "X face(s) detected" at the bottom.
//   2. Visitor taps the capture button when everyone is in frame.
//   3. Photo is taken.
//      - 0 faces at capture time → prompt retake
//      - 1 face → visitor's name used automatically, straight to upload
//      - 2+ faces → name input screen for companions
//   4. Photo uploaded to Supabase Storage bucket 'companion-photos'.
//   5. Calls props.onComplete({ companions: string[], photoUrl: string })
//
// Props:
//   visible     boolean   — controls Modal visibility
//   user        object    — { name, person_id, ... }
//   onComplete  function  — ({ companions, photoUrl }) => void
//   onClose     function  — () => void
//
// Requirements (must be in a dev/preview build — not Expo Go):
//   npx expo install react-native-vision-camera
//   npm install react-native-vision-camera-face-detector --legacy-peer-deps
//   npx expo install react-native-reanimated
//
//   app.json plugins:
//     ["react-native-vision-camera", { "cameraPermissionText": "..." }]
//     "react-native-vision-camera-face-detector"
//
//   babel.config.js plugins:
//     'react-native-reanimated/plugin'   <- must be last
// ============================================================

import React, {
  useState,
  useEffect,
  useRef,
  useCallback,
} from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  TextInput,
  ScrollView,
  Alert,
  ActivityIndicator,
  Image,
  Dimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import {
  useCameraDevice,
  useCameraPermission,
  Camera,
} from 'react-native-vision-camera';
import { useFaceDetector } from 'react-native-vision-camera-face-detector';
import { theme } from '../theme';
import { runOnJS } from 'react-native-reanimated';
import { supabase } from '../lib/supabase';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

// ── Supabase Storage upload ───────────────────────────────────
const uploadCompanionPhoto = async (photoUri, personId) => {
  const filename    = `${personId}/${Date.now()}.jpg`;
  const response    = await fetch(photoUri);
  const arrayBuffer = await response.arrayBuffer();

  const { data, error } = await supabase.storage
    .from('companion-photos')
    .upload(filename, arrayBuffer, {
      contentType: 'image/jpeg',
      upsert:      false,
    });

  if (error) throw new Error(`Photo upload failed: ${error.message}`);

  const { data: urlData } = supabase.storage
    .from('companion-photos')
    .getPublicUrl(data.path);

  return urlData.publicUrl;
};

// ── Box colours — each detected face gets its own colour ──────
const BOX_COLORS = [
  '#00C853', // green
  '#2979FF', // blue
  '#FF6D00', // orange
  '#D500F9', // purple
  '#00BCD4', // cyan
  '#FF1744', // red
];

// ── Face bounding box overlay ─────────────────────────────────
// Scales face.bounds (in camera frame pixels) to screen pixels.
function FaceBox({ face, color, frameWidth, frameHeight, previewWidth, previewHeight }) {
  const scaleX = previewWidth  / frameWidth;
  const scaleY = previewHeight / frameHeight;

  const left   = face.bounds.x      * scaleX;
  const top    = face.bounds.y      * scaleY;
  const width  = face.bounds.width  * scaleX;
  const height = face.bounds.height * scaleY;

  return (
    <View
      style={[
        styles.faceBox,
        { left, top, width, height, borderColor: color },
      ]}
    />
  );
}

// ── Component ─────────────────────────────────────────────────
// PHASES: 'camera' | 'naming' | 'uploading'

export default function FaceCaptureModal({ visible, user, onComplete, onClose }) {
  const cameraRef = useRef(null);

  // Vision Camera
  const { hasPermission, requestPermission } = useCameraPermission();
  const device = useCameraDevice('front');

  // Face detector options — 'fast' is enough, we only need bounds
  const faceDetectionOptions = useRef({
    performanceMode:    'fast',
    classificationMode: 'none',
    contourMode:        'none',
    landmarkMode:       'none',
    trackingEnabled:    true,
  }).current;

  const { detectFaces } = useFaceDetector(faceDetectionOptions);

  // ── Component state ───────────────────────────────────────
  const [phase,         setPhase]         = useState('camera');
  const [faces,         setFaces]         = useState([]);
  const [frameSize,     setFrameSize]     = useState({ width: 1, height: 1 });
  const [previewSize,   setPreviewSize]   = useState({ width: SCREEN_WIDTH, height: SCREEN_HEIGHT });
  const [photo,         setPhoto]         = useState(null);
  const [capturedCount, setCapturedCount] = useState(0);
  const [companions,    setCompanions]    = useState([]);
  const [isCapturing,   setIsCapturing]   = useState(false);

  // ── Reset on every open ───────────────────────────────────
  useEffect(() => {
    if (!visible) return;
    setPhase('camera');
    setFaces([]);
    setPhoto(null);
    setCapturedCount(0);
    setCompanions([]);
    setIsCapturing(false);
    if (!hasPermission) requestPermission();
  }, [visible]);

  // ── Frame processor ───────────────────────────────────────
  // Runs on the camera thread; detected faces are bridged to JS.
  const frameProcessor = useCallback((frame) => {
    'worklet';
    const detectedFaces = detectFaces(frame);
    // runOnJS is injected by the worklet runtime — bridge to React state
    runOnJS(setFaces)(detectedFaces);
    runOnJS(setFrameSize)({ width: frame.width, height: frame.height });
  }, [detectFaces]);

  // ── Capture ───────────────────────────────────────────────
  const handleCapture = async () => {
    if (!cameraRef.current || isCapturing) return;

    const faceCountAtCapture = faces.length;

    if (faceCountAtCapture === 0) {
      Alert.alert(
        'No Face Detected',
        'Make sure your face is clearly visible and well-lit, then try again.'
      );
      return;
    }

    setIsCapturing(true);
    try {
      const captured = await cameraRef.current.takePhoto({
        qualityPrioritization: 'balanced',
        flash:                 'off',
        enableShutterSound:    true,
      });

      // takePhoto gives { path } — prefix file:// for Android
      const uri = `file://${captured.path}`;
      setPhoto({ uri });
      setCapturedCount(faceCountAtCapture);

      if (faceCountAtCapture === 1) {
        // Solo — skip naming entirely
        handleUpload({ uri }, [user?.name]);
      } else {
        // Multiple people — fill slot 0 with visitor name, rest empty
        setCompanions([user?.name, ...Array(faceCountAtCapture - 1).fill('')]);
        setPhase('naming');
      }
    } catch (err) {
      console.error('[FaceCaptureModal] Capture error:', err);
      Alert.alert('Error', 'Could not take photo. Please try again.');
    } finally {
      setIsCapturing(false);
    }
  };

  // ── Retake ────────────────────────────────────────────────
  const handleRetake = () => {
    setPhoto(null);
    setCapturedCount(0);
    setCompanions([]);
    setPhase('camera');
  };

  // ── Companion name update ─────────────────────────────────
  const updateCompanion = (index, value) => {
    setCompanions((prev) => {
      const next = [...prev];
      next[index] = value;
      return next;
    });
  };

  // ── Naming confirmed ──────────────────────────────────────
  const handleNamingConfirm = () => {
    const trimmed  = companions.map((n) => n.trim());
    const hasEmpty = trimmed.slice(1).some((n) => !n);
    if (hasEmpty) {
      Alert.alert(
        'Missing Names',
        'Please fill in the name for every person detected in the photo.'
      );
      return;
    }
    handleUpload(photo, trimmed);
  };

  // ── Upload ────────────────────────────────────────────────
  const handleUpload = async (photoObj, finalCompanions) => {
    setPhase('uploading');
    try {
      const photoUrl = await uploadCompanionPhoto(photoObj.uri, user?.person_id);
      onComplete({ companions: finalCompanions, photoUrl });
    } catch (err) {
      console.error('[FaceCaptureModal] Upload error:', err);
      Alert.alert(
        'Upload Failed',
        'Could not save the photo. Check your connection.',
        [
          { text: 'Retry',  onPress: () => handleUpload(photoObj, finalCompanions) },
          { text: 'Retake', onPress: handleRetake },
        ]
      );
      setPhase(finalCompanions.length > 1 ? 'naming' : 'camera');
    }
  };

  // ── Renders ───────────────────────────────────────────────

  const renderNoPermission = () => (
    <View style={styles.centerContainer}>
      <Ionicons name="camera-off-outline" size={64} color={theme.colors.red} />
      <Text style={styles.centreTitle}>Camera Permission Required</Text>
      <Text style={styles.centreBody}>
        Please enable camera access in your device Settings, then try again.
      </Text>
      <TouchableOpacity style={styles.solidBtn} onPress={requestPermission}>
        <Text style={styles.solidBtnText}>Grant Permission</Text>
      </TouchableOpacity>
      <TouchableOpacity style={[styles.outlineBtn, { alignSelf: 'stretch' }]} onPress={onClose}>
        <Text style={styles.outlineBtnText}>Close</Text>
      </TouchableOpacity>
    </View>
  );

  const renderNoDevice = () => (
    <View style={styles.centerContainer}>
      <Ionicons name="alert-circle-outline" size={64} color={theme.colors.red} />
      <Text style={styles.centreTitle}>Camera Not Available</Text>
      <Text style={styles.centreBody}>
        Could not access the front camera on this device.
      </Text>
      <TouchableOpacity style={styles.solidBtn} onPress={onClose}>
        <Text style={styles.solidBtnText}>Close</Text>
      </TouchableOpacity>
    </View>
  );

  const renderCamera = () => (
    <View
      style={styles.cameraWrapper}
      onLayout={(e) => {
        const { width, height } = e.nativeEvent.layout;
        setPreviewSize({ width, height });
      }}
    >
      {/* Live camera */}
      <Camera
        ref={cameraRef}
        style={StyleSheet.absoluteFill}
        device={device}
        isActive={visible && phase === 'camera'}
        photo={true}
        frameProcessor={frameProcessor}
        frameProcessorFps={15}
      />

      {/* Bounding boxes — absolute siblings of Camera, not children */}
      {faces.map((face, idx) => (
        <FaceBox
          key={face.trackingId ?? idx}
          face={face}
          color={BOX_COLORS[idx % BOX_COLORS.length]}
          frameWidth={frameSize.width}
          frameHeight={frameSize.height}
          previewWidth={previewSize.width}
          previewHeight={previewSize.height}
        />
      ))}

      {/* Live face count badge */}
      <View style={styles.faceCountBadge}>
        <Ionicons
          name={faces.length > 0 ? 'people' : 'person-outline'}
          size={18}
          color={theme.colors.white}
        />
        <Text style={styles.faceCountText}>
          {faces.length === 0
            ? 'No face detected'
            : faces.length === 1
              ? '1 face detected'
              : `${faces.length} faces detected`}
        </Text>
      </View>

      {/* Capture button */}
      <TouchableOpacity
        style={[
          styles.captureBtn,
          (faces.length === 0 || isCapturing) && styles.captureBtnDisabled,
        ]}
        onPress={handleCapture}
        disabled={faces.length === 0 || isCapturing}
      >
        {isCapturing
          ? <ActivityIndicator size="small" color={theme.colors.primary} />
          : <View style={styles.captureBtnInner} />
        }
      </TouchableOpacity>

      {/* Hint text above capture button */}
      <View style={styles.cameraHintBar}>
        <Text style={styles.cameraHintText}>
          {faces.length === 0
            ? 'Position your face in front of the camera'
            : faces.length === 1
              ? 'Tap the button to capture'
              : `${faces.length} people found — tap when ready`}
        </Text>
      </View>
    </View>
  );

  const renderNaming = () => (
    <ScrollView
      contentContainerStyle={styles.namingContainer}
      keyboardShouldPersistTaps="handled"
    >
      {photo && (
        <Image
          source={{ uri: photo.uri }}
          style={styles.photoThumb}
          resizeMode="cover"
        />
      )}

      <View style={[styles.badge, { backgroundColor: theme.colors.primary }]}>
        <Ionicons name="people" size={16} color={theme.colors.white} />
        <Text style={styles.badgeText}>
          {capturedCount} {capturedCount === 1 ? 'person' : 'people'} detected
        </Text>
      </View>

      <Text style={styles.namingBody}>
        Enter the full name of each person. This will be shown to the security
        guard when you enter the plant.
      </Text>

      {companions.map((name, idx) => (
        <View key={idx} style={styles.nameRow}>
          <View
            style={[
              styles.nameIndex,
              { backgroundColor: BOX_COLORS[idx % BOX_COLORS.length] },
            ]}
          >
            <Text style={styles.nameIndexText}>{idx + 1}</Text>
          </View>

          {idx === 0 ? (
            <View style={[styles.nameInput, styles.nameInputReadonly]}>
              <Text style={styles.nameInputReadonlyText}>{name}</Text>
              <Text style={styles.nameInputHint}>You</Text>
            </View>
          ) : (
            <TextInput
              style={styles.nameInput}
              placeholder={`Companion ${idx} — full name`}
              placeholderTextColor={theme.colors.textMuted}
              value={name}
              onChangeText={(v) => updateCompanion(idx, v)}
              autoCapitalize="words"
              returnKeyType="next"
            />
          )}
        </View>
      ))}

      <View style={[styles.btnRow, { marginTop: theme.spacing.md }]}>
        <TouchableOpacity style={styles.outlineBtn} onPress={handleRetake}>
          <Ionicons name="camera" size={16} color={theme.colors.primary} />
          <Text style={styles.outlineBtnText}>Retake</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.solidBtn} onPress={handleNamingConfirm}>
          <Ionicons name="checkmark" size={16} color={theme.colors.white} />
          <Text style={styles.solidBtnText}>Confirm & Continue</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );

  const renderUploading = () => (
    <View style={styles.centerContainer}>
      <ActivityIndicator size="large" color={theme.colors.primary} />
      <Text style={styles.centreTitle}>Saving Photo</Text>
      <Text style={styles.centreBody}>Uploading companion photo…</Text>
    </View>
  );

  const renderContent = () => {
    if (!hasPermission) return renderNoPermission();
    if (!device)        return renderNoDevice();
    switch (phase) {
      case 'camera':    return renderCamera();
      case 'naming':    return renderNaming();
      case 'uploading': return renderUploading();
      default:          return renderCamera();
    }
  };

  const headerTitle = {
    camera:    'Verify Identity',
    naming:    'Who is with you?',
    uploading: 'Saving…',
  }[phase] || 'Verify Identity';

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.safe}>

        <View style={styles.header}>
          <TouchableOpacity
            onPress={onClose}
            disabled={phase === 'uploading'}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Ionicons
              name="close"
              size={26}
              color={phase === 'uploading' ? 'transparent' : theme.colors.white}
            />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>{headerTitle}</Text>
          <View style={{ width: 26 }} />
        </View>

        {phase === 'camera' && (
          <View style={styles.infoStrip}>
            <Ionicons name="information-circle-outline" size={16} color={theme.colors.primary} />
            <Text style={styles.infoStripText}>
              A photo is required before watching this orientation.
              It will be shown to the security guard at the plant entrance.
            </Text>
          </View>
        )}

        <View style={styles.content}>{renderContent()}</View>
      </SafeAreaView>
    </Modal>
  );
}

// ── Styles ────────────────────────────────────────────────────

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
    fontSize: theme.fontSize.subtitle,
    fontWeight: '700',
    color: theme.colors.white,
    flex: 1,
    textAlign: 'center',
  },
  infoStrip: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: theme.spacing.sm,
    backgroundColor: theme.colors.lightBlue,
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.sm,
  },
  infoStripText: {
    flex: 1,
    fontSize: theme.fontSize.small,
    color: theme.colors.primary,
    lineHeight: 18,
  },
  content: {
    flex: 1,
  },
  centerContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: theme.spacing.xl,
    gap: theme.spacing.md,
  },
  centreTitle: {
    fontSize: theme.fontSize.subtitle,
    fontWeight: '700',
    color: theme.colors.textDark,
    textAlign: 'center',
  },
  centreBody: {
    fontSize: theme.fontSize.body,
    color: theme.colors.textMuted,
    textAlign: 'center',
    lineHeight: 22,
  },

  // Camera
  cameraWrapper: {
    flex: 1,
    backgroundColor: '#000',
    position: 'relative',
  },
  faceBox: {
    position: 'absolute',
    borderWidth: 2.5,
    borderRadius: 4,
  },
  faceCountBadge: {
    position: 'absolute',
    top: theme.spacing.md,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(0,0,0,0.6)',
    paddingHorizontal: theme.spacing.md,
    paddingVertical: 8,
    borderRadius: theme.radius.sm,
  },
  faceCountText: {
    color: theme.colors.white,
    fontSize: theme.fontSize.body,
    fontWeight: '700',
  },
  captureBtn: {
    position: 'absolute',
    bottom: 40,
    alignSelf: 'center',
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 3,
    borderColor: theme.colors.white,
    backgroundColor: 'rgba(255,255,255,0.25)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  captureBtnDisabled: {
    borderColor: 'rgba(255,255,255,0.3)',
    backgroundColor: 'rgba(0,0,0,0.3)',
  },
  captureBtnInner: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: theme.colors.white,
  },
  cameraHintBar: {
    position: 'absolute',
    bottom: 124,
    left: 0,
    right: 0,
    alignItems: 'center',
    paddingHorizontal: theme.spacing.lg,
  },
  cameraHintText: {
    color: theme.colors.white,
    fontSize: theme.fontSize.small,
    fontWeight: '600',
    backgroundColor: 'rgba(0,0,0,0.5)',
    paddingHorizontal: theme.spacing.md,
    paddingVertical: 6,
    borderRadius: theme.radius.sm,
    textAlign: 'center',
  },

  // Naming
  photoThumb: {
    width: 140,
    height: 110,
    borderRadius: theme.radius.sm,
    borderWidth: 0.5,
    borderColor: theme.colors.border,
    marginBottom: theme.spacing.sm,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radius.sm,
  },
  badgeText: {
    fontSize: theme.fontSize.body,
    fontWeight: '700',
    color: theme.colors.white,
  },
  namingContainer: {
    padding: theme.spacing.lg,
    alignItems: 'center',
    gap: theme.spacing.md,
  },
  namingBody: {
    fontSize: theme.fontSize.body,
    color: theme.colors.textMuted,
    textAlign: 'center',
    lineHeight: 22,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'stretch',
    gap: theme.spacing.sm,
  },
  nameIndex: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  nameIndexText: {
    fontSize: theme.fontSize.body,
    fontWeight: '700',
    color: theme.colors.white,
  },
  nameInput: {
    flex: 1,
    backgroundColor: theme.colors.white,
    borderRadius: theme.radius.sm,
    borderWidth: 1,
    borderColor: theme.colors.border,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm + 4,
    fontSize: theme.fontSize.body,
    color: theme.colors.textDark,
  },
  nameInputReadonly: {
    backgroundColor: theme.colors.background,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  nameInputReadonlyText: {
    fontSize: theme.fontSize.body,
    fontWeight: '600',
    color: theme.colors.textDark,
  },
  nameInputHint: {
    fontSize: theme.fontSize.small,
    color: theme.colors.textMuted,
  },

  // Buttons
  btnRow: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
    alignSelf: 'stretch',
  },
  outlineBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: theme.spacing.md,
    borderRadius: theme.radius.md,
    borderWidth: 1.5,
    borderColor: theme.colors.primary,
  },
  outlineBtnText: {
    fontSize: theme.fontSize.body,
    fontWeight: '700',
    color: theme.colors.primary,
  },
  solidBtn: {
    flex: 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: theme.spacing.md,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.green,
  },
  solidBtnText: {
    fontSize: theme.fontSize.body,
    fontWeight: '700',
    color: theme.colors.white,
  },
});