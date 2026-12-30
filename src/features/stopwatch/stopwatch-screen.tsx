import * as Haptics from 'expo-haptics';
import { FlatList, Share, StyleSheet, Text, View } from 'react-native';
import { clockText } from '@/shared/format/clock-text';
import { useVolumeKeys } from '@/shared/phone/use-volume-keys';
import { useSetting } from '@/shared/settings/use-setting';
import { useTheme } from '@/shared/theme/use-theme';
import { Button } from '@/shared/ui/button';
import { Row } from '@/shared/ui/row';
import { Screen } from '@/shared/ui/screen';
import { useNow } from '@/shared/ui/use-now';
import { lapsOf } from './laps';
import { lapsCsv } from './laps-csv';
import { stopwatchSetting } from './settings';
import { elapsedOf, lapOrReset, startLabel, toggle, type Stopwatch } from './stopwatch';

const RANKS = { best: ' melhor', worst: ' pior' };

export function StopwatchScreen() {
  const { palette } = useTheme();
  const [watch, setWatch] = useSetting(stopwatchSetting);
  const running = watch.startedAt !== null;
  const elapsed = elapsedOf(watch, useNow(running));
  const laps = lapsOf(watch.laps);
  const colors = { best: palette.ok, worst: palette.accent };
  const change = (next: (watch: Stopwatch, now: number) => Stopwatch): void => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setWatch(next(watch, Date.now()));
  };

  useVolumeKeys((up) => change(up ? toggle : lapOrReset));

  return (
    <Screen fixed keepAwake>
      <Text style={[styles.clock, { color: palette.ink }]}>{clockText(elapsed, true)}</Text>
      <Text style={[styles.current, { color: palette.mute }]}>
        {laps.length > 0
          ? `volta ${laps.length + 1}: ${clockText(elapsed - (watch.laps.at(-1) ?? 0), true)}`
          : 'volume + inicia e para, volume − marca volta'}
      </Text>
      <Row>
        <Button label={running || elapsed === 0 ? 'Volta' : 'Zerar'} onPress={() => change(lapOrReset)} />
        <Button label={startLabel(watch)} kind="primary" onPress={() => change(toggle)} />
      </Row>
      <FlatList
        style={styles.list}
        data={laps.reverse()}
        keyExtractor={({ number }) => String(number)}
        renderItem={({ item: { number, duration, mark, rank } }) => (
          <View accessible style={[styles.lap, { borderColor: palette.line }]}>
            <View style={styles.name}>
              <Text style={[styles.label, { color: palette.ink }]}>Volta {number}</Text>
              <Text style={{ color: palette.mute }}>{clockText(mark, true)}</Text>
            </View>
            <Text style={[styles.duration, { color: rank ? colors[rank] : palette.ink }]}>
              {clockText(duration, true)}
              {rank && RANKS[rank]}
            </Text>
          </View>
        )}
      />
      {laps.length > 0 && (
        <Row>
          <Button label="Exportar" onPress={() => void Share.share({ message: lapsCsv(lapsOf(watch.laps)) })} />
        </Row>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  clock: { fontSize: 60, fontVariant: ['tabular-nums'], fontWeight: '500', marginTop: 24, textAlign: 'center' },
  current: { fontSize: 16, fontVariant: ['tabular-nums'], textAlign: 'center' },
  duration: { fontSize: 20, fontVariant: ['tabular-nums'], fontWeight: '500' },
  label: { fontSize: 16 },
  lap: { alignItems: 'center', borderBottomWidth: 1, flexDirection: 'row', minHeight: 56 },
  list: { flex: 1 },
  name: { flex: 1 },
});
