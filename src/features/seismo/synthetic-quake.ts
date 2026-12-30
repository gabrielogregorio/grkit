import type { Axes } from '@/shared/math/types';

export const QUAKE_SECONDS = 30;

/** Movie-style quake: a small fast P wave, then the big S wave and a long fading tail. `peak` in m/s². */
export function syntheticQuake(peak: number, seconds: number): Axes {
  const wave = (start: number, rise: number, fade: number): number =>
    seconds < start ? 0 : (1 - Math.exp(-(seconds - start) / rise)) * Math.exp(-(seconds - start) / fade);
  const ripple = (frequency: number, phase: number): number =>
    Math.sin(2 * Math.PI * frequency * seconds + phase) * 0.6 +
    Math.sin(2 * Math.PI * frequency * 1.37 * seconds + phase * 2.1) * 0.4;
  const [p, s] = [wave(2, 0.2, 3) * 0.22, wave(7, 0.8, 5)];

  return [
    peak * (p * 0.5 * ripple(6, 0.4) + s * ripple(2.1, 1)),
    peak * (p * 0.4 * ripple(5, 2) + s * 0.8 * ripple(1.7, 3)),
    peak * (p * ripple(7, 1.2) + s * 0.55 * ripple(3.1, 0.2)),
  ];
}
