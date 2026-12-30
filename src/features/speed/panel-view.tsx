import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { clockText } from '@/shared/format/clock-text';
import { formatNumber } from '@/shared/format/format-number';
import { currentSpeed } from '@/shared/location/speed';
import type { Gps } from '@/shared/location/use-gps';
import type { useSpeedScale } from '@/shared/location/use-speed-scale';
import { cardinal } from '@/shared/math/cardinal';
import { nativePhone } from '@/shared/phone/native-phone';
import { askPermission } from '@/shared/phone/permission';
import { Button } from '@/shared/ui/button';
import { confirm } from '@/shared/ui/confirm';
import { Readouts } from '@/shared/ui/readouts';
import { Row } from '@/shared/ui/row';
import { toast } from '@/shared/ui/toast';
import { Dial } from './dial';
import { LimitSheet } from './limit-sheet';
import { distanceText, speedText } from './texts';
import { UnitSheet } from './unit-sheet';

interface Props {
  readonly gps: Gps;
  readonly speedScale: ReturnType<typeof useSpeedScale>;
  readonly onFinish: (id: string) => void;
}

export function PanelView({ gps, speedScale, onFinish }: Props) {
  const { width, height } = useWindowDimensions();
  const [choosing, setChoosing] = useState<'limit' | 'unit' | null>(null);
  const { scale, unit, limit, setLimit, changeUnit } = speedScale;
  const { fix, trip, satellitesUsed, satellitesVisible } = gps.state;
  const speed = currentSpeed(fix);
  const start = async (): Promise<void> => {
    if (!(await gps.ask())) {
      toast('Sem localização não dá para medir velocidade.');

      return;
    }
    await askPermission('notifications');
    if (nativePhone.tripStart()) {
      toast('Gravando. Continua mesmo com a tela apagada.');
    }
  };
  const finish = (): void =>
    confirm({ title: 'Encerrar a viagem?', message: 'Ela fica salva no histórico.', action: 'Encerrar' }, () =>
      onFinish(nativePhone.tripStop()),
    );

  return (
    <View style={[styles.panel, width > height && styles.wide]}>
      <Dial speed={speed === null ? null : speed * scale.factor} limit={limit} unitName={scale.name} />
      <View style={styles.side}>
        {trip ? (
          <Row>
            <Button label={trip.running ? 'Pausar' : 'Continuar'} onPress={() => nativePhone.tripPause(trip.running)} />
            <Button label="Encerrar" onPress={finish} />
          </Row>
        ) : (
          <Row>
            <Button label="Iniciar viagem" kind="primary" onPress={() => void start()} />
          </Row>
        )}
        <Readouts
          values={[
            ['Máxima', trip ? speedText(trip.maxSpeed, scale) : '-'],
            ['Média andando', trip ? speedText(trip.averageSpeed, scale, 1) : '-'],
            ['Distância', trip ? distanceText(trip.distance, scale) : '-'],
            ['Tempo andando', trip ? clockText(trip.movingMs) : '-'],
            ['Tempo total', trip ? clockText(trip.elapsedMs) : '-'],
            ['Altitude', fix?.altitude == null ? '-' : `${formatNumber(fix.altitude)} m`],
            [
              'Direção',
              fix?.bearing == null || !speed ? '-' : `${formatNumber(fix.bearing)}° ${cardinal(fix.bearing)}`,
            ],
            ['Precisão', fix?.accuracy == null ? '-' : `± ${formatNumber(fix.accuracy)} m`],
            ['Satélites', `${satellitesUsed} de ${satellitesVisible}`],
          ]}
        />
        <Row>
          <Button label="Para-brisa" onPress={() => router.push('/windshield')} />
          <Button label="Limite" onPress={() => setChoosing('limit')} />
          <Button label="Unidade" onPress={() => setChoosing('unit')} />
        </Row>
      </View>
      {choosing === 'limit' && (
        <LimitSheet unitName={scale.name} limit={limit} onSave={setLimit} onClose={() => setChoosing(null)} />
      )}
      {choosing === 'unit' && <UnitSheet unit={unit} onChange={changeUnit} onClose={() => setChoosing(null)} />}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { gap: 12 },
  side: { flexGrow: 1, flexShrink: 1, gap: 12 },
  wide: { alignItems: 'center', flexDirection: 'row' },
});
