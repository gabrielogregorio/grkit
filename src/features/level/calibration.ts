import type { Axes, Point } from '@/shared/math/types';
import { edgeAngles } from './edge-angles';
import type { Offsets } from './settings';
import { surfaceAngles } from './surface-angles';
import { turnaroundOffset } from './turnaround-offset';

export const LYING = {
  title: 'Calibrar deitado',
  first: '1 de 2: deixe o celular deitado na mesa, parado, e toque em Ler.',
  second: '2 de 2: gire o celular meia volta no mesmo lugar, sem virar a tela, e toque em Ler.',
};
export const STANDING = {
  title: 'Calibrar em pé',
  first: '1 de 2: encoste a borda do celular na parede ou no batente, parado, e toque em Ler.',
  second: '2 de 2: vire o celular de costas (tela pra trás), mesma borda e mesmo ponto, e toque em Ler.',
};

export function readPose(gravity: Axes, lying: boolean): Point {
  return lying ? surfaceAngles(gravity) : { x: edgeAngles(gravity).deviation, y: 0 };
}

/** The new error of the phone after the two readings. The other pose keeps what it had. */
export function calibrate(first: Point, second: Point, lying: boolean, current: Offsets): Offsets {
  const { x, y } = turnaroundOffset(first, second);

  return lying ? { ...current, x, y } : { ...current, edge: x };
}
