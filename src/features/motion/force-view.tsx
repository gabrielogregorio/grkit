import { StyleSheet } from 'react-native';
import { Drawing } from '@/shared/drawing/drawing';
import { formatNumber } from '@/shared/format/format-number';
import { useTheme } from '@/shared/theme/use-theme';
import { Button } from '@/shared/ui/button';
import { Note } from '@/shared/ui/note';
import { Readouts } from '@/shared/ui/readouts';
import { drawForce } from './draw-force';
import type { MotionLog, MotionView } from './motion-log';

interface Props {
  readonly view: MotionView;
  readonly log: MotionLog;
}

export function ForceView({ view, log }: Props) {
  const { palette } = useTheme();
  const { force, forcePeak } = view;

  return (
    <>
      <Drawing label="Força G" style={styles.dial} draw={(pen, size) => drawForce(pen, size, view, palette)} />
      <Readouts
        values={[
          ['Lados', `${formatNumber(Math.abs(force.x), 2)} g`],
          ['Frente e trás', `${formatNumber(Math.abs(force.y), 2)} g`],
          ['Pico sem gravidade', `${formatNumber(forcePeak, 2)} g`],
        ]}
      />
      <Button label="Zerar" onPress={() => log.resetForce()} />
      <Note>Fixe o celular deitado com a ponta para a frente do carro. Mostra curva, freada e arrancada em g.</Note>
    </>
  );
}

const styles = StyleSheet.create({ dial: { aspectRatio: 1, width: '100%' } });
