import { formatNumber } from '@/shared/format/format-number';
import { turnBetween } from '@/shared/math/angles';

export function targetText(heading: number, target: number | null): string {
  if (target === null) {
    return '-';
  }
  const turn = turnBetween(heading, target);

  return `${formatNumber(Math.abs(turn))}° ${turn >= 0 ? 'à direita' : 'à esquerda'}`;
}
