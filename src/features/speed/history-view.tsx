import { Pressable, StyleSheet, Text, View } from 'react-native';
import { clockText } from '@/shared/format/clock-text';
import type { SpeedScale } from '@/shared/location/speed';
import type { Trip } from '@/shared/phone/answers';
import { useTheme } from '@/shared/theme/use-theme';
import { Note } from '@/shared/ui/note';
import { Readouts } from '@/shared/ui/readouts';
import { distanceText, speedText, tripName } from './texts';

interface Props {
  readonly trips: readonly Trip[];
  readonly scale: SpeedScale;
  readonly onOpen: (id: string) => void;
}

export function HistoryView({ trips, scale, onOpen }: Props) {
  const { palette } = useTheme();
  if (trips.length === 0) {
    return <Note>Nenhuma viagem ainda. Toque em Iniciar viagem no Painel.</Note>;
  }
  const total = trips.reduce((sum, { distance }) => sum + distance, 0);

  return (
    <>
      <Readouts values={[['Total rodado', distanceText(total, scale)]]} />
      {trips.map(({ id, elapsedMs, maxSpeed, distance }) => (
        <Pressable
          key={id}
          accessibilityRole="button"
          onPress={() => onOpen(id)}
          style={[styles.trip, { backgroundColor: palette.panel, borderColor: palette.line }]}
        >
          <View style={styles.about}>
            <Text style={[styles.name, { color: palette.ink }]}>{tripName(id, 'medium')}</Text>
            <Text style={{ color: palette.mute }}>
              {`${clockText(elapsedMs)}, máxima ${speedText(maxSpeed, scale)}`}
            </Text>
          </View>
          <Text style={[styles.name, { color: palette.ink }]}>{distanceText(distance, scale)}</Text>
        </Pressable>
      ))}
    </>
  );
}

const styles = StyleSheet.create({
  about: { flexShrink: 1 },
  name: { fontSize: 16 },
  trip: {
    alignItems: 'center',
    borderRadius: 10,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 8,
    justifyContent: 'space-between',
    padding: 12,
  },
});
