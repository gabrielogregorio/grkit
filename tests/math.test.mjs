import assert from 'node:assert/strict';
import test from 'node:test';
import * as math from '../assets/js/core/math.js';
import { currentSpeed, windshieldBrightness } from '../assets/js/core/gps.js';

const near = (actual, expected, tolerance, label = '') => assert.ok(Math.abs(actual - expected) <= tolerance, `${label} expected ${expected}, got ${actual}`);

function multiply([ax, ay, az, aw], [bx, by, bz, bw]) {
  return [aw * bx + ax * bw + ay * bz - az * by, aw * by - ax * bz + ay * bw + az * bx, aw * bz + ax * by - ay * bx + az * bw, aw * bw - ax * bx - ay * by - az * bz];
}

function pose(heading, pitch) {
  const turn = (-heading * Math.PI) / 360;
  const lift = (pitch * Math.PI) / 360;

  return multiply([0, 0, Math.sin(turn), Math.cos(turn)], [Math.sin(lift), 0, 0, Math.cos(lift)]);
}

test('heading is right flat, tilted and upright, in every direction', () => {
  for (const heading of [0, 45, 90, 180, 271, 359]) {
    for (const pitch of [0, 30, 60, 90, 110]) {
      const result = math.headingFromRotationVector(pose(heading, pitch));
      near(math.turnBetween(heading, result.heading), 0, 0.001, `heading ${heading} pitch ${pitch}`);
      near(result.tilt, pitch, 0.001);
    }
  }
});

test('turns take the short way and cardinals use Portuguese letters', () => {
  assert.equal(math.turnBetween(350, 10), 20);
  assert.equal(math.turnBetween(10, 350), -20);
  assert.equal(math.cardinal(90), 'L');
  assert.equal(math.cardinal(270), 'O');
  assert.equal(math.cardinal(359), 'N');
});

test('level angles match known tilts', () => {
  const g = math.GRAVITY;
  const tilt = (5 * Math.PI) / 180;
  near(math.surfaceAngles([g * Math.sin(tilt), 0, g * Math.cos(tilt)]).x, 5, 1e-9);
  const upright = math.edgeAngles([g * Math.sin(tilt), g * Math.cos(tilt), 0]);
  near(upright.deviation, 5, 1e-9);
  assert.equal(upright.quadrant, 0);
  assert.equal(math.edgeAngles([g, 0, 0]).quadrant, 1);
  assert.equal(math.edgeAngles([-g, 0, 0]).quadrant, 3);
  near(math.convertSlope(45, 'percent'), 100, 1e-9);
});

test('turnaround calibration separates phone error from surface slope', () => {
  const error = { x: 0.7, y: -0.4 };
  const slope = { x: 1.5, y: 2.2 };
  const offset = math.turnaroundOffset({ x: error.x + slope.x, y: error.y + slope.y }, { x: error.x - slope.x, y: error.y - slope.y });
  near(offset.x, error.x, 1e-9);
  near(offset.y, error.y, 1e-9);
});

test('spectrum keeps the power and finds the frequency', () => {
  const rate = 44100;
  const samples = Float64Array.from({ length: 2048 }, (_, i) => 0.5 * Math.sin((2 * Math.PI * 1000 * i) / rate));
  const bins = math.powerSpectrum(samples);
  near(math.soundLevel(bins, rate, false), 10 * Math.log10(0.125), 0.1);
  near(math.soundLevel(bins, rate, true), 10 * Math.log10(0.125), 0.15);
  near((bins.indexOf(Math.max(...bins)) * rate) / 2048, 1000, 22);
});

test('A-weighting matches the standard table', () => {
  near(10 * Math.log10(math.aWeightPower(100)), -19.1, 0.2);
  near(10 * Math.log10(math.aWeightPower(1000)), 0, 0.05);
  near(10 * Math.log10(math.aWeightPower(10000)), -2.5, 0.2);
});

