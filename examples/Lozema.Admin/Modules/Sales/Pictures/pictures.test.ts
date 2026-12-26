import { expect, test } from 'vitest';
import { sizeToSend } from './pictures.ts';

test('a picture is sent smaller, never larger, and keeps its shape', () => {
  expect(sizeToSend(4000, 3000)).toEqual({ width: 1600, height: 1200 });
  expect(sizeToSend(3000, 4000)).toEqual({ width: 1200, height: 1600 });
  expect(sizeToSend(640, 480)).toEqual({ width: 640, height: 480 });
  expect(sizeToSend(9000, 2)).toEqual({ width: 1600, height: 1 });
});
