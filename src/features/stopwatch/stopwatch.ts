/** Only instants are kept, so the count goes on with the app closed. */
export interface Stopwatch {
  readonly startedAt: number | null;
  readonly accumulated: number;
  /** Time on the clock when each lap was marked. */
  readonly laps: readonly number[];
}

export const STOPPED: Stopwatch = { startedAt: null, accumulated: 0, laps: [] };

export function elapsedOf({ startedAt, accumulated }: Stopwatch, now: number): number {
  return accumulated + (startedAt === null ? 0 : Math.max(0, now - startedAt));
}

export function toggle(watch: Stopwatch, now: number): Stopwatch {
  return watch.startedAt === null
    ? { ...watch, startedAt: now }
    : { ...watch, accumulated: elapsedOf(watch, now), startedAt: null };
}

/** Marks a lap while running and goes back to zero while stopped. */
export function lapOrReset(watch: Stopwatch, now: number): Stopwatch {
  return watch.startedAt === null ? STOPPED : { ...watch, laps: [...watch.laps, elapsedOf(watch, now)] };
}

export function startLabel(watch: Stopwatch): string {
  if (watch.startedAt !== null) {
    return 'Parar';
  }

  return watch.accumulated > 0 ? 'Continuar' : 'Iniciar';
}
