import { useKeepAwake } from 'expo-keep-awake';
import { useEffect, useEffectEvent, type ReactNode } from 'react';
import { BackHandler, StyleSheet, View } from 'react-native';
import type { Orientation } from '@/shared/phone/native-phone';
import { useWindow } from '@/shared/phone/use-window';
import { HideHeader } from './hide-header';

interface Props {
  readonly color: string;
  readonly onClose: () => void;
  readonly orientation?: Orientation;
  readonly brightness?: number | null;
  readonly children?: ReactNode;
}

/**
 * Shown by a tool in place of its page. It is not a modal: that would be another window,
 * and the brightness and the hidden bars belong to the window of the app.
 */
export function FullScreen({ color, onClose, orientation = 'portrait', brightness = null, children }: Props) {
  useKeepAwake();
  useWindow({ orientation, immersive: true, brightness });
  const close = useEffectEvent(onClose);
  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      close();

      return true;
    });

    return () => subscription.remove();
  }, []);

  return (
    <View style={[styles.page, { backgroundColor: color }]}>
      <HideHeader />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({ page: { flex: 1 } });
