import { DEGREES, clamp, normalizeDegrees } from '@/shared/math/angles';

export interface Rotation {
  readonly alpha: number;
  readonly beta: number;
  readonly gamma: number;
}

/**
 * Heading and tilt from the rotation of the phone, in radians: Rz(alpha) Rx(beta) Ry(gamma) over east, north and up.
 * The device "up" edge and the direction the back camera looks at are added together: flat on a table the edge
 * dominates, held upright the camera does, and in between both point the same way.
 */
export function headingOf({ alpha, beta, gamma }: Rotation): { readonly heading: number; readonly tilt: number } {
  const lean = Math.sin(beta) * Math.cos(gamma);
  const edgeEast = -Math.sin(alpha) * Math.cos(beta);
  const edgeNorth = Math.cos(alpha) * Math.cos(beta);
  const screenEast = Math.cos(alpha) * Math.sin(gamma) + Math.sin(alpha) * lean;
  const screenNorth = Math.sin(alpha) * Math.sin(gamma) - Math.cos(alpha) * lean;
  const screenUp = Math.cos(beta) * Math.cos(gamma);

  return {
    heading: normalizeDegrees(Math.atan2(edgeEast - screenEast, edgeNorth - screenNorth) * DEGREES),
    tilt: Math.acos(clamp(screenUp, -1, 1)) * DEGREES,
  };
}
