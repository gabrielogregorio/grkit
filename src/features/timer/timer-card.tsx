import { StyleSheet, Text, View } from 'react-native';
import { clockText } from '@/shared/format/clock-text';
import { useTheme } from '@/shared/theme/use-theme';
import { Button } from '@/shared/ui/button';
import { Row } from '@/shared/ui/row';
import { leftOf, pausedOrResumed, repeated, withOneMoreMinute, type Timer } from './timer';

interface Props {
  readonly timer: Timer;
  readonly now: number;
  readonly onChange: (next: Timer) => void;
  readonly onRemove: () => void;
}

export function TimerCard({ timer, now, onChange, onRemove }: Props) {
  const { palette } = useTheme();
  const left = leftOf(timer, now);
  const finished = left <= 0;
  // Rounded up, so zero only shows at the end.
  const clock = finished ? 'Terminou' : clockText(Math.ceil(left / 1000) * 1000);

  return (
    <View
      style={[styles.card, { backgroundColor: palette.panel, borderColor: finished ? palette.accent : palette.line }]}
    >
      <View accessible>
        <Text style={[styles.clock, { color: finished ? palette.accent : palette.ink }]}>{clock}</Text>
        <Text style={{ color: palette.mute }}>{timer.label}</Text>
      </View>
      <Row>
        {finished ? (
          <Button label="Repetir" onPress={() => onChange(repeated(timer, Date.now()))} />
        ) : (
          <>
            <Button
              label={timer.remaining === null ? 'Pausar' : 'Seguir'}
              onPress={() => onChange(pausedOrResumed(timer, Date.now()))}
            />
            <Button label="+1 min" onPress={() => onChange(withOneMoreMinute(timer))} />
          </>
        )}
        <Button label="Remover" onPress={onRemove} />
      </Row>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 12, borderWidth: 1, gap: 10, padding: 12 },
  clock: { fontSize: 30, fontVariant: ['tabular-nums'], fontWeight: '500' },
});
