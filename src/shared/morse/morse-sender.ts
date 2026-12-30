import { nativePhone } from '@/shared/phone/native-phone';
import { toast } from '@/shared/ui/toast';
import { CHANNELS, NO_CHANNELS, TONE_HZ, type Channels } from './channels';
import type { Word } from './encode';
import { toSteps } from './to-steps';

export interface Sending {
  readonly playing: boolean;
  /** Position of the letter being sent. */
  readonly letter: number | null;
  readonly onScreen: boolean;
  /** Whether the screen is white now. */
  readonly lit: boolean;
}
export interface Transmission {
  readonly words: readonly Word[];
  /** Length of a dot in milliseconds. */
  readonly unit: number;
  readonly channels: Channels;
  readonly repeat: boolean;
}

export const SILENT: Sending = { playing: false, letter: null, onScreen: false, lit: false };
const NO_FLASH = 'O flash não respondeu. Feche o app de câmera e tente de novo.';

/** Sends Morse by flash, screen, sound and vibration at the same time. */
export class MorseSender {
  private state = SILENT;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private used = NO_CHANNELS;

  constructor(private readonly onChange: (state: Sending) => void) {}

  private show(changes: Partial<Sending>): void {
    this.state = { ...this.state, ...changes };
    this.onChange(this.state);
  }

  /** Tells whether it started. */
  start({ words, unit, channels, repeat }: Transmission): boolean {
    this.stop();
    if (!CHANNELS.some(([name]) => channels[name])) {
      toast('Escolha por onde enviar.');

      return false;
    }
    if (channels.lamp && !nativePhone.torch(false)) {
      toast(NO_FLASH);

      return false;
    }
    const steps = toSteps(words);
    let index = 0;
    let due = performance.now();
    this.show({ playing: true, onScreen: channels.screen });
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
      if (channels.screen || step.letter !== this.state.letter) {
        this.show({ lit: channels.screen && step.on, letter: step.letter });
      }
      index += 1;
      // Counted from the plan, not from now, so small delays do not add up.
      due += length;
      this.timer = setTimeout(next, Math.max(0, due - performance.now()));
    };
    next();

    return true;
  }

  /** One mark or pause, also for who signals by hand. The screen only takes part in whole messages. */
  signal(on: boolean, milliseconds: number, channels: Channels): void {
    this.used = channels;
    if (channels.lamp) {
      nativePhone.torch(on);
    }
    if (on && channels.sound) {
      nativePhone.playTone(TONE_HZ, TONE_HZ, milliseconds, 'both', false);
    }
    if (on && channels.vibration) {
      nativePhone.vibrate(Math.round(milliseconds), 255);
    }
  }

  /** Everything off, also what a held key left on. */
  stop(): void {
    clearTimeout(this.timer);
    const { used } = this;
    this.used = NO_CHANNELS;
    if (used.lamp) {
      nativePhone.torch(false);
    }
    if (used.sound) {
      nativePhone.stopTone();
    }
    if (used.vibration) {
      nativePhone.vibrate(0, 0);
    }
    if (this.state.playing) {
      this.show(SILENT);
    }
  }
}
