// Which cameras the reader offers, from the labels Android gives ("camera 0, facing back").
export interface Camera {
  readonly id: string;
  /** Empty in WebView 91, which hides the names even after the permission. */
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
  const inputs = devices.filter((device) => device.kind === 'videoinput' && device.deviceId);
  if (!inputs.some((device) => device.label)) {
    return inputs.map(({ deviceId }, index) => ({
      id: deviceId,
      label: '',
      number: index,
      front: false,
      name: String(index + 1),
    }));
  }
  const found = inputs
    .filter((device) => device.label)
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

/** What is saved to open the same camera next time. */
export function cameraKey(camera: Pick<Camera, 'id' | 'label'>): string {
  return camera.label || camera.id;
}
