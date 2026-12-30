const IMPOSSIBLE_MILLIAMPS = 10000;

/** Vendors disagree on the unit of the battery current; a phone never draws 10 A, so small readings are milliamps. */
export function milliamps(raw: number): number {
  return Math.abs(raw) > IMPOSSIBLE_MILLIAMPS ? raw / 1000 : raw;
}
