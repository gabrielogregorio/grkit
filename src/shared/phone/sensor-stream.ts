import type { Vector } from '@/shared/math/types';
import type { Sensor } from './answers';
import { nativePhone } from './native-phone';
import { phone } from './phone';

export const SENSOR = {
  accelerometer: 1,
  magnetic: 2,
  gyroscope: 4,
  light: 5,
  proximity: 8,
  linear: 10,
  rotation: 11,
  stepDetector: 18,
  stepCounter: 19,
  samsungColor: 65587,
} as const;

export type ReadingHandler = (values: Vector, seconds: number, accuracy: number) => void;

interface Subscription {
  hertz: number;
  accepted: boolean;
  readonly handlers: Set<ReadingHandler>;
}

const DRAIN_MS = 16;
const FASTEST_HERTZ = 1000;
const subscriptions = new Map<number, Subscription>();
let pump: ReturnType<typeof setInterval> | null = null;
let sensors: readonly Sensor[] | null = null;

export function allSensors(): readonly Sensor[] {
  sensors ??= phone.sensors();

  return sensors;
}

export function findSensor(type: number): Sensor | null {
  const matches = allSensors().filter((sensor) => sensor.type === type);

  return matches.find((sensor) => sensor.preferred) ?? matches[0] ?? null;
}

export function reloadSensors(): void {
  nativePhone.sensorReload();
  sensors = null;
  // The reload stopped everything; the open subscriptions start again.
  subscriptions.forEach((entry, index) => {
    entry.accepted = start(index, entry.hertz);
  });
}

const start = (index: number, hertz: number): boolean =>
  nativePhone.sensorStart(index, hertz >= FASTEST_HERTZ ? 0 : Math.round(1e6 / hertz));

function drain(): void {
  for (const event of nativePhone.sensorDrain().split('|').filter(Boolean)) {
    const [index = -1, accuracy = 0, micros = 0, ...values] = event.split(',').map(Number);
    [...(subscriptions.get(index)?.handlers ?? [])].forEach((handle) => handle(values, micros / 1e6, accuracy));
  }
}

/** Subscribes to one sensor. The fastest rate among the subscribers wins. */
export function subscribe(
  sensor: Sensor,
  hertz: number,
  onReading: ReadingHandler,
): { readonly accepted: boolean; readonly unsubscribe: () => void } {
  const entry: Subscription = subscriptions.get(sensor.index) ?? { hertz: 0, accepted: true, handlers: new Set() };
  const handler: ReadingHandler = (...reading) => onReading(...reading);
  entry.handlers.add(handler);
  subscriptions.set(sensor.index, entry);
  if (hertz > entry.hertz) {
    entry.hertz = hertz;
    entry.accepted = start(sensor.index, hertz);
  }
  pump ??= setInterval(drain, DRAIN_MS);

  return {
    accepted: entry.accepted,
    unsubscribe: () => {
      entry.handlers.delete(handler);
      if (entry.handlers.size === 0) {
        subscriptions.delete(sensor.index);
        nativePhone.sensorStop(sensor.index);
      }
      if (subscriptions.size === 0 && pump !== null) {
        clearInterval(pump);
        pump = null;
      }
    },
  };
}
