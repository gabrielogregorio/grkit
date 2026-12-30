import { DEGREES, normalizeDegrees } from '@/shared/math/angles';
import { Smoother } from '@/shared/math/smoother';

/** Smooths the direction as a point on a circle, so 359 and 1 do not average to 180. */
export class HeadingSmoother {
  private readonly direction = new Smoother(0.12);

  add(heading: number, seconds: number): number {
    const radians = heading / DEGREES;
    const [sine = 0, cosine = 1] = this.direction.add([Math.sin(radians), Math.cos(radians)], seconds);

    return normalizeDegrees(Math.atan2(sine, cosine) * DEGREES);
  }
}
