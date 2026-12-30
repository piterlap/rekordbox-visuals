import { expect, test } from 'vitest';
import { cameraConstraints } from '../src/input/camera';

test('a phone camera is chosen by the side it faces', () => {
  expect(cameraConstraints('front')).toMatchObject({ facingMode: { ideal: 'user' } });
  expect(cameraConstraints('back')).toMatchObject({ facingMode: { ideal: 'environment' } });
  expect(cameraConstraints('front')).not.toHaveProperty('deviceId');
});

test('a device id asks for exactly that camera', () => {
  expect(cameraConstraints('abc')).toMatchObject({ deviceId: { exact: 'abc' } });
  expect(cameraConstraints('abc')).not.toHaveProperty('facingMode');
});

test('automatic choice names no camera', () => {
  expect(cameraConstraints(null)).not.toHaveProperty('deviceId');
  expect(cameraConstraints(null)).not.toHaveProperty('facingMode');
});
