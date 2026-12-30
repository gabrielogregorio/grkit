import { StyleSheet } from 'react-native';
import { Drawing } from '@/shared/drawing/drawing';
import { formatNumber } from '@/shared/format/format-number';
import { useTheme } from '@/shared/theme/use-theme';
import { drawSpeed } from './draw-speed';
import { useNeedle } from './use-needle';

interface Props {
  readonly speed: number | null;
  readonly limit: number;
  readonly unitName: string;
}

export function Dial({ speed, limit, unitName }: Props) {
  const { palette } = useTheme();
  const needle = useNeedle(speed ?? 0);

  return (
    <Drawing
      label={speed === null ? 'Sem velocidade' : `${formatNumber(speed)} ${unitName}`}
      style={styles.dial}
      draw={(pen, size) => drawSpeed(pen, size, { needle, speed, limit, unitName }, palette)}
    />
  );
}

const styles = StyleSheet.create({ dial: { aspectRatio: 1, flex: 1 } });
