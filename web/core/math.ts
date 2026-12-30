// Pure measurement math: no DOM and no device, so every rule here runs under Node tests.

import type { Axes, Coordinates, Offsets, Point, Vector } from './types.ts';
import { at } from './vectors.ts';

export type Samples = readonly number[] | Float64Array;

export const GRAVITY = 9.80665;
const DEGREES = 180 / Math.PI;

export function clamp(value: number, low: number, high: number): number {
  return Math.min(high, Math.max(low, value));
}

export function normalizeDegrees(angle: number): number {
  return ((angle % 360) + 360) % 360;
}

/** Shortest signed turn from one heading to another, in (-180, 180]. */
export function turnBetween(from: number, to: number): number {
  const turn = normalizeDegrees(to - from);

  return turn > 180 ? turn - 360 : turn;
}

const CARDINALS = ['N', 'NNE', 'NE', 'ENE', 'L', 'ESE', 'SE', 'SSE', 'S', 'SSO', 'SO', 'OSO', 'O', 'ONO', 'NO', 'NNO'];

export function cardinal(angle: number): string {
  return CARDINALS[Math.round(normalizeDegrees(angle) / 22.5) % 16] ?? '';
}

/**
 * Heading and tilt from an Android rotation vector (world axes: x east, y north, z up).
 * The device "up" edge and the direction the back camera looks at are added together: flat on a
 * table the edge dominates, held upright the camera does, and in between both point the same way.
 */
export function headingFromRotationVector([x = 0, y = 0, z = 0, scalar]: Vector): { heading: number; tilt: number } {
  const w = scalar ?? Math.sqrt(Math.max(0, 1 - x * x - y * y - z * z));
  const edgeEast = 2 * (x * y - z * w);
  const edgeNorth = 1 - 2 * (x * x + z * z);
  const screenEast = 2 * (x * z + y * w);
  const screenNorth = 2 * (y * z - x * w);
  const screenUp = 1 - 2 * (x * x + y * y);

  return {
    heading: normalizeDegrees(Math.atan2(edgeEast - screenEast, edgeNorth - screenNorth) * DEGREES),
    tilt: Math.acos(clamp(screenUp, -1, 1)) * DEGREES,
  };
}

/** Low-pass filter whose smoothing does not depend on the sampling rate. */
export class Smoother {
  private values: number[] | null = null;
  private readonly timeConstant: number;
  private lastSeconds = 0;

  constructor(timeConstantSeconds: number) {
    this.timeConstant = timeConstantSeconds;
  }

  add(values: Vector, seconds: number): number[] {
    if (this.values === null || seconds - this.lastSeconds > 2 || seconds < this.lastSeconds) {
      this.values = [...values];
    } else {
      const gain = 1 - Math.exp(-(seconds - this.lastSeconds) / this.timeConstant);
      this.values = this.values.map((old, axis) => old + (at(values, axis) - old) * gain);
    }
    this.lastSeconds = seconds;

    return this.values;
  }
}

/** Lying-down tilt: how much the right edge (x) and the top edge (y) are raised. */
export function surfaceAngles([x, y, z]: Axes): Point {
  return { x: Math.atan2(x, Math.hypot(y, z)) * DEGREES, y: Math.atan2(y, Math.hypot(x, z)) * DEGREES };
}

/** Standing tilt: deviation from the nearest edge, which edge is down, and lean toward the wall. */
export function edgeAngles([x, y, z]: Axes): { deviation: number; quadrant: number; lean: number } {
  const angle = Math.atan2(x, y) * DEGREES;
  const quadrant = Math.round(angle / 90);

  return {
    deviation: angle - quadrant * 90,
    quadrant: ((quadrant % 4) + 4) % 4,
    lean: Math.atan2(z, Math.hypot(x, y)) * DEGREES,
  };
}

export interface BubbleAngles extends Point {
  readonly standing: boolean;
  readonly quadrant: number;
}

/**
 * Angles for the bubble vials, positive toward the right and toward the top of the vial board.
 * Lying down they are the slopes of the surface; standing, the edge deviation and the lean out of plumb,
 * where the bubble goes down when the phone leans back. The pose only changes past a margin, so it does not flicker.
 */
