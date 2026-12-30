import { useEffect, useState } from 'react';
import { Animated, StyleSheet, useAnimatedValue, useWindowDimensions, View } from 'react-native';
import { Stage } from '@/shared/touch/stage';
import { useSampled } from '@/shared/ui/use-sampled';
import { FrameMeter } from './frame-meter';
import type { ScreenTestProps } from './paged-test';

/** Speeds in points per second. */
const BARS = [
  { speed: 240, color: '#FF7440' },
  { speed: 480, color: '#ECEDEA' },
  { speed: 960, color: '#55CB91' },
];
const BAR_WIDTH = 60;
const REPORT_MS = 500;

function MovingBar({ speed, color }: (typeof BARS)[number]) {
  const { width } = useWindowDimensions();
  const place = useAnimatedValue(-BAR_WIDTH);
  useEffect(() => {
    // The native driver moves the bars even when JavaScript is busy.
    const crossing = Animated.loop(
      Animated.timing(place, {
        toValue: width,
        duration: ((width + BAR_WIDTH) / speed) * 1000,
        easing: (progress) => progress,
        useNativeDriver: true,
      }),
    );
    crossing.start();

    return () => crossing.stop();
  }, [place, speed, width]);

  return <Animated.View style={[styles.bar, { backgroundColor: color, transform: [{ translateX: place }] }]} />;
}

export function SmoothnessTest({ onClose }: ScreenTestProps) {
  const [meter] = useState(() => new FrameMeter());
  useEffect(() => {
    let frame = requestAnimationFrame(function count(milliseconds) {
      meter.tick(milliseconds);
      frame = requestAnimationFrame(count);
    });

    return () => cancelAnimationFrame(frame);
  }, [meter]);
  const summary = useSampled(REPORT_MS, () => meter.summary());

  return (
    <Stage message={summary ?? 'Siga as barras com os olhos: elas devem andar sem tranco.'} onClose={onClose}>
      <View style={styles.road}>
        {BARS.map((bar) => (
          <MovingBar key={bar.speed} {...bar} />
        ))}
      </View>
    </Stage>
  );
}

const styles = StyleSheet.create({
  bar: { height: 130, width: BAR_WIDTH },
  road: { backgroundColor: '#1A1C1E', flex: 1, gap: 40, justifyContent: 'center', overflow: 'hidden' },
});
