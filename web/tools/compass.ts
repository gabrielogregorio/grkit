import type { MagneticModel } from '../core/answers.ts';
import { SENSOR, findSensor, phone } from '../core/native.ts';
import { preferences } from '../core/settings.ts';
import { Life, button, format, h, overlay, readouts, segmented, setWindow, toast, type Tool } from '../core/ui.ts';
import { icon } from '../core/icons.ts';
import { mountPlacePicker, placeSource } from '../core/place.ts';
import { Surface, circle, colors, line, text } from '../core/draw.ts';
import {
  Smoother,
  cardinal,
  headingFromRotationVector,
  normalizeDegrees,
  sunPosition,
  turnBetween,
} from '../core/math.ts';

const INTERFERENCE_RATIO = 0.3;
const TYPICAL_FIELD = [22, 68] as const;
const NORTHS = [
  ['magnetic', 'Norte magnético'],
  ['true', 'Norte verdadeiro'],
] as const;
const LETTERS: Readonly<Record<number, string>> = { 0: 'N', 90: 'L', 180: 'S', 270: 'O' };

function sunText(sun: ReturnType<typeof sunPosition> | null): string {
  if (!sun) {
    return 'sem posição';
  }

  return sun.altitude > 0 ? `${format(sun.azimuth)}° / ${format(sun.altitude)}° alt.` : 'abaixo do horizonte';
}

function targetText(current: number, target: number | null): string {
  if (target === null) {
    return '-';
  }
  const turn = turnBetween(current, target);

  return `${format(Math.abs(turn))}° ${turn >= 0 ? 'à direita' : 'à esquerda'}`;
}

export const compassTool: Tool = {
  id: 'compass',
  title: 'Bússola',
  icon: 'compass',
  mount(root, life) {
    setWindow({ keepOn: true });
    if (!findSensor(SENSOR.rotation)) {
      root.append(h('p', {}, 'Este aparelho não tem o sensor de rotação que a bússola usa.'));

      return;
    }
    let north = preferences.get('north');
    let target = preferences.get('compassTarget');
    let place = preferences.get('lastPlace');
    let heading = 0;
    let tilt = 0;
    let headingError: number | null = null;
    let field = 0;
    let accuracy = 3;
    const direction = new Smoother(0.12);
    const fieldSmoother = new Smoother(0.4);
    const dial = new Surface('dial');
    const number = h('div', { class: 'big' });
    const warning = h('div', { class: 'warning' });
    const values = readouts([
      ['field', 'Campo magnético'],
      ['tilt', 'Inclinação'],
      ['error', 'Erro estimado'],
      ['declination', 'Declinação'],
      ['sun', 'Sol'],
      ['target', 'Até o rumo'],
    ]);

    const loadModel = (): MagneticModel | null => place && phone.magneticModel(place);
    let model = loadModel();
    const placeButton = button('Posição', () => locate());
    const locate = (): void => {
      const picking = new Life();
      const body = h('div', { class: 'body' });
      const back = h('button', { class: 'icon-button', 'aria-label': 'Voltar', onclick: () => close() }, icon('back'));
      const close = overlay(
        h('div', { class: 'cover' }, h('header', { class: 'bar' }, back, h('h1', {}, 'Sua posição')), body),
        () => picking.close(),
      );
      mountPlacePicker(body, picking, (chosen) => {
        place = chosen;
        model = loadModel();
        toast(`Posição ${placeSource(chosen)}.`);
        close();
      });
    };
    const targetButton = button('', () => {
      target = target === null ? normalizeDegrees(shown()) : null;
      preferences.set('compassTarget', target);
      labelTarget();
    });
    const labelTarget = (): void => {
      targetButton.textContent = target === null ? 'Marcar rumo' : `Limpar rumo ${format(target)}°`;
    };
    labelTarget();
    const shown = (): number => normalizeDegrees(heading + (north === 'true' && model ? model.declination : 0));

    life.sensor(SENSOR.rotation, 60, (vector, time) => {
      const result = headingFromRotationVector(vector);
      const radians = (result.heading * Math.PI) / 180;
      const [sine = 0, cosine = 1] = direction.add([Math.sin(radians), Math.cos(radians)], time);
      heading = normalizeDegrees((Math.atan2(sine, cosine) * 180) / Math.PI);
      tilt = result.tilt;
      const [, , , , error = 0] = vector;
      headingError = error > 0 ? (error * 180) / Math.PI : null;
    });
    life.sensor(SENSOR.magnetic, 15, (vector, time, status) => {
      [field = 0] = fieldSmoother.add([Math.hypot(...vector)], time);
      accuracy = status;
    });

    life.frame(() => {
      const current = shown();
      const sun = place ? sunPosition(new Date(), place.latitude, place.longitude) : null;
      const sunShown =
        sun && sun.altitude > 0 ? sun.azimuth - (north === 'true' ? 0 : (model?.declination ?? 0)) : null;
      drawDial(dial, current, target, sunShown);
      number.replaceChildren(`${format(Math.round(current) % 360)}°`, h('i', {}, cardinal(current)));
      values.set('field', `${format(field)} µT`);
      values.set('tilt', `${format(tilt)}°`);
      values.set('error', headingError !== null ? `± ${format(headingError)}°` : '-');
      values.set('declination', model ? `${format(model.declination, 1)}°` : 'sem posição');
      values.set('sun', sunText(sun));
      values.set('target', targetText(current, target));
      warning.textContent = advice(field, model, accuracy);
    });

    root.append(
      number,
      dial.canvas,
      warning,
      segmented(NORTHS, north, (choice) => {
        north = choice;
        preferences.set('north', choice);
        if (choice === 'true' && !place) {
          locate();
        }
      }),
      h('div', { class: 'row' }, targetButton, placeButton),
      values.element,
    );
  },
};

