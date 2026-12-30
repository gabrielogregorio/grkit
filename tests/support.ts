import assert from 'node:assert/strict';
import { encode, toSteps } from '../web/core/morse.ts';

export function near(actual: number, expected: number, tolerance: number, label = '') {
  assert.ok(Math.abs(actual - expected) <= tolerance, `${label} expected ${expected}, got ${actual}`);
}

/** Repeatable random numbers from 0 to 1. */
export function random(seed: number) {
  let state = seed;

  return () => {
    state = (state * 16807) % 2147483647;

    return state / 2147483647;
  };
}

export interface Mark {
  readonly from: number;
  readonly to: number;
}

/** When the signal is on while the text is sent. Same clock for start and unit. */
export function marksOf(text: string, start: number, unit: number) {
  const marks: Mark[] = [];
  let end = start;
  for (const { on, units } of toSteps(encode(text).words)) {
    const from = end;
    end += units * unit;
    if (on) {
      marks.push({ from, to: end });
    }
  }

  return { marks, end };
}

export const isOn = (marks: readonly Mark[], time: number) => marks.some(({ from, to }) => time >= from && time < to);
