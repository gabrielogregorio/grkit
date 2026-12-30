import { PixelRatio } from 'react-native';
import type { Pen, Size } from '@/shared/drawing/pen';
import { drawShades } from './draw-shades';
import { drawSharpness } from './draw-sharpness';
import { PagedTest, type ScreenTestProps } from './paged-test';

const SOLID = ['#000000', '#FFFFFF', '#FF0000', '#00FF00', '#0000FF', '#00FFFF', '#FF00FF', '#FFFF00', '#808080'];
const TONES = ['#808080', '#404040', '#1C1C1C', '#C03030', '#30A030', '#3050C0'];
const RAMPS = [
  ['#000000', '#FFFFFF'],
  ['#000000', '#FF0000'],
  ['#000000', '#00FF00'],
  ['#000000', '#0000FF'],
  ['#FF0000', '#0000FF'],
];

const fill = (pen: Pen, size: Size, color: string): void => pen.box({ x: 0, y: 0, ...size }, { fill: color });

export function DeadPixelsTest(props: ScreenTestProps) {
  return (
    <PagedTest
      hint="Toque para trocar a cor. Procure ponto aceso, apagado ou mancha."
      pages={SOLID}
      draw={fill}
      {...props}
    />
  );
}

export function BurnInTest(props: ScreenTestProps) {
  return (
    <PagedTest
      hint="Toque para trocar o tom. Procure fantasma de teclado, relógio ou barra."
      pages={TONES}
      draw={fill}
      {...props}
    />
  );
}

export function GradientTest(props: ScreenTestProps) {
  return (
    <PagedTest
      hint="Toque para trocar. O degradê deve ser liso, sem faixas."
      pages={RAMPS}
      draw={(pen, size, colors) =>
        pen.box(
          { x: 0, y: 0, ...size },
          { fill: { from: { x: 0, y: 0 }, to: { x: 0, y: size.height }, colors, stops: [0, 1] } },
        )
      }
      {...props}
    />
  );
}

export function ShadesTest(props: ScreenTestProps) {
  return (
    <PagedTest
      keepHint
      hint="Quantos quadros você distingue do fundo? Toque para alternar escuro e claro."
      pages={['dark', 'light'] as const}
      draw={drawShades}
      {...props}
    />
  );
}

export function SharpnessTest(props: ScreenTestProps) {
  return (
    <PagedTest
      hint="As linhas devem ficar nítidas e retas até a borda."
      pages={[PixelRatio.get()]}
      draw={drawSharpness}
      {...props}
    />
  );
}
