import { StyleSheet, Text, View } from 'react-native';
import { Drawing } from '@/shared/drawing/drawing';
import { formatNumber } from '@/shared/format/format-number';
import { useSetting } from '@/shared/settings/use-setting';
import { useTheme } from '@/shared/theme/use-theme';
import { Button } from '@/shared/ui/button';
import { Readouts } from '@/shared/ui/readouts';
import { Screen } from '@/shared/ui/screen';
import { cardinal } from './cardinal';
import { drawDial } from './draw-dial';
import { fieldAdvice } from './field-advice';
import { targetSetting } from './settings';
import { targetText } from './target-text';
import { useCompass } from './use-compass';

export function CompassScreen() {
  const { palette } = useTheme();
  const { heading, tilt, field, available } = useCompass();
  const [target, setTarget] = useSetting(targetSetting);
  if (!available) {
    return (
      <Screen>
        <Text style={[styles.message, { color: palette.ink }]}>
          Este aparelho não tem os sensores que a bússola usa.
        </Text>
      </Screen>
    );
  }
  const degrees = formatNumber(Math.round(heading) % 360);
  const advice = fieldAdvice(field);

  return (
    <Screen keepAwake>
      <View style={styles.heading}>
        <Text style={[styles.degrees, { color: palette.ink }]}>{degrees}°</Text>
        <Text style={[styles.cardinal, { color: palette.mute }]}>{cardinal(heading)}</Text>
      </View>
      <Drawing
        label={`Bússola apontando para ${degrees} graus, ${cardinal(heading)}`}
        style={styles.dial}
        draw={(pen, size) => drawDial(pen, size, { heading, target }, palette)}
      />
      {advice && (
        <Text
          style={[styles.advice, { backgroundColor: palette.panel, borderColor: palette.warn, color: palette.ink }]}
        >
          {advice}
        </Text>
      )}
      <Button
        label={target === null ? 'Marcar rumo' : `Limpar rumo ${formatNumber(target)}°`}
        onPress={() => setTarget(target === null ? heading : null)}
      />
      <Readouts
        values={[
          ['Campo magnético', field === null ? '-' : `${formatNumber(field)} µT`],
          ['Inclinação', `${formatNumber(tilt)}°`],
          ['Até o rumo', targetText(heading, target)],
        ]}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  advice: { borderLeftWidth: 4, fontSize: 15, padding: 10 },
  cardinal: { fontSize: 24 },
  degrees: { fontSize: 64, fontVariant: ['tabular-nums'], fontWeight: '500' },
  dial: { aspectRatio: 1, width: '100%' },
  heading: { alignItems: 'baseline', flexDirection: 'row', gap: 6, justifyContent: 'center' },
  message: { fontSize: 16 },
});
