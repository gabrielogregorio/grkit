import { formatNumber, formatReading } from '@/shared/format/format-number';
import type { Sensor } from '@/shared/phone/answers';
import type { Fact } from '@/shared/ui/facts';

const MODES = ['Contínuo', 'Só quando muda', 'Dispara uma vez', 'Especial'];
/** Reporting modes of Android. */
export const CONTINUOUS = 0;
export const ONE_SHOT = 2;
export const ACCURACIES = ['Não confiável', 'Baixa', 'Média', 'Alta'];

export function noticeFor(sensor: Sensor, accepted: boolean): string | null {
  if (!accepted) {
    return 'O sistema não liberou este sensor para apps comuns.';
  }
  if (sensor.mode === ONE_SHOT) {
    return 'Mexa ou ande com o celular: ele avisa uma vez só.';
  }

  return sensor.mode === CONTINUOUS ? null : 'Este sensor só avisa quando o valor muda.';
}

export function factsOf(sensor: Sensor, unit: string): Fact[] {
  const resolution =
    sensor.resolution === null
      ? '-'
      : `${sensor.resolution.toLocaleString('pt-BR', { maximumSignificantDigits: 3 })} ${unit}`;

  return [
    ['Peça', sensor.name],
    ['Fabricante', sensor.vendor],
    ['Alcance', `${formatReading(sensor.range, 2)} ${unit}`],
    ['Resolução', resolution],
    ['Consumo', `${formatReading(sensor.power, 3)} mA`],
    ['Velocidade máxima', sensor.minDelay > 0 ? `${formatNumber(1e6 / sensor.minDelay)} por s` : '-'],
    ['Funcionamento', MODES[sensor.mode] ?? '-'],
    ['Acorda o celular', sensor.wakeUp ? 'Sim' : 'Não'],
    ['Tipo no Android', `${sensor.stringType} (${sensor.type})`],
  ];
}
