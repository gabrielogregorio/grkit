import type { StepSession } from './settings';

/** The chip counter restarts at zero with the phone, which would make the session negative. */
export function sessionAt(session: StepSession | null, count: number, now: number): StepSession {
  if (session && !session.pending && session.start <= count) {
    return session;
  }

  return { start: count, at: session?.pending ? session.at : now, pending: false };
}
