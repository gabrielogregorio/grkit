import { native } from '../core/native.js';
import { button, h, overlay, preferences, segmented, setWindow, toast, toggle } from '../core/ui.js';
import { encode } from '../core/morse.js';
import { CHANNELS, MorseSender } from '../core/morse-sender.js';

const DOT_MS = 200;

export default {
  id: 'torch', title: 'Lanterna', icon: 'torch',
  mount(root, life) {
    setWindow({ keepOn: true });
    let mode = 'steady';
    let on = false;
    let rate = 4;
    let timer = 0;
    const channels = { lamp: true, screen: false, sound: false, vibration: false, ...preferences.get('sosChannels', {}) };
    const sender = new MorseSender({ lamp: (lit) => native.torch(lit), onstop: () => { if (on && mode === 'sos') { on = false; run(); } } });
    const sosControls = h('div', { hidden: true, class: 'stack-box' }, h('p', { class: 'note center' }, 'Enviar o SOS por'),
      h('div', { class: 'modes' }, CHANNELS.map(([name, label]) => toggle(label, channels[name], (chosen) => { channels[name] = chosen; preferences.set('sosChannels', channels); if (on) { on = false; run(); } }))));
    const slider = h('input', { type: 'range', min: 1, max: 12, value: rate, 'aria-label': 'Piscadas por segundo', oninput: () => { rate = Number(slider.value); caption.textContent = `${rate} piscadas por segundo`; } });
    const caption = h('p', { class: 'note center' }, `${rate} piscadas por segundo`);
    const blinkControls = h('div', { hidden: true }, slider, caption, h('p', { class: 'note' }, 'Luz piscando pode causar crise em quem tem epilepsia fotossensível.'));
    const switchButton = h('button', { class: 'button', style: 'width:200px;height:200px;border-radius:50%;font-size:24px;align-self:center;margin:24px 0' });
    const stop = () => { clearTimeout(timer); sender.stop(); native.torch(false); };
    const run = () => {
      const wanted = on;
      stop();
      on = wanted;
      switchButton.textContent = on ? 'Desligar' : 'Ligar';
      switchButton.classList.toggle('primary', on);
      switchButton.setAttribute('aria-pressed', on);
      if (!on) {
        return;
      }
      if (mode === 'sos') {
        if (!sender.start(encode('SOS').words, DOT_MS, channels, true)) {
          on = false;
          run();
        }
        return;
      }
      if (!native.torch(true)) {
        toast('O flash não respondeu. Feche o app de câmera e tente de novo.');
        on = false;
        run();
        return;
      }
      let index = 0;
      const next = () => {
        native.torch(index % 2 === 0);
        index += 1;
        timer = setTimeout(next, 500 / rate);
      };
      if (mode !== 'steady') {
        next();
      }
    };
    switchButton.addEventListener('click', () => { on = !on; run(); });
    life.native('pause', () => { on = false; run(); });
    life.onClose(stop);
    const screenLight = (color) => {
      const screen = h('div', { class: 'full', style: `background:${color}` });
      const close = overlay(screen, () => { native.brightness(-1); setWindow({ keepOn: true }); });
      screen.append(h('button', { class: 'close', onclick: () => close() }, 'Sair'));
      native.brightness(1);
      setWindow({ immersive: true, keepOn: true });
    };
    root.append(segmented([['steady', 'Contínua'], ['sos', 'SOS'], ['blink', 'Piscar']], mode, (choice) => { mode = choice; blinkControls.hidden = choice !== 'blink'; sosControls.hidden = choice !== 'sos'; run(); }), switchButton, blinkControls, sosControls,
      h('h2', { class: 'note' }, 'Usar a tela como luz'),
      h('div', { class: 'row' }, button('Branca', () => screenLight('#fff')), button('Quente', () => screenLight('#ffb46b')), button('Vermelha', () => screenLight('#f00'))),
      h('p', { class: 'note' }, 'A vermelha atrapalha menos a visão noturna: boa para usar com telescópio.'));
    run();
  },
};
