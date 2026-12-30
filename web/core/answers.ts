// What the Android side answers (Bridge.java) and sends as events. The types come from the schemas.
import * as z from 'zod';
import { TAP_MODES } from './tap-plan.ts';
import { listOf } from './schema.ts';

const reading = z.number().nullable().default(null);
const count = z.number().default(0);
const flag = z.boolean().default(false);

export const Sensor = z.object({
  index: z.number(),
  type: z.number(),
  name: z.string(),
  vendor: z.string(),
  stringType: z.string(),
  range: reading,
  resolution: reading,
  power: reading,
  minDelay: z.number(),
  mode: z.number(),
  wakeUp: z.boolean(),
  preferred: z.boolean(),
});
export type Sensor = z.infer<typeof Sensor>;

export const Device = z.object({
  manufacturer: z.string(),
  model: z.string(),
  board: z.string(),
  android: z.string(),
  sdk: z.number(),
  patch: z.string(),
  build: z.string(),
  abi: z.string(),
  cores: z.number(),
  memoryTotal: z.number(),
  memoryFree: z.number(),
  storageTotal: z.number(),
  storageFree: z.number(),
  widthPixels: z.number(),
  heightPixels: z.number(),
  density: z.number(),
  xdpi: z.number(),
  ydpi: z.number(),
  refreshRate: z.number(),
  modes: z.array(z.string()),
  hdr: z.boolean(),
  insetTop: z.number(),
  insetBottom: z.number(),
  features: z.record(z.string(), z.boolean()),
  sensors: z.array(Sensor),
});
export type Device = z.infer<typeof Device>;

export const Fix = z.object({
  latitude: z.number(),
  longitude: z.number(),
  altitude: reading,
  speed: reading,
  bearing: reading,
  accuracy: reading,
  time: z.number(),
  ageMs: z.number(),
});
export type Fix = z.infer<typeof Fix>;

export const Trip = z.object({
  id: z.string(),
  running: z.boolean().default(false),
  distance: z.number(),
  elapsedMs: z.number(),
  movingMs: z.number(),
  maxSpeed: z.number(),
  averageSpeed: z.number(),
  ascent: z.number(),
  descent: z.number(),
});
export type Trip = z.infer<typeof Trip>;
export const Trips = listOf(Trip);

export const Satellite = z
  .tuple([z.number(), z.number(), z.number().catch(0), z.number().catch(0), z.number().catch(0), z.number()])
  .transform(([id, constellation, strength, elevation, azimuth, used]) => ({
    id,
    constellation,
    strength,
    elevation,
    azimuth,
    used: used === 1,
  }));
export type Satellite = z.infer<typeof Satellite>;

const Rough = z.object({ latitude: z.number(), longitude: z.number(), accuracy: reading });

export const GpsState = z.object({
  permission: flag,
  enabled: flag,
  fix: Fix.nullable().default(null),
  rough: Rough.nullable().default(null),
  satellitesVisible: count,
  satellitesUsed: count,
  satellitesStrong: count,
  satellites: listOf(Satellite),
  trip: Trip.nullable().default(null),
  sprint: z
    .object({ last60: reading, best60: reading, last100: reading, best100: reading })
    .default({ last60: null, best60: null, last100: null, best100: null }),
});
export type GpsState = z.infer<typeof GpsState>;

export const Battery = z.object({
  level: reading,
  temperature: reading,
  voltage: reading,
  plugged: reading,
  status: reading,
  health: reading,
  current: count,
  charge: count,
});
export type Battery = z.infer<typeof Battery>;

export const TapState = z.object({ enabled: z.boolean(), shown: z.boolean(), edits: z.number() });
export type TapState = z.infer<typeof TapState>;

export const TapPlan = z.object({
  mode: z.enum(TAP_MODES),
  delay: z.number(),
  interval: z.number(),
  jitter: z.number(),
  press: z.number(),
  cyclePause: z.number(),
  maxCycles: z.number(),
  maxMillis: z.number(),
});
export type TapPlan = z.infer<typeof TapPlan>;
/** The service answers `{}` until the first plan is saved. */
export const StoredTapPlan = TapPlan.nullable().catch(null);

export const NightState = z.object({
  allowed: z.boolean(),
  enabled: z.boolean(),
  strength: z.number(),
  blueCut: z.number(),
});
export type NightState = z.infer<typeof NightState>;

export const ScannedCode = z.object({ text: z.string(), format: z.string() });
export type ScannedCode = z.infer<typeof ScannedCode>;
export const ScannedCodes = z.array(ScannedCode);

export const FoundPlaces = z.array(z.object({ name: z.string(), latitude: z.number(), longitude: z.number() }));

/** Declination and inclination in degrees, field strength in µT. */
export const MagneticModel = z
  .tuple([z.number(), z.number(), z.number()])
  .transform(([declination, , strength]) => ({ declination, strength }));
export type MagneticModel = z.infer<typeof MagneticModel>;

export function readAnswer<T>(schema: z.ZodType<T>, text: string): T {
  return schema.parse(JSON.parse(text));
}
