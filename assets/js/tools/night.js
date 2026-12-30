import { native } from '../core/native.js';
import { button, format, h, preferences, segmented, setWindow, toggle } from '../core/ui.js';
import { accessCard } from '../core/access.js';
import { placeSource, savedPlace } from '../core/place.js';

const DEFAULTS = { mode: 'manual', tone: 40, intensity: 70, dim: 10, start: '20:00', end: '06:00', smooth: true };
const PRESETS = [['Leve', { tone: 15, intensity: 45, dim: 0 }], ['Noite', { tone: 40, intensity: 70, dim: 10 }], ['Leitura', { tone: 55, intensity: 85, dim: 35 }], ['Vermelho', { tone: 100, intensity: 100, dim: 40 }]];
const TONES = [[20, 'âmbar claro'], [50, 'âmbar'], [85, 'laranja'], [101, 'vermelho']];
const minutes = (clock) => Number(clock.slice(0, 2)) * 60 + Number(clock.slice(3, 5));

export default {
  id: 'night', title: 'Luz noturna', icon: 'moon',
  mount(root, life) {
    setWindow({});
    const form = { ...DEFAULTS, ...preferences.get('night', {}) };
    const access = accessCard();
    const power = button('', () => {
      native.nightEnable(!JSON.parse(native.nightState()).enabled);
      setTimeout(refresh, 80);
    });
    const summary = h('p', { class: 'note' });
    const cut = h('p', { class: 'note' });

    const save = () => {
      preferences.set('night', form);
      const place = savedPlace();
      native.nightConfigure(JSON.stringify({
        mode: form.mode, tone: form.tone / 100, intensity: form.intensity / 100, dim: form.dim / 100,
        start: minutes(form.start), end: minutes(form.end), fade: form.smooth ? 30 : 0, ...(place && { latitude: place.latitude, longitude: place.longitude }),
      }));
      setTimeout(refresh, 80);
    };
    const sliders = [];
    const slider = (key, label, top, describe) => {
      const value = h('b', {});
      const input = h('input', { type: 'range', min: 0, max: top, value: form[key], 'aria-label': label, oninput: () => { form[key] = Number(input.value); paint(); save(); } });
      const paint = () => { input.value = form[key]; value.textContent = describe(form[key]); paintPresets(); };
      sliders.push(paint);

      return h('label', { class: 'slider' }, h('span', {}, label, value), input);
    };
    const presets = PRESETS.map(([name, values]) => {
      const element = button(name, () => {
        Object.assign(form, values);
        sliders.forEach((paint) => paint());
        save();
      });

      return { element, values };
    });
    const paintPresets = () => presets.forEach(({ element, values }) => {
      const chosen = Object.entries(values).every(([key, value]) => form[key] === value);
      element.classList.toggle('on', chosen);
      element.setAttribute('aria-pressed', chosen);
    });

    const schedule = h('div', { class: 'stack-box' });
    const clock = (key, label) => {
      const field = h('input', { class: 'field', type: 'time', value: form[key], onchange: () => { form[key] = field.value || DEFAULTS[key]; field.value = form[key]; save(); } });

      return h('label', { class: 'stack' }, label, field);
    };
    const paintSchedule = () => {
      const smooth = toggle('Entrar e sair aos poucos', form.smooth, (on) => { form.smooth = on; save(); });
      const place = savedPlace();
      schedule.replaceChildren(...{
        manual: [h('p', { class: 'note' }, 'Fica ligado até você desligar.')],
        hours: [h('div', { class: 'row' }, clock('start', 'Liga às'), clock('end', 'Desliga às')), smooth],
        sun: [h('p', { class: 'note' }, place ? `Liga ao anoitecer e desliga ao amanhecer, calculado sem internet com a posição ${placeSource(place)}.` : 'Falta saber onde você está para calcular o pôr do sol.'), button(place ? 'Mudar posição' : 'Escolher posição', () => window.__open('map'), place ? '' : 'primary'), smooth],
      }[form.mode]);
    };

    function refresh() {
      const state = JSON.parse(native.nightState());
      access.hidden = state.allowed;
      power.disabled = !state.allowed;
      power.textContent = state.enabled ? 'Desligar filtro' : 'Ligar filtro';
      power.classList.toggle('primary', !state.enabled);
      const active = state.strength >= 0.995 ? 'agora no máximo' : state.strength > 0 ? `agora em ${format(state.strength * 100)}%, mudando aos poucos` : 'agora fora do horário';
      summary.textContent = !state.enabled || !state.allowed ? '' : form.mode === 'manual' ? 'Ligado.' : `Ligado, ${active}. Nesta tela ele aparece inteiro para você ajustar.`;
      summary.hidden = summary.textContent === '';
      cut.textContent = `Corta cerca de ${format(state.blueCut * 100)}% da luz azul de uma tela branca.`;
    }

    root.append(access, power, summary, h('div', { class: 'presets' }, presets.map(({ element }) => element)),
      slider('tone', 'Cor', 100, (value) => TONES.find(([top]) => value < top)[1]),
      slider('intensity', 'Intensidade', 100, (value) => `${value}%`),
      slider('dim', 'Escurecer', 75, (value) => `${value}%`), cut,
      h('h2', { class: 'section' }, 'Quando'), segmented([['manual', 'Manual'], ['hours', 'Por horário'], ['sun', 'Pelo sol']], form.mode, (choice) => { form.mode = choice; paintSchedule(); save(); }), schedule,
      h('p', { class: 'note' }, 'Escurecer vai abaixo do brilho mínimo do celular. O filtro pode sair nos prints. Não ligue junto com o conforto ocular da Samsung, os dois somam.'),
      h('p', { class: 'note' }, 'Para ligar sem abrir o app: widget Luz noturna na tela inicial ou o botão nas configurações rápidas.'));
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
