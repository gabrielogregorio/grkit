import { SENSOR, native } from '../core/native.ts';
import { preferences } from '../core/settings.ts';
import { button, format, h, segmented, setWindow, toggle, type Tool } from '../core/ui.ts';
import { Surface, colors, line, text, type Palette } from '../core/draw.ts';
import { GRAVITY, Smoother, bubbleAngles, clamp, convertSlope, edgeAngles, type SlopeUnit } from '../core/math.ts';
import { openCalibration } from '../core/calibration.ts';
import type { Axes } from '../core/types.ts';
import { axesOf } from '../core/vectors.ts';
import { drawVials } from '../core/vials.ts';

const ENTER_LEVEL = 0.2;
const LEAVE_LEVEL = 0.35;
const LYING_LEAN = 60;
const UNITS: Readonly<Record<SlopeUnit, string>> = { degrees: '°', percent: '%', mm: ' mm/m' };
const VIEWS = [
  ['bubble', 'Bolha'],
  ['edge', 'Horizonte'],
  ['plumb', 'Fio de prumo'],
] as const;
const RANGES = [
  ['3', 'Fino 3°'],
  ['10', 'Normal 10°'],
  ['45', 'Amplo 45°'],
] as const;
const UNIT_NAMES = [
  ['degrees', 'Graus'],
  ['percent', '%'],
  ['mm', 'mm por metro'],
] as const;

type Show = (degrees: number) => string;
interface Settled {
  readonly x: boolean;
  readonly y: boolean;
}

export const levelTool: Tool = {
  id: 'level',
  title: 'Nível e prumo',
  icon: 'bubble',
  mount(root, life) {
    setWindow({ keepOn: true });
    let view = preferences.get('levelView');
    let range = preferences.get('bubbleRange');
    let unit = preferences.get('levelUnit');
    let feedback = preferences.get('levelFeedback');
    let offsets = preferences.get('levelOffsets');
    let held = false;
    let gravity: Axes = [0, 0, GRAVITY];
    let standing = false;
    let level: Settled = { x: false, y: false };
    const smoother = new Smoother(0.2);
    const dial = new Surface('grow');
    life.sensor(SENSOR.accelerometer, 60, (vector, time) => {
      const smooth = axesOf(smoother.add(vector, time));
      if (!held) {
        gravity = smooth;
      }
    });
    const show: Show = (degrees) =>
      `${format(Math.abs(convertSlope(degrees, unit)), unit === 'mm' ? 0 : 1)}${UNITS[unit]}`;
    const settle = (angle: number, was: boolean): boolean => Math.abs(angle) < (was ? LEAVE_LEVEL : ENTER_LEVEL);

    life.frame(() => {
      const angles = bubbleAngles(gravity, offsets, standing);
      standing = angles.standing;
      const next = { x: settle(angles.x, level.x), y: settle(angles.y, level.y) };
      if (feedback && !held && ((next.x && !level.x) || (next.y && !level.y))) {
        native.vibrate(40, 160);
      }
      level = next;
      if (view === 'bubble') {
        drawVials(dial, angles, level, Number(range), show);
      } else {
        drawStanding(dial, edgeAngles(gravity), {
          offset: offsets.edge,
          settled: level,
          plumb: view === 'plumb',
          show,
        });
      }
    });

    const ranges = segmented(RANGES, range, (choice) => {
      range = choice;
      preferences.set('bubbleRange', choice);
    });
    ranges.hidden = view !== 'bubble';
    root.classList.add('fixed');
    root.append(
      segmented(VIEWS, view, (choice) => {
        view = choice;
        preferences.set('levelView', choice);
        ranges.hidden = choice !== 'bubble';
      }),
      dial.canvas,
      ranges,
      segmented(UNIT_NAMES, unit, (choice) => {
        unit = choice;
        preferences.set('levelUnit', choice);
      }),
      h(
        'div',
        { class: 'row' },
        toggle('Travar', false, (on) => {
          held = on;
        }),
        toggle('Vibrar', feedback, (on) => {
          feedback = on;
          preferences.set('levelFeedback', on);
        }),
        button('Calibrar', () =>
          openCalibration(
            !standing,
            () => gravity,
            (changed) => {
              offsets = changed;
            },
          ),
        ),
      ),
    );
  },
};

