import { SENSOR, ensurePermission, findSensor } from '../core/native.ts';
import { preferences } from '../core/settings.ts';
import { bigNumber, button, format, h, readouts, setWindow, type Tool } from '../core/ui.ts';
import { clamp, clockText } from '../core/math.ts';
import { at } from '../core/vectors.ts';

const STRIDE_BY_HEIGHT = 0.414;

export const stepsTool: Tool = {
  id: 'steps',
  title: 'Passos',
  icon: 'steps',
  mount(root, life) {
    setWindow({ keepOn: false });
    let height = preferences.get('heightCm');
    let session = preferences.get('stepSession');
    let total: number | null = null;
    let moments: number[] = [];
    let lastStepAt = 0;
    const number = bigNumber();
    const status = h('div', { class: 'warning' });
    const values = readouts([
      ['distance', 'Distância'],
      ['cadence', 'Ritmo'],
      ['time', 'Desde o início'],
      ['boot', 'Desde que o celular ligou'],
    ]);
    const input = h('input', {
      class: 'field',
      type: 'number',
      inputmode: 'numeric',
      value: height,
      onchange: () => {
        height = clamp(Number(input.value) || preferences.standard('heightCm'), 80, 230);
        input.value = String(height);
        preferences.set('heightCm', height);
      },
    });
    const restart = (): void => {
      session = { start: total ?? 0, at: Date.now(), pending: total === null };
      preferences.set('stepSession', session);
      moments = [];
    };
    const begin = async (): Promise<void> => {
      if (!(await ensurePermission('ACTIVITY_RECOGNITION')) || !findSensor(SENSOR.stepCounter)) {
        status.textContent = 'O contador de passos precisa da permissão de atividade física.';

        return;
      }
      if (!life.open) {
        return;
      }
      life.sensor(SENSOR.stepCounter, 10, ([count = 0]) => {
        total = count;
        // The chip counter restarts at zero with the phone, which would make the session negative.
        if (!session || session.pending || session.start > count) {
          session = { start: count, at: session?.pending ? session.at : Date.now(), pending: false };
          preferences.set('stepSession', session);
        }
      });
      life.sensor(SENSOR.stepDetector, 10, (_event, time) => {
        moments = [...moments, time].slice(-9);
        lastStepAt = performance.now();
      });
    };
    void begin();
    life.every(300, () => {
      if (total === null || !session) {
        return;
      }
      const steps = total - session.start;
      const walking = moments.length > 2 && performance.now() - lastStepAt < 3000;
      number.set(format(steps));
      values.set('distance', `${format((steps * height * STRIDE_BY_HEIGHT) / 100000, 2)} km`);
      values.set(
        'cadence',
        walking
          ? `${format(((moments.length - 1) / (at(moments, moments.length - 1) - at(moments, 0))) * 60)}/min`
          : 'parado',
      );
      values.set('time', clockText(Date.now() - session.at));
      values.set('boot', format(total));
    });
    root.append(
      status,
      number.element,
      h('p', { class: 'center note' }, 'passos'),
      values.element,
      button('Começar do zero', restart, 'primary'),
      h('label', { class: 'stack' }, 'Sua altura em cm (para estimar a distância)', input),
      h(
        'p',
        { class: 'note' },
        'Quem conta é o chip do celular: pode fechar o app e apagar a tela que a contagem continua.',
      ),
    );
  },
};
