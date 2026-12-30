import { useEffect, useEffectEvent, useState } from 'react';

/** Takes a new picture of something that changes too fast to render at each change, like a sensor. */
export function useSampled<T>(milliseconds: number, take: () => T): T {
  const [value, setValue] = useState(take);
  const sample = useEffectEvent(take);
  useEffect(() => {
    const timer = setInterval(() => setValue(sample()), milliseconds);

    return () => clearInterval(timer);
  }, [milliseconds]);

  return value;
}
