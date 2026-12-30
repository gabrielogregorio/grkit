// Pure measurement math: no DOM and no device, so every rule here runs under Node tests.

export const GRAVITY = 9.80665;
const DEGREES = 180 / Math.PI;

export function clamp(value, low, high) {
  return Math.min(high, Math.max(low, value));
}

export function normalizeDegrees(angle) {
  return ((angle % 360) + 360) % 360;
}

/** Shortest signed turn from one heading to another, in (-180, 180]. */
export function turnBetween(from, to) {
  const turn = normalizeDegrees(to - from);

  return turn > 180 ? turn - 360 : turn;
}

const CARDINALS = ['N', 'NNE', 'NE', 'ENE', 'L', 'ESE', 'SE', 'SSE', 'S', 'SSO', 'SO', 'OSO', 'O', 'ONO', 'NO', 'NNO'];

export function cardinal(angle) {
  return CARDINALS[Math.round(normalizeDegrees(angle) / 22.5) % 16];
}

/**
 * Heading and tilt from an Android rotation vector (world axes: x east, y north, z up).
 * The device "up" edge and the direction the back camera looks at are added together: flat on a
 * table the edge dominates, held upright the camera does, and in between both point the same way.
 */
export function headingFromRotationVector([x, y, z, scalar]) {
  const w = scalar === undefined ? Math.sqrt(Math.max(0, 1 - x * x - y * y - z * z)) : scalar;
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
  constructor(timeConstantSeconds) {
    this.timeConstant = timeConstantSeconds;
    this.values = null;
    this.lastSeconds = 0;
  }

  add(values, seconds) {
    if (this.values === null || seconds - this.lastSeconds > 2 || seconds < this.lastSeconds) {
      this.values = [...values];
    } else {
      const gain = 1 - Math.exp(-(seconds - this.lastSeconds) / this.timeConstant);
      this.values = this.values.map((old, axis) => old + (values[axis] - old) * gain);
    }
    this.lastSeconds = seconds;

    return this.values;
  }
}

/** Lying-down tilt: how much the right edge (x) and the top edge (y) are raised. */
export function surfaceAngles([x, y, z]) {
  return { x: Math.atan2(x, Math.hypot(y, z)) * DEGREES, y: Math.atan2(y, Math.hypot(x, z)) * DEGREES };
}

/** Standing tilt: deviation from the nearest edge, which edge is down, and lean toward the wall. */
export function edgeAngles([x, y, z]) {
  const angle = Math.atan2(x, y) * DEGREES;
  const quadrant = Math.round(angle / 90);

  return { deviation: angle - quadrant * 90, quadrant: ((quadrant % 4) + 4) % 4, lean: Math.atan2(z, Math.hypot(x, y)) * DEGREES };
}

/**
 * Angles for the bubble vials, positive toward the right and toward the top of the vial board.
 * Lying down they are the slopes of the surface; standing, the edge deviation and the lean out of plumb,
 * where the bubble goes down when the phone leans back. The pose only changes past a margin, so it does not flicker.
 */
export function bubbleAngles(gravity, offsets, wasStanding = false) {
  const flatness = Math.abs(gravity[2]) / Math.max(1e-6, Math.hypot(...gravity));
  if (flatness > (wasStanding ? 0.78 : 0.68)) {
    const { x, y } = surfaceAngles(gravity);

    return { standing: false, quadrant: 0, x: x - offsets.x, y: y - offsets.y };
  }
  const { deviation, quadrant, lean } = edgeAngles(gravity);

  return { standing: true, quadrant, x: deviation - offsets.edge, y: -lean };
}

/** Bubble position from -1 to 1, stopped at the rim in the same direction when the tilt is past the range. */
export function bubbleShift(x, y, range) {
  const scale = Math.max(range, Math.hypot(x, y));

  return { x: x / scale, y: y / scale };
}

/**
 * Two readings on the same spot, the second with the phone turned 180 degrees: the surface slope
 * changes sign and the phone's own error (sensor bias, camera bump) does not, so the mean is the error.
 */
export function turnaroundOffset(first, second) {
  return { x: (first.x + second.x) / 2, y: (first.y + second.y) / 2 };
}

/** Web Mercator, the projection of the map tiles, from 0 to 1 on both axes. */
export function toMercator(latitude, longitude) {
  const sine = Math.sin(Math.min(85.0511, Math.max(-85.0511, latitude)) / DEGREES);

  return { x: longitude / 360 + 0.5, y: 0.5 - Math.log((1 + sine) / (1 - sine)) / (4 * Math.PI) };
}

export function fromMercator({ x, y }) {
  return { latitude: Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) * DEGREES, longitude: (x - 0.5) * 360 };
}

