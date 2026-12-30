import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '@/shared/theme/use-theme';

export type Fact = readonly [name: string, value: string];

/** One fact per line, for texts too long for `Readouts`. */
export function Facts({ values }: { readonly values: readonly Fact[] }) {
  const { palette } = useTheme();

  return (
    <View style={[styles.list, { backgroundColor: palette.panel, borderColor: palette.line }]}>
      {values.map(([name, value], index) => (
        <View
          key={name}
          accessible
          style={[styles.line, index > 0 && { borderColor: palette.line, borderTopWidth: StyleSheet.hairlineWidth }]}
        >
          <Text style={[styles.name, { color: palette.mute }]}>{name}</Text>
          <Text selectable style={[styles.value, { color: palette.ink }]}>
            {value}
          </Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row', gap: 12, justifyContent: 'space-between', paddingVertical: 10 },
  list: { borderRadius: 10, borderWidth: 1, paddingHorizontal: 12 },
  name: { flexShrink: 0, fontSize: 15, maxWidth: '50%' },
  value: { flexShrink: 1, fontSize: 15, fontVariant: ['tabular-nums'], textAlign: 'right' },
});
