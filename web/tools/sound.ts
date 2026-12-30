import { ensurePermission, native } from '../core/native.ts';
import { preferences } from '../core/settings.ts';
import { bigNumber, button, format, h, readouts, segmented, setWindow, sheet, toast, type Tool } from '../core/ui.ts';
import { Chart, Surface, colors, line, text } from '../core/draw.ts';
import {
  clamp,
  detectPitch,
  nearestNote,
  powerSpectrum,
  soundLevel,
  type Note,
  type Pitch,
  type Samples,
} from '../core/math.ts';
import { MIC_RATE, readMicrophone } from '../core/microphone.ts';
import { at } from '../core/vectors.ts';

// Android CDD: 94 dB SPL reads RMS 520 on the unprocessed source; 90 dB SPL reads RMS 2500 on the voice source.
const FULL_SCALE_DB = { unprocessed: 94 - 20 * Math.log10(520 / 32768), voice: 90 - 20 * Math.log10(2500 / 32768) };
/** Looks without a note before the tuner lets the last one go. */
const PATIENCE = 12;
const MODES = [
  ['level', 'Decibelímetro'],
  ['tuner', 'Afinador'],
] as const;
const REFERENCES = [
  [440, 'Lá 440 (padrão)'],
  [432, 'Lá 432'],
  [415, 'Lá 415'],
] as const;
const PLACES = [
  { limit: 30, name: 'Quarto silencioso' },
  { limit: 45, name: 'Casa quieta' },
  { limit: 60, name: 'Conversa' },
  { limit: 70, name: 'Rua, restaurante' },
  { limit: 85, name: 'Trânsito pesado' },
  { limit: 100, name: 'Prejudica a audição em exposição longa' },
];
const placeFor = (level: number): string =>
  PLACES.find(({ limit }) => level <= limit)?.name ?? 'Prejudica a audição em minutos';

