import {
  ClipOp,
  PaintStyle,
  Skia,
  StrokeCap,
  StrokeJoin,
  TileMode,
  matchFont,
  type SkCanvas,
  type SkFont,
  type SkPaint,
} from '@shopify/react-native-skia';
import type { Point } from '@/shared/math/types';
import type { Box, Gradient, Paint, Pen, TextStyle } from './pen';

const fonts = new Map<string, SkFont>();

function fontOf({ size, weight = '400' }: TextStyle): SkFont {
  const key = `${size}/${weight}`;
  const known = fonts.get(key);
  if (known) {
    return known;
  }
  const font = matchFont({ fontFamily: 'sans-serif', fontSize: size, fontWeight: weight });
  // Without these, Android rounds each letter to a whole pixel and the spacing comes out uneven.
  font.setSubpixel(true);
  font.setLinearMetrics(true);
  fonts.set(key, font);

  return font;
}

function shaderOf({ from, to, radius, colors, stops }: Gradient) {
  const inks = colors.map((color) => Skia.Color(color));

  return radius === undefined
    ? Skia.Shader.MakeLinearGradient(from, to, inks, [...stops], TileMode.Clamp)
    : Skia.Shader.MakeRadialGradient(from, radius, inks, [...stops], TileMode.Clamp);
}

function fillPaint(fill: string | Gradient): SkPaint {
  const paint = Skia.Paint();
  paint.setAntiAlias(true);
  if (typeof fill === 'string') {
    paint.setColor(Skia.Color(fill));
  } else {
    paint.setShader(shaderOf(fill));
  }

  return paint;
}

function strokePaint(color: string, width: number): SkPaint {
  const paint = fillPaint(color);
  paint.setStyle(PaintStyle.Stroke);
  paint.setStrokeWidth(width);
  paint.setStrokeCap(StrokeCap.Butt);

  return paint;
}

function lineThrough(points: readonly Point[], closed: boolean) {
  const builder = Skia.PathBuilder.Make();
  builder.addPoly([...points], closed);

  return builder.build();
}

const ALIGNMENTS = { left: 0, center: 0.5, right: 1 };
const DASHES = [6, 5];

const roundedBox = ({ x, y, width, height, corner = 0 }: Box) =>
  Skia.RRectXY(Skia.XYWHRect(x, y, width, height), corner, corner);

/** Fill first, stroke on top. */
function paintsOf({ fill, stroke, width = 1 }: Paint): SkPaint[] {
  return [...(fill ? [fillPaint(fill)] : []), ...(stroke ? [strokePaint(stroke, width)] : [])];
}

export function createSkiaPen(canvas: SkCanvas): Pen {
  const isolated = (prepare: () => void, draw: () => void): void => {
    canvas.save();
    prepare();
    draw();
    canvas.restore();
  };

  return {
    at: ({ x = 0, y = 0, turn = 0 }, draw) =>
      isolated(() => {
        canvas.translate(x, y);
        canvas.rotate(turn, 0, 0);
      }, draw),
    clip: (box, draw) => isolated(() => canvas.clipRRect(roundedBox(box), ClipOp.Intersect, true), draw),
    line: (from, to, color, width) => canvas.drawLine(from.x, from.y, to.x, to.y, strokePaint(color, width)),
    circle: (center, radius, paint) =>
      paintsOf(paint).forEach((ink) => canvas.drawCircle(center.x, center.y, radius, ink)),
    box: (box, paint) => paintsOf(paint).forEach((ink) => canvas.drawRRect(roundedBox(box), ink)),
    dashes: (from, to, color, width) => {
      const paint = strokePaint(color, width);
      paint.setPathEffect(Skia.PathEffect.MakeDash(DASHES, 0));
      canvas.drawLine(from.x, from.y, to.x, to.y, paint);
    },
    path: (points, color, width) => {
      const paint = strokePaint(color, width);
      paint.setStrokeJoin(StrokeJoin.Round);
      canvas.drawPath(lineThrough(points, false), paint);
    },
    slice: ({ x, y }, radius, start, sweep, color) =>
      canvas.drawArc(
        Skia.XYWHRect(x - radius, y - radius, radius * 2, radius * 2),
        start,
        sweep,
        true,
        fillPaint(color),
      ),
    polygon: (points, color) => canvas.drawPath(lineThrough(points, true), fillPaint(color)),
    text: (content, place, style) => {
      const font = fontOf(style);
      const { ascent, descent } = font.getMetrics();
      const { x, width } = font.measureText(content);
      canvas.drawText(
        content,
        place.x - x - width * ALIGNMENTS[style.align ?? 'center'],
        place.y - (ascent + descent) / 2,
        fillPaint(style.color),
        font,
      );
    },
  };
}
