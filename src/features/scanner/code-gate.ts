import type { ScannedCode } from '@/shared/phone/answers';
import { needsSecondLook } from './formats';

const REPEAT_AFTER_MS = 2500;

/** Decides which of the many readings of the camera is a new code. */
export class CodeGate {
  private candidate = '';
  private last = { text: '', time: -Infinity };

  /** Formats without a check digit count only when two pictures in a row agree. */
  accepts({ text, format }: ScannedCode, time: number): boolean {
    const sure = !needsSecondLook(format) || this.candidate === text;
    this.candidate = text;
    if (!sure) {
      return false;
    }
    const repeated = this.last.text === text && time - this.last.time < REPEAT_AFTER_MS;
    this.last = { text, time };

    return !repeated;
  }
}
