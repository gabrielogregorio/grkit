// Bubble level drawing: horizontal vial on top, vertical on the left, round one on the right.
import { circle, colors, line, text, type Palette, type Surface } from './draw.ts';
import { bubbleShift, type BubbleAngles } from './math.ts';
import type { Point } from './types.ts';

type Show = (degrees: number) => string;

const VIAL = 60;
const GAP = 14;
const BUBBLE = 24;
const LIQUID = { edge: '#8FA516', middle: '#D3E24A', mark: '#1E2408', bubble: '#F6FAD2' };

/** Horizontal vial on top, vertical on the left, round one on the right; all turn together so "up" stays up. */
export function drawVials(
  dial: Surface,
  angles: BubbleAngles,
  level: { readonly x: boolean; readonly y: boolean },
  range: number,
  show: Show,
): void {
  const context = dial.begin();
  const palette = colors();
  const sideways = angles.quadrant % 2 === 1;
  const width = sideways ? dial.height : dial.width;
  const height = sideways ? dial.width : dial.height;
  context.save();
  context.translate(dial.width / 2, dial.height / 2);
  context.rotate((angles.quadrant * Math.PI) / 2);
  context.translate(-width / 2, -height / 2);

  drawTube(context, 0, 0, width, bubbleShift(angles.x, 0, range).x, level.x, palette);
  context.save();
  context.translate(0, height);
  context.rotate(-Math.PI / 2);
  drawTube(context, 0, 0, height - VIAL - GAP, bubbleShift(angles.y, 0, range).x, level.y, palette);
  context.restore();

  const left = VIAL + GAP;
  const areaWidth = width - left;
  const areaHeight = height - left;
  const wide = areaWidth > areaHeight * 1.3;
  const textRoom = 128;
  const radius = Math.max(
    40,
    wide
      ? Math.min(areaHeight / 2, (areaWidth - 190) / 2) - 4
      : Math.min(areaWidth / 2, (areaHeight - textRoom) / 2) - 4,
  );
  const centerX = wide ? left + radius + 4 : left + areaWidth / 2;
  const centerY = wide ? left + areaHeight / 2 : left + (areaHeight - textRoom) / 2;
  drawRound(context, centerX, centerY, radius, bubbleShift(angles.x, angles.y, range), level.x && level.y, palette);

  const textX = wide ? centerX + radius + (width - centerX - radius) / 2 : centerX;
  const textY = wide ? centerY - 36 : centerY + radius + 36;
  const done = level.x && level.y;
  text(context, show(Math.hypot(angles.x, angles.y)), textX, textY, {
    size: 42,
    weight: 500,
    color: done ? palette.ok : palette.ink,
  });
  text(context, describeSides(angles.x, level.x, show), textX, textY + 42, {
    size: 16,
    color: level.x ? palette.ok : palette.ink,
  });
  text(context, describeFront(angles, level.y, show), textX, textY + 68, {
    size: 16,
    color: level.y ? palette.ok : palette.ink,
  });
  context.restore();
}

function describeSides(angle: number, level: boolean, show: Show): string {
  if (level) {
    return 'lados: nivelado';
  }

  return `${angle > 0 ? 'direita' : 'esquerda'} mais alta ${show(angle)}`;
}

function describeFront({ y, standing }: BubbleAngles, level: boolean, show: Show): string {
  if (level) {
    return standing ? 'frente e trás: no prumo' : 'ponta e base: nivelado';
  }
  if (standing) {
    return `caindo pra ${y > 0 ? 'frente' : 'trás'} ${show(y)}`;
  }

  return `${y > 0 ? 'ponta' : 'base'} mais alta ${show(y)}`;
}

function drawTube(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  length: number,
  shift: number,
  level: boolean,
  palette: Palette,
): void {
  const middle = y + VIAL / 2;
  const center = x + length / 2;
  context.beginPath();
  context.roundRect(x, y, length, VIAL, 14);
  context.fillStyle = palette.panel;
  context.fill();
  const inset = 9;
  const tube = VIAL - inset * 2;
  const liquid = context.createLinearGradient(0, y + inset, 0, y + inset + tube);
  liquid.addColorStop(0, LIQUID.edge);
  liquid.addColorStop(0.4, LIQUID.middle);
  liquid.addColorStop(1, LIQUID.edge);
  context.beginPath();
  context.roundRect(x + inset, y + inset, length - inset * 2, tube, tube / 2);
  context.fillStyle = liquid;
  context.fill();
  context.strokeStyle = level ? palette.ok : palette.line;
  context.lineWidth = level ? 5 : 2;
  context.stroke();

  const half = BUBBLE + 6;
  const travel = length / 2 - inset - half - 4;
  const bubble = center + shift * travel;
  context.beginPath();
  context.roundRect(bubble - half, middle - 15, half * 2, 28, 14);
  context.fillStyle = LIQUID.bubble;
  context.fill();
  context.strokeStyle = LIQUID.mark;
  context.lineWidth = 1.5;
  context.stroke();
  for (const side of [-1, 1]) {
    const mark = center + side * (half + 4);
    line(context, mark, y + inset, mark, y + inset + tube, LIQUID.mark, 3);
  }
}

function drawRound(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  shift: Point,
  level: boolean,
  palette: Palette,
): void {
  circle(context, x, y, radius, { fill: palette.panel });
  const inner = radius - 9;
  const liquid = context.createRadialGradient(x, y, inner * 0.2, x, y, inner);
  liquid.addColorStop(0, LIQUID.middle);
  liquid.addColorStop(1, LIQUID.edge);
  circle(context, x, y, inner, { fill: liquid, stroke: level ? palette.ok : palette.line, width: level ? 5 : 2 });
  line(context, x - inner, y, x + inner, y, LIQUID.mark, 1);
  line(context, x, y - inner, x, y + inner, LIQUID.mark, 1);
  const travel = inner - BUBBLE - 4;
  circle(context, x, y, BUBBLE + 4 + (travel - 4) / 2, { stroke: LIQUID.mark, width: 1 });
  circle(context, x + shift.x * travel, y - shift.y * travel, BUBBLE, {
    fill: LIQUID.bubble,
    stroke: LIQUID.mark,
    width: 1.5,
  });
  circle(context, x, y, BUBBLE + 4, { stroke: LIQUID.mark, width: 3 });
}
