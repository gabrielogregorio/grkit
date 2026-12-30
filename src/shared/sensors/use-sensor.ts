import { useEffect, useEffectEvent, useState } from 'react';

interface Sensor<R> {
  readonly isAvailableAsync: () => Promise<boolean>;
  readonly setUpdateInterval: (milliseconds: number) => void;
  readonly addListener: (listener: (reading: R) => void) => { readonly remove: () => void };
}

/** Listens while the screen is open. The answer is false when the phone does not have the sensor. */
export function useSensor<R>(sensor: Sensor<R>, milliseconds: number, onReading: (reading: R) => void): boolean {
  const [available, setAvailable] = useState(true);
  const handle = useEffectEvent(onReading);
  useEffect(() => {
    let open = true;
    sensor.isAvailableAsync().then(
      (found) => open && setAvailable(found),
      () => open && setAvailable(false),
    );
    sensor.setUpdateInterval(milliseconds);
    const subscription = sensor.addListener((reading) => handle(reading));

    return () => {
      open = false;
      subscription.remove();
    };
  }, [sensor, milliseconds]);

  return available;
}
