import { StyleSheet, Text, TextInput, View } from 'react-native';
import { useTheme } from '@/shared/theme/use-theme';

interface Props {
  readonly label: string;
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly numeric?: boolean;
}

export function Field({ label, value, onChange, numeric = false }: Props) {
  const { palette } = useTheme();

  return (
    <View style={styles.field}>
      <Text style={[styles.label, { color: palette.mute }]}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        inputMode={numeric ? 'numeric' : 'text'}
        maxLength={40}
        value={value}
        onChangeText={onChange}
        style={[styles.input, { backgroundColor: palette.panel, borderColor: palette.line, color: palette.ink }]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  field: { flexGrow: 1, flexShrink: 1, gap: 6 },
  input: { borderRadius: 10, borderWidth: 1, fontSize: 18, minHeight: 48, paddingHorizontal: 12 },
  label: { fontSize: 14 },
});
