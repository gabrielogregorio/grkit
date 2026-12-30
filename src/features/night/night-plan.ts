import type { Coordinates } from '@/shared/math/types';
import type { NightForm } from './settings';

const FADE_MINUTES = 30;

/** What the native filter runs, as JSON. */
export function nightPlan(
  { mode, tone, intensity, dim, startMinute, endMinute, smooth }: NightForm,
  place: Coordinates | null,
): string {
  return JSON.stringify({
    mode,
    tone: tone / 100,
    intensity: intensity / 100,
    dim: dim / 100,
    start: startMinute,
    end: endMinute,
    fade: smooth ? FADE_MINUTES : 0,
    ...(place && { latitude: place.latitude, longitude: place.longitude }),
  });
}
