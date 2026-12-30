import { native, SENSOR, findSensor } from '../core/native.js';
import { Life, button, format, h, overlay, preferences, readouts, segmented, setWindow, toast } from '../core/ui.js';
import { icon } from '../core/icons.js';
import { mountPlacePicker, placeSource, savedPlace } from '../core/place.js';
import { Surface, circle, colors, line, text } from '../core/draw.js';
import { Smoother, cardinal, headingFromRotationVector, normalizeDegrees, sunPosition, turnBetween } from '../core/math.js';

const INTERFERENCE_RATIO = 0.3;
const TYPICAL_FIELD = [22, 68];

export default {
  id: 'compass', title: 'Bússola', icon: 'compass',
  mount(root, life) {
    setWindow({ keepOn: true });
    if (!findSensor(SENSOR.rotation)) {
      root.append(h('p', {}, 'Este aparelho não tem o sensor de rotação que a bússola usa.'));
      return;
    }
    let north = preferences.get('north', 'magnetic');
    let target = preferences.get('compassTarget', null);
    let place = savedPlace();
    let model = null;
    let heading = 0;
    let tilt = 0;
    let headingError = -1;
    let field = 0;
    let accuracy = 3;
    const direction = new Smoother(0.12);
    const fieldSmoother = new Smoother(0.4);
    const dial = new Surface('dial');
    const number = h('div', { class: 'big' });
    const warning = h('div', { class: 'warning' });
    const values = readouts([['field', 'Campo magnético'], ['tilt', 'Inclinação'], ['error', 'Erro estimado'], ['declination', 'Declinação'], ['sun', 'Sol'], ['target', 'Até o rumo']]);

    const loadModel = () => {
      model = place ? JSON.parse(native.magneticModel(place.latitude, place.longitude, place.altitude || 0)) : null;
    };
    loadModel();
    const placeButton = button('Posição', () => locate());
    const locate = () => {
      const picking = new Life();
      const body = h('div', { class: 'body' });
      const close = overlay(h('div', { class: 'cover' }, h('header', { class: 'bar' }, h('button', { class: 'icon-button', 'aria-label': 'Voltar', onclick: () => close() }, icon('back')), h('h1', {}, 'Sua posição')), body), () => picking.close());
      mountPlacePicker(body, picking, (chosen) => {
        place = chosen;
        loadModel();
        toast(`Posição ${placeSource(chosen)}.`);
        close();
      });
    };
    const targetButton = button('', () => {
      target = target === null ? normalizeDegrees(shown()) : null;
      preferences.set('compassTarget', target);
      labelTarget();
    });
    const labelTarget = () => { targetButton.textContent = target === null ? 'Marcar rumo' : `Limpar rumo ${format(target)}°`; };
    labelTarget();
    const shown = () => normalizeDegrees(heading + (north === 'true' && model ? model[0] : 0));

    life.sensor(SENSOR.rotation, 60, (vector, time, status) => {
      const result = headingFromRotationVector(vector);
      const radians = (result.heading * Math.PI) / 180;
      const [sine, cosine] = direction.add([Math.sin(radians), Math.cos(radians)], time);
      heading = normalizeDegrees((Math.atan2(sine, cosine) * 180) / Math.PI);
      tilt = result.tilt;
      headingError = vector.length > 4 && vector[4] > 0 ? (vector[4] * 180) / Math.PI : -1;
    });
    life.sensor(SENSOR.magnetic, 15, (vector, time, status) => {
      [field] = fieldSmoother.add([Math.hypot(...vector)], time);
      accuracy = status;
    });

    life.frame(() => {
      const current = shown();
      const sun = place ? sunPosition(new Date(), place.latitude, place.longitude) : null;
      const sunShown = sun && sun.altitude > 0 ? sun.azimuth - (north === 'true' ? 0 : model[0]) : null;
      drawDial(dial, current, target, sunShown);
      number.replaceChildren(`${format(Math.round(current) % 360)}°`, h('i', {}, cardinal(current)));
      values.set('field', `${format(field)} µT`);
      values.set('tilt', `${format(tilt)}°`);
      values.set('error', headingError > 0 ? `± ${format(headingError)}°` : '-');
      values.set('declination', model ? `${format(model[0], 1)}°` : 'sem posição');
      values.set('sun', sun ? (sun.altitude > 0 ? `${format(sun.azimuth)}° / ${format(sun.altitude)}° alt.` : 'abaixo do horizonte') : 'sem posição');
      values.set('target', target === null ? '-' : `${format(Math.abs(turnBetween(current, target)))}° ${turnBetween(current, target) >= 0 ? 'à direita' : 'à esquerda'}`);
      warning.textContent = advice(field, model, accuracy);
    });

    root.append(number, dial.canvas, warning,
      segmented([['magnetic', 'Norte magnético'], ['true', 'Norte verdadeiro']], north, (choice) => {
        north = choice;
        preferences.set('north', choice);
        if (choice === 'true' && !place) {
          locate();
        }
      }),
      h('div', { class: 'row' }, targetButton, placeButton), values.element);
  },
};

function advice(field, model, accuracy) {
  if (field === 0) {
    return '';
  }
  const [low, high] = model ? [model[2] * (1 - INTERFERENCE_RATIO), model[2] * (1 + INTERFERENCE_RATIO)] : TYPICAL_FIELD;
  if (field < low || field > high) {
    return 'Campo fora do normal: afaste de metal, ímã, capa magnética ou alto-falante. A direção pode estar errada.';
  }
  if (accuracy <= 1) {
    return 'Calibre: gire o celular no ar desenhando um 8, umas 5 vezes.';
  }

  return '';
}

function drawDial(dial, heading, target, sun) {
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
      const letters = { 0: 'N', 90: 'L', 180: 'S', 270: 'O' }[degree];
      context.translate(0, -radius + 38);
      text(context, letters || String(degree), 0, 0, letters ? { size: 26, weight: 700, color: degree === 0 ? palette.accent : palette.ink } : { size: 14, color: palette.mute });
    }
    context.restore();
  }
  context.beginPath();
  context.moveTo(0, -radius + 60);
  context.lineTo(11, 0);
  context.lineTo(-11, 0);
  context.fillStyle = palette.accent;
  context.fill();
  context.beginPath();
  context.moveTo(0, radius - 60);
  context.lineTo(11, 0);
  context.lineTo(-11, 0);
  context.fillStyle = palette.line;
  context.fill();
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
