const NOTES = [
  ['C', 'Dó'],
  ['C♯', 'Dó♯'],
  ['D', 'Ré'],
  ['D♯', 'Ré♯'],
  ['E', 'Mi'],
  ['F', 'Fá'],
  ['F♯', 'Fá♯'],
  ['G', 'Sol'],
  ['G♯', 'Sol♯'],
  ['A', 'Lá'],
  ['A♯', 'Lá♯'],
  ['B', 'Si'],
] as const;

export interface Note {
  readonly letter: string;
  readonly name: string;
  readonly octave: number;
  /** Hundredths of a semitone above the note, negative when below. */
  readonly cents: number;
}

export function nearestNote(frequency: number, reference: number): Note {
  const exact = 69 + 12 * Math.log2(frequency / reference);
  const number = Math.round(exact);
  const [letter, name] = NOTES[((number % 12) + 12) % 12] ?? NOTES[0];

  return { letter, name, octave: Math.floor(number / 12) - 1, cents: (exact - number) * 100 };
}
