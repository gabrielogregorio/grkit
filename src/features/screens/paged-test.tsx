import { useState } from 'react';
import { StyleSheet } from 'react-native';
import { Drawing } from '@/shared/drawing/drawing';
import type { Pen, Size } from '@/shared/drawing/pen';
import { Stage } from '@/shared/touch/stage';

export interface ScreenTestProps {
  readonly onClose: () => void;
}

interface Props<T> extends ScreenTestProps {
  readonly hint: string;
  readonly pages: readonly T[];
  readonly draw: (pen: Pen, size: Size, page: T) => void;
  readonly keepHint?: boolean;
}

/** Still pictures over the whole screen; a touch goes to the next one. */
export function PagedTest<T>({ hint, pages, draw, keepHint = false, onClose }: Props<T>) {
  const [turns, setTurns] = useState(0);
  const page = pages[turns % pages.length];

  return (
    <Stage
      message={hint}
      brief={!keepHint}
      onClose={onClose}
      onTouch={(_fingers, _size, started) => {
        if (started) {
          setTurns((count) => count + 1);
        }
      }}
    >
      <Drawing
        label={`Imagem ${(turns % pages.length) + 1} de ${pages.length}`}
        style={StyleSheet.absoluteFill}
        draw={(pen, size) => page !== undefined && draw(pen, size, page)}
      />
    </Stage>
  );
}
