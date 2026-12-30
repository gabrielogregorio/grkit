import { useMemo } from 'react';
import { lastPlaceSetting } from '@/shared/location/last-place';
import { sunPosition } from '@/shared/location/sun-position';
import { phone } from '@/shared/phone/phone';
import { useSetting } from '@/shared/settings/use-setting';
import { useSampled } from '@/shared/ui/use-sampled';

const SUN_MS = 10000;

/** What depends on where the person is: the magnetic model and the sun. Null until the place is known. */
export function usePlaceModel() {
  const [place] = useSetting(lastPlaceSetting);
  const model = useMemo(() => place && phone.magneticModel(place.latitude, place.longitude, place.altitude), [place]);
  const now = useSampled(SUN_MS, () => Date.now());

  return { model, sun: place && sunPosition(now, place) };
}
