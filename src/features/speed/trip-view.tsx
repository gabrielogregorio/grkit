import { Chart } from '@/shared/chart/chart';
import { formatNumber } from '@/shared/format/format-number';
import type { SpeedScale } from '@/shared/location/speed';
import type { GpsState } from '@/shared/phone/answers';
import { Note } from '@/shared/ui/note';
import { Readouts } from '@/shared/ui/readouts';
import { secondsText } from './texts';
import { inOrder } from './trip-points';
import { KEPT_SPEEDS } from './use-recent-speeds';

interface Props {
  readonly state: GpsState;
  readonly speeds: readonly number[];
  readonly scale: SpeedScale;
}

export function TripView({ state: { fix, trip, sprint }, speeds, scale }: Props) {
  return (
    <>
      <Chart
        label={`Velocidade recente em ${scale.name}`}
        points={inOrder(speeds.map((speed) => speed * scale.factor))}
        colors={['accent']}
        seconds={KEPT_SPEEDS}
        minimumSpan={10}
        digits={0}
        floor={0}
      />
      <Readouts
        values={[
          ['0 a 60 km/h', secondsText(sprint.last60)],
          ['Melhor 0 a 60', secondsText(sprint.best60)],
          ['0 a 100 km/h', secondsText(sprint.last100)],
          ['Melhor 0 a 100', secondsText(sprint.best100)],
          ['Subida', trip ? `${formatNumber(trip.ascent)} m` : '-'],
          ['Descida', trip ? `${formatNumber(trip.descent)} m` : '-'],
          ['Coordenadas', fix ? `${fix.latitude.toFixed(5)}, ${fix.longitude.toFixed(5)}` : '-'],
          ['Hora do GPS', fix ? new Date(fix.time).toLocaleTimeString('pt-BR') : '-'],
        ]}
      />
      <Note>
        Para o 0 a 100, pare por completo e arranque. O GPS mede uma vez por segundo, então o tempo é estimado, com erro
        de alguns décimos.
      </Note>
    </>
  );
}
