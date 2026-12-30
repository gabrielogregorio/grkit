export interface CameraId {
  readonly id: string;
  readonly front: boolean;
}
export interface NamedCamera extends CameraId {
  readonly name: string;
}

const numberOf = ({ id }: CameraId): number => Number(id) || 0;

/**
 * Main back camera first: Android numbers it lowest, and it is the one that focuses up close.
 * Extra front entries are the same sensor with another crop, so only one stays.
 */
export function nameCameras(found: readonly CameraId[]): NamedCamera[] {
  const sorted = [...found].sort((a, b) => numberOf(a) - numberOf(b));
  const backs = sorted
    .filter(({ front }) => !front)
    .map((camera, index) => ({ ...camera, name: index === 0 ? 'Principal' : `Traseira ${index + 1}` }));
  const front = sorted.find((camera) => camera.front);

  return front ? [...backs, { ...front, name: 'Frontal' }] : backs;
}