/** Great-circle distance in meters and starting bearing in degrees. */
export function distanceBetween(from, to) {
  const [a, b] = [from.latitude / DEGREES, to.latitude / DEGREES];
  const turn = (to.longitude - from.longitude) / DEGREES;
  const half = Math.sin((b - a) / 2) ** 2 + Math.cos(a) * Math.cos(b) * Math.sin(turn / 2) ** 2;
  const bearing = Math.atan2(Math.sin(turn) * Math.cos(b), Math.cos(a) * Math.sin(b) - Math.sin(a) * Math.cos(b) * Math.cos(turn)) * DEGREES;

  return { meters: 2 * 6371008.8 * Math.asin(Math.min(1, Math.sqrt(half))), bearing: (bearing + 360) % 360 };
}

/** Reads "-20.9, -50.4", "-20,9; -50,4" or "-20.9 -50.4". Null when it is not a pair of coordinates. */
export function parseCoordinates(text) {
  const match = text.trim().match(/^([+-]?\d{1,2}(?:\.\d+)?)\s*[,;\s]\s*([+-]?\d{1,3}(?:\.\d+)?)$/) || text.trim().match(/^([+-]?\d{1,2}(?:,\d+)?)\s*[;\s]\s*([+-]?\d{1,3}(?:,\d+)?)$/);
  if (!match) {
    return null;
  }
  const [latitude, longitude] = [match[1], match[2]].map((part) => Number(part.replace(',', '.')));

  return Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180 ? { latitude, longitude } : null;
}

export function convertSlope(degrees, unit) {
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
export function fft(real, imaginary) {
  const size = real.length;
  for (let i = 1, j = 0; i < size; i += 1) {
    let bit = size >> 1;
    for (; j & bit; bit >>= 1) {
      j ^= bit;
    }
    j ^= bit;
    if (i < j) {
      [real[i], real[j]] = [real[j], real[i]];
      [imaginary[i], imaginary[j]] = [imaginary[j], imaginary[i]];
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
        const re = real[odd] * cosine - imaginary[odd] * sine;
        const im = real[odd] * sine + imaginary[odd] * cosine;
        real[odd] = real[even] - re;
        imaginary[odd] = imaginary[even] - im;
        real[even] += re;
        imaginary[even] += im;
      }
    }
  }
}

/** One-sided mean-square power per bin, Hann windowed, mean removed. The bins add up to the signal power. */
export function powerSpectrum(samples) {
  const size = samples.length;
  const mean = samples.reduce((sum, value) => sum + value, 0) / size;
  const real = new Float64Array(size);
  const imaginary = new Float64Array(size);
  for (let i = 0; i < size; i += 1) {
    real[i] = (samples[i] - mean) * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / size));
  }
  fft(real, imaginary);
  const hannPower = 0.375;
  const bins = new Float64Array(size / 2);
  for (let i = 1; i < size / 2; i += 1) {
    bins[i] = (2 * (real[i] ** 2 + imaginary[i] ** 2)) / (size * size * hannPower);
  }

  return bins;
}

/** A-weighting (IEC 61672) as a power factor, equal to 1 at 1 kHz. */
export function aWeightPower(frequency) {
  const f2 = frequency * frequency;
  const response = (12194 ** 2 * f2 * f2)
    / ((f2 + 20.6 ** 2) * Math.sqrt((f2 + 107.7 ** 2) * (f2 + 737.9 ** 2)) * (f2 + 12194 ** 2));

  return (response * 1.2589) ** 2;
}

/** Sound level in dB relative to full scale, for samples in [-1, 1]. */
export function soundLevel(bins, sampleRate, weighted) {
  const binWidth = sampleRate / (bins.length * 2);
  let power = 0;
  for (let i = 1; i < bins.length; i += 1) {
    power += bins[i] * (weighted ? aWeightPower(i * binWidth) : 1);
  }

  return 10 * Math.log10(Math.max(power, 1e-14));
}

