import { native } from '../core/native.js';
import { button, format, h, preferences, setWindow, toast } from '../core/ui.js';
import { clockText } from '../core/math.js';

export default {
  id: 'stopwatch', title: 'Cronômetro', icon: 'stopwatch',
  mount(root, life) {
    setWindow({ keepOn: true });
    // Only instants are stored, so the count survives closing the app.
    let state = preferences.get('stopwatch', { startedAt: null, accumulated: 0, laps: [] });
    const elapsed = () => state.accumulated + (state.startedAt === null ? 0 : Date.now() - state.startedAt);
    const save = () => { preferences.set('stopwatch', state); paint(); };
    const number = h('div', { class: 'big' });
    const lap = h('p', { class: 'center note' });
    const list = h('div', { class: 'list grow', style: 'overflow-y:auto' });
    const startButton = button('', () => start(), 'primary');
    const lapButton = button('', () => second());
    const start = () => {
      state = state.startedAt === null ? { ...state, startedAt: Date.now() } : { ...state, accumulated: elapsed(), startedAt: null };
      native.vibrate(20, 150);
      save();
    };
    const second = () => {
      if (state.startedAt !== null) {
        state = { ...state, laps: [...state.laps, elapsed()] };
        native.vibrate(20, 150);
      } else {
        state = { startedAt: null, accumulated: 0, laps: [] };
      }
      save();
    };
    const paint = () => {
      const running = state.startedAt !== null;
      startButton.textContent = running ? 'Parar' : elapsed() > 0 ? 'Continuar' : 'Iniciar';
      lapButton.textContent = running || elapsed() === 0 ? 'Volta' : 'Zerar';
      lapButton.disabled = elapsed() === 0 && !running;
      exportButton.disabled = state.laps.length === 0;
      const durations = state.laps.map((mark, index) => mark - (state.laps[index - 1] || 0));
      const best = Math.min(...durations);
      const worst = Math.max(...durations);
      list.replaceChildren(...durations.map((duration, index) => h('div', {},
        h('span', { class: 'name' }, `Volta ${index + 1}`, h('small', {}, clockText(state.laps[index], true))),
        h('span', { class: `value ${durations.length > 1 && duration === best ? 'ok' : durations.length > 1 && duration === worst ? 'bad' : ''}` },
          `${clockText(duration, true)}${durations.length > 1 && duration === best ? ' melhor' : durations.length > 1 && duration === worst ? ' pior' : ''}`))).reverse());
    };
    const exportButton = button('Exportar', () => {
      const rows = state.laps.map((mark, index) => `${index + 1},${format((mark - (state.laps[index - 1] || 0)) / 1000, 2).replace(/\./g, '').replace(',', '.')},${(mark / 1000).toFixed(2)}`);
      toast(native.export(`grkit-voltas-${Date.now()}.csv`, 'text/csv', ['volta,tempo_s,acumulado_s', ...rows].join('\n')) ? 'Salvo em Downloads/GRKit' : 'Não consegui salvar.');
    });
    native.captureKeys(true);
    life.onClose(() => native.captureKeys(false));
    life.native('key', (key) => (key === 'up' ? start() : second()));
    life.frame(() => {
      number.textContent = clockText(elapsed(), true);
      lap.textContent = state.laps.length ? `volta ${state.laps.length + 1}: ${clockText(elapsed() - state.laps[state.laps.length - 1], true)}` : 'volume + inicia e para, volume - marca volta';
    });
    root.classList.add('fixed');
    root.append(h('div', { style: 'height:24px' }), number, lap, h('div', { class: 'row' }, lapButton, startButton), list, exportButton);
    paint();
  },
};
