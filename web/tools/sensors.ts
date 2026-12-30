import type { Sensor } from '../core/answers.ts';
import { device, ensurePermission } from '../core/native.ts';
import { Life, button, format, h, readouts, overlay, saveText, setWindow, type Tool } from '../core/ui.ts';
import { Chart } from '../core/draw.ts';
import { icon } from '../core/icons.ts';
import { statistics } from '../core/math.ts';
import { at } from '../core/vectors.ts';

type Kind = readonly [name: string, unit: string, axes: readonly string[]];

const XYZ = ['X', 'Y', 'Z'];
const XYZW = [...XYZ, 'W'];
const EVENT = ['Evento'];
/** By the number of the sensor type in Android. */
const KINDS: Readonly<Record<number, Kind>> = {
  1: ['Acelerômetro', 'm/s²', XYZ],
  2: ['Campo magnético', 'µT', XYZ],
  3: ['Orientação', '°', ['Direção', 'Inclinação', 'Rolagem']],
  4: ['Giroscópio', 'rad/s', XYZ],
  5: ['Luz', 'lux', ['Luz']],
  6: ['Pressão', 'hPa', ['Pressão']],
  8: ['Proximidade', 'cm', ['Distância']],
  9: ['Gravidade', 'm/s²', XYZ],
  10: ['Aceleração sem gravidade', 'm/s²', XYZ],
  11: ['Rotação', '', XYZW],
  12: ['Umidade', '%', ['Umidade']],
  13: ['Temperatura ambiente', '°C', ['Temperatura']],
  14: ['Campo magnético sem calibrar', 'µT', XYZ],
  15: ['Rotação sem bússola', '', XYZW],
  16: ['Giroscópio sem calibrar', 'rad/s', XYZ],
  17: ['Movimento significativo', '', EVENT],
  18: ['Detector de passo', '', ['Passo']],
  19: ['Contador de passos', 'passos', ['Passos']],
  20: ['Rotação geomagnética', '', XYZW],
  21: ['Batimentos', 'bpm', ['Batimentos']],
  22: ['Detector de inclinação', '', EVENT],
  25: ['Pegar o celular', '', EVENT],
  27: ['Posição da tela', '', ['Posição']],
  29: ['Parado', '', EVENT],
  30: ['Detector de movimento', '', EVENT],
  35: ['Acelerômetro sem calibrar', 'm/s²', XYZ],
  65587: ['Cor da luz (Samsung)', '', ['Canal 1', 'Canal 2', 'Canal 3']],
};
const MODES = ['Contínuo', 'Só quando muda', 'Dispara uma vez', 'Especial'];
const ONE_SHOT = 2;
const ACCURACIES = ['Não confiável', 'Baixa', 'Média', 'Alta'];
const CHART_COLORS = ['x', 'y', 'z'] as const;
const HISTORY = 600;

function describe(sensor: Sensor): { readonly name: string; readonly unit: string; readonly axes: readonly string[] } {
  const [name, unit, axes] = KINDS[sensor.type] ?? [sensor.name, '', ['V1', 'V2', 'V3']];

  return { name, unit, axes };
}

function noticeFor(sensor: Sensor, accepted: boolean): string {
  if (!accepted) {
    return 'O sistema não liberou este sensor para apps comuns.';
  }
  if (sensor.mode === ONE_SHOT) {
    return 'Mexa ou ande com o celular: ele avisa uma vez só.';
  }

  return sensor.mode === 0 ? '' : 'Este sensor só avisa quando o valor muda.';
}

function factsOf(sensor: Sensor, unit: string): readonly (readonly [label: string, value: string])[] {
  const resolution =
    sensor.resolution === null
      ? '-'
      : `${sensor.resolution.toLocaleString('pt-BR', { maximumSignificantDigits: 3 })} ${unit}`;

  return [
    ['Peça', sensor.name],
    ['Fabricante', sensor.vendor],
    ['Alcance', `${format(sensor.range, 2)} ${unit}`],
    ['Resolução', resolution],
    ['Consumo', `${format(sensor.power, 3)} mA`],
    ['Velocidade máxima', sensor.minDelay > 0 ? `${format(1e6 / sensor.minDelay)} por s` : '-'],
    ['Funcionamento', MODES[sensor.mode] ?? '-'],
    ['Acorda o celular', sensor.wakeUp ? 'Sim' : 'Não'],
    ['Tipo no Android', `${sensor.stringType} (${sensor.type})`],
  ];
}

