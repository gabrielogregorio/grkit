import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULTS, fromPlan, toPlan } from '../assets/js/core/tap-plan.js';

test('the page and the floating panel agree on every setting', () => {
  const plans = [
    { mode: 'sequence', delay: 0, interval: 250, jitter: 30, press: 60, cyclePause: 1500, maxCycles: 12, maxMillis: 0 },
    { mode: 'hold', delay: 2500, interval: 5000, jitter: 0, press: 3000, cyclePause: 0, maxCycles: 0, maxMillis: 90000 },
    { mode: 'single', delay: 3000, interval: 120000, jitter: 0, press: 40, cyclePause: 0, maxCycles: 0, maxMillis: 0 },
  ];
  for (const plan of plans) {
    assert.deepEqual(toPlan(fromPlan(plan, DEFAULTS)), plan);
  }
  assert.equal(fromPlan({}, DEFAULTS), DEFAULTS);
});

test('keeps what the plan does not carry', () => {
  const form = { ...DEFAULTS, interval: 1500, unit: 'ms', times: 7, press: { swipe: 900 } };
  const next = fromPlan({ ...toPlan(form), mode: 'hold', press: 2000 }, form);
  assert.equal(next.unit, 'ms');
  assert.equal(next.times, 7);
  assert.deepEqual(next.press, { swipe: 900, hold: 2000 });
});
