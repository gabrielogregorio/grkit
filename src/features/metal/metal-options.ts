export const MIN_THRESHOLD = 3;
export const MAX_THRESHOLD = 150;

export interface MetalOptions {
  /** Change of the field that counts as metal, in µT. */
  readonly threshold: number;
  readonly ignoreTurns: boolean;
  readonly follow: boolean;
  readonly sound: boolean;
  readonly vibrate: boolean;
}

export const METAL_DEFAULTS: MetalOptions = {
  threshold: 15,
  ignoreTurns: true,
  follow: true,
  sound: true,
  vibrate: true,
};
