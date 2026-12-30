// Seismograph math: filtering, event detection, intensity and a synthetic quake. Pure, tested in Node.
export const RATE = 50;
const HIGH_PASS_HZ = 0.5;
const SETTLE_SECONDS = 4;
const GAP_SECONDS = 0.5;
// STA/LTA (Allen, 1978): the average of the last instants against the average of the background.
const [SHORT_SECONDS, LONG_SECONDS] = [0.5, 15];
const [TRIGGER_RATIO, RELEASE_RATIO] = [4, 1.6];
const QUIET_SECONDS = 2.5;
const BEFORE_SECONDS = 3;
const LONGEST_SECONDS = 120;
/** Smallest shake in m/s² that counts as an event. */
export const SENSITIVITY = { high: 0.02, medium: 0.06, low: 0.25 };
const LEVELS = [[1.5, 'I', 'não sentido'], [3.5, 'II-III', 'fraco'], [4.5, 'IV', 'leve'], [5.5, 'V', 'moderado'], [6.5, 'VI', 'forte'], [7.5, 'VII', 'muito forte'], [8.5, 'VIII', 'severo'], [9.5, 'IX', 'violento'], [Infinity, 'X', 'extremo']];

/** Modified Mercalli intensity from peak acceleration in m/s² (Wald et al., 1999). */
export function intensity(peak) {
  const logarithm = Math.log10(Math.max(1e-6, peak * 100));
  const low = 2.2 * logarithm + 1;
  const value = Math.max(1, low < 5 ? low : 3.66 * logarithm - 1.66);
  const [, roman, name] = LEVELS.find(([limit]) => value < limit);

  return { value, roman, name };
}

/** Second-order Butterworth high-pass: removes gravity and slow tilt. */
class HighPass {
  constructor() {
    const k = Math.tan((Math.PI * HIGH_PASS_HZ) / RATE);
    const norm = 1 / (1 + Math.SQRT2 * k + k * k);
    this.b = norm;
    this.a1 = 2 * (k * k - 1) * norm;
    this.a2 = (1 - Math.SQRT2 * k + k * k) * norm;
    this.start = null;
    this.z1 = 0;
    this.z2 = 0;
  }

  next(raw) {
    this.start ??= raw;
    const x = raw - this.start;
    const y = this.b * x + this.z1;
    this.z1 = -2 * this.b * x - this.a1 * y + this.z2;
    this.z2 = this.b * x - this.a2 * y;

    return y;
  }
}

export class Seismograph {
  constructor({ threshold = SENSITIVITY.medium, onevent = () => {}, onstart = () => {} } = {}) {
    Object.assign(this, { threshold, onevent, onstart });
    this.restart();
  }

  restart() {
    this.filters = [new HighPass(), new HighPass(), new HighPass()];
    this.bucket = null;
    this.lastTime = null;
    this.began = null;
    this.short = 0;
    this.long = null;
    this.before = [];
    this.event = null;
  }

  get ready() {
    return this.long !== null;
  }

  /** Takes raw readings at any rate and returns the new evenly spaced samples: { time, value: [x, y, z] }. */
  add(vector, time) {
    if (this.lastTime !== null && (time < this.lastTime || time - this.lastTime > GAP_SECONDS)) {
      this.finish();
      this.restart();
    }
    this.lastTime = time;
    const slot = Math.floor(time * RATE);
    if (!this.bucket) {
      this.bucket = { slot, sum: [0, 0, 0], count: 0 };
    }
    const made = [];
    if (slot > this.bucket.slot) {
      const mean = this.bucket.sum.map((sum) => sum / this.bucket.count);
      // A slot without a reading repeats the previous one, so the spacing stays even.
      for (let at = this.bucket.slot; at < slot; at += 1) {
        const sample = this.process(mean, at / RATE);
        if (sample) {
          made.push(sample);
        }
      }
      this.bucket = { slot, sum: [0, 0, 0], count: 0 };
    }
    this.bucket.sum = this.bucket.sum.map((sum, axis) => sum + vector[axis]);
    this.bucket.count += 1;

    return made;
  }

