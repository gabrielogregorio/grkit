import { useState } from 'react';
import { StyleSheet } from 'react-native';
import { Drawing } from '@/shared/drawing/drawing';
import type { Pen, Size } from '@/shared/drawing/pen';
import { formatNumber } from '@/shared/format/format-number';
import { Stage, type Finger } from '@/shared/touch/stage';
import type { ScreenTestProps } from './paged-test';

const COLORS = ['#FF7440', '#55CB91', '#78A9FF', '#F2C94C', '#D58BFF', '#4DD6D6', '#FF8FA3', '#C3E66B'];

function drawFingers(pen: Pen, { width, height }: Size, fingers: readonly Finger[]): void {
  fingers.forEach(({ x, y }, index) => {
    const color = COLORS[index % COLORS.length] ?? '#FFFFFF';
    pen.line({ x, y: 0 }, { x, y: height }, color, 1);
    pen.line({ x: 0, y }, { x: width, y }, color, 1);
    pen.circle({ x, y }, 46, { stroke: color, width: 4 });
    pen.text(`${formatNumber(x)}, ${formatNumber(y)}`, { x, y: y - 66 }, { color, size: 14 });
  });
}

export function FingersTest({ onClose }: ScreenTestProps) {
  const [fingers, setFingers] = useState<readonly Finger[]>([]);
  const [most, setMost] = useState(0);

  return (
    <Stage
      message={most === 0 ? 'Encoste vários dedos ao mesmo tempo.' : `${fingers.length} agora, máximo ${most}`}
      onClose={onClose}
      onTouch={(now) => {
        setFingers(now);
        setMost((count) => Math.max(count, now.length));
      }}
    >
      <Drawing
        label="Dedos na tela"
        style={StyleSheet.absoluteFill}
        draw={(pen, size) => drawFingers(pen, size, fingers)}
      />
    </Stage>
  );
}
