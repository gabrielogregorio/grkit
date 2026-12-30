const ENTER_LEVEL = 0.2;
const LEAVE_LEVEL = 0.35;

/** Whether the angle counts as level. Leaving takes more than entering, so it does not flicker. */
export function settle(angle: number, wasLevel: boolean): boolean {
  return Math.abs(angle) < (wasLevel ? LEAVE_LEVEL : ENTER_LEVEL);
}
