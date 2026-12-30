import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { CameraBox } from '@/shared/camera/camera-box';
import { nameCameras } from '@/shared/camera/name-cameras';
import type { CameraReady } from '@/shared/camera/native-camera';
import { askPermission } from '@/shared/phone/permission';
import { Button } from '@/shared/ui/button';
import { FullScreen } from '@/shared/ui/full-screen';
import type { CheckProps } from './check';
import { VerdictButtons } from './verdict-buttons';

function CameraTest({ front, onResult, onClose }: CheckProps & { readonly front: boolean }) {
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [cameraId, setCameraId] = useState('');
  const [ready, setReady] = useState<CameraReady | null>(null);
  useEffect(() => {
    void askPermission('camera').then(setAllowed);
  }, []);
  // The ids are only known after some camera opens.
  const opened = (camera: CameraReady): void => {
    const wanted = nameCameras(camera.cameras).find((candidate) => candidate.front === front);
    if (camera.front === front) {
      setReady(camera);
    } else if (wanted) {
      setCameraId(wanted.id);
    } else {
      onResult('absent');
      onClose();
    }
  };

  return (
    <View style={StyleSheet.absoluteFill}>
      <FullScreen color="#000000" onClose={onClose}>
        <CameraBox
          reads=""
          style={styles.picture}
          camera={{ allowed, cameraId, ready, current: null, several: false, opened, next: () => undefined }}
        />
        <View style={styles.buttons}>
          {allowed === false ? (
            <Button label="Fechar" onPress={onClose} />
          ) : (
            <VerdictButtons onResult={onResult} onClose={onClose} />
          )}
        </View>
      </FullScreen>
    </View>
  );
}

export function BackCameraTest(props: CheckProps) {
  return <CameraTest front={false} {...props} />;
}

export function FrontCameraTest(props: CheckProps) {
  return <CameraTest front {...props} />;
}

const styles = StyleSheet.create({
  buttons: { padding: 16, paddingBottom: 32 },
  picture: { borderRadius: 0, flex: 1 },
});
