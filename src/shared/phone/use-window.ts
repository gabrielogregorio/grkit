import { useEffect } from 'react';
import { nativePhone, type Orientation } from './native-phone';

interface Options {
  readonly orientation?: Orientation;
  /** Hides the bars of the system. */
  readonly immersive?: boolean;
  /** From 0 to 1. Null keeps the brightness of the phone. */
  readonly brightness?: number | null;
}

const USUAL = { orientation: 'portrait', immersive: false, brightness: null } as const;
/** A screen under another one keeps its request: the newest wins and, when it leaves, the older one returns. */
const requests: Required<Options>[] = [];

function apply(): void {
  const { orientation, immersive, brightness } = requests.at(-1) ?? USUAL;
  void nativePhone.window(orientation, immersive);
  void nativePhone.brightness(brightness ?? -1);
}

/** Changes the window while the component is on the screen. */
export function useWindow({ orientation = 'portrait', immersive = false, brightness = null }: Options): void {
  useEffect(() => {
    const request = { orientation, immersive, brightness };
    requests.push(request);
    apply();

    return () => {
      requests.splice(requests.indexOf(request), 1);
      apply();
    };
  }, [orientation, immersive, brightness]);
}
