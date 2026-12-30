import * as z from 'zod';

export const MINUTE = 60000;

export const Timer = z.object({
  id: z.number(),
  label: z.string(),
  duration: z.number(),
  /** Moment in milliseconds. */
  endsAt: z.number(),
  /** Milliseconds left while paused. */
  remaining: z.number().nullable().catch(null),
});
export type Timer = z.infer<typeof Timer>;

export function leftOf({ remaining, endsAt }: Timer, now: number): number {
  return remaining ?? endsAt - now;
}

function restarted(timer: Timer, milliseconds: number, now: number): Timer {
  return { ...timer, endsAt: now + milliseconds, remaining: null };
}

export function repeated(timer: Timer, now: number): Timer {
  return restarted(timer, timer.duration, now);
}

export function pausedOrResumed(timer: Timer, now: number): Timer {
  return timer.remaining === null
    ? { ...timer, remaining: leftOf(timer, now) }
    : restarted(timer, timer.remaining, now);
}

export function withOneMoreMinute(timer: Timer): Timer {
  return timer.remaining === null
    ? { ...timer, endsAt: timer.endsAt + MINUTE }
    : { ...timer, remaining: timer.remaining + MINUTE };
}

export function nextId(timers: readonly Timer[]): number {
  return Math.max(0, ...timers.map(({ id }) => id)) + 1;
}
