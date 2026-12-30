/** How long the signal stayed on or off. */
export interface Span {
  readonly on: boolean;
  ms: number;
}

const GLITCH_MS = 25;

/** Joins what a flicker split, and starts at a mark. */
export function clean(items: readonly Span[]): Span[] {
  const result: Span[] = [];
  for (const { on, ms } of items) {
    const previous = result.at(-1);
    if (previous && (previous.on === on || ms < GLITCH_MS)) {
      previous.ms += ms;
    } else if (previous || on) {
      result.push({ on, ms });
    }
  }

  return result;
}
