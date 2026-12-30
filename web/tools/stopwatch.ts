import { native } from '../core/native.ts';
import { preferences } from '../core/settings.ts';
import { button, h, saveText, setWindow, type Tool } from '../core/ui.ts';
import { clockText } from '../core/math.ts';
import { at } from '../core/vectors.ts';

const ORDINARY = { kind: '', note: '' };

function lapDurations(laps: readonly number[]): number[] {
  return laps.map((mark, index) => mark - at(laps, index - 1));
}

function rank(duration: number, best: number, worst: number): typeof ORDINARY {
  if (duration === best) {
    return { kind: 'ok', note: ' melhor' };
  }

  return duration === worst ? { kind: 'bad', note: ' pior' } : ORDINARY;
}

function startLabel(running: boolean, elapsed: number): string {
  if (running) {
    return 'Parar';
  }

  return elapsed > 0 ? 'Continuar' : 'Iniciar';
}

export const stopwatchTool: Tool = {
  id: 'stopwatch',
  title: 'Cronômetro',
  icon: 'stopwatch',
  mount(root, life) {
    setWindow({ keepOn: true });
    // Only instants are stored, so the count survives closing the app.
    let state = preferences.get('stopwatch');
    const elapsed = (): number => state.accumulated + (state.startedAt === null ? 0 : Date.now() - state.startedAt);
    const save = (): void => {
      preferences.set('stopwatch', state);
      paint();
    };
    const number = h('div', { class: 'big' });
    const lap = h('p', { class: 'center note' });
    const list = h('div', { class: 'list grow', style: 'overflow-y:auto' });
    const startButton = button('', () => start(), 'primary');
    const lapButton = button('', () => second());
    const start = (): void => {
      state =
        state.startedAt === null
          ? { ...state, startedAt: Date.now() }
          : { ...state, accumulated: elapsed(), startedAt: null };
      native.vibrate(20, 150);
      save();
    };
    const second = (): void => {
      if (state.startedAt !== null) {
        state = { ...state, laps: [...state.laps, elapsed()] };
        native.vibrate(20, 150);
      } else {
        state = { startedAt: null, accumulated: 0, laps: [] };
      }
      save();
    };
    const paint = (): void => {
      const running = state.startedAt !== null;
      startButton.textContent = startLabel(running, elapsed());
      lapButton.textContent = running || elapsed() === 0 ? 'Volta' : 'Zerar';
      lapButton.disabled = elapsed() === 0 && !running;
      exportButton.disabled = state.laps.length === 0;
      const durations = lapDurations(state.laps);
      const best = Math.min(...durations);
      const worst = Math.max(...durations);
      list.replaceChildren(
        ...durations
          .map((duration, index) => {
            const { kind, note } = durations.length > 1 ? rank(duration, best, worst) : ORDINARY;

            return h(
              'div',
              {},
              h(
                'span',
                { class: 'name' },
                `Volta ${index + 1}`,
                h('small', {}, clockText(at(state.laps, index), true)),
              ),
              h('span', { class: `value ${kind}` }, `${clockText(duration, true)}${note}`),
            );
          })
          .reverse(),
      );
    };
    const exportButton = button('Exportar', () => {
      const rows = lapDurations(state.laps).map(
        (duration, index) =>
          `${index + 1},${(duration / 1000).toFixed(2)},${(at(state.laps, index) / 1000).toFixed(2)}`,
      );
      saveText(`grkit-voltas-${Date.now()}.csv`, 'text/csv', ['volta,tempo_s,acumulado_s', ...rows].join('\n'));
    });
    native.captureKeys(true);
    life.onClose(() => native.captureKeys(false));
    life.native('key', (key) => (key === 'up' ? start() : second()));
    life.frame(() => {
      number.textContent = clockText(elapsed(), true);
      lap.textContent = state.laps.length
        ? `volta ${state.laps.length + 1}: ${clockText(elapsed() - at(state.laps, state.laps.length - 1), true)}`
        : 'volume + inicia e para, volume - marca volta';
    });
    root.classList.add('fixed');
    root.append(
      h('div', { style: 'height:24px' }),
      number,
      lap,
      h('div', { class: 'row' }, lapButton, startButton),
      list,
      exportButton,
    );
    paint();
  },
};
