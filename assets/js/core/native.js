// The only module that talks to the Android bridge. In a desktop browser a simulator answers instead.
import { simulator } from './simulator.js';

export const isSimulated = !window.GRNative;
export const native = window.GRNative || simulator();

export let device = JSON.parse(native.info());
const eventHandlers = new Map();

window.__event = (name, payload) => {
  for (const handler of [...(eventHandlers.get(name) || [])]) {
    handler(payload);
  }
};

export function onNative(name, handler) {
  if (!eventHandlers.has(name)) {
    eventHandlers.set(name, new Set());
  }
  eventHandlers.get(name).add(handler);

  return () => eventHandlers.get(name).delete(handler);
}

const permissionLabels = {
  ACCESS_FINE_LOCATION: 'localização', RECORD_AUDIO: 'microfone', CAMERA: 'câmera',
  ACTIVITY_RECOGNITION: 'atividade física', POST_NOTIFICATIONS: 'notificações',
};

export function permissionLabel(name) {
  return permissionLabels[name] || name;
}

export function ensurePermission(name) {
  if (native.hasPermission(name)) {
    return Promise.resolve(true);
  }

  return new Promise((resolve) => {
    const off = onNative('permission', (payload) => {
      const [answered, granted] = payload.split(',');
      if (answered === name) {
        off();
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
  accelerometer: 1, magnetic: 2, gyroscope: 4, light: 5, pressure: 6, proximity: 8, gravity: 9, linear: 10,
  rotation: 11, humidity: 12, temperature: 13, stepDetector: 18, stepCounter: 19, samsungColor: 65587,
};

export function findSensor(type) {
  const matches = device.sensors.filter((sensor) => sensor.type === type);

  return matches.find((sensor) => sensor.preferred) || matches[0] || null;
}

const subscriptions = new Map();
let pumping = false;

function reloadSensors() {
  native.sensorReload();
  subscriptions.clear();
  device = JSON.parse(native.info());
}

function pump() {
  if (subscriptions.size === 0) {
    pumping = false;
    return;
  }
  for (const event of native.sensorDrain().split('|')) {
    if (event) {
      const [index, accuracy, micros, ...values] = event.split(',').map(Number);
      for (const subscriber of [...(subscriptions.get(index)?.subscribers || [])]) {
        subscriber.callback(values, micros / 1e6, accuracy);
      }
    }
  }
  requestAnimationFrame(pump);
}

/** Subscribes to one sensor. The fastest rate among the subscribers wins. Returns the unsubscribe function. */
export function subscribe(sensor, hertz, callback) {
  const entry = subscriptions.get(sensor.index) || { hertz: 0, subscribers: new Set() };
  const subscriber = { callback };
  entry.subscribers.add(subscriber);
  subscriptions.set(sensor.index, entry);
  if (hertz > entry.hertz) {
    entry.hertz = hertz;
    entry.accepted = native.sensorStart(sensor.index, hertz >= 1000 ? 0 : Math.round(1e6 / hertz));
  }
  if (!pumping) {
    pumping = true;
    requestAnimationFrame(pump);
  }
  const unsubscribe = () => {
    entry.subscribers.delete(subscriber);
    if (entry.subscribers.size === 0 && subscriptions.get(sensor.index) === entry) {
      subscriptions.delete(sensor.index);
      native.sensorStop(sensor.index);
    }
  };
  unsubscribe.accepted = entry.accepted;

  return unsubscribe;
}
