import { device, ensurePermission, native } from '../core/native.js';
import { Life, button, format, h, readouts, overlay, setWindow, toast } from '../core/ui.js';
import { Chart } from '../core/draw.js';
import { icon } from '../core/icons.js';
import { statistics } from '../core/math.js';

// type: [name, unit, axis labels]
const KINDS = {
  1: ['Acelerômetro', 'm/s²', 'XYZ'], 2: ['Campo magnético', 'µT', 'XYZ'], 3: ['Orientação', '°', ['Direção', 'Inclinação', 'Rolagem']], 4: ['Giroscópio', 'rad/s', 'XYZ'], 5: ['Luz', 'lux', ['Luz']],
  6: ['Pressão', 'hPa', ['Pressão']], 8: ['Proximidade', 'cm', ['Distância']], 9: ['Gravidade', 'm/s²', 'XYZ'], 10: ['Aceleração sem gravidade', 'm/s²', 'XYZ'], 11: ['Rotação', '', 'XYZW'],
  12: ['Umidade', '%', ['Umidade']], 13: ['Temperatura ambiente', '°C', ['Temperatura']], 14: ['Campo magnético sem calibrar', 'µT', 'XYZ'], 15: ['Rotação sem bússola', '', 'XYZW'], 16: ['Giroscópio sem calibrar', 'rad/s', 'XYZ'],
  17: ['Movimento significativo', '', ['Evento']], 18: ['Detector de passo', '', ['Passo']], 19: ['Contador de passos', 'passos', ['Passos']], 20: ['Rotação geomagnética', '', 'XYZW'], 21: ['Batimentos', 'bpm', ['Batimentos']],
  22: ['Detector de inclinação', '', ['Evento']], 25: ['Pegar o celular', '', ['Evento']], 27: ['Posição da tela', '', ['Posição']], 29: ['Parado', '', ['Evento']], 30: ['Detector de movimento', '', ['Evento']],
  35: ['Acelerômetro sem calibrar', 'm/s²', 'XYZ'], 65587: ['Cor da luz (Samsung)', '', ['Canal 1', 'Canal 2', 'Canal 3']],
};
const MODES = ['Contínuo', 'Só quando muda', 'Dispara uma vez', 'Especial'];
const HISTORY = 600;

function describe(sensor) {
  const [name, unit, axes] = KINDS[sensor.type] || [sensor.name, '', ['V1', 'V2', 'V3']];

  return { name, unit, axes: [...axes] };
}

