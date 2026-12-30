import { useState } from 'react';
import { StyleSheet } from 'react-native';
import { Chart } from '@/shared/chart/chart';
import { Drawing } from '@/shared/drawing/drawing';
import { clockText } from '@/shared/format/clock-text';
import { formatNumber } from '@/shared/format/format-number';
import type { SpeedScale } from '@/shared/location/speed';
import type { Trip } from '@/shared/phone/answers';
import { nativePhone } from '@/shared/phone/native-phone';
import { useTheme } from '@/shared/theme/use-theme';
import { Button } from '@/shared/ui/button';
import { confirm } from '@/shared/ui/confirm';
import { Note } from '@/shared/ui/note';
import { Readouts } from '@/shared/ui/readouts';
import { Row } from '@/shared/ui/row';
import { Sheet } from '@/shared/ui/sheet';
import { toast } from '@/shared/ui/toast';
import { drawTrack } from './draw-track';
import { distanceText, speedText, tripName } from './texts';
import { inOrder, readTripPoints } from './trip-points';

interface Props {
  readonly trip: Trip;
  readonly scale: SpeedScale;
  readonly onClose: () => void;
  readonly onDeleted: () => void;
}

export function TripSheet({ trip, scale, onClose, onDeleted }: Props) {
  const { palette } = useTheme();
  const [points] = useState(() => readTripPoints(trip.id));
  const altitudes = points.map(({ altitude }) => altitude).filter(Number.isFinite);
  const save = async (format: 'gpx' | 'csv'): Promise<void> => {
    const saved = await nativePhone.tripExport(trip.id, format);
    toast(saved ? 'Salvo em Downloads/GRKit' : 'Não consegui salvar o arquivo.');
  };
  const remove = (): void =>
    confirm({ title: 'Apagar esta viagem?', message: 'Não dá para desfazer.', action: 'Apagar' }, () => {
      if (nativePhone.tripDelete(trip.id)) {
        onDeleted();
      } else {
        toast('Encerre a viagem antes de apagar.');
      }
    });

  return (
    <Sheet title={tripName(trip.id, 'long')} onClose={onClose}>
      <Readouts
        values={[
          ['Distância', distanceText(trip.distance, scale)],
          ['Tempo total', clockText(trip.elapsedMs)],
          ['Andando', clockText(trip.movingMs)],
          ['Média andando', speedText(trip.averageSpeed, scale, 1)],
          ['Máxima', speedText(trip.maxSpeed, scale)],
          ['Subida / descida', `${formatNumber(trip.ascent)} / ${formatNumber(trip.descent)} m`],
        ]}
      />
      <Drawing
        label="Caminho feito"
        style={[styles.track, { backgroundColor: palette.well }]}
        draw={(pen, size) => drawTrack(pen, size, points, palette)}
      />
      <Note>{`Velocidade (${scale.name})`}</Note>
      <Chart
        label="Velocidade na viagem"
        points={inOrder(points.map(({ speed }) => speed * scale.factor))}
        colors={['accent']}
        seconds={Math.max(1, points.length - 1)}
        minimumSpan={10}
        digits={0}
        floor={0}
      />
      <Note>Altitude (m)</Note>
      <Chart
        label="Altitude na viagem"
        points={inOrder(altitudes)}
        colors={['mark']}
        seconds={Math.max(1, altitudes.length - 1)}
        minimumSpan={10}
        digits={0}
      />
      <Row>
        <Button label="GPX (mapas)" onPress={() => void save('gpx')} />
        <Button label="CSV (planilha)" onPress={() => void save('csv')} />
      </Row>
      <Row>
        <Button label="Apagar" onPress={remove} />
        <Button label="Fechar" kind="primary" onPress={onClose} />
      </Row>
    </Sheet>
  );
}

const styles = StyleSheet.create({ track: { borderRadius: 10, height: 240, overflow: 'hidden', width: '100%' } });
