import { near } from '@test/near';
import type { Axes } from '@/shared/math/types';
import { alertPace } from './alert-pace';
import { MetalMeter } from './metal-meter';
import { METAL_DEFAULTS } from './metal-options';

const turned = (total: number, angle: number): Axes => [total * Math.cos(angle), total * Math.sin(angle), 0];

function feed(meter: MetalMeter, from: number, seconds: number, reading: (time: number) => Axes): number {
  let highest = 0;
  for (let time = from; time < from + seconds; time += 0.02) {
    highest = Math.max(highest, meter.add(reading(time), time));
  }

  return highest;
}

test('turning the phone is not metal, but it is with the option off', () => {
  const steady = new MetalMeter(METAL_DEFAULTS);
  feed(steady, 0, 2, () => turned(46, 0));
  expect(feed(steady, 2, 6, (time) => turned(46, time))).toBeLessThan(0.01);
  const fine = new MetalMeter({ ...METAL_DEFAULTS, ignoreTurns: false, follow: false });
  feed(fine, 0, 2, () => turned(46, 0));
  expect(feed(fine, 2, 6, (time) => turned(46, time - 2))).toBeGreaterThan(80);
});

test('waits for the sensor to settle before taking the reference', () => {
  const meter = new MetalMeter(METAL_DEFAULTS);
  feed(meter, 0, 5, (time) => turned(Math.max(46, 237 - time * 60), 0));
  near(meter.base?.total ?? 0, 46, 1.5);
});

test('slow drift is absorbed and a nail still sounds', () => {
  const meter = new MetalMeter(METAL_DEFAULTS);
  feed(meter, 0, 2, () => turned(46, 0));
  expect(feed(meter, 2, 30, (time) => turned(46 + (time - 2) * 0.7, 0))).toBeLessThan(METAL_DEFAULTS.threshold);
  const base = meter.base?.total ?? 0;
  feed(meter, 32, 3, () => turned(base + 40, 0));
  expect(meter.change).toBeGreaterThan(METAL_DEFAULTS.threshold);
});

test('learning puts the limit above the variation of the place', () => {
  const meter = new MetalMeter(METAL_DEFAULTS);
  feed(meter, 0, 2, () => turned(46, 0));
  meter.startLesson();
  const wave = (time: number): Axes => turned(46 + 12 * Math.sin(time * 2), time);
  feed(meter, 2, 8, wave);
  const threshold = meter.endLesson() ?? 0;
  expect(threshold).toBeGreaterThanOrEqual(13);
  expect(threshold).toBeLessThanOrEqual(22);
  meter.setOptions({ ...METAL_DEFAULTS, threshold });
  expect(feed(meter, 10, 8, wave)).toBeLessThan(threshold + 1);
  meter.startLesson();
  expect(meter.endLesson()).toBeNull();
});

test('the alert speeds up as the metal gets closer', () => {
  expect(alertPace(0)).toEqual({ everyMs: 600, pitch: 400 });
  expect(alertPace(500)).toEqual({ everyMs: 90, pitch: 1000 });
});
