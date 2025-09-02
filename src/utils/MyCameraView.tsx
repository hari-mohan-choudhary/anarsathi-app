// src/components/MyCameraView.tsx
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  Camera,
  useCameraDevice,
  useCameraPermission,
  useMicrophonePermission,
  type PhotoFile,
  type VideoFile,
} from 'react-native-vision-camera';
import {
  AppState,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';

type Facing = 'front' | 'back';

interface MyCameraViewProps {
  isActive?: boolean; // External toggle for camera (default: true)
  initialFacing?: Facing; // Default camera (back/front)
  enableVideo?: boolean; // Show record UI and allow recording
  onPhoto?: (file: PhotoFile) => void; // Callback after takePhoto
  onVideo?: (file: VideoFile) => void; // Callback after stopRecording
  onPermissionBlocked?: () => void; // If user permanently denies permission
}

export default function MyCameraView({
  isActive = true,
  initialFacing = 'back',
  enableVideo = false,
  onPhoto,
  onVideo,
  onPermissionBlocked,
}: MyCameraViewProps) {
  const [facing, setFacing] = useState<Facing>(initialFacing);
  const device = useCameraDevice(facing);

  // Permissions
  const { hasPermission, requestPermission, status } = useCameraPermission();
  const micPerm = useMicrophonePermission();
  const needMic = enableVideo;

  // App foreground awareness (pause camera in background)
  const [isForeground, setIsForeground] = useState(true);
  useEffect(() => {
    const sub = AppState.addEventListener('change', s =>
      setIsForeground(s === 'active'),
    );
    return () => sub.remove();
  }, []);

  // Zoom (normalized 0..1 mapped to device zoom range)
  const [zoomPct, setZoomPct] = useState(0); // 0..1
  const minZoom = device?.minZoom ?? 1;
  const maxZoom = device?.maxZoom ?? 1;
  const neutralZoom = device?.neutralZoom ?? minZoom;
  const zoomValue = useMemo(() => {
    if (!device) return 1;
    // Map 0..1 -> [neutralZoom..maxZoom]
    return neutralZoom + zoomPct * (maxZoom - neutralZoom);
  }, [device, neutralZoom, maxZoom, zoomPct]);

  // Torch
  const [torchOn, setTorchOn] = useState(false);

  // Recording state
  const [recording, setRecording] = useState(false);

  const cameraRef = useRef<Camera>(null);

  // Ask permissions on mount
  useEffect(() => {
    (async () => {
      if (!hasPermission) {
        const granted = await requestPermission();
        if (!granted && onPermissionBlocked && status === 'denied')
          onPermissionBlocked();
      }
      if (needMic && !micPerm.hasPermission) {
        await micPerm.requestPermission();
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Gestures: pinch to zoom
  const pinch = Gesture.Pinch()
    .onUpdate(e => {
      setZoomPct(prev => {
        // scale ~1 means unchanged; >1 zoom in, <1 zoom out
        const next = prev + (e.scale - 1) * 0.04; // gentle factor
        return Math.max(0, Math.min(1, next));
      });
    })
    .enabled(!!device && maxZoom > minZoom);

  const flipCamera = useCallback(() => {
    setFacing(prev => (prev === 'back' ? 'front' : 'back'));
  }, []);

  const takePhoto = useCallback(async () => {
    try {
      if (!cameraRef.current) return;
      const photo = await cameraRef.current.takePhoto({
        flash: torchOn ? 'on' : 'off',
        qualityPrioritization: 'balanced',
        enableShutterSound: true,
      });
      onPhoto?.(photo);
    } catch (e) {
      console.warn('takePhoto error:', e);
    }
  }, [onPhoto, torchOn]);

  const startStopRecording = useCallback(async () => {
    if (!enableVideo) return;
    try {
      if (recording) {
        await cameraRef.current?.stopRecording();
        // onVideo will be called from callback below
        return;
      }
      if (needMic && !micPerm.hasPermission) {
        const granted = await micPerm.requestPermission();
        if (!granted) return;
      }
      setRecording(true);
      cameraRef.current?.startRecording({
        flash: torchOn ? 'on' : 'off',
        onRecordingFinished: file => {
          setRecording(false);
          onVideo?.(file);
        },
        onRecordingError: err => {
          setRecording(false);
          console.warn('record error:', err);
        },
      });
    } catch (e) {
      setRecording(false);
      console.warn('startStopRecording error:', e);
    }
  }, [enableVideo, recording, micPerm, needMic, torchOn, onVideo]);

  const active = !!device && hasPermission && isForeground && isActive;

  if (!device) {
    return (
      <View style={styles.center}>
        <Text style={styles.msg}>
          कैमरा उपलब्ध नहीं है (No camera device found)
        </Text>
      </View>
    );
  }

  if (!hasPermission) {
    return (
      <View style={styles.center}>
        <Text style={styles.title}>कैमरा अनुमति आवश्यक</Text>
        <Text style={styles.msg}>
          कृपया कैमरा (और वीडियो के लिए माइक्रोफ़ोन) अनुमति दें।
        </Text>
        <TouchableOpacity style={styles.primaryBtn} onPress={requestPermission}>
          <Text style={styles.primaryText}>अनुमति दें</Text>
        </TouchableOpacity>
        {Platform.OS === 'ios' ? (
          <Text style={styles.hint}>
            Settings → Privacy → Camera/Microphone
          </Text>
        ) : (
          <Text style={styles.hint}>
            Settings → Apps → AnarSathi → Permissions
          </Text>
        )}
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <GestureDetector gesture={pinch}>
        <Camera
          ref={cameraRef}
          style={StyleSheet.absoluteFill}
          device={device}
          isActive={active}
          photo={true}
          video={enableVideo}
          audio={enableVideo} // for recording with sound
          torch={torchOn ? 'on' : 'off'} // continuous torch
          enableZoomGesture={false} // we use our own pinch handler
          zoom={zoomValue}
        />
      </GestureDetector>

      {/* Minimal overlay UI */}
      <View pointerEvents="box-none" style={styles.overlay}>
        {/* Top row: torch & flip */}
        <View style={styles.topBar}>
          <CircleButton
            label={torchOn ? 'Torch On' : 'Torch Off'}
            onPress={() => setTorchOn(t => !t)}
          />
          <CircleButton
            label={facing === 'back' ? 'Rear' : 'Front'}
            onPress={flipCamera}
          />
        </View>

        {/* Bottom row: shutter + record */}
        <View style={styles.bottomBar}>
          {enableVideo ? (
            <TouchableOpacity
              style={[styles.recordBtn, recording && styles.recordBtnActive]}
              onPress={startStopRecording}
            >
              <View
                style={[styles.recordDot, recording && styles.recordDotActive]}
              />
            </TouchableOpacity>
          ) : (
            <View style={{ width: 64 }} />
          )}

          <TouchableOpacity style={styles.shutter} onPress={takePhoto} />

          <View style={{ width: 64 }} />
        </View>
      </View>
    </View>
  );
}

/** Small, text-only circular button (keeps bundle small, no icon dependency needed here) */
function CircleButton({
  label,
  onPress,
}: {
  label: string;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity onPress={onPress} style={styles.circleBtn}>
      <Text style={styles.circleText}>{label}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: 'black' },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#000',
  },
  title: { color: '#fff', fontSize: 18, fontWeight: '600', marginBottom: 6 },
  msg: {
    color: '#ccc',
    textAlign: 'center',
    paddingHorizontal: 24,
    marginTop: 6,
  },
  hint: { color: '#888', fontSize: 12, marginTop: 10 },
  primaryBtn: {
    marginTop: 14,
    backgroundColor: '#059669',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
  },
  primaryText: { color: '#fff', fontWeight: '600' },

  overlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'space-between',
  },

  topBar: {
    marginTop: 18,
    paddingHorizontal: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  bottomBar: {
    marginBottom: 26,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-evenly',
  },

  circleBtn: {
    backgroundColor: 'rgba(0,0,0,0.35)',
    borderRadius: 24,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.15)',
  },
  circleText: { color: '#fff', fontSize: 12, fontWeight: '600' },

  shutter: {
    width: 76,
    height: 76,
    borderRadius: 38,
    borderWidth: 6,
    borderColor: '#fff',
    backgroundColor: 'rgba(255,255,255,0.15)',
  },

  recordBtn: {
    width: 56,
    height: 56,
    borderRadius: 28,
    borderWidth: 3,
    borderColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  recordBtnActive: { borderColor: '#ef4444' },
  recordDot: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#fff',
  },
  recordDotActive: { backgroundColor: '#ef4444' },
});