test('tuner reads harmonic tones within 3 cents and ignores noise', () => {
  for (const frequency of [82.41, 110, 261.63, 440, 523.25, 1046.5, 2093]) {
    const samples = Float64Array.from({ length: 2048 }, (_, i) => {
      const phase = (2 * Math.PI * frequency * i) / 44100;

      return Math.sin(phase) + 0.6 * Math.sin(2 * phase + 1) + 0.3 * Math.sin(3 * phase + 2);
    });
    const pitch = math.detectPitch(samples, 44100);
    assert.ok(pitch, `no pitch at ${frequency}`);
    near(1200 * Math.log2(pitch.frequency / frequency), 0, 3, `cents at ${frequency}`);
  }
  let seed = 7;
  const noise = Float64Array.from({ length: 2048 }, () => {
    seed = (seed * 16807) % 2147483647;

    return seed / 1073741824 - 1;
  });
  assert.equal(math.detectPitch(noise, 44100), null);
  assert.equal(math.nearestNote(261.63).name, 'Dó');
  assert.equal(math.nearestNote(261.63).octave, 4);
});

test('sun stands north at noon in June in Sao Paulo state and rises in the east', () => {
  const noon = math.sunPosition(new Date('2026-06-21T15:22:00Z'), -20.6, -50.1);
  near(math.turnBetween(0, noon.azimuth), 0, 2);
  near(noon.altitude, 90 - 20.6 - 23.44, 0.3);
  const morning = math.sunPosition(new Date('2026-03-20T10:00:00Z'), -20.6, -50.1);
  near(morning.azimuth, 90, 8);
});

test('smoothing converges at the same pace at any rate', () => {
  for (const rate of [50, 400]) {
    const smoother = new math.Smoother(0.5);
    smoother.add([0], 0);
    let value = 0;
    for (let i = 1; i <= rate / 2; i += 1) {
      [value] = smoother.add([1], i / rate);
    }
    near(value, 1 - Math.exp(-1), 0.001);
  }
});

test('clock texts', () => {
  assert.equal(math.clockText(3725000), '1:02:05');
  assert.equal(math.clockText(61230, true), '01:01,23');
  assert.equal(math.typedDuration('530'), 330000);
  assert.equal(math.typedDuration('10000'), 3600000);
});

test('an old or missing fix never shows as a speed', () => {
  assert.equal(currentSpeed({}), null);
  assert.equal(currentSpeed({ fix: { ageMs: 4001, speed: 20 } }), null);
  assert.equal(currentSpeed({ fix: { ageMs: 100, speed: null } }), null);
  assert.equal(currentSpeed({ fix: { ageMs: 100, speed: 0.3 } }), 0);
  assert.equal(currentSpeed({ fix: { ageMs: 100, speed: 20 } }), 20);
});

test('windshield brightness goes from night to day and stays in range', () => {
  near(windshieldBrightness(0), 0.25, 1e-9);
  near(windshieldBrightness(100000), 1, 1e-9);
  assert.ok(windshieldBrightness(20) < windshieldBrightness(200));
});

test('bubble vials go to the higher side, lying and standing', () => {
  const g = math.GRAVITY;
  const none = { x: 0, y: 0, edge: 0 };
  const s = g * Math.sin((5 * Math.PI) / 180);
  const c = g * Math.cos((5 * Math.PI) / 180);
  const flat = math.bubbleAngles([s, 0, c], none);
  assert.equal(flat.standing, false);
  near(flat.x, 5, 1e-9);
  near(math.bubbleAngles([0, s, c], none).y, 5, 1e-9);
  near(math.bubbleAngles([s, 0, c], { x: 2, y: 0, edge: 0 }).x, 3, 1e-9);
  const back = math.bubbleAngles([0, c, s], none);
  assert.equal(back.standing, true);
  near(back.y, -5, 1e-9);
  near(math.bubbleAngles([s, c, 0], { x: 0, y: 0, edge: 1 }).x, 4, 1e-9);
  assert.equal(math.bubbleAngles([c, -s, 0], none).quadrant, 1);
});

test('the bubble pose does not flicker near the switch and the bubble stops at the rim', () => {
  const g = math.GRAVITY;
  const between = [0, g * Math.sqrt(1 - 0.73 ** 2), g * 0.73];
  const none = { x: 0, y: 0, edge: 0 };
  assert.equal(math.bubbleAngles(between, none, false).standing, false);
  assert.equal(math.bubbleAngles(between, none, true).standing, true);
  assert.deepEqual(math.bubbleShift(5, 0, 10), { x: 0.5, y: 0 });
  const rim = math.bubbleShift(30, 40, 10);
  near(rim.x, 0.6, 1e-9);
  near(rim.y, 0.8, 1e-9);
});
