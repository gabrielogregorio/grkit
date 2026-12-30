import { native } from '../core/native.ts';
import { preferences } from '../core/settings.ts';
import { button, h, overlay, segmented, setWindow, toast, toggle, type Tool } from '../core/ui.ts';
import { CHANNELS, MorseSender } from '../core/morse-sender.ts';
import { encode } from '../core/morse.ts';

const DOT_MS = 200;
const FASTEST_BLINK = 12;
const MODES = [
  ['steady', 'Contínua'],
  ['sos', 'SOS'],
  ['blink', 'Piscar'],
] as const;
type Mode = (typeof MODES)[number][0];

function screenLight(color: string): void {
  const screen = h('div', { class: 'full', style: `background:${color}` });
  const close = overlay(screen, () => {
    native.brightness(-1);
    setWindow({ keepOn: true });
  });
  screen.append(h('button', { class: 'close', onclick: close }, 'Sair'));
  native.brightness(1);
  setWindow({ immersive: true, keepOn: true });
}

export const torchTool: Tool = {
  id: 'torch',
  title: 'Lanterna',
  icon: 'torch',
  mount(root, life) {
    setWindow({ keepOn: true });
    let mode: Mode = 'steady';
    let on = false;
    let rate = 4;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const channels = preferences.get('sosChannels');
    const sender = new MorseSender({
      lamp: (lit) => native.torch(lit),
      onstop: () => {
        if (on && mode === 'sos') {
          turn(false);
        }
      },
    });
    const sosControls = h(
      'div',
      { hidden: true, class: 'stack-box' },
      h('p', { class: 'note center' }, 'Enviar o SOS por'),
      h(
        'div',
        { class: 'modes' },
        CHANNELS.map(({ name, label }) =>
          toggle(label, channels[name], (chosen) => {
            channels[name] = chosen;
            preferences.set('sosChannels', channels);
            if (on) {
              turn(false);
            }
          }),
        ),
      ),
    );
    const slider = h('input', {
      type: 'range',
      min: 1,
      max: FASTEST_BLINK,
      value: rate,
      'aria-label': 'Piscadas por segundo',
      oninput: () => {
        rate = Number(slider.value);
        caption.textContent = `${rate} piscadas por segundo`;
      },
    });
    const caption = h('p', { class: 'note center' }, `${rate} piscadas por segundo`);
    const blinkControls = h(
      'div',
      { hidden: true },
      slider,
      caption,
      h('p', { class: 'note' }, 'Luz piscando pode causar crise em quem tem epilepsia fotossensível.'),
    );
    const switchButton = h('button', {
      class: 'button',
      style: 'width:200px;height:200px;border-radius:50%;font-size:24px;align-self:center;margin:24px 0',
    });
    const stop = (): void => {
      clearTimeout(timer);
      sender.stop();
      native.torch(false);
    };
    const turn = (wanted: boolean): void => {
      // Off first: the sender tells when it stops, and that must not turn off what starts now.
      on = false;
      stop();
      on = wanted && light();
      switchButton.textContent = on ? 'Desligar' : 'Ligar';
      switchButton.classList.toggle('primary', on);
      switchButton.setAttribute('aria-pressed', String(on));
    };
    /** Starts the chosen mode and tells whether it worked. */
    const light = (): boolean => {
      if (mode === 'sos') {
        return sender.start(encode('SOS').words, DOT_MS, channels, true);
      }
      if (!native.torch(true)) {
        toast('O flash não respondeu. Feche o app de câmera e tente de novo.');

        return false;
      }
      if (mode === 'blink') {
        blink(true);
      }

      return true;
    };
    const blink = (lit: boolean): void => {
      native.torch(lit);
      timer = setTimeout(() => blink(!lit), 500 / rate);
    };
    switchButton.addEventListener('click', () => turn(!on));
    life.native('pause', () => turn(false));
    life.onClose(() => turn(false));
    root.append(
      segmented(MODES, mode, (choice) => {
        mode = choice;
        blinkControls.hidden = choice !== 'blink';
        sosControls.hidden = choice !== 'sos';
        turn(on);
      }),
      switchButton,
      blinkControls,
      sosControls,
      h('h2', { class: 'note' }, 'Usar a tela como luz'),
      h(
        'div',
        { class: 'row' },
        button('Branca', () => screenLight('#fff')),
        button('Quente', () => screenLight('#ffb46b')),
        button('Vermelha', () => screenLight('#f00')),
      ),
      h('p', { class: 'note' }, 'A vermelha atrapalha menos a visão noturna: boa para usar com telescópio.'),
    );
    turn(false);
  },
};