interface Standing {
  readonly offset: number;
  readonly settled: Settled;
  readonly plumb: boolean;
  readonly show: Show;
}

/** Drawing area turned so that "up" stays up, with the origin in the middle. */
interface Board {
  readonly context: CanvasRenderingContext2D;
  readonly palette: Palette;
  readonly width: number;
  readonly height: number;
}

function drawStanding(
  dial: Surface,
  angles: ReturnType<typeof edgeAngles>,
  { offset, settled, plumb, show }: Standing,
): void {
  const context = dial.begin();
  const palette = colors();
  if (Math.abs(angles.lean) > LYING_LEAN) {
    text(context, 'Levante o celular', dial.width / 2, dial.height / 2 - 14, { size: 28, weight: 500 });
    text(context, 'Este modo mede com ele em pé, na borda.', dial.width / 2, dial.height / 2 + 22, {
      size: 16,
      color: palette.mute,
    });

    return;
  }
  const deviation = angles.deviation - offset;
  const { width, height } = dial;
  context.save();
  context.beginPath();
  context.roundRect(0, 0, width, height, 14);
  context.fillStyle = palette.panel;
  context.fill();
  context.clip();
  context.translate(width / 2, height / 2);
  context.rotate((angles.quadrant * Math.PI) / 2);
  const sideways = angles.quadrant % 2 === 1;
  const board = { context, palette, width: sideways ? height : width, height: sideways ? width : height };
  if (plumb) {
    drawPlumb(board, deviation, angles.lean, settled.x && settled.y, show);
  } else {
    drawHorizon(board, deviation, settled.x, show);
  }
  context.restore();
}

function drawPlumb(
  { context, palette, height }: Board,
  deviation: number,
  lean: number,
  level: boolean,
  show: Show,
): void {
  const length = height * 0.62;
  const swing = clamp((-deviation * 3 * Math.PI) / 180, -1, 1);
  const anchor = -height / 2 + 6;
  line(context, 0, anchor, 0, anchor + length + 26, palette.line, 2);
  context.save();
  context.translate(0, anchor);
  context.rotate(-swing);
  line(context, 0, 0, 0, length - 26, palette.ink, 2);
  context.beginPath();
  context.moveTo(-15, length - 26);
  context.lineTo(15, length - 26);
  context.lineTo(0, length + 14);
  context.fillStyle = level ? palette.ok : palette.accent;
  context.fill();
  context.restore();
  text(context, show(deviation), 0, height / 2 - 74, {
    size: 44,
    weight: 500,
    color: level ? palette.ok : palette.ink,
  });
  text(context, `lateral   |   frente e trás ${show(lean)}`, 0, height / 2 - 36, { size: 15, color: palette.mute });
}

function sideText(deviation: number, level: boolean): string {
  if (level) {
    return 'nivelado';
  }

  return deviation > 0 ? 'lado direito mais alto' : 'lado esquerdo mais alto';
}

function drawHorizon({ context, palette, width, height }: Board, deviation: number, level: boolean, show: Show): void {
  const reach = width + height;
  context.save();
  context.rotate((deviation * Math.PI) / 180);
  context.fillStyle = palette.well;
  context.fillRect(-reach, 0, reach * 2, reach);
  line(context, -reach, 0, reach, 0, level ? palette.ok : palette.accent, 3);
  context.restore();
  line(context, -width / 2, 0, -width / 2 + 40, 0, palette.ink, 3);
  line(context, width / 2, 0, width / 2 - 40, 0, palette.ink, 3);
  text(context, show(deviation), 0, -52, { size: 54, weight: 500, color: level ? palette.ok : palette.ink });
  text(context, sideText(deviation, level), 0, 40, { size: 17, color: palette.mute });
}