export function bubbleAngles(gravity: Axes, offsets: Offsets, wasStanding = false): BubbleAngles {
  const flatness = Math.abs(gravity[2]) / Math.max(1e-6, Math.hypot(...gravity));
  if (flatness > (wasStanding ? 0.78 : 0.68)) {
    const { x, y } = surfaceAngles(gravity);

    return { standing: false, quadrant: 0, x: x - offsets.x, y: y - offsets.y };
  }
  const { deviation, quadrant, lean } = edgeAngles(gravity);

  return { standing: true, quadrant, x: deviation - offsets.edge, y: -lean };
}

/** Bubble position from -1 to 1, stopped at the rim in the same direction when the tilt is past the range. */
export function bubbleShift(x: number, y: number, range: number): Point {
  const scale = Math.max(range, Math.hypot(x, y));

  return { x: x / scale, y: y / scale };
}

/**
 * Two readings on the same spot, the second with the phone turned 180 degrees: the surface slope
 * changes sign and the phone's own error (sensor bias, camera bump) does not, so the mean is the error.
 */
export function turnaroundOffset(first: Point, second: Point): Point {
  return { x: (first.x + second.x) / 2, y: (first.y + second.y) / 2 };
}

/** Web Mercator, the projection of the map tiles, from 0 to 1 on both axes. */
export function toMercator(latitude: number, longitude: number): Point {
  const sine = Math.sin(Math.min(85.0511, Math.max(-85.0511, latitude)) / DEGREES);

  return { x: longitude / 360 + 0.5, y: 0.5 - Math.log((1 + sine) / (1 - sine)) / (4 * Math.PI) };
}

export function fromMercator({ x, y }: Point): Coordinates {
  return { latitude: Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) * DEGREES, longitude: (x - 0.5) * 360 };
}

/** Great-circle distance in meters and starting bearing in degrees. */
export function distanceBetween(from: Coordinates, to: Coordinates): { meters: number; bearing: number } {
  const [a, b] = [from.latitude / DEGREES, to.latitude / DEGREES];
  const turn = (to.longitude - from.longitude) / DEGREES;
  const half = Math.sin((b - a) / 2) ** 2 + Math.cos(a) * Math.cos(b) * Math.sin(turn / 2) ** 2;
  const bearing =
    Math.atan2(Math.sin(turn) * Math.cos(b), Math.cos(a) * Math.sin(b) - Math.sin(a) * Math.cos(b) * Math.cos(turn)) *
    DEGREES;

  return { meters: 2 * 6371008.8 * Math.asin(Math.min(1, Math.sqrt(half))), bearing: (bearing + 360) % 360 };
}

const WITH_DOT = /^([+-]?\d{1,2}(?:\.\d+)?)\s*[,;\s]\s*([+-]?\d{1,3}(?:\.\d+)?)$/;
const WITH_COMMA = /^([+-]?\d{1,2}(?:,\d+)?)\s*[;\s]\s*([+-]?\d{1,3}(?:,\d+)?)$/;

/** Reads "-20.9, -50.4", "-20,9; -50,4" or "-20.9 -50.4". Null when it is not a pair of coordinates. */
export function parseCoordinates(text: string): Coordinates | null {
  const match = WITH_DOT.exec(text.trim()) ?? WITH_COMMA.exec(text.trim());
  if (!match) {
    return null;
  }
  const [latitude = NaN, longitude = NaN] = match.slice(1).map((part) => Number(part.replace(',', '.')));

  return Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180 ? { latitude, longitude } : null;
}

export type SlopeUnit = 'degrees' | 'percent' | 'mm';

export function convertSlope(degrees: number, unit: SlopeUnit): number {
  const slope = Math.tan(degrees / DEGREES);
  if (unit === 'percent') {
    return slope * 100;
  }
  if (unit === 'mm') {
    return slope * 1000;
  }

  return degrees;
}

/** In-place radix-2 FFT. The length must be a power of two. */
function fft(real: Float64Array, imaginary: Float64Array): void {
  const size = real.length;
  for (let i = 1, j = 0; i < size; i += 1) {
    let bit = size >> 1;
    for (; j & bit; bit >>= 1) {
      j ^= bit;
    }
    j ^= bit;
    if (i < j) {
      [real[i], real[j]] = [at(real, j), at(real, i)];
      [imaginary[i], imaginary[j]] = [at(imaginary, j), at(imaginary, i)];
    }
  }
  for (let span = 2; span <= size; span <<= 1) {
    const step = (-2 * Math.PI) / span;
    for (let start = 0; start < size; start += span) {
      for (let k = 0; k < span / 2; k += 1) {
        const cosine = Math.cos(step * k);
        const sine = Math.sin(step * k);
        const even = start + k;
        const odd = even + span / 2;
        const re = at(real, odd) * cosine - at(imaginary, odd) * sine;
        const im = at(real, odd) * sine + at(imaginary, odd) * cosine;
        real[odd] = at(real, even) - re;
        imaginary[odd] = at(imaginary, even) - im;
        real[even] = at(real, even) + re;
        imaginary[even] = at(imaginary, even) + im;
      }
    }
  }
}

