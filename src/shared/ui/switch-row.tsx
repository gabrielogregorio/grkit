import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '@/shared/theme/use-theme';

interface Props {
  readonly label: string;
  readonly on: boolean;
  readonly onChange: (on: boolean) => void;
}

/** An option that stays on or off, with the state written next to its name. */
export function SwitchRow({ label, on, onChange }: Props) {
  const { palette } = useTheme();

  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: on }}
      onPress={() => onChange(!on)}
      style={[styles.row, { backgroundColor: palette.panel, borderColor: palette.line }]}
    >
      <Text style={[styles.label, { color: palette.ink }]}>{label}</Text>
      <View style={[styles.track, { backgroundColor: on ? palette.accent : palette.well, borderColor: palette.line }]}>
        <View style={[styles.thumb, on && styles.right, { backgroundColor: on ? palette.onAccent : palette.mute }]} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  label: { flexShrink: 1, fontSize: 16 },
  right: { alignSelf: 'flex-end' },
  row: {
    alignItems: 'center',
    borderRadius: 10,
    borderWidth: 1,
    flexDirection: 'row',
    flexGrow: 1,
    flexShrink: 1,
    gap: 8,
    justifyContent: 'space-between',
    minHeight: 48,
    paddingHorizontal: 12,
  },
  thumb: { borderRadius: 9, height: 18, width: 18 },
  track: { borderRadius: 13, borderWidth: 1, justifyContent: 'center', padding: 3, width: 46 },
});
