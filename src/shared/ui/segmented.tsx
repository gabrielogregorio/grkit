import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '@/shared/theme/use-theme';

interface Props<K extends string> {
  readonly options: readonly (readonly [value: K, label: string])[];
  readonly value: K;
  readonly onChange: (value: K) => void;
}

export function Segmented<K extends string>({ options, value, onChange }: Props<K>) {
  const { palette } = useTheme();

  return (
    <View accessibilityRole="radiogroup" style={[styles.group, { backgroundColor: palette.well }]}>
      {options.map(([option, label]) => {
        const chosen = option === value;

        return (
          <Pressable
            key={option}
            accessibilityRole="radio"
            accessibilityState={{ checked: chosen }}
            onPress={() => onChange(option)}
            style={[styles.option, chosen && { backgroundColor: palette.panel }]}
          >
            <Text style={[styles.label, chosen ? [styles.chosen, { color: palette.ink }] : { color: palette.mute }]}>
              {label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  chosen: { fontWeight: '500' },
  group: { borderRadius: 10, flexDirection: 'row', padding: 3 },
  label: { fontSize: 14, textAlign: 'center' },
  option: { alignItems: 'center', borderRadius: 8, flex: 1, justifyContent: 'center', minHeight: 42 },
});
