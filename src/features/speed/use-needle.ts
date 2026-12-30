import { useState } from 'react';
import { useSampled } from '@/shared/ui/use-sampled';

const FRAME_MS = 33;
const PULL = 0.22;

/** The GPS answers once a second; the needle walks to the new speed instead of jumping. */
export function useNeedle(target: number): number {
  const [follow] = useState(() => {
    let needle = 0;

    return (goal: number): number => {
      needle += (goal - needle) * PULL;

      return Math.round(needle * 10) / 10;
    };
  });

  return useSampled(FRAME_MS, () => follow(target));
}
