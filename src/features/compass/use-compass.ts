import { DeviceMotion, type DeviceMotionMeasurement } from 'expo-sensors';
import { useState } from 'react';
import { DEGREES } from '@/shared/math/angles';
import { Smoother } from '@/shared/math/smoother';
import { SENSOR } from '@/shared/phone/sensor-stream';
import { useReadings } from '@/shared/phone/use-readings';
import { useSensor } from '@/shared/sensors/use-sensor';
import { headingOf } from './heading';
import { HeadingSmoother } from './heading-smoother';

const TRUSTED = 3;

export function useCompass() {
  const [filters] = useState(() => ({ heading: new HeadingSmoother(), field: new Smoother(0.4) }));
  const [pose, setPose] = useState({ heading: 0, tilt: 0 });
  const [magnet, setMagnet] = useState<{ readonly field: number | null; readonly accuracy: number }>({
    field: null,
    accuracy: TRUSTED,
  });
  const [error, setError] = useState<number | null>(null);
  const available = useSensor<Partial<DeviceMotionMeasurement>>(DeviceMotion, 33, ({ rotation }) => {
    // The first events may arrive before the rotation sensor has answered.
    if (!rotation) {
      return;
    }
    const { heading, tilt } = headingOf(rotation);
    setPose({ heading: filters.heading.add(heading, rotation.timestamp), tilt });
  });
  useReadings(SENSOR.magnetic, 10, (values, seconds, accuracy) => {
    const [field = 0] = filters.field.add([Math.hypot(...values)], seconds);
    setMagnet({ field, accuracy });
  });
  // The fifth value is how wrong Android thinks the direction may be, in radians.
  useReadings(SENSOR.rotation, 5, ([, , , , radians = 0]) => setError(radians > 0 ? radians * DEGREES : null));

  return { ...pose, ...magnet, error, available };
}
