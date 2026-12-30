import assert from 'node:assert/strict';
import test from 'node:test';
import { listCameras } from '../assets/js/core/cameras.js';

const camera = (label) => ({ kind: 'videoinput', label, deviceId: `id-${label}` });

test('main back camera comes first and the front one appears once', () => {
  // Order the Galaxy S20 FE gives.
  const devices = [camera('camera 1, facing front'), camera('camera 3, facing front'), camera('camera 2, facing back'), camera('camera 0, facing back'), { kind: 'audioinput', label: 'mic', deviceId: 'm' }];
  assert.deepEqual(listCameras(devices).map(({ name, number }) => [name, number]), [['Principal', 0], ['Traseira 2', 2], ['Frontal', 1]]);
  assert.deepEqual(listCameras([camera('')]), [], 'labels are empty before the permission');
});
