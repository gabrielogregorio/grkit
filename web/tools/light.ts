import { SENSOR, findSensor } from '../core/native.ts';
import { bigNumber, button, format, h, readouts, setWindow, type Tool } from '../core/ui.ts';
import { Chart } from '../core/draw.ts';

const PLACES = [
  { limit: 5, name: 'Quase escuro' },
  { limit: 50, name: 'Corredor, luz de descanso' },
  { limit: 150, name: 'Sala à noite' },
  { limit: 300, name: 'Cozinha, banheiro' },
  { limit: 500, name: 'Bom para ler e trabalhar' },
  { limit: 1000, name: 'Bancada, trabalho fino' },
  { limit: 5000, name: 'Perto da janela' },
  { limit: 20000, name: 'Dia nublado, sombra' },
];
const placeFor = (lux: number): string => PLACES.find(({ limit }) => lux <= limit)?.name ?? 'Sol direto';

export const lightTool: Tool = {
  id: 'light',
  title: 'Luz',
  icon: 'light',
  mount(root, life) {
    setWindow({ keepOn: true });
    const chart = new Chart(['warn'], { seconds: 30, minimumSpan: 20, digits: 0, floor: 0 });
    const number = bigNumber('lux');
    const place = h('p', { class: 'center' });
    const values = readouts([
      ['min', 'Mínima'],
      ['max', 'Máxima'],
      ['mean', 'Média'],
      ['ev', 'Exposição (EV 100)'],
      ['color', 'Canais Samsung'],
    ]);
    let latest: number | null = null;
    let low = Infinity;
    let high = 0;
    let sum = 0;
    let count = 0;
    const reset = (): void => {
      low = Infinity;
      high = 0;
      sum = 0;
      count = 0;
    };
    const works = life.sensor(SENSOR.light, 20, ([lux = 0]) => {
      latest = lux;
    });
    if (findSensor(SENSOR.samsungColor)) {
      // Samsung does not document this sensor, so the raw channels are shown without a unit.
      life.sensor(SENSOR.samsungColor, 5, (channels) =>
        values.set(
          'color',
          channels
            .slice(0, 3)
            .map((value) => format(value))
            .join(' / '),
        ),
      );
    }
    const started = performance.now();
    life.every(100, () => {
      if (latest === null) {
        return;
      }
      // The light sensor only reports changes; repeating the last value keeps the time axis honest.
      chart.add((performance.now() - started) / 1000, [latest]);
      low = Math.min(low, latest);
      high = Math.max(high, latest);
      sum += latest;
      count += 1;
      number.set(format(latest, latest < 10 ? 1 : 0));
      place.textContent = placeFor(latest);
      values.set('min', format(low));
      values.set('max', format(high));
      values.set('mean', format(sum / count));
      values.set('ev', latest > 0 ? format(Math.log2(latest / 2.5), 1) : '-');
      chart.draw();
    });
    root.append(
      h('p', { class: 'warning', hidden: works }, 'Este aparelho não tem sensor de luz.'),
      number.element,
      place,
      chart.canvas,
      values.element,
      button('Zerar mínima e máxima', reset),
      h(
        'p',
        { class: 'note' },
        'O sensor fica no topo da tela. Aponte a tela para onde a luz chega e não faça sombra com a mão.',
      ),
    );
  },
};
