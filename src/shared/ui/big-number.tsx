import { StyleSheet, Text } from 'react-native';
import { useTheme } from '@/shared/theme/use-theme';

interface Props {
  readonly value: string;
  readonly unit?: string;
  readonly alert?: boolean;
}

export function BigNumber({ value, unit, alert = false }: Props) {
  const { palette } = useTheme();

  return (
    <Text style={[styles.value, { color: alert ? palette.accent : palette.ink }]}>
      {value}
      {unit !== undefined && <Text style={[styles.unit, { color: palette.mute }]}> {unit}</Text>}
    </Text>
  );
}

const styles = StyleSheet.create({
  unit: { fontSize: 22, fontWeight: '400' },
  value: { fontSize: 64, fontVariant: ['tabular-nums'], fontWeight: '500', textAlign: 'center' },
});