/** One-sided mean-square power per bin, Hann windowed, mean removed. The bins add up to the signal power. */
export function powerSpectrum(samples: Samples): Float64Array<ArrayBuffer> {
  const size = samples.length;
  let sum = 0;
  for (const value of samples) {
    sum += value;
  }
  const mean = sum / size;
  const real = new Float64Array(size);
  const imaginary = new Float64Array(size);
  for (let i = 0; i < size; i += 1) {
    real[i] = (at(samples, i) - mean) * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / size));
  }
  fft(real, imaginary);
  const hannPower = 0.375;
  const bins = new Float64Array(size / 2);
  for (let i = 1; i < size / 2; i += 1) {
    bins[i] = (2 * (at(real, i) ** 2 + at(imaginary, i) ** 2)) / (size * size * hannPower);
  }

  return bins;
}

/** A-weighting (IEC 61672) as a power factor, equal to 1 at 1 kHz. */
export function aWeightPower(frequency: number): number {
  const f2 = frequency * frequency;
  const response =
    (12194 ** 2 * f2 * f2) / ((f2 + 20.6 ** 2) * Math.sqrt((f2 + 107.7 ** 2) * (f2 + 737.9 ** 2)) * (f2 + 12194 ** 2));

  return (response * 1.2589) ** 2;
}

/** Sound level in dB relative to full scale, for samples in [-1, 1]. */
export function soundLevel(bins: Samples, sampleRate: number, weighted: boolean): number {
  const binWidth = sampleRate / (bins.length * 2);
  let power = 0;
  for (let i = 1; i < bins.length; i += 1) {
    power += at(bins, i) * (weighted ? aWeightPower(i * binWidth) : 1);
  }

  return 10 * Math.log10(Math.max(power, 1e-14));
}

/** Highest point of each stretch above zero, after the first one, which is the sound against itself. */
function positivePeaks(curve: Float64Array, first: number): number[] {
  const last = curve.length - 1;
  const peaks: number[] = [];
  let lag = 1;
  while (lag < last && at(curve, lag) > 0) {
    lag += 1;
  }
  let best = 0;
  for (; lag < last; lag += 1) {
    const value = at(curve, lag);
    if (value <= 0) {
      if (best) {
        peaks.push(best);
      }
      best = 0;
    } else if (lag >= first && (best === 0 || value > at(curve, best))) {
      best = lag;
    }
  }
  if (best && best < last - 1) {
    peaks.push(best);
  }

  return peaks;
}

/** McLeod pitch method (NSDF, 2005). Returns null when the sound has no clear pitch. */
export function detectPitch(samples: Samples, sampleRate: number, lowest = 65, highest = 2500): Pitch | null {
  const size = samples.length;
  const maxLag = Math.min(Math.floor(sampleRate / lowest), Math.floor(size / 2));
  const minLag = Math.max(2, Math.floor(sampleRate / highest));
  const nsdf = new Float64Array(maxLag + 1);
  for (let lag = 0; lag <= maxLag; lag += 1) {
    let correlation = 0;
    let energy = 0;
    for (let i = 0; i < size - lag; i += 1) {
      const [now, later] = [at(samples, i), at(samples, i + lag)];
      correlation += now * later;
      energy += now * now + later * later;
    }
    nsdf[lag] = energy > 0 ? (2 * correlation) / energy : 0;
  }
  const peaks = positivePeaks(nsdf, minLag);
  const strongest = Math.max(0, ...peaks.map((peak) => at(nsdf, peak)));
  const chosen = peaks.find((peak) => at(nsdf, peak) >= strongest * 0.93);
  if (strongest < 0.8 || chosen === undefined) {
    return null;
  }
  const [before, top, after] = [at(nsdf, chosen - 1), at(nsdf, chosen), at(nsdf, chosen + 1)];
  const bend = before - 2 * top + after;
  const refined = chosen + (bend === 0 ? 0 : (before - after) / (2 * bend));

  return { frequency: sampleRate / refined, clarity: top };
}

