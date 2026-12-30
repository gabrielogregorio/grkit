import { useState } from 'react';
import { currentSpeed } from '@/shared/location/speed';
import { phone } from '@/shared/phone/phone';
import { useSampled } from '@/shared/ui/use-sampled';

export const KEPT_SPEEDS = 600;
const POLL_MS = 500;

/** The last five minutes, in m/s. A paused trip adds nothing. */
export function useRecentSpeeds(): readonly number[] {
  const [collect] = useState(() => {
    let speeds: readonly number[] = [];

    return (): readonly number[] => {
      const { fix, trip } = phone.gps();
      const speed = currentSpeed(fix);
      if (speed !== null && (!trip || trip.running)) {
        speeds = [...speeds, speed].slice(-KEPT_SPEEDS);
      }

      return speeds;
    };
  });

  return useSampled(POLL_MS, collect);
}
