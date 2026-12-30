import { SENSOR } from '../core/native.ts';
import { button, format, h, readouts, segmented, saveText, setWindow, type Tool } from '../core/ui.ts';
import { Chart, Surface, circle, colors, line, polyline, text } from '../core/draw.ts';
import { GRAVITY, Smoother, clamp, powerSpectrum } from '../core/math.ts';
import type { Axes, Point } from '../core/types.ts';
import { AXIS_ORDER, at, axesOf } from '../core/vectors.ts';

const VIBRATION_SAMPLES = 512;
const TRAIL_POINTS = 240;
const STILL_RMS = 0.03;
const MODES = [
  ['axes', 'Gráfico'],
  ['force', 'Força G'],
  ['shake', 'Vibração'],
] as const;
type Mode = (typeof MODES)[number][0];
interface Spectrum {
  readonly bins: readonly number[];
  readonly width: number;
  readonly frequency: number;
  readonly rms: number;
}

function feelingOf(rms: number): string {
  if (rms < STILL_RMS) {
    return 'Parado';
  }
  if (rms < 0.3) {
    return 'Leve';
  }

  return rms < 2 ? 'Bem perceptível' : 'Forte';
}

export const motionTool: Tool = {
  id: 'motion',
  title: 'Acelerômetro',
  icon: 'motion',
  mount(root, life) {
    setWindow({ keepOn: true });
    let mode: Mode = 'axes';
    let peak = 0;
    let total = 0;
    let recording: string[] | null = null;
    let linear: Point = { x: 0, y: 0 };
    let trail: Point[] = [];
    let samples: Axes[] = [];
    let vibration: Spectrum | null = null;
    let sampleRate = 0;
    const smoother = new Smoother(0.06);
    const chart = new Chart(['x', 'y', 'z'], { seconds: 8, minimumSpan: 4 });
    const totalChart = new Chart(['ink'], { seconds: 8, minimumSpan: 0.5, digits: 2 });
    const ball = new Surface('dial');
    const spectrum = new Surface('chart');
    const values = readouts([
      ['x', 'X (m/s²)'],
      ['y', 'Y (m/s²)'],
      ['z', 'Z (m/s²)'],
      ['total', 'Total'],
      ['peak', 'Pico'],
      ['rate', 'Leituras'],
    ]);
    const force = readouts([
      ['side', 'Lados'],
      ['front', 'Frente e trás'],
      ['peak', 'Pico sem gravidade'],
    ]);
    let forcePeak = 0;
    const shake = readouts([
      ['rms', 'Vibração (RMS)'],
      ['frequency', 'Frequência dominante'],
      ['rpm', 'Equivale a'],
      ['class', 'Sensação'],
    ]);
    const recordButton = button('Gravar CSV', () => {
      if (!recording) {
        recording = ['time_s,x_ms2,y_ms2,z_ms2'];
        recordButton.textContent = 'Parar e exportar';

        return;
      }
      const csv = recording.join('\n');
      recording = null;
      recordButton.textContent = 'Gravar CSV';
      saveText(`grkit-acelerometro-${Date.now()}.csv`, 'text/csv', csv);
    });
    const axesView = h(
      'div',
      { class: 'body', style: 'padding:0' },
      chart.canvas,
      totalChart.canvas,
      values.element,
      h(
        'div',
        { class: 'row' },
        button('Zerar pico', () => {
          peak = 0;
        }),
        recordButton,
      ),
    );
    const forceView = h(
      'div',
      { class: 'body', style: 'padding:0' },
      ball.canvas,
      force.element,
      button('Zerar', () => {
        forcePeak = 0;
        trail = [];
      }),
      h(
        'p',
        { class: 'note' },
        'Fixe o celular deitado com a ponta para a frente do carro. Mostra curva, freada e arrancada em g.',
      ),
    );
    const shakeView = h(
      'div',
      { class: 'body', style: 'padding:0' },
      spectrum.canvas,
      shake.element,
      button('Abrir sismógrafo', () => window.__open('seismo')),
      h(
        'p',
        { class: 'note' },
        'Apoie o celular na máquina de lavar, no motor ou na mesa. A frequência vezes 60 dá a rotação aproximada.',
      ),
    );
    const holder = h('div');
    const views: Readonly<Record<Mode, HTMLElement>> = { axes: axesView, force: forceView, shake: shakeView };
    const show = (): void => holder.replaceChildren(views[mode]);

    let arrived = 0;
    let rateStart: number | null = null;
    life.sensor(SENSOR.accelerometer, 200, (reading, time) => {
      const vector = axesOf(reading);
      arrived += 1;
      rateStart ??= time;
      if (time - rateStart >= 1) {
        sampleRate = arrived / (time - rateStart);
        arrived = 0;
        rateStart = time;
      }
      total = Math.hypot(...vector) / GRAVITY;
      peak = Math.max(peak, total);
      chart.add(time, vector);
      totalChart.add(time, [total]);
      if (recording) {
        recording.push([time.toFixed(4), ...vector].join(','));
      }
      samples.push(vector);
      if (samples.length >= VIBRATION_SAMPLES) {
        if (mode === 'shake' && sampleRate > 0) {
          vibration = analyse(samples, sampleRate);
        }
        samples = samples.slice(VIBRATION_SAMPLES / 2);
      }
      values.set('x', format(vector[0], 2));
      values.set('y', format(vector[1], 2));
      values.set('z', format(vector[2], 2));
    });
    life.sensor(SENSOR.linear, 60, (vector, time) => {
      const [x, y] = axesOf(smoother.add(vector, time));
      linear = { x: x / GRAVITY, y: y / GRAVITY };
      forcePeak = Math.max(forcePeak, Math.hypot(linear.x, linear.y));
      trail = [...trail, linear].slice(-TRAIL_POINTS);
    });
    life.frame(() => {
      if (mode === 'axes') {
        chart.draw();
        totalChart.draw();
        values.set('total', `${format(total, 2)} g`);
        values.set('peak', `${format(peak, 2)} g`);
        values.set('rate', `${format(sampleRate)} por s`);
      } else if (mode === 'force') {
        drawForce(ball, linear, trail);
        force.set('side', `${format(Math.abs(linear.x), 2)} g`);
        force.set('front', `${format(Math.abs(linear.y), 2)} g`);
        force.set('peak', `${format(forcePeak, 2)} g`);
      } else {
        drawVibration(spectrum, vibration);
        if (vibration) {
          const clear = vibration.rms > STILL_RMS;
          shake.set('rms', `${format(vibration.rms, 3)} m/s²`);
          shake.set('frequency', clear ? `${format(vibration.frequency, 1)} Hz` : '-');
          shake.set('rpm', clear ? `${format(vibration.frequency * 60)} rpm` : '-');
          shake.set('class', feelingOf(vibration.rms));
        }
      }
    });
    root.append(
      segmented(MODES, mode, (choice) => {
        mode = choice;
        show();
      }),
      holder,
    );
    show();
  },
};

