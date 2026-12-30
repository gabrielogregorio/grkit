// Everything the page keeps on the phone. Each key has a schema, so an old or broken value turns into the default.
import * as z from 'zod';
import { ScannedCode } from './answers.ts';
import { METAL_DEFAULTS } from './metal-meter.ts';
import { formOf, listOf } from './schema.ts';
import { TAP_DEFAULTS, TAP_MODES, TAP_STOPS, TAP_UNITS } from './tap-plan.ts';

const PREFIX = 'grkit.';

const on = z.boolean().catch(true);
const off = z.boolean().catch(false);
const label = z.string().catch('');

const Place = z.object({
  latitude: z.number(),
  longitude: z.number(),
  altitude: z.number().catch(0),
  accuracy: z.number().nullable().catch(null),
  source: z.enum(['gps', 'network', 'map']).catch('gps'),
});
export type Place = z.infer<typeof Place>;

const Counter = z.object({
  id: z.number(),
  name: z.string(),
  value: z.number(),
  step: z.number().catch(1),
  goal: z.number().catch(0),
});
export type Counter = z.infer<typeof Counter>;

const Timer = z.object({
  id: z.number(),
  label: z.string(),
  duration: z.number(),
  endsAt: z.number(),
  /** Milliseconds left while paused. */
  remaining: z.number().nullable().catch(null),
});
export type Timer = z.infer<typeof Timer>;

const ReadCode = ScannedCode.extend({ time: z.number() });
export type ReadCode = z.infer<typeof ReadCode>;

const MorseMessage = z.object({ text: z.string(), unit: z.number(), time: z.number() });
export type MorseMessage = z.infer<typeof MorseMessage>;

const Quake = z.object({
  /** Start of the shake, in milliseconds of the clock. */
  id: z.number(),
  duration: z.number(),
  peak: z.number(),
  frequency: z.number(),
  simulated: off,
});
export type Quake = z.infer<typeof Quake>;

const CheckupResult = z.object({ verdict: z.enum(['pass', 'fail', 'absent']), detail: label });
export type CheckupResult = z.infer<typeof CheckupResult>;

const StepSession = z.object({ start: z.number(), at: z.number(), pending: off });

