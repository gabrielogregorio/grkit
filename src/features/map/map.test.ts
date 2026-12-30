import { near } from '@test/near';
import { createRecordingPen } from '@test/recording-pen';
import { lookAt, panned, placeAt, screenPoint, tileLevel, visibleTiles, worldSize, zoomed } from './camera';
import { distanceBetween } from './distance-between';
import { drawMarks } from './draw-marks';
import { dragged, isTap } from './gesture';
import { fromMercator, toMercator } from './mercator';
import { parseCoordinates } from './parse-coordinates';
import { currentPlace, describePlace, marksOf, pinAt } from './place';

const CITY = { latitude: -23.5505, longitude: -46.6333 };
const SIZE = { width: 400, height: 600 };
const MIDDLE = { x: 200, y: 300 };

test('the projection matches the tile numbers and comes back', () => {
  const point = toMercator(CITY);
  expect([Math.floor(point.x * 2 ** 10), Math.floor(point.y * 2 ** 10)]).toEqual([379, 580]);
  const back = fromMercator(point);
  near(back.latitude, CITY.latitude, 1e-9);
  near(back.longitude, CITY.longitude, 1e-9);
});

test('distance and bearing between cities', () => {
  const { meters, bearing } = distanceBetween(CITY, { latitude: -22.9068, longitude: -43.1729 });
  near(meters / 1000, 361, 2);
  near(bearing, 79, 2);
});

test('typed coordinates with dot or comma, and names are left for the search', () => {
  expect(parseCoordinates('-20.9, -50.4')).toEqual({ latitude: -20.9, longitude: -50.4 });
  expect(parseCoordinates('-20,9; -50,4')).toEqual({ latitude: -20.9, longitude: -50.4 });
  expect(parseCoordinates('Rua 9, 50')).toBeNull();
  expect(parseCoordinates('95, 10')).toBeNull();
});

test('the place under the finger stays there while zooming', () => {
  const camera = lookAt(CITY, 10);
  const anchor = { x: 50, y: 500 };
  const before = placeAt(camera, anchor, SIZE);
  const closer = zoomed(camera, 2.5, anchor, SIZE);
  const after = screenPoint(closer, before, SIZE);
  near(after.x, anchor.x, 1e-3);
  near(after.y, anchor.y, 1e-3);
  expect(zoomed(camera, 30, MIDDLE, SIZE).zoom).toBe(19);
});

test('covers the screen with tiles, also over the date line', () => {
  const camera = lookAt({ latitude: 0, longitude: 180 }, 4);
  const tiles = visibleTiles(camera, SIZE, tileLevel(camera));
  expect(Math.min(...tiles.map(({ left }) => left))).toBeLessThanOrEqual(0);
  expect(Math.max(...tiles.map(({ left, size }) => left + size))).toBeGreaterThanOrEqual(SIZE.width);
  expect(tiles.map(({ url }) => url)).toEqual(expect.arrayContaining([expect.stringMatching(/\/4\/0\/7\.png$/)]));
  expect(new Set(tiles.map(({ key }) => key)).size).toBe(tiles.length);
  near(screenPoint(camera, { latitude: 0, longitude: -179 }, SIZE).x, 200 + worldSize(camera) / 360, 0.01);
});

test('one finger drags and two fingers zoom', () => {
  const grip = { camera: lookAt(CITY, 10), fingers: [{ x: 100, y: 100 }] };
  expect(dragged(grip, [{ x: 130, y: 90 }], SIZE)).toEqual(panned(grip.camera, 30, -10));
  expect(isTap(grip, { x: 105, y: 100 })).toBe(true);
  expect(isTap(grip, { x: 130, y: 100 })).toBe(false);
  const pinch = {
    ...grip,
    fingers: [
      { x: 150, y: 300 },
      { x: 250, y: 300 },
    ],
  };
  near(
    dragged(
      pinch,
      [
        { x: 100, y: 300 },
        { x: 300, y: 300 },
      ],
      SIZE,
    ).zoom,
    11,
    1e-9,
  );
});

test('says where it is and how far the pin is', () => {
  const rough = { ...CITY, accuracy: 900 };
  const me = currentPlace({ fix: null, rough });
  expect(currentPlace({ fix: null, rough: null })).toBeNull();
  expect(describePlace(null, null)).toContain('Sem posição');
  expect(describePlace(me, null)).toBe('-23.55050, -46.63330, aproximada, por Wi-Fi e antenas, ± 900 m');
  const pin = pinAt({ latitude: -23.5505, longitude: -46.6233 });
  expect(describePlace(me, pin)).toMatch(/A 1,0 km de você, 90° L$/);
  const fix = { ...CITY, altitude: null, speed: null, bearing: null, accuracy: 4, time: 0, ageMs: 10 };
  const { pen, colors } = createRecordingPen();
  drawMarks(pen, SIZE, lookAt(CITY, 12), marksOf(currentPlace({ fix, rough }), pin));
  expect(colors.length).toBeGreaterThan(3);
  expect(marksOf(me, null)).toMatchObject([{ kind: 'rough' }]);
});
