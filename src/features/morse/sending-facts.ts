import { formatNumber } from '@/shared/format/format-number';
import type { encode } from '@/shared/morse/encode';
import { toSteps } from '@/shared/morse/to-steps';

/** The word PARIS, the standard of the trade, has 50 units. */
const wordsPerMinute = (unit: number): number => 1200 / unit;

export function sendingFacts({ words, skipped }: ReturnType<typeof encode>, unit: number): string {
  const seconds = (toSteps(words).reduce((sum, { units }) => sum + units, 0) * unit) / 1000;
  const pace = `Ponto de ${unit} ms, cerca de ${formatNumber(wordsPerMinute(unit))} palavras por minuto.`;
  const missing = skipped.length > 0 ? ` Sem código Morse: ${skipped.join(' ')}` : '';

  return `${pace} Leva ${formatNumber(seconds)} s.${missing}`;
}
