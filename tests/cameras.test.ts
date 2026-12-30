import assert from 'node:assert/strict';
import test from 'node:test';
import { listCameras } from '../web/core/camera-list.ts';

const camera = (label: string) => ({ kind: 'videoinput' as const, label, deviceId: `id-${label}` });

test('main back camera comes first and the front one appears once', () => {
  // Order the Galaxy S20 FE gives.
  const devices = [
    camera('camera 1, facing front'),
    camera('camera 3, facing front'),
    camera('camera 2, facing back'),
    camera('camera 0, facing back'),
    { kind: 'audioinput' as const, label: 'mic', deviceId: 'm' },
  ];
  assert.deepEqual(
    listCameras(devices).map(({ name, number }) => [name, number]),
    [
      ['Principal', 0],
      ['Traseira 2', 2],
      ['Frontal', 1],
    ],
  );
});

test('cameras without a name are offered by number', () => {
  const hidden = (deviceId: string) => ({ kind: 'videoinput' as const, label: '', deviceId });
  assert.deepEqual(
    listCameras([hidden('a'), hidden('b')]).map(({ id, name }) => [id, name]),
    [
      ['a', '1'],
      ['b', '2'],
    ],
  );
  assert.deepEqual(listCameras([hidden('')]), [], 'before the permission there is no id either');
});
