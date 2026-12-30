// The only module that talks to the Android bridge. In a desktop browser a simulator answers instead.
import {
  Battery,
  Device,
  GpsState,
  MagneticModel,
  NightState,
  StoredTapPlan,
  TapState,
  Trips,
  readAnswer,
  type Sensor,
  type TapPlan,
  type Trip,
} from './answers.ts';
import { simulator } from './simulator.ts';
import type { Bridge, Coordinates } from './types.ts';

export const isSimulated = !window.GRNative;
export const native: Bridge = window.GRNative ?? simulator();

/** The bridge answers that carry structure, already checked. */
export const phone = {
  gpsState: (withSatellites = false): GpsState => readAnswer(GpsState, native.gpsState(withSatellites)),
  trips: (): Trip[] => readAnswer(Trips, native.tripList()),
  battery: (): Battery => readAnswer(Battery, native.battery()),
  tapState: (): TapState => readAnswer(TapState, native.tapState()),
  tapPlan: (): TapPlan | null => readAnswer(StoredTapPlan, native.tapPlan()),
  nightState: (): NightState => readAnswer(NightState, native.nightState()),
  magneticModel: (place: Coordinates & { altitude: number }): MagneticModel =>
    readAnswer(MagneticModel, native.magneticModel(place.latitude, place.longitude, place.altitude)),
};

export let device: Device = readAnswer(Device, native.info());

type EventHandler = (payload: string) => void;
const eventHandlers = new Map<string, Set<EventHandler>>();

window.__event = (name, payload) => {
  [...(eventHandlers.get(name) ?? [])].forEach((handler) => handler(payload));
};

export function onNative(name: string, handler: EventHandler): () => void {
  const handlers = eventHandlers.get(name) ?? new Set();
  eventHandlers.set(name, handlers);
  handlers.add(handler);

  return () => {
    handlers.delete(handler);
  };
}

export type Permission =
  'ACCESS_FINE_LOCATION' | 'RECORD_AUDIO' | 'CAMERA' | 'ACTIVITY_RECOGNITION' | 'POST_NOTIFICATIONS';

export function ensurePermission(name: Permission): Promise<boolean> {
  if (native.hasPermission(name)) {
    return Promise.resolve(true);
  }

  return new Promise((resolve) => {
    const off = onNative('permission', (payload) => {
      const [answered, granted] = payload.split(',');
      if (answered === name) {
        off();
        // Android hides the step sensors from the list until this permission is given.
        if (name === 'ACTIVITY_RECOGNITION' && granted === 'true') {
          reloadSensors();
        }
        resolve(granted === 'true');
      }
    });
    native.requestPermission(name);
  });
}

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

export function findSensor(type: number): Sensor | null {
  const matches = device.sensors.filter((sensor) => sensor.type === type);

  return matches.find((sensor) => sensor.preferred) ?? matches[0] ?? null;
}

export type ReadingHandler = (values: number[], seconds: number, accuracy: number) => void;
interface Subscription {
  hertz: number;
  accepted: boolean;
  readonly handlers: Set<{ readonly handle: ReadingHandler }>;
}

const FASTEST_HERTZ = 1000;
const subscriptions = new Map<number, Subscription>();
let pumping = false;

function reloadSensors(): void {
  native.sensorReload();
  subscriptions.clear();
  device = readAnswer(Device, native.info());
}

function pump(): void {
  if (subscriptions.size === 0) {
    pumping = false;

    return;
  }
  for (const event of native.sensorDrain().split('|').filter(Boolean)) {
    const [index = -1, accuracy = 0, micros = 0, ...values] = event.split(',').map(Number);
    [...(subscriptions.get(index)?.handlers ?? [])].forEach(({ handle }) => handle(values, micros / 1e6, accuracy));
  }
  requestAnimationFrame(pump);
}

/** Subscribes to one sensor. The fastest rate among the subscribers wins. */
export function subscribe(
  sensor: Sensor,
  hertz: number,
  handle: ReadingHandler,
): { readonly accepted: boolean; readonly unsubscribe: () => void } {
  const entry: Subscription = subscriptions.get(sensor.index) ?? { hertz: 0, accepted: true, handlers: new Set() };
  const subscriber = { handle };
  entry.handlers.add(subscriber);
  subscriptions.set(sensor.index, entry);
  if (hertz > entry.hertz) {
    entry.hertz = hertz;
    entry.accepted = native.sensorStart(sensor.index, hertz >= FASTEST_HERTZ ? 0 : Math.round(1e6 / hertz));
  }
  if (!pumping) {
    pumping = true;
    requestAnimationFrame(pump);
  }

  return {
    accepted: entry.accepted,
    unsubscribe: () => {
      entry.handlers.delete(subscriber);
      if (entry.handlers.size === 0 && subscriptions.get(sensor.index) === entry) {
        subscriptions.delete(sensor.index);
        native.sensorStop(sensor.index);
      }
    },
  };
}