export const SETTINGS = {
  theme: z.enum(['auto', 'light', 'dark']).catch('auto'),

  levelView: z.enum(['bubble', 'edge', 'plumb']).catch('bubble'),
  levelUnit: z.enum(['degrees', 'percent', 'mm']).catch('degrees'),
  levelFeedback: on,
  levelOffsets: formOf({ x: z.number().catch(0), y: z.number().catch(0), edge: z.number().catch(0) }),
  bubbleRange: z.enum(['3', '10', '45']).catch('10'),
  north: z.enum(['magnetic', 'true']).catch('magnetic'),
  compassTarget: z.number().nullable().catch(null),
  lastPlace: Place.nullable().catch(null),
  rulerMode: z.enum(['length', 'area', 'angle']).catch('length'),
  rulerScale: z.number().positive().catch(1),
  metal: formOf({
    threshold: z.number().catch(METAL_DEFAULTS.threshold),
    ignoreTurns: z.boolean().catch(METAL_DEFAULTS.ignoreTurns),
    follow: z.boolean().catch(METAL_DEFAULTS.follow),
    sound: z.boolean().catch(METAL_DEFAULTS.sound),
    vibrate: z.boolean().catch(METAL_DEFAULTS.vibrate),
  }),
  soundMode: z.enum(['level', 'tuner']).catch('level'),
  soundCorrection: z.number().catch(0),
  tuningReference: z.number().positive().catch(440),

  speedUnit: z.enum(['kmh', 'mph', 'knots', 'ms']).catch('kmh'),
  /** In the chosen unit. Zero means no limit. */
  speedLimit: z.number().catch(0),
  windshieldColor: z.enum(['green', 'cyan', 'amber', 'white', 'red']).catch('green'),
  windshieldLight: z.enum(['auto', 'max', 'night']).catch('auto'),
  windshieldDetails: on,
  windshieldMirror: on,
  windshieldTurned: off,
  seismoView: z.enum(['needle', 'drum']).catch('needle'),
  seismoAxis: z.literal([0, 1, 2]).catch(2),
  seismoSensitivity: z.enum(['high', 'medium', 'low']).catch('medium'),
  seismoAlarm: off,
  quakes: listOf(Quake),
  heightCm: z.number().catch(170),
  stepSession: StepSession.nullable().catch(null),

  codes: listOf(ReadCode),
  codesSeveral: off,
  scannerCamera: label,
  taps: formOf({
    mode: z.enum(TAP_MODES).catch(TAP_DEFAULTS.mode),
    delay: z.number().catch(TAP_DEFAULTS.delay),
    interval: z.number().catch(TAP_DEFAULTS.interval),
    unit: z.enum(TAP_UNITS).catch(TAP_DEFAULTS.unit),
    jitter: z.number().catch(TAP_DEFAULTS.jitter),
    press: z.partialRecord(z.enum(TAP_MODES), z.number()).catch({}),
    cyclePause: z.number().catch(TAP_DEFAULTS.cyclePause),
    stop: z.enum(TAP_STOPS).catch(TAP_DEFAULTS.stop),
    times: z.number().catch(TAP_DEFAULTS.times),
    minutes: z.number().catch(TAP_DEFAULTS.minutes),
  }),
  stopwatch: formOf({
    startedAt: z.number().nullable().catch(null),
    accumulated: z.number().catch(0),
    laps: z.array(z.number()).catch([]),
  }),
  timers: listOf(Timer),
  counters: z.array(Counter).catch([{ id: 1, name: 'Contador', value: 0, step: 1, goal: 0 }]),
  night: formOf({
    mode: z.enum(['manual', 'hours', 'sun']).catch('manual'),
    tone: z.number().catch(40),
    intensity: z.number().catch(70),
    dim: z.number().catch(10),
    start: z.string().catch('20:00'),
    end: z.string().catch('06:00'),
    smooth: on,
  }),
  sosChannels: formOf({ lamp: on, screen: off, sound: off, vibration: off }),
  morse: formOf({
    text: z.string().catch('SOS'),
    unit: z.number().catch(200),
    lamp: on,
    screen: off,
    sound: off,
    vibration: off,
    repeat: off,
    onlyTone: off,
  }),
  morseLog: listOf(MorseMessage),
  morseCamera: label,
  converter: formOf({
    group: z.string().catch('Comprimento'),
    from: z.string().catch('cm'),
    amount: z.string().catch('1'),
  }),

  checkup: z.record(z.string(), CheckupResult).catch({}),
};

export type SettingKey = keyof typeof SETTINGS;
export type Settings = { [K in SettingKey]: z.output<(typeof SETTINGS)[K]> };

const schemas: { readonly [K in SettingKey]: z.ZodType<Settings[K]> } = SETTINGS;

function parseJson(text: string | null): unknown {
  try {
    return JSON.parse(text ?? 'null');
  } catch {
    return undefined;
  }
}

/** The setting from its stored text. What is missing or broken becomes the default. */
export function readSetting<K extends SettingKey>(key: K, text: string | null): Settings[K] {
  return schemas[key].parse(parseJson(text));
}

export const preferences = {
  get<K extends SettingKey>(key: K): Settings[K] {
    return readSetting(key, localStorage.getItem(PREFIX + key));
  },
  standard<K extends SettingKey>(key: K): Settings[K] {
    return schemas[key].parse(undefined);
  },
  set<K extends SettingKey>(key: K, value: Settings[K]): void {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
  },
  /** Removes the keys the test accepts. */
  remove(test: (key: string) => boolean): void {
    Object.keys(localStorage)
      .filter((name) => name.startsWith(PREFIX) && test(name.slice(PREFIX.length)))
      .forEach((name) => localStorage.removeItem(name));
  },
};

const QUAKE_DATA = 'quakeData';

export const isQuakeData = (key: string): boolean => key.startsWith(QUAKE_DATA);

/** The samples of each quake, apart from the list because they are large. */
export const quakeData = {
  get(id: number): string {
    return label.parse(parseJson(localStorage.getItem(`${PREFIX}${QUAKE_DATA}${id}`)));
  },
  set(id: number, samples: string): void {
    localStorage.setItem(`${PREFIX}${QUAKE_DATA}${id}`, JSON.stringify(samples));
  },
  remove(id: number): void {
    localStorage.removeItem(`${PREFIX}${QUAKE_DATA}${id}`);
  },
};
