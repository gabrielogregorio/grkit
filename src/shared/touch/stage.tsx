import { useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, Text, View, type GestureResponderEvent } from 'react-native';
import type { Size } from '@/shared/drawing/pen';
import type { Point } from '@/shared/math/types';
import { Button } from '@/shared/ui/button';
import { FullScreen } from '@/shared/ui/full-screen';

export interface Finger extends Point {
  readonly id: number;
}

interface Props {
  readonly message: string;
  /** The message leaves after a moment, so it does not cover what is being tested. */
  readonly brief?: boolean;
  readonly onClose: () => void;
  /** Every finger on the screen, each time one touches, moves or leaves. */
  readonly onTouch?: (fingers: readonly Finger[], size: Size, started: boolean) => void;
  readonly children?: ReactNode;
}

const BRIEF_MS = 2500;

function fingersOf({ nativeEvent: { touches } }: GestureResponderEvent): Finger[] {
  return touches.map(({ identifier, locationX, locationY }) => ({ id: identifier, x: locationX, y: locationY }));
}

/** The whole screen at full brightness, for tests that the person looks at or touches. */
export function Stage({ message, brief = false, onClose, onTouch, children }: Props) {
  const [size, setSize] = useState<Size>({ width: 0, height: 0 });
  const [fresh, setFresh] = useState(true);
  useEffect(() => {
    const timer = setTimeout(() => setFresh(false), BRIEF_MS);

    return () => clearTimeout(timer);
  }, []);
  const lift = (event: GestureResponderEvent): void => {
    const lifted = event.nativeEvent.changedTouches.map(({ identifier }) => identifier);
    onTouch?.(
      fingersOf(event).filter(({ id }) => !lifted.includes(id)),
      size,
      false,
    );
  };

  return (
    <View style={StyleSheet.absoluteFill}>
      <FullScreen color="#000000" brightness={1} onClose={onClose}>
        <View
          testID="stage"
          style={StyleSheet.absoluteFill}
          onLayout={({ nativeEvent: { layout } }) => setSize({ width: layout.width, height: layout.height })}
          onTouchStart={(event) => onTouch?.(fingersOf(event), size, true)}
          onTouchMove={(event) => onTouch?.(fingersOf(event), size, false)}
          onTouchEnd={lift}
          onTouchCancel={lift}
        >
          <View style={styles.picture}>{children}</View>
        </View>
        {(fresh || !brief) && (
          <View style={styles.message}>
            <Text accessibilityLiveRegion="polite" style={styles.words}>
              {message}
            </Text>
          </View>
        )}
        <View style={styles.leave}>
          <Button label="Sair" onPress={onClose} />
        </View>
      </FullScreen>
    </View>
  );
}

const styles = StyleSheet.create({
  leave: { bottom: 24, position: 'absolute', right: 16, width: 96 },
  message: {
    alignItems: 'center',
    left: 24,
    pointerEvents: 'none',
    position: 'absolute',
    right: 24,
    top: 40,
  },
  // The place of a touch is counted from the view that receives it, and that has to be the stage.
  picture: { ...StyleSheet.absoluteFill, pointerEvents: 'none' },
  words: {
    backgroundColor: 'rgba(23, 25, 26, 0.8)',
    borderRadius: 10,
    color: '#FFFFFF',
    fontSize: 16,
    overflow: 'hidden',
    paddingHorizontal: 14,
    paddingVertical: 8,
    textAlign: 'center',
  },
});
