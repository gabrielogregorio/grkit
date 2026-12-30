import { native } from '../core/native.js';
import { button, format, h, preferences, segmented, setWindow } from '../core/ui.js';
import { accessCard } from '../core/access.js';
import { DEFAULTS, PRESS, fromPlan, toPlan } from '../core/tap-plan.js';

const MODES = [
  ['single', 'Um ponto', 'Toca sempre no mesmo lugar.'],
  ['sequence', 'Em sequência', 'Toca no ponto 1, depois no 2, no 3 e volta ao começo. Até 20 pontos.'],
  ['together', 'Todos juntos', 'Toca em todos os pontos ao mesmo tempo, como vários dedos. Até 10 pontos.'],
  ['swipe', 'Deslizar', 'Arrasta o dedo do ponto 1 até o último, passando pelos do meio.'],
  ['hold', 'Segurar', 'Mantém o dedo apertado no ponto, solta e repete.'],
];
export default {
  id: 'taps', title: 'Autoclicker', icon: 'taps',
  mount(root, life) {
    setWindow({});
    const form = fromPlan(JSON.parse(native.tapPlan()), { ...DEFAULTS, ...preferences.get('taps', {}) });
    let edits = JSON.parse(native.tapState()).edits;
    let shown = null;
    let previous = '';
    const save = () => {
      preferences.set('taps', form);
      native.tapConfigure(JSON.stringify(toPlan(form)));
      explain();
    };
    const number = (label, value, minimum, onchange) => {
      const field = h('input', { class: 'field', type: 'number', inputmode: 'decimal', min: minimum, step: 'any', value, onchange: () => {
        const typed = Number(field.value);
        const safe = field.value !== '' && Number.isFinite(typed) ? Math.max(minimum, typed) : minimum;
        field.value = safe;
        onchange(safe);
        save();
      } });

      return h('label', { class: 'stack' }, label, field);
    };

    const status = h('div', { class: 'stack-box' });
    const paintStatus = () => {
      const text = native.tapState();
      if (text === previous) {
        return;
      }
      previous = text;
      const state = JSON.parse(text);
      if (state.edits !== edits) {
        // Changed in the floating panel.
        edits = state.edits;
        Object.assign(form, fromPlan(JSON.parse(native.tapPlan()), form));
        preferences.set('taps', form);
        paintAll();
      }
      const signature = `${state.enabled}${state.shown}`;
      if (signature === shown) {
        return;
      }
      shown = signature;
      if (!state.enabled) {
        status.replaceChildren(accessCard());
      } else {
        status.replaceChildren(state.shown ? button('Esconder a barra', () => native.tapShow(false)) : button('Mostrar a barra na tela', () => native.tapShow(true), 'primary'));
      }
    };

    const about = h('p', { class: 'note' });
    const details = h('div', { class: 'stack-box' });
    const summary = h('p', { class: 'note' });
    const explain = () => {
      const plan = toPlan(form);
      const pace = Math.max(20, plan.interval, plan.press);
      const rate = pace < 1000 ? `cerca de ${format(1000 / pace, 1)} por segundo` : `uma vez a cada ${format(pace / 1000, 1)} s`;
      const end = { never: 'até você parar', times: `e para depois de ${format(form.times)} ${form.mode === 'sequence' ? 'voltas' : 'vezes'}`, time: `e para depois de ${format(form.minutes, form.minutes % 1 ? 1 : 0)} min` }[form.stop];
      summary.textContent = `Começa ${format(plan.delay / 1000, plan.delay % 1000 ? 1 : 0)} s depois de Começar, ${rate}, ${end}.`;
    };
    const paintDetails = () => {
      about.textContent = MODES.find(([id]) => id === form.mode)[2];
      const [pressLabel, pressDefault] = PRESS[form.mode] || ['Duração do toque (ms)', 40];
      details.replaceChildren(
        h('div', { class: 'row end' }, number('Intervalo', form.interval, 0.02, (value) => { form.interval = value; }),
          segmented([['ms', 'ms'], ['s', 's'], ['min', 'min']], form.unit, (unit) => { form.unit = unit; save(); })),
        h('div', { class: 'row end' }, number('Espera pra começar (s)', form.delay, 0, (value) => { form.delay = value; }), number(pressLabel, form.press[form.mode] || pressDefault, 1, (value) => { form.press = { ...form.press, [form.mode]: value }; })),
        h('div', { class: 'row end' }, number('Variação (± ms)', form.jitter, 0, (value) => { form.jitter = value; }), form.mode === 'sequence' ? number('Pausa entre voltas (s)', form.cyclePause, 0, (value) => { form.cyclePause = value; }) : null));
      explain();
    };
    const limit = h('div', {});
    const paintLimit = () => limit.replaceChildren(...{
      never: [], times: [number(form.mode === 'sequence' ? 'Quantas voltas' : 'Quantas vezes', form.times, 1, (value) => { form.times = value; })], time: [number('Quantos minutos', form.minutes, 0.1, (value) => { form.minutes = value; })],
    }[form.stop]);
    const modes = h('div', { class: 'modes' });
    const paintModes = () => modes.replaceChildren(...MODES.map(([id, label]) => h('button', { class: `button ${id === form.mode ? 'on' : ''}`, 'aria-pressed': id === form.mode, onclick: () => { form.mode = id; paintModes(); paintDetails(); paintLimit(); save(); } }, label)));

    const stops = h('div', {});
    const paintStops = () => stops.replaceChildren(segmented([['never', 'Pra sempre'], ['times', 'Por vezes'], ['time', 'Por tempo']], form.stop, (choice) => { form.stop = choice; paintLimit(); save(); }));
    const paintAll = () => { paintModes(); paintDetails(); paintStops(); paintLimit(); };

    let hits = [];
    let total = 0;
    const score = h('span', {}, 'Área de teste: ponha um ponto aqui');
    const pad = h('div', { class: 'tap-pad', onpointerdown: () => {
      total += 1;
      const now = performance.now();
      hits = [...hits.filter((time) => now - time < 3000), now];
      const pace = hits.length > 1 ? ((hits.length - 1) * 1000) / (now - hits[0]) : 0;
      score.textContent = `${total} ${total === 1 ? 'toque' : 'toques'}, ${format(pace, 1)} por segundo`;
      pad.classList.toggle('hit');
    } }, score);

    root.append(status, h('h2', { class: 'section' }, 'Modo'), modes, about, h('h2', { class: 'section' }, 'Tempo'), details,
      h('h2', { class: 'section' }, 'Parar'), stops, limit, summary, pad,
      h('p', { class: 'note' }, 'Volume para baixo sempre para tudo, e apagar a tela também. Na barra: Mover arrasta, Ponto e Tirar mudam os alvos, Ajustes abre estas mesmas opções flutuando, sem sair do app em uso.'),
      h('p', { class: 'note' }, 'Para ligar sem abrir o app: ponha o widget Autoclicker na tela inicial ou o botão Autoclicker nas configurações rápidas.'));
    paintAll();
    save();
    life.every(500, paintStatus);
  },
};
