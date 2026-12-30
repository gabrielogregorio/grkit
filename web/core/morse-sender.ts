// Sends Morse by any mix of flash, screen, sound and vibration.
import { toSteps, type Word } from './morse.ts';
import { native } from './native.ts';
import type { Close } from './types.ts';
import { h, overlay, setWindow, toast } from './ui.ts';

export const TONE_HZ = 650;
export const CHANNELS = [
  { name: 'lamp', label: 'Flash' },
  { name: 'screen', label: 'Tela' },
  { name: 'sound', label: 'Som' },
  { name: 'vibration', label: 'Vibração' },
] as const;
export type Channels = Readonly<Record<(typeof CHANNELS)[number]['name'], boolean>>;

const NO_CHANNELS: Channels = { lamp: false, screen: false, sound: false, vibration: false };

interface Handlers {
  /** Turns the flash on or off and tells whether it answered. */
  readonly lamp: (on: boolean) => boolean;
  /** Position of the letter being sent. */
  readonly onletter?: (letter: number) => void;
  readonly onstop: () => void;
}

interface MorseScreen {
  readonly panel: HTMLElement;
  readonly hint: HTMLElement;
  readonly close: Close;
}

export class MorseSender {
  playing = false;
  private readonly handlers: Handlers;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private screen: MorseScreen | null = null;
  private used = NO_CHANNELS;

  constructor(handlers: Handlers) {
    this.handlers = handlers;
  }

  /** Tells whether it started. */
  start(words: readonly Word[], unit: number, channels: Channels, repeat: boolean): boolean {
    this.stop();
    if (!CHANNELS.some(({ name }) => channels[name])) {
      toast('Escolha por onde enviar.');

      return false;
    }
    if (channels.lamp && !this.handlers.lamp(false)) {
      toast('O flash não respondeu. Feche o app de câmera e tente de novo.');

      return false;
    }
    this.playing = true;
    this.used = channels;
    if (channels.screen) {
      this.screen = this.openScreen();
    }
    const steps = toSteps(words);
    const letters = words.flat();
    let index = 0;
    let due = performance.now();
    const next = (): void => {
      if (index === steps.length && repeat) {
        index = 0;
      }
      const step = steps[index];
      if (!step) {
        this.stop();

        return;
      }
      const length = step.units * unit;
      this.signal(step.on, length, channels);
      if (step.on) {
        this.handlers.onletter?.(step.letter);
        this.screen?.hint.replaceChildren(letters[step.letter]?.letter ?? '');
      }
      index += 1;
      // Counted from the plan, not from now, so small delays do not add up.
      due += length;
      this.timer = setTimeout(next, Math.max(0, due - performance.now()));
    };
    next();

    return true;
  }

  signal(on: boolean, milliseconds: number, channels: Channels): void {
    this.used = channels;
    if (channels.lamp) {
      this.handlers.lamp(on);
    }
    if (this.screen) {
      this.screen.panel.style.background = on ? '#fff' : '#000';
    }
    if (on && channels.sound) {
      native.playTone(TONE_HZ, TONE_HZ, milliseconds, 'both', false);
    }
    if (on && channels.vibration) {
      native.vibrate(Math.round(milliseconds), 255);
    }
  }

  private openScreen(): MorseScreen {
    const hint = h('div', { class: 'hint' });
    const panel = h('div', { class: 'full morse-screen' }, hint);
    const close = overlay(panel, () => {
      this.screen = null;
      native.brightness(-1);
      setWindow({ keepOn: true });
      this.stop();
    });
    panel.append(h('button', { class: 'close', onclick: close }, 'Parar'));
    native.brightness(1);
    setWindow({ immersive: true, keepOn: true });

    return { panel, hint, close };
  }

  /** Everything off, also what a held key left on. */
  stop(): void {
    clearTimeout(this.timer);
    const { used, playing } = this;
    this.playing = false;
    this.used = NO_CHANNELS;
    if (used.lamp) {
      this.handlers.lamp(false);
    }
    if (used.sound) {
      native.stopTone();
    }
    if (used.vibration) {
      native.vibrate(0, 0);
    }
    this.screen?.close();
    if (playing) {
      this.handlers.onstop();
    }
  }
}
