import { native, phone } from '../core/native.ts';
import { preferences, type Settings } from '../core/settings.ts';
import { button, format, h, segmented, setWindow, toggle, type Tool } from '../core/ui.ts';
import { accessCard } from '../core/access.ts';
import type { NightState } from '../core/answers.ts';
import { placeSource } from '../core/place.ts';

type NightForm = Settings['night'];
type Level = 'tone' | 'intensity' | 'dim';

const PRESETS: readonly { readonly name: string; readonly levels: Readonly<Record<Level, number>> }[] = [
  { name: 'Leve', levels: { tone: 15, intensity: 45, dim: 0 } },
  { name: 'Noite', levels: { tone: 40, intensity: 70, dim: 10 } },
  { name: 'Leitura', levels: { tone: 55, intensity: 85, dim: 35 } },
  { name: 'Vermelho', levels: { tone: 100, intensity: 100, dim: 40 } },
];
const TONES = [
  { top: 20, name: 'âmbar claro' },
  { top: 50, name: 'âmbar' },
  { top: 85, name: 'laranja' },
];
const MODES = [
  ['manual', 'Manual'],
  ['hours', 'Por horário'],
  ['sun', 'Pelo sol'],
] as const;
const FADE_MINUTES = 30;
/** The filter changes on another thread: this is how long until its state answers right. */
const SETTLE_MS = 80;

const minutesOf = (clock: string): number => Number(clock.slice(0, 2)) * 60 + Number(clock.slice(3, 5));
const toneName = (value: number): string => TONES.find(({ top }) => value < top)?.name ?? 'vermelho';

function strengthText(strength: number): string {
  if (strength >= 0.995) {
    return 'agora no máximo';
  }

  return strength > 0 ? `agora em ${format(strength * 100)}%, mudando aos poucos` : 'agora fora do horário';
}

function summaryOf(state: NightState, mode: NightForm['mode']): string {
  if (!state.enabled || !state.allowed) {
    return '';
  }

  return mode === 'manual'
    ? 'Ligado.'
    : `Ligado, ${strengthText(state.strength)}. Nesta tela ele aparece inteiro para você ajustar.`;
}

export const nightTool: Tool = {
  id: 'night',
  title: 'Luz noturna',
  icon: 'moon',
  mount(root, life) {
    setWindow({});
    const form = preferences.get('night');
    const access = accessCard();
    const power = button('', () => {
      native.nightEnable(!phone.nightState().enabled);
      setTimeout(refresh, SETTLE_MS);
    });
    const summary = h('p', { class: 'note' });
    const cut = h('p', { class: 'note' });

    const save = (): void => {
      preferences.set('night', form);
      const place = preferences.get('lastPlace');
      native.nightConfigure(
        JSON.stringify({
          mode: form.mode,
          tone: form.tone / 100,
          intensity: form.intensity / 100,
          dim: form.dim / 100,
          start: minutesOf(form.start),
          end: minutesOf(form.end),
          fade: form.smooth ? FADE_MINUTES : 0,
          ...(place && { latitude: place.latitude, longitude: place.longitude }),
        }),
      );
      setTimeout(refresh, SETTLE_MS);
    };
    const sliders: (() => void)[] = [];
    const slider = (key: Level, label: string, top: number, describe: (value: number) => string): HTMLElement => {
      const value = h('b', {});
      const input = h('input', {
        type: 'range',
        min: 0,
        max: top,
        value: form[key],
        'aria-label': label,
        oninput: () => {
          form[key] = Number(input.value);
          paint();
          save();
        },
      });
      const paint = (): void => {
        input.value = String(form[key]);
        value.textContent = describe(form[key]);
        paintPresets();
      };
      sliders.push(paint);

      return h('label', { class: 'slider' }, h('span', {}, label, value), input);
    };
    const presets = PRESETS.map(({ name, levels }) => {
      const element = button(name, () => {
        Object.assign(form, levels);
        sliders.forEach((paint) => paint());
        save();
      });

      return { element, levels };
    });
    const paintPresets = (): void =>
      presets.forEach(({ element, levels }) => {
        const chosen = form.tone === levels.tone && form.intensity === levels.intensity && form.dim === levels.dim;
        element.classList.toggle('on', chosen);
        element.setAttribute('aria-pressed', String(chosen));
      });

    const schedule = h('div', { class: 'stack-box' });
    const clock = (key: 'start' | 'end', label: string): HTMLElement => {
      const field = h('input', {
        class: 'field',
        type: 'time',
        value: form[key],
        onchange: () => {
          form[key] = field.value || preferences.standard('night')[key];
          field.value = form[key];
          save();
        },
      });

      return h('label', { class: 'stack' }, label, field);
    };
    const scheduleControls = (): readonly HTMLElement[] => {
      if (form.mode === 'manual') {
        return [h('p', { class: 'note' }, 'Fica ligado até você desligar.')];
      }
      const smooth = toggle('Entrar e sair aos poucos', form.smooth, (on) => {
        form.smooth = on;
        save();
      });
      if (form.mode === 'hours') {
        return [h('div', { class: 'row' }, clock('start', 'Liga às'), clock('end', 'Desliga às')), smooth];
      }
      const place = preferences.get('lastPlace');
      const about = place
        ? `Liga ao anoitecer e desliga ao amanhecer, calculado sem internet com a posição ${placeSource(place)}.`
        : 'Falta saber onde você está para calcular o pôr do sol.';

      return [
        h('p', { class: 'note' }, about),
        button(place ? 'Mudar posição' : 'Escolher posição', () => window.__open('map'), place ? '' : 'primary'),
        smooth,
      ];
    };
    const paintSchedule = (): void => schedule.replaceChildren(...scheduleControls());

    function refresh(): void {
      const state = phone.nightState();
      access.hidden = state.allowed;
      power.disabled = !state.allowed;
      power.textContent = state.enabled ? 'Desligar filtro' : 'Ligar filtro';
      power.classList.toggle('primary', !state.enabled);
      summary.textContent = summaryOf(state, form.mode);
      summary.hidden = summary.textContent === '';
      cut.textContent = `Corta cerca de ${format(state.blueCut * 100)}% da luz azul de uma tela branca.`;
    }

    root.append(
      access,
      power,
      summary,
      h(
        'div',
        { class: 'presets' },
        presets.map(({ element }) => element),
      ),
      slider('tone', 'Cor', 100, toneName),
      slider('intensity', 'Intensidade', 100, (value) => `${value}%`),
      slider('dim', 'Escurecer', 75, (value) => `${value}%`),
      cut,
      h('h2', { class: 'section' }, 'Quando'),
      segmented(MODES, form.mode, (choice) => {
        form.mode = choice;
        paintSchedule();
        save();
      }),
      schedule,
      h(
        'p',
        { class: 'note' },
        'Escurecer vai abaixo do brilho mínimo do celular. O filtro pode sair nos prints. Não ligue junto com o conforto ocular da Samsung, os dois somam.',
      ),
      h(
        'p',
        { class: 'note' },
        'Para ligar sem abrir o app: widget Luz noturna na tela inicial ou o botão nas configurações rápidas.',
      ),
    );
    sliders.forEach((paint) => paint());
    paintSchedule();
    save();
    native.nightPreview(true);
    life.native('pause', () => native.nightPreview(false));
    life.native('resume', () => native.nightPreview(true));
    life.onClose(() => native.nightPreview(false));
    life.every(1000, refresh);
  },
};
