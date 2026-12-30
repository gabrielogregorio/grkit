import { Pressable, StyleSheet, Text, View } from 'react-native';
import { formatNumber } from '@/shared/format/format-number';
import { useTheme } from '@/shared/theme/use-theme';
import { goalText } from './goal-text';
import type { Counter } from './settings';

interface Props {
  readonly counter: Counter;
  /** The one the volume keys count on. */
  readonly selected: boolean;
  readonly onCount: (direction: 1 | -1) => void;
  readonly onEdit: () => void;
}

export function CounterCard({ counter, selected, onCount, onEdit }: Props) {
  const { palette } = useTheme();
  const goal = goalText(counter);
  const { name, value } = counter;

  return (
    <View
      style={[styles.card, { backgroundColor: palette.panel, borderColor: selected ? palette.accent : palette.panel }]}
    >
      <View style={styles.header}>
        <Text style={[styles.name, { color: palette.ink }]}>{name}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel={`Editar ${name}`} hitSlop={12} onPress={onEdit}>
          <Text style={[styles.more, { color: palette.ink }]}>⋯</Text>
        </Pressable>
      </View>
      <View style={styles.row}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Diminuir ${name}`}
          onPress={() => onCount(-1)}
          style={[styles.step, { backgroundColor: palette.well }]}
        >
          <Text style={[styles.sign, { color: palette.ink }]}>−</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Somar em ${name}, está em ${formatNumber(value)}`}
          onPress={() => onCount(1)}
          style={styles.count}
        >
          <Text style={[styles.value, { color: palette.ink }]}>{formatNumber(value)}</Text>
          {goal && <Text style={{ color: palette.mute }}>{goal}</Text>}
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Somar em ${name}`}
          onPress={() => onCount(1)}
          style={[styles.step, { backgroundColor: palette.well }]}
        >
          <Text style={[styles.sign, { color: palette.ink }]}>+</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 12, borderWidth: 2, gap: 8, padding: 12 },
  count: { alignItems: 'center', flex: 1, justifyContent: 'center' },
  header: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  more: { fontSize: 22 },
  name: { flexShrink: 1, fontSize: 16, fontWeight: '500' },
  row: { flexDirection: 'row', gap: 8, minHeight: 72 },
  sign: { fontSize: 30 },
  step: { alignItems: 'center', borderRadius: 10, justifyContent: 'center', width: 72 },
  value: { fontSize: 44, fontVariant: ['tabular-nums'], fontWeight: '500' },
});
