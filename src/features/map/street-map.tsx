import { useState } from 'react';
import { Linking, PanResponder, Pressable, StyleSheet, Text, View, type GestureResponderEvent } from 'react-native';
import { Drawing } from '@/shared/drawing/drawing';
import type { Size } from '@/shared/drawing/pen';
import type { Coordinates, Point } from '@/shared/math/types';
import { useTheme } from '@/shared/theme/use-theme';
import { placeAt, zoomed, type Camera } from './camera';
import { drawMarks, type Mark } from './draw-marks';
import { dragged, isTap, type Grip } from './gesture';
import { TileLayer } from './tile-layer';

interface Props {
  readonly camera: Camera;
  readonly marks: readonly Mark[];
  readonly onMove: (camera: Camera) => void;
  readonly onTap: (place: Coordinates) => void;
  readonly onLocate: () => void;
}

const fingersOf = ({ nativeEvent }: GestureResponderEvent): Point[] =>
  nativeEvent.touches.map(({ locationX: x, locationY: y }) => ({ x, y }));

/** Street map to drag, pinch and tap. */
export function StreetMap({ camera, marks, onMove, onTap, onLocate }: Props) {
  const { palette } = useTheme();
  const [size, setSize] = useState<Size>({ width: 0, height: 0 });
  const [grip, setGrip] = useState<Grip | null>(null);
  const [dragging, setDragging] = useState(false);
  const [reached, setReached] = useState<boolean | null>(null);
  const middle = { x: size.width / 2, y: size.height / 2 };
  const pan = PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: (event) => {
      setGrip({ camera, fingers: fingersOf(event) });
      setDragging(false);
    },
    onPanResponderMove: (event) => {
      const fingers = fingersOf(event);
      const [finger] = fingers;
      if (!grip || !finger) {
        return;
      }
      if (fingers.length !== grip.fingers.length) {
        setGrip({ camera, fingers });
        setDragging(true);
      } else if (dragging || fingers.length > 1 || !isTap(grip, finger)) {
        setDragging(true);
        onMove(dragged(grip, fingers, size));
      }
    },
    onPanResponderRelease: ({ nativeEvent: { locationX: x, locationY: y } }) => {
      if (grip && !dragging && isTap(grip, { x, y })) {
        onTap(placeAt(camera, { x, y }, size));
      }
      setGrip(null);
    },
  });
  const control = (label: string, text: string, onPress: () => void) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={[styles.control, { backgroundColor: palette.panel, borderColor: palette.line }]}
    >
      <Text style={[styles.controlText, { color: palette.ink }]}>{text}</Text>
    </Pressable>
  );

  return (
    <View style={[styles.map, { backgroundColor: palette.well }]}>
      <View
        testID="street-map"
        style={StyleSheet.absoluteFill}
        onLayout={({ nativeEvent: { layout } }) => setSize({ width: layout.width, height: layout.height })}
        {...pan.panHandlers}
      >
        <TileLayer
          camera={camera}
          size={size}
          // One picture that loads is enough to know there is internet.
          onReach={(arrived) => setReached((before) => arrived || before === true)}
        />
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <Drawing
            label="Mapa de ruas"
            style={styles.marks}
            draw={(pen, area) => drawMarks(pen, area, camera, marks)}
          />
        </View>
      </View>
      {reached === false && (
        <Text style={[styles.offline, { backgroundColor: palette.panel, color: palette.ink }]}>
          O mapa não carregou. Confira a internet.
        </Text>
      )}
      <View style={styles.controls}>
        {control('Aproximar', '+', () => onMove(zoomed(camera, 1, middle, size)))}
        {control('Afastar', '−', () => onMove(zoomed(camera, -1, middle, size)))}
        {control('Onde estou', '◎', onLocate)}
      </View>
      <Text
        accessibilityRole="link"
        onPress={() => void Linking.openURL('https://www.openstreetmap.org/copyright')}
        style={styles.credit}
      >
        © colaboradores do OpenStreetMap
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  control: { alignItems: 'center', borderRadius: 10, borderWidth: 1, height: 48, justifyContent: 'center', width: 48 },
  controls: { gap: 8, position: 'absolute', right: 10, top: 10 },
  controlText: { fontSize: 24 },
  credit: {
    backgroundColor: 'rgba(255, 255, 255, 0.8)',
    bottom: 0,
    color: '#17191A',
    fontSize: 12,
    padding: 5,
    position: 'absolute',
    right: 0,
  },
  map: { borderRadius: 12, flex: 1, minHeight: 200, overflow: 'hidden' },
  marks: { flex: 1 },
  offline: { alignSelf: 'center', borderRadius: 8, padding: 10, position: 'absolute', top: 10 },
});
