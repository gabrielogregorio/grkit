import { SENSOR, native } from '../core/native.js';
import { button, format, h, readouts, segmented, setWindow, toast } from '../core/ui.js';
import { Chart, Surface, circle, colors, line, text } from '../core/draw.js';
import { GRAVITY, Smoother, clamp, powerSpectrum } from '../core/math.js';

const VIBRATION_SAMPLES = 512;

export default {
  id: 'motion', title: 'Acelerômetro', icon: 'motion',
  mount(root, life) {
    setWindow({ keepOn: true });
    let mode = 'axes';
    let peak = 0;
    let total = 0;
    let recording = null;
    let linear = [0, 0, 0];
    let trail = [];
    let samples = [];
    let vibration = null;
    let sampleRate = 0;
    const smoother = new Smoother(0.06);
    const chart = new Chart(['x', 'y', 'z'], { seconds: 8, minimumSpan: 4 });
    const totalChart = new Chart(['ink'], { seconds: 8, minimumSpan: 0.5, digits: 2 });
    const ball = new Surface('dial');
    const spectrum = new Surface('chart');
    const values = readouts([['x', 'X (m/s²)'], ['y', 'Y (m/s²)'], ['z', 'Z (m/s²)'], ['total', 'Total'], ['peak', 'Pico'], ['rate', 'Leituras']]);
    const force = readouts([['side', 'Lados'], ['front', 'Frente e trás'], ['peak', 'Pico sem gravidade']]);
    let forcePeak = 0;
    const shake = readouts([['rms', 'Vibração (RMS)'], ['frequency', 'Frequência dominante'], ['rpm', 'Equivale a'], ['class', 'Sensação']]);
    const recordButton = button('Gravar CSV', () => {
      if (!recording) {
        recording = ['time_s,x_ms2,y_ms2,z_ms2'];
        recordButton.textContent = 'Parar e exportar';
        return;
      }
      const text = recording.join('\n');
      recording = null;
      recordButton.textContent = 'Gravar CSV';
      toast(native.export(`grkit-acelerometro-${Date.now()}.csv`, 'text/csv', text) ? 'Salvo em Downloads/GRKit' : 'Não consegui salvar o arquivo.');
    });
    const axesView = h('div', { class: 'body', style: 'padding:0' }, chart.canvas, totalChart.canvas, values.element,
      h('div', { class: 'row' }, button('Zerar pico', () => { peak = 0; }), recordButton));
    const forceView = h('div', { class: 'body', style: 'padding:0' }, ball.canvas, force.element, button('Zerar', () => { forcePeak = 0; trail = []; }),
      h('p', { class: 'note' }, 'Fixe o celular deitado com a ponta para a frente do carro. Mostra curva, freada e arrancada em g.'));
    const shakeView = h('div', { class: 'body', style: 'padding:0' }, spectrum.canvas, shake.element, button('Abrir sismógrafo', () => window.__open('seismo')),
      h('p', { class: 'note' }, 'Apoie o celular na máquina de lavar, no motor ou na mesa. A frequência vezes 60 dá a rotação aproximada.'));
    const holder = h('div', {});
    const show = () => holder.replaceChildren({ axes: axesView, force: forceView, shake: shakeView }[mode]);

    let arrived = 0;
    let rateStart = null;
    life.sensor(SENSOR.accelerometer, 200, (vector, time) => {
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
      linear = smoother.add(vector, time).map((value) => value / GRAVITY);
      const flat = Math.hypot(linear[0], linear[1]);
      forcePeak = Math.max(forcePeak, flat);
      trail.push([linear[0], linear[1]]);
      trail = trail.slice(-240);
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
        force.set('side', `${format(Math.abs(linear[0]), 2)} g`);
        force.set('front', `${format(Math.abs(linear[1]), 2)} g`);
        force.set('peak', `${format(forcePeak, 2)} g`);
      } else {
        drawVibration(spectrum, vibration);
        if (vibration) {
          const clear = vibration.rms > 0.03;
          shake.set('rms', `${format(vibration.rms, 3)} m/s²`);
          shake.set('frequency', clear ? `${format(vibration.frequency, 1)} Hz` : '-');
          shake.set('rpm', clear ? `${format(vibration.frequency * 60)} rpm` : '-');
          shake.set('class', vibration.rms < 0.03 ? 'Parado' : vibration.rms < 0.3 ? 'Leve' : vibration.rms < 2 ? 'Bem perceptível' : 'Forte');
        }
      }
    });
    root.append(segmented([['axes', 'Gráfico'], ['force', 'Força G'], ['shake', 'Vibração']], mode, (choice) => { mode = choice; show(); }), holder);
    show();
  },
};

function analyse(samples, sampleRate) {
  const window = samples.slice(0, VIBRATION_SAMPLES);
  const spectra = [0, 1, 2].map((axis) => powerSpectrum(window.map((vector) => vector[axis])));
  const bins = spectra[0].map((power, index) => power + spectra[1][index] + spectra[2][index]);
  const width = sampleRate / VIBRATION_SAMPLES;
  const first = Math.ceil(2 / width);
  let strongest = first;
  let power = 0;
  for (let index = first; index < bins.length; index += 1) {
    power += bins[index];
    if (bins[index] > bins[strongest]) {
      strongest = index;
    }
  }

  return { bins, width, frequency: strongest * width, rms: Math.sqrt(power) };
}

function drawVibration(surface, vibration) {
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
    text(context, `${format(top * part)} Hz`, surface.width * part, surface.height - 9, { size: 12, color: palette.mute });
  }
}

function drawForce(surface, [x, y], trail) {
  const context = surface.begin();
  const palette = colors();
  const middle = surface.width / 2;
  const radius = middle - 10;
  circle(context, middle, middle, radius, { fill: palette.panel, stroke: palette.line });
  for (const g of [0.25, 0.5, 0.75]) {
    circle(context, middle, middle, radius * g, { stroke: palette.line });
    text(context, `${format(g, 2)} g`, middle + 4, middle - radius * g + 10, { size: 12, color: palette.mute, align: 'left' });
  }
  line(context, middle - radius, middle, middle + radius, middle, palette.line);
  line(context, middle, middle - radius, middle, middle + radius, palette.line);
  const place = (value) => clamp(value, -1, 1) * radius;
  context.beginPath();
  trail.forEach(([tx, ty], index) => {
    if (index === 0) {
      context.moveTo(middle + place(tx), middle - place(ty));
    } else {
      context.lineTo(middle + place(tx), middle - place(ty));
    }
  });
  context.strokeStyle = palette.mute;
  context.lineWidth = 1.5;
  context.stroke();
  circle(context, middle + place(x), middle - place(y), 14, { fill: palette.accent });
}
