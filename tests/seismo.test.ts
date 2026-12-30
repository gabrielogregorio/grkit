import assert from 'node:assert/strict';
import test from 'node:test';
import {
  RATE,
  SENSITIVITY,
  Seismograph,
  intensity,
  pack,
  syntheticQuake,
  toCsv,
  unpack,
  type QuakeRecord,
  type Shake,
} from '../web/core/seismo.ts';
import type { Axes } from '../web/core/types.ts';
import { random } from './support.ts';

/** About as large as the noise of a phone accelerometer. */
const NOISE = 0.02;

function run(shake: (time: number) => Axes, seconds: number, options: { readonly threshold?: number } = {}) {
  const events: QuakeRecord[] = [];
  const samples: Shake[] = [];
  const machine = new Seismograph({ ...options, onevent: (event) => events.push(event) });
  const chance = random(42);
  const noise = () => (chance() - 0.5) * NOISE;
  for (let i = 0; i < seconds * 104; i += 1) {
    const time = 1000 + i / 104;
    const extra = shake(time - 1000);
    samples.push(
      ...machine.add([0.3 + extra[0] + noise(), -0.2 + extra[1] + noise(), 9.79 + extra[2] + noise()], time),
    );
  }

  return { events, samples, machine };
}

test('a still phone, even tilted slowly, makes no event', () => {
  const { events, samples } = run((time) => [time * 0.005, 0, 0], 120, { threshold: SENSITIVITY.high });
  assert.equal(events.length, 0);
  assert.ok(Math.abs(samples.length - 116 * RATE) <= 3, `samples ${samples.length}`);
});

test('a quake becomes one event with the right size, time and rhythm', () => {
  const { events } = run((time) => syntheticQuake(3, time - 20), 70);
  assert.equal(events.length, 1);
  const [event] = events;
  assert.ok(event);
  assert.ok(event.time - 1000 > 21.5 && event.time - 1000 < 23, `start ${event.time - 1000}`);
  assert.ok(event.peak > 1.5 && event.peak < 4, `peak ${event.peak}`);
  assert.ok(event.duration > 12 && event.duration < 45, `duration ${event.duration}`);
  assert.ok(event.frequency > 1 && event.frequency < 5, `frequency ${event.frequency}`);
  assert.ok((event.samples[0]?.time ?? Infinity) < event.time - 2.5, 'keeps the seconds before');
});

test('a knock is short, a small one needs high sensitivity, and a machine left on is one event', () => {
  const knock =
    (size: number) =>
    (time: number): Axes => [
      0,
      0,
      time > 20 && time < 20.4 ? size * Math.sin(2 * Math.PI * 10 * time) * Math.exp(-(time - 20) * 8) : 0,
    ];
  const [strong] = run(knock(1), 40).events;
  assert.ok(strong && strong.duration < 3, `duration ${strong?.duration}`);
  assert.equal(run(knock(0.05), 40).events.length, 0);
  const { events, machine } = run((time) => [0, 0, time > 20 ? 0.5 * Math.sin(2 * Math.PI * 8 * time) : 0], 220);
  assert.equal(events.length, 1);
  assert.equal(machine.shaking, false);
});

test('intensity follows the published table', () => {
  assert.equal(intensity(0.01).roman, 'I');
  assert.equal(intensity(0.3).roman, 'IV');
  assert.equal(intensity(1.2).roman, 'VI');
  assert.equal(intensity(5).roman, 'VIII');
  assert.equal(intensity(20).roman, 'X');
});

test('records survive storage and export', () => {
  const samples: Shake[] = [
    { time: 5, value: [0.0123, -0.5, 1.25] },
    { time: 5.02, value: [0, 0, -0.001] },
  ];
  assert.deepEqual(unpack(pack(samples)), [
    { time: 0, value: [0.012, -0.5, 1.25] },
    { time: 0.02, value: [0, 0, -0.001] },
  ]);
  assert.equal(toCsv(samples, 0).split('\n')[1], '1970-01-01T00:00:05.000Z,0.00,0.0123,-0.5000,1.2500');
});
