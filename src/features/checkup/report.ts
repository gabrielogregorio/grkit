import type { Device } from '@/shared/phone/answers';
import type { Check } from './check';
import type { Result, Results, Verdict } from './settings';

export const VERDICTS = {
  pass: { label: 'Passou', tone: 'good' },
  fail: { label: 'Falhou', tone: 'bad' },
  absent: { label: 'Não tem', tone: 'plain' },
} as const satisfies Readonly<Record<Verdict, object>>;

type Listed = Pick<Check, 'id' | 'title'>;

function outcome(result: Result | undefined): string {
  if (!result) {
    return 'Não testado';
  }
  const { label } = VERDICTS[result.verdict];

  return result.detail === '' ? label : `${label} (${result.detail})`;
}

export function reportText(
  { manufacturer, model, android }: Pick<Device, 'manufacturer' | 'model' | 'android'>,
  moment: Date,
  checks: readonly Listed[],
  results: Results,
): string {
  return [
    `GRKit, check-up de ${manufacturer} ${model}, Android ${android}`,
    moment.toLocaleString('pt-BR'),
    '',
    ...checks.map(({ id, title }) => `${title}: ${outcome(results[id])}`),
  ].join('\n');
}

export function summaryText(checks: readonly Listed[], results: Results): string {
  const count = (verdict: Verdict | undefined): number =>
    checks.filter(({ id }) => results[id]?.verdict === verdict).length;

  return `${count('pass')} passaram, ${count('fail')} falharam, ${count(undefined)} por fazer`;
}
