import { useState } from 'react';
import { ChartHistory } from '@/shared/chart/chart-history';
import { axesOf } from '@/shared/math/axes';
import { Smoother } from '@/shared/math/smoother';
import type { Axes } from '@/shared/math/types';
import { SENSOR } from '@/shared/phone/sensor-stream';
import { useReadings } from '@/shared/phone/use-readings';
import { toast } from '@/shared/ui/toast';
import { useSampled } from '@/shared/ui/use-sampled';
import { MetalMeter } from './metal-meter';
import type { MetalOptions } from './metal-options';
import { useMetalAlert } from './use-metal-alert';

export const CHART_SECONDS = 12;
const LESSON_MS = 8000;
const TICK_MS = 50;

export function useMetal(options: MetalOptions, onLearned: (threshold: number) => void) {
  const [engine] = useState(() => {
    const smoother = new Smoother(0.12);
    const history = new ChartHistory(CHART_SECONDS);
    const meter = new MetalMeter(options);
    let field: Axes = [0, 0, 0];
    let peak = 0;

    return {
      meter,
      read: (axes: Axes, seconds: number) => {
        field = axesOf(smoother.add(axes, seconds));
        const change = meter.add(field, seconds);
        if (meter.base) {
          peak = Math.max(peak, change);
          history.add(seconds, [change]);
        }
      },
      zero: () => {
        meter.restart();
        peak = 0;
      },
      forgetPeak: () => {
        peak = 0;
      },
      view: () => ({
        field,
        peak,
        points: history.view(),
        change: meter.change,
        base: meter.base?.total ?? null,
        now: performance.now(),
      }),
    };
  });
  const [lessonEnds, setLessonEnds] = useState<number | null>(null);
  const available = useReadings(SENSOR.magnetic, 50, (values, seconds) => {
    engine.meter.setOptions(options);
    engine.read(axesOf(values), seconds);
  });
  const view = useSampled(TICK_MS, () => {
    if (lessonEnds !== null && performance.now() >= lessonEnds) {
      setLessonEnds(null);
      const found = engine.meter.endLesson();
      engine.forgetPeak();
      if (found !== null) {
        onLearned(found);
      }
    }

    return engine.view();
  });
  const learning = lessonEnds !== null;
  const alert = view.base !== null && !learning && view.change > options.threshold;
  useMetalAlert(alert ? view.change - options.threshold : null, options);

  return {
    ...view,
    available,
    alert,
    /** Seconds left, or null when it is not learning. */
    lesson: lessonEnds === null ? null : Math.max(0, Math.ceil((lessonEnds - view.now) / 1000)),
    zero: () => {
      engine.zero();
      setLessonEnds(null);
    },
    learn: () => {
      if (view.base === null) {
        toast('Espere a leitura do ambiente terminar.');
      } else if (!learning) {
        engine.meter.startLesson();
        setLessonEnds(performance.now() + LESSON_MS);
      }
    },
  };
}
