import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Button } from '@/shared/ui/button';
import { FullScreen } from '@/shared/ui/full-screen';
import { useSampled } from '@/shared/ui/use-sampled';
import type { WindshieldOptions } from './settings';

interface Props {
  readonly options: WindshieldOptions;
  readonly onChange: (options: WindshieldOptions) => void;
  readonly brightness: number;
  readonly onClose: () => void;
  readonly children: ReactNode;
}

const CONTROLS_MS = 5000;
// The picture walks a few points so the same pixels are not lit for the whole trip.
const DRIFT = [
  { translateX: 0, translateY: 0 },
  { translateX: 6, translateY: 3 },
  { translateX: 10, translateY: -2 },
  { translateX: 4, translateY: -6 },
  { translateX: -4, translateY: -5 },
  { translateX: -10, translateY: 1 },
  { translateX: -6, translateY: 6 },
];
const DRIFT_MS = 40000;

/** The orientation is locked: lying flat, the sensor would flip the picture on a bump or a brake. */
export function DriveView({ options, onChange, brightness, onClose, children }: Props) {
  const [touched, setTouched] = useState(0);
  const [controls, setControls] = useState(true);
  const place = useSampled(DRIFT_MS, () => Math.floor(Date.now() / DRIFT_MS) % DRIFT.length);
  const { translateX = 0, translateY = 0 } = DRIFT[place] ?? {};
  useEffect(() => {
    const timer = setTimeout(() => setControls(false), CONTROLS_MS);

    return () => clearTimeout(timer);
  }, [touched]);
  const touch = (): void => {
    setControls(true);
    setTouched((count) => count + 1);
  };

  return (
    <FullScreen color="#000000" orientation="landscape-locked" brightness={brightness} onClose={onClose}>
      <Pressable accessibilityLabel="Mostrar controles" onPress={touch} style={styles.fill}>
        <View
          testID="windshield-stage"
          style={[
            styles.fill,
            {
              transform: [
                { translateX },
                { translateY },
                { rotate: options.turned ? '180deg' : '0deg' },
                { scaleY: options.mirrored ? -1 : 1 },
              ],
            },
          ]}
        >
          {children}
        </View>
      </Pressable>
      {controls && (
        <View style={styles.controls}>
          <Button
            label="Espelhar"
            onPress={() => {
              onChange({ ...options, mirrored: !options.mirrored });
              touch();
            }}
          />
          <Button
            label="Girar"
            onPress={() => {
              onChange({ ...options, turned: !options.turned });
              touch();
            }}
          />
          <Button label="Sair" kind="primary" onPress={onClose} />
        </View>
      )}
    </FullScreen>
  );
}

const styles = StyleSheet.create({
  controls: { bottom: 16, flexDirection: 'row', gap: 12, left: 32, position: 'absolute', right: 32 },
  fill: { flex: 1 },
});
