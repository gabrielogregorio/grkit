import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { Drawing } from '@/shared/drawing/drawing';
import { formatNumber } from '@/shared/format/format-number';
import { normalizeDegrees } from '@/shared/math/angles';
import { cardinal } from '@/shared/math/cardinal';
import { useSetting } from '@/shared/settings/use-setting';
import { useTheme } from '@/shared/theme/use-theme';
import { Button } from '@/shared/ui/button';
import { Readouts } from '@/shared/ui/readouts';
import { Row } from '@/shared/ui/row';
import { Screen } from '@/shared/ui/screen';
import { Segmented } from '@/shared/ui/segmented';
import { drawDial } from './draw-dial';
import { fieldAdvice } from './field-advice';
import { northSetting, targetSetting } from './settings';
import { sunText } from './sun-text';
import { targetText } from './target-text';
import { useCompass } from './use-compass';
import { usePlaceModel } from './use-place-model';

const NORTHS = [
  ['magnetic', 'Norte magnético'],
  ['true', 'Norte verdadeiro'],
] as const;

export function CompassScreen() {
  const { palette } = useTheme();
  const { heading: magnetic, tilt, field, accuracy, error, available } = useCompass();
  const { model, sun } = usePlaceModel();
  const [target, setTarget] = useSetting(targetSetting);
  const [north, setNorth] = useSetting(northSetting);
  // Toward the true north the declination is already in the heading; toward the magnetic one it comes off the sun.
  const declination = model?.declination ?? 0;
  const heading = normalizeDegrees(magnetic + (north === 'true' ? declination : 0));
  const sunShown = sun && sun.altitude > 0 ? sun.azimuth - (north === 'true' ? 0 : declination) : null;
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
  const advice = fieldAdvice({ field, accuracy, expected: model?.strength ?? null });

  return (
    <Screen keepAwake>
      <View style={styles.heading}>
        <Text style={[styles.degrees, { color: palette.ink }]}>{degrees}°</Text>
        <Text style={[styles.cardinal, { color: palette.mute }]}>{cardinal(heading)}</Text>
      </View>
      <Drawing
        label={`Bússola apontando para ${degrees} graus, ${cardinal(heading)}`}
        style={styles.dial}
        draw={(pen, size) => drawDial(pen, size, { heading, target, sun: sunShown }, palette)}
      />
      {advice && (
        <Text
          style={[styles.advice, { backgroundColor: palette.panel, borderColor: palette.warn, color: palette.ink }]}
        >
          {advice}
        </Text>
      )}
      <Segmented
        options={NORTHS}
        value={north}
        onChange={(next) => {
          setNorth(next);
          if (next === 'true' && model === null) {
            router.push('/map');
          }
        }}
      />
      <Row>
        <Button
          label={target === null ? 'Marcar rumo' : `Limpar rumo ${formatNumber(target)}°`}
          onPress={() => setTarget(target === null ? heading : null)}
        />
        <Button label="Posição" onPress={() => router.push('/map')} />
      </Row>
      <Readouts
        values={[
          ['Campo magnético', field === null ? '-' : `${formatNumber(field)} µT`],
          ['Inclinação', `${formatNumber(tilt)}°`],
          ['Erro estimado', error === null ? 'não informado' : `± ${formatNumber(error)}°`],
          ['Declinação', model === null ? 'sem posição' : `${formatNumber(model.declination, 1)}°`],
          ['Sol', sunText(sun)],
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
