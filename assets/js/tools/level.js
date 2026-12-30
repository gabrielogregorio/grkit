import { SENSOR, native } from '../core/native.js';
import { button, format, h, preferences, segmented, setWindow, toggle } from '../core/ui.js';
import { Surface, colors, line, text } from '../core/draw.js';
import { GRAVITY, Smoother, bubbleAngles, clamp, convertSlope, edgeAngles } from '../core/math.js';
import { levelOffsets, openCalibration } from '../core/calibration.js';
import { drawVials } from '../core/vials.js';

const ENTER_LEVEL = 0.2;
const LEAVE_LEVEL = 0.35;
const LYING_LEAN = 60;
const UNITS = { degrees: '°', percent: '%', mm: ' mm/m' };
const VIEWS = [['bubble', 'Bolha'], ['edge', 'Horizonte'], ['plumb', 'Fio de prumo']];

export default {
  id: 'level', title: 'Nível e prumo', icon: 'bubble',
  mount(root, life) {
    setWindow({ keepOn: true });
    let view = preferences.get('levelView', 'bubble');
    let range = preferences.get('bubbleRange', '10');
    let unit = preferences.get('levelUnit', 'degrees');
    let feedback = preferences.get('levelFeedback', true);
    let offsets = levelOffsets();
    let held = false;
    let gravity = [0, 0, GRAVITY];
    let standing = false;
    let level = { x: false, y: false };
    const smoother = new Smoother(0.2);
    const dial = new Surface('grow');
    life.sensor(SENSOR.accelerometer, 60, (vector, time) => {
      const smooth = smoother.add(vector, time);
      if (!held) {
        gravity = smooth;
      }
    });
    const show = (degrees) => `${format(Math.abs(convertSlope(degrees, unit)), unit === 'mm' ? 0 : 1)}${UNITS[unit]}`;
    const settle = (angle, was) => Math.abs(angle) < (was ? LEAVE_LEVEL : ENTER_LEVEL);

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
        drawStanding(dial, edgeAngles(gravity), offsets.edge, level, show, view === 'plumb');
      }
    });

    const ranges = segmented([['3', 'Fino 3°'], ['10', 'Normal 10°'], ['45', 'Amplo 45°']], range, (choice) => { range = choice; preferences.set('bubbleRange', choice); });
    ranges.hidden = view !== 'bubble';
    root.classList.add('fixed');
    root.append(
      segmented(VIEWS, view, (choice) => { view = choice; preferences.set('levelView', choice); ranges.hidden = choice !== 'bubble'; }),
      dial.canvas,
      ranges,
      segmented([['degrees', 'Graus'], ['percent', '%'], ['mm', 'mm por metro']], unit, (choice) => { unit = choice; preferences.set('levelUnit', choice); }),
      h('div', { class: 'row' }, toggle('Travar', false, (on) => { held = on; }), toggle('Vibrar', feedback, (on) => { feedback = on; preferences.set('levelFeedback', on); }), button('Calibrar', () => openCalibration(!standing, () => gravity, (changed) => { offsets = changed; }))));
  },
};

function drawStanding(dial, angles, offset, settled, show, plumb) {
  const context = dial.begin();
  const palette = colors();
  if (Math.abs(angles.lean) > LYING_LEAN) {
    text(context, 'Levante o celular', dial.width / 2, dial.height / 2 - 14, { size: 28, weight: 500 });
    text(context, 'Este modo mede com ele em pé, na borda.', dial.width / 2, dial.height / 2 + 22, { size: 16, color: palette.mute });

    return;
  }
  const deviation = angles.deviation - offset;
  const level = settled.x && (!plumb || settled.y);
  const color = level ? palette.ok : palette.accent;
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
  const spanX = sideways ? height : width;
  const spanY = sideways ? width : height;
  if (plumb) {
    const length = spanY * 0.62;
    const swing = clamp((-deviation * 3 * Math.PI) / 180, -1, 1);
    const anchor = -spanY / 2 + 6;
    line(context, 0, anchor, 0, anchor + length + 26, palette.line, 2);
    context.save();
    context.translate(0, anchor);
    context.rotate(-swing);
    line(context, 0, 0, 0, length - 26, palette.ink, 2);
    context.beginPath();
    context.moveTo(-15, length - 26);
    context.lineTo(15, length - 26);
    context.lineTo(0, length + 14);
    context.fillStyle = color;
    context.fill();
    context.restore();
    text(context, show(deviation), 0, spanY / 2 - 74, { size: 44, weight: 500, color: level ? palette.ok : palette.ink });
    text(context, `lateral   |   frente e trás ${show(angles.lean)}`, 0, spanY / 2 - 36, { size: 15, color: palette.mute });
  } else {
    context.save();
    context.rotate((deviation * Math.PI) / 180);
    context.fillStyle = palette.well;
    context.fillRect(-spanX - spanY, 0, (spanX + spanY) * 2, spanX + spanY);
    line(context, -spanX - spanY, 0, spanX + spanY, 0, color, 3);
    context.restore();
    line(context, -spanX / 2, 0, -spanX / 2 + 40, 0, palette.ink, 3);
    line(context, spanX / 2, 0, spanX / 2 - 40, 0, palette.ink, 3);
    text(context, show(deviation), 0, -52, { size: 54, weight: 500, color: level ? palette.ok : palette.ink });
    text(context, level ? 'nivelado' : deviation > 0 ? 'lado direito mais alto' : 'lado esquerdo mais alto', 0, 40, { size: 17, color: palette.mute });
  }
  context.restore();
}
