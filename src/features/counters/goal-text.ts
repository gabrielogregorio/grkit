import { formatNumber } from '@/shared/format/format-number';
import type { Counter } from './settings';

export function goalText({ value, goal }: Counter): string | null {
  return goal > 0 ? `meta ${formatNumber(goal)}, ${formatNumber(Math.min(999, (value / goal) * 100))}%` : null;
}
