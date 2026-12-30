import { useEffect, useEffectEvent } from 'react';
import type { Sensor } from './answers';
import { findSensor, subscribe, type ReadingHandler } from './sensor-stream';

/**
 * Every reading of a sensor of the phone, by its Android type or already chosen, while the screen is open.
 * Null listens to nothing. The answer is false when the phone does not have the sensor.
 */
export function useReadings(wanted: number | Sensor | null, hertz: number, onReading: ReadingHandler): boolean {
  const handle = useEffectEvent(onReading);
  const sensor = typeof wanted === 'number' ? findSensor(wanted) : wanted;
  const index = sensor?.index;
  const open = useEffectEvent(() => sensor && subscribe(sensor, hertz, (...reading) => handle(...reading)));
  useEffect(() => {
    const subscription = index === undefined ? null : open();

    return () => subscription?.unsubscribe();
  }, [index, hertz]);

  return sensor !== null;
}
