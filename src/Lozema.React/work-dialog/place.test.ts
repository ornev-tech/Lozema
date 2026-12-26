import { describe, expect, test } from 'vitest';
import { moved, sized, type Place } from './place';

const room = { width: 1000, height: 700 };
const from: Place = { x: 200, y: 100, width: 600, height: 400, isSized: false };

describe('a dialog that is moved', () => {
  test('keeps its size and stays whole in the window', () => {
    expect(moved(from, { x: 50, y: -30 }, room)).toEqual({ ...from, x: 250, y: 70 });
    expect(moved(from, { x: 900, y: 900 }, room)).toEqual({ ...from, x: 400, y: 300 });
    expect(moved(from, { x: -900, y: -900 }, room)).toEqual({ ...from, x: 0, y: 0 });
  });
  test('shows its start and its head in a window that is too small', () => {
    expect(moved(from, { x: 10, y: 10 }, { width: 500, height: 300 })).toMatchObject({ x: 0, y: 0 });
  });
});

describe('a dialog that is resized', () => {
  test('keeps its start and its top', () => {
    expect(sized(from, { x: 100, y: 60 }, room)).toEqual({ x: 200, y: 100, width: 700, height: 460, isSized: true });
  });
  test('stops at its smallest and largest size, and at the size of the window', () => {
    expect(sized(from, { x: -900, y: -900 }, room)).toMatchObject({ width: 320, height: 200 });
    expect(sized(from, { x: -900, y: -900 }, room, { width: 480 })).toMatchObject({ width: 480, height: 200 });
    expect(sized(from, { x: 900, y: 900 }, room, {}, { width: 800 })).toMatchObject({ width: 800, height: 700 });
  });
  test('does not jump when little content made it smaller than its smallest size', () => {
    const low = { ...from, height: 150 };
    expect(sized(low, { x: 16, y: 0 }, room)).toMatchObject({ width: 616, height: 150 });
    expect(sized(low, { x: 0, y: -16 }, room)).toMatchObject({ height: 150 });
  });
  test('grows to the other side at the edge of the window', () => {
    expect(sized(from, { x: 300, y: 250 }, room)).toEqual({ x: 100, y: 50, width: 900, height: 650, isSized: true });
  });
  test('a smallest size above that of the window gives way', () => {
    expect(sized(from, { x: 0, y: 0 }, { width: 300, height: 150 })).toMatchObject({ x: 0, y: 0, width: 300, height: 150 });
  });
});
