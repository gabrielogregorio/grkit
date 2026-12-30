import { formatName } from './formats';
import type { ReadCode } from './settings';

/** The apostrophe keeps a spreadsheet from running the text as a formula. */
function cell(value: string): string {
  const safe = /^[=+\-@]/.test(value) ? `'${value}` : value;

  return `"${safe.replace(/"/g, '""')}"`;
}

export function codesCsv(codes: readonly ReadCode[]): string {
  const rows = codes.map(({ time, format, text }) =>
    [new Date(time).toLocaleString('sv'), formatName(format), cell(text)].join(';'),
  );

  // The first character makes Excel read accents right.
  return `\ufeff${['data;tipo;texto', ...rows].join('\n')}`;
}