function openSensor(sensor) {
  const life = new Life();
  const { name, unit, axes } = describe(sensor);
  const fast = sensor.mode === 0;
  const chart = new Chart(['x', 'y', 'z'].slice(0, Math.min(3, axes.length)), { seconds: fast ? 8 : 30, minimumSpan: 0.02, digits: 2 });
  const values = readouts(axes.map((axis, index) => [String(index), unit ? `${axis} (${unit})` : axis]));
  const numbers = readouts([['rate', 'Leituras por segundo'], ['minimum', 'Mínimo'], ['maximum', 'Máximo'], ['mean', 'Média'], ['deviation', 'Ruído (desvio)'], ['accuracy', 'Precisão']]);
  const status = h('div', { class: 'warning' });
  let latest = null;
  let accuracy = 0;
  let history = [];
  let times = [];
  let recording = null;
  let latestTime = 0;
  const record = button('Gravar CSV', () => {
    if (!recording) {
      recording = [`time_s,${axes.map((axis) => axis.toLowerCase()).join(',')}`];
      record.textContent = 'Parar e exportar';
      return;
    }
    const text = recording.join('\n');
    recording = null;
    record.textContent = 'Gravar CSV';
    toast(native.export(`grkit-sensor-${sensor.type}-${Date.now()}.csv`, 'text/csv', text) ? 'Salvo em Downloads/GRKit' : 'Não consegui salvar.');
  });
  const accepted = life.sensor(sensor, fast ? 1000 : 10, (vector, time, state) => {
    latest = vector;
    latestTime = time;
    accuracy = state;
    history.push(vector[0]);
    times.push(time);
    if (history.length > HISTORY) {
      history = history.slice(-HISTORY / 2);
      times = times.slice(-HISTORY / 2);
    }
    chart.add(time, chart.seriesColors.map((color, index) => vector[index] ?? 0));
    if (recording) {
      recording.push([time.toFixed(4), ...vector.slice(0, axes.length)].join(','));
    }
  });
  status.textContent = !accepted ? 'O sistema não liberou este sensor para apps comuns.' : sensor.mode === 2 ? 'Mexa ou ande com o celular: ele avisa uma vez só.' : !fast ? 'Este sensor só avisa quando o valor muda.' : '';
  life.every(150, () => {
    chart.draw();
    if (!latest) {
      return;
    }
    axes.forEach((axis, index) => values.set(String(index), format(latest[index], unit === 'passos' ? 0 : 3)));
    const summary = statistics(history);
    const span = times[times.length - 1] - times[0];
    numbers.set('rate', times.length > 2 && span > 0 ? format((times.length - 1) / span, fast ? 0 : 1) : '-');
    for (const key of ['minimum', 'maximum', 'mean', 'deviation']) {
      numbers.set(key, format(summary[key], 3));
    }
    numbers.set('accuracy', ['Não confiável', 'Baixa', 'Média', 'Alta'][accuracy] || '-');
  });
  const facts = [['Peça', sensor.name], ['Fabricante', sensor.vendor], ['Alcance', `${format(sensor.range, 2)} ${unit}`], ['Resolução', sensor.resolution === null ? '-' : `${sensor.resolution.toLocaleString('pt-BR', { maximumSignificantDigits: 3 })} ${unit}`], ['Consumo', `${format(sensor.power, 3)} mA`],
    ['Velocidade máxima', sensor.minDelay > 0 ? `${format(1e6 / sensor.minDelay)} por s` : '-'], ['Funcionamento', MODES[sensor.mode]], ['Acorda o celular', sensor.wakeUp ? 'Sim' : 'Não'], ['Tipo no Android', `${sensor.stringType} (${sensor.type})`]];
  const screen = h('div', { class: 'screen', style: 'position:fixed;inset:0;background:var(--bg);z-index:10' },
    h('header', { class: 'bar' }, h('button', { class: 'icon-button', 'aria-label': 'Voltar', onclick: () => close() }, icon('back')), h('h1', {}, name)),
    h('div', { class: 'body' }, status, values.element, chart.canvas, record, h('p', { class: 'note' }, `Resumo de ${axes[0]}`), numbers.element,
      h('div', { class: 'list' }, facts.map(([label, value]) => h('div', {}, h('span', { class: 'name' }, label), h('span', { class: 'value' }, value))))));
  const close = overlay(screen, () => life.close());
}

export default {
  id: 'sensors', title: 'Todos os sensores', icon: 'sensors',
  mount(root, life) {
    setWindow({ keepOn: true });
    const holder = h('div', { class: 'list' });
    const count = h('p', { class: 'note' });
    const fill = () => {
      const cells = new Map();
      count.textContent = `${device.sensors.length} sensores liberados para apps neste aparelho. Toque em um para ver gráfico, ruído e gravação.`;
      holder.replaceChildren(...device.sensors.map((sensor) => {
        const { name } = describe(sensor);
        const value = h('span', { class: 'value' }, '-');
        cells.set(sensor.index, value);

        return h('button', { onclick: () => openSensor(sensor) }, h('span', { class: 'name' }, name, h('small', {}, `${sensor.name}, ${sensor.vendor}`)), value);
      }));
      for (const sensor of device.sensors) {
        const { unit, axes } = describe(sensor);
        const latest = { values: null };
        if (sensor.mode !== 2) {
          life.sensor(sensor, 5, (vector) => { latest.values = vector; });
        }
        life.every(400, () => {
          if (latest.values) {
            cells.get(sensor.index).textContent = `${latest.values.slice(0, Math.min(3, axes.length)).map((value) => format(value, Math.abs(value) >= 100 ? 0 : 2)).join('  ')} ${unit}`;
          }
        });
      }
    };
    root.append(count, holder);
    ensurePermission('ACTIVITY_RECOGNITION').then(() => { if (life.open) { fill(); } });
  },
};