function openSensor(sensor: Sensor): void {
  const life = new Life();
  const { name, unit, axes } = describe(sensor);
  const fast = sensor.mode === 0;
  const chart = new Chart(CHART_COLORS.slice(0, axes.length), { seconds: fast ? 8 : 30, minimumSpan: 0.02, digits: 2 });
  const values = readouts(axes.map((axis, index) => [String(index), unit ? `${axis} (${unit})` : axis] as const));
  const numbers = readouts([
    ['rate', 'Leituras por segundo'],
    ['minimum', 'Mínimo'],
    ['maximum', 'Máximo'],
    ['mean', 'Média'],
    ['deviation', 'Ruído (desvio)'],
    ['accuracy', 'Precisão'],
  ]);
  const status = h('div', { class: 'warning' });
  let latest: readonly number[] | null = null;
  let accuracy = 0;
  let history: number[] = [];
  let times: number[] = [];
  let recording: string[] | null = null;
  const record = button('Gravar CSV', () => {
    if (!recording) {
      recording = [`time_s,${axes.map((axis) => axis.toLowerCase()).join(',')}`];
      record.textContent = 'Parar e exportar';

      return;
    }
    const text = recording.join('\n');
    recording = null;
    record.textContent = 'Gravar CSV';
    saveText(`grkit-sensor-${sensor.type}-${Date.now()}.csv`, 'text/csv', text);
  });
  const accepted = life.sensor(sensor, fast ? 1000 : 10, (vector, time, state) => {
    latest = vector;
    accuracy = state;
    history.push(at(vector, 0));
    times.push(time);
    if (history.length > HISTORY) {
      history = history.slice(-HISTORY / 2);
      times = times.slice(-HISTORY / 2);
    }
    chart.add(
      time,
      chart.seriesColors.map((_, index) => at(vector, index)),
    );
    if (recording) {
      recording.push([time.toFixed(4), ...vector.slice(0, axes.length)].join(','));
    }
  });
  status.textContent = noticeFor(sensor, accepted);
  life.every(150, () => {
    chart.draw();
    const current = latest;
    if (!current) {
      return;
    }
    axes.forEach((_, index) => values.set(String(index), format(current[index], unit === 'passos' ? 0 : 3)));
    const summary = statistics(history);
    const span = at(times, times.length - 1) - at(times, 0);
    numbers.set('rate', times.length > 2 && span > 0 ? format((times.length - 1) / span, fast ? 0 : 1) : '-');
    for (const key of ['minimum', 'maximum', 'mean', 'deviation'] as const) {
      numbers.set(key, format(summary[key], 3));
    }
    numbers.set('accuracy', ACCURACIES[accuracy] ?? '-');
  });
  const screen = h(
    'div',
    { class: 'screen', style: 'position:fixed;inset:0;background:var(--bg);z-index:10' },
    h(
      'header',
      { class: 'bar' },
      h('button', { class: 'icon-button', 'aria-label': 'Voltar', onclick: () => close() }, icon('back')),
      h('h1', {}, name),
    ),
    h(
      'div',
      { class: 'body' },
      status,
      values.element,
      chart.canvas,
      record,
      h('p', { class: 'note' }, `Resumo de ${axes[0] ?? name}`),
      numbers.element,
      h(
        'div',
        { class: 'list' },
        factsOf(sensor, unit).map(([label, value]) =>
          h('div', {}, h('span', { class: 'name' }, label), h('span', { class: 'value' }, value)),
        ),
      ),
    ),
  );
  const close = overlay(screen, () => life.close());
}

export const sensorsTool: Tool = {
  id: 'sensors',
  title: 'Todos os sensores',
  icon: 'sensors',
  mount(root, life) {
    setWindow({ keepOn: true });
    const holder = h('div', { class: 'list' });
    const count = h('p', { class: 'note' });
    const fill = (): void => {
      count.textContent = `${device.sensors.length} sensores liberados para apps neste aparelho. Toque em um para ver gráfico, ruído e gravação.`;
      holder.replaceChildren(
        ...device.sensors.map((sensor) => {
          const { name, unit, axes } = describe(sensor);
          const cell = h('span', { class: 'value' }, '-');
          let latest: readonly number[] = [];
          if (sensor.mode !== ONE_SHOT) {
            life.sensor(sensor, 5, (vector) => {
              latest = vector.slice(0, Math.min(3, axes.length));
            });
          }
          life.every(400, () => {
            if (latest.length > 0) {
              cell.textContent = `${latest.map((value) => format(value, Math.abs(value) >= 100 ? 0 : 2)).join('  ')} ${unit}`;
            }
          });

          return h(
            'button',
            { onclick: () => openSensor(sensor) },
            h('span', { class: 'name' }, name, h('small', {}, `${sensor.name}, ${sensor.vendor}`)),
            cell,
          );
        }),
      );
    };
    root.append(count, holder);
    void ensurePermission('ACTIVITY_RECOGNITION').then(() => {
      if (life.open) {
        fill();
      }
    });
  },
};
