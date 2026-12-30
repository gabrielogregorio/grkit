// Sends Morse by any mix of flash, screen, sound and vibration. Used by Morse and by the SOS of the flashlight.
import { native } from './native.js';
import { h, overlay, setWindow, toast } from './ui.js';
import { toSteps } from './morse.js';

export const TONE_HZ = 650;
export const CHANNELS = [['lamp', 'Flash'], ['screen', 'Tela'], ['sound', 'Som'], ['vibration', 'Vibração']];

export class MorseSender {
  /** `lamp` turns the flash on or off and tells whether it answered. */
  constructor({ lamp, onletter = () => {}, onstop = () => {} }) {
    Object.assign(this, { lamp, onletter, onstop, playing: false, timer: 0, closeScreen: null, used: {} });
  }

  start(words, unit, channels, repeat) {
    this.stop();
    if (!CHANNELS.some(([name]) => channels[name])) {
      toast('Escolha por onde enviar.');

      return false;
    }
    if (channels.lamp && !this.lamp(false)) {
      toast('O flash não respondeu. Feche o app de câmera e tente de novo.');

      return false;
    }
    this.playing = true;
    this.used = { ...channels };
    if (channels.screen) {
      this.openScreen();
    }
    const steps = toSteps(words);
    const letters = words.flat();
    let index = 0;
    let due = performance.now();
    const next = () => {
      if (index === steps.length) {
        if (!repeat) {
          this.stop();

          return;
        }
        index = 0;
      }
      const step = steps[index];
      const length = step.units * unit;
      this.signal(step.on, length, channels);
      if (step.on) {
        this.onletter(step.letter);
        if (this.hint) {
          this.hint.textContent = letters[step.letter].letter;
        }
      }
      index += 1;
      // Counted from the plan, not from now, so small delays do not add up.
      due += length;
      this.timer = setTimeout(next, Math.max(0, due - performance.now()));
    };
    next();

    return true;
  }

  signal(on, milliseconds, channels) {
    this.used = { ...this.used, ...channels };
    if (channels.lamp) {
      this.lamp(on);
    }
    if (this.panel) {
      this.panel.style.background = on ? '#fff' : '#000';
    }
    if (on && channels.sound) {
      native.playTone(TONE_HZ, TONE_HZ, milliseconds, 'both', false);
    }
    if (on && channels.vibration) {
      native.vibrate(Math.round(milliseconds), 255);
    }
  }

  openScreen() {
    this.hint = h('div', { class: 'hint' });
    this.panel = h('div', { class: 'full morse-screen' }, this.hint);
    const close = overlay(this.panel, () => {
      this.panel = null;
      this.hint = null;
      this.closeScreen = null;
      native.brightness(-1);
      setWindow({ keepOn: true });
      this.stop();
    });
    this.closeScreen = close;
    this.panel.append(h('button', { class: 'close', onclick: () => close() }, 'Parar'));
    native.brightness(1);
    setWindow({ immersive: true, keepOn: true });
  }

  /** Everything off, also what a held key left on. */
  stop() {
    clearTimeout(this.timer);
    const { used, playing } = this;
    this.playing = false;
    this.used = {};
    if (used.lamp) {
      this.lamp(false);
    }
    if (used.sound) {
      native.stopTone();
    }
    if (used.vibration) {
      native.vibrate(0, 0);
    }
    this.closeScreen?.();
    if (playing) {
      this.onstop();
    }
  }
}
