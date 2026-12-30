import { Pressable, StyleSheet, Text } from 'react-native';
import { useTheme } from '@/shared/theme/use-theme';

interface Props {
  readonly label: string;
  readonly onPress: () => void;
  readonly kind?: 'plain' | 'primary';
  /** Makes it a button that stays on or off. */
  readonly on?: boolean;
}

export function Button({ label, onPress, kind = 'plain', on }: Props) {
  const { palette } = useTheme();
  const tones = {
    plain: { back: palette.panel, front: palette.ink, border: palette.line },
    primary: { back: palette.accent, front: palette.onAccent, border: palette.accent },
    on: { back: palette.ink, front: palette.background, border: palette.ink },
  };
  const tone = tones[on ? 'on' : kind];

  return (
    <Pressable
      accessibilityRole={on === undefined ? 'button' : 'switch'}
      accessibilityState={on === undefined ? {} : { checked: on }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: tone.back, borderColor: tone.border, opacity: pressed ? 0.7 : 1 },
      ]}
    >
      <Text style={[styles.label, { color: tone.front }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    alignItems: 'center',
    borderRadius: 10,
    borderWidth: 1,
    flexGrow: 1,
    flexShrink: 1,
    justifyContent: 'center',
    minHeight: 48,
    paddingHorizontal: 8,
  },
  label: { fontSize: 16, fontWeight: '500', textAlign: 'center' },
});
