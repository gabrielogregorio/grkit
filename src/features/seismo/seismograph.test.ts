import { near } from '@test/near';
import type { Axes } from '@/shared/math/types';
import { intensity } from './intensity';
import { pack, samplesCsv, unpack } from './samples-text';
import { SENSITIVITY, Seismograph, type QuakeRecord } from './seismograph';
import { RATE, type Shake } from './shake';
import { syntheticQuake } from './synthetic-quake';

/** About as large as the noise of a phone accelerometer. */
const NOISE = 0.02;

function run(shake: (time: number) => Axes, seconds: number, threshold = SENSITIVITY.medium) {
  const events: QuakeRecord[] = [];
  const samples: Shake[] = [];
  const machine = new Seismograph({ onRecord: (event) => events.push(event) });
  machine.threshold = threshold;
  let seed = 42;
  const noise = (): number => {
    seed = (seed * 16807) % 2147483647;

    return (seed / 2147483647 - 0.5) * NOISE;
  };
  for (let i = 0; i < seconds * 104; i += 1) {
    const time = i / 104;
    const [x, y, z] = shake(time);
    samples.push(...machine.add([0.3 + x + noise(), -0.2 + y + noise(), 9.79 + z + noise()], 1000 + time));
  }

  return { events, samples, machine };
}

const knock =
  (size: number) =>
  (time: number): Axes => [
    0,
    0,
    time > 20 && time < 20.4 ? size * Math.sin(2 * Math.PI * 10 * time) * Math.exp(-(time - 20) * 8) : 0,
  ];

test('a still phone, even tilted slowly, makes no event', () => {
  const { events, samples } = run((time) => [time * 0.005, 0, 0], 120, SENSITIVITY.high);
  expect(events).toHaveLength(0);
  near(samples.length, 116 * RATE, 3);
});

test('a quake becomes one event with the right size, time and rhythm', () => {
  const { events } = run((time) => syntheticQuake(3, time - 20), 70);
  expect(events).toHaveLength(1);
  const [event] = events;
  near((event?.time ?? 0) - 1000, 22.25, 0.75);
  near(event?.peak ?? 0, 2.75, 1.25);
  near(event?.duration ?? 0, 28, 17);
  near(event?.frequency ?? 0, 3, 2);
  expect(event?.samples[0]?.time).toBeLessThan((event?.time ?? 0) - 2.5);
});

test('a knock is short, a small one needs high sensitivity, and a machine left on is one event', () => {
  expect(run(knock(1), 40).events[0]?.duration).toBeLessThan(3);
  expect(run(knock(0.05), 40).events).toHaveLength(0);
  const { events, machine } = run((time) => [0, 0, time > 20 ? 0.5 * Math.sin(2 * Math.PI * 8 * time) : 0], 220);
  expect(events).toHaveLength(1);
  expect(machine.shaking).toBe(false);
});

test('a hole in the readings starts over', () => {
  const machine = new Seismograph();
  for (let time = 0; time < 6; time += 0.01) {
    machine.add([0, 0, 9.8], time);
  }
  expect(machine.ready).toBe(true);
  machine.add([0, 0, 9.8], 60);
  expect(machine.ready).toBe(false);
});

test('intensity follows the published table', () => {
  expect([0.01, 0.3, 1.2, 5, 20].map((peak) => intensity(peak).roman)).toEqual(['I', 'IV', 'VI', 'VIII', 'X']);
});

test('records survive storage and export', () => {
  const samples: Shake[] = [
    { time: 5, value: [0.0123, -0.5, 1.25] },
    { time: 5.02, value: [0, 0, -0.001] },
  ];
  expect(unpack(pack(samples))).toEqual([
    { time: 0, value: [0.012, -0.5, 1.25] },
    { time: 0.02, value: [0, 0, -0.001] },
  ]);
  expect(unpack('')).toEqual([]);
  expect(samplesCsv(samples, 0).split('\n')[1]).toBe('1970-01-01T00:00:05.000Z,0.00,0.0123,-0.5000,1.2500');
});
