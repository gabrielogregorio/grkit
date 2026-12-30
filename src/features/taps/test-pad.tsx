import { useState } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { formatNumber } from '@/shared/format/format-number';
import { useTheme } from '@/shared/theme/use-theme';

const WINDOW_MS = 3000;

/** Counts touches, to see the auto clicker at work without leaving the page. */
export function TestPad() {
  const { palette } = useTheme();
  const [total, setTotal] = useState(0);
  const [hits, setHits] = useState<readonly number[]>([]);
  const [first = 0] = hits;
  const span = (hits.at(-1) ?? 0) - first;
  const pace = span > 0 ? ((hits.length - 1) * 1000) / span : 0;
  const hit = (): void => {
    const now = performance.now();
    setTotal(total + 1);
    setHits([...hits.filter((time) => now - time < WINDOW_MS), now]);
  };

  return (
    <Pressable
      accessibilityRole="button"
      onPressIn={hit}
      style={[
        styles.pad,
        { backgroundColor: total % 2 === 0 ? palette.well : palette.panel, borderColor: palette.mute },
      ]}
    >
      <Text style={[styles.score, { color: palette.ink }]}>
        {total === 0
          ? 'Área de teste: ponha um ponto aqui'
          : `${total} ${total === 1 ? 'toque' : 'toques'}, ${formatNumber(pace, 1)} por segundo`}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pad: {
    alignItems: 'center',
    borderRadius: 10,
    borderStyle: 'dashed',
    borderWidth: 2,
    height: 130,
    justifyContent: 'center',
  },
  score: { fontSize: 16, fontVariant: ['tabular-nums'], textAlign: 'center' },
});
