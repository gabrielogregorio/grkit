import { act } from '@testing-library/react-native';

/** Lets the clock run, with the timers and the screen updates it brings. Needs `jest.useFakeTimers()`. */
export async function advance(milliseconds: number): Promise<void> {
  await act(() => jest.advanceTimersByTimeAsync(milliseconds));
}
