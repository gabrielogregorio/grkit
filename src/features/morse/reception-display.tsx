import { StyleSheet, Text } from 'react-native';
import { Chart } from '@/shared/chart/chart';
import { formatNumber } from '@/shared/format/format-number';
import { useTheme } from '@/shared/theme/use-theme';
import { StatusText } from '@/shared/ui/status-text';
import { prettyCode } from './pretty-code';
import { CHART_SECONDS, type ReceptionView } from './reception';

interface Props {
  readonly view: ReceptionView;
  /** Said until a signal is found. */
  readonly waiting: string;
  /** Where the signal comes from, like "tom de 650 Hz". */
  readonly signal: string;
}

function statusText({ found, busy, unit }: ReceptionView, waiting: string, signal: string): string {
  if (!found) {
    return waiting;
  }
  if (!busy) {
    return 'Sinal achado. Esperando o próximo.';
  }

  return `Recebendo${unit > 0 ? `, ponto de ${formatNumber(unit)} ms` : ''}, ${signal}`;
}

export function ReceptionDisplay({ view, waiting, signal }: Props) {
  const { palette } = useTheme();
  const { text, code, busy, points, middle } = view;

  return (
    <>
      <StatusText>{statusText(view, waiting, signal)}</StatusText>
      <Text style={[styles.heard, { backgroundColor: palette.well, color: palette.ink }]}>
        {text || (busy ? '' : '...')}
        {code !== '' && <Text style={{ color: palette.mute }}>{` ${prettyCode(code)}`}</Text>}
      </Text>
      <Chart
        label="Força do sinal"
        points={points}
        colors={['accent']}
        seconds={CHART_SECONDS}
        minimumSpan={40}
        digits={0}
        floor={0}
        {...(middle !== undefined && { mark: middle })}
      />
    </>
  );
}

const styles = StyleSheet.create({
  heard: { borderRadius: 10, fontSize: 24, fontWeight: '500', minHeight: 56, padding: 12 },
});
