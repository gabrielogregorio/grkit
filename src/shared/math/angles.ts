export const DEGREES = 180 / Math.PI;

export function clamp(value: number, low: number, high: number): number {
  return Math.min(high, Math.max(low, value));
}

export function normalizeDegrees(angle: number): number {
  return ((angle % 360) + 360) % 360;
}

/** Shortest signed turn from one heading to another, in (-180, 180]. */
export function turnBetween(from: number, to: number): number {
  const turn = normalizeDegrees(to - from);

  return turn > 180 ? turn - 360 : turn;
}
