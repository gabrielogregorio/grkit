import { useEffect, useEffectEvent } from 'react';
import { StyleSheet, Text } from 'react-native';
import { nativePhone } from '@/shared/phone/native-phone';
import { useTheme } from '@/shared/theme/use-theme';
import { Button } from '@/shared/ui/button';
import { Note } from '@/shared/ui/note';
import { Sheet } from '@/shared/ui/sheet';
import type { CheckProps } from './check';

interface Props extends CheckProps {
  readonly title: string;
  readonly instruction: string;
  readonly reading: string;
  /** Null until the hardware reacts; then what it did, which may be nothing worth telling. */
  readonly passed: string | null;
}

const LEAVE_MS = 900;

/** For tests that pass by themselves when the hardware reacts. */
export function WatchSheet({ title, instruction, reading, passed, onResult, onClose }: Props) {
  const { palette } = useTheme();
  const done = passed !== null;
  const pass = useEffectEvent(() => {
    nativePhone.vibrate(60, 200);
    onResult('pass', passed ?? '');
  });
  const leave = useEffectEvent(onClose);
  useEffect(() => {
    if (!done) {
      return undefined;
    }
    pass();
    const timer = setTimeout(() => leave(), LEAVE_MS);

    return () => clearTimeout(timer);
  }, [done]);

  return (
    <Sheet title={title} onClose={onClose}>
      <Note>{instruction}</Note>
      <Text style={[styles.reading, { color: done ? palette.ok : palette.ink }]}>{reading}</Text>
      <Button
        label="Falhou, não reage"
        onPress={() => {
          onResult('fail');
          onClose();
        }}
      />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  reading: { fontSize: 32, fontVariant: ['tabular-nums'], fontWeight: '500', textAlign: 'center' },
});
