// ============================================================
// src/components/FaceCaptureModal.js
//
// Face-detection gate shown BEFORE the orientation video.
//
// Flow:
//   1. TensorFlow + BlazeFace model initialises (CPU backend,
//      no GL context required).
//   2. Front camera opens. Visitor captures a photo.
//   3. BlazeFace counts faces in the photo.
//      - 0 faces → prompt retake
//      - 1 face  → user's own name used, straight to Confirm
//      - 2+ faces → collect companion names then Confirm
//   4. Photo uploaded to Supabase Storage bucket
//      'companion-photos' (must be PUBLIC).
//   5. Calls props.onComplete({ companions: string[], photoUrl: string })
//
// Props:
//   visible        boolean    – controls Modal visibility
//   user           object     – { name, person_id, ... }
//   onComplete     function   – ({ companions, photoUrl }) => void
//   onClose        function   – () => void   (header × button)
//
// Singleton pattern:
//   _blazefaceModel is kept in module scope so the weights are
//   downloaded only once per app session regardless of how many
//   times the modal is opened.
// ============================================================

import React, { useState, useEffect, useRef } from 'react';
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
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CameraView, Camera } from 'expo-camera';
import { Ionicons } from '@expo/vector-icons';
import { theme } from './theme';
import { supabase } from '../data/supabase';

// ── TensorFlow (static imports required by Metro bundler) ─────
import '@tensorflow/tfjs-react-native';        // registers RN backend
import * as tf from '@tensorflow/tfjs';
import { decodeJpeg } from '@tensorflow/tfjs-react-native';
import * as blazeface from '@tensorflow-models/blazeface';

// ── Singleton model ───────────────────────────────────────────
let _blazefaceModel  = null;
let _tfInitialised   = false;

const ensureTFReady = async () => {
  if (_tfInitialised) return;
  // CPU backend: no GLView needed, works reliably in Expo Go.
  await tf.setBackend('cpu');
  await tf.ready();
  _tfInitialised = true;
};

const getModel = async () => {
  if (_blazefaceModel) return _blazefaceModel;
  await ensureTFReady();
  _blazefaceModel = await blazeface.load();
  return _blazefaceModel;
};

// ── Face detection ────────────────────────────────────────────
const detectFaces = async (photoUri) => {
  const model = await getModel();

  // fetch() works with local file:// URIs in React Native.
  const response    = await fetch(photoUri);
  const arrayBuffer = await response.arrayBuffer();
  const uint8Array  = new Uint8Array(arrayBuffer);

  // decodeJpeg expects a Uint8Array of raw JPEG bytes.
  const imageTensor = decodeJpeg(uint8Array, 3);       // 3 = RGB channels
  const predictions = await model.estimateFaces(imageTensor, false);
  tf.dispose(imageTensor);                             // free memory

  return predictions.length;
};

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

// ── Component ─────────────────────────────────────────────────

// PHASES: 'loading' | 'camera' | 'detecting' | 'preview' | 'naming' | 'uploading'

