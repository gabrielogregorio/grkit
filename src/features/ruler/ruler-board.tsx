import { useState } from 'react';
import { PanResponder, StyleSheet, View } from 'react-native';
import { Drawing } from '@/shared/drawing/drawing';
import type { Size } from '@/shared/drawing/pen';
import { clamp } from '@/shared/math/angles';
import type { Point } from '@/shared/math/types';
import { useTheme } from '@/shared/theme/use-theme';
import { drawAngle } from './draw-angle';
import { drawArea } from './draw-area';
import { drawLength } from './draw-length';
import { grabbedHandle, startingHandles, withHandle, type Handles } from './handles';
import type { RulerMode } from './settings';

interface Props {
  readonly mode: RulerMode;
  /** Points of the layout in one millimeter. */
  readonly unit: number;
}

/** The measuring surface. It is mounted again for each mode, with its own handles. */
export function RulerBoard({ mode, unit }: Props) {
  const { palette } = useTheme();
  const [size, setSize] = useState<Size>({ width: 0, height: 0 });
  const [moved, setMoved] = useState<Handles | null>(null);
  const [grabbed, setGrabbed] = useState<{ readonly position: number; readonly slack: Point } | null>(null);
  const handles = moved ?? startingHandles(mode, size, unit);
  const pan = PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: ({ nativeEvent: { locationX: x, locationY: y } }) => {
      const position = grabbedHandle(mode, handles, { x, y });
      const handle = position === null ? undefined : handles[position];
      // The finger rarely lands on the middle of the handle; the handle must not jump to it.
      setGrabbed(position === null || !handle ? null : { position, slack: { x: handle.x - x, y: handle.y - y } });
    },
    onPanResponderMove: ({ nativeEvent: { locationX: x, locationY: y } }) => {
      if (grabbed) {
        const place = {
          x: clamp(x + grabbed.slack.x, 0, size.width),
          y: clamp(y + grabbed.slack.y, 0, size.height),
        };
        setMoved(withHandle(handles, grabbed.position, place));
      }
    },
    onPanResponderRelease: () => setGrabbed(null),
  });

  return (
    <View
      testID="ruler-board"
      style={styles.board}
      onLayout={({ nativeEvent: { layout } }) => setSize({ width: layout.width, height: layout.height })}
      {...pan.panHandlers}
    >
      <Drawing
        label="Régua na tela"
        style={styles.surface}
        draw={(pen, area) => {
          if (mode === 'length') {
            drawLength(pen, area, handles, unit, palette);
          } else if (mode === 'area') {
            drawArea(pen, handles, unit, palette);
          } else {
            drawAngle(pen, handles, palette);
          }
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  board: { flex: 1 },
  // The place of a touch is counted from the view that receives it, and that has to be the board.
  surface: { flex: 1, pointerEvents: 'none' },
});
