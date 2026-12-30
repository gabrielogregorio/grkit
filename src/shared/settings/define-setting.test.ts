import Storage from 'expo-sqlite/kv-store';
import * as z from 'zod';
import { defineSetting } from './define-setting';

const schema = z.enum(['a', 'b']).catch('a');

test('keeps what was written and tells who is listening', () => {
  const setting = defineSetting('test-write', schema);
  const listener = jest.fn();
  const stop = setting.subscribe(listener);
  setting.write('b');
  expect(setting.read()).toBe('b');
  expect(defineSetting('test-write', schema).read()).toBe('b');
  stop();
  setting.reset();
  expect(setting.read()).toBe('a');
  expect(listener).toHaveBeenCalledTimes(1);
});

test.each(['not json', '"unknown"', '{}'])('a broken value turns into the default: %s', (stored) => {
  Storage.setItemSync('grkit.test-broken', stored);
  expect(defineSetting('test-broken', schema).read()).toBe('a');
});
