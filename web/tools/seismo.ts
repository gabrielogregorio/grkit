import { last } from '../core/list.ts';
import { SENSOR, native } from '../core/native.ts';
import { preferences, quakeData, type Quake } from '../core/settings.ts';
import {
  button,
  confirm,
  format,
  h,
  readouts,
  saveText,
  segmented,
  setWindow,
  sheet,
  toast,
  toggle,
  type Tool,
} from '../core/ui.ts';
import { Surface, context2d } from '../core/draw.ts';
import { GRAVITY } from '../core/math.ts';
import { AXIS_NAMES, drawDrum, drawNeedle, drawRecord, type DrumRow } from '../core/seismo-paper.ts';
import {
  RATE,
  SENSITIVITY,
  Seismograph,
  intensity,
  pack,
  syntheticQuake,
  toCsv,
  unpack,
  type QuakeRecord,
  type Shake,
} from '../core/seismo.ts';
import type { Axis, Close } from '../core/types.ts';
import { axesOf, mapAxes } from '../core/vectors.ts';

const [KEPT_SECONDS, NEEDLE_SECONDS] = [600, 15];
const [DRUM_ROWS, DRUM_BINS] = [10, 300];
const DRUM_FRAME_MS = 250;
const KEPT_EVENTS = 60;
const QUAKES = [
  { peak: 0.15, label: 'Leve, tipo caminhão passando' },
  { peak: 0.8, label: 'Moderado, balança o lustre' },
  { peak: 3, label: 'Forte, derruba coisas' },
  { peak: 9, label: 'De filme, destrói tudo' },
];
const QUAKE_SECONDS = 30;
/** After the simulation, while the machine still settles, an event is still part of it. */
const QUAKE_TAIL_SECONDS = 5;
const VIEWS = [
  ['needle', 'Agulha'],
  ['drum', 'Tambor'],
] as const;
const SENSITIVITIES = [
  ['high', 'Alta'],
  ['medium', 'Média'],
  ['low', 'Baixa'],
] as const;
const AXIS_CHOICES: readonly Axis[] = [2, 0, 1];
const PICTURE = { width: 1600, height: 900 };

const shortDate = (time: number): string =>
  new Date(time).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'medium' });
/** Local date and time that fit in a file name. */
const stamp = (time: number): string =>
  new Date(time - new Date(time).getTimezoneOffset() * 60000).toISOString().slice(0, 19).replace(/[:T]/g, '-');

/**
 * Keeps the record and its samples. The storage is limited: when it is full, the oldest records give way.
 * Returns the new list, or null when not even this record fits.
 */
function storeQuake(quake: Quake, samples: readonly Shake[], events: readonly Quake[]): Quake[] | null {
  const kept = [quake, ...events];
  kept.splice(KEPT_EVENTS).forEach((old) => quakeData.remove(old.id));
  for (;;) {
    try {
      quakeData.set(quake.id, pack(samples));
      preferences.set('quakes', kept);

      return kept;
    } catch {
      const old = kept.length > 1 ? kept.pop() : undefined;
      if (!old) {
        return null;
      }
      quakeData.remove(old.id);
    }
  }
}

