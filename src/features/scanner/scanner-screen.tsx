import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { CameraBox } from '@/shared/camera/camera-box';
import { useCamera } from '@/shared/camera/use-camera';
import type { ScannedCode } from '@/shared/phone/answers';
import { nativePhone } from '@/shared/phone/native-phone';
import { phone } from '@/shared/phone/phone';
import { useSetting } from '@/shared/settings/use-setting';
import { Button } from '@/shared/ui/button';
import { Row } from '@/shared/ui/row';
import { Screen } from '@/shared/ui/screen';
import { Slider } from '@/shared/ui/slider';
import { toast } from '@/shared/ui/toast';
import { CodeGate } from './code-gate';
import { CodeSheet } from './code-sheet';
import { describeCode } from './describe';
import { HistorySheet } from './history-sheet';
import { codesSetting, rememberCode, scannerCameraSetting, severalSetting, type ReadCode } from './settings';

const LARGEST_ZOOM = 8;

export function ScannerScreen() {
  const camera = useCamera(scannerCameraSetting);
  const [gate] = useState(() => new CodeGate());
  const [[newest]] = useSetting(codesSetting);
  const [several, setSeveral] = useSetting(severalSetting);
  const [opened, setOpened] = useState<ReadCode | null>(null);
  const [history, setHistory] = useState(false);
  const [torch, setTorch] = useState(false);
  const [zoom, setZoom] = useState(1);
  const maximumZoom = Math.min(LARGEST_ZOOM, camera.ready?.maxZoom ?? 1);
  useEffect(() => () => void nativePhone.torch(false), []);
  const read = (code: ScannedCode): void => {
    if (opened || history || !gate.accepts(code, Date.now())) {
      return;
    }
    nativePhone.vibrate(60, 200);
    const entry = rememberCode(code);
    if (!several) {
      setOpened(entry);
    }
  };
  const readPicture = async (): Promise<void> => {
    const found = await phone.codesFromPicture();
    if (found === null) {
      return;
    }
    if (found === 'unreadable') {
      toast('Não consegui abrir essa imagem.');

      return;
    }
    const [first] = found.map(rememberCode);
    if (!first) {
      toast('Não achei código nessa imagem.');

      return;
    }
    if (found.length > 1) {
      toast(`${found.length} códigos achados, todos no histórico.`);
    }
    setOpened(first);
  };

  return (
    <Screen fixed keepAwake>
      <CameraBox camera={camera} reads="codes" zoom={zoom} onCode={read} style={styles.camera}>
        <View pointerEvents="none" style={styles.frame} />
        <Text style={styles.message}>Aponte para o código</Text>
        {newest && (
          <Pressable accessibilityRole="button" onPress={() => setOpened(newest)} style={styles.latest}>
            <Text style={styles.latestTitle}>{describeCode(newest.text, newest.format).title}</Text>
            <Text numberOfLines={1} style={styles.latestText}>
              {newest.text}
            </Text>
          </Pressable>
        )}
      </CameraBox>
      {maximumZoom > 1 && (
        <Slider label="Zoom" value={zoom} minimum={1} maximum={maximumZoom} step={0.1} onChange={setZoom} />
      )}
      <Row>
        {camera.ready?.torch === true && (
          <Button
            label="Luz"
            on={torch}
            onPress={() => {
              nativePhone.torch(!torch);
              setTorch(!torch);
            }}
          />
        )}
        <Button
          label="Vários"
          on={several}
          onPress={() => {
            setSeveral(!several);
            toast(several ? 'Para e mostra cada código.' : 'Lê um atrás do outro e guarda no histórico.');
          }}
        />
        {camera.several && (
          <Button
            label={`Câmera: ${camera.current?.name ?? 'padrão'}`}
            onPress={() => {
              setZoom(1);
              camera.next();
            }}
          />
        )}
      </Row>
      <Row>
        <Button label="Ler de imagem" onPress={() => void readPicture()} />
        <Button label="Histórico" onPress={() => setHistory(true)} />
      </Row>
      {history && (
        <HistorySheet
          onClose={() => setHistory(false)}
          onOpen={(code) => {
            setHistory(false);
            setOpened(code);
          }}
        />
      )}
      {opened && <CodeSheet code={opened} onClose={() => setOpened(null)} />}
    </Screen>
  );
}

const SHADE = 'rgba(0, 0, 0, 0.6)';
const styles = StyleSheet.create({
  camera: { flex: 1 },
  frame: {
    alignSelf: 'center',
    aspectRatio: 1,
    borderColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 2,
    opacity: 0.8,
    width: '68%',
  },
  latest: { backgroundColor: SHADE, bottom: 0, left: 0, padding: 12, position: 'absolute', right: 0 },
  latestText: { color: '#FFFFFF', fontSize: 14 },
  latestTitle: { color: '#FFFFFF', fontSize: 15, fontWeight: '500' },
  message: {
    alignSelf: 'center',
    backgroundColor: SHADE,
    borderRadius: 8,
    color: '#FFFFFF',
    fontSize: 15,
    paddingHorizontal: 12,
    paddingVertical: 6,
    position: 'absolute',
    top: 12,
  },
});
