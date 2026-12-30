import type { ComponentType } from 'react';
import type { Verdict } from './settings';

export interface CheckProps {
  readonly onResult: (verdict: Verdict, detail?: string) => void;
  readonly onClose: () => void;
}

export interface Check {
  readonly id: string;
  readonly title: string;
  readonly detail: string;
  /** Android type of the sensor under test. Without it in the phone the test does not open. */
  readonly sensor?: number;
  readonly Test: ComponentType<CheckProps>;
}