function analyse(samples: readonly Axes[], sampleRate: number): Spectrum {
  const window = samples.slice(0, VIBRATION_SAMPLES);
  const spectra = AXIS_ORDER.map((axis) => powerSpectrum(window.map((vector) => vector[axis])));
  const bins = Array.from({ length: VIBRATION_SAMPLES / 2 }, (_, index) =>
    spectra.reduce((sum, spectrum) => sum + at(spectrum, index), 0),
  );
  const width = sampleRate / VIBRATION_SAMPLES;
  // Under 2 Hz it is the hand, not the machine.
  const audible = bins.slice(Math.ceil(2 / width));
  const strongest = bins.length - audible.length + audible.indexOf(Math.max(...audible));

  return { bins, width, frequency: strongest * width, rms: Math.sqrt(audible.reduce((sum, power) => sum + power, 0)) };
}

function drawVibration(surface: Surface, vibration: Spectrum | null): void {
  const context = surface.begin();
  const palette = colors();
  if (!vibration) {
    text(context, 'Medindo por alguns segundos', surface.width / 2, surface.height / 2, { color: palette.mute });

    return;
  }
  const high = Math.max(...vibration.bins, 1e-5);
  const step = surface.width / vibration.bins.length;
  context.fillStyle = palette.accent;
  vibration.bins.forEach((power, index) => {
    const size = Math.sqrt(power / high) * (surface.height - 34);
    context.fillRect(index * step, surface.height - 20 - size, Math.max(1, step - 0.5), size);
  });
  const top = vibration.bins.length * vibration.width;
  for (const part of [0.25, 0.5, 0.75]) {
    text(context, `${format(top * part)} Hz`, surface.width * part, surface.height - 9, {
      size: 12,
      color: palette.mute,
    });
  }
}

function drawForce(surface: Surface, { x, y }: Point, trail: readonly Point[]): void {
  const context = surface.begin();
  const palette = colors();
  const middle = surface.width / 2;
  const radius = middle - 10;
  circle(context, middle, middle, radius, { fill: palette.panel, stroke: palette.line });
  for (const g of [0.25, 0.5, 0.75]) {
    circle(context, middle, middle, radius * g, { stroke: palette.line });
    text(context, `${format(g, 2)} g`, middle + 4, middle - radius * g + 10, {
      size: 12,
      color: palette.mute,
      align: 'left',
    });
  }
  line(context, middle - radius, middle, middle + radius, middle, palette.line);
  line(context, middle, middle - radius, middle, middle + radius, palette.line);
  const place = (value: number): number => clamp(value, -1, 1) * radius;
  polyline(
    context,
    trail.map((point) => ({ x: middle + place(point.x), y: middle - place(point.y) })),
  );
  context.strokeStyle = palette.mute;
  context.lineWidth = 1.5;
  context.stroke();
  circle(context, middle + place(x), middle - place(y), 14, { fill: palette.accent });
}
