import { useEffect, useState } from 'react';
import { askPermission } from '@/shared/phone/permission';
import type { Setting } from '@/shared/settings/define-setting';
import { useSetting } from '@/shared/settings/use-setting';
import { nameCameras, type NamedCamera } from './name-cameras';
import type { CameraReady } from './native-camera';

export interface CameraChoice {
  /** Null while the person has not answered. */
  readonly allowed: boolean | null;
  readonly cameraId: string;
  /** Null while the camera is opening. */
  readonly ready: CameraReady | null;
  readonly current: NamedCamera | null;
  readonly several: boolean;
  readonly opened: (ready: CameraReady) => void;
  readonly next: () => void;
}

/** Asks for the camera and remembers which one the person chose. */
export function useCamera(setting: Setting<string>): CameraChoice {
  const [cameraId, choose] = useSetting(setting);
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [ready, setReady] = useState<CameraReady | null>(null);
  useEffect(() => {
    let open = true;
    void askPermission('camera').then((given) => {
      if (open) {
        setAllowed(given);
      }
    });

    return () => {
      open = false;
    };
  }, []);
  const cameras = nameCameras(ready?.cameras ?? []);
  const position = cameras.findIndex(({ id }) => id === ready?.id);

  return {
    allowed,
    cameraId,
    ready,
    current: cameras[position] ?? null,
    several: cameras.length > 1,
    opened: setReady,
    next: () => {
      const following = cameras[(position + 1) % cameras.length];
      if (following) {
        setReady(null);
        choose(following.id);
      }
    },
  };
}
