import { native, phone } from '../core/native.ts';
import { preferences } from '../core/settings.ts';
import { button, format, h, segmented, setWindow, type Tool } from '../core/ui.ts';
import { accessCard } from '../core/access.ts';
import { at } from '../core/vectors.ts';
import { fromPlan, pressOf, toPlan, type TapMode } from '../core/tap-plan.ts';

const MODES: readonly { readonly id: TapMode; readonly label: string; readonly about: string }[] = [
  { id: 'single', label: 'Um ponto', about: 'Toca sempre no mesmo lugar.' },
  {
    id: 'sequence',
    label: 'Em sequência',
    about: 'Toca no ponto 1, depois no 2, no 3 e volta ao começo. Até 20 pontos.',
  },
  {
    id: 'together',
    label: 'Todos juntos',
    about: 'Toca em todos os pontos ao mesmo tempo, como vários dedos. Até 10 pontos.',
  },
  { id: 'swipe', label: 'Deslizar', about: 'Arrasta o dedo do ponto 1 até o último, passando pelos do meio.' },
  { id: 'hold', label: 'Segurar', about: 'Mantém o dedo apertado no ponto, solta e repete.' },
];
const UNITS = [
  ['ms', 'ms'],
  ['s', 's'],
  ['min', 'min'],
] as const;
const STOPS = [
  ['never', 'Pra sempre'],
  ['times', 'Por vezes'],
  ['time', 'Por tempo'],
] as const;
/** Android does not take gestures faster than this. */
const FASTEST_MS = 20;
const PACE_WINDOW_MS = 3000;

const oneDigit = (value: number): string => format(value, value % 1 ? 1 : 0);

