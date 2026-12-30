import { StyleSheet, Text, View } from 'react-native';
import { nativePhone } from '@/shared/phone/native-phone';
import { useTheme } from '@/shared/theme/use-theme';
import { Button } from '@/shared/ui/button';
import { Row } from '@/shared/ui/row';
import { describeGps } from './describe-gps';
import type { Gps } from './use-gps';

interface Props {
  readonly gps: Gps;
  /** Leaves the screen once there is a position. */
  readonly hideWhenFixed?: boolean;
}

export function GpsStatus({ gps, hideWhenFixed = false }: Props) {
  const { palette } = useTheme();
  const { stage, title, detail, progress } = describeGps(gps.state, gps.searching);
  const allow = async (): Promise<void> => {
    if (!(await gps.ask())) {
      nativePhone.openSettings('app');
    }
  };
  if (hideWhenFixed && stage === 'fixed') {
    return null;
  }

  return (
    <View style={[styles.card, { backgroundColor: palette.panel, borderColor: palette.line }]}>
      <Text style={[styles.title, { color: palette.ink }]}>{title}</Text>
      <View style={[styles.rail, { backgroundColor: palette.well }]}>
        <View
          style={[
            styles.rail,
            { backgroundColor: stage === 'fixed' ? palette.ok : palette.warn, width: `${progress * 100}%` },
          ]}
        />
      </View>
      <Text style={{ color: palette.mute }}>{detail}</Text>
      {stage === 'permission' && (
        <Row>
          <Button label="Permitir" kind="primary" onPress={() => void allow()} />
        </Row>
      )}
      {stage === 'off' && (
        <Row>
          <Button label="Ligar localização" kind="primary" onPress={() => nativePhone.openSettings('location')} />
        </Row>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 12, borderWidth: 1, gap: 8, padding: 12 },
  rail: { borderRadius: 3, height: 6 },
  title: { fontSize: 16, fontWeight: '500' },
});
