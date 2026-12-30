import { ensurePermission, native } from '../core/native.js';
import { button, format, h, preferences, readouts, segmented, setWindow, sheet, toast } from '../core/ui.js';
import { Chart, Surface, colors, line, text } from '../core/draw.js';
import { clamp, detectPitch, nearestNote, powerSpectrum, soundLevel } from '../core/math.js';

const SAMPLE_RATE = 44100;
// Android CDD: 94 dB SPL reads RMS 520 on the unprocessed source; 90 dB SPL reads RMS 2500 on the voice source.
const FULL_SCALE_DB = { unprocessed: 94 - 20 * Math.log10(520 / 32768), voice: 90 - 20 * Math.log10(2500 / 32768) };
const PLACES = [[30, 'Quarto silencioso'], [45, 'Casa quieta'], [60, 'Conversa'], [70, 'Rua, restaurante'], [85, 'Trânsito pesado'], [100, 'Prejudica a audição em exposição longa'], [Infinity, 'Prejudica a audição em minutos']];

export default {
  id: 'sound', title: 'Som e afinador', icon: 'sound',
  mount(root, life) {
    setWindow({ keepOn: true });
    let mode = preferences.get('soundMode', 'level');
    let correction = preferences.get('soundCorrection', 0);
    let reference = preferences.get('tuningReference', 440);
    let source = '';
    let lastBlock = '';
    let level = 0;
    let peak = 0;
    let energy = 0;
    let blocks = 0;
    let bins = null;
    let pitch = null;
    let missed = 0;
    let shownCents = 0;
    const chart = new Chart(['accent'], { seconds: 30, minimumSpan: 30, digits: 0, floor: 0 });
    const spectrum = new Surface('chart');
    const tuner = new Surface('dial');
    const number = h('div', { class: 'big' }, '-', h('i', {}, 'dBA'));
    const place = h('p', { class: 'center' });
    const values = readouts([['peak', 'Pico'], ['mean', 'Média (Leq)'], ['tone', 'Tom mais forte']]);
    const started = h('p', { class: 'note center' });
    const clearLevel = () => {
      peak = 0;
      energy = 0;
      blocks = 0;
      chart.points = [];
      started.textContent = `Pico e média desde ${new Date().toLocaleTimeString('pt-BR')}`;
    };
    clearLevel();
    const signed = () => `${correction > 0 ? '+' : ''}${format(correction, correction % 1 ? 1 : 0)} dB`;
    const correctButton = button('', () => sheet('Corrigir a leitura', (close) => {
      const amount = h('b', {}, signed());
      const change = (value) => {
        correction = clamp(value, -40, 40);
        preferences.set('soundCorrection', correction);
        amount.textContent = signed();
        labelCorrection();
        clearLevel();
      };

      return [
        h('p', { class: 'note' }, 'Compare com um decibelímetro de verdade, lado a lado e com um som constante. Ajuste até os dois marcarem igual. Sem aparelho para comparar, deixe em 0.'),
        h('div', { class: 'big' }, correctedNow, h('i', {}, 'dBA')),
        h('p', { class: 'center' }, 'Correção: ', amount),
        h('div', { class: 'row' }, button('− 1', () => change(correction - 1)), button('+ 1', () => change(correction + 1)), button('Zerar correção', () => change(0))),
        button('Pronto', close, 'primary'),
      ];
    }));
    const correctedNow = h('span', {}, '-');
    const labelCorrection = () => { correctButton.textContent = correction ? `Corrigir (${signed()})` : 'Corrigir'; };
    labelCorrection();
    const levelView = h('div', { class: 'body', style: 'padding:0' }, number, place, chart.canvas, spectrum.canvas, values.element, started,
      h('div', { class: 'row' }, button('Zerar pico e média', () => { clearLevel(); toast('Pico, média e gráfico recomeçaram agora.'); }), correctButton),
      h('p', { class: 'note' }, 'Leitura aproximada pela sensibilidade que o Android exige do microfone. O erro típico passa de 5 dB e barulho muito alto satura. Não vale como laudo.'));
    const tunerView = h('div', { class: 'body', style: 'padding:0' }, tuner.canvas,
      h('p', { class: 'note center' }, 'Referência de afinação'),
      segmented([[440, 'Lá 440 (padrão)'], [432, 'Lá 432'], [415, 'Lá 415']], reference, (value) => { reference = value; preferences.set('tuningReference', value); }),
      h('p', { class: 'note' }, 'Toque uma nota por vez, perto do microfone (borda de baixo). Vai de 65 Hz a 2500 Hz.'));
    const holder = h('div', {});
    const show = () => holder.replaceChildren(mode === 'level' ? levelView : tunerView);

    const start = async () => {
      if (!(await ensurePermission('RECORD_AUDIO'))) {
        toast('Sem o microfone esta ferramenta não funciona.');
        return;
      }
      if (life.open) {
        source = native.micStart();
        if (!source) {
          toast('O microfone está ocupado por outro app.');
        }
      }
    };
    start();
    life.native('resume', start);
    life.onClose(() => native.micStop());

    life.frame((time) => {
      const block = source ? native.micRead() : '';
      const split = block.indexOf(',');
      const blockId = block.slice(0, split);
      if (block && blockId !== lastBlock) {
        lastBlock = blockId;
        const samples = Float64Array.from(block.slice(split + 1).split(','), (value) => value / 32768);
        if (mode === 'level') {
          bins = powerSpectrum(samples);
          level = Math.max(0, soundLevel(bins, SAMPLE_RATE, true) + FULL_SCALE_DB[source] + correction);
          peak = Math.max(peak, level);
          energy += 10 ** (level / 10);
          blocks += 1;
          chart.add(time / 1000, [level]);
        } else {
          const found = detectPitch(samples, SAMPLE_RATE);
          missed = found ? 0 : missed + 1;
          pitch = found || (missed > 12 ? null : pitch);
        }
      }
      if (mode === 'level') {
        number.firstChild.data = blocks ? format(level) : '-';
        correctedNow.textContent = number.firstChild.data;
        place.textContent = blocks ? PLACES.find(([limit]) => level <= limit)[1] : '';
        values.set('peak', `${format(peak)} dBA`);
        values.set('mean', blocks ? `${format(10 * Math.log10(energy / blocks))} dBA` : '-');
        chart.draw();
        if (bins) {
          let strongest = 1;
          bins.forEach((power, index) => { if (power > bins[strongest]) { strongest = index; } });
          values.set('tone', `${format((strongest * SAMPLE_RATE) / 2048)} Hz`);
          drawSpectrum(spectrum, bins);
        }
      } else {
        const note = pitch ? nearestNote(pitch.frequency, reference) : null;
        shownCents += ((note ? note.cents : 0) - shownCents) * 0.25;
        drawTuner(tuner, note, pitch, shownCents);
      }
    });
    root.append(segmented([['level', 'Decibelímetro'], ['tuner', 'Afinador']], mode, (choice) => { mode = choice; preferences.set('soundMode', choice); show(); }), holder);
    show();
  },
};

