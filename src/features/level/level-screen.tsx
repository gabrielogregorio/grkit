import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { Drawing } from '@/shared/drawing/drawing';
import { useSetting } from '@/shared/settings/use-setting';
import { useTheme } from '@/shared/theme/use-theme';
import { Button } from '@/shared/ui/button';
import { Row } from '@/shared/ui/row';
import { Screen } from '@/shared/ui/screen';
import { Segmented } from '@/shared/ui/segmented';
import { CalibrationSheet } from './calibration-sheet';
import { drawStanding } from './draw-standing';
import { drawVials } from './draw-vials';
import { feedbackSetting, offsetsSetting, rangeSetting, unitSetting, viewSetting } from './settings';
import { frontText, sidesText } from './side-texts';
import { slopeText } from './slope-text';
import { useLevel } from './use-level';

const VIEWS = [
  ['bubble', 'Bolha'],
  ['edge', 'Horizonte'],
  ['plumb', 'Fio de prumo'],
] as const;
const RANGES = [
  ['3', 'Fino 3°'],
  ['10', 'Normal 10°'],
  ['45', 'Amplo 45°'],
] as const;
const UNITS = [
  ['degrees', 'Graus'],
  ['percent', '%'],
  ['mm', 'mm por metro'],
] as const;

export function LevelScreen() {
  const { palette } = useTheme();
  const [view, setView] = useSetting(viewSetting);
  const [range, setRange] = useSetting(rangeSetting);
  const [unit, setUnit] = useSetting(unitSetting);
  const [feedback, setFeedback] = useSetting(feedbackSetting);
  const [offsets] = useSetting(offsetsSetting);
  const [held, setHeld] = useState(false);
  const [calibrating, setCalibrating] = useState(false);
  const { reading, available } = useLevel({ offsets, held, feedback });
  const show = (degrees: number): string => slopeText(degrees, unit);
  if (!available) {
    return (
      <Screen>
        <Text style={[styles.message, { color: palette.ink }]}>Este aparelho não tem acelerômetro.</Text>
      </Screen>
    );
  }

  return (
    <Screen fixed keepAwake>
      <Segmented options={VIEWS} value={view} onChange={setView} />
      <Drawing
        label={`${sidesText(reading, show)}, ${frontText(reading, show)}`}
        style={styles.dial}
        draw={(pen, size) =>
          view === 'bubble'
            ? drawVials(pen, size, reading, { range: Number(range), show, palette })
            : drawStanding(pen, size, reading, { plumb: view === 'plumb', show, palette })
        }
      />
      {view === 'bubble' && <Segmented options={RANGES} value={range} onChange={setRange} />}
      <Segmented options={UNITS} value={unit} onChange={setUnit} />
      <Row>
        <Button label="Travar" on={held} onPress={() => setHeld(!held)} />
        <Button label="Vibrar" on={feedback} onPress={() => setFeedback(!feedback)} />
        <Button label="Calibrar" onPress={() => setCalibrating(true)} />
      </Row>
      {calibrating && (
        <CalibrationSheet
          lying={!reading.bubble.standing}
          gravity={reading.gravity}
          onClose={() => setCalibrating(false)}
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  dial: { flex: 1 },
  message: { fontSize: 16 },
});
