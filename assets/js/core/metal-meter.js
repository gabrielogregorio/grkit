// Turns magnetometer readings into "how much metal is near". Pure, tested in Node.
const SETTLE_SECONDS = 1;
const SETTLE_SPAN = 4;
const SETTLE_LIMIT = 6;
const FOLLOW_SECONDS = 5;
const FOLLOW_ALERT_SECONDS = 30;
export const [MIN_THRESHOLD, MAX_THRESHOLD] = [3, 150];
export const METAL_DEFAULTS = { threshold: 15, ignoreTurns: true, follow: true, sound: true, vibrate: true };

export class MetalMeter {
  constructor(options) {
    this.options = options;
    this.restart();
  }

  restart() {
    this.base = null;
    this.window = [];
    this.lesson = null;
    this.change = 0;
    this.lastSeconds = null;
  }

  /**
   * Turning the phone turns the vector but keeps its length, so ignoring turns compares only the total field.
   * The full vector is more sensitive, but only makes sense with the phone always in the same position.
   */
  distance(vector) {
    return this.options.ignoreTurns ? Math.abs(Math.hypot(...vector) - this.base.total) : Math.hypot(...vector.map((value, axis) => value - this.base.vector[axis]));
  }

  add(vector, seconds) {
    const total = Math.hypot(...vector);
    if (!this.base) {
      this.window.push({ vector, total, seconds });
      const first = this.window[0].seconds;
      const recent = this.window.filter((entry) => seconds - entry.seconds <= SETTLE_SECONDS);
      const totals = recent.map((entry) => entry.total);
      // The first readings after opening may still be far off while the sensor settles.
      if (seconds - first >= SETTLE_SECONDS && (Math.max(...totals) - Math.min(...totals) < SETTLE_SPAN || seconds - first > SETTLE_LIMIT)) {
        this.base = average(recent);
        this.window = [];
      }
      this.lastSeconds = seconds;

      return 0;
    }
    this.change = this.distance(vector);
    const step = Math.min(0.5, Math.max(0, seconds - this.lastSeconds));
    this.lastSeconds = seconds;
    if (this.lesson) {
      this.lesson.push({ vector, total });
    } else if (this.options.follow) {
      // The reference follows slow drift. Over the limit it nearly stops, so a found piece keeps sounding.
      const pull = 1 - Math.exp(-step / (this.change > this.options.threshold ? FOLLOW_ALERT_SECONDS : FOLLOW_SECONDS));
      this.base = { total: this.base.total + (total - this.base.total) * pull, vector: this.base.vector.map((value, axis) => value + (vector[axis] - value) * pull) };
    }

    return this.change;
  }

  startLesson() {
    this.lesson = [];
  }

  /** Threshold just above what this place varies on its own, or null without enough readings. */
  endLesson() {
    const readings = this.lesson || [];
    this.lesson = null;
    if (readings.length < 20) {
      return null;
    }
    this.base = average(readings);
    const noise = readings.map((entry) => this.distance(entry.vector)).sort((a, b) => a - b)[Math.floor(readings.length * 0.98)];

    return Math.min(MAX_THRESHOLD, Math.max(MIN_THRESHOLD, Math.ceil(noise * 1.3 + 1)));
  }
}

function average(entries) {
  return {
    total: entries.reduce((sum, entry) => sum + entry.total, 0) / entries.length,
    vector: [0, 1, 2].map((axis) => entries.reduce((sum, entry) => sum + entry.vector[axis], 0) / entries.length),
  };
}