function advice(field: number, model: MagneticModel | null, accuracy: number): string {
  if (field === 0) {
    return '';
  }
  const [low, high] = model
    ? [model.strength * (1 - INTERFERENCE_RATIO), model.strength * (1 + INTERFERENCE_RATIO)]
    : TYPICAL_FIELD;
  if (field < low || field > high) {
    return 'Campo fora do normal: afaste de metal, ímã, capa magnética ou alto-falante. A direção pode estar errada.';
  }
  if (accuracy <= 1) {
    return 'Calibre: gire o celular no ar desenhando um 8, umas 5 vezes.';
  }

  return '';
}

/** Half of the needle, from the center to the given height. */
function drawNeedle(context: CanvasRenderingContext2D, tip: number, color: string): void {
  context.beginPath();
  context.moveTo(0, tip);
  context.lineTo(11, 0);
  context.lineTo(-11, 0);
  context.fillStyle = color;
  context.fill();
}

function drawDial(dial: Surface, heading: number, target: number | null, sun: number | null): void {
  const context = dial.begin();
  const palette = colors();
  const middle = dial.width / 2;
  const radius = middle - 14;
  circle(context, middle, middle, radius, { fill: palette.panel, stroke: palette.line });
  context.save();
  context.translate(middle, middle);
  context.rotate((-heading * Math.PI) / 180);
  for (let degree = 0; degree < 360; degree += 3) {
    const major = degree % 30 === 0;
    context.save();
    context.rotate((degree * Math.PI) / 180);
    line(context, 0, -radius + 4, 0, -radius + (major ? 20 : 11), major ? palette.ink : palette.mute, major ? 2.4 : 1);
    if (major) {
      const letter = LETTERS[degree];
      const letterColor = degree === 0 ? palette.accent : palette.ink;
      context.translate(0, -radius + 38);
      text(
        context,
        letter ?? String(degree),
        0,
        0,
        letter ? { size: 26, weight: 700, color: letterColor } : { size: 14, color: palette.mute },
      );
    }
    context.restore();
  }
  drawNeedle(context, -radius + 60, palette.accent);
  drawNeedle(context, radius - 60, palette.line);
  circle(context, 0, 0, 6, { fill: palette.ink });
  if (target !== null) {
    context.save();
    context.rotate((target * Math.PI) / 180);
    line(context, 0, -radius + 58, 0, 0, palette.z, 3);
    circle(context, 0, -radius + 60, 7, { fill: palette.z });
    context.restore();
  }
  if (sun !== null) {
    context.save();
    context.rotate((sun * Math.PI) / 180);
    circle(context, 0, -radius + 72, 8, { fill: palette.warn });
    context.restore();
  }
  context.restore();
  context.beginPath();
  context.moveTo(middle, 24);
  context.lineTo(middle - 9, 2);
  context.lineTo(middle + 9, 2);
  context.fillStyle = palette.ink;
  context.fill();
}