export default function FaceCaptureModal({ visible, user, onComplete, onClose }) {
  const cameraRef = useRef(null);

  const [hasPermission, setHasPermission] = useState(null);
  const [phase,         setPhase]         = useState('loading');
  const [initError,     setInitError]     = useState(null);
  const [photo,         setPhoto]         = useState(null);       // { uri, width, height }
  const [faceCount,     setFaceCount]     = useState(0);
  const [companions,    setCompanions]    = useState([]);         // [user.name, ...others]

  // ── Reset + init on every open ────────────────────────────
  useEffect(() => {
    if (!visible) return;

    setPhase('loading');
    setInitError(null);
    setPhoto(null);
    setFaceCount(0);
    setCompanions([]);

    (async () => {
      // 1. Camera permission
      const { status } = await Camera.requestCameraPermissionsAsync();
      setHasPermission(status === 'granted');
      if (status !== 'granted') {
        setInitError(
          'Camera permission is required.\n' +
          'Please enable it in your device Settings and try again.'
        );
        return;
      }

      // 2. TF / model (first open: ~3-5 s download; subsequent opens: instant)
      try {
        await getModel();
        setPhase('camera');
      } catch (err) {
        console.error('[FaceCaptureModal] TF init error:', err);
        setInitError(
          'Could not load the face detection model.\n' +
          'Check your internet connection and try again.'
        );
      }
    })();
  }, [visible]);

  // ── Capture ───────────────────────────────────────────────
  const handleCapture = async () => {
    if (!cameraRef.current) return;
    try {
      const captured = await cameraRef.current.takePictureAsync({
        quality:        0.6,
        base64:         false,
        skipProcessing: false,
      });
      setPhoto(captured);
      setPhase('detecting');

      const count = await detectFaces(captured.uri);
      setFaceCount(count);

      if (count === 0) {
        // No face found — stay on preview so user can retake
        setPhase('preview');
      } else if (count === 1) {
        // Only the visitor themselves
        setCompanions([user.name]);
        setPhase('preview');
      } else {
        // Multiple faces — need companion names
        // Slot 0 = visitor (pre-filled, read-only), rest are empty
        setCompanions([user.name, ...Array(count - 1).fill('')]);
        setPhase('naming');
      }
    } catch (err) {
      console.error('[FaceCaptureModal] Capture / detection error:', err);
      Alert.alert('Error', 'Could not process photo. Please try again.');
      setPhoto(null);
      setPhase('camera');
    }
  };

  // ── Retake ────────────────────────────────────────────────
  const handleRetake = () => {
    setPhoto(null);
    setFaceCount(0);
    setCompanions([]);
    setPhase('camera');
  };

  // ── Confirm ───────────────────────────────────────────────
  const handleConfirm = async () => {
    // Validate companion slots (skip index 0 = visitor's own name)
    const trimmed  = companions.map((n) => n.trim());
    const hasEmpty = trimmed.slice(1).some((n) => !n);
    if (hasEmpty) {
      Alert.alert(
        'Missing Names',
        'Please fill in the name for every person detected in the photo.'
      );
      return;
    }

    setPhase('uploading');
    try {
      const photoUrl = await uploadCompanionPhoto(photo.uri, user.person_id);
      onComplete({ companions: trimmed, photoUrl });
    } catch (err) {
      console.error('[FaceCaptureModal] Upload error:', err);
      Alert.alert(
        'Upload Failed',
        'Could not save the photo. Please check your connection.',
        [
          { text: 'Retry',  onPress: handleConfirm },
          { text: 'Retake', onPress: handleRetake  },
        ]
      );
      // Restore previous phase so user can act
      setPhase(companions.length > 1 ? 'naming' : 'preview');
    }
  };

  // ── Companion name update ─────────────────────────────────
  const updateCompanion = (index, value) => {
    setCompanions((prev) => {
      const next = [...prev];
      next[index] = value;
      return next;
    });
  };

  // ── Phase renders ─────────────────────────────────────────

  const renderLoading = () => (
    <View style={styles.centerContainer}>
      <ActivityIndicator size="large" color={theme.colors.primary} />
      <Text style={styles.centreTitle}>Preparing Face Detection</Text>
      <Text style={styles.centreBody}>
        Loading AI model — this takes a few seconds on first use.
      </Text>
    </View>
  );

  const renderInitError = () => (
    <View style={styles.centerContainer}>
      <Ionicons name="alert-circle-outline" size={64} color={theme.colors.red} />
      <Text style={styles.centreTitle}>Setup Failed</Text>
      <Text style={styles.centreBody}>{initError}</Text>
      <TouchableOpacity style={styles.primaryBtn} onPress={onClose}>
        <Text style={styles.primaryBtnText}>Close</Text>
      </TouchableOpacity>
    </View>
  );

  const renderCamera = () => (
    <View style={styles.cameraWrapper}>
      <CameraView
        ref={cameraRef}
        style={styles.camera}
        facing="front"
      />
      {/* Overlay — NOT a child of CameraView; sibling via absolute fill */}
      <View style={styles.cameraOverlay} pointerEvents="none">
        <View style={styles.faceGuideOval} />
        <Text style={styles.cameraHint}>
          Position all faces within the oval
        </Text>
      </View>
      <TouchableOpacity style={styles.captureBtn} onPress={handleCapture}>
        <View style={styles.captureBtnInner} />
      </TouchableOpacity>
    </View>
  );

  const renderDetecting = () => (
    <View style={styles.centerContainer}>
      {photo && (
        <Image
          source={{ uri: photo.uri }}
          style={styles.photoThumb}
          resizeMode="cover"
        />
      )}
      <ActivityIndicator
        size="large"
        color={theme.colors.primary}
        style={{ marginTop: theme.spacing.md }}
      />
      <Text style={styles.centreTitle}>Analysing Photo</Text>
      <Text style={styles.centreBody}>Detecting faces…</Text>
    </View>
  );

  // 1-face or 0-face result
  const renderPreview = () => (
    <ScrollView contentContainerStyle={styles.previewContainer}>
      {photo && (
        <Image
          source={{ uri: photo.uri }}
          style={styles.photoPreview}
          resizeMode="cover"
        />
      )}

      {faceCount === 0 ? (
        <>
          <View style={[styles.badge, { backgroundColor: theme.colors.red }]}>
            <Ionicons name="alert-circle" size={18} color={theme.colors.white} />
            <Text style={styles.badgeText}>No face detected</Text>
          </View>
          <Text style={styles.resultBody}>
            Make sure your face is clearly visible, well-lit, and centred in the
            oval, then try again.
          </Text>
          <TouchableOpacity style={styles.outlineBtn} onPress={handleRetake}>
            <Ionicons name="camera" size={18} color={theme.colors.primary} />
            <Text style={styles.outlineBtnText}>Retake Photo</Text>
          </TouchableOpacity>
        </>
      ) : (
        <>
          <View style={[styles.badge, { backgroundColor: theme.colors.green }]}>
            <Ionicons name="checkmark-circle" size={18} color={theme.colors.white} />
            <Text style={styles.badgeText}>
              {faceCount === 1 ? '1 face detected — just you' : `${faceCount} faces detected`}
            </Text>
          </View>
          <Text style={styles.resultBody}>
            {faceCount === 1
              ? `Proceeding as ${user.name}.`
              : `Proceeding with ${faceCount} people.`}
          </Text>
          <View style={styles.btnRow}>
            <TouchableOpacity style={styles.outlineBtn} onPress={handleRetake}>
              <Ionicons name="camera" size={16} color={theme.colors.primary} />
              <Text style={styles.outlineBtnText}>Retake</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.solidBtn} onPress={handleConfirm}>
              <Ionicons name="checkmark" size={16} color={theme.colors.white} />
              <Text style={styles.solidBtnText}>Confirm</Text>
            </TouchableOpacity>
          </View>
        </>
      )}
    </ScrollView>
  );

  // 2+ faces: collect companion names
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
        <Ionicons name="people" size={18} color={theme.colors.white} />
        <Text style={styles.badgeText}>{faceCount} faces detected</Text>
      </View>

      <Text style={styles.resultBody}>
        Enter the name of each person. This will be shown to the security guard
        when you enter the plant.
      </Text>

      {companions.map((name, idx) => (
        <View key={idx} style={styles.nameRow}>
          <View style={styles.nameIndex}>
            <Text style={styles.nameIndexText}>{idx + 1}</Text>
          </View>

          {idx === 0 ? (
            // Visitor's own name — read-only
            <View style={[styles.nameInput, styles.nameInputReadonly]}>
              <Text style={styles.nameInputReadonlyText}>{name}</Text>
              <Text style={styles.nameInputHint}>You</Text>
            </View>
          ) : (
            <TextInput
              style={styles.nameInput}
              placeholder={`Companion ${idx} full name`}
              placeholderTextColor={theme.colors.textMuted}
              value={name}
              onChangeText={(v) => updateCompanion(idx, v)}
              autoCapitalize="words"
            />
          )}
        </View>
      ))}

      <View style={[styles.btnRow, { marginTop: theme.spacing.md }]}>
        <TouchableOpacity style={styles.outlineBtn} onPress={handleRetake}>
          <Ionicons name="camera" size={16} color={theme.colors.primary} />
          <Text style={styles.outlineBtnText}>Retake</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.solidBtn} onPress={handleConfirm}>
          <Ionicons name="checkmark" size={16} color={theme.colors.white} />
          <Text style={styles.solidBtnText}>Confirm &amp; Continue</Text>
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
    if (initError) return renderInitError();
    switch (phase) {
      case 'loading':   return renderLoading();
      case 'camera':    return renderCamera();
      case 'detecting': return renderDetecting();
      case 'preview':   return renderPreview();
      case 'naming':    return renderNaming();
      case 'uploading': return renderUploading();
      default:          return renderLoading();
    }
  };

  const headerTitle = {
    loading:   'Face Detection',
    camera:    'Take a Photo',
    detecting: 'Analysing…',
    preview:   'Confirm Photo',
    naming:    'Who is with you?',
    uploading: 'Saving…',
  }[phase] || 'Face Detection';

  return (
    <Modal
      visible={visible}
      animationType="slide"
      onRequestClose={onClose}
    >
      <SafeAreaView style={styles.safe}>
        {/* Header */}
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

        {/* Informational strip — visible only on camera phase */}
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

  // ── Header ────────────────────────────────────────────────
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

  // ── Info strip ────────────────────────────────────────────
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

  // ── Loading / Error ───────────────────────────────────────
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
  primaryBtn: {
    backgroundColor: theme.colors.primary,
    borderRadius: theme.radius.md,
    paddingVertical: theme.spacing.md,
    paddingHorizontal: theme.spacing.xl,
    marginTop: theme.spacing.sm,
  },
  primaryBtnText: {
    fontSize: theme.fontSize.body,
    fontWeight: '700',
    color: theme.colors.white,
  },

  // ── Camera ────────────────────────────────────────────────
  cameraWrapper: {
    flex: 1,
    backgroundColor: '#000',
    position: 'relative',
  },
  camera: {
    ...StyleSheet.absoluteFillObject,
  },
  cameraOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
  },
  faceGuideOval: {
    width: 220,
    height: 280,
    borderRadius: 110,
    borderWidth: 2.5,
    borderColor: 'rgba(255,255,255,0.8)',
    borderStyle: 'dashed',
    marginBottom: theme.spacing.xl,
  },
  cameraHint: {
    color: theme.colors.white,
    fontSize: theme.fontSize.body,
    fontWeight: '600',
    backgroundColor: 'rgba(0,0,0,0.45)',
    paddingHorizontal: theme.spacing.md,
    paddingVertical: 6,
    borderRadius: theme.radius.sm,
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
  captureBtnInner: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: theme.colors.white,
  },

  // ── Photo views ───────────────────────────────────────────
  photoPreview: {
    width: 260,
    height: 200,
    borderRadius: theme.radius.md,
    borderWidth: 0.5,
    borderColor: theme.colors.border,
    marginBottom: theme.spacing.sm,
  },
  photoThumb: {
    width: 120,
    height: 90,
    borderRadius: theme.radius.sm,
    borderWidth: 0.5,
    borderColor: theme.colors.border,
    marginBottom: theme.spacing.sm,
  },

  // ── Preview ───────────────────────────────────────────────
  previewContainer: {
    padding: theme.spacing.lg,
    alignItems: 'center',
    gap: theme.spacing.md,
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
  resultBody: {
    fontSize: theme.fontSize.body,
    color: theme.colors.textMuted,
    textAlign: 'center',
    lineHeight: 22,
  },

  // ── Naming ────────────────────────────────────────────────
  namingContainer: {
    padding: theme.spacing.lg,
    alignItems: 'center',
    gap: theme.spacing.md,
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
    backgroundColor: theme.colors.primary,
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

  // ── Buttons ───────────────────────────────────────────────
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