export const tapsTool: Tool = {
  id: 'taps',
  title: 'Autoclicker',
  icon: 'taps',
  mount(root, life) {
    setWindow({});
    const form = { ...fromPlan(phone.tapPlan(), preferences.get('taps')) };
    let { edits } = phone.tapState();
    let shown = '';
    const save = (): void => {
      preferences.set('taps', form);
      native.tapConfigure(JSON.stringify(toPlan(form)));
      explain();
    };
    const number = (label: string, value: number, minimum: number, onchange: (value: number) => void): HTMLElement => {
      const field = h('input', {
        class: 'field',
        type: 'number',
        inputmode: 'decimal',
        min: minimum,
        step: 'any',
        value,
        onchange: () => {
          const typed = Number(field.value);
          const safe = field.value !== '' && Number.isFinite(typed) ? Math.max(minimum, typed) : minimum;
          field.value = String(safe);
          onchange(safe);
          save();
        },
      });

      return h('label', { class: 'stack' }, label, field);
    };

    const status = h('div', { class: 'stack-box' });
    const paintStatus = (): void => {
      const state = phone.tapState();
      if (state.edits !== edits) {
        // Changed in the floating panel.
        edits = state.edits;
        Object.assign(form, fromPlan(phone.tapPlan(), form));
        preferences.set('taps', form);
        paintAll();
      }
      const signature = JSON.stringify([state.enabled, state.shown]);
      if (signature === shown) {
        return;
      }
      shown = signature;
      if (!state.enabled) {
        status.replaceChildren(accessCard());
      } else {
        status.replaceChildren(
          state.shown
            ? button('Esconder a barra', () => native.tapShow(false))
            : button('Mostrar a barra na tela', () => native.tapShow(true), 'primary'),
        );
      }
    };

    const about = h('p', { class: 'note' });
    const details = h('div', { class: 'stack-box' });
    const summary = h('p', { class: 'note' });
    const ending = (): string => {
      switch (form.stop) {
        case 'never':
          return 'até você parar';
        case 'times':
          return `e para depois de ${format(form.times)} ${form.mode === 'sequence' ? 'voltas' : 'vezes'}`;
        case 'time':
          return `e para depois de ${oneDigit(form.minutes)} min`;
      }
    };
    const explain = (): void => {
      const plan = toPlan(form);
      const pace = Math.max(FASTEST_MS, plan.interval, plan.press);
      const rate =
        pace < 1000 ? `cerca de ${format(1000 / pace, 1)} por segundo` : `uma vez a cada ${format(pace / 1000, 1)} s`;
      summary.textContent = `Começa ${oneDigit(plan.delay / 1000)} s depois de Começar, ${rate}, ${ending()}.`;
    };
    const paintDetails = (): void => {
      about.textContent = MODES.find(({ id }) => id === form.mode)?.about ?? '';
      const press = pressOf(form);
      details.replaceChildren(
        h(
          'div',
          { class: 'row end' },
          number('Intervalo', form.interval, 0.02, (value) => {
            form.interval = value;
          }),
          segmented(UNITS, form.unit, (unit) => {
            form.unit = unit;
            save();
          }),
        ),
        h(
          'div',
          { class: 'row end' },
          number('Espera pra começar (s)', form.delay, 0, (value) => {
            form.delay = value;
          }),
          number(press.label, press.milliseconds, 1, (value) => {
            form.press = { ...form.press, [form.mode]: value };
          }),
        ),
        h(
          'div',
          { class: 'row end' },
          number('Variação (± ms)', form.jitter, 0, (value) => {
            form.jitter = value;
          }),
          form.mode === 'sequence'
            ? number('Pausa entre voltas (s)', form.cyclePause, 0, (value) => {
                form.cyclePause = value;
              })
            : null,
        ),
      );
      explain();
    };
    const limit = h('div', {});
    const limitControls = (): readonly HTMLElement[] => {
      switch (form.stop) {
        case 'never':
          return [];
        case 'times':
          return [
            number(form.mode === 'sequence' ? 'Quantas voltas' : 'Quantas vezes', form.times, 1, (value) => {
              form.times = value;
            }),
          ];
        case 'time':
          return [
            number('Quantos minutos', form.minutes, 0.1, (value) => {
              form.minutes = value;
            }),
          ];
      }
    };
    const paintLimit = (): void => limit.replaceChildren(...limitControls());
    const modes = h('div', { class: 'modes' });
    const paintModes = (): void =>
      modes.replaceChildren(
        ...MODES.map(({ id, label }) =>
          h(
            'button',
            {
              class: `button ${id === form.mode ? 'on' : ''}`,
              'aria-pressed': String(id === form.mode),
              onclick: () => {
                form.mode = id;
                paintModes();
                paintDetails();
                paintLimit();
                save();
              },
            },
            label,
          ),
        ),
      );

    const stops = h('div', {});
    const paintStops = (): void =>
      stops.replaceChildren(
        segmented(STOPS, form.stop, (choice) => {
          form.stop = choice;
          paintLimit();
          save();
        }),
      );
    const paintAll = (): void => {
      paintModes();
      paintDetails();
      paintStops();
      paintLimit();
    };

    let hits: number[] = [];
    let total = 0;
    const score = h('span', {}, 'Área de teste: ponha um ponto aqui');
    const pad = h(
      'div',
      {
        class: 'tap-pad',
        onpointerdown: () => {
          total += 1;
          const now = performance.now();
          hits = [...hits.filter((time) => now - time < PACE_WINDOW_MS), now];
          const pace = hits.length > 1 ? ((hits.length - 1) * 1000) / (now - at(hits, 0)) : 0;
          score.textContent = `${total} ${total === 1 ? 'toque' : 'toques'}, ${format(pace, 1)} por segundo`;
          pad.classList.toggle('hit');
        },
      },
      score,
    );

    root.append(
      status,
      h('h2', { class: 'section' }, 'Modo'),
      modes,
      about,
      h('h2', { class: 'section' }, 'Tempo'),
      details,
      h('h2', { class: 'section' }, 'Parar'),
      stops,
      limit,
      summary,
      pad,
      h(
        'p',
        { class: 'note' },
        'Volume para baixo sempre para tudo, e apagar a tela também. Na barra: Mover arrasta, Ponto e Tirar mudam os alvos, Ajustes abre estas mesmas opções flutuando, sem sair do app em uso.',
      ),
      h(
        'p',
        { class: 'note' },
        'Para ligar sem abrir o app: ponha o widget Autoclicker na tela inicial ou o botão Autoclicker nas configurações rápidas.',
      ),
    );
    paintAll();
    save();
    life.every(500, paintStatus);
  },
};
