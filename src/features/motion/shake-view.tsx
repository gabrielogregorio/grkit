import { router } from 'expo-router';
import { StyleSheet } from 'react-native';
import { Drawing } from '@/shared/drawing/drawing';
import { formatNumber } from '@/shared/format/format-number';
import { useTheme } from '@/shared/theme/use-theme';
import { Button } from '@/shared/ui/button';
import { Note } from '@/shared/ui/note';
import { Readouts } from '@/shared/ui/readouts';
import { drawVibration } from './draw-vibration';
import { feelingOf, isShaking, type Vibration } from './vibration';

export function ShakeView({ vibration }: { readonly vibration: Vibration | null }) {
  const { palette } = useTheme();
  const clear = vibration !== null && isShaking(vibration) ? vibration : null;

  return (
    <>
      <Drawing
        label="Vibração por frequência"
        style={[styles.chart, { backgroundColor: palette.well }]}
        draw={(pen, size) => drawVibration(pen, size, vibration, palette)}
      />
      <Readouts
        values={[
          ['Vibração (RMS)', vibration ? `${formatNumber(vibration.rms, 3)} m/s²` : '-'],
          ['Frequência dominante', clear ? `${formatNumber(clear.frequency, 1)} Hz` : '-'],
          ['Equivale a', clear ? `${formatNumber(clear.frequency * 60)} rpm` : '-'],
          ['Sensação', vibration ? feelingOf(vibration.rms) : '-'],
        ]}
      />
      <Button label="Abrir sismógrafo" onPress={() => router.push('/seismo')} />
      <Note>
        Apoie o celular na máquina de lavar, no motor ou na mesa. A frequência vezes 60 dá a rotação aproximada.
      </Note>
    </>
  );
}

const styles = StyleSheet.create({ chart: { borderRadius: 10, height: 200, overflow: 'hidden', width: '100%' } });
