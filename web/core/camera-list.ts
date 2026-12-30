// Which cameras the reader offers, from the labels Android gives ("camera 0, facing back").
export interface Camera {
  readonly id: string;
  readonly label: string;
  readonly number: number;
  readonly front: boolean;
  readonly name: string;
}

/** For a label without a number: goes after the numbered ones. */
const UNNUMBERED = 99;

/**
 * Main back camera first: Android numbers it lowest, and it is the one that focuses up close.
 * `facingMode: environment` may open the ultra wide instead, which has fixed focus on the S20 FE.
 * Extra front entries are the same sensor with another crop, so only one stays.
 */
export function listCameras(devices: readonly Pick<MediaDeviceInfo, 'kind' | 'label' | 'deviceId'>[]): Camera[] {
  const found = devices
    .filter((device) => device.kind === 'videoinput' && device.label)
    .map((device) => ({
      id: device.deviceId,
      label: device.label,
      number: Number(/\d+/.exec(device.label)?.[0] ?? UNNUMBERED),
      front: /front/i.test(device.label),
    }))
    .sort((a, b) => a.number - b.number);
  const backs = found
    .filter((camera) => !camera.front)
    .map((camera, index) => ({ ...camera, name: index === 0 ? 'Principal' : `Traseira ${index + 1}` }));
  const front = found.find((camera) => camera.front);

  return front ? [...backs, { ...front, name: 'Frontal' }] : backs;
}
