import { useEffect, useEffectEvent } from 'react';
import { nativePhone } from './native-phone';

/** The volume buttons stop changing the volume and call this instead, while it is active. */
export function useVolumeKeys(onPress: (up: boolean) => void, active = true): void {
  const press = useEffectEvent(onPress);
  useEffect(() => {
    if (!active) {
      return undefined;
    }
    const subscription = nativePhone.addListener('volumeKey', ({ up }) => press(up));
    nativePhone.volumeKeys(true);

    return () => {
      nativePhone.volumeKeys(false);
      subscription.remove();
    };
  }, [active]);
}
