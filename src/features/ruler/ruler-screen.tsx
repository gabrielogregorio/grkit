import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSetting } from '@/shared/settings/use-setting';
import { useTheme } from '@/shared/theme/use-theme';
import { Button } from '@/shared/ui/button';
import { Row } from '@/shared/ui/row';
import { Segmented } from '@/shared/ui/segmented';
import { toast } from '@/shared/ui/toast';
import { CalibrationSheet } from './calibration-sheet';
import { RulerBoard } from './ruler-board';
import { pointsPerMillimeter } from './screen-density';
import { modeSetting, scaleSetting } from './settings';

const MODES = [
  ['length', 'Régua'],
  ['area', 'Área'],
  ['angle', 'Ângulo'],
] as const;

/** The ruler goes to the edges of the glass, so it does not use the usual page with margins. */
export function RulerScreen() {
  const { palette } = useTheme();
  const { bottom } = useSafeAreaInsets();
  const [mode, setMode] = useSetting(modeSetting);
  const [scale, setScale] = useSetting(scaleSetting);
  const [declared] = useState(pointsPerMillimeter);
  const [calibrating, setCalibrating] = useState(false);

  return (
    <View style={[styles.page, { backgroundColor: palette.background, paddingBottom: bottom + 16 }]}>
      <RulerBoard key={mode} mode={mode} unit={declared * scale} />
      <View style={styles.controls}>
        <Segmented options={MODES} value={mode} onChange={setMode} />
        <Row>
          <Button label="Calibrar com um cartão" onPress={() => setCalibrating(true)} />
        </Row>
      </View>
      {calibrating && (
        <CalibrationSheet
          scale={scale}
          onClose={() => setCalibrating(false)}
          onSave={(next) => {
            setScale(next);
            setCalibrating(false);
            toast('Régua calibrada.');
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  controls: { gap: 12, paddingHorizontal: 16 },
  page: { flex: 1, gap: 12 },
});
