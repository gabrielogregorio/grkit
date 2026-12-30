import type { Pen, Size } from '@/shared/drawing/pen';
import { clamp } from '@/shared/math/angles';
import { MIC_RATE } from '@/shared/sound/microphone';
import type { Palette } from '@/shared/theme/palette';

const [LOWEST, HIGHEST, BARS] = [40, 20000, 96];
const LABELS = [
  [100, '100 Hz'],
  [1000, '1 kHz'],
  [10000, '10 kHz'],
] as const;

/** Bars at equal musical distances, each as tall as its strongest frequency. */
export function drawSpectrum(pen: Pen, { width, height }: Size, bins: Float64Array | null, palette: Palette): void {
  const reach = Math.log(HIGHEST / LOWEST);
  const step = width / BARS;
  const binOf = (bar: number): number => (LOWEST * Math.exp((bar / BARS) * reach) * (bins?.length ?? 0) * 2) / MIC_RATE;
  for (let bar = 0; bins && bar < BARS; bar += 1) {
    const from = Math.floor(binOf(bar));
    const power = Math.max(...bins.subarray(from, Math.max(from + 1, Math.floor(binOf(bar + 1)))));
    const size = clamp((10 * Math.log10(power + 1e-12) + 110) / 100, 0, 1) * (height - 24);
    pen.box({ x: bar * step, y: height - 20 - size, width: step - 0.5, height: size }, { fill: palette.mark });
  }
  LABELS.forEach(([hertz, label]) =>
    pen.text(
      label,
      { x: (Math.log(hertz / LOWEST) / reach) * width, y: height - 9 },
      { size: 12, color: palette.mute },
    ),
  );
}
