import { formatNumber } from '@/shared/format/format-number';
import type { TapForm } from './settings';
import { toPlan } from './tap-form';

/** Android does not take gestures faster than this. */
const FASTEST_MS = 20;

const short = (value: number): string => formatNumber(value, Number.isInteger(value) ? 0 : 1);

function ending({ stop, times, minutes, mode }: TapForm): string {
  switch (stop) {
    case 'never':
      return 'até você parar';
    case 'times':
      return `e para depois de ${formatNumber(times)} ${mode === 'sequence' ? 'voltas' : 'vezes'}`;
    case 'time':
      return `e para depois de ${short(minutes)} min`;
  }
}

/** The plan in one sentence. */
export function summaryOf(form: TapForm): string {
  const { interval, press, delay } = toPlan(form);
  const pace = Math.max(FASTEST_MS, interval, press);
  const rate =
    pace < 1000
      ? `cerca de ${formatNumber(1000 / pace, 1)} por segundo`
      : `uma vez a cada ${formatNumber(pace / 1000, 1)} s`;

  return `Começa ${short(delay / 1000)} s depois de Começar, ${rate}, ${ending(form)}.`;
}
