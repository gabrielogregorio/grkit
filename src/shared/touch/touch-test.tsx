import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { StyleSheet } from 'react-native';
import { Drawing } from '@/shared/drawing/drawing';
import type { Pen, Size } from '@/shared/drawing/pen';
import { formatNumber } from '@/shared/format/format-number';
import { nativePhone } from '@/shared/phone/native-phone';
import { Stage, type Finger } from './stage';
import { crossedCells, gridOf } from './touch-grid';

interface Props {
  readonly onClose: () => void;
  readonly onComplete?: () => void;
}

const LEAVE_MS = 1200;

function drawCells(pen: Pen, size: Size, painted: ReadonlySet<number>): void {
  const { columns, rows, width, height } = gridOf(size);
  for (let cell = 0; cell < columns * rows; cell += 1) {
    pen.box(
      {
        x: (cell % columns) * width + 1,
        y: Math.floor(cell / columns) * height + 1,
        width: width - 2,
        height: height - 2,
      },
      { fill: painted.has(cell) ? '#1B7345' : '#26292C' },
    );
  }
}

/** The person paints the whole screen with the finger; what stays dark does not answer. */
export function TouchTest({ onClose, onComplete }: Props) {
  const [painted, setPainted] = useState<ReadonlySet<number>>(new Set());
  const [total, setTotal] = useState(Infinity);
  const last = useRef<readonly Finger[]>([]);
  const complete = painted.size >= total;
  const finish = useEffectEvent(() => {
    nativePhone.vibrate(200, 200);
    onComplete?.();
  });
  const leave = useEffectEvent(onClose);
  useEffect(() => {
    if (!complete) {
      return undefined;
    }
    finish();
    const timer = setTimeout(() => leave(), LEAVE_MS);

    return () => clearTimeout(timer);
  }, [complete]);
  const paint = (fingers: readonly Finger[], size: Size): void => {
    const grid = gridOf(size);
    const before = last.current;
    last.current = fingers;
    const crossed = fingers.flatMap((finger) =>
      crossedCells(
        grid,
        before.find(({ id }) => id === finger.id),
        finger,
      ),
    );
    setTotal(grid.columns * grid.rows);
    setPainted((cells) => new Set([...cells, ...crossed]));
  };
  const progress =
    painted.size === 0
      ? 'Passe o dedo por toda a tela, incluindo cantos e bordas.'
      : `${formatNumber(Math.floor((painted.size / total) * 100))}% coberto`;

  return (
    <Stage message={complete ? 'Toque funcionando na tela inteira.' : progress} onClose={onClose} onTouch={paint}>
      <Drawing
        label="Área de toque"
        style={StyleSheet.absoluteFill}
        draw={(pen, size) => drawCells(pen, size, painted)}
      />
    </Stage>
  );
}
