import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { LIGHT_COLUMNS, LIGHT_ROWS } from '@/shared/camera/light-cells';
import { useTheme } from '@/shared/theme/use-theme';

interface Props {
  /** Position in the grid of brightness. */
  readonly spot: number;
  readonly on: boolean;
  /** The picture of a front camera is shown mirrored. */
  readonly mirrored: boolean;
}

const SIZE = 44;
/** Height of an upright picture of the camera for each point of width. */
const PICTURE_RATIO = 4 / 3;

/** A ring over the lamp. The picture covers the box, so part of it is outside. */
export function LampMark({ spot, on, mirrored }: Props) {
  const { palette } = useTheme();
  const [box, setBox] = useState({ width: 0, height: 0 });
  const width = Math.max(box.width, box.height / PICTURE_RATIO);
  const across = ((spot % LIGHT_COLUMNS) + 0.5) / LIGHT_COLUMNS - 0.5;
  const down = (Math.floor(spot / LIGHT_COLUMNS) + 0.5) / LIGHT_ROWS - 0.5;

  return (
    <View
      pointerEvents="none"
      style={StyleSheet.absoluteFill}
      onLayout={({ nativeEvent }) => setBox(nativeEvent.layout)}
    >
      <View
        testID="lamp-mark"
        style={[
          styles.ring,
          {
            borderColor: on ? palette.accent : '#FFFFFF',
            left: box.width / 2 + (mirrored ? -across : across) * width - SIZE / 2,
            top: box.height / 2 + down * width * PICTURE_RATIO - SIZE / 2,
          },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  ring: { borderRadius: SIZE / 2, borderWidth: 3, height: SIZE, position: 'absolute', width: SIZE },
});
