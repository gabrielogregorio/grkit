import { useState, type ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import type { ScannedCode } from '@/shared/phone/answers';
import { NativeCamera, type LightFrame, type NativeCameraProps } from './native-camera';
import type { CameraChoice } from './use-camera';

interface Props {
  readonly camera: CameraChoice;
  readonly reads: NativeCameraProps['reads'];
  readonly zoom?: number;
  readonly onCode?: (code: ScannedCode) => void;
  readonly onLight?: (frame: LightFrame) => void;
  readonly style?: StyleProp<ViewStyle>;
  /** Shown over the picture. */
  readonly children?: ReactNode;
}

export function CameraBox({ camera, reads, zoom = 1, onCode, onLight, style, children }: Props) {
  const [failure, setFailure] = useState<string | null>(null);
  const message = camera.allowed === false ? 'Sem permissão de câmera.' : failure;

  return (
    <View style={[styles.box, style]}>
      {camera.allowed === true && (
        <NativeCamera
          testID="camera"
          style={StyleSheet.absoluteFill}
          cameraId={camera.cameraId}
          reads={reads}
          zoom={zoom}
          onReady={({ nativeEvent }) => {
            setFailure(null);
            camera.opened(nativeEvent);
          }}
          onFailed={({ nativeEvent }) => setFailure(`A câmera não abriu. ${nativeEvent.message}`)}
          onCode={({ nativeEvent }) => onCode?.(nativeEvent)}
          onLight={({ nativeEvent }) => onLight?.(nativeEvent)}
        />
      )}
      {message === null && camera.ready === null && (
        <ActivityIndicator accessibilityLabel="Abrindo a câmera" color="#FFFFFF" size="large" />
      )}
      {message !== null && <Text style={styles.message}>{message}</Text>}
      {camera.ready !== null && children}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { backgroundColor: '#000000', borderRadius: 10, justifyContent: 'center', overflow: 'hidden' },
  message: { color: '#FFFFFF', fontSize: 16, padding: 24, textAlign: 'center' },
});
