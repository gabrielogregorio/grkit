import { useState } from 'react';
import { lastPlaceSetting, type Place } from '@/shared/location/last-place';
import type { Coordinates } from '@/shared/math/types';
import { toast } from '@/shared/ui/toast';
import { lookAt, type Camera } from './camera';
import { pinAt } from './place';

const BRAZIL = lookAt({ latitude: -15, longitude: -53 }, 3);
const SAVED_ZOOM = 13;
const ARRIVAL_ZOOM: Readonly<Record<Place['source'], number>> = { gps: 16, network: 14, map: SAVED_ZOOM };

/** The camera and the pin. The camera follows the person until someone moves the map. */
export function useMap(me: Place | null) {
  const [saved] = useState(() => lastPlaceSetting.read());
  const [pin, setPin] = useState(saved?.source === 'map' ? saved : null);
  /** Null while it follows the person. */
  const [held, setHeld] = useState<Camera | null>(saved && lookAt(saved, SAVED_ZOOM));
  const camera = held ?? (me ? lookAt(me, ARRIVAL_ZOOM[me.source]) : BRAZIL);

  return {
    camera,
    pin,
    setCamera: setHeld,
    dropPin: (place: Coordinates): void => {
      // The map must not slide away under the new pin.
      setHeld(camera);
      setPin(pinAt(place));
    },
    clearPin: () => setPin(null),
    goTo: (place: Coordinates, zoom: number): void => {
      setPin(pinAt(place));
      setHeld(lookAt(place, zoom));
    },
    followMe: () => {
      setHeld(null);
      if (!me) {
        toast('Ainda sem posição. Veja o status acima.');
      }
    },
  };
}
