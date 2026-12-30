import { native } from '../core/native.js';
import { button, confirm, format, h, preferences, setWindow, sheet, toast } from '../core/ui.js';

export default {
  id: 'counters', title: 'Contadores', icon: 'counter',
  mount(root, life) {
    setWindow({ keepOn: true });
    let counters = preferences.get('counters', [{ id: 1, name: 'Contador', value: 0, step: 1, goal: 0 }]);
    let selected = counters[0]?.id;
    const list = h('div', { class: 'body', style: 'padding:0' });
    const save = () => { preferences.set('counters', counters); paint(); };
    const add = (id, direction) => {
      const before = counters.find((counter) => counter.id === id);
      counters = counters.map((counter) => (counter.id === id ? { ...counter, value: counter.value + counter.step * direction } : counter));
      const after = counters.find((counter) => counter.id === id);
      const reached = after.goal > 0 && before.value < after.goal && after.value >= after.goal;
      native.vibrate(reached ? 500 : 18, reached ? 255 : 130);
      if (reached) {
        toast(`${after.name}: meta de ${format(after.goal)} atingida`);
      }
      selected = id;
      save();
    };
    const edit = (counter) => sheet(counter ? 'Editar contador' : 'Novo contador', (close) => {
      const current = counter || { name: '', value: 0, step: 1, goal: 0 };
      const field = (label, value, type = 'number') => {
        const input = h('input', { class: 'field', type, value, inputmode: type === 'number' ? 'numeric' : 'text', maxlength: 40 });

        return { input, element: h('label', { class: 'stack' }, label, input) };
      };
      const name = field('Nome', current.name, 'text');
      const value = field('Valor atual', current.value);
      const step = field('Conta de quanto em quanto', current.step);
      const goal = field('Meta (0 = sem meta)', current.goal);
      const whole = (input, fallback) => (Number.isFinite(Number(input.value)) && input.value !== '' ? Math.round(Number(input.value)) : fallback);

      return [name.element, h('div', { class: 'row' }, value.element, step.element), goal.element,
        button('Salvar', () => {
          const next = { id: counter?.id || Date.now(), name: name.input.value.trim() || 'Contador', value: whole(value.input, 0), step: Math.max(1, whole(step.input, 1)), goal: Math.max(0, whole(goal.input, 0)) };
          counters = counter ? counters.map((candidate) => (candidate.id === counter.id ? next : candidate)) : [...counters, next];
          selected = next.id;
          save();
          close();
        }, 'primary'),
        counter ? h('div', { class: 'row' }, button('Zerar', () => {
          counters = counters.map((candidate) => (candidate.id === counter.id ? { ...candidate, value: 0 } : candidate));
          save();
          close();
        }), button('Apagar', () => confirm(`Apagar "${counter.name}"?`, 'Não dá para desfazer.', 'Apagar', () => {
          counters = counters.filter((candidate) => candidate.id !== counter.id);
          selected = counters[0]?.id;
          save();
          close();
        }))) : ''];
    });
    const paint = () => list.replaceChildren(...counters.map((counter) => h('section', { class: 'counter', style: counter.id === selected ? 'box-shadow: inset 0 0 0 2px var(--accent)' : '' },
      h('header', {}, h('span', {}, counter.name), h('button', { class: 'icon-button', 'aria-label': `Editar ${counter.name}`, onclick: () => edit(counter) }, '⋯')),
      h('button', { class: 'step', 'aria-label': `Diminuir ${counter.name}`, onclick: () => add(counter.id, -1) }, '−'),
      h('button', { class: 'count', 'aria-label': `Somar em ${counter.name}, está em ${counter.value}`, onclick: () => add(counter.id, 1) }, format(counter.value),
        counter.goal ? h('small', {}, `meta ${format(counter.goal)}, ${format(Math.min(999, (counter.value / counter.goal) * 100))}%`) : null),
      h('button', { class: 'step', 'aria-label': `Somar em ${counter.name}`, onclick: () => add(counter.id, 1) }, '+'))));
    native.captureKeys(true);
    life.onClose(() => native.captureKeys(false));
    life.native('key', (key) => { if (selected) { add(selected, key === 'up' ? 1 : -1); } });
    root.append(list, button('Novo contador', () => edit(null), 'primary'), h('p', { class: 'note' }, 'As teclas de volume contam no contador destacado, sem olhar para a tela.'));
    paint();
  },
};
