export function formatNumber(value: number, decimals = 0): string {
  return value.toLocaleString('pt-BR', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}

/** A dash in place of a reading that has not come yet. */
export function formatReading(value: number | null, decimals = 0): string {
  return value === null ? '-' : formatNumber(value, decimals);
}
