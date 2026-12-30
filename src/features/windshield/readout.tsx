import { StyleSheet, Text, View } from 'react-native';
import { formatNumber } from '@/shared/format/format-number';

const COLORS = { green: '#5CFF9D', cyan: '#5CEBFF', amber: '#FFC24A', white: '#FFFFFF', red: '#FF4B3A' };

interface Props {
  /** Already in the unit of the person. Null without a position. */
  readonly speed: number | null;
  readonly limit: number;
  readonly unitName: string;
  readonly details: readonly string[];
  readonly color: keyof typeof COLORS;
  /** Height of the number. */
  readonly size: number;
}

/** Bright on pure black: on the glass only the letters show. */
export function Readout({ speed, limit, unitName, details, color, size }: Props) {
  const over = limit > 0 && speed !== null && speed > limit;
  const ink = { color: over ? COLORS.red : COLORS[color] };
  const small = size * 0.17;

  return (
    <View style={styles.stage}>
      <View style={styles.main}>
        <Text style={[styles.speed, ink, { fontSize: size, lineHeight: size * 1.05 }]}>
          {speed === null ? '--' : formatNumber(speed)}
        </Text>
        <View style={styles.side}>
          {limit > 0 && (
            <Text
              style={[
                styles.sign,
                ink,
                {
                  borderColor: ink.color,
                  borderRadius: small * 1.3,
                  borderWidth: over ? 6 : 3,
                  fontSize: small,
                  minWidth: small * 2.6,
                  paddingVertical: small * 0.6,
                },
              ]}
            >
              {limit}
            </Text>
          )}
          <Text style={[ink, { fontSize: small }]}>{unitName}</Text>
        </View>
      </View>
      <Text style={[ink, { fontSize: small }]}>{details.join('   ')}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  main: { alignItems: 'center', flexDirection: 'row', gap: 16 },
  side: { alignItems: 'center', gap: 8 },
  sign: { textAlign: 'center' },
  speed: { fontVariant: ['tabular-nums'], fontWeight: '700' },
  stage: { alignItems: 'center', backgroundColor: '#000000', flex: 1, justifyContent: 'center' },
});
