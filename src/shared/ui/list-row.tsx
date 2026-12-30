import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '@/shared/theme/use-theme';

interface Props {
  readonly title: string;
  readonly detail: string;
  readonly value?: string;
  readonly tone?: 'plain' | 'good' | 'bad';
  readonly onPress: () => void;
}

/** A line of a list that opens something. */
export function ListRow({ title, detail, value, tone = 'plain', onPress }: Props) {
  const { palette } = useTheme();
  const colors = { plain: palette.mute, good: palette.ok, bad: palette.accent };

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        { backgroundColor: palette.panel, borderColor: palette.line, opacity: pressed ? 0.7 : 1 },
      ]}
    >
      <View style={styles.texts}>
        <Text numberOfLines={2} style={[styles.title, { color: palette.ink }]}>
          {title}
        </Text>
        <Text style={{ color: palette.mute }}>{detail}</Text>
      </View>
      {value !== undefined && <Text style={[styles.value, { color: colors[tone] }]}>{value}</Text>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    alignItems: 'center',
    borderRadius: 10,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 12,
    justifyContent: 'space-between',
    minHeight: 56,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  texts: { flexShrink: 1, gap: 2 },
  title: { fontSize: 16 },
  value: { fontSize: 15, fontVariant: ['tabular-nums'], textAlign: 'right' },
});
