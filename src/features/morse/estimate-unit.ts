import type { Span } from './span';

const [SHORTEST_UNIT, LONGEST_UNIT] = [30, 1500];
export const WINDOW_ITEMS = 60;

/**
 * Length of a dot when the speed is unknown: the one that best explains every mark as 1 or 3 and every pause as 1, 3 or 7.
 * Small costs for the longer classes settle what would fit twice, like three dots read as three dashes.
 */
export function estimateUnit(items: readonly Span[], hint: number): number {
  let best = { unit: 0, cost: Infinity };
  const recent = items.slice(-WINDOW_ITEMS);
  for (let unit = SHORTEST_UNIT; unit <= LONGEST_UNIT; unit *= 1.035) {
    const off = (ms: number, units: number): number => Math.log(ms / (unit * units)) ** 2;
    let cost = hint ? 0.25 * Math.min(1, Math.log(unit / hint) ** 2) : 0;
    for (const { on, ms } of recent) {
      cost += on
        ? Math.min(off(ms, 1), off(ms, 3) + 0.005)
        : Math.min(off(ms, 1), off(ms, 3) + 0.02, (ms > unit * 7 ? 0 : off(ms, 7)) + 0.04);
    }
    if (cost < best.cost) {
      best = { unit, cost };
    }
  }

  return best.unit;
}
