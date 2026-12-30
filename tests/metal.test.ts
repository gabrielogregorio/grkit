import assert from 'node:assert/strict';
import test from 'node:test';
import { METAL_DEFAULTS, MetalMeter } from '../web/core/metal-meter.ts';
import type { Axes } from '../web/core/types.ts';
import { near } from './support.ts';

const turned = (total: number, angle: number): Axes => [total * Math.cos(angle), total * Math.sin(angle), 0];

function feed(meter: MetalMeter, from: number, seconds: number, reading: (time: number) => Axes) {
  let highest = 0;
  for (let time = from; time < from + seconds; time += 0.02) {
    highest = Math.max(highest, meter.add(reading(time), time));
  }

  return highest;
}

test('turning the phone is not metal, but it is with the option off', () => {
  const steady = new MetalMeter(METAL_DEFAULTS);
  feed(steady, 0, 2, () => turned(46, 0));
  assert.ok(feed(steady, 2, 6, (time) => turned(46, time)) < 0.01);
  const fine = new MetalMeter({ ...METAL_DEFAULTS, ignoreTurns: false, follow: false });
  feed(fine, 0, 2, () => turned(46, 0));
  assert.ok(feed(fine, 2, 6, (time) => turned(46, time - 2)) > 80);
});

test('waits for the sensor to settle before taking the reference', () => {
  const meter = new MetalMeter(METAL_DEFAULTS);
  feed(meter, 0, 5, (time) => turned(Math.max(46, 237 - time * 60), 0));
  near(meter.base?.total ?? 0, 46, 1.5, 'reference');
});

test('slow drift is absorbed and a nail still sounds', () => {
  const meter = new MetalMeter(METAL_DEFAULTS);
  feed(meter, 0, 2, () => turned(46, 0));
  assert.ok(feed(meter, 2, 30, (time) => turned(46 + (time - 2) * 0.7, 0)) < METAL_DEFAULTS.threshold);
  const base = meter.base?.total ?? 0;
  feed(meter, 32, 3, () => turned(base + 40, 0));
  assert.ok(meter.change > METAL_DEFAULTS.threshold);
});

test('learning puts the limit above the variation of the place', () => {
  const options = { ...METAL_DEFAULTS };
  const meter = new MetalMeter(options);
  feed(meter, 0, 2, () => turned(46, 0));
  meter.startLesson();
  const wave = (time: number) => turned(46 + 12 * Math.sin(time * 2), time);
  feed(meter, 2, 8, wave);
  const threshold = meter.endLesson() ?? 0;
  assert.ok(threshold >= 13 && threshold <= 22, `threshold ${threshold}`);
  options.threshold = threshold;
  assert.ok(feed(meter, 10, 8, wave) < threshold + 1);
  meter.startLesson();
  assert.equal(meter.endLesson(), null);
});
