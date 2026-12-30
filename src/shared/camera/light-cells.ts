export const [LIGHT_COLUMNS, LIGHT_ROWS] = [24, 32];
/** The native side shifts the brightness past the control characters. */
const FIRST_CHARACTER = 32;

/** Brightness from 0 to 255, row by row. */
export function lightCells(text: string): Uint8Array {
  return Uint8Array.from(text, (character) => character.charCodeAt(0) - FIRST_CHARACTER);
}