/** McLeod pitch method (NSDF, 2005). Returns null when the sound has no clear pitch. */
export function detectPitch(samples, sampleRate, lowest = 65, highest = 2500) {
  const size = samples.length;
  const maxLag = Math.min(Math.floor(sampleRate / lowest), Math.floor(size / 2));
  const minLag = Math.max(2, Math.floor(sampleRate / highest));
  const nsdf = new Float64Array(maxLag + 1);
  for (let lag = 0; lag <= maxLag; lag += 1) {
    let correlation = 0;
    let energy = 0;
    for (let i = 0; i < size - lag; i += 1) {
      correlation += samples[i] * samples[i + lag];
      energy += samples[i] ** 2 + samples[i + lag] ** 2;
    }
    nsdf[lag] = energy > 0 ? (2 * correlation) / energy : 0;
  }
  const peaks = [];
  let lag = 1;
  while (lag < maxLag && nsdf[lag] > 0) {
    lag += 1;
  }
  let best = 0;
  for (; lag < maxLag; lag += 1) {
    if (nsdf[lag] > 0) {
      if (lag >= minLag && nsdf[lag] > nsdf[best || 0] * (best ? 1 : 0)) {
        best = lag;
      }
    } else if (best) {
      peaks.push(best);
      best = 0;
    }
  }
  if (best && best < maxLag - 1) {
    peaks.push(best);
  }
  const strongest = Math.max(0, ...peaks.map((peak) => nsdf[peak]));
  if (strongest < 0.8) {
    return null;
  }
  const chosen = peaks.find((peak) => nsdf[peak] >= strongest * 0.93);
  const [before, at, after] = [nsdf[chosen - 1], nsdf[chosen], nsdf[chosen + 1]];
  const bend = before - 2 * at + after;
  const refined = chosen + (bend === 0 ? 0 : (before - after) / (2 * bend));

  return { frequency: sampleRate / refined, clarity: at };
}

const NOTES = [['C', 'Dó'], ['C♯', 'Dó♯'], ['D', 'Ré'], ['D♯', 'Ré♯'], ['E', 'Mi'], ['F', 'Fá'], ['F♯', 'Fá♯'], ['G', 'Sol'], ['G♯', 'Sol♯'], ['A', 'Lá'], ['A♯', 'Lá♯'], ['B', 'Si']];

export function nearestNote(frequency, reference = 440) {
  const exact = 69 + 12 * Math.log2(frequency / reference);
  const number = Math.round(exact);
  const [letter, name] = NOTES[((number % 12) + 12) % 12];

  return { letter, name, octave: Math.floor(number / 12) - 1, cents: (exact - number) * 100, target: reference * 2 ** ((number - 69) / 12) };
}

/** Low-precision solar position (Astronomical Almanac formula, about 0.01 degree). Azimuth from true north. */
export function sunPosition(date, latitude, longitude) {
  const radians = Math.PI / 180;
  const days = date.getTime() / 86400000 + 2440587.5 - 2451545;
  const anomaly = (357.528 + 0.9856003 * days) * radians;
  const eclipticLongitude = (280.46 + 0.9856474 * days + 1.915 * Math.sin(anomaly) + 0.02 * Math.sin(2 * anomaly)) * radians;
  const obliquity = (23.439 - 0.0000004 * days) * radians;
  const rightAscension = Math.atan2(Math.cos(obliquity) * Math.sin(eclipticLongitude), Math.cos(eclipticLongitude));
  const declination = Math.asin(Math.sin(obliquity) * Math.sin(eclipticLongitude));
  const siderealDegrees = (18.697374558 + 24.06570982441908 * days) * 15 + longitude;
  const hourAngle = siderealDegrees * radians - rightAscension;
  const lat = latitude * radians;
  const altitude = Math.asin(Math.sin(lat) * Math.sin(declination) + Math.cos(lat) * Math.cos(declination) * Math.cos(hourAngle));
  const azimuth = Math.atan2(-Math.sin(hourAngle) * Math.cos(declination), Math.sin(declination) * Math.cos(lat) - Math.cos(declination) * Math.sin(lat) * Math.cos(hourAngle));

  return { azimuth: normalizeDegrees(azimuth * DEGREES), altitude: altitude * DEGREES };
}

export function statistics(values) {
  const count = values.length;
  if (count === 0) {
    return { minimum: 0, maximum: 0, mean: 0, deviation: 0 };
  }
  const mean = values.reduce((sum, value) => sum + value, 0) / count;
  const variance = values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / count;

  return { minimum: Math.min(...values), maximum: Math.max(...values), mean, deviation: Math.sqrt(variance) };
}

/** Splits milliseconds into a clock text. Countdown callers round up so "0:00" only shows at the end. */
export function clockText(milliseconds, withHundredths = false) {
  const total = Math.max(0, withHundredths ? Math.floor(milliseconds / 10) / 100 : Math.floor(milliseconds / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = Math.floor(total % 60);
  const pad = (value) => String(value).padStart(2, '0');
  const base = hours > 0 ? `${hours}:${pad(minutes)}:${pad(seconds)}` : `${pad(minutes)}:${pad(seconds)}`;
  if (!withHundredths) {
    return base;
  }

  return `${base},${pad(Math.floor(Math.max(0, milliseconds) / 10) % 100)}`;
}

/** Six typed digits (HHMMSS, right aligned) to milliseconds. */
export function typedDuration(digits) {
  const padded = digits.padStart(6, '0');

  return ((Number(padded.slice(0, 2)) * 60 + Number(padded.slice(2, 4))) * 60 + Number(padded.slice(4, 6))) * 1000;
}
