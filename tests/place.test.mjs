import assert from 'node:assert/strict';
import test from 'node:test';
import { distanceBetween, fromMercator, parseCoordinates, toMercator } from '../assets/js/core/math.js';

const near = (actual, expected, tolerance) => assert.ok(Math.abs(actual - expected) <= tolerance, `expected ${expected}, got ${actual}`);

test('map projection matches the OpenStreetMap tile numbers and comes back', () => {
  const point = toMercator(-23.5505, -46.6333);
  assert.deepEqual([Math.floor(point.x * 2 ** 10), Math.floor(point.y * 2 ** 10)], [379, 580]);
  const back = fromMercator(point);
  near(back.latitude, -23.5505, 1e-9);
  near(back.longitude, -46.6333, 1e-9);
});

test('distance and bearing between cities', () => {
  const { meters, bearing } = distanceBetween({ latitude: -23.5505, longitude: -46.6333 }, { latitude: -22.9068, longitude: -43.1729 });
  near(meters / 1000, 361, 2);
  near(bearing, 79, 2);
  near(distanceBetween({ latitude: 0, longitude: 0 }, { latitude: 1, longitude: 0 }).meters, 111195, 5);
});

test('typed coordinates with dot or comma, and names are left for the search', () => {
  assert.deepEqual(parseCoordinates('-20.9, -50.4'), { latitude: -20.9, longitude: -50.4 });
  assert.deepEqual(parseCoordinates('-20,9; -50,4'), { latitude: -20.9, longitude: -50.4 });
  assert.equal(parseCoordinates('Rua 9, 50'), null);
  assert.equal(parseCoordinates('95, 10'), null);
});
