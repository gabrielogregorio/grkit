import { at } from '@/shared/math/at';
import { fourier } from '@/shared/math/fourier';

const [LOWEST, HIGHEST] = [65, 2500];
const [CLEAR, NEARLY_AS_STRONG] = [0.8, 0.93];

/** The sound against itself, delayed by each lag. Through the FFT it takes milliseconds instead of a tenth of a second. */
function autocorrelation(samples: Float64Array): Float64Array {
  const size = samples.length * 2;
  const real = new Float64Array(size);
  const imaginary = new Float64Array(size);
  real.set(samples);
  fourier(real, imaginary);
  const power = real.map((value, index) => (value ** 2 + at(imaginary, index) ** 2) / size);
  fourier(power, new Float64Array(size));

  return power;
}

/** Normalized square difference: 1 is a perfect repetition. */
function similarity(samples: Float64Array, longest: number): Float64Array {
  const correlation = autocorrelation(samples);
  let energy = 2 * samples.reduce((sum, value) => sum + value ** 2, 0);

  return Float64Array.from({ length: longest + 1 }, (_, lag) => {
    if (lag > 0) {
      energy -= at(samples, lag - 1) ** 2 + at(samples, samples.length - lag) ** 2;
    }

    return energy > 1e-9 ? (2 * at(correlation, lag)) / energy : 0;
  });
}

/** Highest point of each stretch above zero, after the first one, which is the sound against itself. */
function positivePeaks(curve: Float64Array, first: number): number[] {
  const end = curve.length - 1;
  const peaks: number[] = [];
  let lag = 1;
  while (lag < end && at(curve, lag) > 0) {
    lag += 1;
  }
  let best = 0;
  for (; lag < end; lag += 1) {
    const value = at(curve, lag);
    if (value <= 0) {
      if (best > 0) {
        peaks.push(best);
      }
      best = 0;
    } else if (lag >= first && (best === 0 || value > at(curve, best))) {
      best = lag;
    }
  }

  return best > 0 && best < end - 1 ? [...peaks, best] : peaks;
}

/** McLeod pitch method (2005), in hertz. Null when the sound has no clear pitch. */
export function detectPitch(samples: Float64Array, sampleRate: number): number | null {
  const longest = Math.min(Math.floor(sampleRate / LOWEST), Math.floor(samples.length / 2));
  const curve = similarity(samples, longest);
  const peaks = positivePeaks(curve, Math.max(2, Math.floor(sampleRate / HIGHEST)));
  const strongest = Math.max(0, ...peaks.map((peak) => at(curve, peak)));
  const chosen = peaks.find((peak) => at(curve, peak) >= strongest * NEARLY_AS_STRONG);
  if (strongest < CLEAR || chosen === undefined) {
    return null;
  }
  const [before, top, after] = [at(curve, chosen - 1), at(curve, chosen), at(curve, chosen + 1)];
  const bend = before - 2 * top + after;

  return sampleRate / (chosen + (bend === 0 ? 0 : (before - after) / (2 * bend)));
}
