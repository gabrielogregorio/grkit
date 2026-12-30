import { ChartHistory } from '@/shared/chart/chart-history';
import type { Receiver } from './receiver';

export const CHART_SECONDS = 6;

/** What the screen shows of a receiver at work. */
export class Reception {
  private readonly history = new ChartHistory(CHART_SECONDS);
  /** From the clock of the page to the clock of the readings, in milliseconds. */
  private clock: number | null = null;

  constructor(readonly receiver: Receiver) {}

  /** A new level, at a time of the clock of the readings. */
  add(value: number, time: number): void {
    this.clock = time - performance.now();
    this.history.add(time / 1000, [value]);
  }

  view() {
    const { found, reader, slicer } = this.receiver;
    const heard = this.clock === null ? null : reader.read(performance.now() + this.clock);

    return {
      found,
      busy: reader.busy,
      on: slicer.on,
      middle: found ? slicer.middle : undefined,
      text: heard?.text ?? '',
      code: heard?.code ?? '',
      unit: heard?.unit ?? 0,
      points: this.history.view(),
    };
  }
}

export type ReceptionView = ReturnType<Reception['view']>;
