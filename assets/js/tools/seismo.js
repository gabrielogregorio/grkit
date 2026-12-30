import { SENSOR, native } from '../core/native.js';
import { button, confirm, format, h, preferences, readouts, segmented, setWindow, sheet, toast, toggle } from '../core/ui.js';
import { Surface } from '../core/draw.js';
import { GRAVITY } from '../core/math.js';
import { RATE, SENSITIVITY, Seismograph, intensity, pack, syntheticQuake, toCsv, unpack } from '../core/seismo.js';
import { AXES, drawDrum, drawNeedle, drawRecord } from '../core/seismo-paper.js';

const [KEPT_SECONDS, NEEDLE_SECONDS] = [600, 15];
const [DRUM_ROWS, DRUM_BINS] = [10, 300];
const DRUM_FRAME_MS = 250;
const KEPT_EVENTS = 60;
const QUAKES = [[0.15, 'Leve, tipo caminhão passando'], [0.8, 'Moderado, balança o lustre'], [3, 'Forte, derruba coisas'], [9, 'De filme, destrói tudo']];
const QUAKE_SECONDS = 30;
const dataKey = (id) => `quakeData${id}`;

export default {
  id: 'seismo', title: 'Sismógrafo', icon: 'seismo',
  mount(root, life) {
    setWindow({ keepOn: true });
    let view = preferences.get('seismoView', 'needle');
    let axis = preferences.get('seismoAxis', 2);
    let sensitivity = preferences.get('seismoSensitivity', 'medium');
    let alarm = preferences.get('seismoAlarm', false);
    let events = preferences.get('quakes', []);
    let recent = [];
    let rows = [];
    let span = 0.05;
    let clock = null;
    let quake = null;
    let drumDrawn = 0;
    let highest = 0;
    let lastEvent = null;
    const paper = new Surface('grow paper');
    const status = h('p', { class: 'center seismo-status', role: 'status' });
    const values = readouts([['now', 'Agora'], ['peak', 'Pico'], ['level', 'Intensidade no pico'], ['count', 'Tremores hoje']]);

    const store = (event) => {
      const { samples, ...summary } = event;
      const entry = { ...summary, id: Math.round((event.time + clock) * 1000), simulated: Boolean(event.simulated) };
      const kept = [entry, ...events];
      const dropped = kept.splice(KEPT_EVENTS);
      dropped.forEach((old) => preferences.remove((key) => key === dataKey(old.id)));
      // The storage is limited: when it is full, the oldest records give way.
      for (;;) {
        try {
          preferences.set(dataKey(entry.id), pack(samples));
          preferences.set('quakes', kept);
          break;
        } catch {
          if (kept.length < 2) {
            toast('Sem espaço para guardar o registro.');
            return;
          }
          const old = kept.pop();
          preferences.remove((key) => key === dataKey(old.id));
        }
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
      onevent: (event) => store({ ...event, simulated: quake !== null || event.time < quakeEnded }),
    });
    let quakeEnded = -Infinity;

    const addToDrum = ({ time, value }) => {
      const wall = time + clock;
      const minute = Math.floor(wall / 60);
      let row = rows[rows.length - 1];
      if (!row || row.minute !== minute) {
        row = { minute, label: new Date(minute * 60000).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }), bins: Array.from({ length: DRUM_BINS }, () => null) };
        rows = [...rows, row].slice(-DRUM_ROWS);
      }
      const slot = Math.min(DRUM_BINS - 1, Math.floor(((wall % 60) / 60) * DRUM_BINS));
      const old = row.bins[slot];
      row.bins[slot] = old ? [Math.min(old[0], value[axis]), Math.max(old[1], value[axis])] : [value[axis], value[axis]];
    };
    const works = life.sensor(SENSOR.accelerometer, 100, (vector, time) => {
      clock ??= Date.now() / 1000 - time;
      let reading = vector;
      if (quake) {
        quake.start ??= time;
        const shake = syntheticQuake(quake.peak, time - quake.start);
        reading = vector.map((part, position) => part + shake[position]);
        if (time - quake.start > QUAKE_SECONDS) {
          quake = null;
          quakeEnded = time + 5;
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

    life.frame((time) => {
      const latest = recent.slice(-NEEDLE_SECONDS * RATE);
      const reach = Math.max(0.05, ...latest.map(({ value }) => Math.abs(value[axis]))) * 1.15;
      span += (reach - span) * (reach > span ? 0.25 : 0.02);
      if (view === 'needle') {
        drawNeedle(paper, latest, axis, span, NEEDLE_SECONDS);
      } else if (time - drumDrawn > DRUM_FRAME_MS) {
        drumDrawn = time;
        drawDrum(paper, rows, DRUM_ROWS, DRUM_BINS, Math.max(0.06, SENSITIVITY[sensitivity] * 2));
      }
      const now = latest.length ? Math.max(...latest.slice(-RATE / 2).map(({ value }) => Math.hypot(...value))) : 0;
      const level = intensity(now);
      const shaking = machine.event !== null;
      status.classList.toggle('bad', shaking);
      status.textContent = !machine.ready ? 'Preparando. Deixe o celular parado e deitado.'
        : quake ? `SIMULAÇÃO${shaking ? `: tremor ${level.name}, intensidade ${level.roman}` : ''}`
          : shaking ? `Tremor ${level.name}, intensidade ${level.roman}. Gravando.`
            : lastEvent ? `Último tremor salvo às ${new Date(lastEvent.id).toLocaleTimeString('pt-BR')}` : 'Calmo';
      values.set('now', `${format(now, 3)} m/s²`);
      values.set('peak', `${format(highest, 3)} m/s²`);
      values.set('level', `${intensity(highest).roman}, ${intensity(highest).name}`);
    });
    life.every(1000, () => {
      const today = new Date().toDateString();
      values.set('count', String(events.filter((event) => !event.simulated && new Date(event.id).toDateString() === today).length));
    });
    life.onClose(() => machine.finish());

    const saveCsv = (name, samples, offset) => {
      if (!native.export(name, 'text/csv', toCsv(samples, offset))) {
        toast('Não consegui salvar o arquivo.');
      }
    };
    const stamp = (id) => new Date(id - new Date(id).getTimezoneOffset() * 60000).toISOString().slice(0, 19).replace(/[:T]/g, '-');

    const openEvent = (event) => {
      const saved = preferences.get(dataKey(event.id), '');
      const samples = saved ? unpack(saved) : [];
      const level = intensity(event.peak);
      sheet(`${event.simulated ? 'Simulação' : 'Tremor'} de ${new Date(event.id).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'medium' })}`, (close) => {
        const record = new Surface('record');
        const facts = readouts([['peak', 'Pico'], ['level', 'Intensidade'], ['duration', 'Duração'], ['frequency', 'Frequência']]);
        facts.set('peak', `${format(event.peak, 3)} m/s² (${format(event.peak / GRAVITY, 3)} g)`);
        facts.set('level', `${level.roman}, ${level.name}`);
        facts.set('duration', `${format(event.duration, 1)} s`);
        facts.set('frequency', `${format(event.frequency, 1)} Hz`);
        requestAnimationFrame(() => {
          const context = record.begin();
          drawRecord(context, record.width, record.height, event, samples);
        });
        const savePicture = () => {
          const picture = document.createElement('canvas');
          [picture.width, picture.height] = [1600, 900];
          drawRecord(picture.getContext('2d'), picture.width, picture.height, event, samples);
          if (!native.exportImage(`grkit-sismografo-${stamp(event.id)}.png`, picture.toDataURL('image/png'))) {
            toast('Não consegui salvar a imagem.');
          }
        };

        return [record.canvas, facts.element,
          h('div', { class: 'row' }, button('Baixar imagem', savePicture, 'primary'), button('Baixar CSV', () => saveCsv(`grkit-sismografo-${stamp(event.id)}.csv`, samples, event.id / 1000 - 3))),
          h('div', { class: 'row' }, button('Apagar', () => confirm('Apagar este registro?', 'Não dá para desfazer.', 'Apagar', () => {
            events = events.filter((other) => other.id !== event.id);
            preferences.set('quakes', events);
            preferences.remove((key) => key === dataKey(event.id));
            close();
          })), button('Fechar', close))];
      });
    };

    const openHistory = () => sheet('Histórico de tremores', (close) => {
      if (events.length === 0) {
        return [h('p', { class: 'note' }, 'Nenhum tremor ainda. Bata de leve na mesa ou use Simular.'), button('Fechar', close)];
      }

      return [
        h('div', { class: 'list' }, events.map((event) => h('button', { onclick: () => { close(); openEvent(event); } },
          h('span', { class: 'name' }, new Date(event.id).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'medium' }), h('small', {}, `${event.simulated ? 'Simulação, ' : ''}${format(event.duration, 1)} s, ${format(event.frequency, 1)} Hz`)),
          h('span', { class: 'value' }, `${intensity(event.peak).roman}, ${intensity(event.peak).name}`)))),
        button('Apagar todos', () => confirm('Apagar o histórico?', `${events.length} registros serão apagados.`, 'Apagar', () => {
          events = [];
          lastEvent = null;
          preferences.remove((key) => key === 'quakes' || key.startsWith('quakeData'));
          close();
        })),
      ];
    });

    const openSimulator = () => sheet('Simular terremoto', (close) => [
      h('p', { class: 'note' }, 'Soma um terremoto de mentira à leitura: primeiro a onda P, pequena e rápida, depois a onda S, que é a forte. Fica no histórico marcado como simulação.'),
      ...QUAKES.map(([peak, label]) => button(label, () => { quake = { peak, start: null }; close(); })),
      button('Cancelar', close),
    ]);

    root.classList.add('fixed');
    root.append(
      segmented([['needle', 'Agulha'], ['drum', 'Tambor']], view, (choice) => { view = choice; drumDrawn = 0; preferences.set('seismoView', choice); }),
      ...(works ? [] : [h('p', { class: 'warning' }, 'Este aparelho não tem acelerômetro.')]), paper.canvas, status, values.element,
      h('div', { class: 'row' }, button('Histórico', openHistory, 'primary'), button('Simular', openSimulator), button('Ajustes', () => sheet('Ajustes do sismógrafo', (close) => [
        h('p', {}, 'Sensibilidade'),
        segmented([['high', 'Alta'], ['medium', 'Média'], ['low', 'Baixa']], sensitivity, (choice) => { sensitivity = choice; machine.threshold = SENSITIVITY[choice]; preferences.set('seismoSensitivity', choice); }),
        h('p', {}, 'Eixo no papel'),
        segmented([2, 0, 1].map((index) => [index, `${AXES[index][0]}, ${AXES[index][1]}`]), axis, (choice) => { axis = choice; rows = []; preferences.set('seismoAxis', choice); }),
        toggle('Apitar quando começar um tremor', alarm, (on) => { alarm = on; preferences.set('seismoAlarm', on); }),
        button('Zerar pico', () => { highest = 0; toast('Pico zerado'); }),
        button('Baixar últimos 10 minutos (CSV)', () => (recent.length ? saveCsv(`grkit-sismografo-${stamp(Date.now())}.csv`, recent, clock) : toast('Ainda sem leitura.'))),
        h('p', { class: 'note' }, 'Deixe o celular deitado em mesa firme ou no chão. Grava sozinho enquanto esta tela estiver aberta. A intensidade é a do lugar onde o celular está: a magnitude (Richter) depende da distância e só sai com várias estações. Não é alerta de terremoto.'),
        button('Pronto', close, 'primary'),
      ]))));
  },
};
