export const MORSE_CODES: Readonly<Record<string, string>> = {
  A: '.-',
  B: '-...',
  C: '-.-.',
  D: '-..',
  E: '.',
  F: '..-.',
  G: '--.',
  H: '....',
  I: '..',
  J: '.---',
  K: '-.-',
  L: '.-..',
  M: '--',
  N: '-.',
  O: '---',
  P: '.--.',
  Q: '--.-',
  R: '.-.',
  S: '...',
  T: '-',
  U: '..-',
  V: '...-',
  W: '.--',
  X: '-..-',
  Y: '-.--',
  Z: '--..',
  0: '-----',
  1: '.----',
  2: '..---',
  3: '...--',
  4: '....-',
  5: '.....',
  6: '-....',
  7: '--...',
  8: '---..',
  9: '----.',
  '.': '.-.-.-',
  ',': '--..--',
  '?': '..--..',
  "'": '.----.',
  '!': '-.-.--',
  '/': '-..-.',
  '(': '-.--.',
  ')': '-.--.-',
  '&': '.-...',
  ':': '---...',
  ';': '-.-.-.',
  '=': '-...-',
  '+': '.-.-.',
  '-': '-....-',
  _: '..--.-',
  '"': '.-..-.',
  $: '...-..-',
  '@': '.--.-.',
};

export interface Sign {
  readonly letter: string;
  readonly code: string;
}
export type Word = readonly Sign[];

/** Accents fall to the base letter; what has no code is listed in `skipped`. */
export function encode(text: string): { readonly words: readonly Word[]; readonly skipped: readonly string[] } {
  const skipped = new Set<string>();
  const toSign = (letter: string): Sign[] => {
    const code = MORSE_CODES[letter];
    if (code === undefined) {
      skipped.add(letter);

      return [];
    }

    return [{ letter, code }];
  };
  const plain = text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase();
  const words = plain
    .split(/\s+/)
    .map((word) => Array.from(word).flatMap(toSign))
    .filter((word) => word.length > 0);

  return { words, skipped: [...skipped] };
}
