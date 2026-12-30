import type { Word } from './encode';

export interface Step {
  readonly on: boolean;
  readonly units: number;
  readonly letter: number;
}

const [SIGN_GAP, LETTER_GAP, WORD_GAP] = [1, 3, 7];

/** With the standard 1-3-7 spacing. `letter` counts letters from zero, for the highlight. */
export function toSteps(words: readonly Word[]): Step[] {
  const letters = words.flatMap((word) =>
    word.map(({ code }, position) => ({ code, gap: position < word.length - 1 ? LETTER_GAP : WORD_GAP })),
  );

  return letters.flatMap(({ code, gap }, letter) =>
    Array.from(code).flatMap((sign, index) => [
      { on: true, units: sign === '-' ? 3 : 1, letter },
      { on: false, units: index < code.length - 1 ? SIGN_GAP : gap, letter },
    ]),
  );
}
