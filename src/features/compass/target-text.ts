import { formatNumber } from '@/shared/format/format-number';
import { turnBetween } from '@/shared/math/angles';

export function targetText(heading: number, target: number | null): string {
  if (target === null) {
    return '-';
  }
  const turn = Math.round(turnBetween(heading, target));
  if (turn === 0) {
    return 'no rumo';
  }

  return `${formatNumber(Math.abs(turn))}° ${turn > 0 ? 'à direita' : 'à esquerda'}`;
}
