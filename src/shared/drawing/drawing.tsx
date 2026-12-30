import { Canvas, Picture, Skia, createPicture } from '@shopify/react-native-skia';
import { useState } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import type { Pen, Size } from './pen';
import { createSkiaPen } from './skia-pen';

interface Props {
  readonly draw: (pen: Pen, size: Size) => void;
  /** What a screen reader says in place of the picture. */
  readonly label: string;
  readonly style: StyleProp<ViewStyle>;
}

export function Drawing({ draw, label, style }: Props) {
  const [size, setSize] = useState<Size>({ width: 0, height: 0 });
  const picture = createPicture(
    (canvas) => size.width > 0 && draw(createSkiaPen(canvas), size),
    Skia.XYWHRect(0, 0, size.width, size.height),
  );

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={label}
      style={style}
      onLayout={({ nativeEvent: { layout } }) => setSize({ width: layout.width, height: layout.height })}
    >
      <Canvas style={size}>
        <Picture picture={picture} />
      </Canvas>
    </View>
  );
}