  process(mean, time) {
    const value = this.filters.map((filter, axis) => filter.next(mean[axis]));
    this.began ??= time;
    if (time - this.began < SETTLE_SECONDS) {
      return null;
    }
    const sample = { time, value };
    const size = Math.hypot(...value);
    this.long ??= size;
    this.short += (size - this.short) / (SHORT_SECONDS * RATE);
    if (this.event) {
      this.follow(sample, size);
    } else {
      this.before.push(sample);
      if (this.before.length > BEFORE_SECONDS * RATE) {
        this.before.shift();
      }
      if (size >= this.threshold && this.short > TRIGGER_RATIO * this.long && time - this.began > SETTLE_SECONDS + 1) {
        this.event = { samples: [...this.before], started: time, quietSince: null, background: this.long, peak: size };
        this.onstart(this.event);
      } else {
        this.long += (size - this.long) / (LONG_SECONDS * RATE);
      }
    }

    return sample;
  }

  follow(sample, size) {
    const { event } = this;
    event.samples.push(sample);
    event.peak = Math.max(event.peak, size);
    const quiet = this.short < Math.max(RELEASE_RATIO * event.background, this.threshold * 0.25);
    event.quietSince = quiet ? event.quietSince ?? sample.time : null;
    const tooLong = sample.time - event.started > LONGEST_SECONDS;
    if (tooLong || (quiet && sample.time - event.quietSince >= QUIET_SECONDS)) {
      if (tooLong) {
        // Something kept shaking, like a washing machine: from now on that is the background.
        this.long = this.short;
      }
      this.finish();
    }
  }

  /** Closes the running event, if any, and reports it. */
  finish() {
    const { event } = this;
    this.event = null;
    this.before = [];
    if (event) {
      const last = event.quietSince ?? event.samples[event.samples.length - 1].time;
      this.onevent({ time: event.started, duration: Math.max(0.1, last - event.started), peak: event.peak, frequency: dominant(event.samples), samples: event.samples });
    }
  }
}

/** Dominant frequency by zero crossings of the strongest axis, enough to tell a thud from a sway. */
function dominant(samples) {
  const energy = [0, 1, 2].map((axis) => samples.reduce((sum, { value }) => sum + value[axis] ** 2, 0));
  const axis = energy.indexOf(Math.max(...energy));
  const floor = Math.max(...samples.map(({ value }) => Math.abs(value[axis]))) * 0.1;
  const strong = samples.filter(({ value }) => Math.abs(value[axis]) > floor);
  let crossings = 0;
  let active = 0;
  for (let i = 1; i < strong.length; i += 1) {
    const step = strong[i].time - strong[i - 1].time;
    if (step < 1) {
      active += step;
      crossings += Math.sign(strong[i].value[axis]) !== Math.sign(strong[i - 1].value[axis]) ? 1 : 0;
    }
  }

  return active > 0 ? crossings / 2 / active : 0;
}

/** Movie-style quake: a small fast P wave, then the big S wave and a long fading tail. `peak` in m/s². */
export function syntheticQuake(peak, seconds) {
  const wave = (start, rise, fade) => (seconds < start ? 0 : (1 - Math.exp(-(seconds - start) / rise)) * Math.exp(-(seconds - start) / fade));
  const ripple = (frequency, phase) => Math.sin(2 * Math.PI * frequency * seconds + phase) * 0.6 + Math.sin(2 * Math.PI * frequency * 1.37 * seconds + phase * 2.1) * 0.4;
  const [p, s] = [wave(2, 0.2, 3) * 0.22, wave(7, 0.8, 5)];

  return [peak * (p * 0.5 * ripple(6, 0.4) + s * ripple(2.1, 1)), peak * (p * 0.4 * ripple(5, 2) + s * 0.8 * ripple(1.7, 3)), peak * (p * ripple(7, 1.2) + s * 0.55 * ripple(3.1, 0.2))];
}

export function toCsv(samples, offsetSeconds) {
  const rows = samples.map(({ time, value }) => `${new Date((time + offsetSeconds) * 1000).toISOString()},${(time - samples[0].time).toFixed(2)},${value.map((part) => part.toFixed(4)).join(',')}`);

  return ['utc,seconds,x_ms2,y_ms2,z_ms2', ...rows].join('\n');
}

/** Compact text for storage: thousandths of m/s². */
export const pack = (samples) => samples.map(({ value }) => value.map((part) => Math.round(part * 1000)).join(',')).join(';');

export function unpack(text) {
  return text.split(';').map((row, index) => ({ time: index / RATE, value: row.split(',').map((part) => Number(part) / 1000) }));
}
