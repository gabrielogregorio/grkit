import { useState } from 'react';
import { PanResponder, StyleSheet, Text, View } from 'react-native';
import { clamp } from '@/shared/math/angles';
import { useTheme } from '@/shared/theme/use-theme';

interface Props {
  readonly label: string;
  /** Written at the right, like "15 µT". */
  readonly shown?: string;
  readonly value: number;
  readonly minimum: number;
  readonly maximum: number;
  readonly step?: number;
  readonly onChange: (value: number) => void;
}

const THUMB = 26;

export function Slider({ label, shown, value, minimum, maximum, step = 1, onChange }: Props) {
  const { palette } = useTheme();
  const [width, setWidth] = useState(0);
  const span = Math.max(1, width - THUMB);
  const part = (clamp(value, minimum, maximum) - minimum) / (maximum - minimum);
  const settle = (wanted: number): void => {
    // Counted from the minimum and rounded, so 0.1 steps do not end in 0.30000000000000004.
    const steps = Math.round((clamp(wanted, minimum, maximum) - minimum) / step);
    onChange(Number((minimum + steps * step).toFixed(6)));
  };
  const follow = (x: number): void => settle(minimum + clamp((x - THUMB / 2) / span, 0, 1) * (maximum - minimum));
  const pan = PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: ({ nativeEvent }) => follow(nativeEvent.locationX),
    onPanResponderMove: ({ nativeEvent }) => follow(nativeEvent.locationX),
  });

  return (
    <View>
      <View style={styles.texts}>
        <Text style={[styles.label, { color: palette.mute }]}>{label}</Text>
        {shown !== undefined && <Text style={[styles.shown, { color: palette.ink }]}>{shown}</Text>}
      </View>
      <View
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={label}
        accessibilityValue={shown === undefined ? { min: minimum, max: maximum, now: value } : { text: shown }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={({ nativeEvent }) =>
          settle(value + (nativeEvent.actionName === 'increment' ? step : -step))
        }
        onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}
        style={styles.touch}
        {...pan.panHandlers}
      >
        <View pointerEvents="none" style={[styles.rail, { backgroundColor: palette.line }]} />
        <View
          pointerEvents="none"
          style={[styles.rail, styles.filled, { backgroundColor: palette.accent, width: part * span + THUMB / 2 }]}
        />
        <View pointerEvents="none" style={[styles.thumb, { backgroundColor: palette.accent, left: part * span }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  filled: { right: undefined },
  label: { fontSize: 14 },
  rail: { borderRadius: 3, height: 6, left: 0, position: 'absolute', right: 0 },
  shown: { fontSize: 15, fontVariant: ['tabular-nums'], fontWeight: '500' },
  texts: { flexDirection: 'row', justifyContent: 'space-between' },
  thumb: { borderRadius: THUMB / 2, height: THUMB, position: 'absolute', width: THUMB },
  touch: { height: 48, justifyContent: 'center' },
});
