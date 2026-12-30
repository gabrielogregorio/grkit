import { useEffect, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import type { Size } from '@/shared/drawing/pen';
import { tileLevel, visibleTiles, type Camera } from './camera';

interface Props {
  readonly camera: Camera;
  readonly size: Size;
  readonly onReach: (reached: boolean) => void;
}

// OpenStreetMap asks each app to say who it is. Android keeps the pictures, so what was seen works offline.
const HEADERS = { 'User-Agent': 'GRKit (Android app com.grkit.app)' };
/** A coarser picture stays under the fine ones while they load. */
const COARSER = 3;
const RETRY_MS = 6000;

export function TileLayer({ camera, size, onReach }: Props) {
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!failed) {
      return undefined;
    }
    const timer = setTimeout(() => {
      setFailed(false);
      setAttempt((count) => count + 1);
    }, RETRY_MS);

    return () => clearTimeout(timer);
  }, [failed]);
  const level = tileLevel(camera);
  const tiles = [...visibleTiles(camera, size, Math.max(0, level - COARSER)), ...visibleTiles(camera, size, level)];

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {size.width > 0 &&
        tiles.map(({ key, url, left, top, size: side }) => (
          <Image
            key={`${attempt}/${key}`}
            testID="map-tile"
            fadeDuration={0}
            source={{ uri: url, headers: HEADERS }}
            onLoad={() => onReach(true)}
            onError={() => {
              setFailed(true);
              onReach(false);
            }}
            style={[styles.tile, { height: side + 0.5, left, top, width: side + 0.5 }]}
          />
        ))}
    </View>
  );
}

const styles = StyleSheet.create({ tile: { position: 'absolute' } });
