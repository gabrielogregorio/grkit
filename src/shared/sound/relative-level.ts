const QUIETEST_POWER = 1e-14;

/** A-weighting (IEC 61672) as a power factor, equal to 1 at 1 kHz. */
export function aWeightPower(frequency: number): number {
  const f2 = frequency * frequency;
  const response =
    (12194 ** 2 * f2 * f2) / ((f2 + 20.6 ** 2) * Math.sqrt((f2 + 107.7 ** 2) * (f2 + 737.9 ** 2)) * (f2 + 12194 ** 2));

  return (response * 1.2589) ** 2;
}

/** Weighted level in dB relative to full scale. */
export function relativeLevel(bins: Float64Array, sampleRate: number): number {
  const width = sampleRate / (bins.length * 2);
  const power = bins.reduce((sum, bin, index) => (index === 0 ? sum : sum + bin * aWeightPower(index * width)), 0);

  return 10 * Math.log10(Math.max(power, QUIETEST_POWER));
}
