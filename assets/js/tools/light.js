import { SENSOR, findSensor } from '../core/native.js';
import { button, format, h, readouts, setWindow } from '../core/ui.js';
import { Chart } from '../core/draw.js';

const PLACES = [[5, 'Quase escuro'], [50, 'Corredor, luz de descanso'], [150, 'Sala à noite'], [300, 'Cozinha, banheiro'], [500, 'Bom para ler e trabalhar'], [1000, 'Bancada, trabalho fino'], [5000, 'Perto da janela'], [20000, 'Dia nublado, sombra'], [Infinity, 'Sol direto']];

export default {
  id: 'light', title: 'Luz', icon: 'light',
  mount(root, life) {
    setWindow({ keepOn: true });
    const chart = new Chart(['warn'], { seconds: 30, minimumSpan: 20, digits: 0, floor: 0 });
    const number = h('div', { class: 'big' }, '-', h('i', {}, 'lux'));
    const place = h('p', { class: 'center' });
    const values = readouts([['min', 'Mínima'], ['max', 'Máxima'], ['mean', 'Média'], ['ev', 'Exposição (EV 100)'], ['color', 'Canais Samsung']]);
    let latest = null;
    let low = Infinity;
    let high = 0;
    let sum = 0;
    let count = 0;
    const reset = () => { low = Infinity; high = 0; sum = 0; count = 0; };
    const works = life.sensor(SENSOR.light, 20, ([lux]) => { latest = lux; });
    if (findSensor(SENSOR.samsungColor)) {
      // Samsung does not document this sensor, so the raw channels are shown without a unit.
      life.sensor(SENSOR.samsungColor, 5, (channels) => values.set('color', channels.slice(0, 3).map((value) => format(value)).join(' / ')));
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
      number.firstChild.data = format(latest, latest < 10 ? 1 : 0);
      place.textContent = PLACES.find(([limit]) => latest <= limit)[1];
      values.set('min', format(low));
      values.set('max', format(high));
      values.set('mean', format(sum / count));
      values.set('ev', latest > 0 ? format(Math.log2(latest / 2.5), 1) : '-');
      chart.draw();
    });
    root.append(...(works ? [] : [h('p', { class: 'warning' }, 'Este aparelho não tem sensor de luz.')]), number, place, chart.canvas, values.element, button('Zerar mínima e máxima', reset),
      h('p', { class: 'note' }, 'O sensor fica no topo da tela. Aponte a tela para onde a luz chega e não faça sombra com a mão.'));
  },
};
