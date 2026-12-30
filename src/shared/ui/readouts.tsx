import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '@/shared/theme/use-theme';

export function Readouts({ values }: { readonly values: readonly (readonly [label: string, value: string])[] }) {
  const { palette } = useTheme();

  return (
    <View style={styles.grid}>
      {values.map(([label, value]) => (
        <View key={label} accessible style={styles.cell}>
          <Text style={[styles.label, { color: palette.mute }]}>{label}</Text>
          <Text style={[styles.value, { color: palette.ink }]}>{value}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  cell: { flexBasis: '30%', flexGrow: 1 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  label: { fontSize: 13 },
  value: { fontSize: 20, fontVariant: ['tabular-nums'], fontWeight: '500' },
});
