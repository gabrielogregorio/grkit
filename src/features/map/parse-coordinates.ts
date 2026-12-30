import type { Coordinates } from '@/shared/math/types';

const WITH_DOT = /^([+-]?\d{1,2}(?:\.\d+)?)\s*[,;\s]\s*([+-]?\d{1,3}(?:\.\d+)?)$/;
const WITH_COMMA = /^([+-]?\d{1,2}(?:,\d+)?)\s*[;\s]\s*([+-]?\d{1,3}(?:,\d+)?)$/;

/** Reads "-20.9, -50.4", "-20,9; -50,4" or "-20.9 -50.4". Null when it is not a pair of coordinates. */
export function parseCoordinates(text: string): Coordinates | null {
  const match = WITH_DOT.exec(text.trim()) ?? WITH_COMMA.exec(text.trim());
  if (!match) {
    return null;
  }
  const [latitude = NaN, longitude = NaN] = match.slice(1).map((part) => Number(part.replace(',', '.')));

  return Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180 ? { latitude, longitude } : null;
}
