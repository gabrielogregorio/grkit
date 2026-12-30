import { count, reachedGoal } from './count';
import { fromForm, toForm } from './counter-form';
import { goalText } from './goal-text';

const COUNTER = { id: 1, name: 'Voltas', value: 8, step: 2, goal: 10 };

test('counts by its own step and tells the goal only once', () => {
  const reached = count(COUNTER, 1);
  expect(reached.value).toBe(10);
  expect(count(COUNTER, -1).value).toBe(6);
  expect(reachedGoal(COUNTER, reached)).toBe(true);
  expect(reachedGoal(reached, count(reached, 1))).toBe(false);
  expect(reachedGoal({ ...COUNTER, goal: 0 }, { ...reached, goal: 0 })).toBe(false);
});

test('the goal shows its percentage', () => {
  expect(goalText(COUNTER)).toBe('meta 10, 80%');
  expect(goalText({ ...COUNTER, goal: 0 })).toBeNull();
});

test('the form gives back the same counter and fixes what does not make sense', () => {
  expect(fromForm(toForm(COUNTER), 1)).toEqual(COUNTER);
  expect(fromForm({ name: ' ', value: '', step: '0', goal: '-5' }, 2)).toEqual({
    id: 2,
    name: 'Contador',
    value: 0,
    step: 1,
    goal: 0,
  });
  expect(fromForm({ name: 'A', value: 'x', step: '2.6', goal: '7' }, 3)).toMatchObject({ value: 0, step: 3, goal: 7 });
});