function drawSpectrum(surface, bins) {
  const context = surface.begin();
  const palette = colors();
  const { width, height } = surface;
  const position = (hertz) => (Math.log10(hertz / 40) / Math.log10(20000 / 40)) * width;
  context.fillStyle = palette.z;
  for (let index = 2; index < bins.length; index += 1) {
    const decibels = 10 * Math.log10(bins[index] + 1e-12);
    const size = clamp((decibels + 110) / 100, 0, 1) * (height - 24);
    const x = position((index * SAMPLE_RATE) / 2048);
    const next = position(((index + 1) * SAMPLE_RATE) / 2048);
    context.fillRect(x, height - 20 - size, Math.max(1, next - x - 0.5), size);
  }
  for (const hertz of [100, 1000, 10000]) {
    text(context, hertz < 1000 ? `${hertz} Hz` : `${hertz / 1000} kHz`, position(hertz), height - 9, { size: 12, color: palette.mute });
  }
}

function drawTuner(surface, note, pitch, cents) {
  const context = surface.begin();
  const palette = colors();
  const middle = surface.width / 2;
  const radius = middle - 16;
  const center = middle + 20;
  const tuned = note && Math.abs(note.cents) < 5;
  const color = !note ? palette.line : tuned ? palette.ok : palette.accent;
  for (let mark = -50; mark <= 50; mark += 5) {
    const angle = (mark / 50) * 1.05 - Math.PI / 2;
    const inner = radius - (mark % 25 === 0 ? 26 : 14);
    line(context, middle + Math.cos(angle) * inner, center + Math.sin(angle) * inner, middle + Math.cos(angle) * radius, center + Math.sin(angle) * radius, mark === 0 ? palette.ink : palette.mute, mark === 0 ? 4 : 1.5);
  }
  const angle = (clamp(cents, -50, 50) / 50) * 1.05 - Math.PI / 2;
  line(context, middle + Math.cos(angle) * radius * 0.52, center + Math.sin(angle) * radius * 0.52, middle + Math.cos(angle) * (radius - 30), center + Math.sin(angle) * (radius - 30), color, 5);
  text(context, note ? note.name : '-', middle, center - 10, { size: 78, weight: 500, color: note ? palette.ink : palette.mute });
  text(context, note ? `${note.letter}${note.octave}   ${format(pitch.frequency, 1)} Hz` : 'toque uma nota', middle, center + 54, { size: 18, color: palette.mute });
  if (note) {
    text(context, tuned ? 'afinado' : `${format(Math.abs(note.cents))} cents ${note.cents > 0 ? 'acima' : 'abaixo'}`, middle, center + 88, { size: 20, weight: 500, color });
  }
}
