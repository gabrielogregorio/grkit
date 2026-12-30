import { DeviceMotion, Magnetometer, type DeviceMotionMeasurement } from 'expo-sensors';
import { useState } from 'react';
import { Smoother } from '@/shared/math/smoother';
import { useSensor } from '@/shared/sensors/use-sensor';
import { headingOf } from './heading';
import { HeadingSmoother } from './heading-smoother';

export function useCompass() {
  const [filters] = useState(() => ({ heading: new HeadingSmoother(), field: new Smoother(0.4) }));
  const [pose, setPose] = useState({ heading: 0, tilt: 0 });
  const [field, setField] = useState<number | null>(null);
  const available = useSensor<Partial<DeviceMotionMeasurement>>(DeviceMotion, 33, ({ rotation }) => {
    // The first events may arrive before the rotation sensor has answered.
    if (!rotation) {
      return;
    }
    const { heading, tilt } = headingOf(rotation);
    setPose({ heading: filters.heading.add(heading, rotation.timestamp), tilt });
  });
  useSensor(Magnetometer, 100, ({ x, y, z, timestamp }) => {
    const [strength = 0] = filters.field.add([Math.hypot(x, y, z)], timestamp);
    setField(strength);
  });

  return { ...pose, field, available };
}
