/** Microteslas of the Earth, from the equator to the poles. */
const TYPICAL_FIELD = { low: 22, high: 68 };

export function fieldAdvice(field: number | null): string | null {
  if (field === null || (field >= TYPICAL_FIELD.low && field <= TYPICAL_FIELD.high)) {
    return null;
  }

  return 'Campo fora do normal: afaste de metal, ímã, capa magnética ou alto-falante. A direção pode estar errada.';
}