export const seismoTool: Tool = {
  id: 'seismo',
  title: 'Sismógrafo',
  icon: 'seismo',
  mount(root, life) {
    setWindow({ keepOn: true });
    let view = preferences.get('seismoView');
    let axis = preferences.get('seismoAxis');
    let sensitivity = preferences.get('seismoSensitivity');
    let alarm = preferences.get('seismoAlarm');
    let events = preferences.get('quakes');
    let recent: Shake[] = [];
    let rows: DrumRow[] = [];
    let span = 0.05;
    /** From the clock of the sensor to the wall clock, in seconds. */
    let clock = 0;
    let quake: { readonly peak: number; start: number | null } | null = null;
    let quakeEnded = -Infinity;
    let drumDrawn = 0;
    let highest = 0;
    let lastEvent: Quake | null = null;
    const paper = new Surface('grow paper');
    const status = h('p', { class: 'center seismo-status', role: 'status' });
    const values = readouts([
      ['now', 'Agora'],
      ['peak', 'Pico'],
      ['level', 'Intensidade no pico'],
      ['count', 'Tremores hoje'],
    ]);

    const store = ({ time, samples, duration, peak, frequency }: QuakeRecord): void => {
      const entry = {
        id: Math.round((time + clock) * 1000),
        duration,
        peak,
        frequency,
        simulated: quake !== null || time < quakeEnded,
      };
      const kept = storeQuake(entry, samples, events);
      if (!kept) {
        toast('Sem espaço para guardar o registro.');

        return;
      }
      events = kept;
      lastEvent = entry;
    };
    const machine = new Seismograph({
      threshold: SENSITIVITY[sensitivity],
      onstart: () => {
        if (alarm) {
          native.playTone(700, 1100, 350, 'both', false);
        }
      },
      onevent: store,
    });

    const addToDrum = ({ time, value }: Shake): void => {
      const wall = time + clock;
      const minute = Math.floor(wall / 60);
      let row = last(rows);
      if (row?.minute !== minute) {
        row = {
          minute,
          label: new Date(minute * 60000).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
          bins: Array.from({ length: DRUM_BINS }, () => null),
        };
        rows = [...rows, row].slice(-DRUM_ROWS);
      }
      const slot = Math.min(DRUM_BINS - 1, Math.floor(((wall % 60) / 60) * DRUM_BINS));
      const old = row.bins[slot];
      row.bins[slot] = old
        ? [Math.min(old[0], value[axis]), Math.max(old[1], value[axis])]
        : [value[axis], value[axis]];
    };
    const works = life.sensor(SENSOR.accelerometer, 100, (vector, time) => {
      clock ||= Date.now() / 1000 - time;
      let reading = axesOf(vector);
      if (quake) {
        quake.start ??= time;
        const elapsed = time - quake.start;
        const shake = syntheticQuake(quake.peak, elapsed);
        reading = mapAxes(reading, (part, position) => part + shake[position]);
        if (elapsed > QUAKE_SECONDS) {
          quake = null;
          quakeEnded = time + QUAKE_TAIL_SECONDS;
          highest = 0;
        }
      }
      for (const sample of machine.add(reading, time)) {
        recent.push(sample);
        highest = Math.max(highest, Math.hypot(...sample.value));
        addToDrum(sample);
      }
      if (recent.length > (KEPT_SECONDS + 30) * RATE) {
        recent = recent.slice(-KEPT_SECONDS * RATE);
      }
    });

    const describe = (strength: string): string => {
      if (!machine.ready) {
        return 'Preparando. Deixe o celular parado e deitado.';
      }
      if (quake) {
        return machine.shaking ? `SIMULAÇÃO: tremor ${strength}` : 'SIMULAÇÃO';
      }
      if (machine.shaking) {
        return `Tremor ${strength}. Gravando.`;
      }

      return lastEvent ? `Último tremor salvo às ${new Date(lastEvent.id).toLocaleTimeString('pt-BR')}` : 'Calmo';
    };
    life.frame((time) => {
      const latest = recent.slice(-NEEDLE_SECONDS * RATE);
      const reach = Math.max(0.05, ...latest.map(({ value }) => Math.abs(value[axis]))) * 1.15;
      span += (reach - span) * (reach > span ? 0.25 : 0.02);
      if (view === 'needle') {
        drawNeedle(paper, latest, axis, span, NEEDLE_SECONDS);
      } else if (time - drumDrawn > DRUM_FRAME_MS) {
        drumDrawn = time;
        drawDrum(paper, rows, {
          rowCount: DRUM_ROWS,
          binsPerRow: DRUM_BINS,
          span: Math.max(0.06, SENSITIVITY[sensitivity] * 2),
        });
      }
      const now = latest.length ? Math.max(...latest.slice(-RATE / 2).map(({ value }) => Math.hypot(...value))) : 0;
      const level = intensity(now);
      const { shaking } = machine;
      status.classList.toggle('bad', shaking);
      status.textContent = describe(`${level.name}, intensidade ${level.roman}`);
      values.set('now', `${format(now, 3)} m/s²`);
      values.set('peak', `${format(highest, 3)} m/s²`);
      values.set('level', `${intensity(highest).roman}, ${intensity(highest).name}`);
    });
    life.every(1000, () => {
      const today = new Date().toDateString();
      values.set(
        'count',
        String(events.filter((event) => !event.simulated && new Date(event.id).toDateString() === today).length),
      );
    });
    life.onClose(() => machine.finish());

    const saveCsv = (time: number, samples: readonly Shake[], offset: number): void =>
      saveText(`grkit-sismografo-${stamp(time)}.csv`, 'text/csv', toCsv(samples, offset));
    const openEvent = (event: Quake): void => {
      const saved = quakeData.get(event.id);
      const samples = saved ? unpack(saved) : [];
      const level = intensity(event.peak);
      sheet(`${event.simulated ? 'Simulação' : 'Tremor'} de ${shortDate(event.id)}`, (close) => {
        const record = new Surface('record');
        const facts = readouts([
          ['peak', 'Pico'],
          ['level', 'Intensidade'],
          ['duration', 'Duração'],
          ['frequency', 'Frequência'],
        ]);
        facts.set('peak', `${format(event.peak, 3)} m/s² (${format(event.peak / GRAVITY, 3)} g)`);
        facts.set('level', `${level.roman}, ${level.name}`);
        facts.set('duration', `${format(event.duration, 1)} s`);
        facts.set('frequency', `${format(event.frequency, 1)} Hz`);
        requestAnimationFrame(() => {
          drawRecord(record.begin(), record, event, samples);
        });
        const savePicture = (): void => {
          const picture = document.createElement('canvas');
          picture.width = PICTURE.width;
          picture.height = PICTURE.height;
          drawRecord(context2d(picture), PICTURE, event, samples);
          if (!native.exportImage(`grkit-sismografo-${stamp(event.id)}.png`, picture.toDataURL('image/png'))) {
            toast('Não consegui salvar a imagem.');
          }
        };

        return [
          record.canvas,
          facts.element,
          h(
            'div',
            { class: 'row' },
            button('Baixar imagem', savePicture, 'primary'),
            button('Baixar CSV', () => saveCsv(event.id, samples, event.id / 1000 - 3)),
          ),
          h(
            'div',
            { class: 'row' },
            button('Apagar', () =>
              confirm('Apagar este registro?', 'Não dá para desfazer.', 'Apagar', () => {
                events = events.filter((other) => other.id !== event.id);
                preferences.set('quakes', events);
                quakeData.remove(event.id);
                close();
              }),
            ),
            button('Fechar', close),
          ),
        ];
      });
    };

    const openHistory = (): Close =>
      sheet('Histórico de tremores', (close) => {
        if (events.length === 0) {
          return [
            h('p', { class: 'note' }, 'Nenhum tremor ainda. Bata de leve na mesa ou use Simular.'),
            button('Fechar', close),
          ];
        }

        return [
          h(
            'div',
            { class: 'list' },
            events.map((event) =>
              h(
                'button',
                {
                  onclick: () => {
                    close();
                    openEvent(event);
                  },
                },
                h(
                  'span',
                  { class: 'name' },
                  shortDate(event.id),
                  h(
                    'small',
                    {},
                    `${event.simulated ? 'Simulação, ' : ''}${format(event.duration, 1)} s, ${format(event.frequency, 1)} Hz`,
                  ),
                ),
                h('span', { class: 'value' }, `${intensity(event.peak).roman}, ${intensity(event.peak).name}`),
              ),
            ),
          ),
          button('Apagar todos', () =>
            confirm('Apagar o histórico?', `${events.length} registros serão apagados.`, 'Apagar', () => {
              events.forEach((event) => quakeData.remove(event.id));
              events = [];
              lastEvent = null;
              preferences.set('quakes', events);
              close();
            }),
          ),
        ];
      });

    const openSimulator = (): Close =>
      sheet('Simular terremoto', (close) => [
        h(
          'p',
          { class: 'note' },
          'Soma um terremoto de mentira à leitura: primeiro a onda P, pequena e rápida, depois a onda S, que é a forte. Fica no histórico marcado como simulação.',
        ),
        ...QUAKES.map(({ peak, label }) =>
          button(label, () => {
            quake = { peak, start: null };
            close();
          }),
        ),
        button('Cancelar', close),
      ]);

    root.classList.add('fixed');
    root.append(
      segmented(VIEWS, view, (choice) => {
        view = choice;
        drumDrawn = 0;
        preferences.set('seismoView', choice);
      }),
      h('p', { class: 'warning', hidden: works }, 'Este aparelho não tem acelerômetro.'),
      paper.canvas,
      status,
      values.element,
      h(
        'div',
        { class: 'row' },
        button('Histórico', openHistory, 'primary'),
        button('Simular', openSimulator),
        button('Ajustes', () =>
          sheet('Ajustes do sismógrafo', (close) => [
            h('p', {}, 'Sensibilidade'),
            segmented(SENSITIVITIES, sensitivity, (choice) => {
              sensitivity = choice;
              machine.threshold = SENSITIVITY[choice];
              preferences.set('seismoSensitivity', choice);
            }),
            h('p', {}, 'Eixo no papel'),
            segmented(
              AXIS_CHOICES.map(
                (index) => [index, `${AXIS_NAMES[index].letter}, ${AXIS_NAMES[index].meaning}`] as const,
              ),
              axis,
              (choice) => {
                axis = choice;
                rows = [];
                preferences.set('seismoAxis', choice);
              },
            ),
            toggle('Apitar quando começar um tremor', alarm, (on) => {
              alarm = on;
              preferences.set('seismoAlarm', on);
            }),
            button('Zerar pico', () => {
              highest = 0;
              toast('Pico zerado');
            }),
            button('Baixar últimos 10 minutos (CSV)', () =>
              recent.length ? saveCsv(Date.now(), recent, clock) : toast('Ainda sem leitura.'),
            ),
            h(
              'p',
              { class: 'note' },
              'Deixe o celular deitado em mesa firme ou no chão. Grava sozinho enquanto esta tela estiver aberta. A intensidade é a do lugar onde o celular está: a magnitude (Richter) depende da distância e só sai com várias estações. Não é alerta de terremoto.',
            ),
            button('Pronto', close, 'primary'),
          ]),
        ),
      ),
    );
  },
};
