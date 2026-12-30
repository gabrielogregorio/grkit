import * as Haptics from 'expo-haptics';
import { Accelerometer } from 'expo-sensors';
import { useState } from 'react';
import { Smoother } from '@/shared/math/smoother';
import { useSensor } from '@/shared/sensors/use-sensor';
import { becameLevel, readLevel, type Reading } from './read-level';
import { NO_OFFSETS, type Offsets } from './settings';

interface Options {
  readonly offsets: Offsets;
  readonly held: boolean;
  readonly feedback: boolean;
}

export function useLevel({ offsets, held, feedback }: Options) {
  const [smoother] = useState(() => new Smoother(0.2));
  const [reading, setReading] = useState<Reading>(() => readLevel([0, 0, 1], NO_OFFSETS, null));
  const available = useSensor(Accelerometer, 33, ({ x, y, z, timestamp }) => {
    const [smoothX = 0, smoothY = 0, smoothZ = 0] = smoother.add([x, y, z], timestamp);
    if (held) {
      return;
    }
    const next = readLevel([smoothX, smoothY, smoothZ], offsets, reading);
    if (feedback && becameLevel(reading, next)) {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }
    setReading(next);
  });

  return { reading, available };
}
