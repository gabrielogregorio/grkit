import { MORSE_CODES } from '@/shared/morse/encode';
import type { Span } from './span';

const LETTERS = new Map(Object.entries(MORSE_CODES).map(([letter, code]) => [code, letter]));
const UNKNOWN = '□';

export function translate(items: readonly Span[], unit: number): { readonly text: string; readonly code: string } {
  let text = '';
  let code = '';
  const flush = (): void => {
    text += code ? (LETTERS.get(code) ?? UNKNOWN) : '';
    code = '';
  };
  for (const { on, ms } of items) {
    if (on) {
      code += ms > unit * 2 ? '-' : '.';
    } else if (ms > unit * 2) {
      flush();
      text += ms > unit * 5 ? ' ' : '';
    }
  }

  return { text, code };
}
