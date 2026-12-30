import { clamp } from '@/shared/math/angles';

/** The closer the metal, the faster and higher the beeps. */
export function alertPace(above: number): { readonly everyMs: number; readonly pitch: number } {
  return { everyMs: clamp(600 - above * 8, 90, 600), pitch: 400 + clamp(above, 0, 100) * 6 };
}
