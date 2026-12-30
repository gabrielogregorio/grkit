// The form of the page (seconds, units) and the plan the service runs (milliseconds).
import type { TapPlan } from '@/shared/phone/answers';
import type { TapForm, TapMode } from './settings';

const SCALES: Readonly<Record<TapForm['unit'], number>> = { ms: 1, s: 1000, min: 60000 };
const TOUCH = { label: 'Duração do toque (ms)', standard: 40 };
const PRESS: Readonly<Partial<Record<TapMode, { label: string; standard: number }>>> = {
  swipe: { label: 'Duração do deslize (ms)', standard: 400 },
  hold: { label: 'Tempo segurando (ms)', standard: 2000 },
};

export function pressOf(form: Pick<TapForm, 'mode' | 'press'>): {
  readonly label: string;
  readonly milliseconds: number;
} {
  const { label, standard } = PRESS[form.mode] ?? TOUCH;

  return { label, milliseconds: form.press[form.mode] ?? standard };
}

export function toPlan(form: TapForm): TapPlan {
  return {
    mode: form.mode,
    delay: Math.round(form.delay * 1000),
    interval: Math.round(form.interval * SCALES[form.unit]),
    jitter: Math.round(form.jitter),
    press: Math.round(pressOf(form).milliseconds),
    cyclePause: form.mode === 'sequence' ? Math.round(form.cyclePause * 1000) : 0,
    maxCycles: form.stop === 'times' ? Math.max(1, Math.round(form.times)) : 0,
    maxMillis: form.stop === 'time' ? Math.max(1000, Math.round(form.minutes * 60000)) : 0,
  };
}

function unitFor(interval: number, form: TapForm): TapForm['unit'] {
  if (interval === Math.round(form.interval * SCALES[form.unit])) {
    return form.unit;
  }
  if (interval < SCALES.s) {
    return 'ms';
  }

  return interval < SCALES.min ? 's' : 'min';
}

function stopOf(plan: TapPlan): TapForm['stop'] {
  if (plan.maxCycles > 0) {
    return 'times';
  }

  return plan.maxMillis > 0 ? 'time' : 'never';
}

/** Form after a change made in the floating panel. Keeps what the plan does not carry, like the unit and the unused limit. */
export function fromPlan(plan: TapPlan | null, form: TapForm): TapForm {
  if (!plan) {
    return form;
  }
  const unit = unitFor(plan.interval, form);

  return {
    mode: plan.mode,
    delay: plan.delay / 1000,
    interval: plan.interval / SCALES[unit],
    unit,
    jitter: plan.jitter,
    press: { ...form.press, [plan.mode]: plan.press },
    cyclePause: plan.mode === 'sequence' ? plan.cyclePause / 1000 : form.cyclePause,
    stop: stopOf(plan),
    times: plan.maxCycles || form.times,
    minutes: plan.maxMillis ? plan.maxMillis / 60000 : form.minutes,
  };
}
