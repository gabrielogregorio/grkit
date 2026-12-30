import { ensurePermission, native } from '../core/native.js';
import { button, h, preferences, setWindow, toast } from '../core/ui.js';
import { clockText, typedDuration } from '../core/math.js';

const PRESETS = [1, 3, 5, 10, 15, 25, 30, 60];
const MINUTE = 60000;

export default {
  id: 'timer', title: 'Timer', icon: 'timer',
  mount(root, life) {
    setWindow({ keepOn: true });
    let timers = preferences.get('timers', []);
    let digits = '';
    const typed = h('div', { class: 'big' });
    const list = h('div', { class: 'list' });
    const label = h('input', { class: 'field', placeholder: 'Nome (opcional): arroz, roupa...', maxlength: 40, 'aria-label': 'Nome do timer' });
    const save = () => preferences.set('timers', timers);
    const paintTyped = () => {
      const padded = digits.padStart(6, '0');
      typed.textContent = `${padded.slice(0, 2)}:${padded.slice(2, 4)}:${padded.slice(4)}`;
    };
    const arm = (timer) => {
      if (!native.timerSet(timer.id, timer.endsAt, timer.label)) {
        toast('O Android bloqueou o alarme exato. Deixe o app aberto até terminar.');
      }
    };
    const start = async (duration) => {
      if (duration <= 0) {
        toast('Digite o tempo primeiro.');
        return;
      }
      if (!(await ensurePermission('POST_NOTIFICATIONS'))) {
        toast('Sem permissão de notificação o timer não toca.');
      }
      const id = timers.reduce((highest, timer) => Math.max(highest, timer.id), 0) + 1;
      const timer = { id, label: label.value.trim() || `Timer de ${clockText(duration)}`, duration, endsAt: Date.now() + duration, remaining: null };
      timers = [timer, ...timers];
      arm(timer);
      save();
      digits = '';
      label.value = '';
      paintTyped();
      paintList();
    };
    const change = (id, update) => {
      timers = timers.map((timer) => (timer.id === id ? { ...timer, ...update(timer) } : timer));
      const timer = timers.find((candidate) => candidate.id === id);
      native.timerCancel(id);
      if (timer.remaining === null) {
        arm(timer);
      }
      save();
      paintList();
    };
    const clocks = new Map();
    const paintList = () => {
      clocks.clear();
      list.replaceChildren(...timers.map((timer) => {
        const clock = h('b', { style: 'font-size:28px;font-weight:500' });
        clocks.set(timer.id, clock);
        const left = timer.remaining ?? timer.endsAt - Date.now();
        const done = left <= 0;

        return h('div', { style: 'flex-wrap:wrap' },
          h('span', { class: 'name' }, clock, h('small', {}, timer.label)),
          done ? button('Repetir', () => change(timer.id, ({ duration }) => ({ endsAt: Date.now() + duration, remaining: null })))
            : button(timer.remaining === null ? 'Pausar' : 'Seguir', () => change(timer.id, (current) => (current.remaining === null
              ? { remaining: current.endsAt - Date.now() } : { endsAt: Date.now() + current.remaining, remaining: null }))),
          done ? null : button('+1 min', () => change(timer.id, (current) => (current.remaining === null ? { endsAt: current.endsAt + MINUTE } : { remaining: current.remaining + MINUTE }))),
          h('button', { class: 'icon-button', 'aria-label': `Remover ${timer.label}`, onclick: () => {
            native.timerCancel(timer.id);
            timers = timers.filter((candidate) => candidate.id !== timer.id);
            save();
            paintList();
          } }, '✕'));
      }));
    };
    const finished = new Set(timers.filter((timer) => timer.remaining === null && timer.endsAt <= Date.now()).map((timer) => timer.id));
    life.every(200, () => {
      let repaint = false;
      for (const timer of timers) {
        const left = timer.remaining ?? timer.endsAt - Date.now();
        const clock = clocks.get(timer.id);
        if (clock) {
          clock.textContent = left > 0 ? clockText(Math.ceil(left / 1000) * 1000) : 'Terminou';
        }
        if (left > 0) {
          finished.delete(timer.id);
        } else if (!finished.has(timer.id)) {
          finished.add(timer.id);
          repaint = true;
        }
      }
      if (repaint) {
        paintList();
      }
    });
    const press = (key) => {
      digits = key === 'back' ? digits.slice(0, -1) : (digits + key).replace(/^0+/, '').slice(0, 6);
      paintTyped();
    };
    root.append(list, typed,
      h('div', { class: 'presets' }, PRESETS.map((minutes) => button(minutes === 60 ? '1 h' : `${minutes} min`, () => start(minutes * MINUTE)))),
      h('div', { class: 'keypad' }, ['1', '2', '3', '4', '5', '6', '7', '8', '9', '00', '0'].map((key) => h('button', { onclick: () => press(key) }, key)), h('button', { 'aria-label': 'Apagar', onclick: () => press('back') }, '⌫')),
      label, button('Iniciar', () => start(typedDuration(digits)), 'primary'),
      h('p', { class: 'note' }, 'Pode ter vários ao mesmo tempo. Toca como alarme mesmo com o app fechado e a tela apagada.'));
    paintTyped();
    paintList();
  },
};
