import { useState } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { useTheme } from '@/shared/theme/use-theme';
import { Button } from './button';
import { Sheet } from './sheet';

interface Props {
  readonly title: string;
  readonly options: readonly string[];
  readonly value: string;
  readonly onChange: (value: string) => void;
}

/** One value out of a long list. */
export function Choice({ title, options, value, onChange }: Props) {
  const { palette } = useTheme();
  const [open, setOpen] = useState(false);
  const choose = (option: string): void => {
    onChange(option);
    setOpen(false);
  };

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${title}: ${value}`}
        onPress={() => setOpen(true)}
        style={[styles.field, { backgroundColor: palette.panel, borderColor: palette.line }]}
      >
        <Text style={[styles.value, { color: palette.ink }]}>{value}</Text>
        <Text style={{ color: palette.mute }}>▾</Text>
      </Pressable>
      {open && (
        <Sheet title={title} onClose={() => setOpen(false)}>
          {options.map((option) => (
            <Button key={option} label={option} on={option === value} onPress={() => choose(option)} />
          ))}
        </Sheet>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  field: {
    alignItems: 'center',
    borderRadius: 10,
    borderWidth: 1,
    flexDirection: 'row',
    flexGrow: 1,
    flexShrink: 1,
    justifyContent: 'space-between',
    minHeight: 48,
    paddingHorizontal: 12,
  },
  value: { flexShrink: 1, fontSize: 16 },
});
