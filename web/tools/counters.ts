import { native } from '../core/native.ts';
import { preferences, type Counter } from '../core/settings.ts';
import type { Close } from '../core/types.ts';
import { button, confirm, format, h, setWindow, sheet, toast, type Tool } from '../core/ui.ts';

export const countersTool: Tool = {
  id: 'counters',
  title: 'Contadores',
  icon: 'counter',
  mount(root, life) {
    setWindow({ keepOn: true });
    let counters = preferences.get('counters');
    let selected = counters[0]?.id;
    const list = h('div', { class: 'body', style: 'padding:0' });
    const save = (): void => {
      preferences.set('counters', counters);
      paint();
    };
    const add = (id: number, direction: 1 | -1): void => {
      const before = counters.find((counter) => counter.id === id);
      if (!before) {
        return;
      }
      const after = { ...before, value: before.value + before.step * direction };
      counters = counters.map((counter) => (counter === before ? after : counter));
      const reached = after.goal > 0 && before.value < after.goal && after.value >= after.goal;
      native.vibrate(reached ? 500 : 18, reached ? 255 : 130);
      if (reached) {
        toast(`${after.name}: meta de ${format(after.goal)} atingida`);
      }
      selected = id;
      save();
    };
    const edit = (counter: Counter | null): Close =>
      sheet(counter ? 'Editar contador' : 'Novo contador', (close) => {
        const current = counter ?? { name: '', value: 0, step: 1, goal: 0 };
        const field = (
          label: string,
          value: string | number,
          type = 'number',
        ): { readonly input: HTMLInputElement; readonly element: HTMLElement } => {
          const input = h('input', {
            class: 'field',
            type,
            value,
            inputmode: type === 'number' ? 'numeric' : 'text',
            maxlength: 40,
          });

          return { input, element: h('label', { class: 'stack' }, label, input) };
        };
        const name = field('Nome', current.name, 'text');
        const value = field('Valor atual', current.value);
        const step = field('Conta de quanto em quanto', current.step);
        const goal = field('Meta (0 = sem meta)', current.goal);
        const whole = (input: HTMLInputElement, fallback: number): number =>
          Number.isFinite(Number(input.value)) && input.value !== '' ? Math.round(Number(input.value)) : fallback;

        return [
          name.element,
          h('div', { class: 'row' }, value.element, step.element),
          goal.element,
          button(
            'Salvar',
            () => {
              const next = {
                id: counter?.id ?? Date.now(),
                name: name.input.value.trim() || 'Contador',
                value: whole(value.input, 0),
                step: Math.max(1, whole(step.input, 1)),
                goal: Math.max(0, whole(goal.input, 0)),
              };
              counters = counter
                ? counters.map((candidate) => (candidate.id === counter.id ? next : candidate))
                : [...counters, next];
              selected = next.id;
              save();
              close();
            },
            'primary',
          ),
          counter
            ? h(
                'div',
                { class: 'row' },
                button('Zerar', () => {
                  counters = counters.map((candidate) =>
                    candidate.id === counter.id ? { ...candidate, value: 0 } : candidate,
                  );
                  save();
                  close();
                }),
                button('Apagar', () =>
                  confirm(`Apagar "${counter.name}"?`, 'Não dá para desfazer.', 'Apagar', () => {
                    counters = counters.filter((candidate) => candidate.id !== counter.id);
                    selected = counters[0]?.id;
                    save();
                    close();
                  }),
                ),
              )
            : null,
        ];
      });
    const paint = (): void =>
      list.replaceChildren(
        ...counters.map((counter) =>
          h(
            'section',
            { class: 'counter', style: counter.id === selected ? 'box-shadow: inset 0 0 0 2px var(--accent)' : '' },
            h(
              'header',
              {},
              h('span', {}, counter.name),
              h(
                'button',
                { class: 'icon-button', 'aria-label': `Editar ${counter.name}`, onclick: () => edit(counter) },
                '⋯',
              ),
            ),
            h(
              'button',
              { class: 'step', 'aria-label': `Diminuir ${counter.name}`, onclick: () => add(counter.id, -1) },
              '−',
            ),
            h(
              'button',
              {
                class: 'count',
                'aria-label': `Somar em ${counter.name}, está em ${counter.value}`,
                onclick: () => add(counter.id, 1),
              },
              format(counter.value),
              counter.goal > 0 &&
                h(
                  'small',
                  {},
                  `meta ${format(counter.goal)}, ${format(Math.min(999, (counter.value / counter.goal) * 100))}%`,
                ),
            ),
            h(
              'button',
              { class: 'step', 'aria-label': `Somar em ${counter.name}`, onclick: () => add(counter.id, 1) },
              '+',
            ),
          ),
        ),
      );
    native.captureKeys(true);
    life.onClose(() => native.captureKeys(false));
    life.native('key', (key) => {
      if (selected !== undefined) {
        add(selected, key === 'up' ? 1 : -1);
      }
    });
    root.append(
      list,
      button('Novo contador', () => edit(null), 'primary'),
      h('p', { class: 'note' }, 'As teclas de volume contam no contador destacado, sem olhar para a tela.'),
    );
    paint();
  },
};
