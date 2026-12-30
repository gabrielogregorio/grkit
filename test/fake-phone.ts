import type * as NativePhoneModule from '@/shared/phone/native-phone';

type Phone = typeof NativePhoneModule.nativePhone;
type Answers = Record<'device' | 'battery' | 'gps' | 'trips' | 'tapState' | 'tapPlan' | 'nightState', object>;

const TYPES = { accelerometer: 1, magnetic: 2, gyroscope: 4, light: 5, proximity: 8, linear: 10 };
const STEPS = { detector: 18, counter: 19 };

const sensorOf = (type: number, index: number) => ({
  index,
  type,
  name: `Sensor ${type}`,
  vendor: 'Teste',
  stringType: `android.sensor.${type}`,
  range: 100,
  resolution: 0.01,
  power: 0.1,
  minDelay: 2500,
  mode: 0,
  wakeUp: false,
  preferred: true,
});

const DEVICE = {
  manufacturer: 'marca',
  model: 'Modelo 1',
  board: 'placa',
  android: '16',
  sdk: 36,
  patch: '2026-12-01',
  build: 'BUILD.1',
  abi: 'arm64-v8a',
  cores: 8,
  memoryTotal: 8e9,
  memoryFree: 3e9,
  storageTotal: 128e9,
  storageFree: 40e9,
  widthPixels: 1080,
  heightPixels: 2400,
  density: 2.5,
  xdpi: 400,
  ydpi: 400,
  refreshRate: 120,
  modes: ['1080x2400 @ 120 Hz'],
  hdr: true,
  features: { 'android.hardware.nfc': true, 'android.hardware.consumerir': false },
};
const START: Answers = {
  device: DEVICE,
  battery: { level: 80, temperature: 30, voltage: 4, plugged: 0, status: 3, health: 2, current: -300000, charge: 3e6 },
  gps: { permission: true, enabled: true },
  trips: [],
  tapState: { enabled: false, shown: false, edits: 0 },
  tapPlan: {},
  nightState: { allowed: false, enabled: false, strength: 0, blueCut: 0.4 },
};

let answers: Answers = START;
let sensors = [...Object.values(TYPES), ...Object.values(STEPS)].map(sensorOf);
let queue = '';
let microphone = '';
const listeners = new Set<(event: { readonly up: boolean }) => void>();

/** Stands in for `modules/phone`: tests set what it answers and look at what was asked. */
export const nativePhone = {
  device: jest.fn(() => JSON.stringify(answers.device)),
  battery: jest.fn(() => JSON.stringify(answers.battery)),
  sensorList: jest.fn(() => JSON.stringify(sensors)),
  sensorReload: jest.fn(),
  sensorStart: jest.fn(() => true),
  sensorStop: jest.fn(),
  sensorDrain: jest.fn(() => {
    const events = queue;
    queue = '';

    return events;
  }),
  magneticModel: jest.fn(() => '[-21,-38,23]'),
  gpsWanted: jest.fn(),
  gpsState: jest.fn(() => JSON.stringify(answers.gps)),
  gpsLimit: jest.fn(),
  tripStart: jest.fn(() => true),
  tripPause: jest.fn(),
  tripStop: jest.fn(() => ''),
  tripList: jest.fn(() => JSON.stringify(answers.trips)),
  tripPoints: jest.fn(() => ''),
  tripDelete: jest.fn(() => true),
  tripExport: jest.fn(() => Promise.resolve(true)),
  findPlaces: jest.fn(() => Promise.resolve('[]')),
  vibrate: jest.fn(),
  torch: jest.fn(() => true),
  playTone: jest.fn(),
  stopTone: jest.fn(),
  micStart: jest.fn(() => 'unprocessed'),
  micRead: jest.fn(() => microphone),
  micStop: jest.fn(),
  biometric: jest.fn(() => Promise.resolve('ok')),
  volumeKeys: jest.fn(),
  timerSet: jest.fn(() => true),
  timerCancel: jest.fn(),
  tapState: jest.fn(() => JSON.stringify(answers.tapState)),
  tapPlan: jest.fn(() => JSON.stringify(answers.tapPlan)),
  tapConfigure: jest.fn((_plan: string) => Promise.resolve()),
  tapShow: jest.fn(() => Promise.resolve()),
  nightState: jest.fn(() => JSON.stringify(answers.nightState)),
  nightConfigure: jest.fn((_plan: string) => Promise.resolve()),
  nightEnable: jest.fn(() => Promise.resolve()),
  nightPreview: jest.fn(() => Promise.resolve()),
  window: jest.fn(() => Promise.resolve()),
  brightness: jest.fn(() => Promise.resolve()),
  copy: jest.fn(() => Promise.resolve()),
  saveText: jest.fn(() => Promise.resolve(true)),
  savePicture: jest.fn(() => Promise.resolve(true)),
  codesFromPicture: jest.fn(() => Promise.resolve<string | null>(null)),
  openSettings: jest.fn(),
  addListener: (_name: 'volumeKey', listener: (event: { readonly up: boolean }) => void) => {
    listeners.add(listener);

    return { remove: () => listeners.delete(listener) };
  },
} satisfies Phone;

export const fakePhone = {
  answer: (changes: Partial<Answers>) => {
    answers = { ...answers, ...changes };
  },
  setSensors: (types: readonly number[]) => {
    sensors = types.map(sensorOf);
  },
  /** Queues a reading; it arrives at the next drain. */
  read: (type: number, values: readonly number[], seconds: number, accuracy = 3) => {
    const index = sensors.findIndex((sensor) => sensor.type === type);
    queue += `${[index, accuracy, Math.round(seconds * 1e6), ...values].join(',')}|`;
  },
  /** The newest block of the microphone, with samples from -1 to 1. */
  hear: (number: number, samples: ArrayLike<number>) => {
    microphone = [number, ...Array.from(samples, (value) => Math.round(value * 32767))].join(',');
  },
  pressVolume: (up: boolean) => listeners.forEach((listener) => listener({ up })),
  reset: () => {
    answers = START;
    sensors = [...Object.values(TYPES), ...Object.values(STEPS)].map(sensorOf);
    queue = '';
    microphone = '';
  },
};
