import { useEffect, useRef } from 'react';
import { ScrollView, StyleSheet, Text, View, type ScrollViewInstance } from 'react-native';
import type { Sign, Word } from '@/shared/morse/encode';
import { useTheme } from '@/shared/theme/use-theme';
import { prettyCode } from './pretty-code';

interface SignProps {
  readonly sign: Sign;
  readonly current: boolean;
  readonly onPlace: (top: number) => void;
}

function SignCard({ sign: { letter, code }, current, onPlace }: SignProps) {
  const { palette } = useTheme();
  const color = current ? palette.onAccent : palette.ink;

  return (
    <View
      onLayout={({ nativeEvent }) => onPlace(nativeEvent.layout.y)}
      style={[styles.sign, { backgroundColor: current ? palette.accent : palette.panel }]}
    >
      <Text style={[styles.letter, { color }]}>{letter}</Text>
      <Text style={{ color }}>{prettyCode(code)}</Text>
    </View>
  );
}

interface Props {
  readonly words: readonly Word[];
  /** Position of the letter being sent, which is kept in sight. */
  readonly current: number | null;
}

export function SignStrip({ words, current }: Props) {
  const { palette } = useTheme();
  const strip = useRef<ScrollViewInstance>(null);
  const tops = useRef(new Map<number, number>());
  useEffect(() => {
    if (current !== null) {
      strip.current?.scrollTo({ y: Math.max(0, (tops.current.get(current) ?? 0) - 40) });
    }
  }, [current]);
  const starts = words.map((_, index) => words.slice(0, index).flat().length);

  return (
    <ScrollView ref={strip} nestedScrollEnabled style={styles.strip} contentContainerStyle={styles.signs}>
      {words.flatMap((word, index) => [
        index > 0 && (
          <Text key={`gap ${index}`} style={[styles.gap, { color: palette.mute }]}>
            /
          </Text>
        ),
        ...word.map((sign, offset) => {
          const place = (starts[index] ?? 0) + offset;

          return (
            <SignCard
              key={place}
              sign={sign}
              current={place === current}
              onPlace={(top) => tops.current.set(place, top)}
            />
          );
        }),
      ])}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  gap: { alignSelf: 'center', fontSize: 18, paddingHorizontal: 4 },
  letter: { fontSize: 16, fontWeight: '500' },
  sign: { alignItems: 'center', borderRadius: 6, minWidth: 34, paddingHorizontal: 6, paddingVertical: 4 },
  signs: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  strip: { flexGrow: 0, maxHeight: 130 },
});
