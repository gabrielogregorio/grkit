import { StyleSheet } from 'react-native';
import { Drawing } from '@/shared/drawing/drawing';
import { useTheme } from '@/shared/theme/use-theme';
import type { ChartPoint } from './chart-history';
import { drawChart, type ChartStyle } from './draw-chart';

interface Props extends ChartStyle {
  readonly label: string;
  readonly points: readonly ChartPoint[];
}

export function Chart({ label, points, ...style }: Props) {
  const { palette } = useTheme();

  return (
    <Drawing
      label={label}
      style={[styles.chart, { backgroundColor: palette.well }]}
      draw={(pen, size) => drawChart(pen, size, points, style, palette)}
    />
  );
}

const styles = StyleSheet.create({ chart: { borderRadius: 10, height: 170, overflow: 'hidden', width: '100%' } });