export interface Pitch {
  readonly frequency: number;
  readonly clarity: number;
}

const NOTES = [
  ['C', 'Dó'],
  ['C♯', 'Dó♯'],
  ['D', 'Ré'],
  ['D♯', 'Ré♯'],
  ['E', 'Mi'],
  ['F', 'Fá'],
  ['F♯', 'Fá♯'],
  ['G', 'Sol'],
  ['G♯', 'Sol♯'],
  ['A', 'Lá'],
  ['A♯', 'Lá♯'],
  ['B', 'Si'],
] as const;

export interface Note {
  readonly letter: string;
  readonly name: string;
  readonly octave: number;
  readonly cents: number;
}

export function nearestNote(frequency: number, reference = 440): Note {
  const exact = 69 + 12 * Math.log2(frequency / reference);
  const number = Math.round(exact);
  const [letter, name] = NOTES[((number % 12) + 12) % 12] ?? NOTES[0];

  return { letter, name, octave: Math.floor(number / 12) - 1, cents: (exact - number) * 100 };
}

/** Low-precision solar position (Astronomical Almanac formula, about 0.01 degree). Azimuth from true north. */
export function sunPosition(date: Date, latitude: number, longitude: number): { azimuth: number; altitude: number } {
  const radians = Math.PI / 180;
  const days = date.getTime() / 86400000 + 2440587.5 - 2451545;
  const anomaly = (357.528 + 0.9856003 * days) * radians;
  const eclipticLongitude =
    (280.46 + 0.9856474 * days + 1.915 * Math.sin(anomaly) + 0.02 * Math.sin(2 * anomaly)) * radians;
  const obliquity = (23.439 - 0.0000004 * days) * radians;
  const rightAscension = Math.atan2(Math.cos(obliquity) * Math.sin(eclipticLongitude), Math.cos(eclipticLongitude));
  const declination = Math.asin(Math.sin(obliquity) * Math.sin(eclipticLongitude));
  const siderealDegrees = (18.697374558 + 24.06570982441908 * days) * 15 + longitude;
  const hourAngle = siderealDegrees * radians - rightAscension;
  const lat = latitude * radians;
  const altitude = Math.asin(
    Math.sin(lat) * Math.sin(declination) + Math.cos(lat) * Math.cos(declination) * Math.cos(hourAngle),
  );
  const azimuth = Math.atan2(
    -Math.sin(hourAngle) * Math.cos(declination),
    Math.sin(declination) * Math.cos(lat) - Math.cos(declination) * Math.sin(lat) * Math.cos(hourAngle),
  );

  return { azimuth: normalizeDegrees(azimuth * DEGREES), altitude: altitude * DEGREES };
}

export function statistics(values: Vector): { minimum: number; maximum: number; mean: number; deviation: number } {
  const count = values.length;
  if (count === 0) {
    return { minimum: 0, maximum: 0, mean: 0, deviation: 0 };
  }
  const mean = values.reduce((sum, value) => sum + value, 0) / count;
  const variance = values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / count;

  return { minimum: Math.min(...values), maximum: Math.max(...values), mean, deviation: Math.sqrt(variance) };
}

/** Splits milliseconds into a clock text. Countdown callers round up so "0:00" only shows at the end. */
export function clockText(milliseconds: number, withHundredths = false): string {
  const total = Math.max(0, withHundredths ? Math.floor(milliseconds / 10) / 100 : Math.floor(milliseconds / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = Math.floor(total % 60);
  const pad = (value: number): string => String(value).padStart(2, '0');
  const base = hours > 0 ? `${hours}:${pad(minutes)}:${pad(seconds)}` : `${pad(minutes)}:${pad(seconds)}`;
  if (!withHundredths) {
    return base;
  }

  return `${base},${pad(Math.floor(Math.max(0, milliseconds) / 10) % 100)}`;
}

/** Six typed digits (HHMMSS, right aligned) to milliseconds. */
export function typedDuration(digits: string): number {
  const padded = digits.padStart(6, '0');

  return ((Number(padded.slice(0, 2)) * 60 + Number(padded.slice(2, 4))) * 60 + Number(padded.slice(4, 6))) * 1000;
}
