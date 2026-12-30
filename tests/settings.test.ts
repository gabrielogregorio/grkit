import assert from 'node:assert/strict';
import test from 'node:test';
import { GpsState, readAnswer } from '../web/core/answers.ts';
import { SETTINGS, preferences } from '../web/core/settings.ts';

const stored = new Map<string, string>();
Object.defineProperty(globalThis, 'localStorage', {
  value: {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => stored.set(key, value),
  },
});

test('every setting has a default, also when the stored value is of another kind', () => {
  for (const [key, schema] of Object.entries(SETTINGS)) {
    assert.doesNotThrow(() => schema.parse(undefined), key);
    assert.doesNotThrow(() => schema.parse(Symbol('broken')), key);
  }
});

test('one broken field does not lose the others, nor one broken record the list', () => {
  stored.set('grkit.metal', JSON.stringify({ threshold: 22, sound: 'yes' }));
  assert.deepEqual(preferences.get('metal'), { ...preferences.standard('metal'), threshold: 22 });
  const timer = { id: 1, label: 'Chá', duration: 1000, endsAt: 5, remaining: null };
  stored.set('grkit.timers', JSON.stringify([{ id: 'x' }, timer]));
  assert.deepEqual(preferences.get('timers'), [timer]);
  stored.set('grkit.theme', '{broken');
  assert.equal(preferences.get('theme'), 'auto');
});

test('what the GPS leaves out becomes null, and a bad satellite is dropped', () => {
  const state = readAnswer(
    GpsState,
    '{"permission":true,"enabled":true,"satellites":[[5,1,40,30,90,1],["x"]],"satellitesVisible":2}',
  );
  assert.equal(state.fix, null);
  assert.equal(state.trip, null);
  assert.equal(state.sprint.best100, null);
  assert.deepEqual(
    state.satellites.map(({ id, used }) => ({ id, used })),
    [{ id: 5, used: true }],
  );
});
