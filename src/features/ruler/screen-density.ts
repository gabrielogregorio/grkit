import { phone } from '@/shared/phone/phone';

export const MM_PER_INCH = 25.4;

/** Points of the layout in one millimeter of glass, as the maker declares. */
export function pointsPerMillimeter(): number {
  const { ydpi, density } = phone.device();

  return ydpi / density / MM_PER_INCH;
}
