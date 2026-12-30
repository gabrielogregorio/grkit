import type { Counter } from './settings';

export function count(counter: Counter, direction: 1 | -1): Counter {
  return { ...counter, value: counter.value + counter.step * direction };
}

export function reachedGoal(before: Counter, after: Counter): boolean {
  return after.goal > 0 && before.value < after.goal && after.value >= after.goal;
}
