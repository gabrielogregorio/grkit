const LUX_AT_ZERO = 2.5;

/** Camera exposure at ISO 100. Null in the dark. */
export function exposureValue(lux: number): number | null {
  return lux > 0 ? Math.log2(lux / LUX_AT_ZERO) : null;
}
