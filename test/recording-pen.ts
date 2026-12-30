import type { Pen } from '@/shared/drawing/pen';

/** Keeps what was drawn, so a test can ask for it without a graphics library. */
export function createRecordingPen() {
  const texts: string[] = [];
  const colors: string[] = [];
  const turns: number[] = [];
  const pen: Pen = {
    at: ({ turn = 0 }, draw) => {
      turns.push(turn);
      draw();
    },
    clip: (_box, draw) => draw(),
    line: (_from, _to, color) => colors.push(color),
    dashes: (_from, _to, color) => colors.push(color),
    path: (_points, color) => colors.push(color),
    slice: (_center, _radius, _start, _sweep, color) => colors.push(color),
    circle: (_center, _radius, { stroke = '' }) => colors.push(stroke),
    box: (_box, { stroke = '' }) => colors.push(stroke),
    polygon: (_points, color) => colors.push(color),
    text: (content) => texts.push(content),
  };

  return { pen, texts, colors, turns };
}
