import { intensity } from './intensity';
import type { StationView } from './station';

export function statusOf({ ready, simulating, shaking, now, last }: StationView): string {
  const { name, roman } = intensity(now);
  if (!ready) {
    return 'Preparando. Deixe o celular parado e deitado.';
  }
  if (simulating) {
    return shaking ? `SIMULAÇÃO: tremor ${name}, intensidade ${roman}` : 'SIMULAÇÃO';
  }
  if (shaking) {
    return `Tremor ${name}, intensidade ${roman}. Gravando.`;
  }

  return last ? `Último tremor salvo às ${new Date(last.id).toLocaleTimeString('pt-BR')}` : 'Calmo';
}
