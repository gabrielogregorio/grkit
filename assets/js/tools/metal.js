import { native, SENSOR } from '../core/native.js';
import { button, format, h, preferences, readouts, setWindow, toast, toggle } from '../core/ui.js';
import { Chart } from '../core/draw.js';
import { Smoother, clamp } from '../core/math.js';
import { MAX_THRESHOLD, METAL_DEFAULTS, MIN_THRESHOLD, MetalMeter } from '../core/metal-meter.js';

const LESSON_SECONDS = 8;

export default {
  id: 'metal', title: 'Metais', icon: 'metal',
  mount(root, life) {
    setWindow({ keepOn: true });
    const options = { ...METAL_DEFAULTS, ...preferences.get('metal', {}) };
    const meter = new MetalMeter(options);
    const chart = new Chart(['accent'], { seconds: 12, minimumSpan: 20, digits: 0, floor: 0 });
    const number = h('div', { class: 'big' }, '-', h('i', {}, 'µT'));
    const status = h('p', { class: 'center', role: 'status' });
    const values = readouts([['total', 'Campo total'], ['base', 'Referência'], ['peak', 'Pico'], ['axes', 'X / Y / Z']]);
    const smoother = new Smoother(0.12);
    let peak = 0;
    let lastBeep = 0;
    let lessonEnds = 0;
    const works = life.sensor(SENSOR.magnetic, 50, (vector, time) => {
      const smooth = smoother.add(vector, time);
      const change = meter.add(smooth, time);
      if (meter.base) {
        peak = Math.max(peak, change);
        chart.add(time, [change]);
      }
      values.set('total', `${format(Math.hypot(...smooth), 1)} µT`);
      values.set('axes', smooth.map((value) => format(value)).join(' / '));
    });

    const save = () => preferences.set('metal', options);
    const zero = () => { meter.restart(); peak = 0; lessonEnds = 0; };
    const limitValue = h('b', {});
    const limit = h('input', { type: 'range', min: MIN_THRESHOLD, max: MAX_THRESHOLD, 'aria-label': 'Alerta a partir de', oninput: () => { options.threshold = Number(limit.value); paintLimit(); save(); } });
    const paintLimit = () => {
      limit.value = options.threshold;
      limitValue.textContent = `${options.threshold} µT`;
      chart.mark = options.threshold;
    };
    const nudge = (step) => () => { options.threshold = clamp(options.threshold + step, MIN_THRESHOLD, MAX_THRESHOLD); paintLimit(); save(); };
    const learn = button('Ajustar sozinho', () => {
      if (!meter.base) {
        toast('Espere a leitura do ambiente terminar.');
        return;
      }
      meter.startLesson();
      lessonEnds = performance.now() + LESSON_SECONDS * 1000;
    });
    const switches = h('div', { class: 'stack-box' });
    const paintSwitches = () => {
      const option = (label, key, after = () => {}) => toggle(label, options[key], (on) => { options[key] = on; save(); after(); });
      switches.replaceChildren(
        h('div', { class: 'row' }, option('Som', 'sound'), option('Vibrar', 'vibrate')),
        option('Ignorar giro do celular', 'ignoreTurns', zero),
        option('Acompanhar o ambiente aos poucos', 'follow'));
    };

    life.frame((time) => {
      const learning = lessonEnds > 0;
      if (learning && performance.now() >= lessonEnds) {
        lessonEnds = 0;
        const found = meter.endLesson();
        if (found !== null) {
          options.threshold = found;
          paintLimit();
          save();
          toast(`Pronto. O alerta dispara a partir de ${found} µT.`);
        }
        peak = 0;
      }
      const alert = meter.base !== null && lessonEnds === 0 && meter.change > options.threshold;
      number.firstChild.data = format(meter.change, 1);
      number.classList.toggle('bad', alert);
      status.textContent = !meter.base ? 'Lendo o ambiente. Fique longe de metal.'
        : lessonEnds > 0 ? `Ande e mexa o celular longe de metal: ${Math.ceil((lessonEnds - performance.now()) / 1000)} s` : alert ? 'Metal por perto' : 'Nada por perto';
      learn.disabled = lessonEnds > 0;
      values.set('base', meter.base ? `${format(meter.base.total, 1)} µT` : 'lendo');
      values.set('peak', `${format(peak, 1)} µT`);
      chart.draw();
      const above = meter.change - options.threshold;
      if (alert && time - lastBeep > clamp(600 - above * 8, 90, 600)) {
        lastBeep = time;
        if (options.vibrate) {
          native.vibrate(25, 200);
        }
        if (options.sound) {
          const pitch = 400 + clamp(above, 0, 100) * 6;
          native.playTone(pitch, pitch, 50, 'both', false);
        }
      }
    });

    root.append(...(works ? [] : [h('p', { class: 'warning' }, 'Este aparelho não tem magnetômetro.')]), number, status, chart.canvas,
      h('label', { class: 'slider' }, h('span', {}, 'Alerta a partir de', limitValue), limit),
      h('div', { class: 'row' }, button('− 1', nudge(-1)), button('+ 1', nudge(1)), learn),
      button('Zerar aqui', zero, 'primary'), switches, values.element,
      button('Voltar ao padrão', () => {
        Object.assign(options, METAL_DEFAULTS);
        save();
        paintLimit();
        paintSwitches();
        zero();
        toast('Metais voltou ao padrão.');
      }),
      h('p', { class: 'note' }, 'Apita à toa? Toque em Ajustar sozinho e ande com o celular longe de metal: ele mede quanto o lugar varia e põe o alerta logo acima. Para procurar algo pequeno na parede, baixe o alerta e, se não for girar o celular, desligue Ignorar giro: fica mais sensível.'),
      h('p', { class: 'note' }, 'Acha ferro e aço (prego, parafuso, vergalhão) a poucos centímetros. Não acha cobre, alumínio nem fio com segurança: não use para decidir onde furar perto de instalação elétrica.'));
    paintLimit();
    paintSwitches();
  },
};
