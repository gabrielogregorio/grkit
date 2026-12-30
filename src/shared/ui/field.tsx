import { StyleSheet, Text, TextInput, View } from 'react-native';
import { useTheme } from '@/shared/theme/use-theme';

interface Props {
  readonly label: string;
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly numeric?: boolean;
  /** Numeric, with a comma. */
  readonly decimal?: boolean;
  /** The person finished typing. */
  readonly onDone?: () => void;
  readonly hint?: string;
  readonly lines?: number;
  readonly maximumLength?: number;
}

function modeOf(numeric: boolean, decimal: boolean): 'decimal' | 'numeric' | 'text' {
  if (decimal) {
    return 'decimal';
  }

  return numeric ? 'numeric' : 'text';
}

export function Field({
  label,
  value,
  onChange,
  numeric = false,
  decimal = false,
  onDone,
  hint,
  lines = 1,
  maximumLength = 40,
}: Props) {
  const { palette } = useTheme();

  return (
    <View style={styles.field}>
      <Text style={[styles.label, { color: palette.mute }]}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        inputMode={modeOf(numeric, decimal)}
        maxLength={maximumLength}
        multiline={lines > 1}
        numberOfLines={lines}
        placeholder={hint}
        placeholderTextColor={palette.mute}
        value={value}
        onChangeText={onChange}
        onEndEditing={onDone}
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
