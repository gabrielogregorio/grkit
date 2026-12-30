import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { formatNumber } from '@/shared/format/format-number';
import { clamp } from '@/shared/math/angles';
import { nativePhone } from '@/shared/phone/native-phone';
import { Stage } from '@/shared/touch/stage';
import type { ScreenTestProps } from './paged-test';

/** At zero some screens turn off. */
const DARKEST = 0.01;

/** The stage gives the brightness of the phone back when it closes. */
export function BrightnessTest({ onClose }: ScreenTestProps) {
  const [level, setLevel] = useState<number | null>(null);

  return (
    <Stage
      message={
        level === null ? 'Arraste para cima e para baixo para mudar o brilho.' : `Brilho ${formatNumber(level * 100)}%`
      }
      onClose={onClose}
      onTouch={([finger], { height }) => {
        if (finger) {
          const wanted = clamp(1 - finger.y / height, DARKEST, 1);
          void nativePhone.brightness(wanted);
          setLevel(wanted);
        }
      }}
    >
      <View style={styles.paper} />
    </Stage>
  );
}

const styles = StyleSheet.create({ paper: { backgroundColor: '#FFFFFF', flex: 1 } });
