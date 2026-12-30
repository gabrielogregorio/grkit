import { formatNumber, formatReading } from '@/shared/format/format-number';
import type { Battery } from '@/shared/phone/answers';
import { milliamps } from '@/shared/phone/milliamps';
import type { Fact } from '@/shared/ui/facts';

// Numbers of `BatteryManager`.
type Codes = Readonly<Record<number, string>>;
const STATUS: Codes = { 2: 'Carregando', 3: 'Descarregando', 4: 'Não carrega', 5: 'Cheia' };
const HEALTH: Codes = { 2: 'Boa', 3: 'Superaquecida', 4: 'Morta', 5: 'Sobretensão', 6: 'Falha', 7: 'Fria' };
const PLUGS: Codes = { 0: 'Fora da tomada', 1: 'Tomada', 2: 'USB', 4: 'Sem fio' };
/** With little charge the estimate of the full capacity is mostly rounding. */
const ENOUGH_LEVEL = 20;

const nameOf = (names: Codes, code: number | null): string => (code === null ? '-' : (names[code] ?? '-'));

function fullCapacity({ charge, level }: Battery): string {
  return charge > 0 && level !== null && level > ENOUGH_LEVEL
    ? `${formatNumber(charge / 1000 / (level / 100))} mAh`
    : '-';
}

export function batteryFacts(battery: Battery): Fact[] {
  const { level, status, plugged, voltage, temperature, health } = battery;
  const current = milliamps(battery.current);
  const watts = voltage === null ? null : Math.abs(current / 1000) * voltage;

  return [
    ['Carga', `${formatReading(level)}%`],
    ['Estado', nameOf(STATUS, status)],
    ['Energia', nameOf(PLUGS, plugged)],
    ['Corrente', `${formatNumber(current)} mA`],
    ['Potência', `${formatReading(watts, 2)} W`],
    ['Tensão', `${formatReading(voltage, 2)} V`],
    ['Temperatura', `${formatReading(temperature, 1)} °C`],
    ['Saúde informada', nameOf(HEALTH, health)],
    ['Capacidade cheia estimada', fullCapacity(battery)],
  ];
}
