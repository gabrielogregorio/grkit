import { useState } from 'react';
import { StyleSheet } from 'react-native';
import { CameraBox } from '@/shared/camera/camera-box';
import { LIGHT_COLUMNS, LIGHT_ROWS, lightCells } from '@/shared/camera/light-cells';
import type { LightFrame } from '@/shared/camera/native-camera';
import { useCamera } from '@/shared/camera/use-camera';
import { formatNumber } from '@/shared/format/format-number';
import { Button } from '@/shared/ui/button';
import { useSampled } from '@/shared/ui/use-sampled';
import { FrameRate } from './frame-rate';
import { LampMark } from './lamp-mark';
import { LightReceiver } from './light-receiver';
import { ReceptionDisplay } from './reception-display';
import { morseCameraSetting } from './settings';
import { useReception } from './use-reception';

const LOOK_MS = 100;

export function LightEar() {
  const camera = useCamera(morseCameraSetting);
  const { receiver, reception, view } = useReception(
    (onMessage) => new LightReceiver(LIGHT_COLUMNS, LIGHT_ROWS, onMessage),
  );
  const [rate] = useState(() => new FrameRate());
  const framesPerSecond = useSampled(LOOK_MS, () => rate.value);
  const spot = useSampled(LOOK_MS, () => receiver.spot);
  const look = ({ cells, time }: LightFrame): void => {
    rate.add(time);
    reception.add(receiver.frame(lightCells(cells), time), time);
  };

  return (
    <>
      <CameraBox camera={camera} reads="light" onLight={look} style={styles.camera}>
        {spot !== null && <LampMark spot={spot} on={view.on} mirrored={camera.ready?.front === true} />}
      </CameraBox>
      {camera.several && <Button label={`Lente: ${camera.current?.name ?? 'padrão'}`} onPress={() => camera.next()} />}
      <ReceptionDisplay
        view={view}
        waiting="Aponte para a luz que pisca. Procurando."
        signal={`${formatNumber(framesPerSecond)} quadros por segundo`}
      />
    </>
  );
}

const styles = StyleSheet.create({ camera: { height: 300 } });
