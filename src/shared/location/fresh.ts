const STALE_MS = 4000;

/** The same position, or null when it is old: an old number must never look current. */
export function fresh<T extends { readonly ageMs: number }>(fix: T | null): T | null {
  return fix && fix.ageMs <= STALE_MS ? fix : null;
}
