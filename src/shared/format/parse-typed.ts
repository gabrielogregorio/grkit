/** Accepts "1.234,5" and "1234.5". Nothing typed is not a number. */
export function parseTyped(typed: string): number {
  const text = typed.trim();
  if (text === '') {
    return NaN;
  }

  return Number(text.includes(',') ? text.replace(/\./g, '').replace(',', '.') : text);
}