export const soundTool: Tool = {
  id: 'sound',
  title: 'Som e afinador',
  icon: 'sound',
  mount(root, life) {
    setWindow({ keepOn: true });
    let mode = preferences.get('soundMode');
    let correction = preferences.get('soundCorrection');
    let reference = preferences.get('tuningReference');
    let source = '';
    let lastBlock = -1;
    let level = 0;
    let peak = 0;
    let energy = 0;
    let blocks = 0;
    let bins: Float64Array | null = null;
    let pitch: Pitch | null = null;
    let missed = 0;
    let shownCents = 0;
    const chart = new Chart(['accent'], { seconds: 30, minimumSpan: 30, digits: 0, floor: 0 });
    const spectrum = new Surface('chart');
    const tuner = new Surface('dial');
    const number = bigNumber('dBA');
    const place = h('p', { class: 'center' });
    const values = readouts([
      ['peak', 'Pico'],
      ['mean', 'Média (Leq)'],
      ['tone', 'Tom mais forte'],
    ]);
    const started = h('p', { class: 'note center' });
    const clearLevel = (): void => {
      peak = 0;
      energy = 0;
      blocks = 0;
      chart.clear();
      started.textContent = `Pico e média desde ${new Date().toLocaleTimeString('pt-BR')}`;
    };
    clearLevel();
    const signed = (): string => `${correction > 0 ? '+' : ''}${format(correction, correction % 1 ? 1 : 0)} dB`;
    const corrected = bigNumber('dBA');
    const correctButton = button('', () =>
      sheet('Corrigir a leitura', (close) => {
        const amount = h('b', {}, signed());
        const change = (value: number): void => {
          correction = clamp(value, -40, 40);
          preferences.set('soundCorrection', correction);
          amount.textContent = signed();
          labelCorrection();
          clearLevel();
        };

        return [
          h(
            'p',
            { class: 'note' },
            'Compare com um decibelímetro de verdade, lado a lado e com um som constante. Ajuste até os dois marcarem igual. Sem aparelho para comparar, deixe em 0.',
          ),
          corrected.element,
          h('p', { class: 'center' }, 'Correção: ', amount),
          h(
            'div',
            { class: 'row' },
            button('− 1', () => change(correction - 1)),
            button('+ 1', () => change(correction + 1)),
            button('Zerar correção', () => change(0)),
          ),
          button('Pronto', close, 'primary'),
        ];
      }),
    );
    const labelCorrection = (): void => {
      correctButton.textContent = correction ? `Corrigir (${signed()})` : 'Corrigir';
    };
    labelCorrection();
    const levelView = h(
      'div',
      { class: 'body', style: 'padding:0' },
      number.element,
      place,
      chart.canvas,
      spectrum.canvas,
      values.element,
      started,
      h(
        'div',
        { class: 'row' },
        button('Zerar pico e média', () => {
          clearLevel();
          toast('Pico, média e gráfico recomeçaram agora.');
        }),
        correctButton,
      ),
      h(
        'p',
        { class: 'note' },
        'Leitura aproximada pela sensibilidade que o Android exige do microfone. O erro típico passa de 5 dB e barulho muito alto satura. Não vale como laudo.',
      ),
    );
    const tunerView = h(
      'div',
      { class: 'body', style: 'padding:0' },
      tuner.canvas,
      h('p', { class: 'note center' }, 'Referência de afinação'),
      segmented<number>(REFERENCES, reference, (value) => {
        reference = value;
        preferences.set('tuningReference', value);
      }),
      h('p', { class: 'note' }, 'Toque uma nota por vez, perto do microfone (borda de baixo). Vai de 65 Hz a 2500 Hz.'),
    );
    const holder = h('div');
    const show = (): void => holder.replaceChildren(mode === 'level' ? levelView : tunerView);

    const start = async (): Promise<void> => {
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
    void start();
    life.native('resume', () => void start());
    life.onClose(() => native.micStop());

    life.frame((time) => {
      const block = source ? readMicrophone() : null;
      if (block && block.number !== lastBlock) {
        lastBlock = block.number;
        if (mode === 'level') {
          bins = powerSpectrum(block.samples);
          const scale = source === 'unprocessed' ? FULL_SCALE_DB.unprocessed : FULL_SCALE_DB.voice;
          level = Math.max(0, soundLevel(bins, MIC_RATE, true) + scale + correction);
          peak = Math.max(peak, level);
          energy += 10 ** (level / 10);
          blocks += 1;
          chart.add(time / 1000, [level]);
        } else {
          const found = detectPitch(block.samples, MIC_RATE);
          missed = found ? 0 : missed + 1;
          pitch = found ?? (missed > PATIENCE ? null : pitch);
        }
      }
      if (mode === 'level') {
        const shown = blocks ? format(level) : '-';
        number.set(shown);
        corrected.set(shown);
        place.textContent = blocks ? placeFor(level) : '';
        values.set('peak', `${format(peak)} dBA`);
        values.set('mean', blocks ? `${format(10 * Math.log10(energy / blocks))} dBA` : '-');
        chart.draw();
        if (bins) {
          const strongest = bins.indexOf(Math.max(...bins));
          values.set('tone', `${format((strongest * MIC_RATE) / 2048)} Hz`);
          drawSpectrum(spectrum, bins);
        }
      } else {
        const heard = pitch && { note: nearestNote(pitch.frequency, reference), frequency: pitch.frequency };
        shownCents += ((heard?.note.cents ?? 0) - shownCents) * 0.25;
        drawTuner(tuner, heard, shownCents);
      }
    });
    root.append(
      segmented(MODES, mode, (choice) => {
        mode = choice;
        preferences.set('soundMode', choice);
        show();
      }),
      holder,
    );
    show();
  },
};

function drawSpectrum(surface: Surface, bins: Samples): void {
  const context = surface.begin();
  const palette = colors();
  const { width, height } = surface;
  const position = (hertz: number): number => (Math.log10(hertz / 40) / Math.log10(20000 / 40)) * width;
  context.fillStyle = palette.z;
  for (let index = 2; index < bins.length; index += 1) {
    const decibels = 10 * Math.log10(at(bins, index) + 1e-12);
    const size = clamp((decibels + 110) / 100, 0, 1) * (height - 24);
    const x = position((index * MIC_RATE) / 2048);
    const next = position(((index + 1) * MIC_RATE) / 2048);
    context.fillRect(x, height - 20 - size, Math.max(1, next - x - 0.5), size);
  }
  for (const hertz of [100, 1000, 10000]) {
    text(context, hertz < 1000 ? `${hertz} Hz` : `${hertz / 1000} kHz`, position(hertz), height - 9, {
      size: 12,
      color: palette.mute,
    });
  }
}

interface Heard {
  readonly note: Note;
  readonly frequency: number;
}

function tuningText(cents: number, tuned: boolean): string {
  return tuned ? 'afinado' : `${format(Math.abs(cents))} cents ${cents > 0 ? 'acima' : 'abaixo'}`;
}

function drawTuner(surface: Surface, heard: Heard | null, cents: number): void {
  const context = surface.begin();
  const palette = colors();
  const middle = surface.width / 2;
  const radius = middle - 16;
  const center = middle + 20;
  const tuned = heard !== null && Math.abs(heard.note.cents) < 5;
  const active = tuned ? palette.ok : palette.accent;
  const color = heard ? active : palette.line;
  for (let mark = -50; mark <= 50; mark += 5) {
    const angle = (mark / 50) * 1.05 - Math.PI / 2;
    const inner = radius - (mark % 25 === 0 ? 26 : 14);
    line(
      context,
      middle + Math.cos(angle) * inner,
      center + Math.sin(angle) * inner,
      middle + Math.cos(angle) * radius,
      center + Math.sin(angle) * radius,
      mark === 0 ? palette.ink : palette.mute,
      mark === 0 ? 4 : 1.5,
    );
  }
  const angle = (clamp(cents, -50, 50) / 50) * 1.05 - Math.PI / 2;
  line(
    context,
    middle + Math.cos(angle) * radius * 0.52,
    center + Math.sin(angle) * radius * 0.52,
    middle + Math.cos(angle) * (radius - 30),
    center + Math.sin(angle) * (radius - 30),
    color,
    5,
  );
  if (!heard) {
    text(context, '-', middle, center - 10, { size: 78, weight: 500, color: palette.mute });
    text(context, 'toque uma nota', middle, center + 54, { size: 18, color: palette.mute });

    return;
  }
  const { note, frequency } = heard;
  text(context, note.name, middle, center - 10, { size: 78, weight: 500 });
  text(context, `${note.letter}${note.octave}   ${format(frequency, 1)} Hz`, middle, center + 54, {
    size: 18,
    color: palette.mute,
  });
  text(context, tuningText(note.cents, tuned), middle, center + 88, { size: 20, weight: 500, color });
}
