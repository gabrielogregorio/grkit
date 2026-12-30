// The page form (seconds, units) and the plan the service runs (milliseconds). Pure, tested in Node.
const SCALES = { ms: 1, s: 1000, min: 60000 };
export const PRESS = { swipe: ['Duração do deslize (ms)', 400], hold: ['Tempo segurando (ms)', 2000] };
export const DEFAULTS = { mode: 'single', delay: 3, interval: 1, unit: 's', jitter: 0, press: {}, cyclePause: 0, stop: 'never', times: 100, minutes: 5 };

export function toPlan(form) {
  const [, standard] = PRESS[form.mode] || ['', 40];

  return {
    mode: form.mode, delay: Math.round(form.delay * 1000), interval: Math.round(form.interval * SCALES[form.unit]), jitter: Math.round(form.jitter),
    press: Math.round(form.press[form.mode] || standard), cyclePause: form.mode === 'sequence' ? Math.round(form.cyclePause * 1000) : 0,
    maxCycles: form.stop === 'times' ? Math.max(1, Math.round(form.times)) : 0, maxMillis: form.stop === 'time' ? Math.max(1000, Math.round(form.minutes * 60000)) : 0,
  };
}

/** Form after a change made in the floating panel. Keeps what the plan does not carry, like the unit and the unused limit. */
export function fromPlan(plan, form) {
  if (!plan.mode) {
    return form;
  }
  const unit = plan.interval === Math.round(form.interval * SCALES[form.unit]) ? form.unit : plan.interval < 1000 ? 'ms' : plan.interval < 60000 ? 's' : 'min';

  return {
    ...form, mode: plan.mode, delay: plan.delay / 1000, interval: plan.interval / SCALES[unit], unit, jitter: plan.jitter, press: { ...form.press, [plan.mode]: plan.press },
    cyclePause: plan.mode === 'sequence' ? plan.cyclePause / 1000 : form.cyclePause,
    stop: plan.maxCycles > 0 ? 'times' : plan.maxMillis > 0 ? 'time' : 'never', times: plan.maxCycles || form.times, minutes: plan.maxMillis ? plan.maxMillis / 60000 : form.minutes,
  };
}
