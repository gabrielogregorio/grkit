import { useState } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import type { Channels } from '@/shared/morse/channels';
import type { MorseSender } from '@/shared/morse/morse-sender';
import { useTheme } from '@/shared/theme/use-theme';

const LONGEST_MS = 10000;

/** Signals while the finger is down. */
export function HandKey({ sender, channels }: { readonly sender: MorseSender; readonly channels: Channels }) {
  const { palette } = useTheme();
  const [down, setDown] = useState(false);

  return (
    <Pressable
      accessibilityRole="button"
      onPressIn={() => {
        sender.stop();
        sender.signal(true, LONGEST_MS, channels);
        setDown(true);
      }}
      onPressOut={() => {
        sender.stop();
        setDown(false);
      }}
      style={[styles.key, { backgroundColor: down ? palette.accent : palette.panel, borderColor: palette.line }]}
    >
      <Text style={[styles.label, { color: down ? palette.onAccent : palette.ink }]}>Segure para sinalizar na mão</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  key: { alignItems: 'center', borderRadius: 10, borderWidth: 1, justifyContent: 'center', minHeight: 84 },
  label: { fontSize: 16, fontWeight: '500' },
});
