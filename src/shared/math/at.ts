/** The value at a position, or zero outside the list. */
export function at(list: ArrayLike<number>, index: number): number {
  return list[index] ?? 0;
}
