import { formatNumber } from '@/shared/format/format-number';
import type { NightState } from '@/shared/phone/answers';
import type { NightForm } from './settings';

const TONES = [
  { top: 20, name: 'âmbar claro' },
  { top: 50, name: 'âmbar' },
  { top: 85, name: 'laranja' },
];

export function toneName(tone: number): string {
  return TONES.find(({ top }) => tone < top)?.name ?? 'vermelho';
}

function strengthText(strength: number): string {
  if (strength >= 0.995) {
    return 'agora no máximo';
  }

  return strength > 0 ? `agora em ${formatNumber(strength * 100)}%, mudando aos poucos` : 'agora fora do horário';
}

/** Null while the filter is off. */
export function statusText({ enabled, allowed, strength }: NightState, mode: NightForm['mode']): string | null {
  if (!enabled || !allowed) {
    return null;
  }

  return mode === 'manual'
    ? 'Ligado.'
    : `Ligado, ${strengthText(strength)}. Nesta tela ele aparece inteiro para você ajustar.`;
}

export function minuteText(minute: number): string {
  return [Math.floor(minute / 60), minute % 60].map((part) => String(part).padStart(2, '0')).join(':');
}
