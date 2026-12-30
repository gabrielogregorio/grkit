const LEVELS = [
  { limit: 1.5, roman: 'I', name: 'não sentido' },
  { limit: 3.5, roman: 'II-III', name: 'fraco' },
  { limit: 4.5, roman: 'IV', name: 'leve' },
  { limit: 5.5, roman: 'V', name: 'moderado' },
  { limit: 6.5, roman: 'VI', name: 'forte' },
  { limit: 7.5, roman: 'VII', name: 'muito forte' },
  { limit: 8.5, roman: 'VIII', name: 'severo' },
  { limit: 9.5, roman: 'IX', name: 'violento' },
];
const STRONGEST = { roman: 'X', name: 'extremo' };

/** Modified Mercalli intensity from peak acceleration in m/s² (Wald et al., 1999). */
export function intensity(peak: number): { readonly roman: string; readonly name: string } {
  const logarithm = Math.log10(Math.max(1e-6, peak * 100));
  const low = 2.2 * logarithm + 1;
  const value = Math.max(1, low < 5 ? low : 3.66 * logarithm - 1.66);

  return LEVELS.find(({ limit }) => value < limit) ?? STRONGEST;
}
