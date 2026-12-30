/** Microteslas of the Earth, from the equator to the poles. */
const TYPICAL_FIELD = { low: 22, high: 68 };
/** Difference from the strength the model gives for the place that already means metal near. */
const INTERFERENCE_RATIO = 0.3;
/** Android: 0 is unreliable and 1 is low. */
const LOW_ACCURACY = 1;

interface Reading {
  readonly field: number | null;
  readonly accuracy: number;
  /** Strength expected at the place, when it is known. */
  readonly expected: number | null;
}

export function fieldAdvice({ field, accuracy, expected }: Reading): string | null {
  if (field === null) {
    return null;
  }
  const { low, high } =
    expected === null
      ? TYPICAL_FIELD
      : { low: expected * (1 - INTERFERENCE_RATIO), high: expected * (1 + INTERFERENCE_RATIO) };
  if (field < low || field > high) {
    return 'Campo fora do normal: afaste de metal, ímã, capa magnética ou alto-falante. A direção pode estar errada.';
  }

  return accuracy <= LOW_ACCURACY ? 'Calibre: gire o celular no ar desenhando um 8, umas 5 vezes.' : null;
}
