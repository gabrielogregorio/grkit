import { normalizeDegrees } from '@/shared/math/angles';

const NAMES = ['N', 'NNE', 'NE', 'ENE', 'L', 'ESE', 'SE', 'SSE', 'S', 'SSO', 'SO', 'OSO', 'O', 'ONO', 'NO', 'NNO'];

export function cardinal(angle: number): string {
  return NAMES[Math.round(normalizeDegrees(angle) / 22.5) % 16] ?? '';
}
