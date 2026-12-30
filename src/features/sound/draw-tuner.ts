import type { Pen, Size } from '@/shared/drawing/pen';
import { formatNumber } from '@/shared/format/format-number';
import { clamp } from '@/shared/math/angles';
import type { Point } from '@/shared/math/types';
import type { Palette } from '@/shared/theme/palette';
import type { Note } from './nearest-note';

export interface Heard {
  readonly note: Note;
  readonly frequency: number;
}

const HALF_SWEEP = 1.05;
const TUNED_CENTS = 5;
const MARKS = Array.from({ length: 21 }, (_, index) => index * 5 - 50);

function tuningText(cents: number, tuned: boolean): string {
  return tuned ? 'afinado' : `${formatNumber(Math.abs(cents))} cents ${cents > 0 ? 'acima' : 'abaixo'}`;
}

/** `cents` is where the needle is, which walks to the note instead of jumping. */
export function drawTuner(pen: Pen, { width }: Size, heard: Heard | null, cents: number, palette: Palette): void {
  const middle = width / 2;
  const radius = middle - 16;
  const center = middle + 20;
  const place = (value: number, distance: number): Point => {
    const angle = (clamp(value, -50, 50) / 50) * HALF_SWEEP - Math.PI / 2;

    return { x: middle + Math.cos(angle) * distance, y: center + Math.sin(angle) * distance };
  };
  for (const mark of MARKS) {
    pen.line(
      place(mark, radius - (mark % 25 === 0 ? 26 : 14)),
      place(mark, radius),
      mark === 0 ? palette.ink : palette.mute,
      mark === 0 ? 4 : 1.5,
    );
  }
  const tuned = heard !== null && Math.abs(heard.note.cents) < TUNED_CENTS;
  const active = tuned ? palette.ok : palette.accent;
  pen.line(place(cents, radius * 0.52), place(cents, radius - 30), heard ? active : palette.line, 5);
  const small = { size: 18, color: palette.mute };
  const [note, below, last] = [center - 10, center + 54, center + 88].map((y) => ({ x: middle, y }));
  if (note && below && last) {
    pen.text(heard?.note.name ?? '-', note, {
      size: 78,
      weight: '500',
      color: heard ? palette.ink : palette.mute,
    });
    if (heard) {
      pen.text(`${heard.note.letter}${heard.note.octave}   ${formatNumber(heard.frequency, 1)} Hz`, below, small);
      pen.text(tuningText(heard.note.cents, tuned), last, { size: 20, weight: '500', color: active });
    } else {
      pen.text('toque uma nota', below, small);
    }
  }
}
