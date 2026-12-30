import { useEffect, useEffectEvent } from 'react';
import { nativePhone } from '@/shared/phone/native-phone';
import { alertPace } from './alert-pace';
import type { MetalOptions } from './metal-options';

/** Beeps and shakes while there is metal. `above` is how far over the limit, null when it is not. */
export function useMetalAlert(above: number | null, { sound, vibrate }: MetalOptions): void {
  const active = above !== null;
  const signal = useEffectEvent((): number => {
    const { everyMs, pitch } = alertPace(above ?? 0);
    if (vibrate) {
      nativePhone.vibrate(25, 200);
    }
    if (sound) {
      nativePhone.playTone(pitch, pitch, 50, 'both', false);
    }

    return everyMs;
  });
  useEffect(() => {
    if (!active) {
      return undefined;
    }
    let timer: ReturnType<typeof setTimeout>;
    const repeat = (): void => {
      timer = setTimeout(repeat, signal());
    };
    repeat();

    return () => clearTimeout(timer);
  }, [active]);
}
